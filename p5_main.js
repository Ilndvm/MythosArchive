/* ---------- 14. Глобальний пошук ---------- */
let resIdx = 0, resList = [];
function hideResults() { const r = $('#results'); if (r) r.hidden = true; }
function searchAll(qraw) {
  const q = norm(qraw).trim(); if (!q) return [];
  const p = isPlayer(), out = [];
  const rels = Object.values(db.rels);
  for (const e of ents()) {
    if (!entLive(e) || (p && !e.visible)) continue;
    let score = 0, where = '', snip = '';
    const nm = norm(e.name);
    if (nm.startsWith(q)) { score = 100; where = 'Назва'; } else if (nm.includes(q)) { score = 80; where = 'Назва'; }
    const test = (txt, label, sc) => { if (score >= sc) return; const t = norm(txt); const i = t.indexOf(q); if (i < 0) return; score = sc; where = label; snip = txt.slice(Math.max(0, i - 25), i + 60).replace(/\s+/g, ' '); };
    if (!score && norm(typeOf(e).name).includes(q)) { score = 30; where = 'Тип'; }
    if (!p) e.tags.forEach(t => db.tags[t] && test(db.tags[t].name, 'Тег: ' + db.tags[t].name, 60));
    e.fields.forEach(f => { if (p && !f.pv) return; if (f.type === 'boolean' || f.type === 'image') return; test(norm(f.label).includes(q) && !score ? f.label : (f.type === 'richtext' ? htmlToText(f.value) : Array.isArray(f.value) ? f.value.join(', ') : str(f.value)), f.label, 50); });
    e.stats.forEach(s => { if (p && !s.pv) return; if (norm(s.abbr + ' ' + s.name).includes(q) && !score) { score = 40; where = 'Показник: ' + s.abbr; snip = s.value; } });
    e.skills.forEach(k => { if (p && !k.pv) return; const l = db.skills[k.skillId], n = l ? skName(l) : k.n; if (norm(n).includes(q) && score < 55) { score = 55; where = 'Навичка: ' + n; snip = k.value + '%'; } });
    for (const r of rels) { if (r.a !== e.id && r.b !== e.id) continue; if (p && !relVisible(r)) continue; if (score < 45 && norm(relName(r) + (!p || r.dpv ? ' ' + r.desc : '')).includes(q)) { score = 45; where = 'Зв\'язок: ' + relName(r); snip = ''; } }
    if (score) { if (!snip) snip = e.fields.find(f => (!p || f.pv) && f.type === 'longtext' && f.value) ? str(e.fields.find(f => (!p || f.pv) && f.type === 'longtext' && f.value).value).slice(0, 70) : ''; out.push({ e, score, where, snip }); }
  }
  return out.sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name, 'uk')).slice(0, 40);
}
function renderResults() {
  const box = $('#results'), q = $('#q').value;
  if (!q.trim()) { box.hidden = true; return; }
  resList = searchAll(q); resIdx = 0; box.hidden = false; box.replaceChildren();
  if (!resList.length) { box.append(h('div', { class: 'res-empty' }, 'Нічого не знайдено')); if (!isPlayer()) box.append(h('button', { class: 'mi', onclick: () => { hideResults(); openCreateMenu({ x: innerWidth / 2 - 130, y: 80 }, null, q.trim()); } }, ic('plus', 15), `Створити сутність «${q.trim()}»`)); return; }
  resList.forEach((r, i) => box.append(h('div', { class: 'res' + (i === 0 ? ' on' : ''), onmouseenter: () => setResIdx(i), onclick: () => chooseResult(r) }, thumbEl(r.e, 30),
    h('div', { class: 't' }, h('b', null, r.e.name), h('span', null, `${typeOf(r.e).name}${r.where && r.where !== 'Назва' ? ' · ' + r.where : ''}${r.snip ? ': ' + r.snip : ''}`)))));
  if (!isPlayer()) box.append(h('div', { class: 'msep' }), h('button', { class: 'mi', onclick: () => { hideResults(); openCreateMenu({ x: innerWidth / 2 - 130, y: 80 }, null, q.trim()); } }, ic('plus', 15), `Створити сутність «${q.trim()}»`));
}
function setResIdx(i) { resIdx = i; $$('#results .res').forEach((n, j) => n.classList.toggle('on', j === i)); const n = $$('#results .res')[i]; if (n) n.scrollIntoView({ block: 'nearest' }); }
function chooseResult(r) {
  hideResults(); $('#q').blur(); selectOnly(r.e.id); if (!prefs.right) setPanel('right', true); Board.centerOn(r.e.id, Math.max(Board.cam.k, 1));
}

