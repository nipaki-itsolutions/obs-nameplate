# Architecture

## Pieces
```
┌──────────── OBS Studio ─────────────────────────────────────────────┐
│ Custom Browser Dock            Browser Sources (1920×1080)          │
│ file:///…/dock.html  ──bus──▶  renderer.html             (Program)  │
│   ├ settings window → iframe renderer.html?preview=1 (postMessage)  │
│                         ▲                                           │
│        obs-websocket v5 (optional): CustomEvent fallback + triggers │
└─────────────────────────────────────────────────────────────────────┘
```
- **dock.js** owns all state, renders the UI from strings (`render()` → tab view + footer), handles events by delegation (`data-act`, `data-slot`, `data-style`, …), persists to `localStorage`.
- **renderer.html** is stateless apart from what is on screen. It scales a fixed 1920×1080 stage to the source size, builds the lower third from a payload, and animates with the Web Animations API.
- **shared.js** (`window.LT`): templates and defaults, `placement()` math, `createBus()`, `createObsSocket()`.

## Message bus (`LT.createBus`)
Every message is sent on **all** available paths; receivers drop duplicates by `id` and ignore their own (`from`).

| Path | How |
|---|---|
| BroadcastChannel | channel `obs-lower-thirds` |
| localStorage | key `lt-msg-v1`, received via the `storage` event in other pages |
| window.postMessage | `{ __lt: message }` — used for the dock's preview iframe |
| obs-websocket v5 | `BroadcastCustomEvent` with `eventData: { __lt: message }`; received as `CustomEvent` |

Message envelope: `{ id, from, type, payload, t }`.

| type | From → to | payload |
|---|---|---|
| `program` | dock → renderer (default output) | Program payload (below) |
| `preview` | dock → dock iframe (`?preview=1`) | `{ items, layout, style, fonts, play }` |
| `__ltDrag` (raw postMessage, not the bus) | dock iframe → dock | `{ x, y, done }` in 1080p px, already clamped |
| `hello` | renderer → dock on load | `{ output: 'program' }` — dock re-sends the current program |

**Program payload**
```js
{ visible: true, nonce: 'abc',          // same nonce = update in place; new nonce = animate out → in
  groupId, slotIds: ['…'],              // so the dock can restore on-air state after reload
  items: [{ name, title }, …],          // 1 or 2 items
  layout: 'side' | 'stack' | 'one',     // used when 2 items
  style: { …full style object… },
  fonts: [{ family, dataUrl }] }        // only uploaded fonts used by this style
{ visible: false, nonce: null }         // hide
```
The last Program payload is also stored in `lt-program-v1` so a renderer that loads later shows the current state instantly.

**Retired: `renderer.html?output=preview`** (old "Show to Preview" Studio-Mode source, removed in v1.2) returns immediately and renders nothing, so a leftover source can't show a second copy of the graphic (or play its sound twice) on Program.

## State (`lt-state-v1`)
```js
{ v: 1,
  groups: [{ id, name, archived?, slots: [{ id, name, title, key, hide, inQueue, style, combine? }] }],  // archived: v1.2 (defaultStyle was added and retired in v1.2; load() drops it)
  activeGroupId, selId,
  themes: [{ id, name, style }], posPresets: [{ id, name, x, y }],
  fonts: [{ family, dataUrl }],
  triggers: [{ id, enabled, scene, action: 'show'|'hide', groupId, slotId }],
  queue: { interval, loop },
  settings: { wsEnabled, wsUrl, wsPassword, holdEdits, exportExt } }
```
**Style object** (`LT.defaultStyle()`): `template, accent, nameBg, nameColor, titleBg, titleColor, nameFont, titleFont, nameSize, titleSize (px at 1080p, null = template size from `LT.textSizes()`), scale, posMode ('preset'|'custom'), pos (0–8), offX, offY, x, y, safeArea, animIn, animOut, duration, easing, soundIn, soundName, volume, logo`.
Section defaults (used by Reset): `defaultColors(tpl)`, `defaultTypography()`, `defaultPosition()`, `defaultAnimation()`, `defaultLogo()`.

