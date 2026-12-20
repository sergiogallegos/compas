# Compás DJ release checklist

## Before tagging

1. Use a reviewed commit on the release branch. Match the Cargo workspace, Tauri and frontend versions and both lockfiles. Prepare `docs/releases/vX.Y.Z.md`, the changelog, user manual, privacy disclosures and website. Keep downloads pointed at the latest published build.
2. Run the following from the repository root with stable Rust 1.94+ (Edition 2024), Node 22.12+ and desktop build prerequisites. Substitute the planned tag. Finish the tests before packaging to avoid competing builds in Cargo's target directory.

```sh
node scripts/check-versions.mjs v0.2.0
node scripts/check-website.mjs
npm --prefix apps/compas-dj/frontend ci
npm --prefix apps/compas-dj/frontend test
npm --prefix apps/compas-dj/frontend run build
cargo fmt --all -- --check
cargo test --workspace --locked
cargo clippy --workspace --all-targets --locked -- -D warnings
cargo test --release -p compas-audio four_deck_recording_stress -- --nocapture
```

3. Verify the app icon in the taskbar or Dock, the installer and the site. After changing the master artwork, run `npm --prefix apps/compas-dj/frontend run icons` and review the generated desktop icons and both logo copies.
4. Test a clean install and an upgrade from the last published version on a disposable library. Check saved cues, loops and crates. Import a crate ZIP on a second machine, reopen a recording and inspect an exported diagnostics bundle. Complete the [live hardware checks](../ROADMAP.md#live-hardware-acceptance) and log results with the build SHA.
5. Confirm CI passes and the repository updater secret still matches the embedded public key. Keep private keys out of the repository. See [signing setup](../CONTRIBUTING.md#release-setup-one-time-maintainer-only). OS publisher signing remains separate.

## Linux packaging

The release workflow sets the Linux bundle product name to `Compas DJ` so the derived RPM name
is ASCII. The window title remains Compás DJ. If only Linux packaging fails, correct the workflow
on main and use its manual run with `linux_tag` set to the existing draft tag. This checks out
the tagged source and rebuilds only Linux. Check the combined updater manifest afterward.

## Draft and launch

- After maintainer approval, tag the reviewed commit with the exact version and push only that tag. The release workflow creates a **draft**. A partial draft can exist if one runner fails.
- Wait for all three runners. Match the tag, SHA and release notes. Check Windows MSI/EXE, macOS DMG and Linux AppImage/DEB, the updater archives and signatures, and every platform URL in `latest.json`. Download and smoke-test the actual installers. Keep a failed draft unpublished.
- On approval, publish the draft as the latest release. Verify the download links on [compasaudio.com](https://compasaudio.com), test the in-app update from the previous version, and record the release date and results in the changelog and status page.
- If installation or update fails, stop the rollout, restore the previous known-good latest release and investigate. Users who already upgraded need a tested higher-version fix. Do not reuse a published tag.
