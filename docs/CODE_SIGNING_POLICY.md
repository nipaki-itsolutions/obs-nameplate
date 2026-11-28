# Code signing policy

Planned: free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

**Status:** applied for on 2026-11-28 and declined for now (not enough public visibility yet); we will apply again. Releases are **not signed** until then. Releases are listed on the [Releases page](https://github.com/nipaki-itsolutions/obs-nameplate/releases); each release says whether its files are signed. Until then, check downloads against `SHA256SUMS.txt` on the Releases page.

## What is signed

| File | What it is |
|---|---|
| `Nameplate-Setup-<version>.exe` | The Windows installer (Inno Setup) |
| `obs-nameplate.dll` | The OBS plugin, inside the installer and inside `Nameplate-<version>.zip` |

Both have the product name **Nameplate - Lower Thirds for OBS** and the release version in their file properties.

## How a release is built and signed

1. All source code, build scripts and CI configuration are in this repository: https://github.com/nipaki-itsolutions/obs-nameplate
2. A release starts when a version tag (`v*`) is pushed. GitHub Actions ([`.github/workflows/release.yml`](../.github/workflows/release.yml)) builds the plugin from source (CMake, Visual Studio, OBS headers pinned in `plugin/buildspec.json`), then the installer (Inno Setup).
3. The built files are sent to SignPath for signing, and the signing is **approved by hand** for every release by an approver (below).
4. Only files built from this repository's own source code are signed. Nameplate contains no third-party binaries.

## Team and roles

The project is maintained by the GitHub organization [NiPaKi IT Solutions](https://github.com/nipaki-itsolutions). When people join or leave the team, this table is updated.

| Role | Who |
|---|---|
| Committers and reviewers | [Nicko (paper14)](https://github.com/paper14), the project's author and maintainer |
| Approvers | [Nicko (paper14)](https://github.com/paper14) |

Changes from anyone outside the team (pull requests) are reviewed by a team member before they are merged. All team members use multi-factor authentication for GitHub and SignPath.

## Privacy policy

Nameplate does not collect, store or send any personal data, and it has no telemetry, tracking or update check. Your slots, groups and styles are saved only on your computer, in OBS's browser storage.

This program will not transfer any information to other networked systems unless specifically requested by the user or the person installing or operating it, with this one exception:

- **Google Fonts:** the dock's own fonts (Inter, Space Grotesk), and any Google Font you choose for a lower third, are downloaded from Google's servers (`fonts.googleapis.com`, `fonts.gstatic.com`). Like any web request, this sends your IP address and normal browser headers to Google. See the [Google Privacy Policy](https://policies.google.com/privacy). Uploaded fonts work without this, and the program works offline (the standard fonts then fall back to system fonts).

Network connections that stay on your computer:

- The plugin's helper for the Save window, settings windows and "Open as a window" listens only on `127.0.0.1` (this computer), with a random secret key.
- **Use OBS WebSocket** (off by default) connects only to the OBS WebSocket address you enter, normally `ws://127.0.0.1:4455` on the same computer.

## License

GPL-2.0-or-later. See [LICENSE](../LICENSE).
