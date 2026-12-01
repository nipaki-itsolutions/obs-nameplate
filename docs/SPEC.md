# Feature spec — Nameplate v1.2.1

Status key: **Done** = in `web/` and covered by `tests/e2e_test.py` · **Partial** · **Planned**.

## 1. Event groups
| Feature | Status | Notes |
|---|---|---|
| Group dropdown (`[data-group-sel]`, names with slot counts) + gear ⚙ on its right (`open-groups`); switch group |
| **Event groups window** (`WIN.groups`, `viewGroups()`) | Done | Pop-up centred on screen (fallback dock dialog). + Add group (unique "New event" name, made the dock's group, name field focused), rename inline (`[data-gname]`; live on input without redraw so the caret stays, tidied on change). Per row: drag handle ⋮⋮ (`GDRAG` handlers, also attached to the window), OPEN tag for the dock's group and icon buttons ↑ ↓ (`moveGroup()`, also Alt+↑/↓ in a name field; order = `state.groups` order, so the dock dropdown follows), (`iconBtn()`, tooltip + aria-label) **Export** (`openExport(id)`), **Duplicate**, **Archive**, **Remove** (`removeGroup()`: confirm when it has slots). Archived rows: **Restore**, **Delete**. No Open / Copy-move / default-style buttons (owner). Pinned bottom bar *Event groups* + Done. |
| New empty group | Done | Name dialog. |
| Rename group | Done | With Undo. |
| Duplicate & rename (optionally with all slots + styles) | Done | New group is inserted after the original and opened. |
| Delete group | Done | Disabled when only one visible group; asks to confirm when the group has slots; Undo. |
| Export one group | Done | Export dialog pre-filtered to that group. |
| Link group to OBS scene collection | Planned | Shown in the mockup menu; not implemented. |
| Archive group | Done | `group.archived`; hidden from the group dropdown, copy targets and Guests. Dropdown entry **Archived groups (n)…** (value `__archived`) → dialog with Restore / Delete. Last visible group can't be archived. Triggers still work. |
| ~~Set default style for group~~ | Removed (v1.2) | Owner removed it from the Event groups window; `load()` drops any saved `defaultStyle`. New slots copy the selected slot's style. |

## 2. Slots
| Feature | Status | Notes |
|---|---|---|
| Name, title, template, auto-hide seconds (0 = stay), hotkey | Done | Hotkey options: none, Ctrl+1–9, Alt+1–9. Picking a key already used moves it (toast). |
| Add / delete slot | Done | New slot copies the selected slot's style; delete has Undo. |
| Drag to reorder (⋮⋮) | Done | HTML5 drag & drop; order is per group. |
| Keyboard reorder (Alt+↑/↓ on a focused slot) | Done | Focus stays on the moved slot; toast says the new position. |
| Search slots (name or title) | Done | Shown when the group has 8+ slots; cleared on group switch. |
| Select mode → Copy here / Move to another group | Done | Copies keep name, title, style, timer; get next free Ctrl+N in the target. |
| Reset slot settings | Done | Template → Clean Bar defaults, auto-hide 8 s. |
| Hotkeys stay with the slot when reordered | Done | Decision, see DECISIONS.md. |

## 3. Combine 2 names (per slot)
| Feature | Status | Notes |
|---|---|---|
| Per-slot toggle in the slot settings; **With** dropdown of the other slots in the same group (first one preselected) | Done | `slot.combine = { on, partnerId, layout }`. Old global setting (≤ v1.1) moves to the selected slot on load. |
| Layouts: Side by side, Stacked, One line ("A & B", titles joined with " \| ") | Done | Per slot. Combined graphic uses the first slot's style. |
| Slot list tag "+ Partner" on combined slots | Done | Slots without Combine show alone. |
| **Combined template** (`slot.combine.template`, null = same as slot) | Done | `payloadFor()` swaps template + that template's colors only when 2 names show. |
| Per-name logo | Done | Items carry `logo` (each slot's own); renderer uses `item.logo`, falling back to `style.logo` for older payloads. One line (single box) draws the 2nd logo after the text (`.logo-wrap.logo2`). Confirmed by owner in OBS. |
| Reset combine | Done | Turns it off for that slot (Undo). |

## 4. On-air control
| Feature | Status | Notes |
|---|---|---|
| **Show to Program** (main action) / Hide (Ctrl+H) / Hide all | Done | |
| Edits to the on-air slot update Program immediately (default) | Done | Same nonce → in-place update, no re-animation. |
| Optional *Hold my edits until "Update on air"* (Settings) | Done | Yellow bar with **Update on air**. Setting key `holdEdits`. |
| ~~Show to Preview~~ (Studio Mode Preview-only source), ~~Sample text~~ | Removed (v1.2) | Owner: the slot settings window preview is enough. `?output=preview` renderers now stay empty. |
| Preview (16:9 iframe) + ▶ Play in / out | Done | In the slot settings window only (removed from the dock, owner request). Always shows the selected slot. |
| Wide two-column layout (≥ 820 px) | Done | Left: tabs + slot list; right: preview, slot settings, on-air buttons (Show/Hide pinned at the bottom). Narrow dock unchanged. |
| Auto-hide timer | Done | Per slot; ignored while the queue runs (queue handles it). |
| On-air state survives a dock reload | Done | Restored from `lt-program-v1` if the slots still exist. |

## 5. Style (per slot)
Lives in the **slot settings** (gear ⚙ per slot row, or the icon-only gear next to *SLOT n* in the footer) — no Style tab. The settings open in a pop-up window centred on the screen: `window.open('', 'nameplate-slot-settings')` → an about:blank document the dock fills (`setupPopup()`) and drives with the same handlers (`HANDLERS.click/input/change/keydown`); only about:blank works, a separate `.html` file would be a different origin. A live preview iframe (`renderer.html?preview=1`, sticky at the top, created once in `setupPopup()` so redraws don't reload it) gets `preview` messages (`previewFrames()`); its ready/drag messages go to the window, which forwards them via `onPreviewMessage`. Groups: Slot (name, title, auto-hide, hotkey), Combine 2 names, Style sections. If `window.open` returns null (pop-ups blocked), the same content opens as a dialog in the dock (modal type `slot`). Name dialogs opened from it (Save as theme / preset) return to it. The footer has no fields any more (owner): *SLOT n* + gear, then Show to Program / Hide all; Name and Title are edited only in the settings.

| Feature | Status | Notes |
|---|---|---|
| 6 templates: Clean Bar, Slide Wipe, Ticker Alert, Social Pill, Location Tag, Glass Card | Done | Picking a template applies its default colors. |
| Colors: accent, name box, name text, title box, title text — each with opacity % (`accentAlpha` … `titleColorAlpha`, 0–100, default 100; renderer `LT.rgba()`) | Done | Colors Reset resets opacity too. |
| Typography: name/title font (10 Google Fonts + uploaded fonts), **name/title size** (px at 1080p; empty = template size, shown as placeholder; `LT.TEXT_SIZES` must match renderer CSS), **Scale (%)** number field 20–400 (applies on top of the sizes) | Done | Uploaded font = data URL in state, embedded via @font-face. |
| Position: 3×3 presets + offset X/Y, or Custom X/Y (1080p px) with ±10 nudge, center, saved position presets | Done | Safe area (96/54 px) toggle. |
| Drag the lower third in the preview to position it | Done | Custom mode only. Renderer `?preview=1` clamps to canvas + safe area and sends `{__ltDrag:{x,y,done}}` via `parent.postMessage`; dock updates `style.x/y` (Program follows unless *Hold my edits*). |
| Animation: in/out (slide, wipe, fade, rise, pop, slide-right, drop, zoom, flip, blur, wipe-up, wipe-center, bounce, none = cut; plus roll, speed, typewriter, expand, expand-center, swing, elastic) in **In** / **Out** boxes. Each list starts with *Opposite of* the other side (`animIn`/`animOut` = `'auto'`, never both; `LT.inKind()` / `LT.outKind()`), each with ▶ Preview (preview `play: 'in' | 'out'`); Out has its own `durationOut` / `easingOut` (null = same as In) | Done | Web Animations API. |
| Entrance sound + volume | Done | Data URL, max ~1 MB. Program renderer only. |
| Logo (auto-shrunk to 600 px PNG) + **logo size** 30–300 % (`logoSize`, renderer `--logo-k`) + **logo shadow** none/soft/strong (`logoShadow`, CSS drop-shadow follows the logo shape) | Done | |
| Apply to all slots in group, Save as theme, apply/delete themes | Done | |
| Reset per section + Reset all styles, each with Undo | Done | |

## 5d. Ready-made themes and templates
`LT.PREBUILT_THEMES` (ids `pt_*`) and `LT.PREBUILT_TEMPLATES` (ids `pb_*`, template-builder definitions) in shared.js. Read-only: listed under **Ready-made** in Settings → Themes / Templates (Apply, **Copy to mine** → editable copy), in the slot Theme dropdown and Templates grid (Built-in / Ready-made / Yours), and in the Combined template picker. Not exported (they ship with Nameplate). Ids must never change — slots and themes store them.

## 5c. Custom templates (template builder)
Settings → **Templates** tab (`viewTemplates()`) and a **+ New template** card in every slot's Templates grid. Stored in `state.templates = [{ id: 'ct_…', name, def }]`; `def` (see `LT.defaultTplDef()`) holds only options the renderer supports: layout stack/inline, boxes separate/single, textAlign left/center/right, logoPos left/right, accent left/top/bottom/dot/none + size, radius, spacing %, shadow none/soft/strong, glass, name/title weight, capitals, title letter spacing, default name/title size, default colors. The definition is sent inside each payload (`tplDef`), and the renderer draws `.tpl-custom` with `c-*` classes and `--c-*` variables. Template editor = pop-up `WIN.tpl` with live preview; edits to an on-air slot's template wait for Done (like slot settings). Delete → slots/themes using it fall back to Clean Bar (Undo). Exported with Styling (`parts.templates`), merged by id on import. Switching to one shared box sets the title color to the name text color so it stays readable.

## 5a. Themes
Settings → **Themes** tab (`viewThemes()`): list with colour swatch + template, **+ New theme** (Clean Bar defaults), **+ From slot N** (copy of the selected slot's style), per theme Edit / Duplicate / Delete icons. **Theme editor** = pop-up `WIN.theme` (`viewThemeEditor()`, fallback dock dialog): name field (`[data-tname]`, live rename), then `viewStyle(theme)` — the slot style sections only (no Slot/Combine/Style-header parts); preview shows the selected slot's text in the theme style (preview only). Bottom bar: Apply to slot N, Apply to all in group (`applyTheme()`, Undo), Delete, Done. Style handlers write to `styleOwner()` = the theme when the action comes from the theme editor (`editingTheme()`), else the selected slot; theme edits never call `changed()`, so Program is untouched. Slot settings Style header: **Theme** dropdown + **Apply** (disabled until a theme is picked), ⚙ Manage themes, **Save as theme**, **Apply this style to all N slots**. No delete chips there (delete in Settings → Themes).

## 5b. General Settings window
Gear ⚙ at the top right of the dock header, after the name and the connection status ( no tabs in the dock any more, and no Import/Export icons). Opens a pop-up centred on screen (`openWin('general')`, same machinery as slot settings, fallback dock dialog type `general`). Tabs (`ui.gtab`): General (browser source URLs, Hold my edits — applies on tick, WebSocket + Save & connect, About / Reset everything), Import / Export, Guests, Queue, Triggers. Pinned bottom bar *Settings* + **Done**. Fields marked `data-keep` (guest paste box, WebSocket URL/password) keep typed text across redraws. Export/Import/Name dialogs open inside the window they were started from.

## 6. Guests (CSV)
Done: choose file or paste (comma or tab separated, quoted fields, optional `name,title` header) → preview table → add as slots to any group (copies selected slot's style). Reset clears the parsed list.

## 7. Queue (auto-rotate)
Done: interval (≥ 3 s), loop, per-slot "included" checkbox, Start/Stop, Reset. A slot whose auto-hide is shorter than the interval hides early.

## 8. Triggers (needs obs-websocket)
Done: rules "When scene X goes live → show slot / hide", enable toggle, delete, Reset. Scene list from `GetSceneList`; fires on `CurrentProgramSceneChanged`.

## 9. Export / Import (.nameplate / .l3pack, JSON)
Done: choose parts (groups & slots, styling, images & sounds, fonts, themes & position presets, triggers, settings without password), file name, *Theme only* export. Import shows counts + warnings (missing fonts, scene-name triggers) and **Replace** or **Merge**; IDs are regenerated and trigger references remapped. **Save as** (`saveExport()`): the browser's File System Access `showSaveFilePicker` from the clicked window (folder + name, `id: 'nameplate-export'` remembers the folder); cancel keeps the dialog open; falls back to a normal download. File type choice: `.nameplate` (default, remembered in `settings.exportExt`) or `.l3pack` (for v1.1). Both import. The JSON inside is the same (`format: "l3pack"`), so v1.1 can read a renamed `.nameplate` file. Group `archived` and `defaultStyle` are exported.

## 10. Settings
Done: browser-source URLs (Program, WebSocket variant), obs-websocket (enable, URL, password, status), Hold my edits, Reset everything (Undo). **About** is its own tab (version, NiPaKi IT Solutions, licence, plugin status, GitHub and Ko-fi links; the plugin opens links in the default browser).

## 11. Hotkeys
Done (dock must have focus): slot hotkeys, Ctrl+H hide. Planned: real OBS hotkeys (Settings → Hotkeys) via the native plugin.