/* ---------- 15. Імпорт, експорт, резервні копії ---------- */
async function exportData(withImages = true) {
  flushCommit(); const out = { app: 'mythos-archive', version: 1, exported: new Date().toISOString(), data: deep(db), images: {} };
  if (withImages) for (const id of usedImageIds()) { const b = await getBlob(id); if (b) { try { out.images[id] = await blobToDataURL(b); } catch (_) { } } }
  return out;
}
function downloadJSON(obj, name) {
  const blob = new Blob([JSON.stringify(obj)], { type: 'application/json' }), url = URL.createObjectURL(blob);
  const a = h('a', { href: url, download: name, style: { display: 'none' } }); document.body.append(a); a.click(); setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 1500);
}
const stamp = () => new Date().toISOString().slice(0, 16).replace(/[T:]/g, '-');
async function doExport() { try { const o = await exportData(true); downloadJSON(o, `arkhiv-mifiv-${stamp()}.json`); toast('Експорт створено. Перевірте завантаження браузера.', 'ok'); } catch (e) { toast('Не вдалося створити експорт: ' + e.message, 'err'); } }
function parseBackup(text) {
  let o; try { o = JSON.parse(text); } catch (_) { throw new Error('Файл не є коректним JSON.'); }
  if (!isObj(o)) throw new Error('Невірна структура файлу.');
  const raw = isObj(o.data) && o.app === 'mythos-archive' ? o.data : o; if (!isObj(raw.entities)) throw new Error('У файлі немає розділу «entities». Це не резервна копія Архіву Міфів.');
  const rep = { bad: 0 }; const nd = normalizeDb(raw, rep); return { db: nd, images: isObj(o.images) ? o.images : {}, rep, version: o.version || 0 };
}
async function importImages(map, ids) { let n = 0; for (const id of ids) { const u = map[id]; if (typeof u !== 'string') continue; const b = dataURLToBlob(u); if (!b) continue; await IDB.put('images', b, id); imgUrls.delete(id); imgEls.delete(id); n++; } return n; }
async function importFlow() {
  const f = (await pickFiles(false, '.json,application/json'))[0]; if (!f) return;
  let parsed; try { parsed = parseBackup(await f.text()); } catch (e) { toast(e.message, 'err'); return; }
  const inc = parsed.db, ne = Object.keys(inc.entities).length, nr = Object.keys(inc.rels).length, dup = Object.keys(inc.entities).filter(id => db.entities[id]).length;
  const mode = h('select', { id: 'impmode' }, h('option', { value: 'merge' }, `Об'єднати: додати нове, наявне не чіпати`), h('option', { value: 'update' }, `Об'єднати й оновити наявні сутності з файлу`), h('option', { value: 'replace' }, 'Замінити всю базу даними з файлу'));
  const body = h('div', null, h('p', { style: { margin: '4px 0 10px', lineHeight: 1.55 } }, `У файлі: ${ne} ${plural(ne, ['сутність', 'сутності', 'сутностей'])}, ${nr} ${plural(nr, ['зв\'язок', 'зв\'язки', 'зв\'язків'])}, ${Object.keys(inc.skills).length} навичок.`,
    dup ? ` З них ${dup} вже є у вашій базі (збіг за ідентифікатором).` : '', parsed.rep.bad ? ` Пропущено пошкоджених записів: ${parsed.rep.bad}.` : ''), h('label', { class: 'lbl' }, 'Режим імпорту'), mode,
    h('p', { class: 'small muted' }, 'Перед будь-яким імпортом автоматично створюється резервна копія поточної бази. Дубльованих сутностей не виникає: збіги визначаються за ідентифікатором.'));
  modal({ title: 'Імпорт даних', body, buttons: [{ label: 'Скасувати' }, { label: 'Імпортувати', cls: 'primary', onclick: async () => { try { await runImport(inc, parsed.images, mode.value); } catch (e) { console.error(e); toast('Помилка імпорту: ' + e.message, 'err'); } } }] });
}
async function runImport(inc, images, mode) {
  flushCommit(); await makeBackup('Перед імпортом');
  if (mode === 'replace') { db = inc; await importImages(images, Object.keys(images)); S.sel = new Set(); S.selRel = null; }
  else {
    let add = 0, upd = 0, skip = 0;
    for (const [id, e] of Object.entries(inc.entities)) {
      if (db.entities[id]) { if (mode === 'update') { db.entities[id] = e; db.pos[id] = inc.pos[id] || db.pos[id]; upd++; } else skip++; continue; }
      db.entities[id] = e; db.pos[id] = inc.pos[id]; add++;
    }
    for (const [id, r] of Object.entries(inc.rels)) if (!db.rels[id] && db.entities[r.a] && db.entities[r.b]) db.rels[id] = r;
    for (const k of ['skills', 'tags', 'relTypes', 'templates']) for (const [id, v] of Object.entries(inc[k])) if (!db[k][id]) db[k][id] = v;
    inc.skillCats.forEach(c => { if (!db.skillCats.includes(c)) db.skillCats.push(c); });
    for (const [id, v] of Object.entries(inc.types)) if (!db.types[id]) db.types[id] = v;
    await importImages(images, Array.from(usedImageIds(inc)));
    toast(`Імпортовано: нових ${add}, оновлено ${upd}, пропущено наявних ${skip}`, 'ok');
  }
  seedDefaults(db); histReset(); H.undo.push(JSON.stringify(emptyDb())); H.undo.pop(); await saveNow(); modals.slice().forEach(m => m.close(null)); fullRefresh(); setTimeout(() => Board.fitAll(), 50);
  if (mode === 'replace') toast('Базу замінено', 'ok');
}
async function makeBackup(label) {
  const o = await exportData(false); const rec = { id: Date.now(), label: label || 'Резервна копія', at: Date.now(), n: Object.keys(db.entities).length, json: JSON.stringify(o.data) };
  await IDB.put('backups', rec); const all = (await IDB.all('backups')).sort((a, b) => b.at - a.at); for (const r of all.slice(12)) await IDB.del('backups', r.id); return rec;
}
async function restoreBackup(rec) {
  flushCommit(); await makeBackup('Перед відновленням');
  const nd = normalizeDb(JSON.parse(rec.json)); db = nd; S.sel = new Set(); S.selRel = null; histReset(); await saveNow(); fullRefresh(); setTimeout(() => Board.fitAll(), 50);
  toast('Копію відновлено. Зображення збережені окремо й підтягнуті автоматично.', 'ok');
}

