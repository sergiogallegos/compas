#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(fileURLToPath(new URL("..", import.meta.url)));

function read(path) {
  return readFileSync(join(root, path), "utf8");
}

function cargoWorkspaceVersion() {
  const cargo = read("Cargo.toml");
  const workspacePackage = cargo.match(/\[workspace\.package\]([\s\S]*?)(?:\n\[|$)/);
  if (!workspacePackage) {
    throw new Error("Cargo.toml is missing [workspace.package]");
  }
  const version = workspacePackage[1].match(/^\s*version\s*=\s*"([^"]+)"/m);
  if (!version) {
    throw new Error("Cargo.toml [workspace.package] is missing version");
  }
  return version[1];
}

const lock = JSON.parse(read("apps/compas-dj/frontend/package-lock.json"));
const versions = {
  "package-lock.json": lock.version,
  "package-lock.json root package": lock.packages[""].version,
  "Cargo.toml [workspace.package]": cargoWorkspaceVersion(),
  "apps/compas-dj/src-tauri/tauri.conf.json": JSON.parse(
    read("apps/compas-dj/src-tauri/tauri.conf.json"),
  ).version,
  "apps/compas-dj/frontend/package.json": JSON.parse(
    read("apps/compas-dj/frontend/package.json"),
  ).version,
};

const cargoLock = read("Cargo.lock");
for (const name of ["core", "audio", "dsp", "sources", "script", "dj"]) {
  const entry = cargoLock.split('name = "compas-' + name + '"')[1];
  versions["Cargo.lock compas-" + name] = entry?.trimStart().match(/^version = "([^"]+)"/)?.[1];
}
if (process.argv[2]) {
  const tag = process.argv[2];
  if (tag !== "v" + versions["Cargo.toml [workspace.package]"]) {
    throw new Error("Release tag does not match workspace version: " + tag);
  }
  if (read("docs/releases/" + tag + ".md").split(/\r?\n/, 1)[0] !== "# Compás DJ " + tag.slice(1)) {
    throw new Error("Missing or mismatched release notes for " + tag);
  }
}

const unique = new Set(Object.values(versions));
if (unique.size === 1) {
  console.log(`Versions match: ${[...unique][0]}`);
  process.exit(0);
}

console.error("Version mismatch:");
for (const [file, version] of Object.entries(versions)) {
  console.error(`  ${file}: ${version}`);
}
process.exit(1);
