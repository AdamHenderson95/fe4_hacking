// Balance (2.2): characters, bosses, enemies, classes and weapons as tables to sort, filter and change
// many rows at once. Every change goes through the same checks as the other pages, and a bulk change is one
// undo step.
import { api, h, app, toast, setField, loadTables, refreshSession, registerOpener, here, link } from '../app.js';
import { GSTATS, genericStats, classRow } from '../stats.js';

const STATS = [['hp', 'HP'], ['str', 'Str'], ['mag', 'Mag'], ['skl', 'Skl'], ['spd', 'Spd'], ['def', 'Def'], ['res', 'Res'], ['lck', 'Lck']];
const ABSOLUTE = new Set(['hp', 'lck']);          // a unit's own HP and Luck aren't added to a class base
const num = (key, label, title) => ({ key, label, title, num: true });

const unitCols = [
  num('level', 'Lv', 'Level'),
  ...STATS.map(([k, l]) => ({ ...num(k, l, ABSOLUTE.has(k) ? `${l}: the unit's own` : `${l}: added to the class's base`), group: 'stats' })),
  ...STATS.map(([k, l]) => ({ ...num('g_' + k, l + '%', `${l} growth (%)`), group: 'growths' })),
  { key: '_gsum', label: 'Total %', title: 'All growths added up', calc: r => STATS.reduce((a, [k]) => a + Number(r['g_' + k] || 0), 0), group: 'growths' },
];

const TABLES = {
  units_playable: { label: 'Characters', what: 'character', cols: unitCols, link: (r, i) => ({ page: 'characters', group: 'units_playable', row: i }), level: true },
  units_npc: { label: 'Bosses & NPCs', what: 'boss or NPC', cols: unitCols, link: (r, i) => ({ page: 'characters', group: 'units_npc', row: i }), level: true },
  units_generic: {
    label: 'Enemies', what: 'enemy', link: null,
    hint: 'Generic soldiers. Each stat is their class\'s base plus its growth × their level ÷ 100 (as the game works it out), so change the level here or the class on Classes. A Power, Magic, Skill or Speed ring adds 5.',
    cols: [num('level', 'Lv', 'Level'), num('authority', 'Leadership', 'Leadership stars (0 to 5)'),
      ...GSTATS.map(([k, l], i) => ({ key: '_g' + k, label: l, title: `${l} at their level, from the class`, calc: r => genericStats(classRow(app.tables, r.class), r.level)[k] })),
      { key: '_items', label: 'Items', text: true }],
  },
  classes: {
    label: 'Classes', what: 'class', link: (r, i) => ({ page: 'classes', row: i }),
    hint: 'Class bases are added to each unit\'s own stats. Class growths are used by generic enemies; named units grow by their own.',
    cols: [
      ...STATS.filter(([k]) => k !== 'lck').map(([k, l]) => ({ ...num('base_' + k, l, `Base ${l}`), group: 'stats' })),
      ...STATS.filter(([k]) => k !== 'lck').map(([k, l]) => ({ ...num('g_' + k, l + '%', `${l} growth (%)`), group: 'growths' })),
      num('move', 'Move', 'Movement'),
    ],
  },
  items: {
    label: 'Weapons & items', what: 'item', link: (r, i) => ({ page: 'items', item: `items:${i}` }),
    cols: [{ key: 'rank', label: 'Rank', text: true }, num('mt', 'Mt', 'Might'), num('hit', 'Hit', 'Hit'), num('wt', 'Wt', 'Weight'),
      num('min_range', 'Rng min', 'Shortest range'), num('max_range', 'Rng max', 'Longest range'), num('uses', 'Uses', 'Uses'), num('price', 'Price', 'Price in gold')],
  },
};
const ORDER = ['units_playable', 'units_npc', 'units_generic', 'classes', 'items'];
const LIMITS = { level: [1, 30], authority: [0, 5], move: [1, 15], price: [0, 65535] };
const limit = f => LIMITS[f] || [0, 255];

// quick ideas: they tick every row shown and fill in the change, which you then apply
const IDEAS = {
  units_playable: [['All growths +10', 'g_*', 'add', 10]],
  units_npc: [['Everyone here +2 Defense', 'def', 'add', 2], ['Everyone here +3 HP', 'hp', 'add', 3]],
  units_generic: [['Every enemy +2 levels', 'level', 'add', 2]],
  classes: [['Every class +1 Move', 'move', 'add', 1]],
  items: [['Prices −20%', 'price', 'pct', -20], ['Every weapon +5 Hit', 'hit', 'add', 5]],
};

