// Regenerate every shipped desktop icon and web mark from one vector master.
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../../../", import.meta.url));
const app = join(root, "apps/compas-dj/src-tauri");
const temp = mkdtempSync(join(tmpdir(), "compas-icons-"));
try {
  const cli = fileURLToPath(import.meta.resolve("@tauri-apps/cli/tauri.js"));
  execFileSync(process.execPath, [cli, "icon", join(app, "app-icon.svg"), "-o", temp]);
  for (const name of ["32x32.png", "64x64.png", "128x128.png", "128x128@2x.png", "icon.png", "icon.ico", "icon.icns"]) {
    copyFileSync(join(temp, name), join(app, "icons", name));
  }
  for (const folder of ["docs", "website"]) {
    copyFileSync(join(temp, "icon.png"), join(root, folder, "assets/logo.png"));
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
