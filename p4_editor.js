/* ---------- 13. Права панель: редактор сутностей і зв'язків ---------- */
let edKey = null;
function renderEditor() {
  const host = $('#right-body'), st = host.scrollTop; let node = null, key = 'none';
  if (S.selRel && db.rels[S.selRel] && relVisible(db.rels[S.selRel])) { key = 'r' + S.selRel; node = isPlayer() ? relPlayerView(db.rels[S.selRel]) : relEditor(db.rels[S.selRel]); }
  else if (S.sel.size === 1) {
    const e = db.entities[[...S.sel][0]];
    if (e && (!isPlayer() || entVisible(e))) { key = 'e' + e.id; node = isPlayer() ? playerEntityView(e) : entityEditor(e); }
  } else if (S.sel.size > 1) { key = 'multi'; node = multiPanel(); }
  host.replaceChildren(node || emptyPanel()); hydrateImgs(host);
  host.scrollTop = key === edKey ? st : 0; edKey = key;
}
function emptyPanel() {
  const p = isPlayer();
  return h('div', { class: 'pad', style: { paddingTop: '22px' } },
    h('h3', { style: { font: '600 18px var(--font-d)', margin: '0 0 8px' } }, p ? 'Відкриті відомості' : 'Редактор'),
    h('p', { class: 'muted', style: { lineHeight: 1.6, margin: '0 0 14px' } }, p ? 'Оберіть сутність на дошці, щоб побачити відкриту про неї інформацію.' : 'Оберіть сутність на дошці, щоб редагувати її. Клацніть на лінію зв\'язку, щоб змінити його властивості.'),
    p ? null : h('div', { class: 'hint' }, h('b', { style: { color: 'var(--accent2)' } }, 'Підказки'),
      h('ul', { style: { margin: '6px 0 0', paddingLeft: '18px', lineHeight: 1.7 } },
        h('li', null, 'Тягніть від центру кола до іншого кола, щоб створити зв\'язок.'), h('li', null, 'Тягніть коло за край, щоб перемістити його.'),
        h('li', null, 'Середня кнопка миші або пробіл + перетягування: рух по дошці.'), h('li', null, 'Колесо миші: масштаб. Двічі клацніть на порожньому місці: створити сутність.'),
        h('li', null, 'Виділення сутності підсвічує всю її мережу зв\'язків.'))));
}
function autoGrow(ta) { const f = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 420) + 'px'; }; ta.addEventListener('input', f); requestAnimationFrame(f); return ta; }

