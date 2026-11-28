# CLAUDE.md — Nameplate - Lower Thirds for OBS

Context for Claude Code. Read this first, then `docs/ROADMAP.md` for what to do next. Human developer guide (offline editing, building): `docs/DEVELOPER_GUIDE.md`.

## What this is
**Nameplate - Lower Thirds for OBS** is a free (GPL-2.0-or-later) lower-thirds tool for OBS Studio, built to match the features of paid lower-third plugins. Owner: Nicko (Philippines). Repo: https://github.com/nipaki-itsolutions/obs-nameplate (public; moved from paper14/obs-nameplate on 2026-11-28 to the NiPaKi IT Solutions organization so others can maintain it). Commit email for this repo: nipaki.itsolutions@gmail.com. Short in-app name: **Nameplate**.

Current state: **v1.3.0 = native plugin** (branch `native-plugin`: `plugin/` hosts `web/` in an OBS dock + Nameplate source, OBS hotkeys, Save window; installer converts the 1.2 web-build dock/sources) on top of the **web build** (HTML/CSS/vanilla JS) that works today inside OBS as a Custom Browser Dock + Browser Sources. Tested in headless Chrome and, via obs-websocket, in **OBS 32.2.2 on Windows** (browser sources and the Custom Browser Dock). Next big step: wrap it in a **native C++ OBS plugin** with a one-click installer (see `docs/ROADMAP.md`).

## Repo layout
```
web/                 The product today (no build step; open files directly)
  dock.html/.js/.css   Control dock (OBS Custom Browser Dock)
  renderer.html        Graphic output. ?output=preview is retired (renders nothing — old "Show to Preview" sources);
                       ?preview=1 = the small preview iframe inside the dock
  shared.js            Templates, defaults, placement math, message bus, obs-websocket client
plugin/              Native OBS plugin (C++/Qt, obs-plugintemplate): Nameplate dock, OBS hotkeys, Nameplate source; CI .github/workflows/plugin.yml (see docs/ARCHITECTURE.md)
samples/             sample-guests.csv
installer/           nameplate.iss (Inno Setup 6, per-user, adds the OBS dock to user.ini; /OBSCONFIG=<file> for tests) + obs-source.ps1 (adds/removes the Nameplate browser source in the current scene collection, JSON-safe, backs up) + build.ps1 (release\: Setup.exe, .zip, SHA256SUMS.txt)
tests/e2e_test.py    Playwright end-to-end test (dock + Program + Preview renderers)
design/mockup/       UI mockup source (Claude Design canvas .dc.html files + canvas.json)
design/screenshots/  Screenshots of the working web build
docs/                SPEC, ARCHITECTURE (incl. message protocol), DESIGN, DECISIONS, ROADMAP
README.md            End-user install guide (keep it in sync with behaviour)
```

## Commands
```bash
# end-to-end test (needs Python 3.10+)
pip install playwright && python -m playwright install chromium
python tests/e2e_test.py                       # or: CHROME=/path/to/chrome python tests/e2e_test.py
node --check web/dock.js web/shared.js         # quick syntax check
powershell -ExecutionPolicy Bypass -File installer\build.ps1   # Windows release files into release\ (needs Inno Setup 6)
```
Manual test: open `web/renderer.html` and `web/dock.html` in the same Chrome profile (two tabs) and click **Show to Program**.

## Rules for working in this repo
- **No build step and no dependencies in `web/`.** Plain ES2019 JS, no frameworks, no npm. OBS's embedded Chromium (CEF) must run it from `file://`.
- **Keep storage/channel names** (`lt-state-v1`, `lt-program-v1`, `lt-msg-v1`, channel `obs-lower-thirds`; `lt-cue-v1` is retired — never reuse it). Users already have saved data under them. If the schema changes, add a migration in `load()` (dock.js), never rename silently.
- **Never put user text into HTML unescaped.** The dock builds HTML strings; always use `LT.esc()`. The renderer uses `textContent`.
- **Settings windows**: pop-ups driven by the dock. With the plugin (Windows) they become modals over OBS (`askModal()` → plugin `/modal`, see ARCHITECTURE). Keep window titles stable at open: the plugin finds the window by its title.
- **Program is sacred.** Anything that is a "preview" (the settings-window iframe `?preview=1`) must never send a `program` message. "Show to Preview" + Sample text were removed in v1.2 (owner: the settings-window preview is enough); a `?output=preview` renderer must stay empty so old sources can't double the graphic on air.
- **No messages (toasts) in the dock** (owner, 2026-11-28): they show only in the settings window where the action happened; errors are the only exception. Undo for dock actions is **Ctrl+Z**. No hint text under the slot list either.
- **Every settings section has a Reset with Undo** (`withUndo()` / `resetStyleSection()`). Keep that pattern for new sections.
- **Defaults agreed with the owner** (see `docs/DECISIONS.md`): Show to Program is the main action; edits to the on-air slot go to Program immediately unless *Hold my edits* is on; hotkeys stay with the slot (not its position).
- Run `tests/e2e_test.py` after changes; add a check for every new feature.
- Update `README.md` (user guide) whenever setup steps or button names change.
- The owner works on Windows and talks to Claude from a phone: keep explanations short and plain.

