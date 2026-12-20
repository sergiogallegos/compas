// Offline checks for local links, funding destinations and installer selection.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";

const site = new URL("../website/", import.meta.url);
const read = file => readFileSync(new URL(file, site), "utf8");
const native = new URL("../apps/compas-dj/src-tauri/", site);
const { bundle, version } = JSON.parse(read(new URL("tauri.conf.json", native)));
const icon = name => {
  assert.ok(bundle.icon.includes("icons/" + name), name + " missing from desktop bundle");
  return readFileSync(new URL("icons/" + name, native));
};
const logo = icon("icon.png");
for (const path of ["assets/logo.png", "../docs/assets/logo.png"]) {
  assert.ok(logo.equals(readFileSync(new URL(path, site))), "Outdated logo in " + path);
}
for (const [name, size] of [["32x32.png", 32], ["64x64.png", 64], ["128x128.png", 128], ["128x128@2x.png", 256], ["icon.png", 512]]) {
  const png = icon(name);
  assert.equal(png.readUInt32BE(16), size, name);
  assert.equal(png.readUInt32BE(20), size, name);
}
assert.equal(icon("icon.icns").toString("ascii", 0, 4), "icns");
assert.ok(icon("icon.ico").readUInt16LE(4) > 1, "Expected multi-size Windows icon");
assert.ok(read("manual.html").includes(version), "Manual version mismatch");
const sponsor = read("../.github/FUNDING.yml").match(/github:\s*\[([\w-]+)\]/)?.[1];
assert.ok(sponsor);
for (const page of ["index.html", "manual.html", "privacy.html"]) {
  const text = read(page);
  assert.ok(text.includes('href="https://github.com/sponsors/' + sponsor + '"'), page);
  const ids = [...text.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
  assert.equal(new Set(ids).size, ids.length, page);
  for (const [, link] of text.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const url = new URL(link, new URL(page, site));
    if (url.protocol !== "file:") continue;
    assert.ok(existsSync(url), page + " → " + link);
    if (url.hash) assert.ok(read(url).includes('id="' + url.hash.slice(1) + '"'), link);
  }
}

const base = "https://github.com/sergiogallegos/compas/releases/";
async function check(names, expected, ok = true) {
  const links = ["windows","macos","linux"].map(os => ({
    dataset: { os }, href: base + "latest", querySelector: () => ({}),
  }));
  const assets = names.map(name => ({ name, browser_download_url: base + "download/v1/" + name }));
  await runInNewContext(read("downloads.js"), {
    navigator: { platform: "", userAgent: "" },
    fetch: async () => ({ ok, json: async () => ({ assets }) }),
    document: { querySelectorAll: () => links },
  });
  assert.deepEqual(links.map(link => link.href.split("/").pop()), expected);
}
await check(["dj.msi", "dj.exe", "dj.dmg", "dj.AppImage"], ["dj.msi","dj.dmg","dj.AppImage"]);
await check(["arm.dmg", "intel.dmg"], ["latest","latest","latest"]);
await check(["dj.msi"], ["latest","latest","latest"], false);
console.log("Desktop icons, logos, manual, website links, funding and installer fallbacks passed");
