# Design handover

**Mockup (live, interactive):** https://claude.ai/artifact/EWfMbgtLHFZhyGU5Jf25nb
Source files of that canvas are in `design/mockup/` (Claude Design `.dc.html` components; they need the canvas runtime to render, so read them as markup/spec). Screenshots of the **working code** are in `design/screenshots/`.

## Screens in the mockup
| Artboard | File | What it specifies |
|---|---|---|
| Control dock + live preview | `Main.dc.html` | OBS window, Program preview with lower third, dock: event-group chips + Group options menu (rename, duplicate & rename, copy slots), toast, slot list (grip, number, name/title/template, ON AIR / + PAIRED tags, hotkey chip), select mode with copy/move panel, slot settings with Reset, Combine 2 names (With buttons, 3 layouts), Show to Preview + Sample text, Show to Program / Hide all, queue strip, status card |
| Style editor | `Style.dc.html` | Full-screen editor: live preview with **drag-to-position** in Custom mode, 6 template cards, Colors / Typography / Position (Presets ↔ Custom, X/Y ±10, center, save preset, safe area, scale with canvas) / Animation / Logo sections, each with Reset; Reset all styles with Undo toast; Save as theme; Apply to all slots |
| Export / Import package | `Export.dc.html` | Export checklist with counts, font-license warning, file name, Theme only; Import preview, counts grid, Replace/Merge, hotkey + font warnings |
| Preview without going on air (**dropped in v1.2**: no Show to Preview; the slot settings window has the preview) | `Preview.dc.html` | OBS Studio Mode: Preview (blue) vs Program (orange) monitors, "NAMEPLATE PREVIEW" tag, dock panel with Show to Preview / Update Preview / Clear / Sample text, optional Hold-edits bar, Settings panel with both browser-source URLs |

## Where code and mockup differ (intentional or to-do)
- **Style editor**: code opens it per slot (gear ⚙) in a separate window with Slot / Combine 2 names / Style groups in two columns. The window has a live preview at the top (sticky, ~32% of the window height) with Play in / out and drag-to-position.
- **Drag-to-position in preview**: done in the settings-window preview (Custom mode). The dock itself has no preview (owner request) — it shows slots, Name/Title and the Show buttons.
- **Guests, Queue, Triggers, Settings**: exist in code (dock tabs/modal) but have **no mockup screens** yet; they follow the same tokens and patterns.
- **Group menu**: replaced (owner request) by a group **dropdown** plus a gear ⚙ in the EVENT GROUP header row that opens the **Event groups** window: add, rename, and per-group icon buttons Export / Duplicate / Archive / Remove (archived: Restore / Delete). Switching groups is only via the dock dropdown; copy/move slots via *Select* in the dock. Per-group default style was dropped. "Link to OBS scene collection" is still planned.
- Export file extension: code defaults to `.nameplate` (mockup still says `.l3pack`); both import.

## Tokens (dark, OBS-like)
| Token | Value | Use |
|---|---|---|
| bg | `#0F1115` | inputs, deepest background |
| dock | `#14171C` | dock background |
| panel | `#16191F` | footer, header strips, dialogs |
| surface | `#1C2027` | buttons, menus |
| row | `#191C22` | slot rows |
| line / border / border2 | `#262A33` / `#2A2E37` / `#3A404C` | dividers, outlines |
| text / text2 / muted | `#E6E8EC` / `#C9CED7` / `#A7ADB8` | |
| accent | `#4F8CFF` (soft `#1B2740`, text `#8AB4FF`) | primary buttons, selection, Preview |
| live | `#FF8A3D` | ON AIR, Hide button, Program |
| ok | `#2BC48A` (toast bg `#16302A`) | confirmations |
| warn | bg `#2A2016`, line `#5A3E22`, text `#FFD2B0` | Hold-edits bar, font license |

Type: **Space Grotesk** 700 (brand, dialog titles), **Inter** 400–700 (UI). Labels 11 px / 600 / letter-spacing .08em uppercase. Radii: 6 px controls, 8 px rows/cards, 12 px dialogs, 15–16 px chips. Primary/live buttons 44 px tall; small buttons 26 px. Icons: inline stroke SVG (2 px), no emoji.

## Lower-third templates (renderer)
Canvas 1920×1080, scale via `--k`. Base sizes at 100 %: name 46 px / 700, title 23 px / 500, accent bar 10 px.
Clean Bar (white name box, dark title box, accent bar) · Slide Wipe (dark card, accent underline, uppercase title) · Ticker Alert (accent name label + wide dark bar) · Social Pill (rounded pill, accent circle) · Location Tag (accent tag with pin icon) · Glass Card (translucent blurred card, accent top border). Default colors per template live in `LT.TEMPLATES`.

## Accessibility notes
Real `<button>`/`<label>`/`<input>` everywhere; icon buttons have `aria-label`; switch uses `role="switch"`; toasts `role="status"`; dialogs `role="dialog" aria-modal`. Keep text contrast ≥ 4.5:1 on the dark surfaces (muted `#A7ADB8` on `#14171C` passes).
