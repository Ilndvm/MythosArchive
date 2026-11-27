'use strict';
/* =====================================================================
   АРХІВ МІФІВ — застосунок для Вартового «Поклику Ктулху»
   Модулі: 1) утиліти та іконки  2) реєстри за замовчуванням (типи, навички, шаблони)
           3) сховище (IndexedDB) та історія  4) модель даних і видимість
           5) дошка (canvas)  6) інтерфейс  7) запуск
   Усе, що можна розширити (типи сутностей, типи полів, шаблони, типи зв'язків),
   зберігається як дані, тому нові можливості додаються без зміни ядра.
   ===================================================================== */

/* ---------- 1. Утиліти ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const uid = (p = 'i') => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 8);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const deep = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const isObj = o => o && typeof o === 'object' && !Array.isArray(o);
const str = (v, d = '') => (typeof v === 'string' ? v : v == null ? d : String(v));
const debounce = (fn, ms) => { let t; const f = (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; f.flush = () => { clearTimeout(t); }; return f; };
const plural = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
const norm = s => str(s).toLowerCase().replace(/ё/g, 'е');
const HEX = /^#[0-9a-f]{6}$/i;
function rgba(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  let val;
  if (attrs) for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k.startsWith('on') && typeof v === 'function') e.addEventListener(k.slice(2), v);
    else if (k === 'value') val = v;
    else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly') e[k] = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  addKids(e, kids);
  if (val !== undefined) e.value = val;
  return e;
}
function addKids(e, kids) { for (const c of kids) { if (c == null || c === false) continue; if (Array.isArray(c)) addKids(e, c); else e.append(c.nodeType ? c : document.createTextNode(String(c))); } }

const ICONS = {
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', x: '<path d="M18 6L6 18M6 6l12 12"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  eye: '<path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M17.9 17.9A10.9 10.9 0 0112 19C5 19 1 12 1 12a18.5 18.5 0 015.1-5.9M9.9 5.1A10.7 10.7 0 0112 5c7 0 11 7 11 7a18.5 18.5 0 01-2.2 3.2M1 1l22 22"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 00-15-6.7L3 13"/>', redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0115-6.7L21 13"/>',
  settings: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/>',
  archive: '<rect x="2" y="3" width="20" height="5" rx="1"/><path d="M4 8v11a2 2 0 002 2h12a2 2 0 002-2V8M10 12h4"/>',
  restore: '<path d="M1 4v6h6"/><path d="M3.5 15a9 9 0 102.1-9.4L1 10"/>',
  up: '<path d="M18 15l-6-6-6 6"/>', down: '<path d="M6 9l6 6 6-6"/>', right: '<path d="M9 18l6-6-6-6"/>', left: '<path d="M15 18l-6-6 6-6"/>',
  panelL: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>', panelR: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
  fit: '<path d="M8 3H5a2 2 0 00-2 2v3M21 8V5a2 2 0 00-2-2h-3M16 21h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/>',
  target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v3M12 20v3M1 12h3M20 12h3"/>',
  grid: '<path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18"/>',
  magnet: '<path d="M6 15V4h4v11a2 2 0 004 0V4h4v11a6 6 0 01-12 0zM6 8h4M14 8h4"/>',
  map: '<path d="M1 6v16l7-4 8 4 7-4V2l-7 4-8-4z"/><path d="M8 2v16M16 6v16"/>',
  network: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
  moon: '<path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
  users: '<path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.9M16 3.1a4 4 0 010 7.8"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.3-6.2 3.3L7 14.2 2 9.3l6.9-1z"/>',
  edit: '<path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/>',
  more: '<circle class="fill" cx="5" cy="12" r="1.5"/><circle class="fill" cx="12" cy="12" r="1.5"/><circle class="fill" cx="19" cy="12" r="1.5"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="M21 15l-5-5L5 21"/>',
  link: '<path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3"/>',
  swap: '<path d="M7 16V4M3 8l4-4 4 4M17 8v12M21 16l-4 4-4-4"/>',
  download: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
  tag: '<path d="M20.6 13.4l-7.2 7.2a2 2 0 01-2.8 0L2 12V2h10l8.6 8.6a2 2 0 010 2.8z"/><circle cx="7" cy="7" r="1.5"/>',
  calc: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15h.01M8 19h.01M12 19h.01M16 19h.01"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 016.5 17H20V2H6.5A2.5 2.5 0 004 4.5z"/><path d="M4 19.5A2.5 2.5 0 006.5 22H20v-5"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 015.8 1c0 2-3 3-3 3M12 17h.01"/>'
};
function svgIcon(name, size) { return `<svg viewBox="0 0 24 24" width="${size || 16}" height="${size || 16}" aria-hidden="true">${ICONS[name] || ''}</svg>`; }
function ic(name, size) { const s = document.createElement('span'); s.className = 'ic'; s.innerHTML = svgIcon(name, size); return s; }
function hydrateIcons(root = document) { $$('[data-ic]', root).forEach(n => { n.innerHTML = svgIcon(n.dataset.ic, +n.dataset.size || 16); n.removeAttribute('data-ic'); }); }
function ibtn(icon, title, onclick, cls = '') { return h('button', { class: 'ib ' + cls, title, 'aria-label': title, onclick }, ic(icon, cls.includes('sm') ? 14 : 16)); }

/* ---------- 2. Реєстри за замовчуванням ---------- */
const TYPE_DEFS = [
  { id: 'investigator', name: 'Дослідник', plural: 'Дослідники', color: '#5b8fc7' },
  { id: 'npc', name: 'НІП', plural: 'НІПи', color: '#6fa273' },
  { id: 'monster', name: 'Монстр / Сутність Міфу', plural: 'Монстри та сутності', color: '#c2615d' },
  { id: 'location', name: 'Локація', plural: 'Локації', color: '#d1b24f' },
  { id: 'item', name: 'Предмет / Артефакт', plural: 'Предмети та артефакти', color: '#d08a4a' },
  { id: 'spell', name: 'Заклинання / Ритуал', plural: 'Заклинання та ритуали', color: '#9a74c4' },
  { id: 'org', name: 'Організація', plural: 'Організації', color: '#4fb3bf' },
  { id: 'document', name: 'Документ', plural: 'Документи', color: '#9a9ca4' },
  { id: 'event', name: 'Подія', plural: 'Події', color: '#cf7aa3' }
];
const FIELD_TYPES = {
  text: 'Текст', longtext: 'Довгий текст', number: 'Число', boolean: 'Так / Ні', date: 'Дата', image: 'Зображення',
  select: 'Випадаючий список', multiselect: 'Мультивибір', url: 'Посилання', richtext: 'Форматований текст', list: 'Список рядків'
};
const SKILL_CATS = ['Соціальні', 'Спостереження', 'Фізичні', 'Бойові', 'Знання', 'Технічні', 'Міфи'];
// [назва, англійська назва, базове значення, категорія, спеціалізація, опис]
const SKILL_DEFS = [
  ['Бухгалтерія', 'Accounting', 5, 'Знання'], ['Антропологія', 'Anthropology', 1, 'Знання'], ['Оцінка', 'Appraise', 5, 'Знання'],
  ['Археологія', 'Archaeology', 1, 'Знання'],
  ['Мистецтво / Ремесло', 'Art/Craft', 5, 'Технічні', ''], ['Мистецтво / Ремесло', 'Art/Craft (Photography)', 5, 'Технічні', 'Фотографія'],
  ['Мистецтво / Ремесло', 'Art/Craft (Acting)', 5, 'Соціальні', 'Акторська майстерність'], ['Мистецтво / Ремесло', 'Art/Craft (Fine Art)', 5, 'Технічні', 'Живопис'],
  ['Чарівність', 'Charm', 15, 'Соціальні'], ['Лазіння', 'Climb', 20, 'Фізичні'], ['Кредитний рейтинг', 'Credit Rating', 0, 'Соціальні'],
  ['Міфи Ктулху', 'Cthulhu Mythos', 0, 'Міфи', '', 'Не можна підвищувати при створенні; кожен пункт зменшує максимум Розсудливості.'],
  ['Маскування', 'Disguise', 5, 'Соціальні'], ['Ухилення', 'Dodge', 0, 'Бойові', '', 'Базове значення: половина Спритності (DEX / 2).'],
  ['Керування автомобілем', 'Drive Auto', 20, 'Технічні'], ['Ремонт електрики', 'Electrical Repair', 10, 'Технічні'], ['Балаканина', 'Fast Talk', 5, 'Соціальні'],
  ['Бій', 'Fighting (Brawl)', 25, 'Бойові', 'Бійка'], ['Бій', 'Fighting (Axe)', 15, 'Бойові', 'Сокира'], ['Бій', 'Fighting (Chainsaw)', 10, 'Бойові', 'Бензопила'],
  ['Бій', 'Fighting (Flail)', 10, 'Бойові', 'Ціп'], ['Бій', 'Fighting (Garrote)', 15, 'Бойові', 'Гарота'], ['Бій', 'Fighting (Sword)', 20, 'Бойові', 'Меч'],
  ['Бій', 'Fighting (Spear)', 20, 'Бойові', 'Спис'], ['Бій', 'Fighting (Whip)', 5, 'Бойові', 'Батіг'],
  ['Вогнепальна зброя', 'Firearms (Handgun)', 20, 'Бойові', 'Пістолет'], ['Вогнепальна зброя', 'Firearms (Rifle/Shotgun)', 25, 'Бойові', 'Гвинтівка / Рушниця'],
  ['Вогнепальна зброя', 'Firearms (SMG)', 15, 'Бойові', 'Пістолет-кулемет'], ['Вогнепальна зброя', 'Firearms (Machine Gun)', 10, 'Бойові', 'Кулемет'],
  ['Вогнепальна зброя', 'Firearms (Heavy Weapons)', 10, 'Бойові', 'Важка зброя'], ['Вогнепальна зброя', 'Firearms (Flamethrower)', 10, 'Бойові', 'Вогнемет'],
  ['Перша допомога', 'First Aid', 30, 'Знання'], ['Історія', 'History', 5, 'Знання'], ['Залякування', 'Intimidate', 15, 'Соціальні'], ['Стрибки', 'Jump', 20, 'Фізичні'],
  ['Мова (рідна)', 'Language (Own)', 0, 'Знання', '', 'Базове значення дорівнює Освіті (EDU).'],
  ['Мова (інша)', 'Language (Other)', 1, 'Знання', ''], ['Мова (інша)', 'Language (Latin)', 1, 'Знання', 'Латина'], ['Мова (інша)', 'Language (English)', 1, 'Знання', 'Англійська'],
  ['Мова (інша)', 'Language (German)', 1, 'Знання', 'Німецька'], ['Мова (інша)', 'Language (French)', 1, 'Знання', 'Французька'], ['Мова (інша)', 'Language (Arabic)', 1, 'Знання', 'Арабська'],
  ['Право', 'Law', 5, 'Знання'], ['Робота з бібліотекою', 'Library Use', 20, 'Спостереження'], ['Слух', 'Listen', 20, 'Спостереження'],
  ['Злом замків', 'Locksmith', 1, 'Технічні'], ['Механічний ремонт', 'Mechanical Repair', 10, 'Технічні'], ['Медицина', 'Medicine', 1, 'Знання'],
  ['Природознавство', 'Natural World', 10, 'Знання'], ['Орієнтування', 'Navigate', 10, 'Знання'], ['Окультизм', 'Occult', 5, 'Знання'],
  ['Керування важкою технікою', 'Operate Heavy Machinery', 1, 'Технічні'], ['Переконання', 'Persuade', 10, 'Соціальні'],
  ['Пілотування', 'Pilot', 1, 'Технічні', ''], ['Пілотування', 'Pilot (Aircraft)', 1, 'Технічні', 'Літак'], ['Пілотування', 'Pilot (Boat)', 1, 'Технічні', 'Човен'],
  ['Психологія', 'Psychology', 10, 'Соціальні'], ['Психоаналіз', 'Psychoanalysis', 1, 'Знання'], ['Верхова їзда', 'Ride', 5, 'Фізичні'],
  ['Наука', 'Science', 1, 'Знання', ''], ['Наука', 'Science (Astronomy)', 1, 'Знання', 'Астрономія'], ['Наука', 'Science (Biology)', 1, 'Знання', 'Біологія'],
  ['Наука', 'Science (Botany)', 1, 'Знання', 'Ботаніка'], ['Наука', 'Science (Chemistry)', 1, 'Знання', 'Хімія'], ['Наука', 'Science (Cryptography)', 1, 'Знання', 'Криптографія'],
  ['Наука', 'Science (Engineering)', 1, 'Знання', 'Інженерія'], ['Наука', 'Science (Forensics)', 1, 'Знання', 'Криміналістика'], ['Наука', 'Science (Geology)', 1, 'Знання', 'Геологія'],
  ['Наука', 'Science (Mathematics)', 1, 'Знання', 'Математика'], ['Наука', 'Science (Meteorology)', 1, 'Знання', 'Метеорологія'], ['Наука', 'Science (Pharmacy)', 1, 'Знання', 'Фармація'],
  ['Наука', 'Science (Physics)', 1, 'Знання', 'Фізика'], ['Наука', 'Science (Zoology)', 1, 'Знання', 'Зоологія'],
  ['Спритність рук', 'Sleight of Hand', 10, 'Фізичні'], ['Помітити приховане', 'Spot Hidden', 25, 'Спостереження'], ['Скритність', 'Stealth', 20, 'Фізичні'],
  ['Виживання', 'Survival', 10, 'Фізичні', ''], ['Виживання', 'Survival (Desert)', 10, 'Фізичні', 'Пустеля'], ['Виживання', 'Survival (Arctic)', 10, 'Фізичні', 'Арктика'],
  ['Виживання', 'Survival (Sea)', 10, 'Фізичні', 'Море'],
  ['Плавання', 'Swim', 20, 'Фізичні'], ['Метання', 'Throw', 20, 'Фізичні'], ['Вистежування', 'Track', 10, 'Спостереження']
];
const TAG_DEFS = [['Важливе', '#d6b57c'], ['Небезпечне', '#cc5f58'], ['Невідоме', '#8d93a1'], ['Виявлене', '#74a97a'], ['Загиблий', '#6b6e78'],
  ['Зниклий', '#9a74c4'], ['Ворожий', '#c2615d'], ['Союзник', '#5b8fc7'], ['Підозрюваний', '#d1a24c']];
