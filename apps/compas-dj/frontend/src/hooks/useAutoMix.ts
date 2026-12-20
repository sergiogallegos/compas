import { useCallback, useEffect, useRef, useState } from "react";
import { autoMix, showError } from "../lib/ipc";
import type { DeckController } from "./useDeck";

// React selects a pair. The entire fade, including the bass swap, runs on the device clock.
export function useAutoMix(decks: [DeckController, DeckController], transitioning: boolean, otherLive: boolean) {
  const [enabled, setEnabled] = useState(false);
  const latest = useRef({ decks, transitioning, otherLive });
  latest.current = { decks, transitioning, otherLive };

  const attempt = useCallback((automatic: boolean) => {
    const { decks, transitioning, otherLive } = latest.current;
    if (transitioning || otherLive || decks.some(d => !d.state.dsp || !d.state.meta || d.state.loading)) return;
    const [a, b] = decks;
    if (a.state.playing === b.state.playing) return;
    const [live, target] = a.state.playing ? [a, b] : [b, a];
    const { meta, frame, rate, tempo } = live.state;
    if (!meta) return;
    if (automatic) {
      const remaining = (meta.frames - frame) / (rate || meta.source_rate * tempo);
      if (remaining > 32 * 60 / Math.max(60, (meta.bpm || 120) * tempo)) return;
    }
    autoMix(live.deck, target.deck).catch(e => {
      setEnabled(false);
      void showError(e);
    });
  }, []);

  useEffect(() => {
    if (!enabled) return;
    const id = window.setInterval(() => attempt(true), 500);
    return () => clearInterval(id);
  }, [enabled, attempt]);

  return { enabled, transitioning, toggle: () => setEnabled(v => !v), mixNow: () => attempt(false) };
}
