# OBS test checklist

Do this once in each OBS version: **30, 31, 32** (Windows). Tick each box. If something fails, write what you saw next to it and tell Claude.

Setup: copy `web/` to `C:\OBS\obs-nameplate\`. Follow README steps 1–2 (dock + `Nameplate` source, both with `file:///` URLs, **Local file unticked**).

OBS version: ______  Date: ______

## 1. Basic link (the biggest risk)
- [ ] Dock opens and shows slots.
- [ ] Select slot 1 → **Show to Program** → it animates in on Program.
- [ ] **Hide** → it animates out.
- [ ] Ctrl+1 (click inside the dock first) shows slot 1; Ctrl+H hides.
- [ ] Close and reopen OBS while a slot is on air → it is still on air, dock shows ON AIR.

If **Show to Program does nothing**, stop here: do section 5 (WebSocket) and tell Claude.

## 2. Edits while on air
- [ ] With a slot on air, change its name → Program updates right away (no re-animation).
- [ ] Settings → tick **Hold my edits** → change name → yellow bar appears, Program unchanged → **Update on air** → Program updates. Untick it again.

## 3. Style, files, sound
- [x] (OBS 32.2.2 ✓) Click the gear ⚙ on a slot → a **settings window** opens in the middle of the screen (if instead it opens inside the dock, OBS blocked pop-ups — tell Claude).
- [x] (OBS 32.2.2 ✓) The window shows a live preview at the top.
- [ ] Typing a name in the window also changes it under the slot list; **Done** and Esc close the window.
- [ ] Change template / colors / position → the settings preview and Program follow.
- [ ] Custom position: drag the lower third inside the settings preview → it moves on Program too.
- [ ] Upload a font file → it shows on Program.
- [ ] Upload a logo → it shows.
- [ ] Choose an entrance sound, tick **Control audio via OBS** on the `Nameplate` source → you hear it in OBS's audio mixer.
- [ ] Gear ⚙ beside the group dropdown → **Event groups** window opens in the middle: add a group, rename it, remove it.
- [ ] Gear ⚙ at the top right of the dock → a **Settings** window opens in the middle (tabs General, Import / Export, Guests, Queue, Triggers).
- [ ] Settings → Import / Export → **Export package…** → `.nameplate` file saves. Import it back → Merge works. An old `.l3pack` file also imports.

## 4. WebSocket fallback
- [ ] OBS: Tools → WebSocket Server Settings → Enable, copy the password.
- [ ] Dock: gear ⚙ at the top right → General → Use OBS WebSocket → paste password → **Save & connect** → status "OBS WebSocket connected".
- [ ] Wrong password → status says the password is wrong.
- [ ] Change the `Nameplate` source URL to the WebSocket URL from Settings → Show/Hide still work.

## 5. Triggers (needs WebSocket)
- [ ] Triggers tab lists your scenes.
- [ ] Add "When scene X goes live → show slot 2" → switch to scene X → slot 2 shows.
- [ ] "Hide" trigger works.

## Notes
Write anything odd here (slow, flicker, wrong font, console errors from the dock: right-click dock → Inspect if available).