/* редактор значень полів за типом */
function valueEditor(e, f) {
  const set = v => { f.value = v; edited(e); };
  switch (f.type) {
    case 'longtext': return autoGrow(h('textarea', { value: f.value, 'aria-label': f.label, oninput: ev => set(ev.target.value) }));
    case 'number': return h('input', { type: 'number', value: f.value, 'aria-label': f.label, oninput: ev => set(ev.target.value === '' ? '' : +ev.target.value) });
    case 'date': return h('input', { type: 'date', value: f.value, 'aria-label': f.label, oninput: ev => set(ev.target.value) });
    case 'boolean': return h('label', { class: 'row', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: !!f.value, onchange: ev => { set(ev.target.checked); commit(); } }), h('span', { class: 'muted' }, 'Так'));
    case 'url': { const a = h('a', { class: 'ib', target: '_blank', rel: 'noopener noreferrer', title: 'Відкрити посилання', style: { display: /^https?:\/\//i.test(f.value) ? '' : 'none' }, href: /^https?:\/\//i.test(f.value) ? f.value : null }, ic('link', 15));
      return h('div', { class: 'row' }, h('input', { type: 'url', value: f.value, placeholder: 'https://…', 'aria-label': f.label, oninput: ev => { set(ev.target.value); const ok = /^https?:\/\//i.test(ev.target.value); a.style.display = ok ? '' : 'none'; if (ok) a.href = ev.target.value; } }), a); }
    case 'select': { const opts = (f.opts || []).slice(); if (f.value && !opts.includes(f.value)) opts.push(f.value);
      return h('select', { value: f.value, 'aria-label': f.label, onchange: ev => { set(ev.target.value); commit(); } }, h('option', { value: '' }, '— не вибрано —'), opts.map(o => h('option', { value: o }, o))); }
    case 'multiselect': return h('div', { class: 'chips' }, (f.opts || []).length ? (f.opts || []).map(o => { const b = h('button', { class: 'chip' + (f.value.includes(o) ? ' on' : ''), onclick: () => { const i = f.value.indexOf(o); i < 0 ? f.value.push(o) : f.value.splice(i, 1); b.classList.toggle('on', i < 0); edited(e); } }, o); return b; }) : h('span', { class: 'muted small' }, 'Додайте варіанти через меню поля (⋯)'));
    case 'richtext': return richEditor(e, f);
    case 'list': return listEditor(e, f);
    case 'image': return imageFieldEditor(e, f);
    default: return h('input', { value: f.value, 'aria-label': f.label, oninput: ev => set(ev.target.value) });
  }
}
function listEditor(e, f) {
  const box = h('div');
  const draw = (focusLast) => {
    box.replaceChildren(...f.value.map((v, i) => h('div', { class: 'listrow' }, h('input', { value: v, 'aria-label': f.label + ' ' + (i + 1), oninput: ev => { f.value[i] = ev.target.value; edited(e); }, onkeydown: ev => { if (ev.key === 'Enter') { ev.preventDefault(); f.value.splice(i + 1, 0, ''); draw(i + 1); } } }),
      ibtn('x', 'Прибрати рядок', () => { f.value.splice(i, 1); draw(); edited(e); commit(); }, 'sm'))),
    h('button', { class: 'btn sm', onclick: () => { f.value.push(''); draw(f.value.length - 1); } }, ic('plus', 13), 'Додати рядок'));
    if (focusLast != null) { const ins = $$('input', box)[focusLast]; if (ins) ins.focus(); }
  }; draw(); return box;
}
function richEditor(e, f) {
  const ed = h('div', { class: 'rte', contenteditable: 'true', spellcheck: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': f.label });
  ed.innerHTML = sanitizeHTML(f.value);
  const sync = () => { f.value = sanitizeHTML(ed.innerHTML); edited(e); };
  const exec = (c, v) => { ed.focus(); document.execCommand(c, false, v); sync(); };
  const B = (label, title, fn) => h('button', { type: 'button', title, 'aria-label': title, onmousedown: ev => ev.preventDefault(), onclick: fn }, label);
  const bar = h('div', { class: 'rte-bar' }, B(h('b', null, 'B'), 'Жирний', () => exec('bold')), B(h('i', null, 'I'), 'Курсив', () => exec('italic')), B(h('u', null, 'U'), 'Підкреслений', () => exec('underline')),
    B('H2', 'Заголовок', () => exec('formatBlock', 'h2')), B('H3', 'Підзаголовок', () => exec('formatBlock', 'h3')), B('¶', 'Звичайний абзац', () => exec('formatBlock', 'p')),
    B('•', 'Маркований список', () => exec('insertUnorderedList')), B('1.', 'Нумерований список', () => exec('insertOrderedList')), B('❝', 'Цитата', () => exec('formatBlock', 'blockquote')),
    B('Лінк', 'Вставити посилання', async () => {
      const sel = getSelection(), rng = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
      const v = await askForm('Посилання', [{ k: 'u', label: 'Адреса (https://…)', required: true }], 'Вставити'); if (!v) return;
      if (!/^https?:\/\//i.test(v.u.trim())) { toast('Адреса має починатися з http:// або https://', 'err'); return; }
      ed.focus(); if (rng) { const s2 = getSelection(); s2.removeAllRanges(); s2.addRange(rng); } document.execCommand('createLink', false, v.u.trim()); sync();
    }), B('Tx', 'Очистити форматування', () => exec('removeFormat')));
  ed.addEventListener('input', sync);
  ed.addEventListener('paste', ev => { ev.preventDefault(); const t = (ev.clipboardData || window.clipboardData).getData('text/plain'); document.execCommand('insertText', false, t); });
  ed.addEventListener('blur', () => commit());
  return h('div', null, bar, ed);
}
function imageFieldEditor(e, f) {
  const box = h('div', { class: 'row' });
  const draw = () => {
    box.replaceChildren();
    if (f.value) box.append(h('div', { class: 'gi', style: { width: '86px', flex: 'none' } }, h('img', { 'data-img': f.value, alt: '', onclick: () => openLightbox([f.value]) })));
    box.append(h('button', { class: 'btn sm', onclick: async () => { const fl = (await pickFiles(false))[0]; if (!fl) return; try { f.value = await storeImage(fl); edited(e); commit(); draw(); hydrateImgs(box); } catch (er) { toast(er.message, 'err'); } } }, ic('image', 13), f.value ? 'Замінити' : 'Вибрати зображення'));
    if (f.value) box.append(h('button', { class: 'btn sm', onclick: () => { f.value = ''; edited(e); commit(); draw(); } }, 'Прибрати'));
    hydrateImgs(box);
  }; draw(); return box;
}

/* поле: заголовок, видимість для гравців, меню */
function fieldEl(e, f, sec) {
  const eye = h('button', { class: 'ib sm pv' + (f.pv ? ' on' : ''), title: f.pv ? 'Видно гравцям (натисніть, щоб приховати)' : 'Лише для Вартового (натисніть, щоб відкрити)', 'aria-pressed': f.pv ? 'true' : 'false', onclick: () => { f.pv = !f.pv; eye.classList.toggle('on', f.pv); eye.replaceChildren(ic(f.pv ? 'eye' : 'eyeOff', 14)); eye.title = f.pv ? 'Видно гравцям (натисніть, щоб приховати)' : 'Лише для Вартового (натисніть, щоб відкрити)'; edited(e); commit(); } }, ic(f.pv ? 'eye' : 'eyeOff', 14));
  const kebab = ibtn('more', 'Дії з полем', ev => fieldMenu(ev.currentTarget, e, f, sec), 'sm');
  return h('div', { class: 'fld' }, h('div', { class: 'fld-h' }, h('span', { title: f.label }, f.label), eye, kebab), valueEditor(e, f));
}
function fieldMenu(anchor, e, f, sec) {
  const sibs = e.fields.filter(x => x.sec === sec.id), i = sibs.indexOf(f);
  const move = d => { const o = sibs[i + d]; if (!o) return; const a = e.fields.indexOf(f), b = e.fields.indexOf(o); [e.fields[a], e.fields[b]] = [e.fields[b], e.fields[a]]; mutated({ left: false }); };
  togglePop(anchor, () => h('div', null,
    h('button', { class: 'mi', onclick: async () => { closePopovers(); const v = await askForm('Перейменувати поле', [{ k: 'l', label: 'Назва поля', value: f.label, required: true }]); if (v) { f.label = v.l.trim(); mutated({ left: false }); } } }, ic('edit', 15), 'Перейменувати'),
    (f.type === 'select' || f.type === 'multiselect') ? h('button', { class: 'mi', onclick: async () => { closePopovers(); const v = await askForm('Варіанти вибору', [{ k: 'o', label: 'Кожен варіант з нового рядка', type: 'textarea', value: (f.opts || []).join('\n'), rows: 6 }]); if (v) { f.opts = v.o.split('\n').map(x => x.trim()).filter(Boolean); mutated({ left: false }); } } }, ic('settings', 15), 'Змінити варіанти') : null,
    h('button', { class: 'mi', disabled: i <= 0, onclick: () => { closePopovers(); move(-1); } }, ic('up', 15), 'Вгору'),
    h('button', { class: 'mi', disabled: i >= sibs.length - 1, onclick: () => { closePopovers(); move(1); } }, ic('down', 15), 'Вниз'),
    h('div', { class: 'msep' }),
    h('button', { class: 'mi danger', onclick: async () => { closePopovers(); const has = Array.isArray(f.value) ? f.value.length : f.value; if (has && !(await confirmDlg(`Видалити поле «${f.label}» разом зі значенням?`, 'Видалити'))) return; e.fields = e.fields.filter(x => x !== f); touch(e); mutated({ left: false }); } }, ic('trash', 15), 'Видалити поле')), { right: true, w: 210 });
}
async function addFieldDlg(e, s) {
  const v = await askForm('Нове поле', [{ k: 'label', label: 'Назва поля', required: true }, { k: 'type', label: 'Тип поля', type: 'select', value: 'text', options: Object.entries(FIELD_TYPES) },
    { k: 'opts', label: 'Варіанти (для списків і мультивибору; кожен з нового рядка)', type: 'textarea', rows: 3 }, { k: 'pv', label: 'Видиме гравцям', type: 'checkbox', value: false }], 'Додати');
  if (!v) return;
  e.fields.push({ id: uid('f'), sec: s.id, label: v.label.trim(), type: v.type, pv: v.pv, opts: v.type === 'select' || v.type === 'multiselect' ? v.opts.split('\n').map(x => x.trim()).filter(Boolean) : null, value: defVal(v.type) });
  touch(e); mutated({ left: false });
}

/* числові показники */
function statTile(e, s, st) {
  const showHF = /характеристик/i.test(s.t), hf = h('div', { class: 'hf' });
  const upd = () => { const n = parseFloat(st.value); hf.replaceChildren(...(showHF && Number.isFinite(n) ? [h('span', null, '½ ' + Math.floor(n / 2)), h('span', null, '⅕ ' + Math.floor(n / 5))] : [])); };
  const eye = h('button', { class: 'ib sm pv' + (st.pv ? ' on' : ''), title: st.pv ? 'Видно гравцям' : 'Лише для Вартового', onclick: () => { st.pv = !st.pv; eye.classList.toggle('on', st.pv); eye.replaceChildren(ic(st.pv ? 'eye' : 'eyeOff', 13)); eye.title = st.pv ? 'Видно гравцям' : 'Лише для Вартового'; edited(e); commit(); } }, ic(st.pv ? 'eye' : 'eyeOff', 13));
  const inp = h('input', { value: st.value, 'aria-label': st.name || st.abbr, inputmode: 'decimal', oninput: ev => { st.value = ev.target.value; upd(); edited(e); } });
  upd();
  return h('div', { class: 'stat' }, h('div', { class: 'sn' }, h('b', { title: st.name }, st.abbr), eye,
    h('span', { class: 'mini row' }, ibtn('edit', 'Перейменувати', async () => { const v = await askForm('Показник', [{ k: 'abbr', label: 'Скорочення', value: st.abbr, required: true }, { k: 'name', label: 'Повна назва', value: st.name }]); if (v) { st.abbr = v.abbr.trim(); st.name = v.name.trim(); mutated({ left: false }); } }, 'sm'),
      ibtn('x', 'Видалити показник', () => { e.stats = e.stats.filter(x => x !== st); touch(e); mutated({ left: false }); }, 'sm danger'))), inp, hf);
}
async function addStatDlg(e, s) {
  const v = await askForm('Новий показник або характеристика', [{ k: 'abbr', label: 'Скорочення', required: true, placeholder: 'наприклад: STR' }, { k: 'name', label: 'Повна назва', placeholder: 'наприклад: Сила' }, { k: 'value', label: 'Значення' }, { k: 'pv', label: 'Видимий гравцям', type: 'checkbox', value: false }], 'Додати');
  if (!v) return; e.stats.push({ id: uid('t'), sec: s.id, abbr: v.abbr.trim(), name: v.name.trim(), value: String(v.value).trim(), pv: v.pv }); touch(e); mutated({ left: false });
}

/* навички сутності */
function skillRow(e, k) {
  const lib = db.skills[k.skillId], nm = lib ? skName(lib) : (k.n || '(видалена навичка)'), sub = h('span', null);
  const upd = () => { const n = +k.value; sub.textContent = Number.isFinite(n) ? `½ ${Math.floor(n / 2)} · ⅕ ${Math.floor(n / 5)}` : ''; };
  const eye = h('button', { class: 'ib sm pv' + (k.pv ? ' on' : ''), title: k.pv ? 'Видно гравцям' : 'Лише для Вартового', onclick: () => { k.pv = !k.pv; eye.classList.toggle('on', k.pv); eye.replaceChildren(ic(k.pv ? 'eye' : 'eyeOff', 13)); eye.title = k.pv ? 'Видно гравцям' : 'Лише для Вартового'; edited(e); commit(); } }, ic(k.pv ? 'eye' : 'eyeOff', 13));
  upd();
  return h('div', { class: 'skill' }, h('div', { class: 'nm', title: lib ? lib.desc : '' }, h('b', null, nm), sub),
    h('input', { type: 'number', value: k.value, 'aria-label': nm, oninput: ev => { k.value = ev.target.value === '' ? 0 : +ev.target.value; upd(); edited(e); } }),
    h('div', { class: 'mini' }, eye, ibtn('x', 'Прибрати з цієї сутності (у бібліотеці залишиться)', () => { e.skills = e.skills.filter(x => x !== k); touch(e); mutated({ left: false }); }, 'sm danger')));
}
function openSkillPicker(anchor, e, sec) {
  const q = h('input', { type: 'search', placeholder: 'Пошук навичок…' }), list = h('div', { style: { maxHeight: '300px', overflow: 'auto', marginTop: '6px' } });
  const fill = () => {
    const t = norm(q.value).trim(); list.replaceChildren();
    const arr = Object.values(db.skills).filter(s => !t || norm(s.name + ' ' + s.spec + ' ' + s.en + ' ' + s.cat).includes(t)).sort((a, b) => skName(a).localeCompare(skName(b), 'uk'));
    arr.slice(0, 80).forEach(s => { const has = e.skills.some(k => k.skillId === s.id);
      list.append(h('button', { class: 'mi', disabled: has, onclick: () => { addSkillToEntity(e, s, sec.id); commit(); renderEditor(); fill(); } }, h('span', { style: { flex: 1 } }, skName(s)), h('span', { class: 'muted small' }, has ? '✓ додано' : s.def + '%'))); });
    if (arr.length > 80) list.append(h('div', { class: 'small muted pad' }, 'Уточніть пошук, щоб побачити решту.'));
    if (!arr.length) list.append(h('div', { class: 'empty small' }, 'Такої навички немає в бібліотеці.'));
  };
  q.addEventListener('input', fill); fill();
  const box = h('div', null, h('div', { class: 'pad', style: { paddingBottom: 0 } }, q), list, h('div', { class: 'msep' }),
    h('button', { class: 'mi', onclick: async () => { closePopovers(); const s = await editSkill(null, q.value.trim()); if (s) { addSkillToEntity(e, s, sec.id); commit(); renderEditor(); toast(`Власну навичку «${skName(s)}» створено й додано`, 'ok'); } } }, ic('plus', 15), 'Створити власну навичку…'));
  popover(box, { anchor, right: true, w: 340 });
}

/* розділи */
function sectionEl(e, s) {
  const sec = h('div', { class: 'sec' + (s.closed ? ' closed' : '') }), body = h('div', { class: 'sec-b' });
  const tools = [];
  if (s.k === 'fields') tools.push(ibtn('plus', 'Додати поле', () => addFieldDlg(e, s), 'sm'));
  if (s.k === 'stats') { tools.push(ibtn('plus', 'Додати показник', () => addStatDlg(e, s), 'sm')); if (/похідн/i.test(s.t)) tools.push(ibtn('calc', 'Розрахувати з характеристик (правила 7-ї редакції)', () => { const n = calcDerived(e); if (n) { touch(e); mutated({ left: false }); toast(`Оновлено показників: ${n}`, 'ok'); } else toast('Недостатньо характеристик для розрахунку', 'err'); }, 'sm')); }
  if (s.k === 'skills') tools.push(h('button', { class: 'btn sm', onclick: ev => openSkillPicker(ev.currentTarget, e, s) }, ic('plus', 13), 'Додати навичку'));
  tools.push(ibtn('more', 'Дії з розділом', ev => sectionMenu(ev.currentTarget, e, s), 'sm'));
  sec.append(h('div', { class: 'sec-h' }, h('h3', { onclick: () => { s.closed = !s.closed; sec.classList.toggle('closed', s.closed); commitSoon(); } }, ic('down', 14), s.t), tools), body);
  if (s.k === 'fields') { const fs = e.fields.filter(f => f.sec === s.id); fs.forEach(f => body.append(fieldEl(e, f, s))); if (!fs.length) body.append(h('div', { class: 'muted small', style: { margin: '6px 0' } }, 'У цьому розділі ще немає полів.')); }
  else if (s.k === 'stats') { const ss = e.stats.filter(x => x.sec === s.id); body.append(ss.length ? h('div', { class: 'stats' }, ss.map(st => statTile(e, s, st))) : h('div', { class: 'muted small', style: { margin: '6px 0' } }, 'Показників немає. Додайте власний кнопкою «+».')); }
  else { const ks = e.skills.filter(k => k.sec === s.id).sort((a, b) => ((db.skills[a.skillId] ? skName(db.skills[a.skillId]) : a.n) || '').localeCompare((db.skills[b.skillId] ? skName(db.skills[b.skillId]) : b.n) || '', 'uk')); body.append(h('div', null, ks.map(k => skillRow(e, k)))); if (!ks.length) body.append(h('div', { class: 'muted small', style: { margin: '6px 0' } }, 'Навичок ще немає. Натисніть «Додати навичку».')); }
  return sec;
}
function sectionMenu(anchor, e, s) {
  const i = e.sections.indexOf(s);
  const move = d => { const j = i + d; if (j < 0 || j >= e.sections.length) return; [e.sections[i], e.sections[j]] = [e.sections[j], e.sections[i]]; mutated({ left: false }); };
  togglePop(anchor, () => h('div', null,
    h('button', { class: 'mi', onclick: async () => { closePopovers(); const v = await askForm('Перейменувати розділ', [{ k: 't', label: 'Назва розділу', value: s.t, required: true }]); if (v) { s.t = v.t.trim(); mutated({ left: false }); } } }, ic('edit', 15), 'Перейменувати'),
    h('button', { class: 'mi', disabled: i === 0, onclick: () => { closePopovers(); move(-1); } }, ic('up', 15), 'Вгору'), h('button', { class: 'mi', disabled: i === e.sections.length - 1, onclick: () => { closePopovers(); move(1); } }, ic('down', 15), 'Вниз'),
    h('div', { class: 'msep' }),
    h('button', { class: 'mi danger', onclick: async () => { closePopovers(); const n = e.fields.filter(f => f.sec === s.id).length + e.stats.filter(f => f.sec === s.id).length + e.skills.filter(f => f.sec === s.id).length; if (n && !(await confirmDlg(`Видалити розділ «${s.t}» разом із ${n} елементами?`, 'Видалити'))) return; e.sections = e.sections.filter(x => x !== s); e.fields = e.fields.filter(f => f.sec !== s.id); e.stats = e.stats.filter(f => f.sec !== s.id); e.skills = e.skills.filter(f => f.sec !== s.id); touch(e); mutated({ left: false }); } }, ic('trash', 15), 'Видалити розділ')), { right: true, w: 210 });
}

/* зображення */
async function addImages(e) {
  const files = await pickFiles(true); if (!files.length) return; let n = 0;
  for (const f of files) { try { const id = await storeImage(f); e.images.push({ id, name: f.name, pv: e.images.length === 0 }); if (!e.mainImage) e.mainImage = id; n++; } catch (er) { toast(`${f.name}: ${er.message}`, 'err'); } }
  if (n) { touch(e); mutated(); toast(`Додано зображень: ${n}`, 'ok'); }
}
function imagesBlock(e) {
  const sec = h('div', { class: 'sec' }), ids = e.images.map(i => i.id);
  sec.append(h('div', { class: 'sec-h' }, h('h3', { style: { cursor: 'default' } }, 'Зображення та вкладення'), h('button', { class: 'btn sm', onclick: () => addImages(e) }, ic('plus', 13), 'Додати')));
  if (!e.images.length) { sec.append(h('div', { class: 'muted small', style: { margin: '6px 0' } }, 'Додайте портрет, мапу чи скан документа. Головне зображення відображається в колі на дошці.')); return sec; }
  sec.append(h('div', { class: 'gal' }, e.images.map((im, i) => h('div', { class: 'gi' + (e.mainImage === im.id ? ' main' : '') },
    h('img', { 'data-img': im.id, alt: im.name, title: im.name, onclick: () => openLightbox(ids, i) }), e.mainImage === im.id ? h('span', { class: 'badge' }, 'Головне') : null,
    h('div', { class: 'bar' }, ibtn('star', 'Зробити головним', () => { e.mainImage = im.id; touch(e); mutated(); }, 'sm' + (e.mainImage === im.id ? ' on' : '')),
      ibtn(im.pv ? 'eye' : 'eyeOff', im.pv ? 'Видно гравцям' : 'Лише для Вартового', () => { im.pv = !im.pv; touch(e); mutated(); }, 'sm' + (im.pv ? ' on' : '')),
      ibtn('upload', 'Замінити файл', async () => { const f = (await pickFiles(false))[0]; if (!f) return; try { const id = await storeImage(f); if (e.mainImage === im.id) e.mainImage = id; im.id = id; im.name = f.name; touch(e); mutated(); } catch (er) { toast(er.message, 'err'); } }, 'sm'),
      ibtn('x', 'Видалити зображення', () => { e.images = e.images.filter(x => x !== im); if (e.mainImage === im.id) e.mainImage = e.images[0] ? e.images[0].id : null; touch(e); mutated(); }, 'sm'))))));
  return sec;
}

/* зв'язки сутності */
const DIRG = { none: '—', ab: '→', ba: '←', both: '↔' };
function relsOf(e) {
  return Object.values(db.rels).filter(r => (r.a === e.id || r.b === e.id) && (isPlayer() ? relVisible(r) : (() => { const o = db.entities[r.a === e.id ? r.b : r.a]; return o && entLive(o); })()));
}
function relsBlock(e) {
  const p = isPlayer(), sec = h('div', { class: 'sec' }), rels = relsOf(e).sort((a, b) => db.entities[a.a === e.id ? a.b : a.a].name.localeCompare(db.entities[b.a === e.id ? b.b : b.a].name, 'uk'));
  sec.append(h('div', { class: 'sec-h' }, h('h3', { style: { cursor: 'default' } }, `Зв'язки · ${rels.length}`), p ? null : h('button', { class: 'btn sm', onclick: ev => pickEntity(ev.currentTarget, [e.id], o => { const r = addRelation(e.id, o.id, prefs.lastRelType); mutated(); selectRel(r.id); toast('Зв\'язок створено', 'ok'); }) }, ic('plus', 13), 'Додати зв\'язок')));
  if (!rels.length) sec.append(h('div', { class: 'muted small', style: { margin: '6px 0' } }, p ? 'Відкритих зв\'язків немає.' : 'Зв\'язків ще немає. Тягніть від центру кола на дошці або натисніть «Додати зв\'язок».'));
  rels.forEach(r => {
    const out = r.a === e.id, o = db.entities[out ? r.b : r.a], g = r.dir === 'both' ? '↔' : r.dir === 'none' ? '—' : (r.dir === 'ab') === out ? '→' : '←';
    sec.append(h('div', { class: 'rel-row', tabindex: 0, onclick: () => selectRel(r.id), onkeydown: ev => { if (ev.key === 'Enter') selectRel(r.id); } }, thumbEl(o, 26), h('span', { class: 'dirg', style: { color: relColor(r) } }, g),
      h('div', { class: 't' }, h('b', null, o.name), h('span', null, relName(r) + ' · ' + typeOf(o).name)), ibtn('target', 'Перейти до сутності', ev => { ev.stopPropagation(); selectOnly(o.id); Board.centerOn(o.id); }, 'sm')));
  });
  return sec;
}
function pickEntity(anchor, exclude, onPick) {
  const q = h('input', { type: 'search', placeholder: 'Знайти сутність…' }), list = h('div', { style: { maxHeight: '300px', overflow: 'auto', marginTop: '6px' } });
  const fill = () => {
    const t = norm(q.value).trim(); list.replaceChildren();
    ents().filter(x => entLive(x) && !exclude.includes(x.id) && (!t || norm(x.name + ' ' + typeOf(x).name).includes(t))).sort((a, b) => a.name.localeCompare(b.name, 'uk')).slice(0, 60)
      .forEach(x => list.append(h('button', { class: 'mi', onclick: () => { closePopovers(); onPick(x); } }, thumbEl(x, 24), h('span', { style: { flex: 1, minWidth: 0 } }, x.name), h('span', { class: 'muted small' }, typeOf(x).name.split(' / ')[0]))));
    if (!list.children.length) list.append(h('div', { class: 'empty small' }, 'Нічого не знайдено.')); hydrateImgs(list);
  }; q.addEventListener('input', fill); fill();
  popover(h('div', null, h('div', { class: 'pad', style: { paddingBottom: 0 } }, q), list), { anchor, right: true, w: 320 });
}

/* теги та вигляд */
function tagsBlock(e) {
  const box = h('div', { class: 'chips', style: { marginTop: '10px' } });
  e.tags.map(id => db.tags[id]).filter(Boolean).forEach(t => box.append(h('span', { class: 'chip', style: { borderColor: t.color } }, h('i', { class: 'dot', style: { background: t.color } }), t.name, h('button', { class: 'ib sm', style: { width: '16px', height: '16px' }, title: 'Прибрати тег', onclick: () => { e.tags = e.tags.filter(x => x !== t.id); touch(e); mutated(); } }, ic('x', 11)))));
  box.append(h('button', { class: 'chip', onclick: ev => togglePop(ev.currentTarget, () => tagPicker(e)) }, ic('plus', 12), 'Тег'));
  return box;
}
function tagPicker(e) {
  const box = h('div', { style: { width: '230px' } }, h('div', { class: 'mhead' }, 'Теги сутності'));
  Object.values(db.tags).sort((a, b) => a.name.localeCompare(b.name, 'uk')).forEach(t => box.append(h('label', { class: 'mi', style: { cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: e.tags.includes(t.id), onchange: ev => { ev.target.checked ? e.tags.push(t.id) : e.tags = e.tags.filter(x => x !== t.id); touch(e); commit(); renderEditor(); renderLeftSoon(); } }), h('i', { class: 'dot', style: { background: t.color } }), t.name)));
  const inp = h('input', { placeholder: 'Новий тег…', onkeydown: ev => { if (ev.key === 'Enter') add(); } });
  const add = () => { const v = inp.value.trim(); if (!v) return; let t = Object.values(db.tags).find(x => x.name.toLowerCase() === v.toLowerCase()); if (!t) { t = { id: uid('tg'), name: v, color: '#b8935a' }; db.tags[t.id] = t; } if (!e.tags.includes(t.id)) e.tags.push(t.id); touch(e); commit(); closePopovers(); renderEditor(); renderLeftSoon(); };
  box.append(h('div', { class: 'msep' }), h('div', { class: 'row', style: { padding: '4px' } }, inp, h('button', { class: 'btn sm primary', onclick: add }, 'OK')));
  return box;
}
function appearanceRow(e) {
  const td = typeOf(e), custom = typeof e.size === 'number';
  const num = h('input', { type: 'number', min: 8, max: 200, value: custom ? e.size : 30, style: { width: '74px', display: custom ? '' : 'none' }, 'aria-label': 'Радіус кола', oninput: ev => { e.size = clamp(+ev.target.value || 30, 8, 200); edited(e); } });
  return h('div', { class: 'row wrap', style: { marginTop: '10px' } }, h('span', { class: 'muted small' }, 'Коло:'),
    h('input', { type: 'color', value: e.color || td.color, title: 'Колір на дошці', onchange: ev => { e.color = ev.target.value; touch(e); mutated({ editor: false }); renderEditor(); } }),
    e.color ? h('button', { class: 'btn sm ghost', title: 'Повернути колір типу', onclick: () => { e.color = null; touch(e); mutated(); } }, 'Скинути') : null,
    h('select', { style: { width: 'auto' }, value: custom ? 'c' : e.size, 'aria-label': 'Розмір кола', onchange: ev => { const v = ev.target.value; e.size = v === 'c' ? 30 : v; touch(e); mutated({ left: false }); } }, [['s', 'Мале'], ['m', 'Середнє'], ['l', 'Велике'], ['c', 'Власний розмір']].map(([v, l]) => h('option', { value: v }, l))), num);
}

/* сутність: головний редактор */
function entityEditor(e) {
  const col = colorOf(e), td = typeOf(e), live = entLive(e), iid = mainImageId(e);
  const av = h('button', { class: 'ed-av', style: { borderColor: col, color: col }, title: iid ? 'Переглянути зображення' : 'Додати зображення', onclick: () => iid ? openLightbox(e.images.map(i => i.id), Math.max(0, e.images.findIndex(i => i.id === iid))) : addImages(e) }, iid ? h('img', { 'data-img': iid, alt: '' }) : initialsOf(e.name));
  const root = h('div', { class: 'ed' });
  if (!live) root.append(h('div', { class: 'hint', style: { marginBottom: '10px' } }, h('div', null, e.deleted ? 'Ця сутність у кошику.' : 'Ця сутність в архіві й не відображається на дошці.'), h('button', { class: 'btn sm primary', style: { marginTop: '6px' }, onclick: () => { e.deleted = null; e.archived = false; touch(e); mutated(); toast('Відновлено', 'ok'); } }, ic('restore', 13), 'Відновити')));
  root.append(h('div', { class: 'ed-head' }, av, h('div', { class: 'grow' }, h('input', { class: 'ed-name', value: e.name, placeholder: 'Назва', 'aria-label': 'Назва сутності', oninput: ev => { e.name = ev.target.value; edited(e); } }), h('div', { class: 'typechip' }, h('i', { class: 'dot', style: { background: col } }), td.name))));
  root.append(h('div', { class: 'row wrap', style: { marginTop: '12px', justifyContent: 'space-between' } },
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Видимість для гравців' },
      h('button', { class: e.visible ? 'on' : '', title: 'Видима гравцям', onclick: () => { if (!e.visible) setVisibility([e.id], true); } }, ic('eye', 14), 'Відкрите'),
      h('button', { class: !e.visible ? 'on hid' : '', title: 'Лише для Вартового', onclick: () => { if (e.visible) setVisibility([e.id], false); } }, ic('eyeOff', 14), 'Приховане')),
    h('div', { class: 'row' }, ibtn('target', 'Центрувати на дошці', () => { if (V.entSet.has(e.id)) Board.centerOn(e.id); }), ibtn('copy', 'Дублювати', () => { const c = duplicateEntity(e.id); mutated(); selectOnly(c.id); toast('Створено копію', 'ok'); }),
      ibtn('book', 'Зберегти структуру як шаблон', () => saveAsTemplate(e)), live ? ibtn('archive', 'Архівувати', () => archiveEntities([e.id], true)) : null, ibtn('trash', 'Видалити', () => deleteEntities([e.id]), 'danger'))));
  root.append(tagsBlock(e), appearanceRow(e));
  e.sections.forEach(s => root.append(sectionEl(e, s)));
  root.append(h('div', { style: { marginTop: '14px' } }, h('button', { class: 'btn sm', onclick: async () => { const v = await askForm('Новий розділ', [{ k: 't', label: 'Назва розділу', required: true }, { k: 'k', label: 'Що містить розділ', type: 'select', value: 'fields', options: [['fields', 'Поля (текст, числа, списки…)'], ['stats', 'Числові показники (характеристики)'], ['skills', 'Навички']] }], 'Додати'); if (!v) return; e.sections.push({ id: uid('s'), t: v.t.trim(), k: v.k, g: null, closed: false }); touch(e); mutated({ left: false }); } }, ic('plus', 13), 'Додати розділ')));
  root.append(imagesBlock(e), relsBlock(e));
  return root;
}
async function saveAsTemplate(e) {
  const v = await askForm('Зберегти як шаблон', [{ k: 'n', label: 'Назва шаблону', value: typeOf(e).name + ': власний', required: true }, { k: 'd', label: 'Використовувати за замовчуванням для цього типу', type: 'checkbox', value: false }], 'Зберегти');
  if (!v) return;
  const s = cloneStructure(e, false); s.skills.forEach(k => { const l = db.skills[k.skillId]; if (l) k.value = l.def; });
  const t = Object.assign({ id: uid('tpl'), name: v.n.trim(), type: e.type, builtin: false, visible: e.visible }, s); db.templates[t.id] = t; if (v.d) db.defTpl[e.type] = t.id;
  commit(); toast(`Шаблон «${t.name}» збережено`, 'ok');
}

/* кілька виділених */
function multiPanel() {
  const ids = [...S.sel].filter(id => db.entities[id]), root = h('div', { class: 'ed' });
  root.append(h('h3', { style: { font: '600 18px var(--font-d)', margin: '0 0 4px' } }, `Вибрано: ${ids.length}`), h('p', { class: 'muted', style: { margin: '0 0 12px' } }, 'Перетягніть одну з них, щоб перемістити всі разом.'));
  if (isPlayer()) { root.append(h('div', null, ids.map(id => h('div', { class: 'item', onclick: () => selectOnly(id) }, thumbEl(db.entities[id], 28), h('div', { class: 't' }, h('b', null, db.entities[id].name), h('span', null, typeOf(db.entities[id]).name)))))); return root; }
  root.append(h('div', { class: 'row wrap' },
    h('button', { class: 'btn sm', onclick: () => setVisibility(ids, true) }, ic('eye', 13), 'Відкрити гравцям'), h('button', { class: 'btn sm', onclick: () => setVisibility(ids, false) }, ic('eyeOff', 13), 'Приховати'),
    h('button', { class: 'btn sm', onclick: () => Board.fitAll(ids) }, ic('fit', 13), 'Показати'), h('button', { class: 'btn sm', onclick: () => archiveEntities(ids, true) }, ic('archive', 13), 'В архів'),
    h('button', { class: 'btn sm', onclick: ev => togglePop(ev.currentTarget, () => { const box = h('div', { style: { width: '220px' } }, h('div', { class: 'mhead' }, 'Додати тег до всіх')); Object.values(db.tags).forEach(t => box.append(h('button', { class: 'mi', onclick: () => { ids.forEach(id => { const e = db.entities[id]; if (!e.tags.includes(t.id)) e.tags.push(t.id); }); closePopovers(); mutated(); toast('Тег додано', 'ok'); } }, h('i', { class: 'dot', style: { background: t.color } }), t.name))); return box; }) }, ic('tag', 13), 'Тег'),
    h('button', { class: 'btn sm danger', onclick: () => deleteEntities(ids) }, ic('trash', 13), 'Видалити')));
  root.append(h('div', { class: 'sep' }), ids.map(id => h('div', { class: 'item', onclick: () => selectOnly(id) }, thumbEl(db.entities[id], 28), h('div', { class: 't' }, h('b', null, db.entities[id].name), h('span', null, typeOf(db.entities[id]).name)))));
  return root;
}

/* зв'язок: редактор */
function relEditor(r) {
  const A = db.entities[r.a], B = db.entities[r.b], root = h('div', { class: 'ed' }), up = () => { Board.dirty(); commitSoon(); };
  const chip = x => h('button', { class: 'chip', onclick: () => { selectOnly(x.id); Board.centerOn(x.id); } }, h('i', { class: 'dot', style: { background: colorOf(x) } }), x.name);
  root.append(h('button', { class: 'btn sm ghost', onclick: () => selectOnly(A.id), style: { marginBottom: '8px' } }, ic('left', 13), 'До «' + A.name + '»'),
    h('h3', { style: { font: '600 18px var(--font-d)', margin: '0 0 8px' } }, 'Зв\'язок'),
    h('div', { class: 'row wrap' }, chip(A), h('span', { class: 'dirg' }, DIRG[r.dir]), chip(B), ibtn('swap', 'Поміняти кінці місцями', () => { [r.a, r.b] = [r.b, r.a]; if (r.dir === 'ab') r.dir = 'ba'; else if (r.dir === 'ba') r.dir = 'ab'; mutated({ left: false }); })));
  root.append(h('label', { class: 'lbl' }, 'Назва зв\'язку'), h('input', { value: r.label, placeholder: 'Наприклад: «Працює на»', oninput: ev => { r.label = ev.target.value; up(); } }));
  root.append(h('label', { class: 'lbl' }, 'Тип зв\'язку'), h('select', { value: r.typeId || '', onchange: ev => {
    const old = relTypeOf(r), t = db.relTypes[ev.target.value] || null;
    if (!r.label || (old && r.label === old.name)) r.label = t ? t.name : r.label; r.typeId = t ? t.id : null; if (t) { r.dir = t.dir; prefs.lastRelType = t.id; savePrefsSoon(); } mutated({ left: false }); } },
    h('option', { value: '' }, '— без типу —'), Object.values(db.relTypes).map(t => h('option', { value: t.id }, t.name))));
  root.append(h('label', { class: 'lbl' }, 'Напрямок'), h('select', { value: r.dir, onchange: ev => { r.dir = ev.target.value; mutated({ left: false }); } },
    [['none', 'Без напрямку'], ['ab', `${A.name} → ${B.name}`], ['ba', `${B.name} → ${A.name}`], ['both', `${A.name} ↔ ${B.name} (двобічний)`]].map(([v, l]) => h('option', { value: v }, l))));
  root.append(h('label', { class: 'lbl' }, 'Опис'), autoGrow(h('textarea', { value: r.desc, placeholder: 'Подробиці цього зв\'язку…', oninput: ev => { r.desc = ev.target.value; up(); } })));
  root.append(h('label', { class: 'lbl' }, 'Вигляд лінії'),
    h('div', { class: 'row wrap' }, h('input', { type: 'color', value: relColor(r), title: 'Колір лінії', onchange: ev => { r.color = ev.target.value; mutated({ left: false, editor: true }); } }),
      r.color ? h('button', { class: 'btn sm ghost', onclick: () => { r.color = null; mutated({ left: false }); } }, 'Колір типу') : h('span', { class: 'muted small' }, 'колір типу'),
      h('select', { style: { width: 'auto' }, value: r.style || '', 'aria-label': 'Стиль лінії', onchange: ev => { r.style = ev.target.value || null; mutated({ left: false, editor: false }); } }, [['', 'Стиль за типом'], ['solid', 'Суцільна'], ['dashed', 'Пунктир'], ['dotted', 'Крапки']].map(([v, l]) => h('option', { value: v }, l)))),
    h('div', { class: 'row', style: { marginTop: '8px' } }, h('span', { class: 'muted small', style: { width: '70px' } }, 'Товщина'), h('input', { type: 'range', min: .5, max: 6, step: .5, value: relWidth(r), 'aria-label': 'Товщина лінії', oninput: ev => { r.w = +ev.target.value; Board.dirty(); }, onchange: () => { commit(); } })),
    h('label', { class: 'row', style: { margin: '8px 0', cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: r.arrows !== false, onchange: ev => { r.arrows = ev.target.checked; mutated({ left: false, editor: false }); } }), h('span', null, 'Показувати стрілки напрямку')));
  root.append(h('label', { class: 'lbl' }, 'Видимість для гравців'),
    h('div', { class: 'seg' }, h('button', { class: r.pv !== false ? 'on' : '', onclick: () => { r.pv = true; mutated({ left: false }); } }, ic('eye', 14), 'Видимий'), h('button', { class: r.pv === false ? 'on hid' : '', onclick: () => { r.pv = false; mutated({ left: false }); } }, ic('eyeOff', 14), 'Прихований')),
    h('label', { class: 'row', style: { margin: '8px 0', cursor: 'pointer' } }, h('input', { type: 'checkbox', checked: !!r.dpv, onchange: ev => { r.dpv = ev.target.checked; commit(); } }), h('span', null, 'Опис видно гравцям')),
    h('p', { class: 'small muted', style: { margin: '2px 0 0' } }, 'Зв\'язок показується гравцям лише тоді, коли відкриті обидві сутності.'));
  root.append(h('div', { class: 'sep' }), h('button', { class: 'btn danger', onclick: () => { delete db.rels[r.id]; S.selRel = null; mutated(); toast('Зв\'язок видалено'); } }, ic('trash', 14), 'Видалити зв\'язок'));
  return root;
}
function relPlayerView(r) {
  const A = db.entities[r.a], B = db.entities[r.b];
  return h('div', { class: 'ed' }, h('h3', { style: { font: '600 18px var(--font-d)', margin: '0 0 8px' } }, relName(r)), h('div', { class: 'row wrap' }, h('span', null, A.name), h('span', { class: 'dirg' }, DIRG[r.dir]), h('span', null, B.name)),
    r.dpv && r.desc ? h('p', { class: 'ro-val', style: { marginTop: '12px' } }, r.desc) : h('p', { class: 'muted', style: { marginTop: '12px' } }, 'Подробиці цього зв\'язку невідомі.'));
}

/* режим гравця: лише відкриті дані, без жодних елементів керування */
function playerEntityView(e) {
  const root = h('div', { class: 'ed' }), col = colorOf(e), iid = mainImageId(e);
  root.append(h('div', { class: 'ed-head' }, h('div', { class: 'ed-av', style: { borderColor: col, color: col, cursor: iid ? 'zoom-in' : 'default' }, onclick: () => { if (iid) { const vis = e.images.filter(i => i.pv).map(i => i.id); openLightbox(vis, Math.max(0, vis.indexOf(iid))); } } }, iid ? h('img', { 'data-img': iid, alt: '' }) : initialsOf(e.name)),
    h('div', { class: 'grow' }, h('div', { style: { font: '600 20px/1.2 var(--font-d)', padding: '3px 6px' } }, e.name), h('div', { class: 'typechip' }, h('i', { class: 'dot', style: { background: col } }), typeOf(e).name))));
  let any = false;
  e.sections.forEach(s => {
    const body = [];
    if (s.k === 'fields') e.fields.filter(f => f.sec === s.id && f.pv && f.type !== 'image' && !isEmptyVal(f)).forEach(f => body.push(h('div', { class: 'fld' }, h('div', { class: 'fld-h' }, h('span', null, f.label)), roView(f))));
    else if (s.k === 'stats') { const ss = e.stats.filter(x => x.sec === s.id && x.pv && String(x.value).trim() !== ''); if (ss.length) body.push(h('div', { class: 'stats' }, ss.map(st => h('div', { class: 'stat' }, h('div', { class: 'sn' }, h('b', { title: st.name }, st.abbr)), h('div', { style: { textAlign: 'center', font: '600 17px var(--font-d)', padding: '4px 0' } }, st.value))))); }
    else { const ks = e.skills.filter(k => k.sec === s.id && k.pv).sort((a, b) => (a.n || '').localeCompare(b.n || '', 'uk')); ks.forEach(k => { const lib = db.skills[k.skillId]; body.push(h('div', { class: 'skill', style: { gridTemplateColumns: '1fr auto' } }, h('div', { class: 'nm' }, h('b', null, lib ? skName(lib) : k.n)), h('b', null, k.value + '%'))); }); }
    if (body.length) { any = true; root.append(h('div', { class: 'sec' }, h('div', { class: 'sec-h' }, h('h3', { style: { cursor: 'default' } }, s.t)), body)); }
  });
  const pics = e.images.filter(i => i.pv);
  if (pics.length) { any = true; const ids = pics.map(i => i.id); root.append(h('div', { class: 'sec' }, h('div', { class: 'sec-h' }, h('h3', { style: { cursor: 'default' } }, 'Зображення')), h('div', { class: 'gal' }, pics.map((im, i) => h('div', { class: 'gi' }, h('img', { 'data-img': im.id, alt: '', onclick: () => openLightbox(ids, i) })))))); }
  if (!any) root.append(h('p', { class: 'muted', style: { marginTop: '16px' } }, 'Поки що відомо лише ім\'я.'));
  if (relsOf(e).length) root.append(relsBlock(e));
  return root;
}
const isEmptyVal = f => f.type === 'boolean' ? false : Array.isArray(f.value) ? !f.value.some(x => String(x).trim()) : f.type === 'richtext' ? !htmlToText(f.value).trim() : String(f.value).trim() === '';
function roView(f) {
  if (f.type === 'richtext') return h('div', { class: 'rich', html: sanitizeHTML(f.value) }) && (() => { const d = h('div', { class: 'rich' }); d.innerHTML = sanitizeHTML(f.value); return d; })();
  if (f.type === 'list') return h('ul', { style: { margin: '2px 0', paddingLeft: '18px' } }, f.value.filter(x => String(x).trim()).map(x => h('li', null, x)));
  if (f.type === 'multiselect') return h('div', { class: 'chips' }, f.value.map(x => h('span', { class: 'chip' }, x)));
  if (f.type === 'boolean') return h('div', null, f.value ? 'Так' : 'Ні');
  if (f.type === 'url') return /^https?:\/\//i.test(f.value) ? h('a', { href: f.value, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--accent2)', wordBreak: 'break-all' } }, f.value) : h('div', { class: 'ro-val' }, f.value);
  return h('div', { class: 'ro-val' }, String(f.value));
}