/* ---------- 16. Налаштування ---------- */
function openSettings() {
  if (isPlayer()) return; closePopovers();
  let tab = 'view'; const body = h('div'); const nav = h('nav'); const pane = h('div', { style: { minWidth: 0 } });
  const TABS = [['view', 'Вигляд і дошка'], ['rel', 'Типи зв\'язків'], ['types', 'Типи сутностей'], ['tpl', 'Шаблони'], ['data', 'Дані'], ['keys', 'Гарячі клавіші']];
  const draw = () => { nav.replaceChildren(...TABS.map(([k, l]) => h('button', { class: tab === k ? 'on' : '', onclick: () => { tab = k; draw(); } }, l))); pane.replaceChildren(({ view: setView, rel: setRel, types: setTypes, tpl: setTpl, data: setData, keys: setKeys })[tab](draw)); hydrateIcons(pane); };
  body.append(h('div', { class: 'settings' }, nav, pane)); draw();
  modal({ title: 'Налаштування', body, wide: true, buttons: [{ label: 'Закрити', cls: 'primary' }], noFocus: true, onClose: () => { renderLeft(); renderEditor(); } });
}
const setRow = (t, sub, ctl) => h('div', { class: 'setrow' }, h('div', null, h('div', null, t), sub ? h('small', null, sub) : null), ctl);
function swt(key, after) { return h('input', { type: 'checkbox', checked: !!prefs[key], onchange: ev => { prefs[key] = ev.target.checked; if (after) after(); updateButtons(); Board.dirty(); savePrefsSoon(); } }); }
function setView() {
  return h('div', null,
    setRow('Тема', 'Темна або світла', h('select', { value: prefs.theme, onchange: ev => setTheme(ev.target.value) }, h('option', { value: 'dark' }, 'Темна'), h('option', { value: 'light' }, 'Світла'))),
    setRow('Сітка на дошці', null, swt('grid')), setRow('Прилипання до сітки', 'Під час перетягування сутності (Alt вимикає)', swt('snap')), setRow('Мінікарта', null, swt('mini')),
    setRow('Підсвічування мережі', 'Показувати мережу зв\'язків вибраної сутності', swt('hl', () => { computeFocus(); })),
    setRow('Глибина підсвічування', '0 = вся мережа, 1 = лише безпосередні зв\'язки', h('select', { value: String(prefs.depth), onchange: ev => { prefs.depth = +ev.target.value; computeFocus(); Board.dirty(); savePrefsSoon(); } }, [[0, 'Уся мережа'], [1, '1 рівень'], [2, '2 рівні'], [3, '3 рівні']].map(([v, l]) => h('option', { value: v }, l)))),
    setRow('Підсвічувати лише тип зв\'язку', 'Обмежити обхід одним типом', h('select', { value: prefs.hlType, onchange: ev => { prefs.hlType = ev.target.value; computeFocus(); Board.dirty(); savePrefsSoon(); } }, h('option', { value: '' }, 'Усі типи'), Object.values(db.relTypes).map(t => h('option', { value: t.id }, t.name)))),
    setRow('Назви зв\'язків на дошці', 'Коли показувати назву над лінією', h('select', { value: prefs.relLabels, onchange: ev => { prefs.relLabels = ev.target.value; Board.dirty(); savePrefsSoon(); } }, [['hover', 'При наведенні'], ['always', 'Завжди'], ['never', 'Ніколи']].map(([v, l]) => h('option', { value: v }, l)))));
}
function setRel(redraw) {
  const box = h('div'), rows = Object.values(db.relTypes);
  const tbl = h('table', { class: 'tbl' }, h('thead', null, h('tr', null, ['Назва', 'Колір', 'Стиль', 'Напрямок', 'Товщина', ''].map(x => h('th', null, x)))),
    h('tbody', null, rows.map(t => h('tr', null, h('td', null, h('input', { value: t.name, onchange: ev => { const v = ev.target.value.trim(); if (v) { t.name = v; commit(); } else ev.target.value = t.name; } })), h('td', null, h('input', { type: 'color', value: t.color, onchange: ev => { t.color = ev.target.value; commit(); touchView(); } })),
      h('td', null, h('select', { value: t.style, onchange: ev => { t.style = ev.target.value; commit(); touchView(); } }, [['solid', 'Суцільна'], ['dashed', 'Пунктир'], ['dotted', 'Крапки']].map(([v, l]) => h('option', { value: v }, l)))),
      h('td', null, h('select', { value: t.dir, onchange: ev => { t.dir = ev.target.value; commit(); } }, [['none', 'Без напрямку'], ['ab', 'Від першого до другого'], ['both', 'Двобічний']].map(([v, l]) => h('option', { value: v }, l)))),
      h('td', null, h('input', { type: 'number', min: .5, max: 8, step: .5, value: t.w, style: { width: '64px' }, onchange: ev => { t.w = clamp(+ev.target.value || 1.5, .5, 8); commit(); touchView(); } })),
      h('td', null, ibtn('trash', 'Видалити тип', async () => { const n = Object.values(db.rels).filter(r => r.typeId === t.id).length; if (n && !(await confirmDlg(`Тип «${t.name}» використовують ${n} зв'язків. Вони збережуть назву й вигляд, але втратять тип. Видалити?`, 'Видалити'))) return; Object.values(db.rels).forEach(r => { if (r.typeId === t.id) { r.label = r.label || t.name; r.color = r.color || t.color; r.style = r.style || t.style; r.w = r.w || t.w; r.typeId = null; } }); delete db.relTypes[t.id]; commit(); touchView(); redraw(); }, 'sm danger'))))));
  box.append(h('div', { style: { overflowX: 'auto' } }, tbl), h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: async () => { const v = await askForm('Новий тип зв\'язку', [{ k: 'n', label: 'Назва', required: true }, { k: 'c', label: 'Колір за замовчуванням', type: 'color', value: '#b8935a' }, { k: 's', label: 'Стиль', type: 'select', value: 'solid', options: [['solid', 'Суцільна'], ['dashed', 'Пунктир'], ['dotted', 'Крапки']] }, { k: 'd', label: 'Напрямок', type: 'select', value: 'none', options: [['none', 'Без напрямку'], ['ab', 'Від першого до другого'], ['both', 'Двобічний']] }], 'Створити'); if (!v) return; const id = uid('rt'); db.relTypes[id] = { id, name: v.n.trim(), color: v.c, style: v.s, dir: v.d, w: 1.5 }; commit(); redraw(); } }, ic('plus', 14), 'Новий тип')));
  return box;
}
function setTypes(redraw) {
  const box = h('div', null, h('p', { class: 'muted', style: { margin: '2px 0 8px' } }, 'Колір типу застосовується до всіх сутностей цього типу, якщо в окремої сутності не задано власний.'));
  Object.entries(db.types).forEach(([id, t]) => box.append(h('div', { class: 'setrow' }, h('input', { type: 'color', value: t.color, onchange: ev => { t.color = ev.target.value; commit(); touchView(); renderLeft(); } }), h('div', { class: 'grow' }, h('input', { value: t.name, onchange: ev => { const v = ev.target.value.trim(); if (v) { t.name = v; commit(); renderLeft(); } else ev.target.value = t.name; } })),
    h('input', { value: t.plural, style: { maxWidth: '160px' }, 'aria-label': 'Множина', onchange: ev => { t.plural = ev.target.value.trim() || t.name; commit(); } }),
    h('span', { class: 'muted small', style: { minWidth: '84px', textAlign: 'right' } }, ents().filter(e => e.type === id && !e.deleted).length + ' шт.'),
    TYPE_DEFS.some(d => d.id === id) ? h('button', { class: 'btn sm ghost', title: 'Стандартний колір', onclick: () => { t.color = TYPE_DEFS.find(d => d.id === id).color; commit(); touchView(); redraw(); } }, 'Скинути') : ibtn('trash', 'Видалити тип', async () => { if (ents().some(e => e.type === id)) { toast('Спершу видаліть або змініть сутності цього типу', 'err'); return; } delete db.types[id]; commit(); redraw(); }, 'sm danger'))));
  box.append(h('div', { style: { marginTop: '12px' } }, h('button', { class: 'btn primary', onclick: async () => { const v = await askForm('Новий тип сутності', [{ k: 'n', label: 'Назва', required: true }, { k: 'p', label: 'Назва у множині' }, { k: 'c', label: 'Колір', type: 'color', value: '#b8935a' }], 'Створити'); if (!v) return; const id = 'ct' + uid('').slice(0, 8); db.types[id] = { name: v.n.trim(), plural: v.p.trim() || v.n.trim(), color: v.c };
    const tpl = { id: 'tpl_' + id, name: 'Стандартний', type: id, builtin: false, visible: false, sections: [{ id: uid('s'), t: 'Загальна інформація', k: 'fields', g: null, closed: false }], fields: [], stats: [], skills: [] }; tpl.fields.push({ id: uid('f'), sec: tpl.sections[0].id, label: 'Опис', type: 'richtext', pv: true, opts: null, value: '' }); db.templates[tpl.id] = tpl; db.defTpl[id] = tpl.id; commit(); redraw(); } }, ic('plus', 14), 'Новий тип сутності')));
  return box;
}
function setTpl(redraw) {
  const box = h('div', null, h('p', { class: 'muted', style: { margin: '2px 0 8px' } }, 'Шаблон визначає розділи й поля нової сутності. Зберегти шаблон із наявної сутності можна кнопкою «книга» в її редакторі. Змінювати вже створені сутності шаблон не буде.'));
  Object.keys(db.types).forEach(tid => {
    const list = templatesOf(tid); if (!list.length) return;
    box.append(h('div', { class: 'groupt', style: { padding: '12px 0 4px' } }, db.types[tid].name));
    list.forEach(t => box.append(h('div', { class: 'setrow' }, h('div', { class: 'grow' }, h('input', { value: t.name, onchange: ev => { const v = ev.target.value.trim(); if (v) { t.name = v; commit(); } else ev.target.value = t.name; } }), h('small', null, `${t.sections.length} розд., ${t.fields.length} полів, ${t.stats.length} показників, ${t.skills.length} навичок`)),
      h('label', { class: 'row small', title: 'Нові сутності за цим шаблоном одразу відкриті гравцям' }, h('input', { type: 'checkbox', checked: !!t.visible, onchange: ev => { t.visible = ev.target.checked; commit(); } }), 'Відкрита'),
      db.defTpl[tid] === t.id ? h('span', { class: 'chip on' }, 'За замовчуванням') : h('button', { class: 'btn sm', onclick: () => { db.defTpl[tid] = t.id; commit(); redraw(); } }, 'Зробити основним'),
      h('button', { class: 'btn sm', onclick: () => { const c = deep(t); c.id = uid('tpl'); c.name = t.name + ' (копія)'; c.builtin = false; const s = cloneStructure(t, true); Object.assign(c, s); db.templates[c.id] = c; commit(); redraw(); } }, 'Дублювати'),
      ibtn('trash', 'Видалити шаблон', () => { if (list.length < 2) { toast('Для типу має лишитися хоча б один шаблон', 'err'); return; } delete db.templates[t.id]; if (db.defTpl[tid] === t.id) db.defTpl[tid] = list.find(x => x.id !== t.id).id; commit(); redraw(); }, 'sm danger'))));
  });
  return box;
}
function setData(redraw) {
  const box = h('div'), stats = `${ents().filter(e => !e.deleted).length} сутностей, ${Object.keys(db.rels).length} зв'язків, ${Object.keys(db.skills).length} навичок`;
  box.append(h('p', { class: 'muted', style: { margin: '2px 0 8px' } }, `Зараз у базі: ${stats}. ${persistent ? 'Дані автоматично зберігаються у цьому браузері (IndexedDB).' : 'Увага: сховище браузера недоступне, дані живуть лише до закриття вкладки. Робіть експорт.'}`),
    setRow('Експорт у JSON', 'Усі сутності, зв\'язки, навички, теги, шаблони, позиції та зображення', h('button', { class: 'btn primary', onclick: doExport }, ic('download', 14), 'Експортувати')),
    setRow('Імпорт з JSON', 'З перевіркою структури та без дублювання наявних сутностей', h('button', { class: 'btn', onclick: importFlow }, ic('upload', 14), 'Імпортувати')),
    setRow('Приклад кампанії', 'Додати демонстраційні сутності й зв\'язки', h('button', { class: 'btn', onclick: () => { createDemo(); mutated(); Board.fitAll(); toast('Приклад додано', 'ok'); } }, 'Додати приклад')),
    setRow('Резервна копія', 'Зберігається у браузері; відновлюється одним кліком', h('button', { class: 'btn', onclick: async () => { await makeBackup('Ручна копія'); toast('Копію створено', 'ok'); redraw(); } }, 'Створити копію')));
  const bl = h('div', { style: { marginTop: '10px' } }); box.append(h('div', { class: 'groupt', style: { padding: '14px 0 4px' } }, 'Резервні копії'), bl);
  IDB.all('backups').then(all => { all.sort((a, b) => b.at - a.at); if (!all.length) bl.append(h('div', { class: 'muted small' }, 'Копій ще немає.')); all.forEach(r => bl.append(h('div', { class: 'setrow' }, h('div', null, h('div', null, r.label), h('small', null, `${new Date(r.at).toLocaleString('uk-UA')} · ${r.n} сутностей`)),
    h('button', { class: 'btn sm', onclick: async () => { if (await confirmDlg('Замінити поточну базу цією копією? Поточний стан буде автоматично збережено як нова копія.', 'Відновити', false)) { await restoreBackup(r); modals.slice().forEach(m => m.close(null)); } } }, ic('restore', 13), 'Відновити'),
    ibtn('trash', 'Видалити копію', async () => { await IDB.del('backups', r.id); redraw(); }, 'sm danger')))); });
  box.append(h('div', { class: 'sep' }), setRow('Скинути всі дані', 'Видаляє все й повертає стандартні налаштування. Перед цим створюється копія.', h('button', { class: 'btn danger', onclick: async () => { if (!(await confirmDlg('Видалити ВСІ сутності та налаштування? Копія поточного стану буде збережена в резервних копіях.', 'Скинути все'))) return; flushCommit(); await makeBackup('Перед скиданням'); db = seedDefaults(emptyDb()); S.sel = new Set(); S.selRel = null; histReset(); await saveNow(); fullRefresh(); modals.slice().forEach(m => m.close(null)); toast('Базу скинуто'); } }, 'Скинути')));
  return box;
}
function setKeys() {
  const K = [['Ctrl + F', 'Глобальний пошук'], ['Ctrl + N', 'Створити сутність'], ['Delete', 'Видалити вибране'], ['Esc', 'Закрити меню, скасувати вибір або з\'єднання'], ['Ctrl + Z', 'Скасувати'], ['Ctrl + Shift + Z', 'Повернути'], ['Ctrl + S', 'Зберегти зараз'], ['Ctrl + A', 'Вибрати все на дошці'], ['Ctrl + D', 'Дублювати вибрану сутність'], ['Shift + 1', 'Показати все'], ['Shift + 2', 'Центрувати на вибраному'], ['Пробіл + перетягування', 'Рух по дошці'], ['Середня кнопка миші', 'Рух по дошці'], ['Колесо миші', 'Масштаб'], ['Ctrl / Shift + клік', 'Додати до вибору'], ['Alt + перетягування від кола', 'Створити зв\'язок з будь-якої точки кола'], ['Стрілки (коло вибрано)', 'Зсув вибраного на 10 пікселів (Shift: 40)']];
  return h('div', null, K.map(([k, d]) => h('div', { class: 'setrow' }, h('span', { class: 'kbd' }, k), h('div', { class: 'grow' }, d))));
}