const RELTYPE_DEFS = [
  ['Знає', '#8d93a1', 'solid', 'none'], ['Працює на', '#5b8fc7', 'solid', 'ab'], ['Живе в', '#d1b24f', 'solid', 'ab'], ['Володіє', '#d08a4a', 'solid', 'ab'],
  ['Поклоняється', '#9a74c4', 'dashed', 'ab'], ['Створено', '#cf7aa3', 'solid', 'ab'], ['Розташовано в', '#b9a55a', 'dotted', 'ab'], ['Розслідує', '#4fb3bf', 'solid', 'ab'],
  ['Ворог', '#c2615d', 'solid', 'both'], ['Пов\'язано', '#7d8190', 'solid', 'none']
];
const CHARS = [['STR', 'Сила'], ['CON', 'Статура'], ['SIZ', 'Розмір'], ['DEX', 'Спритність'], ['APP', 'Привабливість'], ['INT', 'Інтелект'], ['POW', 'Сила волі'], ['EDU', 'Освіта']];
const DER_INV = [['HP', 'Здоров\'я'], ['MP', 'Магічні очки'], ['SAN', 'Розсудливість'], ['Luck', 'Удача'], ['MOV', 'Рух'], ['Build', 'Комплекція'], ['DB', 'Бонус до шкоди']];
const DER_MON = [['HP', 'Здоров\'я'], ['MP', 'Магічні очки'], ['SAN', 'Розсудливість'], ['MOV', 'Рух'], ['Build', 'Комплекція'], ['DB', 'Бонус до шкоди'], ['Armor', 'Броня']];
const T_ = (l, t, pv, o) => [l, t, pv ? 1 : 0, o];
const KEEPER = T_('Інформація для Вартового', 'longtext', 0);
const TPL_DEFS = {
  investigator: {
    visible: true, skills: [['Ухилення'], ['Помітити приховане'], ['Слух'], ['Робота з бібліотекою'], ['Психологія'], ['Переконання'], ['Перша допомога'], ['Скритність']],
    secs: [
      ['Загальна інформація', 'fields', null, [T_('Вік', 'number', 1), T_('Стать', 'text', 1), T_('Професія', 'text', 1), T_('Національність', 'text', 1), T_('Місце проживання', 'text', 1),
        T_('Передісторія', 'longtext', 1), T_('Характер', 'longtext', 1), T_('Зовнішність', 'longtext', 1), T_('Особисті цілі', 'longtext', 1), T_('Додаткові нотатки', 'longtext', 0)]],
      ['Характеристики', 'stats', CHARS, 1], ['Похідні показники', 'stats', DER_INV, 1], ['Навички', 'skills', null, 1],
      ['Бій', 'fields', null, [T_('Зброя', 'list', 1), T_('Атаки', 'list', 1), T_('Шкода', 'text', 1), T_('Броня', 'text', 1), T_('Нотатки щодо бою', 'longtext', 0)]],
      ['Спорядження', 'fields', null, [T_('Предмети', 'list', 1), T_('Спорядження', 'list', 1), T_('Артефакти', 'list', 1)]],
      ['Біографія та нотатки', 'fields', null, [T_('Біографія', 'richtext', 1), T_('Особисті нотатки', 'longtext', 0), KEEPER]]
    ]
  },
  npc: {
    visible: false, skills: [],
    secs: [
      ['Загальна інформація', 'fields', null, [T_('Вік', 'number', 1), T_('Професія', 'text', 1), T_('Зовнішність', 'longtext', 1), T_('Характер', 'longtext', 1), T_('Передісторія', 'longtext', 0),
        T_('Мотивації', 'longtext', 0), T_('Таємниці', 'longtext', 0), T_('Поточний стан', 'text', 1), T_('Нотатки', 'longtext', 0)]],
      ['Характеристики', 'stats', CHARS, 0], ['Похідні показники', 'stats', DER_INV, 0], ['Навички', 'skills', null, 0],
      ['Бій', 'fields', null, [T_('Зброя', 'list', 0), T_('Атаки', 'list', 0), T_('Шкода', 'text', 0), T_('Броня', 'text', 0)]],
      ['Додатково', 'fields', null, [T_('Спорядження', 'list', 0), T_('Заклинання', 'list', 0), T_('Таємниці для Вартового', 'longtext', 0)]]
    ]
  },
  monster: {
    visible: false, skills: [['Ухилення'], ['Скритність']],
    secs: [
      ['Загальна інформація', 'fields', null, [T_('Класифікація', 'text', 1), T_('Опис', 'longtext', 1), T_('Зовнішність', 'longtext', 1), T_('Поведінка', 'longtext', 0), T_('Середовище існування', 'text', 0), T_('Відомості про Міфи', 'richtext', 0)]],
      ['Характеристики', 'stats', CHARS, 0], ['Похідні показники', 'stats', DER_MON, 0],
      ['Бій', 'fields', null, [T_('Атаки', 'list', 0), T_('Шкода', 'text', 0), T_('Броня', 'text', 0), T_('Особливі здібності', 'longtext', 0), T_('Нотатки щодо бою', 'longtext', 0)]],
      ['Навички', 'skills', null, 0],
      ['Розсудливість', 'fields', null, [T_('Втрата розсудливості', 'text', 0), T_('Особливі ефекти', 'longtext', 0)]],
      ['Магія', 'fields', null, [T_('Заклинання', 'list', 0), T_('Ритуали', 'list', 0), T_('Особливі сили', 'longtext', 0)]],
      ['Додатково', 'fields', null, [T_('Слабкості', 'longtext', 0), T_('Імунітети', 'longtext', 0), T_('Нотатки', 'longtext', 0), T_('Таємниці Вартового', 'longtext', 0)]]
    ]
  },
  location: {
    visible: false, skills: [],
    secs: [['Опис', 'fields', null, [T_('Адреса / розташування', 'text', 1), T_('Опис', 'richtext', 1), T_('Історія', 'longtext', 0), T_('Атмосфера', 'longtext', 1), T_('Важливі деталі', 'longtext', 0), KEEPER]]]
  },
  item: {
    visible: false, skills: [],
    secs: [['Опис', 'fields', null, [T_('Тип', 'text', 1), T_('Опис', 'richtext', 1), T_('Історія', 'longtext', 0), T_('Походження', 'longtext', 0), T_('Властивості', 'longtext', 0), T_('Особливі ефекти', 'longtext', 0),
      T_('Поточний власник', 'text', 0), T_('Поточне місцезнаходження', 'text', 0), KEEPER]]]
  },
  spell: {
    visible: false, skills: [],
    secs: [['Опис', 'fields', null, [T_('Опис', 'richtext', 0), T_('Тип', 'select', 0, ['Заклинання', 'Ритуал', 'Інше']), T_('Час застосування', 'text', 0), T_('Вартість у МП', 'text', 0), T_('Вартість у розсудливості', 'text', 0),
      T_('Необхідні компоненти', 'longtext', 0), T_('Необхідні умови', 'longtext', 0), T_('Ефекти', 'longtext', 0), T_('Тривалість', 'text', 0), T_('Дальність', 'text', 0), T_('Нотатки', 'longtext', 0)]]]
  },
  org: {
    visible: false, skills: [],
    secs: [['Опис', 'fields', null, [T_('Опис', 'richtext', 1), T_('Історія', 'longtext', 0), T_('Цілі', 'longtext', 0), T_('Ідеологія', 'longtext', 0), T_('Структура', 'longtext', 0),
      T_('Важливі члени', 'list', 0), T_('Штаб-квартира', 'text', 0), T_('Вороги', 'list', 0), T_('Союзники', 'list', 0), T_('Таємниці', 'longtext', 0)]]]
  },
  document: {
    visible: false, skills: [],
    secs: [['Документ', 'fields', null, [T_('Тип', 'select', 1, ['Лист', 'Щоденник', 'Газетна стаття', 'Книга', 'Запис', 'Карта', 'Інше']), T_('Автор', 'text', 1), T_('Дата', 'date', 1),
      T_('Зміст', 'richtext', 1), T_('Опис', 'longtext', 0), KEEPER]]]
  },
  event: {
    visible: false, skills: [],
    secs: [['Подія', 'fields', null, [T_('Дата', 'date', 1), T_('Локація', 'text', 1), T_('Опис', 'richtext', 1), T_('Учасники', 'list', 1), T_('Наслідки', 'longtext', 0), T_('Нотатки Вартового', 'longtext', 0)]]]
  }
};
const defVal = t => (t === 'boolean' ? false : t === 'multiselect' || t === 'list' ? [] : '');

