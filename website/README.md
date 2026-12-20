# compas — website

Static site for compas. No build step — plain HTML/CSS/JS.

Pages:
- `index.html` — landing page (screenshot, features, download, sponsorship).
- `manual.html` — user manual with a versioned feature guide.
- `privacy.html` — privacy policy.

## Local preview
Open `index.html` in a browser, or serve the folder:

```bash
npx serve website        # or: python -m http.server -d website 8080
```

## Deploy — Cloudflare Pages (live host)

`compasaudio.com` is served by **Cloudflare Pages** from this repo. To (re)connect:

1. Cloudflare dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**;
   pick the `sergiogallegos/compas` repo.
2. Build settings: **Framework preset = None**, **Build command = (empty)**,
   **Build output directory = `website`**. Save & deploy.
3. **Custom domains** → add `compasaudio.com` (and `www`). Since the domain's DNS is already on
   Cloudflare, the records are created automatically; HTTPS is provisioned for you.

Every push to `main` redeploys automatically. The `CNAME` file in this folder is a GitHub Pages
artifact and is ignored by Cloudflare Pages — harmless to leave, since it documents the domain.

> Alternative: any static host works (publish directory `website`, no build command). For GitHub
> Pages, set the Pages source to this folder and point a Cloudflare DNS record at GitHub Pages.

## Download buttons
The three platform buttons default to `https://github.com/sergiogallegos/compas/releases/latest`.
Once the release workflow publishes Windows (`.msi`/`.exe`), macOS (`.dmg`), and Linux
(`.AppImage`/`.deb`/`.rpm`) artifacts as release assets, those links resolve to the latest build.
`downloads.js` highlights the matching desktop OS. Missing or ambiguous installers fall back to the release page. The GitHub Sponsors destination follows `.github/FUNDING.yml`.

## Before deployment

Run `node scripts/check-website.mjs` from the repository root. Check the manual version and
privacy disclosures against the app. Keep upcoming features labeled as previews until the
corresponding GitHub release is public. Follow [the release checklist](../docs/RELEASING.md).

## Assets
Run `npm --prefix apps/compas-dj/frontend run icons` from the repository root to refresh
the web and README logos from the desktop SVG. The current screenshot shows an earlier beta.
Use a clean library with redistributable tracks for replacement screenshots. Update both the
hero image and social metadata when replacing the asset.
