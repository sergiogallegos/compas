export const TRACK_HEIGHT = 38;

export function visibleRows(count: number, top: number, height: number) {
  const visible = Math.ceil(height / TRACK_HEIGHT);
  const first = Math.max(0, Math.min(count - visible, Math.floor(top / TRACK_HEIGHT)) - 5);
  const last = Math.min(count, first + visible + 11);
  return { first, last, before: first * TRACK_HEIGHT, after: (count - last) * TRACK_HEIGHT };
}

export function emptyDeck(paths: (string | undefined)[], loadingMask: number) {
  return paths.findIndex((path, i) => !path && !(loadingMask & (1 << i)));
}