/* ---------- 17. Гарячі клавіші та панелі ---------- */
function isTyping(t) { return t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable); }
document.addEventListener('keydown', ev => {
  const ctrl = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase(), typing = isTyping(ev.target);
  if (ctrl && k === 'f') { ev.preventDefault(); $('#q').focus(); $('#q').select(); return; }
  if (ctrl && k === 's') { ev.preventDefault(); flushCommit(); commit(); saveNow().then(() => toast('Збережено', 'ok')); return; }
  if (ctrl && k === 'n') { ev.preventDefault(); if (!isPlayer()) { const b = $('#btn-create').getBoundingClientRect(); openCreateMenu({ x: b.left, y: b.bottom + 6 }, null); } return; }
  if (ctrl && k === 'z' && !typing) { ev.preventDefault(); ev.shiftKey ? redo() : undo(); return; }
  if (ctrl && k === 'y' && !typing) { ev.preventDefault(); redo(); return; }
  if (ev.key === 'Escape') {
    if ($('#lightbox')) return;
    if (modals.length) { modals[modals.length - 1].close(null); return; }
    if (pops.length) { closePopovers(); return; }
    if (!$('#results').hidden) { hideResults(); $('#q').blur(); return; }
    if (S.connectFrom) { S.connectFrom = null; updateBanner(); Board.dirty(); return; }
    if (typing) { ev.target.blur(); return; }
    clearSelection(); return;
  }
  if (typing) return;
  if (ctrl && k === 'a') { ev.preventDefault(); selectAll(); return; }
  if (ctrl && k === 'd') { ev.preventDefault(); if (!isPlayer() && S.sel.size === 1) { const c = duplicateEntity([...S.sel][0]); mutated(); selectOnly(c.id); } return; }
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && !isPlayer()) { if (S.selRel && db.rels[S.selRel]) { delete db.rels[S.selRel]; S.selRel = null; mutated(); toast('Зв\'язок видалено'); } else if (S.sel.size) deleteEntities([...S.sel]); return; }
  if (ev.key === '!' || (ev.shiftKey && ev.code === 'Digit1')) { Board.fitAll(); return; }
  if (ev.key === '@' || (ev.shiftKey && ev.code === 'Digit2')) { const id = [...S.sel][0]; if (id) Board.centerOn(id); return; }
  if (ev.key.startsWith('Arrow') && S.sel.size && !isPlayer() && !modals.length) {
    const st = ev.shiftKey ? 40 : 10, dx = ev.key === 'ArrowLeft' ? -st : ev.key === 'ArrowRight' ? st : 0, dy = ev.key === 'ArrowUp' ? -st : ev.key === 'ArrowDown' ? st : 0;
    S.sel.forEach(id => { const p = Board.posOf(id); p.x += dx; p.y += dy; }); Board.dirty(); commitSoon(); ev.preventDefault();
  }
});
window.addEventListener('beforeunload', () => { flushCommit(); if (commitTimer == null) { /* стан уже у черзі */ } try { IDB.ok && IDB.put('kv', { db, savedAt: Date.now() }, 'db'); IDB.put('kv', prefs, 'prefs'); } catch (_) { } });
document.addEventListener('visibilitychange', () => { if (document.hidden) { flushCommit(); commit(); saveNow(); } });