function buildSkillLib(d) {
  d.skillCats = SKILL_CATS.slice();
  SKILL_DEFS.forEach((s, i) => {
    const id = 'sk' + String(i).padStart(3, '0');
    d.skills[id] = { id, name: s[0], en: s[1] || '', def: s[2], base: s[2], cat: s[3] || '', spec: s[4] || '', desc: s[5] || '', custom: false };
  });
}
function findSkill(d, name, spec = '') { return Object.values(d.skills).find(s => s.name === name && (s.spec || '') === spec); }
function buildTemplate(typeId, d) {
  const def = TPL_DEFS[typeId];
  const tpl = { id: 'tpl_' + typeId, name: 'Стандартний', type: typeId, builtin: true, visible: def.visible, sections: [], fields: [], stats: [], skills: [] };
  def.secs.forEach((s, i) => {
    const id = `s_${typeId}_${i}`;
    tpl.sections.push({ id, t: s[0], k: s[1], g: null, closed: false });
    if (s[1] === 'fields') s[3].forEach((f, j) => tpl.fields.push({ id: `f_${typeId}_${i}_${j}`, sec: id, label: f[0], type: f[1], pv: !!f[2], opts: f[3] ? f[3].slice() : null, value: defVal(f[1]) }));
    else if (s[1] === 'stats') s[2].forEach((st, j) => tpl.stats.push({ id: `t_${typeId}_${i}_${j}`, sec: id, abbr: st[0], name: st[1], value: '', pv: !!s[3] }));
    else if (s[1] === 'skills') def.skills.forEach((k, j) => { const sk = findSkill(d, k[0], k[1] || ''); if (sk) tpl.skills.push({ id: `k_${typeId}_${j}`, sec: id, skillId: sk.id, n: skName(sk), value: sk.def, pv: !!s[3] }); });
  });
  return tpl;
}
const skName = s => (s.spec ? `${s.name} (${s.spec})` : s.name);

