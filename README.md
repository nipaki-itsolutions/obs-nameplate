# Nameplate - Lower Thirds for OBS — v1.2.1

Free, open-source lower thirds for OBS Studio. Repo: `obs-nameplate`. A **control dock** inside OBS sends what to show to a **renderer** browser source.

## Files

| Path | What it is |
|---|---|
| `web/dock.html` (+ `dock.js`, `dock.css`) | The control panel you add as an OBS dock |
| `web/renderer.html` | The graphic itself, added as a Browser Source |
| `web/shared.js` | Templates, animations and messaging used by both |
| `samples/sample-guests.csv` | Example guest list for **Settings → Guests** |

## Install on Windows (installer)

1. Download **`Nameplate-Setup-<version>.exe`** from the Releases page.
2. **Close OBS Studio**, then run the installer. No admin rights are needed (it installs for your Windows user, in `%LOCALAPPDATA%\Programs\Nameplate`).
3. If Windows shows **“Windows protected your PC”**: click **More info → Run anyway**. Nameplate is free and not code-signed yet; you can check the file against `SHA256SUMS.txt` on the Releases page (PowerShell: `Get-FileHash Nameplate-Setup-<version>.exe`).
4. The installer adds the **Nameplate dock** to OBS for you (it backs up OBS's settings first, as `user.ini.nameplate-backup`).
5. With the option **“Add the Nameplate graphic … on top of every scene”** ticked (default), it also adds the **Nameplate** browser source (1920 × 1080, fitted to your canvas) on top of every scene in your current scene collection. If you already have a source called *Nameplate*, it is pointed at the installed copy instead of adding a second one. The scene collection is backed up first (`<collection>.json.nameplate-backup`).
6. Start OBS. To add the graphic to another scene collection later: **+ → Browser**, leave *Local file* unticked, size **1920 × 1080**, URL from the installer's last page (also saved as *Browser source URL.txt* in the install folder).

Uninstall from Windows **Settings → Apps** (close OBS first); the dock entry and the Nameplate source that points to this installation are removed too. Your slots and settings stay in OBS's browser storage, so a reinstall keeps them.

**Manual install** (no installer, e.g. from `Nameplate-<version>.zip`): put the **contents of the `web` folder** into one folder, for example `C:\OBS\obs-nameplate\`, and follow *Setup* below.

Developers: start with `CLAUDE.md` and `docs/`.

## Setup (OBS 28 or newer)

Use **file URLs** for everything (not the *Local file* checkbox). OBS loads *Local file* pages from a different internal address, and then the dock can't reach them.

1. **Add the control dock**
   - **Docks** → **Custom Browser Docks…**
   - Dock name: `Nameplate`
   - URL: `file:///C:/OBS/obs-nameplate/dock.html` (use your folder; forward slashes, three slashes after `file:`).
   - Click **Apply**. The exact URLs for the next steps are also shown in **Settings** (the gear ⚙ at the top right of the dock) → **General**.

2. **Add the Program renderer** (what goes on air)
   - In your scene: **+** → **Browser** → name it `Nameplate`.
   - Leave **Local file** unticked. URL: `file:///C:/OBS/obs-nameplate/renderer.html`
   - Width **1920**, height **1080**. Optional: tick **Control audio via OBS** for entrance sounds.
   - Keep it **above** your camera and other sources.

3. **Test**: select a slot and click **Show to Program**.

### Checking without going on air
- **Preview**: open a slot's settings (gear ⚙) — the window shows a live preview of that slot at the top. **▶ Play in / out** replays the animation there.
- **Editing while on air**: by default, edits to the slot that is on air show on Program right away. If you prefer to check first, tick **Hold my edits** in **Settings → General**; then edits wait until you press **Update on air**.

### If the dock and renderer don't talk to each other
1. In OBS: **Tools → WebSocket Server Settings** → tick **Enable WebSocket server**. Click **Show Connect Info** to copy the password.
2. In the dock: click the gear ⚙ at the top right of the dock → **General** → tick **Use OBS WebSocket**, paste the password, **Save & connect**. The status should say *OBS WebSocket connected*.
3. Use the WebSocket renderer URL shown there for the browser source.

The WebSocket is also needed for **scene triggers**.

## Features in this build

- **Event groups**: separate slot lists per event; pick one from the **dropdown**. The gear ⚙ at the right of **EVENT GROUP** opens the **Event groups** window (middle of the screen): **+ Add group** (empty) or **+ Add sample group** (*Digital Marketing Seminar* or *Basketball League Finals* with sample Filipino names — each slot uses a different template, so you can see them all), rename by typing, change the order (drag ⋮⋮, the ↑ ↓ buttons, or Alt+↑/↓ in a name; the dropdown follows), and icon buttons on each group to **Export**, **Duplicate**, **Archive** and **Remove** (asks first if the group has slots; Undo right after). Archived groups have **Restore** and **Delete**.
  - New slots copy the style of the selected slot.
  - **Archive**: hides a group you don't need right now. Restore it in the Event groups window, or pick **Archived groups (n)…** at the bottom of the group dropdown.
- **Slots**: name, title, template, auto-hide timer, hotkey; drag ⋮⋮ to reorder (or click a slot and press **Alt+↑ / Alt+↓**); add a slot with the **+** button in the SLOTS header (or **+ Add slot** below the list), **Duplicate** or delete it in its settings (the copy is placed right after it, in the same group). With 8 or more slots a **search box** appears.
- **Copy/move/duplicate several slots**: *Select* above the slot list → tick slots → pick a group in the dropdown → *Copy here* / *Move*, or **Duplicate here** (same group).
- **Combine 2 names** (per slot, in its settings): turn it on, pick the other slot from the same group in **With**, choose side by side, stacked, or one line ("A & B"), and optionally a **Combined template** (a different template just for when both names show). Each name shows its own slot's logo (in **One line**: first logo on the left, second on the right). For One line you can choose what goes **between names** (& · and · + · | · / · · · • · — · ,) and **between titles**. Showing that slot shows both; the slot list marks it "+ partner".
- **Slot settings**: click the gear ⚙ on a slot (or the gear next to **SLOT n** above the Show buttons). A settings window opens in the middle of the screen, with a live **preview** at the top (▶ Play in / out; in Custom position you can drag the lower third there) and three groups: **Slot** (name, title, auto-hide, hotkey), **Combine 2 names**, and **Style**. Changes apply right away. **Done** or Esc closes it. If OBS blocks the window, the settings open inside the dock instead.
- **Style** (per slot, in the settings window): 6 templates, 5 colors (each with an **opacity %**), fonts (Google Fonts or your own uploaded font), **name and title font size** (px; empty = template size), scale, position presets or custom X/Y with saved presets (in **Custom** mode you can also **drag the lower third in the settings preview**), safe area, in/out animations (Slide + reveal, Wipe, Fade, Rise, Pop, Slide from right, Drop, Zoom, Flip, Blur, Wipe up, Wipe from center, Bounce, None/cut) in separate **In** and **Out** boxes (each list starts with **Opposite of** the other side; plus Roll, Speed, Typewriter, Expand, Grow from center, Swing, Elastic) — Out can have its own duration and easing (default: same as In) — each with **▶ Preview**, duration, easing, entrance sound, logo (with **logo size** 30–300 % and **logo shadow**: none / soft / strong). **Apply to all slots**, **Save as theme**.
- **Wide layout**: make the dock wider than about 820 px (for example float it out of OBS by double-clicking its title, then resize) and it switches to two columns: slots on the left; **Show to Program** / **Hide all** on the right.
- **Reset** on every settings section, with **Undo**.
- **Preview that never touches Program**: the live preview in each slot's settings window; optional **Hold my edits** with **Update on air**.
- *Show to Preview* (a second, Studio-Mode-only source) was removed in v1.2. If you still have a source with `?output=preview` in its URL, delete it — it now stays empty.
- **Settings** (gear ⚙ at the top right of the dock): opens a window in the middle of the screen with tabs **General** (browser source URLs, Hold my edits, WebSocket, reset), **Import / Export**, **Guests**, **Queue** and **Triggers**. **Done** or Esc closes it.
- **Ready-made themes and templates** ship with Nameplate (Breaking News, Clean Corporate, Worship / Event, Esports Neon, Minimal White, Session Hall; News Bar, Minimal Line, Rounded Card, Sports Strip, Glass Pill, Event Banner). Apply them as they are, or **Copy to mine** to edit.
- **Themes** (Settings → Themes): **+ New theme** or **+ From slot**, then edit it in the theme editor (middle of the screen, live preview): name, template, colors, fonts and sizes, scale, position, animation and sound, logo — only Nameplate's own style settings. **Apply to slot** / **Apply to all in group**, **Duplicate**, **Delete**. Editing a theme never touches a slot or Program until you apply it. In a slot's settings (Style): pick a theme in the **Theme** dropdown → **Apply**, **Save as theme**, or ⚙ to manage themes.
- **Templates** (Settings → Templates, or **+ New template** in a slot's Templates list): build your own layout in the template editor (live preview) — arrangement (title under the name / one row), separate boxes or one box, text alignment (left / center / right), logo position (left / right of the text), accent (left bar, top/bottom line, round dot, none) and its size, corner roundness, spacing, shadow, glass blur, name/title weight, capitals, title letter spacing, default sizes and colors. Your templates appear next to the 6 built-in ones; **Use for slot**, **Duplicate**, **Delete** (slots using it switch to Clean Bar; Undo). Exported with Styling.
- **Guests**: import a CSV / paste from Excel → slots.
- **Queue**: auto-rotate through ticked slots, interval, loop.
- **Triggers**: when an OBS scene goes live → show a slot or hide (needs WebSocket).
- **Export / Import** `.nameplate` (older `.l3pack` files still import; you can also export as `.l3pack` for Nameplate 1.1): groups, styles, logos, sounds, fonts, themes, triggers and settings in one file. **Inside OBS**, the dock can't save files (OBS's dock browser has no Save window and drops downloads), so Export shows **Copy package**: open **Notepad**, paste (Ctrl+V), **File → Save as**, choose the folder, *Save as type* **All files**, name it e.g. `MyShow.nameplate`. To bring it back: **Import package…** (open the file) or **Paste package…**. In a normal browser, **Export…** opens a *Save as* window (folder + file name; remembers the last folder). Import shows a preview and lets you **Replace** or **Merge**.
- **Hotkeys**: Ctrl/Alt + 1–9 per slot, Ctrl+H hides. These work while the dock has focus (click inside the dock first).

## Known limits (planned for the native plugin)

- Hotkeys are not global OBS hotkeys yet; the dock must have focus.
- Google Fonts need an internet connection; uploaded fonts work offline. Remove an uploaded font with the **×** next to it (Typography); slots that used it go back to the standard fonts.
- Settings are saved in OBS's browser storage. Use **Settings → Import / Export** to back them up or move them to another PC.

## License
GPL-2.0-or-later.