function wireUI() {
  hydrateIcons();
  $('#btn-left').onclick = () => setPanel('left', !prefs.left); $('#btn-right').onclick = () => setPanel('right', !prefs.right);
  $('#btn-create').onclick = ev => { const r = ev.currentTarget.getBoundingClientRect(); openCreateMenu({ x: r.left, y: r.bottom + 6 }, null); };
  $('#btn-undo').onclick = undo; $('#btn-redo').onclick = redo; $('#btn-settings').onclick = openSettings;
  $$('#mode-toggle button').forEach(b => b.onclick = () => { if (prefs.mode !== b.dataset.mode) setMode(b.dataset.mode); });
  $$('#theme-toggle button').forEach(b => b.onclick = () => setTheme(b.dataset.theme));
  $('#btn-zin').onclick = () => { const s = Board.size; Board.zoomAt(s.W / 2, s.H / 2, Board.cam.k * 1.25); }; $('#btn-zout').onclick = () => { const s = Board.size; Board.zoomAt(s.W / 2, s.H / 2, Board.cam.k / 1.25); };
  $('#zoomval').onclick = resetZoom; $('#btn-fit').onclick = () => Board.fitAll(); $('#btn-center').onclick = () => { const id = [...S.sel][0]; if (id) Board.centerOn(id); };
  $('#btn-hl').onclick = () => { prefs.hl = !prefs.hl; computeFocus(); Board.dirty(); updateButtons(); savePrefsSoon(); toast(prefs.hl ? 'Підсвічування мережі увімкнено' : 'Підсвічування мережі вимкнено'); };
  $('#btn-grid').onclick = () => { prefs.grid = !prefs.grid; updateButtons(); Board.dirty(); savePrefsSoon(); };
  $('#btn-snap').onclick = () => { prefs.snap = !prefs.snap; updateButtons(); savePrefsSoon(); toast(prefs.snap ? 'Прилипання до сітки увімкнено' : 'Прилипання вимкнено'); };
  $('#btn-mini').onclick = () => { prefs.mini = !prefs.mini; updateButtons(); Board.resize(); Board.dirty(); savePrefsSoon(); };
  const q = $('#q'); q.addEventListener('input', renderResults); q.addEventListener('focus', renderResults);
  q.addEventListener('keydown', ev => {
    if (ev.key === 'ArrowDown') { ev.preventDefault(); if (resList.length) setResIdx((resIdx + 1) % resList.length); } else if (ev.key === 'ArrowUp') { ev.preventDefault(); if (resList.length) setResIdx((resIdx - 1 + resList.length) % resList.length); }
    else if (ev.key === 'Enter') { ev.preventDefault(); if (resList[resIdx]) chooseResult(resList[resIdx]); else if (q.value.trim() && !isPlayer()) { hideResults(); openCreateMenu({ x: innerWidth / 2 - 130, y: 80 }, null, q.value.trim()); } }
  });
  document.addEventListener('pointerdown', ev => { if (!$('#searchbox').contains(ev.target)) hideResults(); });
  if (innerWidth <= 900) { prefs.left = false; prefs.right = false; }
  $('#left').classList.toggle('collapsed', !prefs.left); $('#right').classList.toggle('collapsed', !prefs.right);
  window.addEventListener('resize', () => { syncToggle($('#mode-toggle'), 'mode', prefs.mode); syncToggle($('#theme-toggle'), 'theme', prefs.theme); });
}