function emptyDb() {
  return { v: 1, seeded: false, entities: {}, rels: {}, pos: {}, skills: {}, skillCats: [], tags: {}, relTypes: {}, templates: {}, defTpl: {}, types: {} };
}
function seedDefaults(d) {
  TYPE_DEFS.forEach(t => { if (!d.types[t.id]) d.types[t.id] = { name: t.name, plural: t.plural, color: t.color }; });
  if (!d.seeded) {
    if (!Object.keys(d.skills).length) buildSkillLib(d);
    if (!Object.keys(d.tags).length) TAG_DEFS.forEach((t, i) => { d.tags['tg' + i] = { id: 'tg' + i, name: t[0], color: t[1] }; });
    if (!Object.keys(d.relTypes).length) RELTYPE_DEFS.forEach((t, i) => { d.relTypes['rt' + i] = { id: 'rt' + i, name: t[0], color: t[1], style: t[2], dir: t[3], w: 1.5 }; });
    d.seeded = true;
  }
  TYPE_DEFS.forEach(t => {
    const id = 'tpl_' + t.id;
    if (!d.templates[id]) d.templates[id] = buildTemplate(t.id, d);
    if (!d.defTpl[t.id] || !d.templates[d.defTpl[t.id]]) d.defTpl[t.id] = id;
  });
  return d;
}

