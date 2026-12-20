//! Record to a sibling temporary file. Only a finalized, nonempty take replaces the destination.
use super::*;
use std::io::{self, BufWriter, Seek, Write};
use std::path::Path;
use tempfile::NamedTempFile;

#[derive(Default)]
pub(super) struct Recorder {
    active: Mutex<Option<Arc<AtomicBool>>>,
}

impl Recorder {
    pub(super) fn busy(&self) -> bool {
        self.active
            .try_lock()
            .map_or(true, |active| active.is_some())
    }
}

fn begin(dest: &Path, rate: u32) -> io::Result<NamedTempFile> {
    if rate == 0 {
        return Err(io::Error::other("Audio output is offline."));
    }
    let mut tmp = NamedTempFile::new_in(dest.parent().unwrap_or(Path::new(".")))?;
    header(&mut tmp, rate, 0)?;
    Ok(tmp)
}

#[tauri::command]
pub(super) async fn start_recording(app: AppHandle, path: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let engine = app.state::<EngineHandle>();
        let mut active = engine.recording.active.lock().map_err(|e| e.to_string())?;
        if active.is_some() {
            return Err("Already recording.".into());
        }
        let rate = engine.audio.sample_rate.load(Ordering::Acquire);
        let mut tmp = begin(Path::new(&path), rate).map_err(|e| e.to_string())?;
        let (sink, mut rx) = RingBuffer::<f32>::new(1 << 19);
        let stopping = Arc::new(AtomicBool::new(false));
        let stop = stopping.clone();
        let handle = app.clone();
        thread::Builder::new()
            .name("compas-recorder".into())
            .spawn(move || {
                let engine = handle.state::<EngineHandle>();
                let result = write_take(&mut rx, &mut tmp, rate).and_then(|()| {
                    if let Err(e) = tmp.persist(path) {
                        let reason = e.error;
                        let (_, saved) = e.file.keep().map_err(|e| e.error)?;
                        return Err(io::Error::other(format!(
                            "Could not replace destination ({reason}). Take retained at {}",
                            saved.display()
                        )));
                    }
                    if !stop.load(Ordering::Acquire) {
                        return Err(io::Error::other(
                            "Output disconnected. The partial take was saved.",
                        ));
                    }
                    Ok(())
                });
                // Keep the consumer alive until the callback releases its producer even on I/O errors.
                if let Err(e) = &result {
                    let _ = handle.emit("recording:error", e.to_string());
                    while !rx.is_abandoned() {
                        if engine.enqueue(AudioCommand::StopRecording).is_ok() {
                            while !rx.is_abandoned() {
                                thread::sleep(Duration::from_millis(10));
                            }
                        } else {
                            thread::sleep(Duration::from_millis(20));
                        }
                    }
                }
                if let Ok(mut active) = engine.recording.active.lock()
                    && active
                        .as_ref()
                        .is_some_and(|current| Arc::ptr_eq(current, &stop))
                {
                    *active = None;
                    let _ = handle.emit("recording:finished", ());
                };
            })
            .map_err(|e| e.to_string())?;
        engine.enqueue(AudioCommand::StartRecording { sink })?;
        *active = Some(stopping);
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub(super) async fn stop_recording(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let engine = app.state::<EngineHandle>();
        let stop = {
            let active = engine.recording.active.lock().map_err(|e| e.to_string())?;
            let Some(stop) = active.as_ref() else {
                return Ok(());
            };
            stop.store(true, Ordering::Release);
            if let Err(e) = engine.enqueue(AudioCommand::StopRecording) {
                stop.store(false, Ordering::Release);
                return Err(e);
            }
            stop.clone()
        };
        while engine
            .recording
            .active
            .lock()
            .map_err(|e| e.to_string())?
            .as_ref()
            .is_some_and(|v| Arc::ptr_eq(v, &stop))
        {
            thread::sleep(Duration::from_millis(10));
        }
        Ok(())
    })
    .await
    .map_err(|e| e.to_string())?
}

fn write_take(rx: &mut Consumer<f32>, file: &mut NamedTempFile, rate: u32) -> io::Result<()> {
    let mut writer = BufWriter::new(file.as_file_mut());
    let mut bytes = 0u64;
    loop {
        let ended = rx.is_abandoned();
        while let Ok(sample) = rx.pop() {
            writer.write_all(&sample.to_le_bytes())?;
            bytes += 4;
        }
        if ended {
            break;
        }
        thread::sleep(Duration::from_millis(8));
    }
    if bytes == 0 {
        return Err(io::Error::other(
            "No audio captured. Destination unchanged.",
        ));
    }
    writer.rewind()?;
    header(&mut writer, rate, bytes)?;
    writer.flush()?;
    writer.get_ref().sync_all()
}

// Reserve a 28-byte JUNK chunk so long sets can switch to RF64 in place.
fn header(w: &mut impl Write, rate: u32, bytes: u64) -> io::Result<()> {
    let size = bytes + 72;
    let large = size > u32::MAX as u64;
    let field = |n: u64| if large { u32::MAX } else { n as u32 };
    w.write_all(if large { b"RF64" } else { b"RIFF" })?;
    w.write_all(&field(size).to_le_bytes())?;
    w.write_all(b"WAVE")?;
    w.write_all(if large { b"ds64" } else { b"JUNK" })?;
    w.write_all(&28u32.to_le_bytes())?;
    for value in [size, bytes, bytes / 8] {
        w.write_all(&if large { value } else { 0 }.to_le_bytes())?;
    }
    w.write_all(&0u32.to_le_bytes())?;
    w.write_all(b"fmt ")?;
    w.write_all(&16u32.to_le_bytes())?;
    w.write_all(&3u16.to_le_bytes())?;
    w.write_all(&2u16.to_le_bytes())?;
    w.write_all(&rate.to_le_bytes())?;
    w.write_all(&(rate * 8).to_le_bytes())?;
    w.write_all(&8u16.to_le_bytes())?;
    w.write_all(&32u16.to_le_bytes())?;
    w.write_all(b"data")?;
    w.write_all(&field(bytes).to_le_bytes())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn offline_and_empty_takes_preserve_destination() {
        let dest = NamedTempFile::new().unwrap();
        std::fs::write(dest.path(), b"keep").unwrap();
        assert!(begin(dest.path(), 0).is_err());
        let mut tmp = begin(dest.path(), 48000).unwrap();
        let (tx, mut rx) = RingBuffer::new(8);
        drop(tx);
        assert!(write_take(&mut rx, &mut tmp, 48000).is_err());
        assert_eq!(std::fs::read(dest.path()).unwrap(), b"keep");
    }
    #[test]
    fn finalized_take_decodes_and_long_header_uses_64_bit_sizes() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("test.wav");
        let mut tmp = begin(&path, 48000).unwrap();
        let (mut tx, mut rx) = RingBuffer::new(8);
        for v in [0.1, -0.2, 0.3, -0.4] {
            tx.push(v).unwrap();
        }
        drop(tx);
        write_take(&mut rx, &mut tmp, 48000).unwrap();
        tmp.persist(&path).unwrap();
        assert_eq!(compas_sources::decode_full(path).unwrap().0.frames(), 2);
        let mut h = Vec::new();
        header(&mut h, 48000, 1 << 32).unwrap();
        assert_eq!(h.len(), 80);
        assert_eq!(&h[..4], b"RF64");
        assert_eq!(&h[28..36], &(1u64 << 32).to_le_bytes());
    }
}
