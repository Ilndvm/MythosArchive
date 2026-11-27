/* ---------- 9. Інтерфейс: шари (поповери, меню, діалоги, сповіщення) ---------- */
const layer = $('#layer');
let pops = [], modals = [];
function closePopovers() { pops.forEach(p => p.el.remove()); pops = []; }
function placeEl(el, x, y) {
  el.style.left = '0px'; el.style.top = '0px';
  const r = el.getBoundingClientRect(), vw = innerWidth, vh = innerHeight;
  el.style.left = clamp(x, 6, Math.max(6, vw - r.width - 6)) + 'px'; el.style.top = clamp(y, 6, Math.max(6, vh - r.height - 6)) + 'px';
}
function popover(content, o = {}) {
  if (!o.stack) closePopovers();
  const el = h('div', { class: 'pop ' + (o.cls || ''), style: o.w ? { width: o.w + 'px' } : null }, content);
  layer.append(el);
  let x = o.x, y = o.y;
  if (o.anchor) { const r = o.anchor.getBoundingClientRect(); x = o.right ? r.right - (o.w || el.offsetWidth) : r.left; y = o.up ? r.top - el.offsetHeight - 6 : r.bottom + 4; if (o.up) { requestAnimationFrame(() => { const rr = o.anchor.getBoundingClientRect(); placeEl(el, x, rr.top - el.offsetHeight - 6); }); } }
  placeEl(el, x, y); const p = { el, anchor: o.anchor || null }; pops.push(p);
  const f = el.querySelector('input,textarea,select'); if (f && o.focus !== false) setTimeout(() => f.focus(), 0);
  return p;
}
function togglePop(anchor, build, o = {}) {
  if (pops.some(p => p.anchor === anchor)) { closePopovers(); return; }
  popover(build(), Object.assign({ anchor }, o));
}
document.addEventListener('pointerdown', e => {
  if (!pops.length) return;
  if (pops.some(p => p.el.contains(e.target) || (p.anchor && p.anchor.contains(e.target)))) return;
  closePopovers();
}, true);
function menu(at, items, o = {}) {
  const box = h('div', null, items.filter(Boolean).map(it => it.sep ? h('div', { class: 'msep' }) : it.head ? h('div', { class: 'mhead' }, it.head) :
    h('button', { class: 'mi' + (it.danger ? ' danger' : ''), disabled: !!it.disabled, onclick: () => { closePopovers(); it.onclick && it.onclick(); } }, it.icon ? ic(it.icon, 15) : null, h('span', null, it.label))));
  return popover(box, Object.assign({ x: at.x, y: at.y, focus: false }, o));
}
function modal(o) {
  const close = (v) => { back.remove(); modals = modals.filter(m => m.back !== back); o.onClose && o.onClose(v); };
  const foot = o.buttons && o.buttons.length ? h('div', { class: 'mdl-f' }, o.buttons.map(b => h('button', { class: 'btn ' + (b.cls || ''), onclick: async () => { const r = b.onclick ? await b.onclick(close) : undefined; if (r !== false && !b.keep) close(b.value); } }, b.label))) : null;
  const dlg = h('div', { class: 'mdl' + (o.wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true', 'aria-label': o.title },
    h('div', { class: 'mdl-h' }, h('h2', null, o.title), ibtn('x', 'Закрити', () => close(null))), h('div', { class: 'mdl-b' }, o.body), foot);
  const back = h('div', { class: 'mdl-back', onpointerdown: e => { if (e.target === back && !o.sticky) close(null); } }, dlg);
  layer.append(back); modals.push({ back, close });
  setTimeout(() => { const f = dlg.querySelector('input:not([type=checkbox]):not([type=color]),textarea,select'); if (f && !o.noFocus) f.focus(); }, 30);
  return { close, el: dlg };
}
const confirmDlg = (msg, ok = 'Підтвердити', danger = true, title = 'Підтвердження') => new Promise(res => {
  modal({ title, body: h('p', { style: { margin: '6px 0', lineHeight: 1.55 } }, msg), onClose: v => res(v === true), buttons: [{ label: 'Скасувати', value: false }, { label: ok, cls: danger ? 'danger' : 'primary', value: true }] });
});
/* універсальна форма: [{k,label,type,value,options,suggest,hint}] -> Promise<значення | null> */
function askForm(title, fields, ok = 'Зберегти', extra) {
  return new Promise(res => {
    const els = {}; const dl = [];
    const rows = fields.map(f => {
      let inp;
      if (f.type === 'textarea') inp = h('textarea', { value: f.value || '', placeholder: f.placeholder || '', rows: f.rows || 4 });
      else if (f.type === 'select') inp = h('select', { value: f.value }, f.options.map(([v, l]) => h('option', { value: v }, l)));
      else if (f.type === 'checkbox') inp = h('input', { type: 'checkbox', checked: !!f.value });
      else if (f.type === 'color') inp = h('input', { type: 'color', value: f.value || '#8d93a1' });
      else {
        inp = h('input', { type: f.type || 'text', value: f.value == null ? '' : f.value, placeholder: f.placeholder || '', autocomplete: 'off' });
        if (f.suggest) { const id = uid('dl'); inp.setAttribute('list', id); dl.push(h('datalist', { id }, f.suggest.map(s => h('option', { value: s })))); }
        inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); submit(); } });
      }
      els[f.k] = inp;
      if (f.type === 'checkbox') return h('label', { class: 'row', style: { margin: '10px 0', cursor: 'pointer' } }, inp, h('span', null, f.label));
      return h('div', null, h('label', { class: 'lbl' }, f.label), inp, f.hint ? h('div', { class: 'small muted', style: { marginTop: '4px' } }, f.hint) : null);
    });
    const get = () => { const out = {}; fields.forEach(f => { const el = els[f.k]; out[f.k] = f.type === 'checkbox' ? el.checked : f.type === 'number' ? (el.value === '' ? '' : +el.value) : el.value; }); return out; };
    let m; const submit = () => {
      const v = get(); const miss = fields.find(f => f.required && !String(v[f.k]).trim());
      if (miss) { els[miss.k].focus(); toast(`Заповніть поле «${miss.label}»`, 'err'); return; } m.close(v);
    };
    m = modal({ title, body: h('div', null, rows, dl, extra || null), onClose: v => res(v && typeof v === 'object' ? v : null), buttons: [{ label: 'Скасувати', value: null }, { label: ok, cls: 'primary', onclick: () => { submit(); return false; } }] });
  });
}
function toast(msg, kind) {
  const t = h('div', { class: 'toast ' + (kind || '') }, msg); $('#toasts').append(t);
  setTimeout(() => { t.style.transition = 'opacity .3s'; t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, kind === 'err' ? 4200 : 2200);
}
function pickFiles(multiple, accept = 'image/*') {
  return new Promise(res => {
    const i = h('input', { type: 'file', accept, multiple: !!multiple, style: { display: 'none' } }); document.body.append(i);
    i.addEventListener('change', () => { res(Array.from(i.files || [])); i.remove(); }); i.addEventListener('cancel', () => { res([]); i.remove(); }); i.click();
  });
}
function openLightbox(ids, start = 0) {
  let i = start; const img = h('img', { alt: '' });
  const show = async () => { const u = await imgURL(ids[i]); if (u) img.src = u; };
  const close = () => { lb.remove(); document.removeEventListener('keydown', key, true); };
  const key = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } else if (e.key === 'ArrowRight' && ids.length > 1) { i = (i + 1) % ids.length; show(); } else if (e.key === 'ArrowLeft' && ids.length > 1) { i = (i - 1 + ids.length) % ids.length; show(); } };
  const lb = h('div', { id: 'lightbox', onclick: e => { if (e.target === lb) close(); } }, img,
    h('button', { class: 'ib', style: { top: '14px', right: '14px' }, title: 'Закрити', onclick: close }, ic('x', 22)),
    ids.length > 1 ? h('button', { class: 'ib', style: { left: '14px' }, title: 'Попереднє', onclick: () => { i = (i - 1 + ids.length) % ids.length; show(); } }, ic('left', 24)) : null,
    ids.length > 1 ? h('button', { class: 'ib', style: { right: '14px' }, title: 'Наступне', onclick: () => { i = (i + 1) % ids.length; show(); } }, ic('right', 24)) : null);
  document.addEventListener('keydown', key, true); document.body.append(lb); show();
}
function hydrateImgs(root) { $$('img[data-img]', root).forEach(async im => { const u = await imgURL(im.dataset.img); if (u) im.src = u; }); }
const initialsOf = name => { const w = str(name).trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w.length > 1 ? w[1][0] : '')).toUpperCase(); };
function thumbEl(e, size = 30) {
  const c = colorOf(e), t = h('div', { class: 'thumb', style: { width: size + 'px', height: size + 'px', borderColor: c, background: rgba(c, .2), color: c, fontSize: Math.round(size * .36) + 'px' } });
  const iid = mainImageId(e); if (iid) { t.append(h('img', { 'data-img': iid, alt: '' })); hydrateImgs(t); } else t.textContent = initialsOf(e.name);
  return t;
}