/* ---------- 3. Структури сутностей: клонування, нормалізація ---------- */
function cloneStructure(src, keepValues = true) {
  const map = {};
  const sections = src.sections.map(s => { const id = uid('s'); map[s.id] = id; return { id, t: s.t, k: s.k, g: s.g || null, closed: false }; });
  const fields = src.fields.filter(f => map[f.sec]).map(f => ({ id: uid('f'), sec: map[f.sec], label: f.label, type: f.type, pv: !!f.pv, opts: f.opts ? f.opts.slice() : null, value: keepValues ? deep(f.value) : defVal(f.type) }));
  const stats = src.stats.filter(s => map[s.sec]).map(s => ({ id: uid('t'), sec: map[s.sec], abbr: s.abbr, name: s.name, value: keepValues ? s.value : '', pv: !!s.pv }));
  const skills = src.skills.filter(k => map[k.sec]).map(k => ({ id: uid('k'), sec: map[k.sec], skillId: k.skillId, n: k.n, value: k.value, pv: !!k.pv }));
  return { sections, fields, stats, skills };
}
function normValue(type, v) {
  if (type === 'boolean') return !!v;
  if (type === 'multiselect' || type === 'list') return Array.isArray(v) ? v.map(x => str(x)) : [];
  if (type === 'number') return v === '' || v == null ? '' : Number.isFinite(+v) ? +v : '';
  return str(v);
}
function normStruct(e, rep) {
  const out = { sections: [], fields: [], stats: [], skills: [] };
  const ids = new Set();
  (Array.isArray(e.sections) ? e.sections : []).forEach(s => {
    if (!isObj(s) || !['fields', 'stats', 'skills'].includes(s.k)) return;
    const id = str(s.id) || uid('s'); if (ids.has(id)) return; ids.add(id);
    out.sections.push({ id, t: str(s.t, 'Розділ').slice(0, 120), k: s.k, g: s.g ? str(s.g) : null, closed: !!s.closed });
  });
  let fb = null;
  const secOf = id => { if (ids.has(id)) return id; if (!fb) { fb = uid('s'); out.sections.push({ id: fb, t: 'Інше', k: 'fields', g: null, closed: false }); ids.add(fb); } return fb; };
  (Array.isArray(e.fields) ? e.fields : []).forEach(f => {
    if (!isObj(f)) { rep && rep.bad++; return; }
    const type = FIELD_TYPES[f.type] ? f.type : 'text';
    out.fields.push({ id: str(f.id) || uid('f'), sec: secOf(f.sec), label: str(f.label, 'Поле').slice(0, 120), type, pv: !!f.pv, opts: Array.isArray(f.opts) ? f.opts.map(x => str(x)) : null, value: normValue(type, f.value) });
  });
  const secKind = (id, k) => { const s = out.sections.find(x => x.id === id); return s && s.k === k ? id : null; };
  (Array.isArray(e.stats) ? e.stats : []).forEach(s => {
    if (!isObj(s)) return; const sec = secKind(s.sec, 'stats'); if (!sec) { rep && rep.bad++; return; }
    out.stats.push({ id: str(s.id) || uid('t'), sec, abbr: str(s.abbr, '?').slice(0, 24), name: str(s.name).slice(0, 80), value: str(s.value).slice(0, 40), pv: !!s.pv });
  });
  (Array.isArray(e.skills) ? e.skills : []).forEach(k => {
    if (!isObj(k)) return; const sec = secKind(k.sec, 'skills'); if (!sec) { rep && rep.bad++; return; }
    out.skills.push({ id: str(k.id) || uid('k'), sec, skillId: str(k.skillId), n: str(k.n).slice(0, 120), value: Number.isFinite(+k.value) ? +k.value : 0, pv: !!k.pv });
  });
  return out;
}
function normEntity(id, e, d, rep) {
  if (!isObj(e) || !d.types[e.type]) throw new Error('bad');
  const size = e.size === 's' || e.size === 'm' || e.size === 'l' ? e.size : Number.isFinite(+e.size) && +e.size > 0 ? clamp(+e.size, 8, 200) : 'm';
  const o = {
    id, type: e.type, name: str(e.name, 'Без назви').slice(0, 300), color: HEX.test(str(e.color)) ? e.color : null, size,
    tags: Array.isArray(e.tags) ? e.tags.filter(x => typeof x === 'string') : [], visible: !!e.visible, archived: !!e.archived,
    deleted: Number.isFinite(+e.deleted) && e.deleted ? +e.deleted : null, images: [], mainImage: null,
    created: +e.created || Date.now(), updated: +e.updated || Date.now()
  };
  (Array.isArray(e.images) ? e.images : []).forEach(im => { if (isObj(im) && im.id) o.images.push({ id: str(im.id), name: str(im.name).slice(0, 200), pv: !!im.pv }); });
  o.mainImage = o.images.some(i => i.id === e.mainImage) ? e.mainImage : (o.images[0] ? o.images[0].id : null);
  return Object.assign(o, normStruct(e, rep));
}
function spiralPos(i) { const a = i * 2.4, r = 60 * Math.sqrt(i + 1); return { x: Math.round(Math.cos(a) * r), y: Math.round(Math.sin(a) * r) }; }
const RELDIR = ['none', 'ab', 'ba', 'both'], RELSTYLE = ['solid', 'dashed', 'dotted'];
function normalizeDb(raw, rep = { bad: 0 }) {
  if (!isObj(raw)) throw new Error('Файл не містить коректної бази даних.');
  const d = emptyDb();
  d.seeded = !!raw.seeded;
  if (isObj(raw.types)) for (const [id, t] of Object.entries(raw.types)) if (isObj(t)) d.types[id] = { name: str(t.name, id), plural: str(t.plural, str(t.name, id)), color: HEX.test(str(t.color)) ? t.color : '#8d93a1' };
  seedTypesOnly(d);
  if (isObj(raw.skills)) for (const [id, s] of Object.entries(raw.skills)) if (isObj(s) && s.name) d.skills[id] = { id, name: str(s.name).slice(0, 120), en: str(s.en), def: Number.isFinite(+s.def) ? +s.def : 0, base: Number.isFinite(+s.base) ? +s.base : 0, cat: str(s.cat), spec: str(s.spec), desc: str(s.desc), custom: !!s.custom };
  d.skillCats = Array.isArray(raw.skillCats) ? raw.skillCats.map(x => str(x)).filter(Boolean) : [];
  Object.values(d.skills).forEach(s => { if (s.cat && !d.skillCats.includes(s.cat)) d.skillCats.push(s.cat); });
  if (isObj(raw.tags)) for (const [id, t] of Object.entries(raw.tags)) if (isObj(t) && t.name) d.tags[id] = { id, name: str(t.name).slice(0, 60), color: HEX.test(str(t.color)) ? t.color : '#8d93a1' };
  if (isObj(raw.relTypes)) for (const [id, t] of Object.entries(raw.relTypes)) if (isObj(t) && t.name) d.relTypes[id] = { id, name: str(t.name).slice(0, 60), color: HEX.test(str(t.color)) ? t.color : '#8d93a1', style: RELSTYLE.includes(t.style) ? t.style : 'solid', dir: RELDIR.includes(t.dir) ? t.dir : 'none', w: clamp(+t.w || 1.5, 0.5, 8) };
  if (isObj(raw.templates)) for (const [id, t] of Object.entries(raw.templates)) {
    if (!isObj(t) || !d.types[t.type]) continue;
    d.templates[id] = Object.assign({ id, name: str(t.name, 'Шаблон').slice(0, 80), type: t.type, builtin: !!t.builtin, visible: !!t.visible }, normStruct(t, rep));
  }
  d.defTpl = isObj(raw.defTpl) ? Object.assign({}, raw.defTpl) : {};
  for (const [id, e] of Object.entries(isObj(raw.entities) ? raw.entities : {})) {
    try { d.entities[id] = normEntity(id, e, d, rep); } catch (_) { rep.bad++; }
  }
  let i = 0;
  for (const id of Object.keys(d.entities)) {
    const p = isObj(raw.pos) ? raw.pos[id] : null;
    d.pos[id] = p && Number.isFinite(+p.x) && Number.isFinite(+p.y) ? { x: +p.x, y: +p.y } : spiralPos(i);
    i++;
  }
  for (const [id, r] of Object.entries(isObj(raw.rels) ? raw.rels : {})) {
    if (!isObj(r) || !d.entities[r.a] || !d.entities[r.b] || r.a === r.b) { rep.bad++; continue; }
    d.rels[id] = {
      id, a: r.a, b: r.b, label: str(r.label).slice(0, 200), typeId: d.relTypes[r.typeId] ? r.typeId : null, desc: str(r.desc).slice(0, 5000),
      dir: RELDIR.includes(r.dir) ? r.dir : 'none', color: HEX.test(str(r.color)) ? r.color : null, style: RELSTYLE.includes(r.style) ? r.style : null,
      w: Number.isFinite(+r.w) && +r.w > 0 ? clamp(+r.w, 0.5, 10) : null, arrows: r.arrows !== false, pv: r.pv !== false, dpv: !!r.dpv
    };
  }
  return seedDefaults(d);
}
function seedTypesOnly(d) { TYPE_DEFS.forEach(t => { if (!d.types[t.id]) d.types[t.id] = { name: t.name, plural: t.plural, color: t.color }; }); }

