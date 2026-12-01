# Roadmap / task list for Claude Code

Work top to bottom. Each task ends with `python tests/e2e_test.py` green and README updated if user-facing.

## P0 — Repo and verification
1. ✅ (local git, full LICENSE, `.github/workflows/test.yml` done — GitHub repo paper14/obs-nameplate (private) pushed 2026-11-27; CI green) **Init git + GitHub repo** `obs-nameplate`; add full GPL-2.0 text to `LICENSE` (replace the TODO notice). Add a GitHub Actions job that runs `tests/e2e_test.py` on every push.
2. ⏳ (checklist written; OBS 32.2.2 dock + sources verified — see CLAUDE.md; OBS 30/31 and the rest of the checklist still to do by hand) **Verify in real OBS (owner tests on Windows; write a short checklist in `docs/OBS_TEST_CHECKLIST.md`)**: OBS 30, 31, 32 — dock via `file:///…/web/dock.html`; Program + Preview sources via `file:///` URLs; Show/Hide; edits while on air; Show to Preview in Studio Mode; `obsSourceActiveChanged` hides the Preview source on Program (also when the scene is already live at load); WebSocket fallback; triggers; export/import; uploaded font; sound with "Control audio via OBS".
3. ✅ partly: fixed Preview source showing on Program (visibility override; unknown state on load). Fix whatever else step 2 finds. If BroadcastChannel/storage events don't cross dock ↔ source in CEF, make obs-websocket the default path and add a first-run helper in the dock.

## P1 — Mockup parity in the web build
4. ✅ **Drag-to-position** in the dock preview (Custom mode): renderer `?preview=1` reports pointer drags to the dock via `parent.postMessage`; dock updates `style.x/y` (1080p coordinates, clamp to canvas, respect safe area).
5. ✅ Optional **`.nameplate`** export extension; keep importing `.l3pack`.
6. ✅ Group menu items from the mockup: *Archive group* (hidden list + restore). (*Set default style for group* was built, then removed by the owner.)
7. ✅ Small UX: confirm before *Delete group* when it has slots; search box for long slot lists; keyboard reordering (Alt+↑/↓) for accessibility.

## P2 — Native plugin (Windows first)
8. ✅ (branch `native-plugin`, 2026-11-28; built by `.github/workflows/plugin.yml`) Scaffold from **obs-plugintemplate** in `plugin/` (C++17, CMake, Qt6). Bundle `web/` into the plugin's data folder.
9. ⏳ (dock ✅ verified in OBS 33.0.3, shares the web build's saved data; Export now opens a real Save window via the plugin ✅; settings windows were modals over OBS in 1.4, back to normal windows on owner request 2026-12-01; "Open as window" (header button + Tools menu) ✅ 2026-11-28) Auto-register the **Nameplate dock** (browser panel → bundled `dock.html`). Also offer **Open Nameplate as a window**: a normal top-level window (real Windows frame, so it snaps to screen edges / Win+Arrow) hosting the same panel, so it shares the dock's storage. Owner request 2026-11-27. The web build already has a wide two-column layout (≥ 820 px). Also show the **slot settings as a real modal dialog centred over the OBS main window** (Qt dialog parented to the OBS window, hosting the settings page); owner wants a modal, not a framed window. Until then the web build opens a centred pop-up window (owner chose this over an in-dock modal, 2026-11-27).
10. ✅ (verified in OBS 33.0.3: in the + list, 1920×1080, shows and hides; entrance sound on the audio meter ✅; it has its own mixer strip) Register the **Nameplate** source (wrap `browser_source`, preset URL + 1920×1080).
11. ✅ (verified in OBS 33.0.3 via TriggerHotkeyByName; key = digit of the slot's own hotkey; bindings saved in the plugin's hotkeys.json) **Global hotkeys** in OBS Settings → Hotkeys ("Show slot 1–9", "Hide"), forwarded to the dock.
12. Migrate saved state from the web build (same `lt-*` keys if the panel origin is `file://`; otherwise one-time import via export/import).
13. ✅ (web build, 2026-11-27: `installer/nameplate.iss` + `build.ps1` + `.github/workflows/release.yml`; tested on fake OBS settings — the native plugin will reuse it; **v1.2.0 released** 2026-11-27 with Setup.exe, .zip, SHA256SUMS; **v1.2.1** adds the browser source to every scene, Copy/Paste package for OBS, sample groups, template resets) **Installer**: Inno Setup `.exe` + `.zip` from CI (template's packaging), SHA-256 checksums in release notes; README "Windows protected your PC → More info → Run anyway".
14. ⏳ (**SignPath Foundation declined 2026-11-28**: not enough public visibility yet (stars, forks, contributors, articles, Reddit/YouTube mentions, sustained activity); they invite a reapply later. Next: grow visibility (OBS forum Resources page, r/obs, a short YouTube demo), then reapply; until then releases stay unsigned and README keeps the "Run anyway" steps. Paid fallback if needed sooner: Certum Open Source Code Signing cert. Applied 2026-11-28 via nipaki.itsolutions@gmail.com; code signing policy in `docs/CODE_SIGNING_POLICY.md` + README; product name/version on DLL and installer; release.yml signs when SignPath is configured — see DEVELOPER_GUIDE §8) Apply to **SignPath Foundation** for free signing once the repo and first release are public.

## P3 — Later
15. macOS `.pkg`, Linux `.deb` (+ Flatpak if requested).
16. Link group ↔ OBS scene collection (auto-switch group).
17. More templates; template editor (JSON-defined layers); per-group default style.
18. Update check in the dock (GitHub Releases API).
19. Mockup screens for Guests, Queue, Triggers, Settings (design first, then align code).