/* ---------- 10. Вибір, оновлення, режими ---------- */
function selectOnly(id) { S.sel = new Set([id]); S.selRel = null; selectionChanged(); }
function selectRel(id) { S.sel = new Set(); S.selRel = id; selectionChanged(); }
function clearSelection() { if (!S.sel.size && !S.selRel) { Board.dirty(); return; } S.sel = new Set(); S.selRel = null; selectionChanged(); }
function selectionChanged(light) {
  computeFocus(); Board.dirty();
  if (light) return;
  if ((S.sel.size === 1 || S.selRel) && !prefs.right && innerWidth > 900) setPanel('right', true);
  renderEditor(); markListSel(); updateButtons();
}
function touchView() { rebuildView(); Board.dirty(); updateEmpty(); }
function mutated(o = {}) { commit(); touchView(); if (o.left !== false) renderLeft(); if (o.editor !== false) renderEditor(); updateButtons(); }
function fullRefresh() { rebuildView(); Board.dirty(); renderLeft(); renderEditor(); updateEmpty(); updateBanner(); updateButtons(); }
const renderLeftSoon = debounce(() => renderLeft(true), 260);
function edited(e) { if (e) touch(e); Board.dirty(); commitSoon(); renderLeftSoon(); }
function updateButtons() {
  const p = isPlayer(); updateUndoButtons();
  $('#btn-create').disabled = p; $('#btn-settings').style.display = p ? 'none' : '';
  $('#btn-center').disabled = !(S.sel.size);
  $('#btn-hl').classList.toggle('on', !!prefs.hl); $('#btn-grid').classList.toggle('on', !!prefs.grid); $('#btn-snap').classList.toggle('on', !!prefs.snap); $('#btn-mini').classList.toggle('on', !!prefs.mini);
  $('#minimap').hidden = !prefs.mini; $('#btn-left').classList.toggle('on', prefs.left); $('#btn-right').classList.toggle('on', prefs.right);
}
function syncToggle(t, key, val) {
  const btns = $$('button', t), i = t.querySelector('i'); let on = btns.find(b => b.dataset[key] === val);
  btns.forEach(b => b.classList.toggle('on', b === on));
  requestAnimationFrame(() => { if (on && on.offsetWidth) { i.style.width = on.offsetWidth + 'px'; i.style.transform = `translateX(${on.offsetLeft - 2}px)`; } });
}
function setTheme(t) { prefs.theme = t; document.documentElement.dataset.mx = t; syncToggle($('#theme-toggle'), 'theme', t); Board.readTheme(); savePrefsSoon(); }
function setPanel(side, open) { prefs[side] = open; $('#' + side).classList.toggle('collapsed', !open); updateButtons(); savePrefsSoon(); setTimeout(Board.resize, 0); }
function setMode(m) {
  flushCommit(); closePopovers(); modals.slice().forEach(x => x.close(null)); prefs.mode = m; document.body.classList.toggle('player', m === 'player');
  S.connectFrom = null; rebuildView();
  S.sel = new Set([...S.sel].filter(id => db.entities[id] && entVisible(db.entities[id]))); if (S.selRel && !(db.rels[S.selRel] && relVisible(db.rels[S.selRel]))) S.selRel = null;
  if (m === 'player') { S.lf.status = 'active'; if (prefs.ltab !== 'ents') prefs.ltab = 'ents'; $('#q').value = ''; hideResults(); }
  computeFocus(); syncToggle($('#mode-toggle'), 'mode', m); fullRefresh(); savePrefsSoon();
  toast(m === 'player' ? 'Режим гравця: показано лише відкриту інформацію' : 'Режим Вартового: видно все');
}
function updateBanner() {
  const b = $('#banner');
  if (S.connectFrom && db.entities[S.connectFrom]) { b.hidden = false; b.replaceChildren(h('span', null, `Оберіть сутність, з якою зв'язати «${db.entities[S.connectFrom].name}»`), h('button', { class: 'btn sm', onclick: () => { S.connectFrom = null; updateBanner(); Board.dirty(); } }, 'Скасувати (Esc)')); }
  else if (isPlayer()) { b.hidden = false; b.replaceChildren(ic('users', 15), h('span', null, 'Режим гравця: лише відкрита інформація')); }
  else b.hidden = true;
}
function updateEmpty() {
  const el = $('#empty-board'); const any = ents().some(entLive);
  if (V.ents.length) { el.hidden = true; return; }
  el.hidden = false;
  if (isPlayer()) el.replaceChildren(h('div', null, h('h2', null, 'Нічого не відкрито'), h('p', null, 'Вартовий ще не відкрив гравцям жодної сутності.')));
  else el.replaceChildren(h('div', null, h('h2', null, any ? 'Тут порожньо' : 'Ваш Всесвіт чекає'),
    h('p', null, any ? 'Усі сутності архівовані або видалені. Відновіть їх у лівій панелі.' : 'Створіть першу сутність: двічі клацніть на дошці або натисніть «Створити». Тягніть від центру кола, щоб з\'єднати сутності.'),
    h('div', { class: 'row', style: { justifyContent: 'center' } }, h('button', { class: 'btn primary', onclick: e => openCreateMenu({ x: e.clientX, y: e.clientY }, null) }, ic('plus', 15), 'Створити сутність'),
      any ? null : h('button', { class: 'btn', onclick: async () => { createDemo(); mutated(); Board.fitAll(); toast('Приклад кампанії додано', 'ok'); } }, 'Завантажити приклад'))));
}
function finishConnect(a, b) {
  S.connectFrom = null; updateBanner(); if (isPlayer() || a === b) return;
  const r = addRelation(a, b, prefs.lastRelType); touchView(); commit(); selectRel(r.id); renderLeft(); toast('Зв\'язок створено', 'ok');
}
function startConnect(id) { S.connectFrom = id; updateBanner(); Board.dirty(); }