/* ---------- 4. Сховище: IndexedDB з резервом у пам'яті ---------- */
const IDB = {
  db: null, mem: { kv: new Map(), images: new Map(), backups: new Map() }, ok: false,
  open() {
    return new Promise(res => {
      try {
        const rq = indexedDB.open('mythos-archive', 1);
        rq.onupgradeneeded = () => { const d = rq.result; d.createObjectStore('kv'); d.createObjectStore('images'); d.createObjectStore('backups', { keyPath: 'id' }); };
        rq.onsuccess = () => { this.db = rq.result; this.ok = true; res(true); };
        rq.onerror = () => res(false); rq.onblocked = () => res(false);
      } catch (e) { res(false); }
    });
  },
  run(store, mode, fn) {
    return new Promise((ok, no) => {
      try {
        const tx = this.db.transaction(store, mode); const os = tx.objectStore(store); const r = fn(os);
        tx.oncomplete = () => ok(r && r.result); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error);
      } catch (e) { no(e); }
    });
  },
  async get(store, key) { return this.ok ? this.run(store, 'readonly', os => os.get(key)) : this.mem[store].get(key); },
  async put(store, val, key) { if (!this.ok) { this.mem[store].set(key !== undefined ? key : val.id, val); return; } return this.run(store, 'readwrite', os => (key !== undefined ? os.put(val, key) : os.put(val))); },
  async del(store, key) { if (!this.ok) { this.mem[store].delete(key); return; } return this.run(store, 'readwrite', os => os.delete(key)); },
  async keys(store) { return this.ok ? this.run(store, 'readonly', os => os.getAllKeys()) : Array.from(this.mem[store].keys()); },
  async all(store) { return this.ok ? this.run(store, 'readonly', os => os.getAll()) : Array.from(this.mem[store].values()); }
};

/* зображення: Blob у сховищі, кеш URL для інтерфейсу та canvas */
const imgUrls = new Map(), imgEls = new Map();
async function getBlob(id) { try { return await IDB.get('images', id); } catch (_) { return null; } }
async function imgURL(id) {
  if (!id) return null; if (imgUrls.has(id)) return imgUrls.get(id);
  const b = await getBlob(id); if (!b) return null; const u = URL.createObjectURL(b); imgUrls.set(id, u); return u;
}
function canvasImage(id) {
  const c = imgEls.get(id);
  if (c) return c.ok ? c.img : null;
  const rec = { img: new Image(), ok: false }; imgEls.set(id, rec);
  imgURL(id).then(u => { if (!u) return; rec.img.onload = () => { rec.ok = true; Board.dirty(); }; rec.img.src = u; });
  return null;
}
async function storeImage(file) {
  if (!/^image\/(png|jpe?g|webp|gif|bmp|avif)$/i.test(file.type)) throw new Error('Непідтримуваний формат зображення.');
  let blob = file;
  try {
    const bmp = await createImageBitmap(file); const max = 1600;
    if (bmp.width > max || bmp.height > max || file.size > 1.5e6) {
      const s = Math.min(1, max / Math.max(bmp.width, bmp.height)); const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * s)); cv.height = Math.max(1, Math.round(bmp.height * s));
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const out = await new Promise(r => cv.toBlob(r, 'image/webp', .9));
      if (out && out.size < file.size) blob = out;
    }
    bmp.close && bmp.close();
  } catch (_) { /* залишаємо оригінал */ }
  const id = uid('im'); await IDB.put('images', blob, id); return id;
}
const blobToDataURL = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(b); });
function dataURLToBlob(u) {
  const m = /^data:(image\/(?:png|jpe?g|webp|gif|bmp|avif));base64,(.*)$/s.exec(u); if (!m) return null;
  const bin = atob(m[2]), a = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m[1] });
}
function usedImageIds(d = db) {
  const s = new Set();
  Object.values(d.entities).forEach(e => { e.images.forEach(i => s.add(i.id)); e.fields.forEach(f => { if (f.type === 'image' && f.value) s.add(f.value); }); });
  Object.values(d.templates).forEach(t => t.fields.forEach(f => { if (f.type === 'image' && f.value) s.add(f.value); }));
  return s;
}

/* ---------- 5. Глобальний стан ---------- */
let db = emptyDb();
const PREFS_DEF = { theme: 'dark', mode: 'keeper', grid: true, snap: false, mini: true, hl: true, depth: 0, hlType: '', relLabels: 'hover', left: true, right: true, cam: { x: 0, y: 0, k: 1 }, ltab: 'ents', lastRelType: '' };
let prefs = deep(PREFS_DEF);
const S = {
  sel: new Set(), selRel: null, hover: null, hoverRel: null, connectFrom: null, focus: null, filterIds: null,
  lf: { q: '', types: new Set(), tags: new Set(), status: 'active', sort: 'name', limit: 300 }, sf: { q: '', cat: '' }
};
const isPlayer = () => prefs.mode === 'player';
const typeOf = e => db.types[e.type] || { name: e.type, plural: e.type, color: '#8d93a1' };
const colorOf = e => e.color || typeOf(e).color;
const radiusOf = e => (e.size === 's' ? 20 : e.size === 'l' ? 44 : typeof e.size === 'number' ? clamp(e.size, 8, 200) : 30);

/* видимість: єдиний шар фільтрації для дошки, списків, пошуку та редактора */
const entLive = e => !e.deleted && !e.archived;
const entVisible = e => entLive(e) && (!isPlayer() || e.visible);
function relVisible(r) {
  const a = db.entities[r.a], b = db.entities[r.b];
  return !!(a && b && entVisible(a) && entVisible(b) && (!isPlayer() || r.pv !== false));
}
const fieldVisible = f => !isPlayer() || f.pv;
function mainImageId(e) {
  if (!e.mainImage) return null;
  const im = e.images.find(i => i.id === e.mainImage); if (!im) return null;
  return isPlayer() && !im.pv ? null : im.id;
}
const V = { ents: [], rels: [], entSet: new Set(), adj: new Map(), idx: new Map(), byId: new Map() };
function rebuildView() {
  V.ents = Object.values(db.entities).filter(entVisible);
  V.entSet = new Set(V.ents.map(e => e.id));
  V.rels = Object.values(db.rels).filter(relVisible);
  V.adj = new Map(); V.idx = new Map();
  const groups = new Map();
  for (const r of V.rels) {
    for (const [x, y] of [[r.a, r.b], [r.b, r.a]]) { if (!V.adj.has(x)) V.adj.set(x, []); V.adj.get(x).push({ to: y, r }); }
    const k = r.a < r.b ? r.a + '|' + r.b : r.b + '|' + r.a; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(r);
  }
  groups.forEach(list => { list.sort((p, q) => (p.id < q.id ? -1 : 1)); list.forEach((r, i) => V.idx.set(r.id, { i, n: list.length })); });
  computeFocus();
}
function relTypeOf(r) { return (r.typeId && db.relTypes[r.typeId]) || null; }
const relColor = r => r.color || (relTypeOf(r) || {}).color || '#8d93a1';
const relStyle = r => r.style || (relTypeOf(r) || {}).style || 'solid';
const relWidth = r => r.w || (relTypeOf(r) || {}).w || 1.5;
const relName = r => r.label || (relTypeOf(r) || {}).name || 'Зв\'язок';

