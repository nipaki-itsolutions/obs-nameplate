# Nameplate - Lower Thirds for OBS — v1.4.1

## Support Nameplate

[![Support Nameplate on Ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/nipaki)

Nameplate is free and stays free. If it helps your streams, you can buy the developer a coffee on **[Ko-fi ❤](https://ko-fi.com/nipaki)** (also in OBS: **Settings ⚙ → General → About → Support Nameplate ❤**). Thank you!

Free, open-source lower thirds for OBS Studio. Repo: `obs-nameplate`. A **control dock** inside OBS sends what to show to the **Nameplate source**. Since 1.3 it is a native OBS plugin: the dock and the source are built in, with real OBS hotkeys and a real Save window for Export.

## Files

| Path | What it is |
|---|---|
| `web/dock.html` (+ `dock.js`, `dock.css`) | The control panel (shown in the Nameplate dock) |
| `web/renderer.html` | The graphic itself (shown by the Nameplate source) |
| `web/shared.js` | Templates, animations and messaging used by both |
| `plugin/` | The native OBS plugin that hosts the two pages in OBS |
| `samples/sample-guests.csv` | Example guest list for **Settings → Guests** |

## Install on Windows (installer, OBS 30 or newer)

1. Download **`Nameplate-Setup-<version>.exe`** from the [Releases page](https://github.com/nipaki-itsolutions/obs-nameplate/releases/latest). If your browser warns that the file *isn't commonly downloaded*, keep it (see **Windows warnings** below).
2. **Close OBS Studio**, then run the installer. No admin rights are needed. The plugin goes to `%ProgramData%\obs-studio\plugins\obs-nameplate`, and the guide and samples to `%LOCALAPPDATA%\Programs\Nameplate`.
3. If Windows shows **“Windows protected your PC”**: click **More info → Run anyway** (see **Windows warnings** below).
4. Start OBS. The **Nameplate dock** opens on the right. If you close it, bring it back with **Docks → Nameplate**.
5. With the option **“Add the Nameplate source on top of every scene”** ticked (the default), the **Nameplate** source is added on top of every scene in your current scene collection, fitted to your canvas. Add it anywhere else with **Sources → + → Nameplate**. There's no URL to paste.
6. **More room:** the window button at the top of the dock (next to the gear ⚙), or **Tools → Nameplate: open as window**, moves Nameplate into its own window. It snaps to screen edges (drag it to a side, or Win+←/→), uses the wide two-column layout, and remembers its size and place. Close it, or press the button again, to put it back in the dock.
7. **Global hotkeys** (they work even when the dock isn't focused): **OBS → Settings → Hotkeys** → *Nameplate: Show slot with hotkey 1–9* and *Nameplate: Hide*. "Hotkey 2" shows the slot whose own hotkey is Ctrl+2 or Alt+2 in the current group.

### Windows warnings (the installer isn't code-signed)

Nameplate is free and isn't code-signed yet, because a code-signing certificate costs money every year. So Windows and your browser don't know who made the file, and they warn you. This is normal for small free tools.

- **Edge:** *“Nameplate-Setup…exe isn't commonly downloaded”* → hover the download, click **⋯ → Keep → Show more → Keep anyway**.
- **Chrome:** *“This file isn't commonly downloaded”* → click **Keep** (or open Downloads **Ctrl+J** → **Keep**).
- **Windows SmartScreen:** a blue *“Windows protected your PC”* window → click **More info**, check that the app is `Nameplate-Setup-<version>.exe`, then click **Run anyway**.
- **Antivirus:** if it blocks or quarantines the file, restore it or allow it, or use the `.zip` and the **Manual install** below.

**Check that the file is genuine** (optional): it should only come from this repository's Releases page, which GitHub Actions builds from the public source code. In PowerShell, run `Get-FileHash $HOME\Downloads\Nameplate-Setup-<version>.exe`. The long code it prints must match the line for that file in `SHA256SUMS.txt` on the same Releases page (upper/lower case doesn't matter). If it doesn't match, delete the file and don't run it.

**Upgrading from 1.2 (the web build):** the installer removes the old *Nameplate* Custom Browser Dock. It turns the old *Nameplate* browser sources into the new Nameplate source in every scene collection, in the same place, with filters and volume kept. Your slots, groups and styles stay. Backups are made first: `user.ini.nameplate-backup` and `<collection>.json.nameplate-backup`.

Uninstall from Windows **Settings → Apps** (close OBS first). The plugin and its Nameplate sources are removed. Your slots and settings stay in OBS's browser storage, so a reinstall keeps them.

**Manual install** (from `Nameplate-<version>.zip`): close OBS, then copy the `obs-nameplate` folder from the zip into `C:\ProgramData\obs-studio\plugins\`. From 1.4 the plugin uses the OBS 33+ folder layout (`obs-nameplate.dll` next to `data`), ready for OBS 34. If an older `obs-nameplate\bin` folder is there, delete it (the installer does this for you).

Developers: see **[docs/DEVELOPER_GUIDE.md](docs/DEVELOPER_GUIDE.md)** (editing, testing, building the plugin and installer, also offline), then `CLAUDE.md` and `docs/`.

## Without the plugin (web build in any OBS 28+, e.g. macOS or Linux)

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

- **Fresh start**: a new install (no saved data) opens with the two sample events, *Digital Marketing Seminar* and *Basketball League Finals*, so you can try every template right away. Remove them in the Event groups window when you add your own.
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
- **Export / Import** `.nameplate` (older `.l3pack` files still import; you can also export as `.l3pack` for Nameplate 1.1): groups, styles, logos, sounds, fonts, themes, triggers and settings in one file. With the **plugin**, **Export…** opens a Windows *Save as* window over OBS (it remembers the last folder). **Without the plugin, inside OBS** the dock can't save files (OBS's dock browser has no Save window and drops downloads), so Export shows **Copy package**: open **Notepad**, paste (Ctrl+V), **File → Save as**, choose the folder, *Save as type* **All files**, name it e.g. `MyShow.nameplate`. To bring it back: **Import package…** (open the file) or **Paste package…**. In a normal browser, **Export…** opens a *Save as* window (folder + file name; remembers the last folder). Import shows a preview and lets you **Replace** or **Merge**.
- **Hotkeys**: Ctrl/Alt + 1–9 per slot, Ctrl+H hides, Ctrl+Z undoes. These work while the dock has focus. With the plugin, set **global** ones in **OBS → Settings → Hotkeys** (*Nameplate: …*).
- **Messages** (e.g. *Deleted … Undo*) appear in the settings window where you did the action, never in the dock.

## Known limits

- With the plugin on Windows, settings windows open as **modals over OBS**: centred on the OBS window, no title bar, OBS dimmed until you press **Done** (or Esc). Without the plugin they are normal windows centred on the screen.
- Google Fonts need an internet connection; uploaded fonts work offline. Remove an uploaded font with the **×** next to it (Typography); slots that used it go back to the standard fonts.
- Settings are saved in OBS's browser storage. Use **Settings → Import / Export** to back them up or move them to another PC.

## Code signing policy

Releases are **not code-signed yet**. Free signing through SignPath Foundation was applied for and declined for now (the project is still new); we plan to apply again. Until then, follow **Windows warnings** above.

How releases are built and approved, what will be signed, how releases are built and approved, the team and roles, and the privacy policy: **[docs/CODE_SIGNING_POLICY.md](docs/CODE_SIGNING_POLICY.md)**.

## License
GPL-2.0-or-later.
