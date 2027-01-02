import { useCallback, useEffect, useState } from "react";
import {
  inTauri, listOutputDevices, showError, startBoothOutput, startCueOutput,
  stopBoothOutput, stopCueOutput,
} from "../lib/ipc.ts";

const outputs = {
  cue: { start: startCueOutput, stop: stopCueOutput },
  booth: { start: startBoothOutput, stop: stopBoothOutput },
};

export async function toggleMonitor(
  output: keyof typeof outputs,
  device: string | null,
  connectedName: string | null,
  confirm: (name: string | null) => void,
) {
  try {
    if (connectedName !== null) {
      await outputs[output].stop();
      confirm(null);
    } else {
      confirm(await outputs[output].start(device ?? undefined));
    }
  } catch (error) {
    void showError(error);
  }
}

export function useMonitor(output: keyof typeof outputs, onStart: () => void) {
  const [devices, setDevices] = useState<string[]>([]);
  const [device, setDevice] = useState<string | null>(null);
  const [connectedName, setConnectedName] = useState<string | null>(null);

  const rescan = useCallback(() => {
    if (inTauri()) listOutputDevices().then(setDevices).catch(() => {});
  }, []);

  useEffect(rescan, [rescan]);

  const toggle = useCallback(() => toggleMonitor(output, device, connectedName, (name) => {
    setConnectedName(name);
    if (name !== null) onStart();
  }), [output, device, connectedName, onStart]);

  return { devices, device, setDevice, rescan, enabled: connectedName !== null, connectedName, toggle };
}
