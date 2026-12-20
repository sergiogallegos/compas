// Leave the release page reachable without JavaScript or when GitHub limits requests.
const repo = "sergiogallegos/compas";
const platform = navigator.platform || "";
const mobile = /Android|iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (platform.startsWith("Mac") && navigator.maxTouchPoints > 1);
const os = /^Win/.test(platform) ? "windows" : /^Mac/.test(platform) ? "macos" :
  /^Linux/.test(platform) ? "linux" : null;
if (os && !mobile) document.querySelector(`[data-os="${os}"]`).classList.add("recommended");

const formats = {
  windows: [/\.msi$/i, /-setup\.exe$/i, /\.exe$/i],
  macos: [/\.dmg$/i],
  linux: [/\.AppImage$/i, /\.deb$/i, /\.rpm$/i],
};

async function resolveInstallers() {
  const response = await fetch(`https://api.github.com/repos/${repo}/releases/latest`);
  if (!response.ok) return;
  const release = await response.json();
  if (release.tag_name) document.getElementById("release").textContent = `Public beta · ${release.tag_name}`;
  const assets = release.assets.filter(asset =>
    asset.browser_download_url.startsWith(`https://github.com/${repo}/releases/download/`));
  for (const button of document.querySelectorAll("[data-os]")) {
    for (const pattern of formats[button.dataset.os]) {
      const matches = assets.filter(asset => pattern.test(asset.name));
      if (!matches.length) continue;
      // Let the user choose on GitHub if there are multiple CPU architectures.
      if (matches.length === 1) {
        const [asset] = matches;
        button.href = asset.browser_download_url;
        button.querySelector("small").textContent = `Download .${asset.name.split(".").pop()} ↓`;
        button.title = asset.name;
      }
      break;
    }
  }
}
resolveInstallers().catch(() => { /* Keep the original release links. */ });
