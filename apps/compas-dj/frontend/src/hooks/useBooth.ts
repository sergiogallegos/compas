import { useCallback, useState } from "react";
import { useMonitor } from "./useMonitor";
import { setBoothVolume } from "../lib/ipc";

/** Booth / monitor output: post-master mix on an optional third output device. */
export interface BoothApi extends ReturnType<typeof useMonitor> {
  volume: number;
  setVolume: (v: number) => void;
}

export function useBooth(): BoothApi {
  const [volume, setVolumeState] = useState(0.8);

  const monitor = useMonitor("booth", useCallback(() => {
    setBoothVolume(volume).catch(() => {});
  }, [volume]));

  const setVolume = useCallback((v: number) => {
    setVolumeState(v);
    setBoothVolume(v).catch(() => {});
  }, []);

  return {
    ...monitor,
    volume,
    setVolume,
  };
}
