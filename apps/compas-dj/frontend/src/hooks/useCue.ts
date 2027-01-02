import { useCallback, useState } from "react";
import { useMonitor } from "./useMonitor";
import { setCueMix, setCueVolume, setDeckCue } from "../lib/ipc";

/**
 * Headphone / cue monitoring: pick a 2nd output device, then pre-listen (PFL) any decks on it
 * without affecting the master. The engine sums cued decks into a cue bus, blends it with the
 * master (`mix`), and plays it on the chosen device. All control state lives here; the audio
 * runs entirely in the engine.
 */
export interface CueApi extends ReturnType<typeof useMonitor> {
  /** Cue/master blend (0 = cue only, 1 = master only) and headphone level. */
  mix: number;
  setMix: (v: number) => void;
  volume: number;
  setVolume: (v: number) => void;
  /** Which decks are currently PFL'd to the headphones. */
  cued: Set<number>;
  toggleDeckCue: (deck: number) => void;
}

export function useCue(): CueApi {
  const [mix, setMixState] = useState(0); // start fully on the cue bus
  const [volume, setVolumeState] = useState(0.8);
  const [cued, setCued] = useState<Set<number>>(new Set());

  const monitor = useMonitor("cue", useCallback(() => {
    setCueMix(mix).catch(() => {});
    setCueVolume(volume).catch(() => {});
  }, [mix, volume]));

  const setMix = useCallback((v: number) => {
    setMixState(v);
    setCueMix(v).catch(() => {});
  }, []);

  const setVolume = useCallback((v: number) => {
    setVolumeState(v);
    setCueVolume(v).catch(() => {});
  }, []);

  const toggleDeckCue = useCallback((deck: number) => {
    setCued((cur) => {
      const next = new Set(cur);
      const active = !next.has(deck);
      if (active) next.add(deck);
      else next.delete(deck);
      setDeckCue(deck, active).catch(() => {});
      return next;
    });
  }, []);

  return {
    ...monitor,
    mix,
    setMix,
    volume,
    setVolume,
    cued,
    toggleDeckCue,
  };
}