/* ---------- 18. Запуск ---------- */
async function boot() {
  persistent = await IDB.open();
  let loaded = null;
  try { const rec = await IDB.get('kv', 'db'); if (rec && rec.db) loaded = rec.db; const pr = await IDB.get('kv', 'prefs'); if (isObj(pr)) prefs = Object.assign(deep(PREFS_DEF), pr); } catch (e) { console.error(e); }
  prefs.cam = isObj(prefs.cam) && Number.isFinite(prefs.cam.k) ? prefs.cam : { x: 0, y: 0, k: 1 };
  Object.assign(Board.cam, prefs.cam); prefs.cam = Board.cam;
  if (loaded) {
    try { db = normalizeDb(loaded); } catch (e) {
      console.error(e); toast('Збережену базу не вдалося прочитати. Створено нову, стара лишилася в резервній копії.', 'err'); try { await IDB.put('backups', { id: Date.now(), label: 'Пошкоджена база', at: Date.now(), n: 0, json: JSON.stringify(loaded) }); } catch (_) { } db = seedDefaults(emptyDb());
    }
  } else db = seedDefaults(emptyDb());
  if (!persistent) toast('Сховище браузера недоступне: дані не збережуться після закриття. Користуйтеся експортом.', 'err');
  if (prefs.mode !== 'player') prefs.mode = 'keeper';
  document.documentElement.dataset.mx = prefs.theme; document.body.classList.toggle('player', prefs.mode === 'player');
  wireUI(); Board.readTheme(); Board.resize(); histReset();
  rebuildView(); renderLeft(); renderEditor(); updateEmpty(); updateBanner(); updateButtons(); setSaveState('saved');
  syncToggle($('#mode-toggle'), 'mode', prefs.mode); syncToggle($('#theme-toggle'), 'theme', prefs.theme);
  if (!loaded && !Object.keys(db.entities).length) { /* перший запуск: порожня дошка з підказкою */ }
  if (!loaded) await saveNow();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Board.dirty());
  window.__app = { get db() { return db; }, S, prefs, V, createDemo, createEntity, setMode, selectOnly, normalizeDb, searchAll, calcDerived, computeFocus, rebuildView, mutated, sanitizeHTML, entityText, fullRefresh, Board, undo, redo, addRelation };
}
boot().catch(e => { console.error(e); document.body.prepend(h('pre', { style: { color: '#f88', padding: '20px', whiteSpace: 'pre-wrap' } }, 'Помилка запуску: ' + e.message)); });
