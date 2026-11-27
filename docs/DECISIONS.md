# Decisions (agreed with the owner)

| # | Decision | Why |
|---|---|---|
| 1 | **Free, all features**, GPL-2.0-or-later, open source on GitHub; optional donations only | Owner's choice. OBS plugins that link libobs must be GPL-compatible anyway. |
| 2 | Name **Nameplate - Lower Thirds for OBS**; short name **Nameplate**; slug `obs-nameplate` | "Lower Thirds" names are crowded (Smart/Animated Lower Thirds, VinciFlow, Elgato "Supers"). |
| 3 | **Hybrid architecture**: HTML/JS renderer + dock now; native C++ host later | Fast to design and iterate; native part adds installer, auto dock/source, global hotkeys. |
| 4 | **Show to Program is the main action.** Edits to the on-air slot update Program right away | Owner's workflow. |
| 5 | ~~Show to Preview~~ (Studio Mode) and ~~Sample text~~ — **removed in v1.2**. Checking a look happens in the live preview of the slot settings window. | Owner, 2026-11-27: "we already have the preview". The Studio-Mode source also can't know reliably whether it is on Program (OBS gives no state on load). |
| 6 | *Hold my edits until "Update on air"* exists but is **off by default** | For cautious operators. |
| 7 | Hotkeys **stay with the slot** when slots are reordered | Muscle memory follows the person, not the position. |
| 8 | Styles are **per slot**; themes and "Apply to all slots" for consistency | Different looks within one event (guest vs announcement). |
| 9 | Event **groups** for different events; duplicate & rename; copy/move several slots between groups | Same OBS used for different events. |
| 10 | Every settings section has **Reset with Undo** | Owner request. |
| 11 | Export/import is one self-contained file (images, sounds, fonts embedded) that looks identical on another PC; Replace or Merge on import | Owner request. |
| 12 | Installer: **Inno Setup `.exe` + `.zip`** on Windows; `.pkg` (macOS) and `.deb` (Linux) later | Standard for OBS plugins; template support. |
| 13 | **No paid code-signing certificate.** Ship unsigned with SHA-256 checksums, public CI builds, README steps for the SmartScreen warning; apply to **SignPath Foundation** (free for OSS) | Plugin is free; owner won't buy a certificate. |
| 14 | Browser sources use **`file:///` URLs**, not OBS's *Local file* option | *Local file* uses a different origin, which breaks dock ↔ renderer messaging. |
