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

## Native plugin plan (next phase)
Goal: one installer, dock and source appear automatically, real OBS hotkeys. Keep `web/` as the UI and renderer; the C++ part is a thin host.
- Start from **obs-plugintemplate** (C++17, CMake, Qt6, GitHub Actions builds for Windows/macOS/Linux).
- **Dock**: create a browser panel with obs-browser's panel API (`obs_browser_init_panel()` → `create_widget(url)`) pointing at the bundled `data/web/dock.html`; register with `obs_frontend_add_dock_by_id()`.
- **Source**: register a `nameplate_source` that wraps a private `browser_source` with the bundled `renderer.html` URL and 1920×1080 preset (`?output=preview`).
- **Hotkeys**: `obs_hotkey_register_frontend()` for "Nameplate: Show slot 1–9", "Hide"; forward to the dock (e.g. `executeJavaScript` on the panel widget, or obs-websocket vendor request). Verify which bridge is available in the target OBS versions.
- **Data**: bundle files with `obs_module_file()`; migrate users' saved state (same `lt-*` keys work if origin stays `file://`; verify the panel's origin).
- **Installer**: Inno Setup `.exe` (template script) + `.zip`; macOS `.pkg`; Linux `.deb`. Unsigned first; apply to SignPath Foundation for free signing.
Verify every API name above against the OBS version you target before relying on it.
