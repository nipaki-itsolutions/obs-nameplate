# Design files

- **Interactive mockup:** https://claude.ai/artifact/EWfMbgtLHFZhyGU5Jf25nb (owner's account; use Play on each screen).
- `mockup/` — source of that canvas: `canvas.json` (layout) and one `.dc.html` per screen (`Main`, `Style`, `Export`, `Preview`). They are Claude Design components (`<x-dc>`, `{{holes}}`, `<sc-if>`, `<sc-for>`, a `class Component extends DCLogic` script) and need the canvas runtime to render; read them as layout/markup spec. Inline styles carry the exact sizes and colors.
- `screenshots/` — the working web build (headless Chrome, 460 px dock; renderer at 960×540). Fonts fell back to system fonts because the test machine had no internet.

Spec and tokens: `docs/DESIGN.md`.