/* ---------- 11. Створення сутностей та контекстні меню ---------- */
function typeIds() { return Object.keys(db.types); }
function templatesOf(typeId) { return Object.values(db.templates).filter(t => t.type === typeId); }
function createEntity(typeId, tplId, world, name) {
  if (isPlayer()) return null;
  const c = Board.viewCenter(), spot = world ? { x: world.x, y: world.y } : freeSpot(c.x, c.y);
  const e = newEntity(typeId, tplId, spot.x, spot.y); if (name) e.name = name;
  commit(); touchView(); S.sel = new Set([e.id]); S.selRel = null; computeFocus(); renderLeft(); selectionChanged();
  if (!prefs.right) setPanel('right', true);
  const s = Board.w2s(spot.x, spot.y), sz = Board.size; if (s.x < 40 || s.y < 40 || s.x > sz.W - 40 || s.y > sz.H - 40) Board.centerOn(e.id, Board.cam.k);
  setTimeout(() => { const n = $('#right-body .ed-name'); if (n) { n.focus(); n.select(); } }, 60);
  return e;
}
function openCreateMenu(at, world, name) {
  if (isPlayer()) return;
  const items = [{ head: name ? `Створити «${name}» як…` : 'Створити сутність' }];
  typeIds().forEach(tid => {
    const t = db.types[tid], tpls = templatesOf(tid), defId = db.defTpl[tid];
    items.push({ label: t.name, icon: null, onclick: () => createEntity(tid, defId, world, name), dot: t.color });
    tpls.filter(x => x.id !== defId).forEach(x => items.push({ label: '· ' + x.name, onclick: () => createEntity(tid, x.id, world, name), sub: true }));
  });
  const box = h('div', null, items.map(it => it.head ? h('div', { class: 'mhead' }, it.head) : h('button', { class: 'mi', style: it.sub ? { paddingLeft: '30px', color: 'var(--fg2)' } : null, onclick: () => { closePopovers(); it.onclick(); } }, it.sub ? null : h('i', { class: 'dot', style: { background: it.dot } }), h('span', null, it.label))));
  popover(box, { x: at.x, y: at.y, focus: false, w: 260 });
}
function setVisibility(ids, v) { ids.forEach(id => { const e = db.entities[id]; if (e) { e.visible = v; touch(e); } }); mutated(); }
function archiveEntities(ids, on) { ids.forEach(id => { const e = db.entities[id]; if (e) { e.archived = on; if (on) e.deleted = null; touch(e); S.sel.delete(id); } }); mutated(); toast(on ? 'Переміщено в архів' : 'Відновлено', 'ok'); }
async function deleteEntities(ids) {
  ids = ids.filter(id => db.entities[id]); if (!ids.length) return;
  const nm = ids.length === 1 ? `«${db.entities[ids[0]].name}»` : `${ids.length} ${plural(ids.length, ['сутність', 'сутності', 'сутностей'])}`;
  if (!(await confirmDlg(`Перемістити ${nm} до кошика? Зв'язки збережуться, і сутність можна буде відновити.`, 'Видалити'))) return;
  ids.forEach(id => { db.entities[id].deleted = Date.now(); S.sel.delete(id); }); S.selRel = null; mutated(); toast('Переміщено до кошика. Відновити можна в лівій панелі.', 'ok');
}
async function deleteForever(ids) {
  if (!(await confirmDlg(`Остаточно видалити ${ids.length} ${plural(ids.length, ['сутність', 'сутності', 'сутностей'])} разом зі зв'язками? Цю дію можна скасувати лише через «Скасувати» одразу після видалення.`, 'Видалити назавжди'))) return;
  ids.forEach(removeEntityForever); mutated();
}
function entityMenu(at, e) {
  const ids = S.sel.has(e.id) ? [...S.sel] : [e.id], multi = ids.length > 1;
  if (isPlayer()) { menu(at, [{ label: 'Центрувати', icon: 'target', onclick: () => Board.centerOn(e.id) }, { label: 'Підсвітити мережу', icon: 'network', onclick: () => { prefs.hl = true; selectOnly(e.id); updateButtons(); } }]); return; }
  menu(at, [
    { label: 'Відкрити в редакторі', icon: 'edit', disabled: multi, onclick: () => { selectOnly(e.id); if (!prefs.right) setPanel('right', true); } },
    { label: 'Центрувати', icon: 'target', disabled: multi, onclick: () => Board.centerOn(e.id) },
    { label: 'Створити зв\'язок…', icon: 'link', disabled: multi, onclick: () => startConnect(e.id) },
    { sep: 1 },
    { label: e.visible ? 'Приховати від гравців' : 'Відкрити гравцям', icon: e.visible ? 'eyeOff' : 'eye', onclick: () => setVisibility(ids, !e.visible) },
    { label: 'Дублювати', icon: 'copy', disabled: multi, onclick: () => { const c = duplicateEntity(e.id); mutated(); selectOnly(c.id); toast('Створено копію', 'ok'); } },
    { label: 'Архівувати', icon: 'archive', onclick: () => archiveEntities(ids, true) },
    { sep: 1 }, { label: 'Видалити…', icon: 'trash', danger: true, onclick: () => deleteEntities(ids) }]);
}
function relMenu(at, r) {
  if (isPlayer()) return;
  menu(at, [{ label: 'Редагувати зв\'язок', icon: 'edit', onclick: () => { selectRel(r.id); if (!prefs.right) setPanel('right', true); } },
    { label: 'Поміняти кінці місцями', icon: 'swap', onclick: () => { [r.a, r.b] = [r.b, r.a]; if (r.dir === 'ab') r.dir = 'ba'; else if (r.dir === 'ba') r.dir = 'ab'; mutated(); } },
    { sep: 1 }, { label: 'Видалити зв\'язок', icon: 'trash', danger: true, onclick: () => { delete db.rels[r.id]; S.selRel = null; mutated(); toast('Зв\'язок видалено'); } }]);
}
function boardMenu(at, w) {
  if (isPlayer()) { menu(at, [{ label: 'Показати все', icon: 'fit', onclick: () => Board.fitAll() }, { label: 'Скинути масштаб', onclick: () => resetZoom() }]); return; }
  const items = [{ head: 'Створити тут' }];
  typeIds().forEach(tid => items.push({ label: db.types[tid].name, onclick: () => createEntity(tid, db.defTpl[tid], w) }));
  items.push({ sep: 1 }, { label: 'Показати все', icon: 'fit', onclick: () => Board.fitAll() }, { label: 'Вибрати все', onclick: selectAll }, { label: 'Скинути масштаб', onclick: resetZoom });
  menu(at, items);
}
function selectAll() { S.sel = new Set(V.ents.map(e => e.id)); S.selRel = null; selectionChanged(); }
function resetZoom() { const s = Board.size, c = Board.viewCenter(); Board.animateTo(s.W / 2 - c.x, s.H / 2 - c.y, 1); }