/* підсвічування мережі: тимчасовий візуальний фільтр, дані не змінює */
function computeFocus() {
  S.focus = null;
  if (!prefs.hl || !S.sel.size) return;
  const starts = [...S.sel].filter(id => V.entSet.has(id)); if (!starts.length) return;
  const maxD = prefs.depth || Infinity, nodes = new Map(starts.map(id => [id, 0])); const q = starts.slice();
  while (q.length) {
    const id = q.shift(), d = nodes.get(id); if (d >= maxD) continue;
    for (const { to, r } of V.adj.get(id) || []) {
      if (prefs.hlType && r.typeId !== prefs.hlType) continue;
      if (!nodes.has(to)) { nodes.set(to, d + 1); q.push(to); }
    }
  }
  const rels = new Set();
  for (const r of V.rels) if (nodes.has(r.a) && nodes.has(r.b) && (!prefs.hlType || r.typeId === prefs.hlType)) rels.add(r.id);
  S.focus = { nodes, rels };
}

/* ---------- 6. Збереження та історія (знімки) ---------- */
const H = { undo: [], redo: [], last: '' };
let saveState = 'saved', saveTimer = null, commitTimer = null, persistent = true;
function setSaveState(s) {
  saveState = s; const el = $('#savestat'); if (!el) return;
  el.className = s === 'saving' || s === 'dirty' ? 'saving' : s === 'err' ? 'err' : '';
  el.lastElementChild.textContent = s === 'saved' ? (persistent ? 'Збережено' : 'Лише в пам\'яті') : s === 'err' ? 'Помилка збереження' : 'Збереження…';
}
async function saveNow() {
  clearTimeout(saveTimer); setSaveState('saving');
  try { await IDB.put('kv', { db, savedAt: Date.now() }, 'db'); await IDB.put('kv', prefs, 'prefs'); setSaveState('saved'); }
  catch (e) { console.error(e); setSaveState('err'); }
}
function scheduleSave() { setSaveState('dirty'); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 450); }
const savePrefsSoon = debounce(() => { IDB.put('kv', prefs, 'prefs').catch(() => { }); }, 400);
function histReset() { H.undo = []; H.redo = []; H.last = JSON.stringify(db); }
function commit() {
  clearTimeout(commitTimer); commitTimer = null;
  const s = JSON.stringify(db); if (s === H.last) return false;
  H.undo.push(H.last); if (H.undo.length > 60) H.undo.shift(); H.last = s; H.redo = [];
  scheduleSave(); updateUndoButtons(); return true;
}
function commitSoon() { setSaveState('dirty'); clearTimeout(commitTimer); commitTimer = setTimeout(commit, 700); }
function flushCommit() { if (commitTimer) commit(); }
function restoreSnapshot(s) {
  db = JSON.parse(s); seedDefaults(db);
  for (const id of [...S.sel]) if (!db.entities[id]) S.sel.delete(id);
  if (S.selRel && !db.rels[S.selRel]) S.selRel = null;
  fullRefresh(); scheduleSave(); updateUndoButtons();
}
function undo() { flushCommit(); if (isPlayer() || !H.undo.length) return; H.redo.push(H.last); H.last = H.undo.pop(); restoreSnapshot(H.last); toast('Скасовано'); }
function redo() { flushCommit(); if (isPlayer() || !H.redo.length) return; H.undo.push(H.last); H.last = H.redo.pop(); restoreSnapshot(H.last); toast('Повернуто'); }
function updateUndoButtons() { const u = $('#btn-undo'), r = $('#btn-redo'); if (u) u.disabled = isPlayer() || !H.undo.length; if (r) r.disabled = isPlayer() || !H.redo.length; }