## Key dock functions (dock.js)
| Function | Purpose |
|---|---|
| `showSlot(slot, {single})` | New nonce, builds Program payload (adds the slot's partner when its Combine is on), starts auto-hide |
| `comb(slot)` / `partnerOf(slot)` / `remapPartners()` | Per-slot Combine: `slot.combine = { on, partnerId, layout }`; partner must be in the same group; ids remapped when groups are duplicated or imported. Old global `state.combine` is moved to the selected slot in `load()` (v1.2). |
| renderer `leave()` | Taking a graphic away: still animating in → that entrance is reversed from where it is; already leaving → waits for that exit; otherwise the Out animation. Fixes the previous slot jumping back when slots are switched quickly. |
| `hideAll()` | Sends hide, clears pending state |
| `changed()` | Call after **every** edit: pushes Program unless `holdEdits` |
| `pushLive()` | Rebuild Program from current slot data, same nonce |
| `payloadFor(slots, layout)` | Builds the items/style/fonts part of a payload |
| `withUndo(msg, fn)` / `undo()` | Snapshot → change → toast with Undo |
| `buildExport()` / `analyzeImport()` / `applyImport()` | Package files (`.nameplate` or `.l3pack`; JSON `format: 'l3pack'`) |
| `openWin(k)` / `closeWin(k)` / `refreshSettings()` | Settings windows `WIN.slot` (gear on a slot, `openSettings(id)`) and `WIN.general` (gear next to the name): pop-up about:blank, fallback dock dialog; redrawn on every `render()` keeping focus, scroll and `[data-keep]` field values |
| `docs()` / `$all()` / `actDoc` / `$m()` | Reach the dock and the settings window; `actDoc` = document of the last click; modals open in the document they came from |
| `styleOwner()` / `editingTheme()` / `setStyle(patch, rerender, owner)` | Whose style an edit changes: the theme in the theme editor, else the selected slot |
| `openWin()` opens from `actDoc.defaultView` | Browsers allow a pop-up only from the window that has the click (e.g. + New theme inside Settings) |
| `renderExcept(doc)` | Re-render everything except the window being typed in — finishing a name box fires `change` on mouse-down, and redrawing that window would eat the click |
| `newSlotStyle(g, from)` | Style for a new/reset slot: group default → selected slot → Clean Bar |
| `openGroup(g)` / `visibleGroups()` | Switch active group; groups that are not archived |
| `onPreviewDrag(d)` | Applies a drag reported by the preview iframe |

## Native plugin (`plugin/`, branch `native-plugin`)
One installer, dock and source appear automatically, real OBS hotkeys. `web/` stays the UI and renderer; the C++ part is a thin host.
- Built from **obs-plugintemplate** (`cmake/`, `CMakePresets.json` copied unchanged; deps pinned in `plugin/buildspec.json`: OBS 31.1.1 sources, obs-deps + Qt6 2025-07-11). CI: `.github/workflows/plugin.yml` (windows-2022) uploads `obs-nameplate/{obs-nameplate.dll,data}` — the **OBS 33+ layout** (DLL next to `data\`; the old `bin\64bit` is "Legacy" and may not load from OBS 34, see obsproject.com/kb/legacy-plugin-developer-info). `cmake/windows/helpers.cmake` is changed for this (the only change to the template files). Install to `%ProgramData%\obs-studio\plugins\`.
- **Dock** (`plugin-main.cpp`): `obs_frontend_add_dock_by_id("nameplate-dock")` in `obs_module_load` with an empty host widget; at `FINISHED_LOADING` the browser goes in (`obs_browser_init_panel()` → `create_widget(file:///…/data/web/dock.html, nullptr)`, `allowAllPopups(true)` for the settings windows). Shown on the right on first run (`settings.json` `dock_shown`). Origin is `file://`, so it shares `lt-*` localStorage with the web build — no migration needed (verified).
  `setStartupScript` runs **after** page load and sets `window.nameplateHost = {native, version}` + fires `nameplate-host`.
  `browser-panel.hpp` is vendored from obs-browser; no AUTOMOC — the widget is held as `QWidget` and only virtual methods are called.
- **Hotkeys**: `obs_hotkey_register_frontend("nameplate.show1…9" / "nameplate.hide")` → `executeJavaScript("nameplateNative.hotkey(...)")` on the UI thread. Digit N = the slot whose own hotkey ends in N (hotkeys stay with the slot). Bindings: plugin config `hotkeys.json` (saved on scene-collection save and exit).
- **Source** (`nameplate-source.cpp`): `nameplate_source` wraps a private `browser_source` (renderer.html, 1920×1080, `reroute_audio`). Flags VIDEO | AUDIO | CUSTOM_DRAW (OBS rejects COMPOSITE + AUDIO, and a composite source gets no mixer strip). The child's sound is taken with `obs_source_add_audio_capture_callback` and re-output with `obs_source_output_audio`, so the source has its own mixer strip.
- **Save window** (`save-server.cpp`): a QTcpServer on 127.0.0.1 (random port + 256-bit key, passed in the startup script as `saveUrl`). `POST /save?key&name` with the package as text/plain → QFileDialog over OBS → `{ok,file}` / `{cancelled}`. The page falls back to Copy package if it fails.
- **Modals** (`modal.cpp`, Windows): right after `window.open`, the dock POSTs `/modal?key&title=<document.title>` (`modalUrl`). The plugin finds that top-level window of its own process by title (retries 3 s), removes WS_CAPTION/WS_THICKFRAME, centres it over the OBS main window (clamped to the monitor work area), shows a 45 % black Qt layer over OBS and `EnableWindow(FALSE)` on OBS's visible top-level Qt windows. **Closing:** before it closes a modal (Done / Esc → `closeWin()`), the dock sends a *synchronous* `POST /release?key&title`; the plugin re-enables OBS and hides the dim layer while the window still exists, so Windows gives focus back to OBS (closing a window whose owner is disabled makes Windows activate another app = the OBS "flash"). A 250 ms timer is the fallback when a window disappears another way. That timer has **no parent window** on purpose (parented to the Nameplate window it was deleted with it: OBS stayed blocked, and the next exit crashed). The window keeps its old client size so the page fills it, gets a 12 px rounded region (`SetWindowRgn`, works on Windows 10), and the page adds `html.np-modal` for a matching CSS border. **No flash:** an in-context `SetWinEventHook(EVENT_OBJECT_CREATE)` makes every new top-level `CefBrowserWindow` of the process layered with alpha 0 while it is created; a 15 ms UI timer turns windows titled `Nameplate – …` into the modal while still invisible and removes WS_EX_LAYERED only when the page is ready — the dock sends `/modal` after the window's dock.css has loaded (`whenStyled()`), max 0.8 s — and the page has an inline dark background from its first paint, so no white page shows; other pop-ups are shown again as soon as their title is known (max 1.5 s). Verified by sampling every 5 ms: never on screen with a title bar. Scroll bars everywhere use Nameplate's colours (`::-webkit-scrollbar` in dock.css; don't add scrollbar-color/-width, Chromium would then ignore those rules). The pages still drive the windows (same as without the plugin).
- **Open as window** (`plugin-main.cpp`): `/window` (header button, `windowUrl`) or Tools → *Nameplate: open as window* moves the **same** QCefWidget from the dock host into a top-level `Qt::Window` (real frame: Aero Snap), never a second page — one page owns the saved data. The dock is hidden and shows a "Back to dock" placeholder if reopened. Closing the window moves the page back. Geometry and "in a window" are kept in `settings.json`; `host_script()` re-announces `inWindow` (startup script + executeJavaScript). Modals centre/dim over this window while it is open (`nameplate_owner_window()`).
- **Support link** (`save-server.cpp`): Settings → About → *Support Nameplate* (`LT.DONATE_URL`, Ko-fi) POSTs `/open?key&url` (`openUrl`); the plugin opens it with `QDesktopServices::openUrl` in the default browser, and only for `https://ko-fi.com/…` or `https://github.com/…` (no port, no user info). Without the plugin the link opens normally.
Verify every API name above against the OBS version you target before relying on it.