/* ---------- 12. Ліва панель: база сутностей, навички, теги ---------- */
function renderLeft(keepScroll) {
  const tabs = $('#ltabs'), body = $('#lbody'); const st = keepScroll ? ($('#lbody .side-body') || {}).scrollTop : 0;
  const list = isPlayer() ? [['ents', 'Сутності']] : [['ents', 'Сутності'], ['skills', 'Навички'], ['tags', 'Теги']];
  if (!list.some(t => t[0] === prefs.ltab)) prefs.ltab = 'ents';
  tabs.replaceChildren(...list.map(([k, l]) => h('button', { class: 'tab' + (prefs.ltab === k ? ' on' : ''), onclick: () => { prefs.ltab = k; savePrefsSoon(); renderLeft(); } }, l)));
  body.replaceChildren(prefs.ltab === 'ents' ? entsTab() : prefs.ltab === 'skills' ? skillsTab() : tagsTab());
  const sb = $('#lbody .side-body'); if (sb && st) sb.scrollTop = st; hydrateImgs(body); markListSel();
}
function listEntities() {
  const f = S.lf, q = norm(f.q).trim(); let arr = ents();
  arr = arr.filter(e => f.status === 'trash' ? !!e.deleted : f.status === 'archive' ? (e.archived && !e.deleted) : entLive(e));
  if (isPlayer()) arr = arr.filter(e => e.visible);
  if (f.types.size) arr = arr.filter(e => f.types.has(e.type));
  if (f.tags.size && !isPlayer()) arr = arr.filter(e => e.tags.some(t => f.tags.has(t)));
  if (q) arr = arr.filter(e => norm(e.name).includes(q) || norm(typeOf(e).name).includes(q));
  const cmp = { name: (a, b) => a.name.localeCompare(b.name, 'uk'), type: (a, b) => typeOf(a).name.localeCompare(typeOf(b).name, 'uk') || a.name.localeCompare(b.name, 'uk'), created: (a, b) => b.created - a.created, updated: (a, b) => b.updated - a.updated }[f.sort];
  return arr.sort(cmp);
}
function entsTab() {
  const f = S.lf, p = isPlayer();
  const rerender = () => { f.limit = 300; renderLeft(); };
  const search = h('input', { type: 'search', placeholder: 'Фільтр за назвою…', value: f.q, oninput: e => { f.q = e.target.value; f.limit = 300; refreshEntList(); } });
  const head = h('div', { class: 'lhead' },
    h('div', { class: 'row' }, h('div', { class: 'grow' }, search), p ? null : h('button', { class: 'btn primary sm', title: 'Створити сутність', onclick: e => openCreateMenu({ x: e.clientX, y: e.clientY + 12 }, null) }, ic('plus', 14), 'Нова')),
    h('div', { class: 'chips' }, typeIds().map(tid => { const t = db.types[tid]; return h('button', { class: 'chip' + (f.types.has(tid) ? ' on' : ''), title: t.plural, onclick: () => { f.types.has(tid) ? f.types.delete(tid) : f.types.add(tid); rerender(); } }, h('i', { class: 'dot', style: { background: t.color } }), t.name.split(' / ')[0]); })),
    h('div', { class: 'row' },
      p ? null : h('select', { 'aria-label': 'Статус', value: f.status, onchange: e => { f.status = e.target.value; rerender(); } }, [['active', 'Активні'], ['archive', 'Архів'], ['trash', 'Кошик']].map(([v, l]) => h('option', { value: v }, l))),
      h('select', { 'aria-label': 'Сортування', value: f.sort, onchange: e => { f.sort = e.target.value; rerender(); } }, [['name', 'За назвою'], ['type', 'За типом'], ['created', 'Нові спочатку'], ['updated', 'Остання зміна']].map(([v, l]) => h('option', { value: v }, l))),
      p ? null : h('button', { class: 'btn sm' + (f.tags.size ? ' primary' : ''), title: 'Фільтр за тегами', onclick: ev => togglePop(ev.currentTarget, tagFilterPop) }, ic('tag', 14), f.tags.size || '')));
  const listBox = h('div', { class: 'side-body', id: 'entlist' });
  const wrap = h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } }, head, listBox);
  setTimeout(refreshEntList, 0); refreshEntList(listBox);
  return wrap;
}
function tagFilterPop() {
  const f = S.lf, box = h('div', { style: { width: '220px' } }, h('div', { class: 'mhead' }, 'Фільтр за тегами'));
  const tags = Object.values(db.tags); if (!tags.length) box.append(h('div', { class: 'empty small' }, 'Тегів ще немає. Створіть їх у вкладці «Теги».'));
  tags.forEach(t => box.append(h('label', { class: 'mi', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: f.tags.has(t.id), onchange: ev => { ev.target.checked ? f.tags.add(t.id) : f.tags.delete(t.id); f.limit = 300; refreshEntList(); const b = $$('#lbody .btn.sm').pop(); if (b) b.classList.toggle('primary', f.tags.size > 0); } }), h('i', { class: 'dot', style: { background: t.color } }), t.name)));
  if (f.tags.size) box.append(h('div', { class: 'msep' }), h('button', { class: 'mi', onclick: () => { f.tags.clear(); closePopovers(); renderLeft(); } }, 'Скинути фільтр'));
  return box;
}
function refreshEntList(box) {
  box = box && box.nodeType ? box : $('#entlist'); if (!box) return;
  const f = S.lf, arr = listEntities(); const active = f.status === 'active' && (f.q.trim() || f.types.size || f.tags.size);
  S.filterIds = active ? new Set(arr.map(e => e.id)) : null; Board.dirty();
  box.replaceChildren();
  box.append(h('div', { class: 'groupt' }, h('span', null, `${arr.length} ${plural(arr.length, ['сутність', 'сутності', 'сутностей'])}`), f.status === 'trash' && arr.length ? h('button', { class: 'btn sm danger', onclick: () => deleteForever(arr.map(e => e.id)) }, 'Очистити кошик') : null));
  if (!arr.length) box.append(h('div', { class: 'empty' }, f.status === 'trash' ? 'Кошик порожній.' : f.status === 'archive' ? 'Архів порожній.' : (f.q || f.types.size || f.tags.size) ? 'За цими умовами нічого не знайдено.' : isPlayer() ? 'Гравцям поки нічого не відкрито.' : 'Ще немає сутностей. Натисніть «Нова» або двічі клацніть на дошці.'));
  arr.slice(0, f.limit).forEach(e => box.append(entItem(e)));
  if (arr.length > f.limit) box.append(h('div', { class: 'pad' }, h('button', { class: 'btn', style: { width: '100%', justifyContent: 'center' }, onclick: () => { f.limit += 300; refreshEntList(); } }, `Показати ще (${arr.length - f.limit})`)));
  hydrateImgs(box); markListSel();
}
function entItem(e) {
  const f = S.lf, p = isPlayer();
  const acts = p ? null : h('div', { class: 'acts' },
    f.status === 'active' ? [ibtn(e.visible ? 'eye' : 'eyeOff', e.visible ? 'Приховати від гравців' : 'Відкрити гравцям', ev => { ev.stopPropagation(); setVisibility([e.id], !e.visible); }, 'sm'),
      ibtn('more', 'Дії', ev => { ev.stopPropagation(); const r = ev.currentTarget.getBoundingClientRect(); entityMenu({ x: r.left - 120, y: r.bottom }, e); }, 'sm')]
      : [ibtn('restore', 'Відновити', ev => { ev.stopPropagation(); e.deleted = null; e.archived = false; touch(e); mutated(); toast('Відновлено', 'ok'); }, 'sm'),
        f.status === 'trash' ? ibtn('trash', 'Видалити назавжди', ev => { ev.stopPropagation(); deleteForever([e.id]); }, 'sm danger') : null]);
  const item = h('div', { class: 'item' + (!p && !e.visible ? ' hid' : ''), 'data-id': e.id, tabindex: 0, onclick: () => { selectOnly(e.id); if (V.entSet.has(e.id)) Board.centerOn(e.id); }, onkeydown: ev => { if (ev.key === 'Enter') item.click(); } },
    thumbEl(e, 30), h('div', { class: 't' }, h('b', null, e.name || 'Без назви'), h('span', null, typeOf(e).name + (p ? '' : e.tags.length ? ' · ' + e.tags.map(t => (db.tags[t] || {}).name).filter(Boolean).join(', ') : ''))), acts);
  return item;
}
function markListSel() { $$('#lbody .item[data-id]').forEach(n => n.classList.toggle('sel', S.sel.has(n.dataset.id))); }

