# Developer Guide — Nameplate

How to change Nameplate on your own PC, including offline. Windows, OBS 30 or newer.

## 1. What is where

| Folder | What it is | Build step? |
|---|---|---|
| `web/` | **The whole app**: dock UI (`dock.html/.js/.css`), on-air graphic (`renderer.html`), shared code (`shared.js`) | **None.** Edit and reload. |
| `plugin/` | The native OBS plugin (C++/Qt). It's a thin host: it loads `web/` into an OBS dock and a source. It also adds the OBS hotkeys and the Save window. | CMake + Visual Studio |
| `installer/` | `nameplate.iss` (Inno Setup), `obs-source.ps1` (adds or converts the source in your scenes), `build.ps1` (makes the release files) | Inno Setup 6 |
| `tests/e2e_test.py` | End-to-end test of `web/` in Chrome (about 210 checks) | Python + Playwright |
| `docs/` | SPEC, ARCHITECTURE (how the parts talk to each other), DECISIONS, ROADMAP, this guide | — |

**Most changes are in `web/` only.** Buttons, layouts, templates, animations, settings windows and import/export all live there, and need no compiler.

## 2. One-time setup

Do this once while you have internet. After that, everything below works offline.

1. **Python 3.10+** and the test browser:
   ```
   pip install playwright
   python -m playwright install chromium
   ```
2. **Inno Setup 6**: needed only to build the installer. It's already on this PC.
3. **To build the C++ plugin yourself** (optional: GitHub can build it for you, see section 5):
   - Visual Studio Installer → Visual Studio 2022 → **Modify** → tick **Desktop development with C++**. On the right, also tick **Windows 11 SDK (10.0.22621.0)**.
   - **CMake 3.28 or newer** from cmake.org. Tick "Add CMake to the PATH".
   - Run the first plugin build (section 4) **once while online**. It downloads the OBS sources, OBS libraries and Qt (about 1 GB) into `plugin\.deps`. Later builds use that folder and work offline.

## 3. Changing the app (`web/`)

1. Edit files in `web/` with any editor (VS Code is fine).
2. **Quick look in Chrome:** open `web/renderer.html` and `web/dock.html` in two tabs of the same Chrome window. Click **Show to Program** in the dock tab, and the graphic appears in the renderer tab.
3. **Check for mistakes:**
   ```
   node --check web/dock.js web/shared.js
   python tests/e2e_test.py
   ```
   It must end with `0 failure(s)`. When you add a feature, add a `check(...)` for it in `tests/e2e_test.py`.
   Offline note: the Google Fonts checks need internet. Everything else runs offline.
4. **Try it in your OBS:** close OBS, copy the files into the installed plugin, start OBS again:
   ```powershell
   Copy-Item web\* C:\ProgramData\obs-studio\plugins\obs-nameplate\data\web\ -Force
   ```
   (Or run the installer again after building it, see section 6.)

Rules that keep users' data safe. The full list is in `CLAUDE.md`:
- Plain JavaScript only: no npm, no frameworks, no build step. It must run from `file://` inside OBS.
- Never rename the saved-data names (`lt-state-v1`, `lt-program-v1`, `lt-msg-v1`, channel `obs-lower-thirds`). If the saved data changes shape, add a migration in `load()` in `dock.js`.
- Always pass user text through `LT.esc()` when building HTML.
- Nothing in a preview may ever send a `program` message.
- No messages (toasts) in the dock: only in the settings windows.

## 4. Changing the plugin (`plugin/`)

| File | What it does |
|---|---|
| `src/plugin-main.cpp` | Nameplate dock, OBS hotkeys ("Show slot with hotkey 1–9", "Hide"), first-run dock placement, plugin settings |
| `src/nameplate-source.cpp` | The **Nameplate** source: a hidden Browser Source on `renderer.html`, 1920×1080, with its own audio |
| `src/save-server.cpp` | The Save window for Export (small local helper with a secret key) |
| `src/browser-panel.hpp` | Copied from OBS (obs-browser); don't edit |
| `data/locale/en-US.ini` | All texts the plugin shows in OBS |
| `buildspec.json` | Plugin version and the OBS / Qt versions it builds against |
| `cmake/`, `CMakePresets.json` | From the official obs-plugintemplate; leave as they are |

**Build on your PC** (Developer PowerShell or a normal PowerShell, from the repo folder):
```powershell
cd plugin
cmake --preset windows-x64                                   # first time: downloads into plugin\.deps (online)
cmake --build --preset windows-x64 --config RelWithDebInfo
cmake --install build_x64 --prefix ..\release\plugin --config RelWithDebInfo
cd ..
```
**Install your build into OBS** (close OBS first):
```powershell
Copy-Item -Recurse -Force release\plugin\obs-nameplate C:\ProgramData\obs-studio\plugins\
```
Start OBS. In **Help → Log Files → View Current Log**, look for `[obs-nameplate] loaded (version …)`.

