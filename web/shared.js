/* Nameplate - Lower Thirds for OBS – shared engine
 * Used by dock.html (control panel) and renderer.html (browser source).
 * License: GPL-2.0-or-later
 */
(function () {
  'use strict';
  const LT = {};
  LT.VERSION = '1.4.2';
  LT.ORG_URL = 'https://github.com/nipaki-itsolutions';                  // Settings → About (developer)
  LT.REPO_URL = LT.ORG_URL + '/obs-nameplate';                            // Settings → About (project links)
  /* "Support Nameplate" link (Settings → About). The plugin opens it in the default browser and only accepts
     https://ko-fi.com/ and https://github.com/ links (save-server.cpp /open). Empty = link hidden. */
  LT.DONATE_URL = 'https://ko-fi.com/nipaki';
  LT.CHANNEL = 'obs-lower-thirds';
  LT.STORE_KEY = 'lt-state-v1';
  LT.PROGRAM_KEY = 'lt-program-v1';
  LT.MSG_KEY = 'lt-msg-v1';
  // 'lt-cue-v1' was used by "Show to Preview" (removed in v1.2). Retired: never reuse the name.

  LT.uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  LT.clone = (o) => JSON.parse(JSON.stringify(o));
  LT.esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ---------- Templates ---------- */
  LT.TEMPLATES = [
    { id: 'clean', name: 'Clean Bar', colors: { nameBg: '#FFFFFF', nameColor: '#0F1115', titleBg: '#0F1115', titleColor: '#E6E8EC' } },
    { id: 'wipe', name: 'Slide Wipe', colors: { nameBg: '#0F1115', nameColor: '#FFFFFF', titleBg: '#0F1115', titleColor: '#8AB4FF' } },
    { id: 'ticker', name: 'Ticker Alert', colors: { nameBg: '#4F8CFF', nameColor: '#0F1115', titleBg: '#0F1115', titleColor: '#FFFFFF' } },
    { id: 'pill', name: 'Social Pill', colors: { nameBg: '#0F1115', nameColor: '#FFFFFF', titleBg: '#0F1115', titleColor: '#8AB4FF' } },
    { id: 'location', name: 'Location Tag', colors: { nameBg: '#4F8CFF', nameColor: '#0F1115', titleBg: '#4F8CFF', titleColor: '#0F1115' } },
    { id: 'glass', name: 'Glass Card', colors: { nameBg: '#0F1115', nameColor: '#FFFFFF', titleBg: '#0F1115', titleColor: '#C9CED7' } }
  ];
  LT.template = (id) => LT.TEMPLATES.find((t) => t.id === id) || LT.TEMPLATES[0];
  /* Default text sizes per template (px on the 1080p canvas at 100 %). Must match renderer.html CSS. */
  LT.TEXT_SIZES = { clean: [46, 23], wipe: [46, 19], ticker: [30, 28], pill: [32, 19], location: [28, 17], glass: [46, 23] };
  LT.textSizes = (tplId) => LT.TEXT_SIZES[tplId] || LT.TEXT_SIZES.clean;

  /* ---------- Custom templates (template builder) ----------
     Stored in state.templates as { id: 'ct_…', name, def }. A template only uses options the renderer supports.
     The definition travels inside each payload (tplDef), so renderers never need the dock's saved data. */
  LT.isCustomTpl = (id) => /^(ct|pb)_/.test(String(id || ''));   // ct_ = yours, pb_ = ready-made (both use a definition)
  LT.defaultTplDef = () => ({
    layout: 'stack',          // 'stack' = title under the name, 'inline' = one row
    textAlign: 'left',        // 'left' | 'center' | 'right' — name/title inside the lower third
    logoPos: 'left',          // 'left' | 'right' of the text (when the slot has a logo)
    combinedLogo: 'each',     // 2 names combined (side by side / stacked): 'each' | 'first' | 'last' | 'none'
    boxes: 'separate',        // 'separate' name/title boxes, 'single' = one box (name box color)
    accent: 'left',           // 'left' bar, 'top' / 'bottom' line, 'dot', 'none'
    accentSize: 10, radius: 0, spacing: 100, shadow: 'none', glass: false,
    nameWeight: 700, titleWeight: 500, nameUpper: false, titleUpper: false, titleSpacing: 0,
    nameSize: 46, titleSize: 23,
    colors: { accent: '#4F8CFF', nameBg: '#FFFFFF', nameColor: '#0F1115', titleBg: '#0F1115', titleColor: '#E6E8EC' }
  });
  LT.normalizeTplDef = (d) => {
    const n = Object.assign(LT.defaultTplDef(), d || {});
    n.colors = Object.assign(LT.defaultTplDef().colors, (d && d.colors) || {});
    return n;
  };
  /* Ready-made templates (template-builder definitions; read-only — "Copy to mine" makes an editable copy). Ids must never change. */
  const tpl = (over, colors) => Object.assign(LT.defaultTplDef(), over, { colors: Object.assign(LT.defaultTplDef().colors, colors) });
  LT.PREBUILT_TEMPLATES = [
    { id: 'pb_news', name: 'News Bar', def: tpl({ accentSize: 12, nameWeight: 800, titleUpper: true, titleSpacing: 8, titleSize: 21 },
      { accent: '#C8102E', nameBg: '#FFFFFF', nameColor: '#111111', titleBg: '#C8102E', titleColor: '#FFFFFF' }) },
    { id: 'pb_minimal', name: 'Minimal Line', def: tpl({ boxes: 'single', accent: 'bottom', accentSize: 4, spacing: 85, nameWeight: 600, titleWeight: 400 },
      { accent: '#FFFFFF', nameBg: '#111111', nameColor: '#FFFFFF', titleBg: '#111111', titleColor: '#BBBBBB' }) },
    { id: 'pb_card', name: 'Rounded Card', def: tpl({ boxes: 'single', accent: 'dot', accentSize: 8, radius: 18, shadow: 'soft' },
      { accent: '#2F80ED', nameBg: '#FFFFFF', nameColor: '#1A1A1A', titleBg: '#FFFFFF', titleColor: '#555555' }) },
    { id: 'pb_sports', name: 'Sports Strip', def: tpl({ layout: 'inline', accent: 'top', accentSize: 6, nameUpper: true, titleUpper: true, nameWeight: 800, titleWeight: 700, nameSize: 38, titleSize: 26 },
      { accent: '#F2C94C', nameBg: '#0B1F3A', nameColor: '#FFFFFF', titleBg: '#F2C94C', titleColor: '#0B1F3A' }) },
    { id: 'pb_glass', name: 'Glass Pill', def: tpl({ boxes: 'single', accent: 'dot', accentSize: 7, radius: 200, glass: true, shadow: 'soft', spacing: 110, nameSize: 36, titleSize: 20 },
      { accent: '#56CCF2', nameBg: '#1E1E1E', nameColor: '#FFFFFF', titleBg: '#1E1E1E', titleColor: '#D0D0D0' }) },
    { id: 'pb_event', name: 'Event Banner', def: tpl({ textAlign: 'center', accent: 'bottom', accentSize: 6, radius: 6, titleUpper: true, titleSpacing: 10, shadow: 'soft' },
      { accent: '#F2C94C', nameBg: '#4B2E83', nameColor: '#FFFFFF', titleBg: '#FFFFFF', titleColor: '#4B2E83' }) }
  ];
  LT.TPL_SHADOWS = { none: 'none', soft: '0 6px 18px rgba(0,0,0,.35)', strong: '0 12px 32px rgba(0,0,0,.6)' };

  /* Animations. The In list describes how the lower third ENTERS; Out plays the same animation backwards,
     so the Out list describes how it LEAVES (e.g. "Up (rise from below)" leaves as "Down (sink)"). Ids are stored in saved data — never rename. */
  LT.ANIMS = [
    { id: 'slide', group: 'Move', in: 'From left + reveal', out: 'To left' },
    { id: 'slide-right', group: 'Move', in: 'From right', out: 'To right' },
    { id: 'rise', group: 'Move', in: 'Up (rise from below)', out: 'Down (sink)' },
    { id: 'drop', group: 'Move', in: 'Down (drop from above)', out: 'Up (lift away)' },
    { id: 'roll', group: 'Move', in: 'Roll in', out: 'Roll out' },
    { id: 'speed', group: 'Move', in: 'Speed in (slanted)', out: 'Speed out (slanted)' },
    { id: 'wipe', group: 'Wipe', in: 'Wipe → (left to right)', out: 'Wipe ← (right to left)' },
    { id: 'wipe-left', group: 'Wipe', in: 'Wipe ← (right to left)', out: 'Wipe → (left to right)' },
    { id: 'wipe-up', group: 'Wipe', in: 'Wipe ↑ (bottom to top)', out: 'Wipe ↓ (top to bottom)' },
    { id: 'wipe-down', group: 'Wipe', in: 'Wipe ↓ (top to bottom)', out: 'Wipe ↑ (bottom to top)' },
    { id: 'wipe-center', group: 'Wipe', in: 'Open from center', out: 'Close to center' },
    { id: 'typewriter', group: 'Wipe', in: 'Typewriter', out: 'Typewriter erase' },
    { id: 'fade', group: 'Effect', in: 'Fade in', out: 'Fade out' },
    { id: 'pop', group: 'Effect', in: 'Pop in', out: 'Pop out' },
    { id: 'zoom', group: 'Effect', in: 'Zoom in (settle from larger)', out: 'Zoom out (grow away)' },
    { id: 'flip', group: 'Effect', in: 'Flip up', out: 'Flip down' },
    { id: 'blur', group: 'Effect', in: 'Blur in', out: 'Blur out' },
    { id: 'bounce', group: 'Effect', in: 'Bounce in', out: 'Bounce out' },
    { id: 'expand', group: 'Effect', in: 'Expand from left', out: 'Collapse to left' },
    { id: 'expand-center', group: 'Effect', in: 'Grow from center', out: 'Shrink to center' },
    { id: 'swing', group: 'Effect', in: 'Swing in', out: 'Swing out' },
    { id: 'elastic', group: 'Effect', in: 'Elastic in', out: 'Elastic out' },
    { id: 'none', group: 'Cut', in: 'None (cut)', out: 'None (cut)' }
  ];
  LT.EASINGS = [
    { id: 'power3', name: 'Power3 out', css: 'cubic-bezier(.16,1,.3,1)' },
    { id: 'smooth', name: 'Smooth', css: 'cubic-bezier(.4,0,.2,1)' },
    { id: 'back', name: 'Back out', css: 'cubic-bezier(.34,1.56,.64,1)' },
    { id: 'linear', name: 'Linear', css: 'linear' }
  ];
  LT.anim = (id) => LT.ANIMS.find((a) => a.id === id) || LT.ANIMS[0];
  /* 'auto' = the opposite of the other side (the same animation played backwards). At most one side is 'auto'. */
  LT.inKind = (s) => (s.animIn && s.animIn !== 'auto' ? s.animIn : (s.animOut && s.animOut !== 'auto' ? s.animOut : 'slide'));
  LT.outKind = (s) => (s.animOut && s.animOut !== 'auto' ? s.animOut : LT.inKind(s));
  /* One line ("A & B"): what goes between the names and between the titles. ',' sits right after the word. */
  LT.NAME_SEPS = ['&', 'and', '+', '|', '/', '·', '•', '—', ','];
  LT.TITLE_SEPS = ['|', '·', '•', '/', '—', ','];
  LT.joinSep = (sep) => (sep === ',' ? ', ' : ' ' + sep + ' ');
  LT.easing = (id) => (LT.EASINGS.find((e) => e.id === id) || LT.EASINGS[0]).css;

  /* Google Fonts (need internet). Weights per family so one bad family never breaks the rest. */
  LT.FONTS = {
    'Space Grotesk': '500;700', 'Inter': '400;500;700', 'Montserrat': '400;700', 'Poppins': '400;700',
    'Roboto': '400;700', 'Oswald': '400;700', 'Bebas Neue': '400', 'Playfair Display': '400;700',
    'Lato': '400;700', 'Open Sans': '400;700'
  };

  LT.POSITIONS = ['Top left', 'Top center', 'Top right', 'Middle left', 'Center', 'Middle right', 'Bottom left', 'Bottom center', 'Bottom right'];

  /* Style sections – used by the per-section Reset buttons. */
  /* Colors + their opacity in % (100 = solid). */
  LT.defaultColors = (tplId) => Object.assign({ accent: '#4F8CFF' }, LT.template(tplId).colors,
    { accentAlpha: 100, nameBgAlpha: 100, nameColorAlpha: 100, titleBgAlpha: 100, titleColorAlpha: 100 });
  /* '#RRGGBB' + opacity % → CSS color (plain hex when fully opaque). */
  LT.rgba = (hex, alpha) => {
    const a = alpha == null ? 100 : Math.max(0, Math.min(100, +alpha));
    const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || ''));
    if (!m || a >= 100) return hex;
    const n = parseInt(m[1], 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + (a / 100) + ')';
  };
  /* nameSize / titleSize: null = the template's size (LT.textSizes). */
  LT.defaultTypography = () => ({ nameFont: 'Space Grotesk', titleFont: 'Inter', nameSize: null, titleSize: null, scale: 100 });
  LT.defaultPosition = () => ({ posMode: 'preset', pos: 6, offX: 64, offY: 56, x: 640, y: 760, safeArea: true });
  /* duration / easing are for In; durationOut / easingOut = null means "same as In". */
  /* animOut 'auto' = the opposite of animIn (the same animation played backwards). */
  LT.defaultAnimation = () => ({ animIn: 'slide', animOut: 'auto', duration: 600, easing: 'power3', durationOut: null, easingOut: null,
    soundIn: null, soundName: '', volume: 70 });
  LT.defaultLogo = () => ({ logo: null, logoShadow: 'none', logoSize: 100 });   // logoSize: % of the template's logo size
  /* Logo shadow follows the logo's own shape (drop-shadow), so transparent PNGs keep their outline. */
  LT.LOGO_SHADOWS = { none: 'none', soft: 'drop-shadow(0 3px 6px rgba(0,0,0,.45))', strong: 'drop-shadow(0 6px 14px rgba(0,0,0,.75))' };
  LT.defaultStyle = (tplId) => Object.assign({ template: tplId || 'clean' },
    LT.defaultColors(tplId || 'clean'), LT.defaultTypography(), LT.defaultPosition(), LT.defaultAnimation(), LT.defaultLogo());
  LT.normalizeStyle = (s) => Object.assign(LT.defaultStyle(s && s.template), s || {});
  /* Ready-made themes: complete looks (template, colors, fonts, animation). Read-only; ids must never change. */
  const theme = (id, name, tplId, colors, extra) => ({ id, name, style: Object.assign(LT.defaultStyle('clean'), { template: tplId }, colors, extra) });
  LT.PREBUILT_THEMES = [
    theme('pt_breaking', 'Breaking News', 'pb_news', { accent: '#C8102E', nameBg: '#FFFFFF', nameColor: '#111111', titleBg: '#C8102E', titleColor: '#FFFFFF' },
      { nameFont: 'Oswald', titleFont: 'Roboto', animIn: 'wipe', animOut: 'auto', duration: 450 }),
    theme('pt_corporate', 'Clean Corporate', 'clean', { accent: '#1F4E79', nameBg: '#FFFFFF', nameColor: '#1F2937', titleBg: '#1F4E79', titleColor: '#FFFFFF' },
      { nameFont: 'Montserrat', titleFont: 'Open Sans', animIn: 'slide', animOut: 'auto' }),
    theme('pt_worship', 'Worship / Event', 'pb_event', { accent: '#D4AF37', nameBg: '#3B2A1A', nameColor: '#FFF8E7', titleBg: '#FFF8E7', titleColor: '#3B2A1A' },
      { nameFont: 'Playfair Display', titleFont: 'Lato', animIn: 'fade', animOut: 'auto', duration: 900, easing: 'smooth' }),
    theme('pt_esports', 'Esports Neon', 'pb_sports', { accent: '#00F0FF', nameBg: '#0A0A12', nameColor: '#00F0FF', titleBg: '#FF2E88', titleColor: '#0A0A12' },
      { nameFont: 'Bebas Neue', titleFont: 'Poppins', animIn: 'speed', animOut: 'auto', duration: 500 }),
    theme('pt_minimal', 'Minimal White', 'pb_minimal', { accent: '#111111', nameBg: '#FFFFFF', nameColor: '#111111', titleBg: '#FFFFFF', titleColor: '#666666' },
      { nameFont: 'Inter', titleFont: 'Inter', animIn: 'fade', animOut: 'auto' }),
    theme('pt_session', 'Session Hall', 'location', { accent: '#1B5E20', nameBg: '#1B5E20', nameColor: '#FFFFFF', titleBg: '#1B5E20', titleColor: '#E8F5E9' },
      { nameFont: 'Roboto', titleFont: 'Roboto', animIn: 'rise', animOut: 'auto' })
  ];

  /* Where the lower third sits on a 1920×1080 canvas. Returns CSS for the root element. */
  LT.placement = (s) => {
    const safeX = s.safeArea ? 96 : 0, safeY = s.safeArea ? 54 : 0;
    if (s.posMode === 'custom') {
      let x = Math.round(s.x), y = Math.round(s.y);
      if (s.safeArea) { x = Math.max(safeX, x); y = Math.max(safeY, y); }
      return { left: x + 'px', top: y + 'px', origin: 'left top', transform: '' };
    }
    const col = s.pos % 3, row = Math.floor(s.pos / 3);
    const ox = Math.max(s.offX, safeX), oy = Math.max(s.offY, safeY);
    const p = { left: '', right: '', top: '', bottom: '', transform: '', origin: '' };
    let tx = '0', ty = '0';
    if (col === 0) p.left = ox + 'px'; else if (col === 2) p.right = ox + 'px'; else { p.left = '50%'; tx = '-50%'; }
    if (row === 0) p.top = oy + 'px'; else if (row === 2) p.bottom = oy + 'px'; else { p.top = '50%'; ty = '-50%'; }
    if (tx !== '0' || ty !== '0') p.transform = 'translate(' + tx + ',' + ty + ')';
    p.origin = (col === 0 ? 'left' : col === 2 ? 'right' : 'center') + ' ' + (row === 0 ? 'top' : row === 2 ? 'bottom' : 'center');
    p.align = col === 0 ? 'flex-start' : col === 2 ? 'flex-end' : 'center';
    return p;
  };

  /* ---------- obs-websocket v5 client (built into OBS 28+) ---------- */
  async function sha256b64(s) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    let bin = ''; new Uint8Array(buf).forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  LT.createObsSocket = function (opts) {
    const { url, password, onEvent, onStatus } = opts;
    const subs = (1 << 0) | (1 << 2); // General (CustomEvent) + Scenes
    let sock = null, ready = false, closed = false, retry = 0;
    const pending = {};
    const status = (s, d) => { try { onStatus && onStatus(s, d); } catch (e) { /* ignore */ } };
    function open() {
      status('connecting');
      try { sock = new WebSocket(url); } catch (e) { status('error', e.message); return; }
      sock.onmessage = async (ev) => {
        let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (m.op === 0) {
          const d = { rpcVersion: 1, eventSubscriptions: subs };
          if (m.d && m.d.authentication) {
            if (!password) { status('needs-password'); closed = true; sock.close(); return; }
            const secret = await sha256b64(password + m.d.authentication.salt);
            d.authentication = await sha256b64(secret + m.d.authentication.challenge);
          }
          sock.send(JSON.stringify({ op: 1, d }));
        } else if (m.op === 2) {
          ready = true; retry = 0; status('connected');
        } else if (m.op === 5) {
          try { onEvent && onEvent(m.d.eventType, m.d.eventData || {}); } catch (e) { console.error(e); }
        } else if (m.op === 7) {
          const p = pending[m.d.requestId];
          if (p) {
            delete pending[m.d.requestId];
            if (m.d.requestStatus && m.d.requestStatus.result) p.res(m.d.responseData || {});
            else p.rej(new Error((m.d.requestStatus && m.d.requestStatus.comment) || 'Request failed'));
          }
        }
      };
      sock.onclose = (e) => {
        ready = false;
        if (closed) return;
        if (e.code === 4009) { status('auth-failed'); return; }
        status('disconnected');
        retry++; setTimeout(() => { if (!closed) open(); }, Math.min(10000, 1000 * retry));
      };
      sock.onerror = () => { /* onclose follows */ };
    }
    function request(type, data) {
      return new Promise((res, rej) => {
        if (!ready) { rej(new Error('Not connected')); return; }
        const id = LT.uid(); pending[id] = { res, rej };
        sock.send(JSON.stringify({ op: 6, d: { requestType: type, requestId: id, requestData: data || {} } }));
        setTimeout(() => { if (pending[id]) { delete pending[id]; rej(new Error('Timeout')); } }, 5000);
      });
    }
    open();
    return {
      request,
      get ready() { return ready; },
      close() { closed = true; ready = false; try { sock && sock.close(); } catch (e) { /* ignore */ } }
    };
  };

  /* ---------- Message bus ----------
   * Sends every message over all available paths; receivers drop duplicates by id.
   *  1. BroadcastChannel   2. localStorage "storage" event   3. obs-websocket CustomEvent (optional)
   */
  LT.createBus = function (onMessage) {
    const self = LT.uid();
    const seen = new Set();
    let ws = null;
    const eventHandlers = [];
    function handle(m) {
      if (!m || !m.id || m.from === self || seen.has(m.id)) return;
      seen.add(m.id); if (seen.size > 1000) seen.clear();
      try { onMessage(m); } catch (e) { console.error(e); }
    }
    let bc = null;
    try { bc = new BroadcastChannel(LT.CHANNEL); bc.onmessage = (e) => handle(e.data); } catch (e) { bc = null; }
    window.addEventListener('storage', (e) => {
      if (e.key === LT.MSG_KEY && e.newValue) { try { handle(JSON.parse(e.newValue)); } catch (err) { /* ignore */ } }
    });
    window.addEventListener('message', (e) => { if (e.data && e.data.__lt) handle(e.data.__lt); });

    function send(type, payload) {
      const m = { id: LT.uid(), from: self, type, payload, t: Date.now() };
      seen.add(m.id);
      try { bc && bc.postMessage(m); } catch (e) { /* ignore */ }
      try { localStorage.setItem(LT.MSG_KEY, JSON.stringify(m)); } catch (e) { /* quota */ }
      if (ws && ws.ready) ws.request('BroadcastCustomEvent', { eventData: { __lt: m } }).catch(() => {});
      return m;
    }
    function connect(url, password, onStatus) {
      if (ws) ws.close();
      ws = LT.createObsSocket({
        url, password, onStatus,
        onEvent: (type, data) => {
          if (type === 'CustomEvent' && data && data.__lt) handle(data.__lt);
          eventHandlers.forEach((h) => h(type, data));
        }
      });
      return ws;
    }
    function disconnect() { if (ws) { ws.close(); ws = null; } }
    return {
      send, connect, disconnect,
      onObsEvent: (h) => eventHandlers.push(h),
      get ws() { return ws; },
      get hasBroadcastChannel() { return !!bc; }
    };
  };

  window.LT = LT;
})();