/* навички: глобальна бібліотека */
function skillsTab() {
  const f = S.sf;
  const search = h('input', { type: 'search', placeholder: 'Пошук навичок…', value: f.q, oninput: ev => { f.q = ev.target.value; fill(); } });
  const catSel = h('select', { value: f.cat, 'aria-label': 'Категорія', onchange: ev => { f.cat = ev.target.value; fill(); } }, h('option', { value: '' }, 'Усі категорії'), db.skillCats.map(c => h('option', { value: c }, c)), h('option', { value: '__none' }, 'Без категорії'));
  const head = h('div', { class: 'lhead' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, search), h('button', { class: 'btn primary sm', onclick: () => editSkill(null) }, ic('plus', 14), 'Навичка')),
    h('div', { class: 'row' }, h('div', { class: 'grow' }, catSel), h('button', { class: 'btn sm', onclick: manageCats }, 'Категорії')));
  const box = h('div', { class: 'side-body' });
  function fill() {
    const q = norm(f.q).trim(); box.replaceChildren();
    const arr = Object.values(db.skills).filter(s => (!q || norm(s.name + ' ' + s.spec + ' ' + s.en + ' ' + s.cat).includes(q)) && (!f.cat || (f.cat === '__none' ? !s.cat : s.cat === f.cat)));
    box.append(h('div', { class: 'groupt' }, h('span', null, `${arr.length} ${plural(arr.length, ['навичка', 'навички', 'навичок'])}`)));
    const cats = [...db.skillCats, '']; cats.forEach(c => {
      const g = arr.filter(s => (s.cat || '') === c).sort((a, b) => skName(a).localeCompare(skName(b), 'uk')); if (!g.length) return;
      box.append(h('div', { class: 'groupt' }, c || 'Без категорії'));
      g.forEach(s => box.append(h('div', { class: 'item', title: s.desc || '', onclick: () => editSkill(s.id) }, h('div', { class: 't' }, h('b', null, skName(s)), h('span', null, `Базово ${s.def}%${s.custom ? ' · власна' : ''}`)),
        h('div', { class: 'acts', style: { opacity: 1 } }, ibtn('plus', 'Додати до сутностей…', ev => { ev.stopPropagation(); bulkAddSkill(s.id); }, 'sm'), ibtn('trash', 'Видалити з бібліотеки', ev => { ev.stopPropagation(); deleteSkill(s.id); }, 'sm danger')))));
    });
    if (!arr.length) box.append(h('div', { class: 'empty' }, 'Нічого не знайдено. Створіть власну навичку кнопкою «Навичка».'));
  }
  fill(); return h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } }, head, box);
}
async function editSkill(id, preset) {
  const s = id ? db.skills[id] : { name: preset || '', spec: '', cat: '', def: 0, base: 0, desc: '', en: '' };
  const v = await askForm(id ? 'Редагувати навичку' : 'Нова власна навичка', [
    { k: 'name', label: 'Назва', value: s.name, required: true }, { k: 'spec', label: 'Спеціалізація', value: s.spec, placeholder: 'наприклад: Фотографія' },
    { k: 'cat', label: 'Категорія', value: s.cat, suggest: db.skillCats }, { k: 'def', label: 'Значення за замовчуванням, %', type: 'number', value: s.def },
    { k: 'base', label: 'Базове значення за правилами', type: 'number', value: s.base }, { k: 'en', label: 'Англійська назва (для пошуку)', value: s.en }, { k: 'desc', label: 'Опис', type: 'textarea', value: s.desc, rows: 3 }]);
  if (!v) return null;
  const rec = id ? s : { id: uid('sk'), custom: true };
  Object.assign(rec, { name: v.name.trim(), spec: v.spec.trim(), cat: v.cat.trim(), def: Number(v.def) || 0, base: Number(v.base) || 0, en: v.en.trim(), desc: v.desc });
  db.skills[rec.id] = rec; if (rec.cat && !db.skillCats.includes(rec.cat)) db.skillCats.push(rec.cat);
  ents().forEach(e => e.skills.forEach(k => { if (k.skillId === rec.id) k.n = skName(rec); }));
  commit(); renderLeft(); renderEditor(); return rec;
}
async function deleteSkill(id) {
  const s = db.skills[id], used = ents().filter(e => e.skills.some(k => k.skillId === id)).length;
  if (!(await confirmDlg(`Видалити навичку «${skName(s)}» з бібліотеки?${used ? ` Вона використовується у ${used} ${plural(used, ['сутності', 'сутностях', 'сутностях'])}: там вона залишиться зі збереженою назвою.` : ''}`, 'Видалити'))) return;
  delete db.skills[id]; commit(); renderLeft(); renderEditor(); toast('Навичку видалено з бібліотеки');
}
function manageCats() {
  const body = h('div'); const draw = () => {
    body.replaceChildren(...db.skillCats.map((c, i) => h('div', { class: 'row', style: { margin: '6px 0' } }, h('input', { value: c, onchange: ev => { const nv = ev.target.value.trim(); if (!nv || db.skillCats.includes(nv)) { ev.target.value = c; return; } Object.values(db.skills).forEach(s => { if (s.cat === c) s.cat = nv; }); db.skillCats[i] = nv; commit(); draw(); renderLeft(); } }),
      ibtn('trash', 'Видалити категорію', () => { Object.values(db.skills).forEach(s => { if (s.cat === c) s.cat = ''; }); db.skillCats.splice(i, 1); commit(); draw(); renderLeft(); }, 'danger'))),
      h('div', { class: 'row', style: { marginTop: '12px' } }, h('input', { id: 'newcat', placeholder: 'Нова категорія' }), h('button', { class: 'btn primary', onclick: () => { const i = $('#newcat'), v = i.value.trim(); if (v && !db.skillCats.includes(v)) { db.skillCats.push(v); commit(); draw(); renderLeft(); } } }, 'Додати')));
  }; draw(); modal({ title: 'Категорії навичок', body, buttons: [{ label: 'Готово', cls: 'primary' }] });
}
function bulkAddSkill(skillId) {
  const s = db.skills[skillId]; const cand = ents().filter(e => entLive(e) && e.sections.some(x => x.k === 'skills'));
  const chosen = new Set(); const body = h('div'); const q = h('input', { type: 'search', placeholder: 'Пошук сутностей…' }); const list = h('div', { style: { maxHeight: '320px', overflow: 'auto', marginTop: '8px' } });
  const fill = () => { const t = norm(q.value).trim(); list.replaceChildren(...cand.filter(e => !t || norm(e.name).includes(t)).sort((a, b) => a.name.localeCompare(b.name, 'uk')).map(e => { const has = e.skills.some(k => k.skillId === skillId);
    return h('label', { class: 'item', style: { cursor: has ? 'default' : 'pointer', opacity: has ? .5 : 1 } }, h('input', { type: 'checkbox', disabled: has, checked: has || chosen.has(e.id), onchange: ev => { ev.target.checked ? chosen.add(e.id) : chosen.delete(e.id); } }), thumbEl(e, 26), h('div', { class: 't' }, h('b', null, e.name), h('span', null, has ? 'Вже має цю навичку' : typeOf(e).name))); })); if (!cand.length) list.append(h('div', { class: 'empty' }, 'Немає сутностей з розділом навичок.')); hydrateImgs(list); };
  q.addEventListener('input', fill); fill(); body.append(h('p', { class: 'muted', style: { margin: '2px 0' } }, `Додати навичку «${skName(s)}» до вибраних сутностей.`), q, list);
  modal({ title: 'Додати навичку до сутностей', body, buttons: [{ label: 'Скасувати' }, { label: 'Додати', cls: 'primary', onclick: () => { chosen.forEach(id => addSkillToEntity(db.entities[id], s)); commit(); renderEditor(); toast(`Навичку додано: ${chosen.size}`, 'ok'); } }] });
}
function addSkillToEntity(e, s, secId) {
  const sec = secId || (e.sections.find(x => x.k === 'skills') || {}).id; if (!sec || e.skills.some(k => k.skillId === s.id)) return false;
  e.skills.push({ id: uid('k'), sec, skillId: s.id, n: skName(s), value: s.def, pv: e.type === 'investigator' }); touch(e); return true;
}