**Plugin folder layout (OBS 33 and newer):** `obs-nameplate\obs-nameplate.dll` sits directly next to `obs-nameplate\data\`. The older `obs-nameplate\bin\64bit\` layout (Nameplate 1.3.x) is marked **Legacy** by OBS 33 and may not load in OBS 34. The build and the installer use the new layout. If you copy by hand over a 1.3.x install, delete the old `bin` folder.

**Future OBS versions:** the plugin is built against OBS 31.1 headers, so it runs on 31, 32, 33 and later, as long as OBS keeps its plugin API. When a new OBS comes out, look at the log line `dock ready: … (OBS x.y.z, browser panel API n)`, run the checks in `docs/OBS_TEST_CHECKLIST.md`, and if something broke, bump `obs-studio` in `plugin/buildspec.json`.

## 5. Building with GitHub instead (online)

Push your changes to the `native-plugin` branch, or to any branch that touches `plugin/` or `web/`. GitHub Actions → **Native plugin** builds it. Open the run, download **obs-nameplate-plugin-windows**, unzip it, and copy the `obs-nameplate` folder into `C:\ProgramData\obs-studio\plugins\` (OBS closed).

## 6. Making the installer

```powershell
powershell -ExecutionPolicy Bypass -File installer\build.ps1
```
It needs the built plugin in `release\plugin\obs-nameplate` (section 4 or 5). It always takes the web files from your `web/` folder. Output in `release\`: `Nameplate-Setup-<version>.exe`, `Nameplate-<version>.zip`, `SHA256SUMS.txt`.

## 7. Debugging inside OBS

- Start OBS with the debugger port. Run this in PowerShell:
  ```powershell
  cd "C:\Program Files\obs-studio\bin\64bit"; .\obs64.exe --remote-debugging-port=9222
  ```
  Then open **http://127.0.0.1:9222** in Chrome and pick the dock, the renderer or a settings window. You get the full Chrome DevTools: console, elements, breakpoints.
- Plugin messages are in the OBS log, starting with `[obs-nameplate]`.
- The plugin keeps its own small files in `%APPDATA%\obs-studio\plugin_config\obs-nameplate\`: `hotkeys.json`, and `settings.json` (first-run flag, last export folder).
- The dock's saved data (slots, groups, styles) is in OBS's browser storage, shared by the dock and the source. Back it up with **Export**.

## 8. Releasing a new version

1. Set the version in `web/shared.js` (`LT.VERSION`), `plugin/buildspec.json` (`"version"`), the README title and `installer/nameplate.iss` (`AppVersion`).
2. Update `README.md` if buttons or setup steps changed.
3. Run the tests (section 3) and try the plugin in OBS.
4. Commit, then tag and push (online):
   ```
   git tag v1.4.0
   git push origin v1.4.0
   ```
   GitHub Actions → **Release (Windows)** builds the plugin and the installer, and attaches them to a GitHub Release.
5. **With code signing set up** (below): the release run stops twice and waits. Open SignPath, **approve** the signing request for the plugin DLL, then the one for the installer. The release appears when both are signed.

### Code signing (SignPath Foundation)

The policy users see is [`docs/CODE_SIGNING_POLICY.md`](CODE_SIGNING_POLICY.md). Keep it true: the team, what is signed, and the privacy notes (Google Fonts).

**One-time setup** (after SignPath Foundation accepts the project):
1. In SignPath, the project slug must be `obs-nameplate` with a signing policy `release-signing`, approval by hand.
2. Create two artifact configurations, `plugin-dll` and `installer`, from the files in [`.signpath/artifact-configurations/`](../.signpath/artifact-configurations/).
3. Link the GitHub repository as a trusted build system (SignPath's GitHub connector), as SignPath's instructions say.
4. In GitHub: **Settings → Secrets and variables → Actions**:
   - **Variables:** `SIGNPATH_ORGANIZATION_ID` = your SignPath organization ID.
   - **Secrets:** `SIGNPATH_API_TOKEN` = an API token of a SignPath CI user that may submit signing requests.

Without these two settings, the release workflow skips signing and builds unsigned files, as before.

**Rules to keep** (SignPath Foundation conditions):
- Sign only Nameplate's own files built by GitHub Actions from this repository. Never add other people's binaries.
- Every signed file has product name **Nameplate - Lower Thirds for OBS** (`plugin/buildspec.json` `displayName`, `installer/nameplate.iss`) and the release version.
- Use multi-factor authentication on GitHub and SignPath.

## 9. What needs internet

| Needs internet | Works offline |
|---|---|
| First plugin build (downloads to `plugin\.deps`) | Editing `web/`, tests (except Google Fonts checks), later plugin builds |
| Pushing to GitHub, GitHub builds, releases | Building the installer, installing into OBS, debugging |
| Google Fonts in the graphic | Uploaded fonts, logos, sounds |
