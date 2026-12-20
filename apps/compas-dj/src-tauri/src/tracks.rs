//! One decoder per deck. A new selection supersedes work still in flight.
//! The short commit lock orders installation, eject and publication on control workers.
use super::*;

#[derive(Default)]
pub(super) struct Slot {
    decode: Mutex<()>,
    commit: Mutex<()>,
}

fn install(
    engine: &EngineHandle,
    deck: usize,
    ticket: u64,
    command: AudioCommand,
) -> Result<(), String> {
    engine.enqueue(command)?;
    let start = Instant::now();
    while engine.telemetry.current_request(deck, ticket) {
        if let Some(ok) = engine.telemetry.track_result(deck, ticket) {
            return if ok {
                Ok(())
            } else {
                Err("Pause the deck before replacing or ejecting its track.".into())
            };
        }
        if start.elapsed() > Duration::from_secs(3) {
            engine.telemetry.request_track(deck);
            return Err("Audio output did not respond.".into());
        }
        thread::sleep(Duration::from_millis(2));
    }
    Err("Audio output changed.".into())
}

#[tauri::command]
pub(super) async fn load_track(app: AppHandle, deck: usize, path: String) -> Result<(), String> {
    let engine = app.state::<EngineHandle>();
    let slot = engine.tracks.get(deck).ok_or("Invalid deck")?;
    let ticket = {
        let _commit = slot.commit.lock().map_err(|e| e.to_string())?;
        if engine.telemetry.is_playing(deck) {
            return Err("Pause the deck before loading another track.".into());
        }
        if !engine.audio.online.load(Ordering::Acquire) {
            return Err("Audio output is offline.".into());
        }
        let ticket = engine.telemetry.request_track(deck).ok_or("Invalid deck")?;
        let _ = app.emit(
            "deck:loading",
            DeckLoadingEvent {
                deck,
                path: path.clone(),
            },
        );
        ticket
    };
    tauri::async_runtime::spawn_blocking(move || {
        let engine = app.state::<EngineHandle>();
        let slot = &engine.tracks[deck];
        let _worker = slot.decode.lock().map_err(|e| e.to_string())?;
        if !engine.telemetry.current_request(deck, ticket) {
            return Err("Superseded".into());
        }
        let decoded = prepare(deck, &path);
        let _commit = slot.commit.lock().map_err(|e| e.to_string())?;
        if !engine.telemetry.current_request(deck, ticket) {
            return Err("Superseded".into());
        }
        let result = decoded.and_then(|(buffer, event)| {
            let sr = buffer.source_rate as f64;
            install(
                &engine,
                deck,
                ticket,
                AudioCommand::LoadDeck {
                    deck,
                    ticket,
                    buffer,
                    replay_gain: event.replay_gain,
                    beat_offset: event.first_beat_sec as f64 * sr,
                    beat_interval: event.beat_interval_sec as f64 * sr,
                },
            )?;
            app.emit("deck:loaded", event).map_err(|e| e.to_string())
        });
        if let Err(message) = &result {
            let _ = app.emit(
                "deck:error",
                DeckErrorEvent {
                    deck,
                    message: message.clone(),
                },
            );
        }
        result
    })
    .await
    .map_err(|e| e.to_string())?
}

fn prepare(deck: usize, path: &str) -> Result<(Arc<DeckBuffer>, DeckLoadedEvent), String> {
    let (buffer, metadata) =
        compas_sources::decode_full(path).map_err(|e| format!("Decode failed: {e}"))?;
    let peaks = compute_peaks(&buffer.samples, WAVEFORM_BIN_FRAMES);
    let band_peaks =
        compas_dsp::analysis::band_peaks(&buffer.samples, buffer.source_rate, WAVEFORM_BIN_FRAMES);
    let (grid, key) = analyze_track(&buffer);
    let replay_gain = compas_dsp::analysis::replaygain_linear(&buffer.samples);
    let event = DeckLoadedEvent {
        deck,
        path: metadata.provider_id.clone(),
        title: metadata.title.clone(),
        artist: metadata.artist.clone(),
        duration_ms: buffer.duration_ms(),
        source_rate: buffer.source_rate,
        frames: buffer.frames(),
        bpm: grid.bpm,
        bpm_confidence: grid.confidence,
        first_beat_sec: grid.first_beat_sec,
        beat_interval_sec: grid.beat_interval_sec,
        key_camelot: key.camelot,
        key_name: key.name,
        peaks,
        band_peaks,
        replay_gain,
    };
    Ok((Arc::new(buffer), event))
}

#[tauri::command]
pub(super) async fn deck_unload(app: AppHandle, deck: usize) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        let engine = app.state::<EngineHandle>();
        let slot = engine.tracks.get(deck).ok_or("Invalid deck")?;
        let _commit = slot.commit.lock().map_err(|e| e.to_string())?;
        let ticket = engine.telemetry.request_track(deck).ok_or("Invalid deck")?;
        install(
            &engine,
            deck,
            ticket,
            AudioCommand::UnloadDeck { deck, ticket },
        )
    })
    .await
    .map_err(|e| e.to_string())?
}
