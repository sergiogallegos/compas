import type { AuxApi } from "../hooks/useAux";
import type { BoothApi } from "../hooks/useBooth";
import type { CueApi } from "../hooks/useCue";
import type { InternalClockApi } from "../hooks/useInternalClock";
import { exportDiagnostics, type KeyNotation } from "../lib/ipc";
import { Aux, Booth, InternalClock } from "./Mixer";
import { Icon } from "./icons";

export function SettingsPanel({
  aux,
  booth,
  cue,
  clock,
  contrast,
  onToggleContrast,
  keyNotation,
  onToggleKeyNotation,
  deckCount,
  onToggleDeckCount,
  onOpenKeys,
  onOpenMap,
  onOpenPads,
  onOpenControllers,
  onClose,
}: {
  aux: AuxApi;
  booth: BoothApi;
  cue: CueApi;
  clock: InternalClockApi;
  contrast: boolean;
  onToggleContrast: () => void;
  keyNotation: KeyNotation;
  onToggleKeyNotation: () => void;
  deckCount: 2 | 4;
  onToggleDeckCount: () => void;
  onOpenKeys: () => void;
  onOpenMap: () => void;
  onOpenPads: () => void;
  onOpenControllers: () => void;
  onClose: () => void;
}) {
  return (
    <div className="panel-overlay" onClick={onClose}>
      <div className="panel settings-panel" onClick={(e) => e.stopPropagation()}>
        <div className="panel-head">
          <h3>Settings</h3>
          <button className="chip" onClick={onClose}>Close</button>
        </div>
        <section className="settings-audio" aria-labelledby="settings-audio-heading">
          <div className="settings-section-head">
            <h4 id="settings-audio-heading">Audio devices</h4>
            <button
              className="chip settings-rescan"
              onClick={() => {
                aux.rescan();
                cue.rescan();
                booth.rescan();
              }}
            >
              Rescan
            </button>
          </div>
          <div className="settings-device-list">
            <DevicePicker
              icon="headphones"
              label="Headphones"
              value={cue.device}
              devices={cue.devices}
              defaultLabel="Default output"
              disabled={cue.enabled}
              status={cue.enabled ? `On: ${cue.connectedName ?? "selected output"}` : "Off"}
              onChange={cue.setDevice}
            />
            <DevicePicker
              icon="sliders"
              label="Booth"
              value={booth.device}
              devices={booth.devices}
              defaultLabel="Default output"
              disabled={booth.enabled}
              status={booth.enabled ? `On: ${booth.connectedName ?? "selected output"}` : "Off"}
              onChange={booth.setDevice}
            />
            <DevicePicker
              icon="mic"
              label="Aux input"
              value={aux.device}
              devices={aux.devices}
              defaultLabel="Default input"
              disabled={aux.enabled}
              status={aux.enabled ? `On: ${aux.connectedName ?? "selected input"}` : "Off"}
              onChange={aux.setDevice}
            />
          </div>
        </section>
        <section className="settings-audio" aria-labelledby="settings-io-heading">
          <div className="settings-section-head">
            <h4 id="settings-io-heading">Input &amp; monitoring</h4>
          </div>
          <div className="settings-io-list">
            <Booth booth={booth} />
            <Aux aux={aux} />
            <InternalClock clock={clock} />
          </div>
        </section>
        <div className="settings-grid">
          <button className={`settings-tile ${contrast ? "settings-tile--on" : ""}`} onClick={onToggleContrast}>
            <Icon name="sun" size={18} />
            <span>High contrast</span>
          </button>
          <button className="settings-tile" onClick={onToggleKeyNotation}>
            <Icon name="music" size={18} />
            <span>Key: {keyNotation === "camelot" ? "Camelot (8A)" : "Musical (C#m)"}</span>
          </button>
          <button className="settings-tile" onClick={onToggleDeckCount}>
            <Icon name="sliders" size={18} />
            <span>Decks: {deckCount === 2 ? "2" : "4"}</span>
          </button>
          <button className="settings-tile" onClick={onOpenKeys}>
            <Icon name="music" size={18} />
            <span>Synth</span>
          </button>
          <button className="settings-tile" onClick={onOpenMap}>
            <Icon name="sliders" size={18} />
            <span>MIDI map</span>
          </button>
          <button className="settings-tile" onClick={onOpenPads}>
            <Icon name="pads" size={18} />
            <span>Sampler</span>
          </button>
          <button className="settings-tile" onClick={onOpenControllers}>
            <Icon name="sliders" size={18} />
            <span>Controllers</span>
          </button>
          <button
            className="settings-tile"
            onClick={() => void exportDiagnostics({ keyNotation, deckCount, highContrast: contrast })}
            title="Save a diagnostics bundle (.zip) for a bug report — no audio"
          >
            <Icon name="sliders" size={18} />
            <span>Diagnostics</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function DevicePicker({
  icon,
  label,
  value,
  devices,
  defaultLabel,
  disabled,
  status,
  onChange,
}: {
  icon: "headphones" | "mic" | "sliders";
  label: string;
  value: string | null;
  devices: string[];
  defaultLabel: string;
  disabled: boolean;
  status: string;
  onChange: (name: string | null) => void;
}) {
  return (
    <label className="settings-device-row">
      <span className="settings-device-title">
        <Icon name={icon} size={16} />
        <span>{label}</span>
      </span>
      <select
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || null)}
        disabled={disabled}
      >
        <option value="">{defaultLabel}</option>
        {value !== null && !devices.includes(value) && (
          <option value={value} disabled>{value} (Unavailable)</option>
        )}
        {devices.map((device) => (
          <option key={device} value={device}>{device}</option>
        ))}
      </select>
      <span className="settings-device-status">{status}</span>
    </label>
  );
}
