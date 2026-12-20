import test from "node:test";
import assert from "node:assert/strict";
import { effectiveKey } from "../src/lib/ipc.ts";
import { visibleRows, emptyDeck, TRACK_HEIGHT } from "../src/lib/library.ts";

test("key updates agree in both notations and preserve original metadata", () => {
  const meta = Object.freeze({ key_camelot: "7B", key_name: "F" });
  assert.equal(effectiveKey(meta, 1, "camelot"), "2B");
  assert.equal(effectiveKey(meta, 1, "musical"), "F#");
  assert.equal(effectiveKey(meta, 0, "camelot"), "7B");
});

test("automatic loads skip busy and occupied decks without fallback", () => {
  assert.equal(emptyDeck(["a", undefined, undefined, "d"], 2), 2);
  assert.equal(emptyDeck(["a", "b", "c", "d"], 0), -1);
  assert.equal(emptyDeck([undefined, undefined, undefined, undefined], 15), -1);
});

test("10,000-track library keeps a bounded visible window across resize, filtering and scroll", () => {
  for (const count of [0, 4, 10000]) {
    for (const height of [90, 240, 800]) {
      for (let top = 0; top <= 380000; top += 200) {
        const { first, last, before, after } = visibleRows(count, top, height);
        assert.ok(first >= 0 && first <= last && last <= count);
        assert.ok(last - first <= Math.ceil(height / TRACK_HEIGHT) + 11);
        assert.ok(before <= top && last * TRACK_HEIGHT >= Math.min(top + height, count * TRACK_HEIGHT));
        assert.equal(before + (last - first) * TRACK_HEIGHT + after, count * TRACK_HEIGHT);
      }
    }
  }
});