/* теги */
function tagsTab() {
  const box = h('div', { class: 'side-body' }); const draw = () => {
    box.replaceChildren(h('div', { class: 'pad' }, h('div', { class: 'row' }, h('input', { id: 'newtag', placeholder: 'Новий тег…', onkeydown: ev => { if (ev.key === 'Enter') add(); } }), h('button', { class: 'btn primary', onclick: add }, 'Додати')),
      h('p', { class: 'small muted', style: { margin: '8px 0 0' } }, 'Теги допомагають шукати й фільтрувати. Вони не впливають на видимість для гравців, а в режимі гравця не показуються.')),
      ...Object.values(db.tags).sort((a, b) => a.name.localeCompare(b.name, 'uk')).map(t => { const n = ents().filter(e => e.tags.includes(t.id)).length;
        return h('div', { class: 'item', style: { cursor: 'default' } }, h('input', { type: 'color', value: t.color, title: 'Колір тега', onchange: ev => { t.color = ev.target.value; commit(); renderEditor(); } }),
          h('input', { value: t.name, 'aria-label': 'Назва тега', onchange: ev => { const v = ev.target.value.trim(); if (v) { t.name = v; commit(); renderEditor(); } else ev.target.value = t.name; } }),
          h('button', { class: 'chip', title: 'Показати сутності з цим тегом', onclick: () => { S.lf.tags = new Set([t.id]); S.lf.status = 'active'; prefs.ltab = 'ents'; renderLeft(); } }, n),
          ibtn('trash', 'Видалити тег', async () => { if (n && !(await confirmDlg(`Тег «${t.name}» призначено ${n} ${plural(n, ['сутності', 'сутностям', 'сутностям'])}. Видалити його?`, 'Видалити'))) return; delete db.tags[t.id]; ents().forEach(e => { e.tags = e.tags.filter(x => x !== t.id); }); S.lf.tags.delete(t.id); commit(); draw(); renderEditor(); }, 'sm danger')); }));
  };
  const add = () => { const i = $('#newtag'), v = i.value.trim(); if (!v) return; if (Object.values(db.tags).some(t => t.name.toLowerCase() === v.toLowerCase())) { toast('Такий тег уже є', 'err'); return; } const id = uid('tg'); db.tags[id] = { id, name: v, color: '#b8935a' }; commit(); draw(); };
  draw(); return box;
}
