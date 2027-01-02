import test from "node:test";
import assert from "node:assert/strict";
import { effectiveKey } from "../src/lib/ipc.ts";
import { visibleRows, emptyDeck, TRACK_HEIGHT } from "../src/lib/library.ts";
import { mockIPC, clearMocks } from "@tauri-apps/api/mocks";
import { toggleMonitor } from "../src/hooks/useMonitor.ts";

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

for (const output of ["cue", "booth"]) {
  test(`${output} reports failures, retries the selection and only uses default on request`, async (t) => {
    globalThis.window = {};
    t.after(() => {
      clearMocks();
      delete globalThis.window;
    });
    const starts = [];
    const errors = [];
    let fail = true;
    mockIPC((cmd, args) => {
      if (cmd === "plugin:dialog|message") {
        errors.push([args.kind, args.message]);
        return;
      }
      if (cmd === `start_${output}_output`) {
        starts.push(args.device);
        if (fail) throw "missing output";
        return args.device ?? "System";
      }
      assert.equal(cmd, `stop_${output}_output`);
      if (fail) throw "stop failed";
    });

    let connected = null;
    const toggle = (device) => toggleMonitor(output, device, connected, name => { connected = name; });
    await toggle("Phones");
    assert.equal(connected, null);
    assert.deepEqual(errors, [["error", "missing output"]]);
    fail = false;
    await toggle("Phones");
    assert.equal(connected, "Phones");
    fail = true;
    await toggle("Phones");
    assert.equal(connected, "Phones");
    assert.deepEqual(errors.at(-1), ["error", "stop failed"]);
    fail = false;
    await toggle("Phones");
    assert.equal(connected, null);
    await toggle(null);
    assert.equal(connected, "System");
    assert.deepEqual(starts, ["Phones", "Phones", null]);
  });
}