const st = { table: 'units_playable', sort: null, desc: false, q: '', at: '', show: 'both' };
try { Object.assign(st, JSON.parse(sessionStorage.getItem('fe4studio-balance') || '{}')); } catch (e) { /* none */ }
const remember = () => { try { sessionStorage.setItem('fe4studio-balance', JSON.stringify(st)); } catch (e) { /* none */ } };
registerOpener('balance', t => { if (t.table && TABLES[t.table]) { st.table = t.table; st.sort = null; st.q = ''; } remember(); });

export async function balancePage(root) {
  await loadTables([...ORDER, 'names']);
  const T = new Proxy({}, { get: (_, k) => app.tables[k] });   // app.tables is replaced when a version is restored
  const ticked = new Set();
  const page = h('div', { class: 'balance' });
  root.append(page);

  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const tools = h('div', { class: 'baltools' });
  const bulk = h('div', { class: 'balbulk', hidden: true });
  const hint = h('p', { class: 'hint balhint' });
  const wrap = h('div', { class: 'balwrap' });
  page.append(tabs, tools, hint, bulk, wrap);

  const classOf = r => T.classes.rows.find(c => c.index === r.class);
  const nameOf = (r, i) => r._name || (st.table === 'items' ? '' : `(no name, #${r.index ?? i})`);
  const def = () => TABLES[st.table];
  const cols = () => def().cols.filter(c => !c.group || st.show === 'both' || st.show === c.group);

  function drawTabs() {
    tabs.replaceChildren(...ORDER.map(k => h('button', { role: 'tab', 'aria-selected': String(st.table === k),
      onclick: () => { st.table = k; st.sort = null; ticked.clear(); remember(); drawAll(); } }, TABLES[k].label)));
  }

  // what a stat cell shows: the stored number, or (with "at level") what the unit can expect then
  function shown(r, c) {
    if (c.calc) return c.calc(r);
    const v = r[c.key];
    if (!def().level || st.at === '' || !STATS.some(([k]) => k === c.key)) return v;
    const cls = classOf(r), L = Number(st.at), lv = Number(r.level || 1);
    const base = (ABSOLUTE.has(c.key) ? 0 : Number(cls?.['base_' + c.key] || 0)) + Number(v || 0);
    return (base + Number(r['g_' + c.key] || 0) * Math.max(0, L - lv) / 100).toFixed(1);
  }

  function rows() {
    const all = T[st.table].rows.map((r, i) => ({ r, i }));
    const q = st.q.trim().toLowerCase();
    let out = q ? all.filter(({ r, i }) => `${nameOf(r, i)} ${r._class_name || ''} ${r._items || ''}`.toLowerCase().includes(q)) : all;
    if (st.table === 'items') out = out.filter(({ r }) => r._name);
    if (st.sort) {
      const c = def().cols.find(x => x.key === st.sort) || { key: st.sort };
      const val = ({ r, i }) => st.sort === '_name' ? nameOf(r, i).toLowerCase() : st.sort === '_class_name' ? (r._class_name || '') : c.text ? String(r[c.key] || '') : Number(shown(r, c));
      out = [...out].sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : 0) * (st.desc ? -1 : 1); });
    }
    return out;
  }

  function drawTools() {
    const q = h('input', { class: 'search', type: 'search', placeholder: `Filter by name${st.table.startsWith('units') ? ', class or item' : ''}`, 'aria-label': 'Filter', value: st.q });
    q.oninput = () => { st.q = q.value; remember(); drawTable(); };
    const bits = [q];
    if (def().cols.some(c => c.group)) {
      const sh = h('select', { class: 'in', 'aria-label': 'Columns' }, [['both', 'Stats and growths'], ['stats', 'Stats'], ['growths', 'Growths']].map(([v, t]) => h('option', { value: v, selected: st.show === v }, t)));
      sh.onchange = () => { st.show = sh.value; remember(); drawTable(); };
      bits.push(sh);
    }
    if (def().level) {
      const at = h('input', { class: 'in balat', type: 'number', min: 1, max: 30, placeholder: '–', value: st.at, 'aria-label': 'Average stats at level' });
      at.oninput = () => { st.at = at.value && Math.min(30, Math.max(1, Number(at.value))) || ''; remember(); drawTable(); };
      bits.push(h('label', { class: 'balatl', title: 'What each unit can expect at that level in their class: their stats now plus their growths for each level gained (before caps or a promotion)' }, 'Average at level ', at));
    }
    const ideas = (IDEAS[st.table] || []).map(([label, field, op, v]) => h('button', { class: 'linkbtn', onclick: () => idea(field, op, v) }, label));
    if (ideas.length) bits.push(h('span', { class: 'balideas' }, 'Ideas: ', ideas.flatMap((b, k) => k ? [' · ', b] : [b])));
    tools.replaceChildren(...bits);
    hint.textContent = def().hint || '';
    hint.hidden = !def().hint;
  }

  function header() {
    const sortBtn = (key, label, title) => h('button', { class: 'balsort', title: title ? `${title} (click to sort)` : 'Click to sort',
      onclick: () => { if (st.sort === key) st.desc = !st.desc; else { st.sort = key; st.desc = key !== '_name'; } remember(); drawTable(); } },
    label, st.sort === key ? (st.desc ? ' ▾' : ' ▴') : '');
    const all = h('input', { type: 'checkbox', 'aria-label': 'Tick every row shown' });
    all.onchange = () => { for (const { i } of rows()) all.checked ? ticked.add(i) : ticked.delete(i); drawTable(); };
    const shownRows = rows();
    all.checked = shownRows.length > 0 && shownRows.every(({ i }) => ticked.has(i));
    let lastGroup = null;
    const tr = h('tr', {}, h('th', { class: 'balcb' }, all), h('th', { class: 'balname' }, sortBtn('_name', 'Name')),
      st.table.startsWith('units') ? h('th', {}, sortBtn('_class_name', 'Class')) : null,
      cols().map(c => {
        const first = c.group && c.group !== lastGroup;
        lastGroup = c.group;
        return h('th', { class: (c.num || c.calc ? 'num' : '') + (first ? ' gstart' : '') + (c.calc ? ' calc' : '') }, sortBtn(c.key, c.label, c.title));
      }));
    return h('thead', {}, tr);
  }

  async function commit(i, key, input, r) {
    const old = r[key];
    try {
      const v = await setField(st.table, i, key, input.value);
      r[key] = v; input.value = v;
      input.classList.remove('bad');
      await refreshSession();
      // the sum of growths and "at level" depend on it
      if (key.startsWith('g_') || def().level) drawTable(true);
    } catch (e) {
      input.value = old; input.classList.add('bad');
      toast(e.message, true);
    }
  }

  function drawTable(keepFocus) {
    const focus = keepFocus && document.activeElement?.dataset?.cell;
    const list = rows();
    const at = def().level && st.at !== '';
    const tbody = h('tbody', {});
    for (const { r, i } of list) {
      const cb = h('input', { type: 'checkbox', 'aria-label': `Tick ${nameOf(r, i)}`, checked: ticked.has(i) ? true : null });
      cb.onchange = () => { cb.checked ? ticked.add(i) : ticked.delete(i); drawBulk(); };
      const L = def().link;
      let lastGroup = null;
      const tr = h('tr', { class: ticked.has(i) ? 'on' : '' },
        h('td', { class: 'balcb' }, cb),
        h('td', { class: 'balname' }, L ? link(L(r, i), nameOf(r, i), 'xlink inl') : nameOf(r, i)),
        st.table.startsWith('units') ? h('td', { class: 'balcls' }, r._class_name || '') : null,
        cols().map(c => {
          const first = c.group && c.group !== lastGroup;
          lastGroup = c.group;
          const cls = (c.num || c.calc ? 'num' : '') + (first ? ' gstart' : '');
          if (c.calc) return h('td', { class: cls + ' calc' }, String(shown(r, c)));
          if (c.text && c.key.startsWith('_')) return h('td', { class: 'baltext' }, r[c.key] || '');
          if (at && STATS.some(([k]) => k === c.key)) return h('td', { class: cls + ' calc', title: `Stored: ${r[c.key]}` }, shown(r, c));
          const [lo, hi] = limit(c.key);
          const inp = h('input', { class: 'bcell' + (c.text ? ' txt' : ''), value: r[c.key] ?? '', 'data-cell': `${i}:${c.key}`,
            'aria-label': `${nameOf(r, i)} ${c.title || c.label}`, ...(c.num ? { type: 'number', min: lo, max: hi, inputmode: 'numeric' } : {}) });
          inp.onchange = () => commit(i, c.key, inp, r);
          inp.onkeydown = e => {
            if (e.key === 'Enter') {     // down a row, like a spreadsheet
              e.preventDefault();
              const cells = [...tbody.querySelectorAll(`input[data-cell$=":${c.key}"]`)];
              const k = cells.indexOf(inp);
              (cells[k + (e.shiftKey ? -1 : 1)] || inp).focus();
            }
          };
          return h('td', { class: cls }, inp);
        }));
      tbody.append(tr);
    }
    const table = h('table', { class: 'baltable' }, header(), tbody);
    wrap.replaceChildren(table, list.length ? null : h('p', { class: 'note' }, 'Nothing matches.'));
    if (focus) wrap.querySelector(`[data-cell="${focus}"]`)?.focus();
    here(def().label, { page: 'balance', table: st.table });
    drawBulk();
  }

  // ---------------------------------------------------------------- many rows at once
  const bulkState = { field: '', op: 'add', value: '' };
  function editable() {
    const out = def().cols.filter(c => c.num && !c.calc).map(c => [c.key, c.title || c.label]);
    if (def().cols.some(c => c.key.startsWith('g_'))) out.unshift(['g_*', 'Every growth']);
    return out;
  }
  function idea(field, op, v) {
    for (const { i } of rows()) ticked.add(i);
    Object.assign(bulkState, { field, op, value: String(v) });
    drawTable();
    bulk.querySelector('.balgo')?.focus();
  }
  function drawBulk() {
    bulk.hidden = !ticked.size;
    if (!ticked.size) return;
    const fields = editable();
    if (!fields.some(([k]) => k === bulkState.field)) bulkState.field = fields[0]?.[0] || '';
    const fsel = h('select', { class: 'in', 'aria-label': 'What to change' }, fields.map(([k, t]) => h('option', { value: k, selected: k === bulkState.field }, t)));
    const osel = h('select', { class: 'in', 'aria-label': 'How' }, [['add', 'add'], ['sub', 'take away'], ['pct', 'change by %'], ['set', 'set to']].map(([k, t]) => h('option', { value: k, selected: k === bulkState.op }, t)));
    const val = h('input', { class: 'in balval', type: 'number', value: bulkState.value, 'aria-label': 'Amount' });
    fsel.onchange = () => { bulkState.field = fsel.value; };
    osel.onchange = () => { bulkState.op = osel.value; };
    val.oninput = () => { bulkState.value = val.value; };
    const go = h('button', { class: 'btn btn-gilt btn-sm balgo', onclick: apply }, 'Apply');
    bulk.replaceChildren(h('b', {}, `${ticked.size} ticked`), h('span', {}, 'Change'), fsel, osel, val, go,
      h('button', { class: 'linkbtn', onclick: () => { ticked.clear(); drawTable(); } }, 'Untick all'));
  }
  async function apply() {
    const n = Number(bulkState.value);
    if (bulkState.value === '' || Number.isNaN(n)) { toast('Enter an amount.', true); return; }
    const fields = bulkState.field === 'g_*' ? STATS.map(([k]) => 'g_' + k) : [bulkState.field];
    const changes = [];
    let clamped = 0;
    for (const i of ticked) {
      const r = T[st.table].rows[i];
      for (const f of fields) {
        const old = Number(r[f] || 0);
        let v = bulkState.op === 'add' ? old + n : bulkState.op === 'sub' ? old - n : bulkState.op === 'pct' ? Math.round(old * (100 + n) / 100) : n;
        const [lo, hi] = limit(f);
        if (v < lo || v > hi) { clamped++; v = Math.max(lo, Math.min(hi, v)); }
        if (String(v) !== String(r[f])) changes.push({ table: st.table, row: i, field: f, value: String(v) });
      }
    }
    if (!changes.length) { toast('Nothing to change: the ticked rows already have those values.'); return; }
    try {
      await api('setmany', { changes });
      await loadTables([st.table], true);
      await refreshSession();
      drawTable();
      toast(`Changed ${changes.length} value${changes.length === 1 ? '' : 's'}${clamped ? ` (${clamped} kept inside the game's limits)` : ''}. Ctrl+Z undoes it.`);
    } catch (e) { toast(e.message, true); }
  }

  function drawAll() { drawTabs(); drawTools(); drawTable(); }
  drawAll();
  return {
    refresh: async () => { await loadTables(ORDER, true); drawTable(); },
  };
}