## Verified inside OBS 32.2.2 (2026-11-27, Windows, via obs-websocket + source screenshots)
1. **Messaging between `file://` browser sources works** (BroadcastChannel present, origin `file://`): program and hide arrive live. **Custom Browser Dock → sources also works** (owner clicked Show to Program; a listener source got every message via both BroadcastChannel and the `storage` event; docks and sources share one CEF profile at `%APPDATA%/obs-studio/plugin_config/obs-browser`). OBS 30/31 not tested.
2. **`obsSourceActiveChanged` fires on change only — never on load**, and no `obsstudio.*` call reports it at the default page permission. This is why the old Studio-Mode "Show to Preview" source was unreliable; it was removed in v1.2. Keep this in mind for any feature that depends on knowing whether a source is on Program.
3. **obs-websocket fallback works** (auth + `BroadcastCustomEvent` → renderer `?ws=`).
4. **Custom Browser Docks allow pop-ups**: the slot settings window (`window.open('')` about:blank) opens centred on screen (owner confirmed). The in-dock dialog fallback stays for setups that block pop-ups.
   **OBS blocks `window.close()`** in docks *and* in the pop-ups they open (obs-browser `OnLoadStart` sets `window.close = () => console.log('OBS browser docks cannot be closed using JavaScript.')` on every main frame). `closeWindow()` in dock.js falls back to the native `close` of a fresh inner iframe, called on the settings window — verified closing all three windows in OBS 32.2.2 with the dock unaffected. Never use it on the dock itself.
5. **OBS docks can't save files** (OBS 33.0.3): no `showSaveFilePicker`, and `<a download>` is silently dropped (no CefDownloadHandler in obs-browser panels). Inside OBS (`inObs()`: UA contains `OBS/`) Export copies the package (Notepad → Save as) and Import has **Paste package**. File *open* dialogs (`<input type=file>`) do work. The native plugin should provide a real Save dialog.
6. **Checklist run in OBS 33.0.3 (2026-11-28, v1.2.1 installer)**: Show/Hide, hotkeys, Google + uploaded font, logo, entrance sound (audio meter moves), Copy package → Windows clipboard, Import preview, WebSocket connect, scene trigger — all pass. Not yet: OBS 30/31, restart-while-on-air, Hold my edits by hand.
7. **Native plugin (branch `native-plugin`) in OBS 33.0.3, 2026-11-28**: plugin dock shares saved data with the web build; OBS hotkeys (`TriggerHotkeyByName nameplate.show2` / `nameplate.hide`) work; the Nameplate source renders and its entrance sound shows on the audio meter; Export → plugin Save window → reply reaches the dock. GitHub API from this PC: `git credential fill` with `username=paper14` (no prompt).
8. Gotcha when testing: with Studio Mode's *Duplicate scene* on, sources added after a scene went to Program are not in the Program copy (`GetSourceActive` = false).

## Debugging inside OBS (Windows)
- Start OBS with `obs64.exe --remote-debugging-port=9222` (working dir `C:\Program Files\obs-studio\bin\64bit`). OBS passes its command line to CEF; docks, browser sources and our pop-ups then appear at `http://127.0.0.1:9222/json/list`.
- Playwright `connect_over_cdp` does **not** work (CEF rejects browser-context management). Talk raw CDP per page (`webSocketDebuggerUrl`, `Runtime.evaluate` with `userGesture: true`, `Runtime.enable` for console). Reload a page with `location.reload()` (not `Page.reload`, which never answered).
- obs-websocket (Tools → WebSocket Server Settings) is the other way in: scenes, sources, `GetSourceScreenshot`.
