/* Nameplate - Lower Thirds for OBS – control dock
 * License: GPL-2.0-or-later
 */
(function () {
  'use strict';
  const $ = (sel, el) => (el || document).querySelector(sel);
  const esc = LT.esc;
  /* Settings open in separate pop-up windows centred on the screen (about:blank documents we fill and drive):
     'slot' (gear on a slot) and 'general' (gear next to the name). If pop-ups are blocked they open as dialogs
     in the dock instead. These helpers reach every open document. */
  const wins = {};                                                    // kind -> window
  const winDoc = (k) => { try { const w = wins[k]; return w && !w.closed ? w.document : null; } catch (e) { return null; } };
  const docs = () => [document].concat(Object.keys(wins).map(winDoc).filter(Boolean));
  const $all = (sel) => docs().reduce((a, d) => a.concat(Array.from(d.querySelectorAll(sel))), []);
  let actDoc = document;                                              // document the user last clicked/typed in
  const $a = (sel) => actDoc.querySelector(sel) || document.querySelector(sel);
  const ICON_RESET = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>';
  const ICON_EXPORT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/></svg>';
  const ICON_DUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1"/></svg>';
  const ICON_ARCHIVE = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="4" rx="1"/><path d="M5 8v11a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8M10 12h4"/></svg>';
  const ICON_TRASH = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14M10 11v6M14 11v6"/></svg>';
  /* Small icon button with a tooltip and an accessible name. */
  const iconBtn = (act, id, icon, label, extra) => '<button class="icon sm-icon' + ((extra && extra.cls) || '') + '" data-act="' + act + '" data-id="' + id + '" title="' + esc(label) + '" aria-label="' + esc(label) + '"' +
    ((extra && extra.disabled) ? ' disabled' : '') + '>' + icon + '</button>';
  const ICON_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6"/></svg>';
  const ICON_DOWN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  const ICON_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const ICON_GEAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  const GRIP = '<svg class="grip" viewBox="0 0 12 18" aria-hidden="true"><circle cx="3" cy="3" r="1.5"/><circle cx="9" cy="3" r="1.5"/><circle cx="3" cy="9" r="1.5"/><circle cx="9" cy="9" r="1.5"/><circle cx="3" cy="15" r="1.5"/><circle cx="9" cy="15" r="1.5"/></svg>';
  const HOTKEYS = [''].concat([1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'Ctrl+' + n), [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => 'Alt+' + n));

  /* ================= State ================= */
  function mkSlot(name, title, tpl, hide, key) {
    return { id: LT.uid(), name, title, key: key || '', hide: hide == null ? 8 : hide, inQueue: true, style: LT.defaultStyle(tpl || 'clean') };
  }
  /* Sample events: a fresh start loads both, and "+ Add sample group" adds another copy. Two events, each slot showing a different useful template
     (all 6 built-in + 4 ready-made), with fitting Filipino names. [name, title, template] */
  const SAMPLE_EVENTS = [
    { name: 'Digital Marketing Seminar', slots: [
      ['Dr. Maria Teresa Lopez', 'Keynote Speaker', 'clean'],
      ['Engr. Jose Paolo Reyes', 'Resource Speaker · Social Media Strategy', 'pb_card'],
      ['Function Hall A', 'Pines City Convention Center', 'location'],
      ['Next Session', 'Q&A and Open Forum · 2:30 PM', 'ticker'],
      ['#DigitalPH2026', 'Share your takeaways', 'pill']] },
    { name: 'Basketball League Finals', slots: [
      ['Coach Danilo Pascual', 'Head Coach · Mabini Warriors', 'wipe'],
      ['Jerome Agustin', 'Finals MVP Candidate', 'pb_sports'],
      ['Ma. Cristina Ocampo', 'League Commissioner', 'glass'],
      ['Mabini Warriors vs. Rizal Titans', 'Game 7 · Championship', 'pb_event'],
      ['Score Update', 'Warriors 78 – Titans 74 · 4th Quarter', 'pb_news']] }
  ];
  /* A fresh style in a built-in or ready-made template, with its own colors. Needs no saved data, so a fresh
     start (load() runs before the rest of this file) can use it. */
  function sampleStyle(tpl) {
    const pb = LT.PREBUILT_TEMPLATES.find((t) => t.id === tpl);
    return Object.assign(LT.defaultStyle(pb ? 'clean' : tpl), { template: tpl },
      LT.clone(pb ? LT.normalizeTplDef(pb.def).colors : LT.template(tpl).colors));
  }
  function sampleSlots(ev, hide) {
    return ev.slots.map(([nm, ti, tpl], i) => { const sl = mkSlot(nm, ti, 'clean', hide, i < 9 ? 'Ctrl+' + (i + 1) : ''); sl.style = sampleStyle(tpl); return sl; });
  }
  function defaults() {      // fresh start (new install, or no saved data): the two sample events
    const groups = SAMPLE_EVENTS.map((ev) => ({ id: LT.uid(), name: ev.name, archived: false, slots: sampleSlots(ev, 8) }));
    return {
      v: 1, groups, activeGroupId: groups[0].id, selId: groups[0].slots[0].id,
      themes: [], templates: [], posPresets: [], fonts: [], triggers: [],
      queue: { interval: 20, loop: true },
      settings: { wsEnabled: false, wsUrl: 'ws://127.0.0.1:4455', wsPassword: '', holdEdits: false, exportExt: '.nameplate' }
    };
  }
  function load() {
    try { localStorage.removeItem('lt-cue-v1'); } catch (e) { /* retired "Show to Preview" key (v1.2) */ }
    try {
      const raw = localStorage.getItem(LT.STORE_KEY);
      if (raw) {
        const s = Object.assign(defaults(), JSON.parse(raw));
        if (!s.groups || !s.groups.length) return defaults();
        s.groups.forEach((g) => {
          g.slots.forEach((sl) => { sl.style = LT.normalizeStyle(sl.style); });
          // v1.2: optional per-group fields (older saves simply don't have them)
          g.archived = !!g.archived;
          delete g.defaultStyle;   // per-group default style was retired in v1.2 (owner); new slots copy the selected slot
        });
        if (!s.groups.some((g) => !g.archived)) s.groups[0].archived = false;
        if (!Array.isArray(s.templates)) s.templates = [];
        s.settings = Object.assign(defaults().settings, s.settings || {});
        // v1.2: "Combine 2 names" moved from one global setting to each slot. Keep an existing global one on the slot that was selected.
        if (s.combine) {
          if (s.combine.on) s.groups.forEach((g) => g.slots.forEach((sl) => {
            if (sl.id === s.selId && !sl.combine) sl.combine = { on: true, partnerId: s.combine.partnerId || null, layout: s.combine.layout || 'side' };
          }));
          delete s.combine;
        }
        return s;
      }
    } catch (e) { console.warn('State reset:', e); }
    return defaults();
  }
  let state = load();
  const ui = {
    picking: false, picked: [], toast: null, undo: null, modal: null,
    dragFrom: null, pendingLive: false, search: '', guests: [], scenes: [], wsStatus: 'off', queueTimer: null, queueIndex: 0
  };
  let live = { visible: false, nonce: null, groupId: null, slotIds: [] };
  let program = { visible: false };
  let hideTimer = null;

  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(LT.STORE_KEY, JSON.stringify(state)); }
      catch (e) { toast('Storage is full. Use smaller images, sounds or fonts.', false, true); }
    }, 150);
  }

  const visibleGroups = () => state.groups.filter((g) => !g.archived);
  const nSlots = (g) => g.slots.length + (g.slots.length === 1 ? ' slot' : ' slots');
  const grp = () => state.groups.find((g) => g.id === state.activeGroupId && !g.archived) || visibleGroups()[0] || state.groups[0];
  /* Style for a new slot: the selected slot's, else Clean Bar. */
  /* Templates: the 6 built-in ones (LT.TEMPLATES) plus custom ones made in the template builder (state.templates). */
  const userTpl = (id) => (state.templates || []).find((t) => t.id === id) || null;                       // yours: editable
  const customTpl = (id) => (LT.isCustomTpl(id) && (userTpl(id) || LT.PREBUILT_TEMPLATES.find((t) => t.id === id))) || null;   // yours or ready-made
  const tplName = (id) => (customTpl(id) ? customTpl(id).name : LT.template(id).name);
  const tplColors = (id) => (customTpl(id) ? LT.clone(LT.normalizeTplDef(customTpl(id).def).colors) : LT.template(id).colors);
  const tplSizes = (id) => (customTpl(id) ? [customTpl(id).def.nameSize, customTpl(id).def.titleSize] : LT.textSizes(id));
  const newSlotStyle = (g, from) => LT.clone((from && from.style) || LT.defaultStyle('clean'));
  const sel = () => { const g = grp(); return g.slots.find((s) => s.id === state.selId) || g.slots[0] || null; };
  /* Combine 2 names, per slot. A slot shows together with its chosen partner from the same group. */
  const comb = (slot) => (slot && slot.combine) || { on: false, partnerId: null, layout: 'side' };
  function partnerOf(slot) {
    if (!slot || !comb(slot).on) return null;
    const f = findSlot(slot.id); if (!f) return null;
    return f.g.slots.find((x) => x.id === comb(slot).partnerId && x.id !== slot.id) || null;
  }
  /* Slot ids change when slots are copied (group duplicate, import): point partners at the new copies. */
  function remapPartners(slots, idMap) {
    slots.forEach((x) => { if (x.combine && x.combine.partnerId) x.combine.partnerId = idMap[x.combine.partnerId] || null; });
  }
  function findSlot(id) {
    for (const g of state.groups) { const s = g.slots.find((x) => x.id === id); if (s) return { g, s }; }
    return null;
  }

  /* ================= Toast + undo ================= */
  let toastTimer = null;
  function toast(msg, canUndo, isErr) {
    ui.toast = { msg, undo: !!canUndo, err: !!isErr, doc: actDoc };   // shown only where the action happened
    if (!canUndo) ui.undo = null;
    renderToast();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { ui.toast = null; ui.undo = null; renderToast(); }, canUndo || isErr ? 10000 : 5000);
  }
  function snapshot() { ui.undo = JSON.stringify(state); }
  function withUndo(msg, fn) { snapshot(); fn(); save(); render(); toast(msg, true); }
  function undo() {
    if (!ui.undo) return;
    state = JSON.parse(ui.undo); ui.undo = null; ui.toast = null;
    save(); render(); changed(); toast('Undone');
  }
  function renderToast() {
    const t = ui.toast;
    const h = t ? '<div class="toast' + (t.err ? ' err' : '') + '" role="status"><span>' + esc(t.msg) + '</span>' +
      (t.undo && ui.undo ? '<button data-act="undo">Undo</button>' : '') +
      '<button class="x" data-act="close-toast" aria-label="Dismiss">×</button></div>' : '';
    // Messages show only in the settings window where the action happened — never in the dock (owner, 2026-11-28).
    // Exception: an error whose window is gone (or that came from the dock) still shows in the dock.
    const where = !t ? null : t.doc !== document && docs().includes(t.doc) ? t.doc : t.err ? document : null;
    $all('#toast').forEach((el) => { el.innerHTML = el.ownerDocument === where ? h : ''; });
  }

  /* ================= Bus / program ================= */
  const bus = LT.createBus((m) => {
    if (m.type !== 'hello') return;
    if (program.visible) sendProgram();
  });
  bus.onObsEvent((type, data) => {
    if (type === 'CurrentProgramSceneChanged') runTriggers(data.sceneName);
    if (type === 'SceneCreated' || type === 'SceneRemoved' || type === 'SceneNameChanged') loadScenes();
  });
  function usedFonts(style) {
    return state.fonts.filter((f) => f.family === style.nameFont || f.family === style.titleFont);
  }
  function sendProgram() {
    bus.send('program', program);
    try { localStorage.setItem(LT.PROGRAM_KEY, JSON.stringify(program)); } catch (e) { /* quota */ }
  }
  function payloadFor(slots, layout) {
    let style = slots[0].style;
    const ctpl = slots.length > 1 && comb(slots[0]).template;     // "Combined template" of the first slot
    if (ctpl) style = Object.assign(LT.clone(style), { template: ctpl }, tplColors(ctpl));
    // Each name carries its own slot's logo (Combine 2 names: the 2nd name shows the 2nd slot's logo).
    const items = slots.map((s) => ({ name: s.name, title: s.title, logo: s.style.logo || null }));
    const ct = customTpl(style.template);
    const cb = comb(slots[0]);
    return { items, layout, style, fonts: usedFonts(style), tplDef: ct ? LT.normalizeTplDef(ct.def) : undefined,
      sep: cb.sep || '&', titleSep: cb.titleSep || '|' };
  }
  function showSlot(slot, opts) {
    if (!slot) return;
    opts = opts || {};
    const g = findSlot(slot.id).g;
    let slots = [slot];
    if (!opts.single) { const p = partnerOf(slot); if (p) slots.push(p); }
    live = { visible: true, nonce: LT.uid(), groupId: g.id, slotIds: slots.map((s) => s.id) };
    program = Object.assign({ visible: true, nonce: live.nonce, groupId: g.id, slotIds: live.slotIds }, payloadFor(slots, comb(slot).layout));
    ui.pendingLive = false;
    sendProgram();
    clearTimeout(hideTimer);
    if (slot.hide > 0 && !ui.queueTimer) hideTimer = setTimeout(hideAll, slot.hide * 1000);
    render();
  }
  function hideAll() {
    clearTimeout(hideTimer);
    live = { visible: false, nonce: null, groupId: null, slotIds: [] };
    program = { visible: false, nonce: null };
    ui.pendingLive = false;
    sendProgram(); render();
  }
  /* Push edits to what is on air without replaying the animation. */
  function pushLive() {
    if (!live.visible) return;
    const slots = live.slotIds.map((id) => { const f = findSlot(id); return f && f.s; }).filter(Boolean);
    if (!slots.length) { hideAll(); return; }
    program = Object.assign({ visible: true, nonce: live.nonce, groupId: live.groupId, slotIds: live.slotIds }, payloadFor(slots, comb(slots[0]).layout));
    ui.pendingLive = false;
    sendProgram();
  }
  const isLive = (id) => live.visible && live.slotIds.includes(id);


  /* Called after every edit. By default Program updates right away; with "hold edits" on, it waits for "Update on air". */
  /* While a slot's settings are open, edits stay in the preview; Program gets them on Done (owner). */
  const slotSettingsOpen = () => !!winDoc('slot') || !!winDoc('tpl') || !!(ui.modal && (ui.modal.type === 'slot' || ui.modal.type === 'tpl'));
  function changed() {
    if (!live.visible) return;
    if (!state.settings.holdEdits && !slotSettingsOpen()) { pushLive(); return; }
    if (!ui.pendingLive) { ui.pendingLive = true; const f = $('#foot'); if (f) f.innerHTML = viewFooter(); }
  }

  /* ================= Preview iframe ================= */
  function updatePreview(play) {
    const s = sel();
    let payload = { items: [], play: false };
    if (s) {
      const slots = [s];
      const p = partnerOf(s); if (p) slots.push(p);
      payload = Object.assign(payloadFor(slots, comb(s).layout), { play: play === 'in' || play === 'out' ? play : !!play });
    }
    const msg = { __lt: { id: LT.uid(), from: 'dock', type: 'preview', payload } };
    const th = themeById(ui.themeId), td = winDoc('theme');
    // Theme preview (preview only, never Program): the selected slot's text in the theme's style.
    const tmsg = th && td ? { __lt: { id: LT.uid(), from: 'dock', type: 'preview', payload: { items: [{ name: (s && s.name) || 'Name', title: (s && s.title) || 'Title' }],
      layout: 'side', style: th.style, fonts: usedFonts(th.style), tplDef: customTpl(th.style.template) ? LT.normalizeTplDef(customTpl(th.style.template).def) : undefined, play: play === 'in' || play === 'out' ? play : !!play } } } : null;
    const ct = userTpl(ui.tplId), cd = winDoc('tpl');
    const cmsg = ct && cd ? { __lt: { id: LT.uid(), from: 'dock', type: 'preview', payload: {
      items: [{ name: (s && s.name) || 'Name', title: (s && s.title) || 'Title' }], layout: 'side',
      style: Object.assign(LT.clone(s ? s.style : LT.defaultStyle('clean')), { template: ct.id, nameSize: null, titleSize: null }, LT.normalizeTplDef(ct.def).colors),
      fonts: s ? usedFonts(s.style) : [], tplDef: LT.normalizeTplDef(ct.def), play: play === 'in' || play === 'out' ? play : !!play } } } : null;
    previewFrames().forEach((f) => {
      const m = cmsg && f.ownerDocument === cd ? cmsg : tmsg && f.ownerDocument === td ? tmsg : msg;
      try { f.contentWindow.postMessage(m, '*'); } catch (e) { /* not loaded */ }
    });
    const label = s ? s.name + (partnerOf(s) ? ' + ' + partnerOf(s).name : '') : '';
    $all('#pv-name').forEach((el) => { el.textContent = el.ownerDocument === winDoc('theme') && th ? th.name : el.ownerDocument === winDoc('tpl') && ct ? ct.name : label; });
  }
  /* The preview at the top of the settings window (when it is open). */
  function previewFrames() { return $all('#pv').filter((f) => f.contentWindow); }
  function onPreviewMessage(e) {
    if (!e.data || !previewFrames().some((f) => f.contentWindow === e.source)) return;
    if (e.data.__ltPreviewReady) updatePreview(false);
    if (e.data.__ltDrag) {
      const f = previewFrames().find((x) => x.contentWindow === e.source);
      actDoc = f ? f.ownerDocument : document;    // slot window → slot, theme editor → theme
      onPreviewDrag(e.data.__ltDrag);
    }
  }
  window.addEventListener('message', onPreviewMessage);
  /* Drag-to-position in the settings-window preview (Custom mode). The renderer already clamped to canvas + safe area. */
  function onPreviewDrag(d) {
    const s = styleOwner(); if (!s || s.style.posMode !== 'custom') return;
    const x = Math.max(0, Math.min(1920, Math.round(+d.x || 0))), y = Math.max(0, Math.min(1080, Math.round(+d.y || 0)));
    if (d.done) {
      setStyle({ x, y }, true, s);
    } else {
      Object.assign(s.style, { x, y }); save(); if (s !== editingTheme()) changed();
      ['x', 'y'].forEach((a) => { actDoc.querySelectorAll('[data-style="' + a + '"]').forEach((inp) => { if (actDoc.activeElement !== inp) inp.value = s.style[a]; }); });
    }
  }

  /* ================= OBS WebSocket ================= */
  const STATUS_TEXT = {
    off: 'Local mode', connecting: 'Connecting to OBS…', connected: 'OBS WebSocket connected', disconnected: 'OBS WebSocket offline — retrying',
    'auth-failed': 'WebSocket password is wrong', 'needs-password': 'WebSocket needs a password', error: 'WebSocket error'
  };
  function setStatus(s) {
    ui.wsStatus = s;
    const el = $('#status');
    el.textContent = STATUS_TEXT[s] || s;
    el.style.setProperty('--dot', s === 'connected' ? '#2BC48A' : s === 'off' ? '#8AB4FF' : s === 'connecting' || s === 'disconnected' ? '#E0B341' : '#C44B4B');
    if (s === 'connected') loadScenes();
    refreshSettings();
  }
  function connectWs() {
    const st = state.settings;
    if (!st.wsEnabled) { bus.disconnect(); setStatus('off'); return; }
    bus.connect(st.wsUrl, st.wsPassword, setStatus);
  }
  function loadScenes() {
    if (!bus.ws || !bus.ws.ready) return;
    bus.ws.request('GetSceneList').then((d) => {
      ui.scenes = (d.scenes || []).map((s) => s.sceneName).reverse();
      refreshSettings();
    }).catch(() => {});
  }
  function runTriggers(sceneName) {
    state.triggers.filter((t) => t.enabled && t.scene === sceneName).forEach((t) => {
      if (t.action === 'hide') hideAll();
      else { const f = findSlot(t.slotId); if (f) showSlot(f.s); }   // with its Combine partner, if any
    });
  }

  /* ================= Queue ================= */
  function queueSlots() { return grp().slots.filter((s) => s.inQueue); }
  function startQueue() {
    const list = queueSlots();
    if (!list.length) { toast('No slots are ticked for the queue.', false, true); return; }
    stopQueue(true); ui.queueIndex = 0;
    const step = () => {
      const l = queueSlots();
      if (!l.length) { stopQueue(); return; }
      if (ui.queueIndex >= l.length) {
        if (!state.queue.loop) { stopQueue(); hideAll(); return; }
        ui.queueIndex = 0;
      }
      const s = l[ui.queueIndex++];
      showSlot(s);   // with its Combine partner, if any
      clearTimeout(hideTimer);
      if (s.hide > 0 && s.hide < state.queue.interval) hideTimer = setTimeout(() => { if (ui.queueTimer) hideAll(); }, s.hide * 1000);
    };
    ui.queueTimer = setInterval(step, Math.max(3, state.queue.interval) * 1000);
    step(); render();
  }
  function stopQueue(silent) {
    clearInterval(ui.queueTimer); ui.queueTimer = null;
    if (!silent) render();
  }

  /* ================= Rendering ================= */
  /* Tabs of the General Settings window. The dock itself only shows the slots. */
  const GTABS = [['general', 'General'], ['themes', 'Themes'], ['templates', 'Templates'], ['transfer', 'Import / Export'], ['guests', 'Guests'], ['queue', 'Queue'], ['triggers', 'Triggers']];
  function resetBtn(act, label) {
    return '<button class="btn sm" data-act="' + act + '" aria-label="' + esc(label) + '">' + ICON_RESET + 'Reset</button>';
  }
  function secHead(title, act) {
    return '<div class="row between"><span class="label">' + title + '</span>' + (act ? resetBtn(act, 'Reset ' + title.toLowerCase()) : '') + '</div>';
  }
  /* Animation choices grouped (Move / Wipe / Effect / Cut), named for entering (In) or leaving (Out). */
  function animOptions(dir, value, inId) {
    const groups = [];
    // "Opposite of …" plays the other side backwards; inId is the other side's resolved animation
    const auto = '<option value="auto"' + (value === 'auto' || (dir === 'out' && !value) ? ' selected' : '') + '>' +
      (dir === 'out' ? 'Opposite of In — ' + esc(LT.anim(inId).out) : 'Opposite of Out — ' + esc(LT.anim(inId).in)) + '</option>';
    LT.ANIMS.forEach((a) => { let g = groups.find((x) => x.name === a.group); if (!g) groups.push(g = { name: a.group, list: [] }); g.list.push(a); });
    return auto + groups.map((g) => '<optgroup label="' + esc(g.name) + '">' + g.list.map((a) =>
      '<option value="' + a.id + '"' + (a.id === value ? ' selected' : '') + '>' + esc(a[dir]) + '</option>').join('') + '</optgroup>').join('');
  }
  function options(list, value) {
    return list.map((o) => {
      const v = typeof o === 'string' ? o : o.id, n = typeof o === 'string' ? (o || 'None') : o.name;
      return '<option value="' + esc(v) + '"' + (v === value ? ' selected' : '') + '>' + esc(n) + '</option>';
    }).join('');
  }

  function render() {
    const body = $('#body');
    const keepScroll = body.scrollTop;
    body.innerHTML = viewSlots();
    body.scrollTop = keepScroll;
    $('#foot').innerHTML = viewFooter();
    renderToast();
    updatePreview(false);
    refreshSettings();
  }

  /* ---------- Slots tab ---------- */
  function slotRow(s, i) {
    const g = grp();
    const picked = ui.picked.includes(s.id);
    const selCls = ui.picking ? (picked ? ' picked' : '') : (s.id === (sel() && sel().id) ? ' sel' : '');
    const p = partnerOf(s);
    const tpl = tplName(s.style.template);
    return '<div class="slot' + selCls + '" draggable="true" data-id="' + s.id + '" data-i="' + i + '">' +
      '<button class="slot-main" data-act="slot" data-id="' + s.id + '" aria-pressed="' + picked + '">' +
      (ui.picking ? '<span class="box" aria-hidden="true">✓</span>' : '') + GRIP +
      '<span class="num">' + (i + 1) + '</span>' +
      '<span class="meta"><span class="nm">' + esc(s.name) + '</span>' + (s.title ? '<span class="sub">' + esc(s.title) + ' · ' + esc(tpl) + '</span>' : '') + '</span>' +
      (isLive(s.id) ? '<span class="tag air">ON AIR</span>' : '') +
      (!ui.picking && p ? '<span class="tag pair" title="Shows together with ' + esc(p.name) + '">+ ' + esc((p.name || 'slot ' + (g.slots.indexOf(p) + 1)).split(' ')[0]) + '</span>' : '') +
      (s.key ? '<span class="key">' + esc(s.key) + '</span>' : '') + '</button>' +
      (ui.picking ? '' : '<button class="gear" data-act="slot-gear" data-id="' + s.id + '" title="Slot settings" aria-label="Settings for ' + esc(s.name || 'slot ' + (i + 1)) + '">' + ICON_GEAR + '</button>') +
      '</div>';
  }
  function viewSlots() {
    const g = grp();
    const groups = visibleGroups().map((x) =>
      '<option value="' + x.id + '"' + (x.id === g.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + nSlots(x) + ')</option>').join('');
    const archived = state.groups.length - visibleGroups().length;
    return '<div class="col gap8">' +
      '<div class="row between"><span class="label">EVENT GROUP</span>' +
      '<button class="icon" data-act="open-groups" aria-label="Event group settings" title="Event groups: add, rename, remove, default style, copy slots, export">' + ICON_GEAR + '</button></div>' +
      '<div class="row gap8"><select class="inp grow" data-group-sel aria-label="Event group">' + groups +
      (archived ? '<option value="__archived">Archived groups (' + archived + ')…</option>' : '') + '</select>' +
      '</div>' +
'</div>' +
      '<div class="col gap6"><div class="row between"><span class="label slots-label">SLOTS · ' + esc(g.name.toUpperCase()) + '</span><div class="row gap6">' +
      (ui.picking ? '<button class="btn sm" data-act="pick-all">' + (ui.picked.length === g.slots.length ? 'Clear' : 'Select all') + '</button>' : '') +
      '<button class="btn sm" data-act="pick-toggle">' + (ui.picking ? 'Done' : 'Select') + '</button>' +
      (ui.picking ? '' : '<button class="icon sm-icon" data-act="slot-add" aria-label="Add slot" title="Add slot">' + ICON_PLUS + '</button>') + '</div></div>' +
      (g.slots.length >= SEARCH_MIN ? '<input class="inp" type="search" data-search placeholder="Search slots by name or title" aria-label="Search slots" value="' + esc(ui.search) + '">' : '') +
      '<div class="slots" id="slotlist">' + slotListHtml() + '</div>' +
      '<button class="btn ghost" data-act="slot-add">+ Add slot</button></div>';
  }
  const SEARCH_MIN = 8;
  function slotListHtml() {
    const g = grp();
    if (!g.slots.length) return '<p class="note">This group has no slots yet.</p>';
    const q = g.slots.length >= SEARCH_MIN ? ui.search.trim().toLowerCase() : '';
    const rows = g.slots.map((s, i) => (!q || (s.name + ' ' + s.title).toLowerCase().includes(q) ? slotRow(s, i) : '')).join('');
    return rows || '<p class="note">No slots match “' + esc(ui.search) + '”.</p>';
  }
  function renderSlotList() { const el = $('#slotlist'); if (el) el.innerHTML = slotListHtml(); }

  function viewFooter() {
    const s = sel();
    const pending = ui.pendingLive && live.visible
      ? '<div class="warn" style="align-items:center"><span class="grow">Your edits are in the preview only. Program still shows the old version.</span>' +
        '<button class="btn sm primary" data-act="push-live">Update on air</button></div>' : '';
    const onAir = pending + '<div class="row gap8">' +
      (live.visible && s && isLive(s.id) ? '<button class="btn live big grow" data-act="hide">Hide (Ctrl+H)</button>'
        : '<button class="btn primary big grow" data-act="show"' + (s && (s.name || s.title) ? (live.visible ? ' title="Replaces what is on air"' : '')
            : ' disabled title="' + (s ? 'Add a name or title first (gear ⚙)' : 'Add a slot first') + '"') + '>Show to Program</button>') +
      '<button class="btn big" data-act="hide-all" style="width:100px">Hide all</button></div>';
    if (ui.picking) {
      const g = grp();
      const targets = visibleGroups().filter((x) => x.id !== g.id);
      const none = !ui.picked.length ? ' disabled' : '';
      return '<div class="row between"><b>' + ui.picked.length + ' of ' + g.slots.length + ' selected</b><span class="muted tiny">Copies keep name, title, style and timer</span></div>' +
        (targets.length ? (() => {
          const t = targets.find((x) => x.id === ui.pickTarget) || targets[0];
          return '<div class="row gap8"><select class="inp grow" data-pick-target aria-label="Copy or move to group">' +
            targets.map((x) => '<option value="' + x.id + '"' + (x.id === t.id ? ' selected' : '') + '>' + esc(x.name) + ' (' + nSlots(x) + ')</option>').join('') + '</select>' +
            '<button class="btn primary" data-act="copy-to" data-id="' + t.id + '"' + none + '>Copy here</button>' +
            '<button class="btn" data-act="move-to" data-id="' + t.id + '"' + none + '>Move</button></div>';
        })() : '<p class="note">To copy into another group, add one first (gear ⚙ of Event group → + Add group).</p>') +
        '<div class="row gap8"><span class="grow">' + esc(g.name) + ' <span class="muted tiny">(this group)</span></span>' +
        '<button class="btn" data-act="dup-here"' + none + '>Duplicate here</button></div>' +
        '<button class="btn" data-act="pick-toggle">Cancel</button>';
    }
    if (!s) return onAir;
    const idx = grp().slots.indexOf(s) + 1;
    return '<div class="row between"><span class="label ell">SLOT ' + idx + (s.name ? ' · ' + esc(s.name.toUpperCase()) : '') + '</span>' +
      '<button class="icon sm-icon" data-act="slot-gear" data-id="' + s.id + '" title="Slot settings" aria-label="Settings for ' + esc(s.name || 'slot ' + idx) + '">' + ICON_GEAR + '</button></div>' + onAir;
  }

  /* ---------- Slot settings (window or dialog): Slot, Combine, Style ---------- */
  function viewSlotSettings() {
    const s = sel(); if (!s) return '<p class="note">No slot selected.</p>';
    const g = grp(), idx = g.slots.indexOf(s) + 1, c = comb(s);
    const partners = g.slots.filter((x) => x.id !== s.id), p = partnerOf(s);
    return '<div class="set-head"><h2>Slot ' + idx + (s.name ? ' · ' + esc(s.name) : '') + (isLive(s.id) ? ' <span class="tag air">ON AIR</span>' : '') + '</h2>' +
      '<div class="row gap6">' + resetBtn('reset-slot', 'Reset slot settings') + '<button class="btn sm" data-act="slot-dup">Duplicate</button>' +
      '<button class="btn sm danger" data-act="slot-delete">Delete</button>' +
      '<button class="btn primary" data-act="settings-close">Done</button></div></div>' +
      '<p class="note tiny">Changes show in the preview right away. ' + (state.settings.holdEdits ? 'Program waits for “Update on air” (Hold my edits is on).' : 'If this slot is on air, Program updates when you click <b>Done</b>.') + '</p>' +
      '<div class="settings">' +
      '<div class="sec">' + secHead('SLOT', '') +
      '<div class="grid2"><label class="field">Name<input data-slot="name" value="' + esc(s.name) + '"></label>' +
      '<label class="field">Title<input data-slot="title" value="' + esc(s.title) + '"></label>' +
      '<label class="field">Auto-hide (s, 0 = stay)<input type="number" min="0" max="600" data-slot="hide" value="' + s.hide + '"></label>' +
      '<label class="field">Hotkey<select data-slot-sel="key">' + options(HOTKEYS, s.key) + '</select></label></div></div>' +
      '<div class="sec"><div class="row between"><div class="row gap8"><span class="label">COMBINE 2 NAMES</span>' + resetBtn('reset-combine', 'Reset combine settings') + '</div>' +
      '<button class="switch" role="switch" aria-checked="' + c.on + '" aria-label="Combine 2 names" data-act="combine"><span></span></button></div>' +
      (c.on ? (partners.length
        ? (p ? '' : '<div class="warn">The slot this one was combined with is gone. Choose another, or this slot shows alone.</div>') +
          '<label class="field">With (a slot from this group)<select data-combine-partner>' + (p ? '' : '<option value="" selected disabled>Choose a slot…</option>') + partners.map((x) =>
            '<option value="' + x.id + '"' + (p && p.id === x.id ? ' selected' : '') + '>' + (g.slots.indexOf(x) + 1) + ' · ' + esc(x.name || '(no name)') + (x.title ? ' — ' + esc(x.title) : '') + '</option>').join('') + '</select></label>'
        : '<p class="note tiny">Add another slot to this group first.</p>') +
        '<label class="field">Combined template<select data-combine-tpl><option value="">Same as this slot</option>' +
          '<optgroup label="Built-in">' + LT.TEMPLATES.map((t) => '<option value="' + t.id + '"' + (c.template === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</optgroup>' +
          '<optgroup label="Ready-made">' + LT.PREBUILT_TEMPLATES.map((t) => '<option value="' + t.id + '"' + (c.template === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</optgroup>' +
          ((state.templates || []).length ? '<optgroup label="Your templates">' + state.templates.map((t) => '<option value="' + t.id + '"' + (c.template === t.id ? ' selected' : '') + '>' + esc(t.name) + '</option>').join('') + '</optgroup>' : '') +
        '</select></label>' +
        '<div class="grid3">' + [['side', 'Side by side'], ['stack', 'Stacked'], ['one', 'One line']].map(([v, n]) =>
          '<button class="btn sm' + (c.layout === v ? ' on' : '') + '" data-act="layout" data-v="' + v + '">' + n + '</button>').join('') + '</div>' +
        (c.layout === 'one' ? '<div class="grid2"><label class="field">Between names<select data-combine-sep="sep">' +
            LT.NAME_SEPS.map((x) => '<option value="' + esc(x) + '"' + ((c.sep || '&') === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label>' +
          '<label class="field">Between titles<select data-combine-sep="titleSep">' +
            LT.TITLE_SEPS.map((x) => '<option value="' + esc(x) + '"' + ((c.titleSep || '|') === x ? ' selected' : '') + '>' + esc(x) + '</option>').join('') + '</select></label></div>' +
          '<p class="note tiny">Example: ' + esc((s.name || 'Name') + LT.joinSep(c.sep || '&') + ((p && p.name) || 'Name')) + '</p>' : '') : '<p class="note tiny">Turn on to show this slot together with another slot from the same group.</p>') +
      '</div>' + viewStyle() + '</div>';
  }
  /* ---------- General Settings (gear next to the name): General, Import / Export, Guests, Queue, Triggers ---------- */
  function viewGeneral() {
    const t = ui.gtab || 'general';
    return '<nav class="tabs gtabs" role="tablist">' + GTABS.map(([id, n]) =>
      '<button role="tab" aria-selected="' + (t === id) + '" data-act="gtab" data-v="' + id + '">' + n + '</button>').join('') + '</nav>' +
      '<div class="gbody">' + ({ general: viewGeneralMain, themes: viewThemes, templates: viewTemplates, transfer: viewTransfer, guests: viewGuests, queue: viewQueue, triggers: viewTriggers })[t]() + '</div>' +
      '<div class="set-head"><h2>Settings</h2><div class="row gap6"><button class="btn primary" data-act="general-close">Done</button></div></div>';
  }
  function viewGeneralMain() {
    const st = state.settings, urls = rendererUrls();
    return '<div class="sec"><span class="label">BROWSER SOURCES</span>' +
      '<p class="note">Add a Browser Source, leave <b>Local file</b> unticked, and paste the URL. Size 1920×1080.</p>' +
      '<p class="small"><b>Program (on air):</b></p><code>' + esc(urls.program) + '</code>' +
      '<p class="note tiny">If they don’t respond, turn on the WebSocket below and use: <code>' + esc(urls.ws) + '</code></p></div>' +
      '<div class="sec"><span class="label">EDITING WHILE ON AIR</span>' +
      '<label class="check"><input type="checkbox" id="s-hold"' + (st.holdEdits ? ' checked' : '') + '>Hold my edits until I press “Update on air”</label>' +
      '<p class="note tiny">Off (default): edits to the on-air slot show on Program right away. The preview in a slot’s settings window never touches Program.</p></div>' +
      '<div class="sec"><span class="label">OBS WEBSOCKET (OPTIONAL)</span>' +
      '<p class="note">Needed for scene triggers, and as a backup link to the renderer. In OBS: Tools → WebSocket Server Settings → Enable.</p>' +
      '<label class="check"><input type="checkbox" id="s-ws" data-keep' + (st.wsEnabled ? ' checked' : '') + '>Use OBS WebSocket</label>' +
      '<label class="field">Server URL<input id="s-url" data-keep value="' + esc(st.wsUrl) + '"></label>' +
      '<label class="field">Password<input id="s-pw" data-keep type="password" value="' + esc(st.wsPassword) + '"></label>' +
      '<p class="small">Status: <b>' + esc(STATUS_TEXT[ui.wsStatus] || ui.wsStatus) + '</b></p>' +
      '<button class="btn primary" data-act="s-save">Save &amp; connect</button></div>' +
      '<div class="sec"><span class="label">ABOUT</span><p class="note">Nameplate - Lower Thirds for OBS v' + LT.VERSION + ' · free and open source (GPL-2.0). ' + (window.nameplateHost && window.nameplateHost.native ? 'Plugin ' + esc(window.nameplateHost.version || '') + ' is active: set global hotkeys in OBS → Settings → Hotkeys (Nameplate).' : 'Hotkeys work while the dock has focus; global OBS hotkeys come with the native plugin.') + '</p>' +
      (LT.DONATE_URL ? '<p class="note">Nameplate is free. If it helps your streams, you can support it: <a href="' + esc(LT.DONATE_URL) + '" target="_blank" rel="noopener" data-act="donate">Support Nameplate ❤ (Ko-fi)</a></p>' : '') +
      '<button class="btn danger" data-act="reset-everything">Reset everything to defaults</button></div>';
  }
  /* Themes: saved looks (Nameplate style settings only) that can be applied to slots. */
  function viewThemes() {
    const s = sel(), idx = s ? grp().slots.indexOf(s) + 1 : 0;
    return '<div class="sec"><div class="row between wrap gap6"><span class="label">THEMES</span><div class="row gap6 wrap">' +
      (s ? '<button class="btn sm" data-act="theme-from-slot">+ From slot ' + idx + (s.name ? ' · ' + esc(s.name) : '') + '</button>' : '') +
      '<button class="btn sm primary" data-act="theme-new">+ New theme</button></div></div>' +
      '<span class="label">READY-MADE</span>' + LT.PREBUILT_THEMES.map((t) => '<div class="grp-row"><span class="theme-sw" aria-hidden="true">' +
          '<i style="background:' + esc(t.style.accent) + '"></i><i style="background:' + esc(t.style.nameBg) + '"></i><i style="background:' + esc(t.style.titleBg) + '"></i></span>' +
          '<span class="grow">' + esc(t.name) + ' <span class="muted tiny">· ' + esc(tplName(t.style.template)) + ' · ' + esc(t.style.nameFont) + '</span></span>' +
          (s ? '<button class="btn sm" data-act="theme-apply" data-id="' + t.id + '">Apply to slot ' + idx + '</button>' : '') +
          '<button class="btn sm" data-act="theme-dup" data-id="' + t.id + '">Copy to mine</button></div>').join('') +
      '<span class="label">YOURS</span>' +
      '<p class="note tiny">A theme holds Nameplate’s style settings: template, colors, fonts and sizes, scale, position, animation and sound, logo. Apply it to a slot from the theme editor or from the slot’s settings.</p>' +
      (state.themes.length ? state.themes.map((t) => '<div class="grp-row"><span class="theme-sw" aria-hidden="true">' +
          '<i style="background:' + esc(t.style.accent) + '"></i><i style="background:' + esc(t.style.nameBg) + '"></i><i style="background:' + esc(t.style.titleBg) + '"></i></span>' +
          '<span class="grow">' + esc(t.name) + ' <span class="muted tiny">· ' + esc(tplName(t.style.template)) + '</span></span>' +
          '<span class="row gap4">' + iconBtn('theme-edit', t.id, ICON_GEAR, 'Edit ' + t.name) + iconBtn('theme-dup', t.id, ICON_DUP, 'Duplicate ' + t.name) +
          iconBtn('theme-del', t.id, ICON_TRASH, 'Delete ' + t.name, { cls: ' danger' }) + '</span></div>').join('')
        : '<p class="note">No themes yet. Click <b>+ New theme</b>, or save a slot’s look with <b>+ From slot</b>.</p>') + '</div>';
  }
  /* Custom templates (template builder): list here, edit in the template editor window. */
  const TPL_LAYOUTS = [{ id: 'stack', name: 'Title under the name' }, { id: 'inline', name: 'Name and title in one row' }];
  const TPL_BOXES = [{ id: 'separate', name: 'Separate name and title boxes' }, { id: 'single', name: 'One box for both' }];
  const TPL_ACCENTS = [{ id: 'left', name: 'Bar on the left' }, { id: 'top', name: 'Line on top' }, { id: 'bottom', name: 'Line at the bottom' }, { id: 'dot', name: 'Round dot' }, { id: 'none', name: 'None' }];
  const TPL_ALIGNS = [{ id: 'left', name: 'Left' }, { id: 'center', name: 'Center' }, { id: 'right', name: 'Right' }];
  const TPL_LOGOS = [{ id: 'left', name: 'Left of the text' }, { id: 'right', name: 'Right of the text' }];
  const TPL_CLOGOS = [{ id: 'each', name: 'On each name' }, { id: 'first', name: 'Once, on the first name' }, { id: 'last', name: 'Once, on the last name' }, { id: 'none', name: 'Hidden' }];
  const TPL_SHADOWS = [{ id: 'none', name: 'None' }, { id: 'soft', name: 'Soft' }, { id: 'strong', name: 'Strong' }];
  const TPL_WEIGHTS = [{ id: '400', name: 'Regular' }, { id: '500', name: 'Medium' }, { id: '600', name: 'Semibold' }, { id: '700', name: 'Bold' }, { id: '800', name: 'Extra bold' }];
  function viewTemplates() {
    const list = state.templates || [];
    const used = (id) => state.groups.reduce((n, g) => n + g.slots.filter((x) => x.style.template === id).length, 0);
    return '<div class="sec"><div class="row between"><span class="label">TEMPLATES</span>' +
      '<button class="btn sm primary" data-act="tpl-new">+ New template</button></div>' +
      '<span class="label">READY-MADE</span>' + LT.PREBUILT_TEMPLATES.map((c) => '<div class="grp-row"><span class="grow">' + esc(c.name) + ' <span class="muted tiny">· ' +
          esc((TPL_LAYOUTS.find((x) => x.id === c.def.layout) || TPL_LAYOUTS[0]).name) + ' · used by ' + used(c.id) + (used(c.id) === 1 ? ' slot' : ' slots') + '</span></span>' +
          '<button class="btn sm" data-act="tpl-dup" data-id="' + c.id + '">Copy to mine</button></div>').join('') +
      '<span class="label">YOURS</span>' +
      '<p class="note tiny">A template is the layout of the lower third: how the name, title and accent are arranged and shaped. The 6 built-in templates are always there; your own appear next to them in every slot’s Templates list.</p>' +
      (list.length ? list.map((c) => '<div class="grp-row"><span class="grow">' + esc(c.name) + ' <span class="muted tiny">· ' +
          esc((TPL_LAYOUTS.find((x) => x.id === c.def.layout) || TPL_LAYOUTS[0]).name) + ' · used by ' + used(c.id) + (used(c.id) === 1 ? ' slot' : ' slots') + '</span></span>' +
          '<span class="row gap4">' + iconBtn('tpl-edit', c.id, ICON_GEAR, 'Edit ' + c.name) + iconBtn('tpl-dup', c.id, ICON_DUP, 'Duplicate ' + c.name) +
          iconBtn('tpl-del', c.id, ICON_TRASH, 'Delete ' + c.name, { cls: ' danger' }) + '</span></div>').join('')
        : '<p class="note">No custom templates yet. Click <b>+ New template</b>.</p>') + '</div>';
  }
  /* Template editor (window): only options the renderer supports. Numbers update on typing; lists and boxes on change. */
  function viewTplEditor() {
    const c = userTpl(ui.tplId), s = sel(), g = grp();
    if (!c) return '<p class="note">This template was deleted.</p><div class="set-head"><h2>Template</h2><div class="row gap6"><button class="btn primary" data-act="tpl-close">Done</button></div></div>';
    const d = LT.normalizeTplDef(c.def);
    const sel_ = (k, list) => '<select data-tdef="' + k + '">' + list.map((o) => '<option value="' + o.id + '"' + (String(d[k]) === o.id ? ' selected' : '') + '>' + esc(o.name) + '</option>').join('') + '</select>';
    const num = (k, label, min, max, step) => '<label class="field">' + label + '<input type="number" data-tdef="' + k + '" min="' + min + '" max="' + max + '" step="' + (step || 1) + '" value="' + d[k] + '"></label>';
    const chk = (k, label) => '<label class="check"><input type="checkbox" data-tdef="' + k + '"' + (d[k] ? ' checked' : '') + '>' + label + '</label>';
    const col = (k, label) => '<label class="swatch"><input type="color" data-tdef="colors.' + k + '" value="' + esc(d.colors[k]) + '">' + label + '</label>';
    return '<p class="note tiny">Changes show in the preview right away. Slots on air that use this template update when you click <b>Done</b>.</p>' +
      '<div class="settings">' +
      '<div class="sec">' + secHead('TEMPLATE', '') + '<label class="field">Template name<input data-tplname="' + c.id + '" value="' + esc(c.name) + '"></label></div>' +
      '<div class="sec">' + secHead('LAYOUT', 'tdef-reset-layout') + '<label class="field">Arrangement' + sel_('layout', TPL_LAYOUTS) + '</label>' +
        '<label class="field">Boxes' + sel_('boxes', TPL_BOXES) + '</label>' +
        '<div class="grid2"><label class="field">Text alignment' + sel_('textAlign', TPL_ALIGNS) + '</label>' +
        '<label class="field">Logo position' + sel_('logoPos', TPL_LOGOS) + '</label></div>' +
        '<label class="field">Logo when 2 names are combined' + sel_('combinedLogo', TPL_CLOGOS) + '</label>' +
        '<p class="note tiny">The logo shows when the slot has one (Style → Logo). “Combined” = Combine 2 names, side by side or stacked; one line always shows it once.</p></div>' +
      '<div class="sec">' + secHead('ACCENT', 'tdef-reset-accent') + '<div class="grid2"><label class="field">Style' + sel_('accent', TPL_ACCENTS) + '</label>' +
        num('accentSize', 'Size (px)', 0, 60) + '</div></div>' +
      '<div class="sec">' + secHead('SHAPE', 'tdef-reset-shape') + '<div class="grid2">' + num('radius', 'Corner roundness (px)', 0, 200) + num('spacing', 'Spacing (%)', 40, 250, 5) +
        '<label class="field">Shadow' + sel_('shadow', TPL_SHADOWS) + '</label></div>' + chk('glass', 'Blur the video behind (glass) — use with box opacity') + '</div>' +
      '<div class="sec">' + secHead('TEXT', 'tdef-reset-text') + '<div class="grid2"><label class="field">Name weight' + sel_('nameWeight', TPL_WEIGHTS) + '</label>' +
        '<label class="field">Title weight' + sel_('titleWeight', TPL_WEIGHTS) + '</label>' + num('nameSize', 'Name size (px)', 6, 400) + num('titleSize', 'Title size (px)', 6, 400) +
        num('titleSpacing', 'Title letter spacing (%)', 0, 50) + '</div>' + chk('nameUpper', 'NAME IN CAPITALS') + chk('titleUpper', 'TITLE IN CAPITALS') + '</div>' +
      '<div class="sec">' + secHead('DEFAULT COLORS', 'tdef-reset-colors') + '<p class="note tiny">Used when a slot picks this template (the slot can still change them).</p><div class="grid2">' +
        col('accent', 'Accent') + col('nameBg', 'Name box') + col('nameColor', 'Name text') + col('titleBg', 'Title box') + col('titleColor', 'Title text') + '</div></div>' +
      '</div>' +
      '<div class="set-head"><h2>Template · ' + esc(c.name) + '</h2><div class="row gap6 wrap">' +
      (s ? '<button class="btn sm" data-act="tpl-use">Use for slot ' + (g.slots.indexOf(s) + 1) + '</button>' : '') +
      '<button class="btn sm danger" data-act="tpl-del" data-id="' + c.id + '">Delete</button>' +
      '<button class="btn primary" data-act="tpl-close">Done</button></div></div>';
  }
  function setTplDef(c, key, el) {
    const d = c.def = LT.normalizeTplDef(c.def);
    const LIM = { accentSize: [0, 60], radius: [0, 200], spacing: [40, 250], titleSpacing: [0, 50], nameSize: [6, 400], titleSize: [6, 400] };
    if (key.indexOf('colors.') === 0) d.colors[key.slice(7)] = el.value;
    else if (el.type === 'checkbox') d[key] = el.checked;
    else if (LIM[key]) { if (el.value === '') return false; d[key] = Math.max(LIM[key][0], Math.min(LIM[key][1], +el.value || 0)); }
    else if (key === 'nameWeight' || key === 'titleWeight') d[key] = +el.value;
    else {
      // One shared box uses the name box color: make the title readable on it (it was meant for the dark title box).
      if (key === 'boxes' && el.value === 'single' && d.boxes !== 'single') d.colors.titleColor = d.colors.nameColor;
      d[key] = el.value;
    }
    save(); return true;
  }
  function uniqueTplName(base) {
    const names = new Set((state.templates || []).map((x) => x.name).concat(LT.TEMPLATES.map((x) => x.name)));
    if (!names.has(base)) return base;
    let i = 2; while (names.has(base + ' ' + i)) i++;
    return base + ' ' + i;
  }
  function openTplEditor(id) { ui.tplId = id; openWin('tpl'); }

  /* Theme editor (window): name + the same style sections a slot has, then Apply / Delete / Done. */
  function viewThemeEditor() {
    const t = themeById(ui.themeId), s = sel(), g = grp();
    if (!t) return '<p class="note">This theme was deleted.</p><div class="set-head"><h2>Theme</h2><div class="row gap6"><button class="btn primary" data-act="theme-close">Done</button></div></div>';
    const idx = s ? g.slots.indexOf(s) + 1 : 0;
    return '<p class="note tiny">Editing a theme never changes a slot or Program until you press <b>Apply</b>.</p>' +
      '<div class="settings"><div class="sec">' + secHead('THEME', '') +
      '<label class="field">Theme name<input data-tname="' + t.id + '" value="' + esc(t.name) + '"></label></div>' +
      viewStyle(t) + '</div>' +
      '<div class="set-head"><h2>Theme · ' + esc(t.name) + '</h2><div class="row gap6 wrap">' +
      (s ? '<button class="btn sm" data-act="theme-apply-sel">Apply to slot ' + idx + '</button>' : '') +
      '<button class="btn sm" data-act="theme-apply-group">Apply to all in ' + esc(g.name) + '</button>' +
      '<button class="btn sm danger" data-act="theme-del" data-id="' + t.id + '">Delete</button>' +
      '<button class="btn primary" data-act="theme-close">Done</button></div></div>';
  }
  function uniqueThemeName(base) {
    const names = new Set(state.themes.map((x) => x.name));
    if (!names.has(base)) return base;
    let i = 2; while (names.has(base + ' ' + i)) i++;
    return base + ' ' + i;
  }
  function openThemeEditor(id) { ui.themeId = id; openWin('theme'); }
  function applyTheme(t, slots, msg) {
    if (!t || !slots.length) return;
    withUndo(msg, () => { slots.forEach((x) => { x.style = LT.normalizeStyle(LT.clone(t.style)); }); });
    changed();
  }
  function viewTransfer() {
    return '<div class="sec"><span class="label">EXPORT</span>' +
      '<p class="note">Save groups, slots, styles, logos, sounds, fonts, themes, triggers and settings in one file, to back up or to move to another PC.</p>' +
      '<div class="row gap8 wrap"><button class="btn primary" data-act="open-export">Export package…</button>' +
      '<button class="btn" data-act="g-export">Export only “' + esc(grp().name) + '”…</button></div></div>' +
      '<div class="sec"><span class="label">IMPORT</span>' +
      '<p class="note">Open a .nameplate or .l3pack file. You will see what is inside, then choose <b>Replace</b> or <b>Merge</b>.</p>' +
      '<div class="row gap8 wrap"><button class="btn" data-act="open-import">Import package…</button><button class="btn" data-act="open-paste">Paste package…</button></div>' +
      '<p class="note tiny">Paste package: for a package you copied (e.g. with Copy package inside OBS).</p></div>';
  }

  /* ---------- Event groups window (gear in the EVENT GROUP header): add, rename, export, duplicate, archive, remove ---------- */
  function viewGroups() {
    const g = grp(), vis = visibleGroups(), arch = state.groups.filter((x) => x.archived), one = vis.length < 2;
    return '<div class="sec"><div class="row between"><span class="label">EVENT GROUPS</span>' +
      '<div class="row gap6"><button class="btn sm" data-act="g-add-sample" title="A new event with sample names, ready to try">+ Add sample group</button>' +
      '<button class="btn sm primary" data-act="g-add">+ Add group</button></div></div>' +
      '<p class="note tiny">Type in a name to rename the group. Drag ⋮⋮ or use ↑ ↓ (or Alt+↑/↓ in a name) to change the order. Pick the group to work on from the dropdown in the dock.</p>' +
      vis.map((x, i) => '<div class="grp-row' + (x.id === g.id ? ' on' : '') + '" data-gid="' + x.id + '">' +
        '<span class="ggrip" draggable="true" data-gdrag="' + x.id + '" title="Drag to reorder">' + GRIP + '</span>' +
        '<input class="inp" data-gname="' + x.id + '" value="' + esc(x.name) + '" aria-label="Group name">' +
        '<span class="muted tiny nw">' + nSlots(x) + '</span>' +
        (x.id === g.id ? '<span class="tag pair" title="Shown in the dock">OPEN</span>' : '') +
        '<span class="row gap4">' +
        iconBtn('g-up', x.id, ICON_UP, 'Move ' + x.name + ' up', { disabled: i === 0 }) +
        iconBtn('g-down', x.id, ICON_DOWN, 'Move ' + x.name + ' down', { disabled: i === vis.length - 1 }) +
        iconBtn('g-export', x.id, ICON_EXPORT, 'Export ' + x.name) +
        iconBtn('g-dup', x.id, ICON_DUP, 'Duplicate ' + x.name) +
        iconBtn('g-archive', x.id, ICON_ARCHIVE, one ? 'Keep at least one group' : 'Archive ' + x.name, { disabled: one }) +
        iconBtn('g-remove', x.id, ICON_TRASH, one ? 'Keep at least one group' : 'Remove ' + x.name, { disabled: one, cls: ' danger' }) +
        '</span></div>').join('') +
      '</div>' +
      '<div class="sec"><span class="label">ARCHIVED</span>' +
      (arch.length ? arch.map((x) => '<div class="grp-row"><span class="grow">' + esc(x.name) + '</span><span class="muted tiny nw">' + nSlots(x) + '</span>' +
        '<span class="row gap4">' + iconBtn('g-restore', x.id, ICON_RESET, 'Restore ' + x.name) +
        iconBtn('g-remove', x.id, ICON_TRASH, 'Delete ' + x.name, { cls: ' danger' }) + '</span></div>').join('')
        : '<p class="note tiny">No archived groups. Archive a group to hide it from the dropdown without deleting it.</p>') + '</div>' +
      '<div class="set-head"><h2>Event groups</h2><div class="row gap6"><button class="btn primary" data-act="groups-close">Done</button></div></div>';
  }
  /* Remove a group (asks first when it has slots). Only switches the dock if it was the open group. */
  function removeGroup(x) {
    if (!x || (!x.archived && visibleGroups().length < 2)) return;
    const del = () => {
      withUndo('Deleted group ' + x.name, () => {
        const wasOpen = x.id === grp().id;
        state.groups = state.groups.filter((y) => y.id !== x.id);
        if (wasOpen) openGroup(visibleGroups()[0]);
      });
      if (live.groupId === x.id) hideAll();
    };
    if (!x.slots.length) { del(); return; }
    ui.modal = { type: 'confirm', title: 'Delete group?', ok: 'Delete group', onOk: del, back: ui.modal && WIN[ui.modal.type] ? ui.modal : null,
      text: 'Delete “' + x.name + '” and its ' + nSlots(x) + '? You can Undo right after.' };
    renderModal();
  }
  function nextSampleEvent() {
    const used = new Set(state.groups.map((x) => x.name));
    return SAMPLE_EVENTS.find((e) => !used.has(e.name)) || SAMPLE_EVENTS[state.groups.length % SAMPLE_EVENTS.length];
  }
  function uniqueGroupName(base) {
    const names = new Set(state.groups.map((x) => x.name));
    if (!names.has(base)) return base;
    let i = 2; while (names.has(base + ' ' + i)) i++;
    return base + ' ' + i;
  }

  /* ---------- Settings windows (or dock dialogs), shared by 'slot', 'general' and 'groups' ---------- */
  const WIN = {
    slot: { name: 'nameplate-slot-settings', w: 860, h: 900, preview: true, view: () => viewSlotSettings(),
      title: () => 'Nameplate – ' + ((sel() && sel().name) || 'Slot settings'), back: () => document.querySelector('.slot.sel .gear') },
    general: { name: 'nameplate-general-settings', w: 820, h: 820, preview: false, view: () => viewGeneral(),
      title: () => 'Nameplate – Settings', back: () => document.querySelector('[data-act="open-general"]') },
    theme: { name: 'nameplate-theme-editor', w: 860, h: 900, preview: true, view: () => viewThemeEditor(),
      title: () => 'Nameplate – Theme' + (themeById(ui.themeId) ? ': ' + themeById(ui.themeId).name : ''), back: () => document.querySelector('[data-act="open-general"]') },
    tpl: { name: 'nameplate-template-editor', w: 860, h: 900, preview: true, view: () => viewTplEditor(),
      title: () => 'Nameplate – Template' + (userTpl(ui.tplId) ? ': ' + userTpl(ui.tplId).name : ''), back: () => document.querySelector('[data-act="open-general"]') },
    groups: { name: 'nameplate-group-settings', w: 680, h: 720, preview: false, view: () => viewGroups(),
      title: () => 'Nameplate – Event groups', back: () => document.querySelector('[data-act="open-groups"]') }
  };
  const kindOfDoc = (d) => Object.keys(WIN).find((k) => winDoc(k) === d) || null;
  /* Re-draw keeping scroll position, keyboard focus and anything typed in [data-keep] fields (e.g. a pasted guest list). */
  function focusKey(el) {
    if (!el || !el.getAttribute) return null;
    for (const a of ['data-slot', 'data-style', 'data-style-sel', 'data-style-chk', 'data-slot-sel', 'data-queue', 'data-queue-chk', 'data-inq', 'data-trig-chk', 'data-gname', 'data-tname', 'data-tplname', 'data-tdef']) if (el.hasAttribute(a)) return '[' + a + '="' + el.getAttribute(a) + '"]';
    if (el.dataset && el.dataset.trig) return '[data-trig="' + el.dataset.trig + '"][data-k="' + el.dataset.k + '"]';
    if (el.id) return '#' + el.id;
    if (el.dataset && el.dataset.act) return '[data-act="' + el.dataset.act + '"]' + (el.dataset.v ? '[data-v="' + el.dataset.v + '"]' : '') + (el.dataset.id ? '[data-id="' + el.dataset.id + '"]' : '');
    return null;
  }
  function redraw(container, scroller, html) {
    const d = container.ownerDocument, key = focusKey(d.activeElement), top = scroller.scrollTop;
    const kept = {};
    container.querySelectorAll('[data-keep][id]').forEach((el) => { kept[el.id] = el.type === 'checkbox' ? el.checked : el.value; });
    container.innerHTML = html;
    Object.keys(kept).forEach((id) => { const el = d.getElementById(id); if (el) { if (el.type === 'checkbox') el.checked = kept[id]; else el.value = kept[id]; } });
    scroller.scrollTop = top;
    if (key) { const f = container.querySelector(key); if (f) f.focus(); }
  }
  /* A window that must not be redrawn right now: finishing a name box fires "change" on mouse-down, and redrawing
     that window would replace the button being clicked, so the click would be lost. */
  let keepDoc = null;
  function renderExcept(d) { keepDoc = d; try { render(); } finally { keepDoc = null; } }
  function refreshSettings() {
    Object.keys(WIN).forEach((k) => {
      const d = winDoc(k); if (!d || d === keepDoc) return;
      const c = d.getElementById('pop');
      if (c) { redraw(c, d.scrollingElement || d.body, WIN[k].view()); d.title = WIN[k].title(); }
    });
    if (ui.modal && WIN[ui.modal.type] && modalDoc) {
      const dlg = modalDoc.querySelector('#modal .dialog');
      if (dlg) redraw(dlg, modalDoc.querySelector('#modal .overlay'), WIN[ui.modal.type].view());
    }
  }
  /* Open a settings window centred on the screen, or a dialog in the dock if pop-ups are blocked. */
  function openWin(k) {
    if (!winDoc(k)) {
      const o = WIN[k], sw = screen.availWidth || 1280, sh = screen.availHeight || 800;
      const W = Math.min(o.w, sw - 40), H = Math.min(o.h, sh - 60);
      const left = Math.round((screen.availLeft || 0) + (sw - W) / 2), top = Math.round((screen.availTop || 0) + (sh - H) / 2);
      let w = null;
      // Open from the window the user clicked in: browsers only allow a pop-up from the window that has the click
      // (e.g. "+ New theme" in the Settings window). Same origin, so the dock can still fill and drive it.
      const from = (actDoc && actDoc.defaultView) || window;
      try { w = from.open('', o.name, 'popup=yes,width=' + W + ',height=' + H + ',left=' + left + ',top=' + top); } catch (e) { w = null; }
      try { if (w && w.document) { wins[k] = w; setupWin(k); whenStyled(w, () => askModal(w)); } } catch (e) { wins[k] = null; }
    }
    if (winDoc(k)) { render(); try { wins[k].focus(); } catch (e) { /* ignore */ } return; }
    ui.modal = { type: k, doc: document }; renderModal(); render();
  }
  /* With the native plugin (Windows): the plugin turns the new window into a modal over OBS — centred on the OBS
     window, no title bar, OBS dimmed until it closes (plugin/src/modal.cpp). It finds the window by its title. */
  /* Run fn once the window's dock.css has loaded (at most 600 ms later), so the plugin shows a finished page. */
  function whenStyled(w, fn) {
    let done = false;
    const go = () => { if (!done) { done = true; fn(); } };
    try {
      const l = w.document.querySelector('link[rel="stylesheet"]');
      if (!l || l.sheet) { go(); return; }
      l.addEventListener('load', go); l.addEventListener('error', go);
    } catch (e) { go(); return; }
    setTimeout(go, 600);
  }
  function askModal(w) {
    const url = window.nameplateHost && window.nameplateHost.modalUrl;
    if (!url) return;
    try { w.document.documentElement.classList.add('np-modal'); } catch (e) { /* ignore */ }   // rounded border (dock.css)
    try { fetch(url + '&title=' + encodeURIComponent(w.document.title), { method: 'POST' }).catch(() => {}); } catch (e) { /* ignore */ }
  }
  function openSettings(id) {
    if (id && id !== state.selId) { state.selId = id; save(); }
    openWin('slot');
  }
  function setupWin(k) {
    const w = wins[k], d = w.document, abs = (f) => esc(new URL(f, location.href).href);
    d.open();
    d.write('<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' + esc(WIN[k].title()) + '</title>' +
      '<style>html,body{background:#14171C;color:#E6E8EC;margin:0}</style>' +    // dark from the first paint (no white flash)
      '<link rel="stylesheet" href="' + abs('dock.css') + '"></head><body class="popwin">' +
      (WIN[k].preview
        ? '<section class="pop-pv"><div class="pv-head"><span class="label">PREVIEW</span><span id="pv-name" class="muted small"></span><div class="grow"></div>' +
          '<button class="btn sm" data-act="play">▶ Play in / out</button></div>' +
          '<div class="pv-box"><iframe id="pv" src="' + abs('renderer.html?preview=1') + '" title="Lower third preview"></iframe></div><div id="toast"></div></section>'
        : '<div id="toast" class="pop-toast"></div>') +
      '<main id="pop" class="popmain"></main><div id="modal"></div>' +
      '<input type="file" id="file-logo" accept="image/*" hidden><input type="file" id="file-font" accept=".ttf,.otf,.woff,.woff2" hidden>' +
      '<input type="file" id="file-sound" accept="audio/*" hidden><input type="file" id="file-import" accept=".nameplate,.l3pack,.json,application/json" hidden>' +
      '<input type="file" id="file-csv" accept=".csv,.txt,text/csv" hidden></body></html>');
    d.close();
    ['click', 'input', 'change', 'keydown'].forEach((t) => d.addEventListener(t, HANDLERS[t]));
    Object.keys(GDRAG).forEach((t) => d.addEventListener(t, GDRAG[t]));
    if (WIN[k].preview) w.addEventListener('message', onPreviewMessage);   // the preview reports "ready" and drags to this window
    w.addEventListener('pagehide', () => {
      wins[k] = null;
      if (ui.modal && ui.modal.doc === d) { ui.modal = null; modalDoc = null; }
    });
  }
  /* OBS replaces window.close() in every dock page — and in pop-ups it opens — with a function that only logs
     "OBS browser docks cannot be closed using JavaScript." (obs-browser QCefBrowserClient::OnLoadStart, main frame only).
     A fresh inner frame still has the browser's own close(); calling it on OUR settings window closes just that window.
     Never use this on the dock itself. Verified in OBS 32.2.2. */
  function closeWindow(w) {
    try { w.close(); } catch (e) { /* ignore */ }
    if (w.closed) return;
    try {
      const f = w.document.createElement('iframe');
      f.style.display = 'none'; w.document.body.appendChild(f);
      f.contentWindow.close.call(w);
    } catch (e) { /* ignore */ }
  }
  /* Plugin: before a modal closes, tell the plugin and wait for it (it answers at once). It gives OBS back while the
     window still exists, so Windows returns focus to OBS instead of flashing another app. */
  function releaseModal(w) {
    const url = window.nameplateHost && window.nameplateHost.modalUrl;
    if (!url) return;
    try {
      const x = new XMLHttpRequest();
      x.open('POST', url.replace('/modal?', '/release?') + '&title=' + encodeURIComponent(w.document.title), false);   // synchronous on purpose
      x.send();
    } catch (e) { /* plugin gone: its timer gives OBS back */ }
  }
  function closeWin(k) {
    if (winDoc(k)) { releaseModal(wins[k]); closeWindow(wins[k]); wins[k] = null; }
    if (ui.modal && ui.modal.type === k) { ui.modal = null; renderModal(); }
    const b = WIN[k].back(); if (b) b.focus();
  }
  const closeSettings = () => closeWin('slot');
  window.addEventListener('pagehide', () => { Object.keys(WIN).forEach((k) => { if (winDoc(k)) try { wins[k].close(); } catch (e) { /* ignore */ } }); });

  /* ---------- Style tab ---------- */
  function viewStyle(owner) {
    const s = owner || sel(), isTheme = !!owner;
    if (!s) return '<p class="note">Add a slot first.</p>';
    const st = s.style, g = grp();
    const fonts = Object.keys(LT.FONTS).concat(state.fonts.map((f) => f.family));
    const fontOpts = (v) => fonts.map((f) => '<option' + (f === v ? ' selected' : '') + '>' + esc(f) + '</option>').join('');
    const radii = { clean: '0', wipe: '2px', ticker: '0', pill: '6px', location: '3px', glass: '4px' };
    const color = (k, n) => '<div class="swatch"><input type="color" data-style="' + k + '" value="' + esc(st[k]) + '" aria-label="' + n + ' color">' +
      '<span class="grow">' + n + '</span><label class="alpha" title="Opacity (100 = solid)"><input type="number" min="0" max="100" step="5" data-style="' + k + 'Alpha" value="' +
      (st[k + 'Alpha'] == null ? 100 : st[k + 'Alpha']) + '" aria-label="' + n + ' opacity in percent">%</label></div>';
    const pick = anyTheme(ui.themePick) ? ui.themePick : '';
    const thOpt = (t) => '<option value="' + t.id + '"' + (t.id === pick ? ' selected' : '') + '>' + esc(t.name) + ' · ' + esc(tplName(t.style.template)) + '</option>';
    const themeRow = true
      ? '<div class="row gap6"><span class="small muted">Theme</span><select class="inp grow" data-theme-pick aria-label="Theme to apply">' +
          '<option value="">Choose a theme…</option><optgroup label="Ready-made">' + LT.PREBUILT_THEMES.map(thOpt).join('') + '</optgroup>' +
          (state.themes.length ? '<optgroup label="My themes">' + state.themes.map(thOpt).join('') + '</optgroup>' : '') + '</select>' +
          '<button class="btn sm" data-act="theme-apply" data-id="' + pick + '"' + (pick ? '' : ' disabled') + '>Apply</button>' +
          '<button class="icon sm-icon" data-act="themes-manage" title="Manage themes" aria-label="Manage themes">' + ICON_GEAR + '</button></div>'
      : '<div class="row gap6"><span class="note tiny grow">No themes yet. Save this look with <b>Save as theme</b>, or create one in Themes.</span>' +
          '<button class="icon sm-icon" data-act="themes-manage" title="Manage themes" aria-label="Manage themes">' + ICON_GEAR + '</button></div>';
    const custom = st.posMode === 'custom';
    return (isTheme ? '' : '<div class="sec"><div class="row between"><span class="label">STYLE</span>' +
      '<button class="btn sm danger" data-act="reset-style-all">' + ICON_RESET + 'Reset all styles</button></div>' +
      themeRow +
      '<div class="row gap6 wrap"><button class="btn sm" data-act="theme-save">Save as theme</button>' +
      '<button class="btn sm" data-act="style-apply-all"' + (g.slots.length < 2 ? ' disabled' : '') + '>Apply this style to all ' + g.slots.length + ' slots</button></div></div>') +

      '<div class="sec">' + secHead('TEMPLATES', 'reset-tpl') + '<span class="muted tiny">Built-in</span><div class="grid3">' + LT.TEMPLATES.map((t) =>
        '<button class="tpl' + (t.id === st.template ? ' on' : '') + '" data-act="tpl" data-v="' + t.id + '" style="--r:' + radii[t.id] + '"><span style="width:100%"><i></i><i></i></span><b>' + t.name + '</b></button>').join('') + '</div>' +
        '<span class="muted tiny">Ready-made</span><div class="grid3">' + LT.PREBUILT_TEMPLATES.map((c) => '<button class="tpl' + (c.id === st.template ? ' on' : '') + '" data-act="tpl" data-v="' + c.id +
          '" style="--r:' + Math.min(8, (+c.def.radius || 0) / 3) + 'px" title="Ready-made template"><span style="width:100%"><i></i><i></i></span><b>' + esc(c.name) + '</b></button>').join('') + '</div>' +
        '<span class="muted tiny">Yours</span><div class="grid3">' +
        (state.templates || []).map((c) => '<button class="tpl' + (c.id === st.template ? ' on' : '') + '" data-act="tpl" data-v="' + c.id + '" style="--r:' +
          Math.min(8, (+c.def.radius || 0) / 3) + 'px" title="Custom template"><span style="width:100%"><i></i><i></i></span><b>' + esc(c.name) + '</b></button>').join('') +
        '<button class="tpl tpl-new" data-act="tpl-new" title="Create your own template"><span class="plus" aria-hidden="true">+</span><b>New template</b></button>' +
      '</div></div>' +

      '<div class="sec">' + secHead('COLORS', 'reset-colors') + '<div class="grid2">' +
      color('accent', 'Accent') + color('nameBg', 'Name box') + color('nameColor', 'Name text') + color('titleBg', 'Title box') + color('titleColor', 'Title text') + '</div></div>' +

      '<div class="sec">' + secHead('TYPOGRAPHY', 'reset-type') +
      '<div class="grid2"><label class="field">Name font<select data-style-sel="nameFont">' + fontOpts(st.nameFont) + '</select></label>' +
      '<label class="field">Title font<select data-style-sel="titleFont">' + fontOpts(st.titleFont) + '</select></label></div>' +
      '<div class="grid3">' +
        '<label class="field">Name size (px)<input type="number" min="6" max="400" data-style="nameSize" value="' + (st.nameSize || '') + '" placeholder="' + tplSizes(st.template)[0] + '"></label>' +
        '<label class="field">Title size (px)<input type="number" min="6" max="400" data-style="titleSize" value="' + (st.titleSize || '') + '" placeholder="' + tplSizes(st.template)[1] + '"></label>' +
        '<label class="field">Scale (%)<input type="number" min="20" max="400" step="5" data-style="scale" value="' + st.scale + '"></label></div>' +
      '<p class="note tiny">Sizes are on the 1080p canvas. Leave a size empty to use the template’s size. Scale grows or shrinks the whole lower third.</p>' +
      '<button class="btn sm" data-act="font-upload">Upload a font file…</button>' +
      (state.fonts.length ? '<div class="chips">' + state.fonts.map((f) => '<span class="row gap4"><span class="chip">' + esc(f.family) + '</span>' +
          '<button class="btn sm" data-act="font-del" data-v="' + esc(f.family) + '" aria-label="Remove uploaded font ' + esc(f.family) + '" title="Remove this font">×</button></span>').join('') + '</div>' +
        '<p class="note tiny">Uploaded fonts. Only share fonts whose license allows it.</p>' : '') + '</div>' +

      '<div class="sec">' + secHead('POSITION', 'reset-pos') +
      '<div class="grid2"><button class="btn sm' + (custom ? '' : ' on') + '" data-act="pos-mode" data-v="preset">Presets</button>' +
      '<button class="btn sm' + (custom ? ' on' : '') + '" data-act="pos-mode" data-v="custom">Custom</button></div>' +
      (custom
        ? '<div class="grid2">' + ['x', 'y'].map((a) => '<div class="col gap4"><label class="field">' + a.toUpperCase() + ' (px on 1080p)<input type="number" data-style="' + a + '" value="' + Math.round(st[a]) + '"></label>' +
            '<div class="grid2"><button class="btn sm" data-act="nudge" data-a="' + a + '" data-v="-10">−10</button><button class="btn sm" data-act="nudge" data-a="' + a + '" data-v="10">+10</button></div></div>').join('') + '</div>' +
          '<div class="grid2"><button class="btn sm" data-act="center-x">Center horizontally</button><button class="btn sm" data-act="pos-save">Save as preset</button></div>' +
          '<p class="note tiny">Tip: drag the lower third in the preview above to move it.</p>' +
          (state.posPresets.length ? '<div class="chips">' + state.posPresets.map((p) => '<span class="row gap4"><button class="chip" data-act="pos-use" data-id="' + p.id + '">' + esc(p.name) + '</button>' +
            '<button class="btn sm" data-act="pos-del" data-id="' + p.id + '" aria-label="Delete preset">×</button></span>').join('') + '</div>' : '')
        : '<div class="row gap10"><div class="posgrid">' + LT.POSITIONS.map((n, i) => '<button class="' + (st.pos === i ? 'on' : '') + '" data-act="pos" data-v="' + i + '" aria-label="' + n + '"></button>').join('') + '</div>' +
          '<div class="col gap6 grow"><label class="field">Offset X (px)<input type="number" data-style="offX" value="' + st.offX + '"></label><label class="field">Offset Y (px)<input type="number" data-style="offY" value="' + st.offY + '"></label></div></div>') +
      '<label class="check"><input type="checkbox" data-style-chk="safeArea"' + (st.safeArea ? ' checked' : '') + '>Keep inside safe area</label>' +
      '<p class="note tiny">Positions are on a 1920×1080 canvas and scale with the browser source size (720p, 4K).</p></div>' +

      '<div class="sec">' + secHead('ANIMATION', 'reset-anim') +
      '<div class="grid2 anim-io">' +
        '<div class="card"><span class="label">IN</span>' +
          '<label class="field">Animation<select data-style-sel="animIn">' + animOptions('in', st.animIn, LT.outKind(st)) + '</select></label>' +
          '<label class="field">Duration (ms)<input type="number" min="100" max="3000" step="50" data-style="duration" value="' + st.duration + '"></label>' +
          '<label class="field">Easing<select data-style-sel="easing">' + options(LT.EASINGS, st.easing) + '</select></label>' +
          '<button class="btn sm" data-act="play-in">▶ Preview in</button></div>' +
        '<div class="card"><span class="label">OUT</span>' +
          '<label class="field">Animation<select data-style-sel="animOut">' + animOptions('out', st.animOut, LT.inKind(st)) + '</select></label>' +
          '<label class="field">Duration (ms)<input type="number" min="100" max="3000" step="50" data-style="durationOut" value="' + (st.durationOut || '') + '" placeholder="same as In (' + st.duration + ')"></label>' +
          '<label class="field">Easing<select data-style-sel="easingOut"><option value=""' + (st.easingOut ? '' : ' selected') + '>Same as In</option>' +
            LT.EASINGS.map((e) => '<option value="' + e.id + '"' + (e.id === st.easingOut ? ' selected' : '') + '>' + esc(e.name) + '</option>').join('') + '</select></label>' +
          '<button class="btn sm" data-act="play-out">▶ Preview out</button></div>' +
      '</div>' +
      '<div class="row gap8"><span class="grow small">Entrance sound: <b>' + esc(st.soundIn ? (st.soundName || 'custom') : 'none') + '</b></span>' +
      '<button class="btn sm" data-act="sound-upload">Choose…</button>' + (st.soundIn ? '<button class="btn sm" data-act="sound-remove">Remove</button>' : '') + '</div>' +
      (st.soundIn ? '<label class="field">Volume · ' + st.volume + '%<input type="range" min="0" max="100" data-style="volume" value="' + st.volume + '"></label>' : '') +
      '<p class="note tiny">For sound, tick “Control audio via OBS” on the renderer browser source.</p></div>' +

      '<div class="sec">' + secHead('LOGO', 'reset-logo') +
      '<button class="drop" data-act="logo-upload"><span class="thumb">' + (st.logo ? '<img alt="" src="' + st.logo + '">' : 'PNG') + '</span>' +
      (st.logo ? 'Click to replace the logo' : 'Click to choose a logo (PNG with transparency works best)') + '</button>' +
      (st.logo ? '<div class="row gap8"><label class="field">Logo size (%)<input type="number" min="30" max="300" step="10" data-style="logoSize" value="' + (st.logoSize || 100) + '"></label>' +
        '<label class="field grow">Logo shadow<select data-style-sel="logoShadow">' +
        options([{ id: 'none', name: 'None' }, { id: 'soft', name: 'Soft' }, { id: 'strong', name: 'Strong' }], st.logoShadow || 'none') + '</select></label>' +
        '<button class="btn sm" data-act="logo-remove" style="align-self:flex-end">Remove logo</button></div>' : '') + '</div>';
  }

  /* ---------- Guests tab ---------- */
  function viewGuests() {
    const list = ui.guests;
    return '<div class="sec">' + secHead('IMPORT GUEST LIST', list.length ? 'reset-guests' : '') +
      '<p class="note">One guest per line: <code>Name,Title</code>. A header row named “name,title” is skipped. You can also paste from Excel (tab-separated).</p>' +
      '<button class="btn" data-act="csv-upload">Choose CSV file…</button>' +
      '<label class="field">…or paste here<textarea id="csv-text" data-keep placeholder="Maria Santos,Host · Morning Show&#10;Jose Reyes,Municipal Engineer"></textarea></label>' +
      '<button class="btn" data-act="csv-parse">Read pasted list</button></div>' +
      (list.length ? '<div class="sec"><div class="row between"><span class="label">' + list.length + ' GUESTS READY</span></div>' +
        '<table class="mini"><thead><tr><th>Name</th><th>Title</th></tr></thead><tbody>' +
        list.slice(0, 50).map((x) => '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.title) + '</td></tr>').join('') + '</tbody></table>' +
        (list.length > 50 ? '<p class="note tiny">…and ' + (list.length - 50) + ' more</p>' : '') +
        '<label class="field">Add to group<select id="guest-group" data-keep>' + visibleGroups().map((g) => '<option value="' + g.id + '"' + (g.id === grp().id ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('') + '</select></label>' +
        '<p class="note tiny">New slots use the group’s default style if it has one, otherwise the style of the slot you have selected.</p>' +
        '<button class="btn primary" data-act="guests-add">Add ' + list.length + ' guests as slots</button></div>' : '');
  }

  /* ---------- Queue tab ---------- */
  function viewQueue() {
    const g = grp(), q = state.queue;
    return '<div class="sec">' + secHead('AUTO-ROTATE · ' + esc(g.name.toUpperCase()), 'reset-queue') +
      '<div class="grid2"><label class="field">Show each for (s)<input type="number" min="3" max="3600" data-queue="interval" value="' + q.interval + '"></label>' +
      '<label class="check" style="align-self:flex-end;padding-bottom:8px"><input type="checkbox" data-queue-chk="loop"' + (q.loop ? ' checked' : '') + '>Loop</label></div>' +
      (ui.queueTimer ? '<button class="btn live big" data-act="queue-stop">Stop rotation</button>' : '<button class="btn primary big" data-act="queue-start">Start rotation</button>') +
      '<p class="note tiny">A slot whose auto-hide is shorter than the rotation time hides early, then the next one shows.</p></div>' +
      '<div class="sec"><span class="label">INCLUDED SLOTS</span>' +
      g.slots.map((s, i) => '<label class="check"><input type="checkbox" data-inq="' + s.id + '"' + (s.inQueue ? ' checked' : '') + '>' + (i + 1) + ' · ' + esc(s.name) + '</label>').join('') + '</div>';
  }

  /* ---------- Triggers tab ---------- */
  function viewTriggers() {
    const connected = ui.wsStatus === 'connected';
    const sceneOpts = (v) => {
      const list = ui.scenes.slice(); if (v && !list.includes(v)) list.unshift(v);
      return '<option value="">Choose scene…</option>' + list.map((n) => '<option' + (n === v ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
    };
    const slotOpts = (t) => {
      const g = state.groups.find((x) => x.id === t.groupId) || grp();
      return g.slots.map((s, i) => '<option value="' + s.id + '"' + (s.id === t.slotId ? ' selected' : '') + '>' + (i + 1) + ' · ' + esc(s.name) + '</option>').join('');
    };
    return (connected ? '' : '<div class="warn">Triggers need the OBS WebSocket. Turn it on in OBS (Tools → WebSocket Server Settings), then on the General tab.<button class="btn sm" data-act="gtab" data-v="general">General</button></div>') +
      '<div class="sec">' + secHead('SCENE TRIGGERS', state.triggers.length ? 'reset-triggers' : '') +
      (state.triggers.length ? state.triggers.map((t) => '<div class="card">' +
        '<div class="row between"><label class="check"><input type="checkbox" data-trig-chk="' + t.id + '"' + (t.enabled ? ' checked' : '') + '>When this scene goes live</label>' +
        '<button class="btn sm danger" data-act="trig-del" data-id="' + t.id + '">Delete</button></div>' +
        '<select class="inp" data-trig="' + t.id + '" data-k="scene">' + sceneOpts(t.scene) + '</select>' +
        '<div class="grid2"><select class="inp" data-trig="' + t.id + '" data-k="action">' + options([{ id: 'show', name: 'Show a slot' }, { id: 'hide', name: 'Hide lower third' }], t.action) + '</select>' +
        (t.action === 'show' ? '<select class="inp" data-trig="' + t.id + '" data-k="groupId">' + state.groups.map((g) => '<option value="' + g.id + '"' + (g.id === t.groupId ? ' selected' : '') + '>' + esc(g.name) + '</option>').join('') + '</select>' : '<span></span>') + '</div>' +
        (t.action === 'show' ? '<select class="inp" data-trig="' + t.id + '" data-k="slotId">' + slotOpts(t) + '</select>' : '') +
        '</div>').join('') : '<p class="note">No triggers yet.</p>') +
      '<button class="btn ghost" data-act="trig-add">+ Add trigger</button></div>';
  }

  /* ---------- Modals ---------- */
  let modalDoc = null;
  function renderModal() {
    const m = ui.modal;
    if (m && !m.doc) m.doc = actDoc.getElementById('modal') ? actDoc : document;
    if (m && !docs().includes(m.doc)) m.doc = document;                    // its window was closed
    if (modalDoc && modalDoc !== (m && m.doc)) { try { modalDoc.getElementById('modal').innerHTML = ''; } catch (e) { /* closed */ } }
    modalDoc = m ? m.doc : null;
    if (!m) return;
    const el = modalDoc.getElementById('modal');
    let h = '';
    if (m.type === 'name') {
      h = '<h2>' + esc(m.title) + '</h2><label class="field">' + esc(m.label || 'Name') + '<input id="m-name" value="' + esc(m.value) + '"></label>' +
        '<div class="row gap8" style="justify-content:flex-end"><button class="btn" data-act="m-close">Cancel</button><button class="btn primary" data-act="m-ok">' + esc(m.ok) + '</button></div>';
    } else if (WIN[m.type]) {
      h = WIN[m.type].view();
    } else if (m.type === 'confirm') {
      h = '<h2>' + esc(m.title) + '</h2><p class="note">' + esc(m.text) + '</p>' +
        '<div class="row gap8" style="justify-content:flex-end"><button class="btn" data-act="m-close">Cancel</button>' +
        '<button class="btn primary" data-act="m-confirm">' + esc(m.ok) + '</button></div>';
    } else if (m.type === 'export') {
      const parts = [['groups', 'Groups & slots', 'Names, titles, timers, hotkeys, queue choices'], ['styles', 'Styling', 'Templates, colors, positions, animations (inside each slot)'],
        ['images', 'Images & sounds', 'Logos and entrance sounds'], ['fonts', 'Fonts', 'Uploaded font files'], ['themes', 'Themes & position presets', ''],
        ['triggers', 'Triggers', 'Scene rules'], ['settings', 'Settings', 'WebSocket URL (never the password)']];
      h = '<h2>Export package</h2><p class="note">Everything needed to look the same on another PC, in one file.</p>' +
        (m.groupId ? '<p class="small">Only group: <b>' + esc((state.groups.find((g) => g.id === m.groupId) || {}).name || '') + '</b></p>' : '') +
        parts.map(([k, n, d]) => '<label class="check" style="align-items:flex-start"><input type="checkbox" data-exp="' + k + '"' + (m.parts[k] ? ' checked' : '') + '><span class="col"><b style="color:var(--text)">' + n + '</b>' + (d ? '<span class="muted tiny">' + d + '</span>' : '') + '</span></label>').join('') +
        (state.fonts.length ? '<div class="warn">Uploaded fonts are included. Only share fonts whose license allows it — untick Fonts if unsure.</div>' : '') +
        '<div class="grid2"><label class="field">File name<input id="exp-name" value="' + esc(m.fileName) + '"></label>' +
        '<label class="field">File type<select id="exp-ext">' + options([{ id: '.nameplate', name: '.nameplate' }, { id: '.l3pack', name: '.l3pack (Nameplate 1.1)' }], state.settings.exportExt) + '</select></label></div>' +
        (inObs() && !nativeSave()
          ? '<div class="row gap8" style="justify-content:flex-end"><button class="btn" data-act="m-close">Cancel</button>' +
              '<button class="btn" data-act="exp-theme" data-copy="1">Copy theme only</button><button class="btn primary" data-act="exp-go" data-copy="1">Copy package</button></div>' +
            '<div class="warn">OBS can’t save files from a dock, so the package is copied instead. Then: open <b>Notepad</b> → paste (Ctrl+V) → <b>File → Save as</b> → choose the folder → <i>Save as type</i>: <b>All files</b> → name it <b>' + esc(m.fileName) + esc(state.settings.exportExt) + '</b>.</div>'
          : '<div class="row gap8" style="justify-content:flex-end"><button class="btn" data-act="m-close">Cancel</button><button class="btn" data-act="exp-theme">Theme only…</button><button class="btn primary" data-act="exp-go">Export…</button></div>' +
            '<p class="note tiny">' + (nativeSave() || typeof (modalDoc || document).defaultView.showSaveFilePicker === 'function'
              ? 'Next you choose the folder and file name. Nameplate remembers the last folder.'
              : 'The file goes to your Downloads folder.') + '</p>');
    } else if (m.type === 'paste') {
      h = '<h2>Paste package</h2><p class="note">Paste the package text here (Ctrl+V). It starts with <code>{"format": "l3pack"</code>.</p>' +
        '<label class="field">Package<textarea id="paste-text" placeholder="Paste here"></textarea></label>' +
        '<div class="row gap8" style="justify-content:flex-end"><button class="btn" data-act="m-close">Cancel</button><button class="btn primary" data-act="paste-go">Continue</button></div>';
    } else if (m.type === 'import') {
      const d = m.data, c = m.counts;
      h = '<h2>Import package</h2><p class="small muted">' + esc(m.fileName) + ' · made with v' + esc(d.version || '?') + '</p>' +
        '<div class="grid3">' + [['Groups', c.groups], ['Slots', c.slots], ['Images', c.images], ['Fonts', c.fonts], ['Themes', c.themes], ['Templates', c.templates], ['Triggers', c.triggers]].map(([n, v]) =>
          '<div class="stat"><b>' + v + '</b><span>' + n + '</span></div>').join('') + '</div>' +
        '<span class="label">HOW TO APPLY</span><div class="row gap8">' +
        '<button class="opt' + (m.mode === 'replace' ? ' on' : '') + '" data-act="imp-mode" data-v="replace"><b>Replace</b><span>Swap my current setup</span></button>' +
        '<button class="opt' + (m.mode === 'merge' ? ' on' : '') + '" data-act="imp-mode" data-v="merge"><b>Merge</b><span>Add to my groups and themes</span></button></div>' +
        (m.warnings.length ? '<div class="col gap4">' + m.warnings.map((w) => '<span class="small"><b style="color:var(--live)">Check:</b> ' + esc(w) + '</span>').join('') + '</div>' : '') +
        '<div class="row gap8" style="justify-content:flex-end"><button class="btn" data-act="m-close">Cancel</button><button class="btn primary" data-act="imp-go">Import</button></div>';
    }
    el.innerHTML = '<div class="overlay" data-act="m-backdrop"><div class="dialog' + (WIN[m.type] ? ' wide' : '') + '" role="dialog" aria-modal="true">' + h + '</div></div>';
    const f = modalDoc.getElementById('m-name'); if (f) { f.focus(); f.select(); }
  }
  function rendererUrls() {
    const base = location.href.replace(/dock\.html.*$/, 'renderer.html');
    const st = state.settings;
    return { program: base,
      ws: base + '?ws=' + encodeURIComponent(st.wsUrl) + (st.wsPassword ? '&pw=' + encodeURIComponent(st.wsPassword) : '') };
  }
  function askName(opts, onOk) {
    const back = ui.modal && WIN[ui.modal.type] ? ui.modal : null;   // return to the settings dialog afterwards
    ui.modal = Object.assign({ type: 'name', onOk, back, doc: back ? back.doc : null }, opts); renderModal();
  }
  function closeModal() { ui.modal = (ui.modal && ui.modal.back) || null; renderModal(); }
  const $m = (sel) => (modalDoc || document).querySelector(sel);

  /* ================= Actions ================= */
  function nextFreeKey(g) {
    const used = new Set(g.slots.map((s) => s.key));
    return HOTKEYS.slice(1, 10).find((k) => !used.has(k)) || '';
  }
  function copySlots(targetId, move) {
    const g = grp(), t = state.groups.find((x) => x.id === targetId);
    const items = g.slots.filter((s) => ui.picked.includes(s.id));
    if (!t || !items.length) return;
    snapshot();
    items.forEach((s) => { const c = LT.clone(s); c.id = LT.uid(); c.key = nextFreeKey(t); t.slots.push(c); });
    if (move) {
      g.slots = g.slots.filter((s) => !ui.picked.includes(s.id));
      if (!g.slots.find((s) => s.id === state.selId)) state.selId = g.slots[0] ? g.slots[0].id : null;
    }
    const n = items.length;
    ui.picking = false; ui.picked = [];
    save(); render();
    toast((move ? 'Moved ' : 'Copied ') + n + (n === 1 ? ' slot' : ' slots') + ' to ' + t.name, true);
  }
  /* Make g the active group (no save/render; callers do that). */
  function openGroup(g) {
    state.activeGroupId = g.id;
    state.selId = g.slots[0] ? g.slots[0].id : null;
    ui.search = '';
  }
  /* Duplicate slots inside their own group: each copy goes right after its original, gets "(copy)" and the next free hotkey. */
  function duplicateSlots(ids) {
    const g = grp(), list = ids.map((id) => g.slots.find((x) => x.id === id)).filter(Boolean);
    if (!list.length) return;
    const made = [];
    withUndo('Duplicated ' + (list.length === 1 ? (list[0].name || 'slot') : list.length + ' slots'), () => {
      list.forEach((orig) => {
        const c = Object.assign(LT.clone(orig), { id: LT.uid(), name: (orig.name || 'Slot') + ' (copy)', key: nextFreeKey(g) });
        g.slots.splice(g.slots.indexOf(orig) + 1, 0, c);
        made.push(c);
      });
      state.selId = made[made.length - 1].id;   // the settings window (if open) now shows the copy
    });
    const r = document.querySelector('.slot-main[data-id="' + state.selId + '"]'); if (r) r.scrollIntoView({ block: 'nearest' });
  }
  function switchGroup(id) {
    const tg = state.groups.find((x) => x.id === id); if (!tg) return;
    openGroup(tg);
    ui.picking = false; ui.picked = [];
    if (ui.queueTimer) stopQueue(true);
    save(); render();
  }
  /* Style edits go to the theme open in the theme editor (when the action came from there), otherwise to the selected slot.
     A theme is never on air, so editing one never touches Program. */
  const themeById = (id) => state.themes.find((t) => t.id === id) || null;                             // yours: editable
  const anyTheme = (id) => themeById(id) || LT.PREBUILT_THEMES.find((t) => t.id === id) || null;    // yours or ready-made
  function editingTheme() {
    const inEditor = (winDoc('theme') && actDoc === winDoc('theme')) || (ui.modal && ui.modal.type === 'theme' && modalDoc === actDoc);
    return inEditor ? themeById(ui.themeId) : null;
  }
  const styleOwner = () => editingTheme() || sel();
  function setStyle(patch, rerender, owner) {
    const o = owner || styleOwner(); if (!o) return;
    Object.assign(o.style, patch); save();
    if (rerender) render(); else updatePreview(false);
    if (o !== editingTheme()) changed();
  }
  function resetStyleSection(fn, msg) {
    const o = styleOwner(); if (!o) return;
    withUndo(msg, () => { Object.assign(o.style, fn(o.style)); });
    changed();
  }
  function readFile(input, asText) {
    return new Promise((res, rej) => {
      const f = input.files && input.files[0]; input.value = '';
      if (!f) { rej(new Error('No file')); return; }
      const r = new FileReader();
      r.onload = () => res({ file: f, data: r.result });
      r.onerror = () => rej(r.error);
      if (asText) r.readAsText(f); else r.readAsDataURL(f);
      input._lastFile = f;
    });
  }
  /* Shrink logos so storage and export stay small. */
  function shrinkImage(dataUrl, max) {
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        if (k === 1 && dataUrl.length < 400000) { res(dataUrl); return; }
        const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL('image/png'));
      };
      img.onerror = () => res(dataUrl);
      img.src = dataUrl;
    });
  }
  function parseGuests(text) {
    const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const out = [];
    lines.forEach((line, i) => {
      const sep = line.includes('\t') ? '\t' : ',';
      const cells = []; let cur = '', q = false;
      for (let j = 0; j < line.length; j++) {
        const ch = line[j];
        if (ch === '"') { if (q && line[j + 1] === '"') { cur += '"'; j++; } else q = !q; }
        else if (ch === sep && !q) { cells.push(cur); cur = ''; }
        else cur += ch;
      }
      cells.push(cur);
      const name = (cells[0] || '').trim(), title = cells.slice(1).join(sep === '\t' ? ' ' : ', ').trim();
      if (i === 0 && /^name$/i.test(name)) return;
      if (name) out.push({ name, title });
    });
    return out;
  }
  /* Inside OBS the dock's browser can't save files (no Save window, downloads are silently dropped — seen in OBS 33).
     There, Export copies the package and the user saves it with Notepad. OBS's browser names itself "OBS/<version>". */
  const inObs = () => /\bOBS\//.test(navigator.userAgent) || !!window.obsstudio;
  /* With the native plugin, Export gets a real Save window: the plugin listens on 127.0.0.1 (URL with a secret key). */
  const nativeSave = () => (window.nameplateHost && window.nameplateHost.saveUrl) || '';
  function copyText(win, text) {
    const d = win.document;
    const ta = d.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
    ta.style.position = 'fixed'; ta.style.left = '-9999px'; d.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = d.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (!ok && win.navigator.clipboard) { win.navigator.clipboard.writeText(text).catch(() => {}); ok = true; }
    return ok;
  }
  /* Save an export where the user chooses (folder + file name) with the browser's "Save as" window.
     It remembers the last folder (id 'nameplate-export'). Must be called straight from the click (user gesture),
     from the window that was clicked. Falls back to a normal download where that window isn't available. */
  async function saveExport(win, name, text) {
    if (nativeSave()) {                                          // plugin: Save window over OBS
      const r = await fetch(nativeSave() + '&name=' + encodeURIComponent(name),
        { method: 'POST', body: text, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } });
      const j = await r.json();
      if (j.cancelled) return null;
      if (!j.ok) throw new Error(j.error || 'could not save');
      return j.file || name;
    }
    const picker = win && win.showSaveFilePicker;
    if (typeof picker === 'function') {
      let handle;
      try {
        handle = await picker.call(win, { suggestedName: name, id: 'nameplate-export', startIn: 'documents',
          types: [{ description: 'Nameplate package', accept: { 'application/json': ['.nameplate', '.l3pack'] } }] });
      } catch (e) {
        if (e && e.name === 'AbortError') return null;          // the user closed the Save window
        handle = null;                                           // not allowed here → download instead
      }
      if (handle) {
        const w = await handle.createWritable(); await w.write(text); await w.close();
        return handle.name || name;
      }
    }
    download(name, text);
    return name;
  }
  function download(name, text) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = name; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function buildExport(parts, groupId) {
    const out = { format: 'l3pack', version: LT.VERSION, exportedAt: new Date().toISOString(), parts: {} };
    const strip = (style) => {
      const s = LT.clone(style);
      if (!parts.styles) Object.assign(s, LT.defaultStyle(s.template), { template: s.template });
      if (!parts.images) { s.logo = null; s.soundIn = null; s.soundName = ''; }
      return s;
    };
    if (parts.groups) {
      const groups = groupId ? state.groups.filter((g) => g.id === groupId) : state.groups;
      out.parts.groups = groups.map((g) => {
        const og = { id: g.id, name: g.name, slots: g.slots.map((s) => Object.assign(LT.clone(s), { style: strip(s.style) })) };
        if (g.archived) og.archived = true;
        return og;
      });
    }
    if (parts.fonts) out.parts.fonts = LT.clone(state.fonts);
    if (parts.styles && (state.templates || []).length) out.parts.templates = LT.clone(state.templates);   // ready-made ones ship with Nameplate
    if (parts.themes) { out.parts.themes = state.themes.map((t) => ({ id: t.id, name: t.name, style: strip(t.style) })); out.parts.posPresets = LT.clone(state.posPresets); }
    if (parts.triggers) out.parts.triggers = LT.clone(state.triggers);
    if (parts.settings) out.parts.settings = { wsUrl: state.settings.wsUrl, queue: LT.clone(state.queue) };
    return out;
  }
  function analyzeImport(d) {
    const p = d.parts || {};
    const slots = (p.groups || []).reduce((a, g) => a.concat(g.slots || []), []);
    const styles = slots.map((s) => s.style || {}).concat((p.themes || []).map((t) => t.style || {}));
    const counts = {
      groups: (p.groups || []).length, slots: slots.length, themes: (p.themes || []).length, triggers: (p.triggers || []).length,
      fonts: (p.fonts || []).length, images: styles.filter((s) => s.logo).length + styles.filter((s) => s.soundIn).length,
      templates: (p.templates || []).length
    };
    const warnings = [];
    const known = new Set(Object.keys(LT.FONTS).concat((p.fonts || []).map((f) => f.family), state.fonts.map((f) => f.family)));
    const missing = new Set();
    styles.forEach((s) => { [s.nameFont, s.titleFont].forEach((f) => { if (f && !known.has(f)) missing.add(f); }); });
    if (missing.size) warnings.push(missing.size + ' font(s) missing (' + Array.from(missing).join(', ') + ') — Inter or Space Grotesk will be used.');
    if ((p.triggers || []).length) warnings.push('Triggers use scene names; check they match your scenes.');
    return { counts, warnings };
  }
  function applyImport(d, mode) {
    const p = d.parts || {};
    snapshot();
    const fixGroup = (g) => {
      const ng = { id: LT.uid(), name: String(g.name || 'Imported'), archived: !!g.archived,
        slots: (g.slots || []).map((s) => Object.assign(mkSlot('', ''), s, { id: LT.uid(), style: LT.normalizeStyle(s.style) })) };
      return ng;
    };
    const idMap = {};
    const groups = (p.groups || []).map((g) => { const ng = fixGroup(g); idMap[g.id] = ng.id; (g.slots || []).forEach((s, i) => { idMap[s.id] = ng.slots[i].id; }); return ng; });
    groups.forEach((g) => remapPartners(g.slots, idMap));
    const triggers = (p.triggers || []).map((t) => Object.assign({}, t, { id: LT.uid(), groupId: idMap[t.groupId] || t.groupId, slotId: idMap[t.slotId] || t.slotId }));
    const themes = (p.themes || []).map((t) => ({ id: LT.uid(), name: t.name, style: LT.normalizeStyle(t.style) }));
    if (mode === 'replace') {
      if (groups.length) {
        state.groups = groups;
        if (!visibleGroups().length) groups[0].archived = false;
        openGroup(visibleGroups()[0]);
      }
      if (p.themes) state.themes = themes;
      if (p.templates) state.templates = LT.clone(p.templates);
      if (p.posPresets) state.posPresets = LT.clone(p.posPresets);
      if (p.fonts) state.fonts = LT.clone(p.fonts);
      if (p.triggers) state.triggers = triggers;
    } else {
      state.groups = state.groups.concat(groups);
      state.themes = state.themes.concat(themes);
      (p.templates || []).forEach((c) => { if (!customTpl(c.id) && !/^pb_/.test(c.id)) state.templates.push(LT.clone(c)); });
      state.posPresets = state.posPresets.concat((p.posPresets || []).map((x) => Object.assign({}, x, { id: LT.uid() })));
      (p.fonts || []).forEach((f) => { if (!state.fonts.find((x) => x.family === f.family)) state.fonts.push(f); });
      state.triggers = state.triggers.concat(triggers);
    }
    if (p.settings) { if (p.settings.wsUrl) state.settings.wsUrl = p.settings.wsUrl; if (p.settings.queue) state.queue = Object.assign(state.queue, p.settings.queue); }
    save(); render();
    toast('Imported ' + groups.length + ' group(s) and ' + themes.length + ' theme(s)', true);
  }

  /* ---------- Click handling ---------- */
  const HANDLERS = {};
  HANDLERS.click = async (e) => {
    actDoc = e.target.ownerDocument || document;
    const el = e.target.closest && e.target.closest('[data-act]'); if (!el) return;
    const act = el.dataset.act, id = el.dataset.id, v = el.dataset.v;
    const g = grp(), s = sel();
    switch (act) {
      case 'undo': undo(); break;
      case 'close-toast': ui.toast = null; ui.undo = null; renderToast(); break;
      case 'play': updatePreview(true); break;
      case 'play-in': updatePreview('in'); break;
      case 'play-out': updatePreview('out'); break;


      /* Slots */
      case 'slot':
        if (ui.picking) { ui.picked = ui.picked.includes(id) ? ui.picked.filter((x) => x !== id) : ui.picked.concat(id); render(); }
        else {
          state.selId = id; save(); render();
          const r = document.querySelector('.slot-main[data-id="' + id + '"]'); if (r) r.focus(); // keep keyboard focus (Alt+↑/↓)
        }
        break;
      case 'pick-toggle': ui.picking = !ui.picking; ui.picked = []; render(); break;
      case 'pick-all': ui.picked = ui.picked.length === g.slots.length ? [] : g.slots.map((x) => x.id); render(); break;
      case 'copy-to': copySlots(id, false); break;
      case 'slot-dup': if (s) duplicateSlots([s.id]); break;
      case 'dup-here': { const ids = ui.picked.slice(); ui.picking = false; ui.picked = []; duplicateSlots(ids); break; }
      case 'move-to': copySlots(id, true); break;
      case 'slot-add': {
        const n = mkSlot('', '', 'clean', s ? s.hide : 8, nextFreeKey(g));   // no placeholder text: empty until typed
        n.style = newSlotStyle(g, s);
        g.slots.push(n); state.selId = n.id; ui.search = ''; save(); render();
        const row = document.querySelector('.slot-main[data-id="' + n.id + '"]'); if (row) row.scrollIntoView({ block: 'nearest' });
        if (row) row.focus();   // name and title are edited in the slot's settings (gear)
        break;
      }
      case 'slot-gear': if (!ui.picking) openSettings(id); break;
      case 'settings-close': {   // Done: close, and send held edits to Program (unless "Hold my edits" is on)
        closeSettings();
        if (ui.pendingLive && live.visible && !state.settings.holdEdits) { pushLive(); render(); }
        break;
      }
      case 'slot-delete':
        if (!s) break;
        closeSettings();
        withUndo('Deleted ' + (s.name || 'slot'), () => {
          const i = g.slots.indexOf(s); g.slots.splice(i, 1);
          state.selId = g.slots[Math.min(i, g.slots.length - 1)] ? g.slots[Math.min(i, g.slots.length - 1)].id : null;
        });
        if (isLive(s.id)) hideAll();
        break;
      case 'reset-slot':
        if (!s) break;
        withUndo('Slot reset to default template and timer', () => { s.hide = 8; s.style = newSlotStyle(g, null); });
        changed(); break;
      case 'combine': {
        if (!s) break;
        const c = s.combine = Object.assign({}, comb(s));
        c.on = !c.on;
        if (c.on && !partnerOf(s)) { const first = g.slots.find((x) => x.id !== s.id); c.partnerId = first ? first.id : null; }   // start with the first other slot
        save(); render(); changed(); break;
      }
      case 'layout': if (s) { s.combine = Object.assign({}, comb(s), { layout: v }); save(); render(); changed(); } break;
      case 'reset-combine': if (s) { withUndo('Combine settings reset', () => { delete s.combine; }); changed(); } break;
      case 'show': if (s && (s.name || s.title)) showSlot(s); break;
      case 'push-live': pushLive(); render(); toast('Program updated'); break;
      case 'hide': case 'hide-all': if (ui.queueTimer) stopQueue(true); hideAll(); break;

      /* Style */
      case 'tpl': setStyle(Object.assign({ template: v }, tplColors(v)), true); break;
      case 'reset-tpl': resetStyleSection(() => Object.assign({ template: 'clean' }, LT.template('clean').colors), 'Template reset to Clean Bar'); break;
      case 'reset-colors': resetStyleSection((st) => Object.assign(LT.defaultColors(st.template), tplColors(st.template)), 'Colors reset to template defaults'); break;
      case 'reset-type': resetStyleSection(LT.defaultTypography, 'Typography reset to defaults'); break;
      case 'reset-pos': resetStyleSection(LT.defaultPosition, 'Position reset to bottom left'); break;
      case 'reset-anim': resetStyleSection(LT.defaultAnimation, 'Animation reset to defaults'); break;
      case 'reset-logo': resetStyleSection(LT.defaultLogo, 'Logo removed'); break;
      case 'reset-style-all': resetStyleSection(() => LT.defaultStyle('clean'), 'All styles for this slot reset'); break;
      case 'style-apply-all':
        if (!s) break;
        withUndo('Style applied to all ' + g.slots.length + ' slots in ' + g.name, () => { g.slots.forEach((x) => { x.style = LT.clone(s.style); }); });
        changed(); break;
      case 'theme-save':
        if (!s) break;
        askName({ title: 'Save as theme', label: 'Theme name', value: tplName(s.style.template) + ' theme', ok: 'Save' }, (name) => {
          state.themes.push({ id: LT.uid(), name, style: LT.clone(s.style) }); save(); render(); toast('Saved theme ' + name);
        }); break;
      case 'theme-apply': {
        const t = anyTheme(id); if (!t || !s) break;
        withUndo('Applied theme ' + t.name, () => { s.style = LT.normalizeStyle(LT.clone(t.style)); }); changed(); break;
      }
      case 'theme-del': {
        const t = themeById(id); if (!t) break;
        if (ui.themeId === id) closeWin('theme');
        withUndo('Deleted theme ' + t.name, () => { state.themes = state.themes.filter((x) => x.id !== id); }); break;
      }
      case 'theme-new': {
        const t = { id: LT.uid(), name: uniqueThemeName('New theme'), style: LT.defaultStyle('clean') };
        state.themes.push(t); save(); render(); openThemeEditor(t.id); break;
      }
      case 'theme-from-slot': {
        if (!s) break;
        const t = { id: LT.uid(), name: uniqueThemeName((s.name || tplName(s.style.template)) + ' theme'), style: LT.clone(s.style) };
        state.themes.push(t); save(); render(); openThemeEditor(t.id); break;
      }
      case 'theme-edit': openThemeEditor(id); break;
      case 'theme-dup': {
        const src = anyTheme(id); if (!src) break;   // copying a ready-made theme makes it yours
        const t = { id: LT.uid(), name: uniqueThemeName(src.name + ' (copy)'), style: LT.clone(src.style) };
        withUndo('Duplicated theme ' + src.name, () => { state.themes.splice(state.themes.indexOf(src) + 1, 0, t); }); break;
      }
      case 'theme-apply-sel': { const t = themeById(ui.themeId); if (t && s) applyTheme(t, [s], 'Applied theme ' + t.name + ' to slot ' + (g.slots.indexOf(s) + 1)); break; }
      case 'theme-apply-group': { const t = themeById(ui.themeId); if (t) applyTheme(t, g.slots, 'Applied theme ' + t.name + ' to all ' + g.slots.length + ' slots in ' + g.name); break; }
      case 'theme-close': closeWin('theme'); break;
      case 'tpl-new': {
        const d = LT.defaultTplDef(); const o = styleOwner();
        if (o) ['accent', 'nameBg', 'nameColor', 'titleBg', 'titleColor'].forEach((k) => { d.colors[k] = o.style[k]; });   // start from the current colors
        const c = { id: 'ct_' + LT.uid(), name: uniqueTplName('My template'), def: d };
        state.templates.push(c); save(); render(); openTplEditor(c.id); break;
      }
      case 'tpl-edit': openTplEditor(id); break;
      case 'tdef-reset-layout': case 'tdef-reset-accent': case 'tdef-reset-shape': case 'tdef-reset-text': case 'tdef-reset-colors': {
        const c = userTpl(ui.tplId); if (!c) break;
        const KEYS = { layout: ['layout', 'boxes', 'textAlign', 'logoPos', 'combinedLogo'], accent: ['accent', 'accentSize'],
          shape: ['radius', 'spacing', 'shadow', 'glass'], text: ['nameWeight', 'titleWeight', 'nameUpper', 'titleUpper', 'titleSpacing', 'nameSize', 'titleSize'], colors: ['colors'] };
        const part = act.slice('tdef-reset-'.length), def = LT.defaultTplDef();
        withUndo(part.charAt(0).toUpperCase() + part.slice(1) + ' reset to defaults', () => {
          c.def = LT.normalizeTplDef(c.def);
          KEYS[part].forEach((k) => { c.def[k] = LT.clone(def[k]); });
        });
        changed(); break;
      }
      case 'tpl-dup': {
        const src = customTpl(id); if (!src) break;
        const c = { id: 'ct_' + LT.uid(), name: uniqueTplName(src.name + ' (copy)'), def: LT.clone(src.def) };
        if (!userTpl(id)) { state.templates.push(c); save(); render(); openTplEditor(c.id); break; }   // ready-made → your editable copy
        withUndo('Duplicated template ' + src.name, () => { state.templates.splice(state.templates.indexOf(src) + 1, 0, c); }); break;
      }
      case 'tpl-del': {
        const c = userTpl(id); if (!c) break;   // ready-made templates can't be deleted
        if (ui.tplId === id) closeWin('tpl');
        let n = 0;
        withUndo('Deleted template ' + c.name, () => {
          state.templates = state.templates.filter((x) => x.id !== id);
          state.groups.forEach((gg) => gg.slots.forEach((x) => { if (x.style.template === id) { x.style.template = 'clean'; n++; } }));
          state.themes.forEach((x) => { if (x.style.template === id) x.style.template = 'clean'; });
          state.groups.forEach((gg) => gg.slots.forEach((x) => { if (x.combine && x.combine.template === id) x.combine.template = null; }));
        });
        if (n) { toast('Deleted template ' + c.name + ' — ' + n + (n === 1 ? ' slot' : ' slots') + ' now use Clean Bar', true); changed(); }
        break;
      }
      case 'tpl-use': {
        const c = userTpl(ui.tplId); if (!c || !s) break;
        setStyle(Object.assign({ template: c.id }, tplColors(c.id)), true, s); toast('Slot ' + (g.slots.indexOf(s) + 1) + ' now uses ' + c.name); break;
      }
      case 'tpl-close': {
        closeWin('tpl');
        if (ui.pendingLive && live.visible && !state.settings.holdEdits) { pushLive(); render(); }
        break;
      }
      case 'themes-manage': ui.gtab = 'themes'; openWin('general'); break;
      case 'pos-mode': setStyle({ posMode: v }, true); break;
      case 'pos': setStyle({ pos: +v }, true); break;
      case 'nudge': { const o = styleOwner(); if (!o) break; const a = el.dataset.a, max = a === 'x' ? 1920 : 1080; setStyle({ [a]: Math.max(0, Math.min(max, o.style[a] + +v)) }, true); break; }
      case 'center-x': setStyle({ x: 960 - 300 }, true); break;
      case 'pos-save': {
        const o = styleOwner(); if (!o) break;
        askName({ title: 'Save position preset', label: 'Preset name', value: 'Position ' + (state.posPresets.length + 1), ok: 'Save' }, (name) => {
          state.posPresets.push({ id: LT.uid(), name, x: o.style.x, y: o.style.y }); save(); render();
        }); break;
      }
      case 'pos-use': { const p = state.posPresets.find((x) => x.id === id); if (p) setStyle({ posMode: 'custom', x: p.x, y: p.y }, true); break; }
      case 'pos-del': state.posPresets = state.posPresets.filter((x) => x.id !== id); save(); render(); break;
      case 'logo-upload': $a('#file-logo').click(); break;
      case 'logo-remove': setStyle({ logo: null }, true); break;
      case 'sound-upload': $a('#file-sound').click(); break;
      case 'sound-remove': setStyle({ soundIn: null, soundName: '' }, true); break;
      case 'font-upload': $a('#file-font').click(); break;
      case 'font-del': {   // remove an uploaded font; slots and themes that used it go back to the standard fonts
        const fam = v; if (!state.fonts.some((f) => f.family === fam)) break;
        const fix = (st) => { if (st.nameFont === fam) st.nameFont = LT.defaultTypography().nameFont; if (st.titleFont === fam) st.titleFont = LT.defaultTypography().titleFont; };
        withUndo('Removed font ' + fam, () => {
          state.fonts = state.fonts.filter((f) => f.family !== fam);
          state.groups.forEach((g) => g.slots.forEach((x) => fix(x.style)));
          state.themes.forEach((t) => fix(t.style));
        });
        changed(); break;
      }

      /* Guests */
      case 'csv-upload': $a('#file-csv').click(); break;
      case 'csv-parse': ui.guests = parseGuests($a('#csv-text').value); render(); if (!ui.guests.length) toast('No names found in the pasted text.', false, true); break;
      case 'reset-guests': ui.guests = []; render(); toast('Guest list cleared'); break;
      case 'guests-add': {
        const tg = state.groups.find((x) => x.id === $a('#guest-group').value) || g;
        const n = ui.guests.length;
        withUndo('Added ' + n + ' guests to ' + tg.name, () => {
          ui.guests.forEach((x) => {
            const ns = mkSlot(x.name, x.title, 'clean', s ? s.hide : 8, nextFreeKey(tg));
            ns.style = newSlotStyle(tg, s);
            tg.slots.push(ns);
          });
          ui.guests = [];
        });
        break;
      }

      /* Queue */
      case 'queue-start': startQueue(); break;
      case 'queue-stop': stopQueue(); break;
      case 'reset-queue':
        withUndo('Queue settings reset', () => { state.queue = { interval: 20, loop: true }; g.slots.forEach((x) => { x.inQueue = true; }); }); break;

      /* Triggers */
      case 'trig-add': {
        const first = g.slots[0];
        state.triggers.push({ id: LT.uid(), enabled: true, scene: ui.scenes[0] || '', action: 'show', groupId: g.id, slotId: first ? first.id : null });
        save(); render(); break;
      }
      case 'trig-del': withUndo('Trigger deleted', () => { state.triggers = state.triggers.filter((t) => t.id !== id); }); break;
      case 'reset-triggers': withUndo('All triggers removed', () => { state.triggers = []; }); break;

      /* Modals */
      case 'open-general': openWin('general'); break;
      case 'donate': /* the plugin opens it in the default browser; elsewhere the link opens normally */
        if (window.nameplateHost && nameplateHost.openUrl) {
          e.preventDefault();
          fetch(nameplateHost.openUrl + '&url=' + encodeURIComponent(LT.DONATE_URL), { method: 'POST' }).catch(() => {});
        }
        break;
      case 'np-window': if (window.nameplateHost && nameplateHost.windowUrl) fetch(nameplateHost.windowUrl, { method: 'POST' }).catch(() => {}); break;
      case 'open-groups': openWin('groups'); break;
      case 'groups-close': closeWin('groups'); break;
      /* Event groups (all group actions live in the Event groups window) */
      case 'g-add-sample': {
        const ev = nextSampleEvent(), from = sel();
        const ng = { id: LT.uid(), name: uniqueGroupName(ev.name), archived: false, slots: [] };
        ng.slots = sampleSlots(ev, from ? from.hide : 8);
        withUndo('Added sample group ' + ng.name + ' (' + nSlots(ng) + ')', () => { state.groups.push(ng); openGroup(ng); });
        break;
      }
      case 'g-add': {
        const ng = { id: LT.uid(), name: uniqueGroupName('New event'), archived: false, slots: [] };
        withUndo('Added ' + ng.name, () => { state.groups.push(ng); openGroup(ng); });
        const f = actDoc.querySelector('[data-gname="' + ng.id + '"]'); if (f) { f.focus(); f.select(); }
        break;
      }
      case 'g-dup': {
        const src = state.groups.find((x) => x.id === id); if (!src) break;
        const map = {}, ng = { id: LT.uid(), name: uniqueGroupName(src.name + ' (copy)'), archived: false,
          slots: src.slots.map((x) => { const c = Object.assign(LT.clone(x), { id: LT.uid() }); map[x.id] = c.id; return c; }) };
        remapPartners(ng.slots, map);
        withUndo('Created ' + ng.name, () => { state.groups.splice(state.groups.indexOf(src) + 1, 0, ng); });
        break;
      }
      case 'g-archive': {
        const ag = state.groups.find((x) => x.id === id); if (!ag || visibleGroups().length < 2) break;
        withUndo('Archived ' + ag.name, () => { const wasOpen = ag.id === grp().id; ag.archived = true; if (wasOpen) openGroup(visibleGroups()[0]); });
        break;
      }
      case 'g-restore': {
        const ag = state.groups.find((x) => x.id === id); if (!ag) break;
        withUndo('Restored ' + ag.name, () => { ag.archived = false; });
        break;
      }
      case 'g-remove': removeGroup(state.groups.find((x) => x.id === id)); break;
      case 'g-up': moveGroup(id, -1); break;
      case 'g-down': moveGroup(id, 1); break;
      case 'g-export': openExport(id || g.id); break;
      case 'gtab': ui.gtab = v; refreshSettings(); break;
      case 'general-close': closeWin('general'); break;
      case 'open-export': openExport(null); break;
      case 'open-import': $a('#file-import').click(); break;
      case 'm-backdrop': if (e.target === el) closeModal(); break;
      case 'm-close': closeModal(); break;
      case 'm-confirm': { const m = ui.modal; closeModal(); m.onOk(); break; }
      case 'm-ok': {
        const m = ui.modal, name = ($m('#m-name').value || '').trim() || m.value;
        closeModal(); m.onOk(name); break;
      }
      case 's-save':
        state.settings.wsEnabled = $a('#s-ws').checked;
        state.settings.wsUrl = $a('#s-url').value.trim() || 'ws://127.0.0.1:4455';
        state.settings.wsPassword = $a('#s-pw').value;
        save(); connectWs(); refreshSettings(); toast('WebSocket settings saved'); break;
      case 'reset-everything':
        ui.modal = null; renderModal(); stopQueue(true); hideAll();
        withUndo('Everything reset to defaults', () => { const keep = state.settings; state = defaults(); state.settings = keep; });
        break;
      case 'exp-go': case 'exp-theme': {
        const m = ui.modal;
        (modalDoc || document).querySelectorAll('[data-exp]').forEach((c) => { m.parts[c.dataset.exp] = c.checked; });
        const ext = $m('#exp-ext').value === '.l3pack' ? '.l3pack' : '.nameplate';
        if (state.settings.exportExt !== ext) { state.settings.exportExt = ext; save(); }
        let name = ($m('#exp-name').value || 'nameplate').trim().replace(/[\\/:*?"<>|]/g, '-').replace(PACK_EXT, '') || 'nameplate';
        let data;
        if (act === 'exp-theme') {
          if (!s) break;
          data = { format: 'l3pack', version: LT.VERSION, exportedAt: new Date().toISOString(),
            parts: { themes: [{ id: LT.uid(), name: s.name + ' theme', style: s.style }], fonts: usedFonts(s.style),
              templates: userTpl(s.style.template) ? [LT.clone(userTpl(s.style.template))] : [] } };
          name += '-theme';
        } else data = buildExport(m.parts, m.groupId);
        name += ext;
        const text = JSON.stringify(data, null, 1);
        if (el.dataset.copy) {                                     // inside OBS: copy, then save with Notepad
          const okCopy = copyText(actDoc.defaultView || window, text);
          ui.modal = null; renderModal();
          toast(okCopy ? 'Copied! Paste into Notepad and Save as “' + name + '” (Save as type: All files).' : 'Could not copy — please try again.', false, !okCopy);
          break;
        }
        let saved;
        try { saved = await saveExport(actDoc.defaultView || window, name, text); } catch (e) {
          const okCopy = copyText(actDoc.defaultView || window, text);   // Save window failed: copy instead
          toast('Could not save (' + e.message + '). ' + (okCopy ? 'The package was copied — paste it into Notepad and Save as “' + name + '”.' : ''), false, true);
          break;
        }
        if (saved === null) break;                               // cancelled: keep the export dialog open
        ui.modal = null; renderModal(); toast('Exported ' + saved); break;
      }
      case 'open-paste': ui.modal = { type: 'paste' }; renderModal(); { const ta = $m('#paste-text'); if (ta) ta.focus(); } break;
      case 'paste-go': {
        let d = null;
        try { d = JSON.parse(($m('#paste-text').value || '').trim()); } catch (e) { d = null; }
        if (!d || d.format !== 'l3pack') { toast('That text is not a Nameplate package.', false, true); break; }
        const a = analyzeImport(d);
        ui.modal = { type: 'import', data: d, fileName: 'Pasted package', mode: 'merge', counts: a.counts, warnings: a.warnings, doc: modalDoc };
        renderModal(); break;
      }
      case 'imp-mode': ui.modal.mode = v; renderModal(); break;
      case 'imp-go': { const m = ui.modal; ui.modal = null; renderModal(); applyImport(m.data, m.mode); break; }
    }
  };
  /* Package files: .nameplate (v1.2+) or .l3pack (v1.1). Same JSON inside (format: 'l3pack'). */
  const PACK_EXT = /\.(nameplate|l3pack)$/i;
  function openExport(groupId) {
    const base = groupId ? (state.groups.find((g) => g.id === groupId) || {}).name : grp().name;
    ui.modal = { type: 'export', groupId, fileName: String(base || 'nameplate').replace(/\s+/g, '-'),
      parts: { groups: true, styles: true, images: true, fonts: true, themes: true, triggers: !groupId, settings: !groupId } };
    renderModal();
  }

  /* ---------- Inputs ---------- */
  HANDLERS.input = (e) => {
    actDoc = e.target.ownerDocument || document;
    const t = e.target, s = sel();
    if (t.dataset && t.dataset.tdef && t.tagName === 'INPUT' && t.type !== 'checkbox') {
      const c = userTpl(ui.tplId);
      if (c && setTplDef(c, t.dataset.tdef, t)) { updatePreview(false); changed(); }
      return;
    }
    if (t.dataset && t.dataset.tplname) {
      const c = userTpl(t.dataset.tplname);
      if (c && t.value.trim()) { c.name = t.value; save(); const h = t.ownerDocument.querySelector('.set-head h2'); if (h) h.textContent = 'Template · ' + c.name; t.ownerDocument.title = WIN.tpl.title(); }
      return;
    }
    if (t.dataset && t.dataset.tname) {
      const th = themeById(t.dataset.tname);
      if (th && t.value.trim()) {
        th.name = t.value; save();
        docs().forEach((d) => { const h = d.querySelector('.set-head h2'); if (h && d === winDoc('theme')) h.textContent = 'Theme · ' + th.name; });
        if (winDoc('theme')) winDoc('theme').title = WIN.theme.title();
      }
      return;
    }
    if (t.dataset && t.dataset.gname) {
      const gx = state.groups.find((x) => x.id === t.dataset.gname);
      if (gx && t.value.trim()) {
        gx.name = t.value; save();
        const o = document.querySelector('[data-group-sel] option[value="' + gx.id + '"]');
        if (o) o.textContent = gx.name + ' (' + nSlots(gx) + ')';
        if (gx.id === grp().id) { const l = document.querySelector('#body .slots-label'); if (l) l.textContent = 'SLOTS · ' + gx.name.toUpperCase(); }
      }
      return;
    }
    if (t.dataset.slot && s) {
      const k = t.dataset.slot;
      s[k] = k === 'hide' ? Math.max(0, +t.value || 0) : t.value;
      $all('[data-slot="' + k + '"]').forEach((o) => { if (o !== t) o.value = t.value; });   // dock footer <-> settings
      if (k === 'name') docs().forEach((d) => { const h = d.querySelector('.set-head h2'); if (h) h.firstChild.textContent = 'Slot ' + (grp().slots.indexOf(s) + 1) + (s.name ? ' · ' + s.name : ''); });
      save(); renderSlotList(); updatePreview(false); changed();
    } else if (t.dataset.style && styleOwner()) {
      const k = t.dataset.style;
      const num = ['scale', 'x', 'y', 'offX', 'offY', 'duration', 'volume', 'logoSize'].includes(k);
      const size = k === 'nameSize' || k === 'titleSize';   // empty = template size
      if (k === 'durationOut') { setStyle({ durationOut: t.value === '' ? null : Math.max(100, Math.min(3000, +t.value || 0)) || null }, false); return; }
      if (/Alpha$/.test(k)) { setStyle({ [k]: t.value === '' ? 100 : Math.max(0, Math.min(100, Math.round(+t.value) || 0)) }, false); return; }
      setStyle({ [k]: size ? (t.value === '' ? null : Math.max(6, Math.min(400, +t.value || 0)) || null) : num ? (+t.value || 0) : t.value }, false);
    } else if (t.hasAttribute('data-search')) {
      ui.search = t.value; renderSlotList();
    } else if (t.dataset.queue) {
      state.queue[t.dataset.queue] = Math.max(3, +t.value || 20); save();
      if (ui.queueTimer) startQueue();
    }
  };
  HANDLERS.change = async (e) => {
    actDoc = e.target.ownerDocument || document;
    const t = e.target, s = sel(), g = grp();
    if (t.dataset && t.dataset.gname) {
      const gx = state.groups.find((x) => x.id === t.dataset.gname);
      if (gx) { gx.name = t.value.trim() || gx.name || 'Untitled group'; if (t.value !== gx.name) t.value = gx.name; save(); renderExcept(t.ownerDocument); }
      return;
    }
    if (t.dataset && t.dataset.tdef) {
      if (t.tagName === 'SELECT' || t.type === 'checkbox') { const c = userTpl(ui.tplId); if (c && setTplDef(c, t.dataset.tdef, t)) { renderExcept(null); changed(); } }
      return;   // number / color inputs were handled while typing
    }
    if (t.dataset && t.dataset.tplname) {
      const c = userTpl(t.dataset.tplname);
      if (c) { c.name = t.value.trim() || c.name || 'Untitled template'; if (t.value !== c.name) t.value = c.name; save(); renderExcept(t.ownerDocument); }
      return;
    }
    if (t.dataset && t.dataset.tname) {
      const th = themeById(t.dataset.tname);
      if (th) { th.name = t.value.trim() || th.name || 'Untitled theme'; if (t.value !== th.name) t.value = th.name; save(); renderExcept(t.ownerDocument); }
      return;
    }
    if (t.hasAttribute('data-theme-pick')) { ui.themePick = t.value; refreshSettings(); return; }
    if (t.dataset && t.dataset.combineSep && s) { s.combine = Object.assign({}, comb(s), { [t.dataset.combineSep]: t.value }); save(); render(); changed(); return; }
    if (t.hasAttribute('data-combine-tpl') && s) { s.combine = Object.assign({}, comb(s), { template: t.value || null }); save(); render(); changed(); return; }
    if (t.hasAttribute('data-combine-partner') && s) { s.combine = Object.assign({}, comb(s), { partnerId: t.value }); save(); render(); changed(); return; }
    if (t.hasAttribute('data-pick-target')) { ui.pickTarget = t.value; const f = $('#foot'); if (f) f.innerHTML = viewFooter(); return; }
    if (t.hasAttribute('data-group-sel')) {
      if (t.value === '__archived') { t.value = grp().id; openWin('groups'); } else switchGroup(t.value);
      return;
    }
    if (t.id === 's-hold') { state.settings.holdEdits = t.checked; save(); render(); toast(t.checked ? 'Edits now wait for “Update on air”' : 'Edits go to Program right away'); return; }
    if ((t.dataset.styleSel === 'animIn' || t.dataset.styleSel === 'animOut') && t.value === 'auto' && styleOwner()) {
      // Only one side can be "Opposite of the other": the other side keeps the animation it was playing.
      const st = styleOwner().style, other = t.dataset.styleSel === 'animIn' ? 'animOut' : 'animIn';
      const keep = other === 'animOut' ? LT.outKind(st) : LT.inKind(st);
      setStyle(Object.assign({ [t.dataset.styleSel]: 'auto' }, st[other] === 'auto' ? { [other]: keep } : {}), true);
      return;
    }
    if (t.dataset.styleSel && styleOwner()) setStyle({ [t.dataset.styleSel]: t.dataset.styleSel === 'easingOut' && !t.value ? null : t.value }, true);
    else if (t.dataset.styleChk && styleOwner()) setStyle({ [t.dataset.styleChk]: t.checked }, true);
    else if (t.dataset.slotSel && s) {
      const clash = g.slots.find((x) => x.id !== s.id && x.key && x.key === t.value);
      if (clash) { clash.key = ''; toast('Hotkey ' + t.value + ' moved from ' + clash.name); }
      s.key = t.value; save(); render();
    } else if (t.dataset.queueChk) { state.queue[t.dataset.queueChk] = t.checked; save(); }
    else if (t.dataset.inq) { const f = findSlot(t.dataset.inq); if (f) { f.s.inQueue = t.checked; save(); } }
    else if (t.dataset.trigChk) { const tr = state.triggers.find((x) => x.id === t.dataset.trigChk); if (tr) { tr.enabled = t.checked; save(); } }
    else if (t.dataset.trig) {
      const tr = state.triggers.find((x) => x.id === t.dataset.trig); if (!tr) return;
      tr[t.dataset.k] = t.value;
      if (t.dataset.k === 'groupId') { const tg = state.groups.find((x) => x.id === t.value); tr.slotId = tg && tg.slots[0] ? tg.slots[0].id : null; }
      save(); render();
    } else if (t.id === 'file-logo') {
      const o = styleOwner();
      try { const r = await readFile(t); setStyle({ logo: await shrinkImage(r.data, 600) }, true, o); } catch (err) { /* cancelled */ }
    } else if (t.id === 'file-sound') {
      try {
        const r = await readFile(t);
        if (r.data.length > 1500000) { toast('That sound is too big. Use a short clip under 1 MB.', false, true); return; }
        setStyle({ soundIn: r.data, soundName: r.file.name }, true, styleOwner());
      } catch (err) { /* cancelled */ }
    } else if (t.id === 'file-font') {
      try {
        const r = await readFile(t);
        const family = r.file.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_]+/g, ' ').trim();
        state.fonts = state.fonts.filter((f) => f.family !== family).concat({ family, dataUrl: r.data });
        const o = styleOwner(); if (o) o.style.nameFont = family;
        save(); render(); changed(); toast('Font “' + family + '” added and used for names');
      } catch (err) { /* cancelled */ }
    } else if (t.id === 'file-csv') {
      try { const r = await readFile(t, true); ui.guests = parseGuests(r.data); render(); if (!ui.guests.length) toast('No names found in that file.', false, true); } catch (err) { /* cancelled */ }
    } else if (t.id === 'file-import') {
      try {
        const r = await readFile(t, true);
        const d = JSON.parse(r.data);
        if (d.format !== 'l3pack') throw new Error('not a package');
        const a = analyzeImport(d);
        ui.modal = { type: 'import', data: d, fileName: r.file.name, mode: 'merge', counts: a.counts, warnings: a.warnings };
        renderModal();
      } catch (err) { toast('That file is not a Nameplate package (.nameplate or .l3pack).', false, true); }
    }
  };
  HANDLERS.keydown = (e) => {
    actDoc = e.target.ownerDocument || document;
    const inPop = e.target.ownerDocument && e.target.ownerDocument !== document;
    if (e.key === 'Enter' && ui.modal && ui.modal.type === 'name') { e.preventDefault(); $m('[data-act="m-ok"]').click(); return; }
    if (e.key === 'Escape' && ui.modal) { if (WIN[ui.modal.type]) closeWin(ui.modal.type); else closeModal(); return; }
    if (e.key === 'Escape' && inPop) { closeWin(kindOfDoc(e.target.ownerDocument) || 'slot'); return; }
    if (ui.modal) return;
    if (e.ctrlKey && !e.shiftKey && (e.key === 'z' || e.key === 'Z') && ui.undo && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) {
      e.preventDefault(); undo(); return;                       // the dock shows no Undo button, so Ctrl+Z it is
    }
    if (e.ctrlKey && (e.key === 'h' || e.key === 'H')) { e.preventDefault(); if (ui.queueTimer) stopQueue(true); hideAll(); return; }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && e.target.dataset && e.target.dataset.gname) {
      e.preventDefault(); moveGroup(e.target.dataset.gname, e.key === 'ArrowUp' ? -1 : 1); return;
    }
    if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !ui.picking) {
      const row = document.activeElement && document.activeElement.closest && document.activeElement.closest('.slot');
      if (row) { e.preventDefault(); moveSlot(row.dataset.id, e.key === 'ArrowUp' ? -1 : 1); }
      return;
    }
    if (/^[1-9]$/.test(e.key) && (e.ctrlKey || e.altKey)) {
      const combo = (e.ctrlKey ? 'Ctrl+' : 'Alt+') + e.key;
      const slot = grp().slots.find((x) => x.key === combo);
      if (slot) { e.preventDefault(); state.selId = slot.id; showSlot(slot); }
    }
  };
  ['click', 'input', 'change', 'keydown'].forEach((t) => document.addEventListener(t, HANDLERS[t]));

  /* Native plugin: OBS Settings → Hotkeys → "Nameplate: Show slot with hotkey N" / "Nameplate: Hide" call this.
     N matches the digit of a slot's own hotkey (Ctrl+N or Alt+N) in the current group, so hotkeys stay with the slot. */
  window.nameplateNative = {
    hotkey(act, n) {
      if (act === 'hide') { if (ui.queueTimer) stopQueue(true); hideAll(); return true; }
      const slot = grp().slots.find((x) => x.key && x.key.slice(-1) === String(n));
      if (slot) { state.selId = slot.id; showSlot(slot); }
      return !!slot;
    }
  };
  window.addEventListener('nameplate-host', () => { hostButtons(); render(); });   // the plugin announces itself after load
  /* Plugin: "Open as a window" moves this page from the dock into its own window (snaps to screen edges, wide
     two-column layout) and back. Without the plugin the button stays hidden. */
  function hostButtons() {
    const b = document.querySelector('[data-act="np-window"]'), h = window.nameplateHost;
    if (!b) return;
    b.hidden = !(h && h.windowUrl);
    const t = h && h.inWindow ? 'Back to the dock' : 'Open as a window (snap it to a screen edge, more room)';
    b.title = t; b.setAttribute('aria-label', t); b.classList.toggle('on', !!(h && h.inWindow));
  }

  /* Keyboard reorder (Alt+Up/Down on a focused slot). Hotkeys stay with the slot. */
  function moveSlot(id, dir) {
    const arr = grp().slots, from = arr.findIndex((x) => x.id === id), to = from + dir;
    if (from < 0 || to < 0 || to >= arr.length) return;
    const [m] = arr.splice(from, 1); arr.splice(to, 0, m);
    save(); render();
    const r = document.querySelector('.slot-main[data-id="' + id + '"]'); if (r) r.focus();
    toast('Moved ' + (m.name || 'slot') + ' to position ' + (to + 1));
  }

  /* ---------- Re-arrange event groups (Event groups window): ↑ ↓ buttons, Alt+↑/↓, or drag ⋮⋮ ---------- */
  function moveGroupTo(fromId, toId) {        // moving down lands after the target, moving up lands before it
    const arr = state.groups, from = arr.findIndex((x) => x.id === fromId), to = arr.findIndex((x) => x.id === toId);
    if (from < 0 || to < 0 || from === to) return;
    const [m] = arr.splice(from, 1); arr.splice(to, 0, m);
    save(); render();
  }
  function moveGroup(id, dir) {
    const vis = visibleGroups(), i = vis.findIndex((x) => x.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= vis.length) return;
    moveGroupTo(id, vis[j].id);
  }
  let gDrag = null;
  const clearGMarks = (d) => d.querySelectorAll('.grp-row').forEach((r) => r.classList.remove('dragging', 'drop-before', 'drop-after'));
  const GDRAG = {
    dragstart: (e) => {
      const h = e.target.closest && e.target.closest('[data-gdrag]'); if (!h) return;
      gDrag = h.dataset.gdrag; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', gDrag);
      h.closest('.grp-row').classList.add('dragging');
    },
    dragover: (e) => {
      if (!gDrag) return;
      const row = e.target.closest && e.target.closest('.grp-row[data-gid]'); if (!row) return;
      e.preventDefault(); clearGMarks(row.ownerDocument);
      const ids = visibleGroups().map((x) => x.id), a = ids.indexOf(gDrag), b = ids.indexOf(row.dataset.gid);
      if (a !== b) row.classList.add(b > a ? 'drop-after' : 'drop-before');
    },
    drop: (e) => {
      if (!gDrag) return;
      const row = e.target.closest && e.target.closest('.grp-row[data-gid]'); if (!row) return;
      e.preventDefault(); const from = gDrag; gDrag = null; moveGroupTo(from, row.dataset.gid);
    },
    dragend: (e) => { gDrag = null; clearGMarks(e.target.ownerDocument || document); }
  };
  Object.keys(GDRAG).forEach((t) => document.addEventListener(t, GDRAG[t]));

  /* ---------- Drag to reorder ---------- */
  document.addEventListener('dragstart', (e) => {
    const row = e.target.closest && e.target.closest('.slot'); if (!row) return;
    ui.dragFrom = +row.dataset.i; row.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', row.dataset.i);
  });
  document.addEventListener('dragover', (e) => {
    const row = e.target.closest && e.target.closest('.slot'); if (!row || ui.dragFrom === null) return;
    e.preventDefault();
    document.querySelectorAll('.slot.drop-before,.slot.drop-after').forEach((r) => r.classList.remove('drop-before', 'drop-after'));
    const i = +row.dataset.i; if (i !== ui.dragFrom) row.classList.add(i > ui.dragFrom ? 'drop-after' : 'drop-before');
  });
  document.addEventListener('drop', (e) => {
    const row = e.target.closest && e.target.closest('.slot'); if (!row || ui.dragFrom === null) return;
    e.preventDefault();
    const to = +row.dataset.i, from = ui.dragFrom; ui.dragFrom = null;
    if (to === from) { render(); return; }
    const arr = grp().slots; const [m] = arr.splice(from, 1); arr.splice(to, 0, m);
    save(); render();
  });
  document.addEventListener('dragend', () => { ui.dragFrom = null; document.querySelectorAll('.slot').forEach((r) => r.classList.remove('dragging', 'drop-before', 'drop-after')); });

  /* ---------- Start ---------- */
  render();
  setStatus('off');
  connectWs();
  try { const last = JSON.parse(localStorage.getItem(LT.PROGRAM_KEY) || 'null'); if (last) program = last; } catch (e) { /* ignore */ }
  if (program.visible) {
    // The dock was reloaded while something was on air: keep it on air if the slots still exist.
    const ids = (program.slotIds || []).filter((id) => findSlot(id));
    if (ids.length) { live = { visible: true, nonce: program.nonce, groupId: program.groupId, slotIds: ids }; render(); }
    else hideAll();
  }
})();