/* ---------- 7. Операції над даними ---------- */
const ents = () => Object.values(db.entities);
function touch(e) { e.updated = Date.now(); }
function newEntity(typeId, tplId, x, y) {
  const tpl = db.templates[tplId] || db.templates[db.defTpl[typeId]] || buildTemplate(typeId, db);
  const s = cloneStructure(tpl, false);
  tpl.stats.forEach((st, i) => { s.stats[i] && (s.stats[i].value = ''); });
  tpl.skills.forEach((k, i) => { if (s.skills[i]) s.skills[i].value = k.value; });
  const e = Object.assign({
    id: uid('e'), type: typeId, name: 'Без назви', color: null, size: 'm', tags: [], visible: !!tpl.visible, archived: false, deleted: null,
    images: [], mainImage: null, created: Date.now(), updated: Date.now()
  }, s);
  db.entities[e.id] = e; db.pos[e.id] = { x: Math.round(x), y: Math.round(y) };
  return e;
}
function freeSpot(cx, cy) {
  const pts = Object.entries(db.pos).filter(([id]) => db.entities[id] && entLive(db.entities[id])).map(([, p]) => p);
  for (let i = 0; i < 400; i++) {
    const a = i * 2.4, r = i === 0 ? 0 : 56 * Math.sqrt(i), x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (!pts.some(p => Math.hypot(p.x - x, p.y - y) < 84)) return { x: Math.round(x), y: Math.round(y) };
  }
  return { x: cx, y: cy };
}
function duplicateEntity(id) {
  const src = db.entities[id]; if (!src) return null;
  const e = deep(src); e.id = uid('e'); e.name = src.name + ' (копія)'; e.created = e.updated = Date.now(); e.deleted = null; e.archived = false;
  const s = cloneStructure(src, true); e.sections = s.sections; e.fields = s.fields; e.stats = s.stats; e.skills = s.skills;
  const p = db.pos[id] || { x: 0, y: 0 }; const spot = freeSpot(p.x + 90, p.y + 60);
  db.entities[e.id] = e; db.pos[e.id] = spot; return e;
}
function removeEntityForever(id) {
  delete db.entities[id]; delete db.pos[id];
  for (const r of Object.values(db.rels)) if (r.a === id || r.b === id) delete db.rels[r.id];
  S.sel.delete(id);
}
function addRelation(a, b, typeId) {
  const t = db.relTypes[typeId] || db.relTypes[prefs.lastRelType] || Object.values(db.relTypes)[0] || null;
  const r = { id: uid('r'), a, b, label: t ? t.name : '', typeId: t ? t.id : null, desc: '', dir: t ? t.dir : 'none', color: null, style: null, w: null, arrows: true, pv: true, dpv: false };
  db.rels[r.id] = r; return r;
}
function entityText(e, forPlayer) {
  const out = [];
  e.fields.forEach(f => { if (forPlayer && !f.pv) return; const v = f.value; if (f.type === 'boolean' || f.type === 'image') return; const t = Array.isArray(v) ? v.join(' ') : str(v); if (t) out.push(f.type === 'richtext' ? htmlToText(t) : t); });
  return out.join(' ');
}
function htmlToText(html) { const d = document.createElement('div'); d.innerHTML = sanitizeHTML(html); return d.textContent || ''; }
const ALLOWED_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'H2', 'H3', 'P', 'BR', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'A', 'DIV', 'SPAN', 'S', 'HR']);
function sanitizeHTML(html) {
  const doc = new DOMParser().parseFromString('<body>' + str(html) + '</body>', 'text/html');
  const walk = n => {
    for (const c of Array.from(n.childNodes)) {
      if (c.nodeType === 3) continue;
      if (c.nodeType !== 1 || !ALLOWED_TAGS.has(c.tagName)) { if (c.nodeType === 1 && /^(SCRIPT|STYLE|IFRAME|OBJECT|EMBED)$/.test(c.tagName)) { c.remove(); continue; } walk(c); while (c.firstChild) n.insertBefore(c.firstChild, c); c.remove(); continue; }
      for (const a of Array.from(c.attributes)) {
        if (c.tagName === 'A' && a.name === 'href' && /^https?:\/\//i.test(a.value)) continue;
        c.removeAttribute(a.name);
      }
      if (c.tagName === 'A') { c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener noreferrer'); }
      walk(c);
    }
  };
  walk(doc.body); return doc.body.innerHTML;
}
/* похідні показники за правилами 7-ї редакції */
function calcDerived(e) {
  const g = a => { const s = e.stats.find(x => x.abbr.toUpperCase() === a); const n = s ? parseFloat(s.value) : NaN; return Number.isFinite(n) ? n : null; };
  const set = (a, v) => { const s = e.stats.find(x => x.abbr.toUpperCase() === a); if (s && v != null) { s.value = String(v); return 1; } return 0; };
  const STR = g('STR'), CON = g('CON'), SIZ = g('SIZ'), DEX = g('DEX'), POW = g('POW'); let n = 0;
  if (CON != null && SIZ != null) n += set('HP', Math.floor((CON + SIZ) / 10));
  if (POW != null) { n += set('MP', Math.floor(POW / 5)); n += set('SAN', POW); }
  if (STR != null && DEX != null && SIZ != null) n += set('MOV', STR < SIZ && DEX < SIZ ? 7 : STR > SIZ && DEX > SIZ ? 9 : 8);
  if (STR != null && SIZ != null) {
    const t = STR + SIZ; let db_ = '-2', b = -2;
    if (t > 164) { const extra = Math.ceil((t - 164) / 80); db_ = extra === 1 ? '+1к6' : `+${extra}к6`; b = 2 + (extra - 1); if (t <= 204) { db_ = '+1к6'; b = 2; } }
    else if (t > 124) { db_ = '+1к4'; b = 1; } else if (t > 84) { db_ = '0'; b = 0; } else if (t > 64) { db_ = '-1'; b = -1; }
    n += set('DB', db_); n += set('Build', b);
  }
  return n;
}
function createDemo() {
  const mk = (type, name, x, y, f, vis) => {
    const e = newEntity(type, null, x, y); e.name = name; e.visible = vis !== false;
    const set = (label, v) => { const fl = e.fields.find(q => q.label === label); if (fl) fl.value = v; }; Object.entries(f || {}).forEach(([k, v]) => set(k, v)); return e;
  };
  const rt = n => Object.values(db.relTypes).find(t => t.name === n);
  const link = (a, b, n, extra = {}) => { const r = addRelation(a.id, b.id, (rt(n) || {}).id); Object.assign(r, extra); return r; };
  const tag = n => (Object.values(db.tags).find(t => t.name === n) || {}).id;
  const john = mk('investigator', 'Джон Картер', -260, 0, { 'Професія': 'Приватний детектив', 'Вік': 34, 'Місце проживання': 'Аркгем, Массачусетс' });
  ['STR:60', 'CON:55', 'SIZ:65', 'DEX:70', 'APP:50', 'INT:75', 'POW:60', 'EDU:70'].forEach(s => { const [a, v] = s.split(':'); const st = john.stats.find(x => x.abbr === a); if (st) st.value = v; });
  calcDerived(john);
  const npc = mk('npc', 'Доктор Генрі Армітедж', 0, -150, { 'Професія': 'Бібліотекар університету', 'Таємниці': 'Знає, де зберігається справжній примірник книги.' }); npc.visible = true;
  const org = mk('org', 'Орден Сутінкової Зорі', 250, -60, { 'Опис': '<p>Таємне товариство, що збирається у підвалах старого міста.</p>', 'Таємниці': 'Керівник ордену — мер міста.' }, false);
  const mon = mk('monster', 'Безіменна тінь', 470, 90, { 'Класифікація': 'Створіння Міфу', 'Опис': 'Темна істота, що ховається у тінях.' }, false);
  const art = mk('item', 'Срібний ключ', 180, 190, { 'Тип': 'Артефакт', 'Опис': '<p>Старовинний ключ із дивними символами.</p>' }, false);
  const loc = mk('location', 'Бібліотека Міскатонічного університету', -80, 170, { 'Адреса / розташування': 'Аркгем', 'Атмосфера': 'Запах старого паперу та пилу.' });
  const doc = mk('document', 'Щоденник професора', -420, -140, { 'Тип': 'Щоденник', 'Автор': 'Проф. Вілмарт', 'Зміст': '<p>«Вони приходять, коли зорі стають правильними…»</p>' });
  const evt = mk('event', 'Зникнення першої жертви', -400, 160, { 'Локація': 'Порт Аркгема', 'Опис': '<p>Рибалка зник за дивних обставин.</p>' });
  loc.tags = [tag('Важливе')]; mon.tags = [tag('Небезпечне')]; org.tags = [tag('Підозрюваний')];
  link(john, npc, 'Знає'); link(npc, loc, 'Працює на', { label: 'Працює в' }); link(npc, org, 'Знає', { label: 'Підозрює', desc: 'Армітедж думає, що орден пов\'язаний зі зникненнями.', dpv: false });
  link(org, mon, 'Поклоняється'); link(org, art, 'Володіє'); link(art, loc, 'Розташовано в', { pv: false }); link(john, doc, 'Розслідує', { label: 'Вивчає' });
  link(john, evt, 'Розслідує'); link(evt, loc, 'Розташовано в', { label: 'Пов\'язано з' }); link(org, john, 'Ворог');
  return [john, npc, org, mon, art, loc, doc, evt];
}
