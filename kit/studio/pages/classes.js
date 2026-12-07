// Classes: bases, growths, weapon ranks, movement and class skills.
import { h, app, api, toast, setField, loadTables, refreshSession, registerOpener, here } from '../app.js';
import { GSTATS, genericStats } from '../stats.js';
import { emptyHelp } from '../shell.js';

const STATS = [['hp', 'HP'], ['str', 'Strength'], ['mag', 'Magic'], ['skl', 'Skill'], ['spd', 'Speed'], ['def', 'Defense'], ['res', 'Resistance']];
const WEAPONS = [['sword', 'Sword'], ['lance', 'Lance'], ['axe', 'Axe'], ['bow', 'Bow'], ['staff', 'Staff'], ['fire', 'Fire'], ['thunder', 'Thunder'], ['wind', 'Wind'], ['light', 'Light'], ['dark', 'Dark']];

let sel = null, query = '', genLevel = 10;
registerOpener('classes', t => { if (t.row !== undefined) sel = t.row; query = ''; });

export async function classesPage(root) {
  const NEEDED = ['classes', 'skills', 'units_playable', 'units_npc', 'units_children', 'units_generic', 'names', 'new_classes'];
  await loadTables(NEEDED);
  const T = app.tables;
  const split = h('div', { class: 'split' });
  const roster = h('div', { class: 'roster' });
  const sheetWrap = h('div', { class: 'sheet-wrap' });
  split.append(roster, sheetWrap);
  root.append(split);

  const search = h('input', { class: 'search', type: 'search', placeholder: 'Find a class', 'aria-label': 'Find a class', value: query });
  const list = h('div', { class: 'list' });
  const addBtn = h('button', { class: 'btn btn-line', title: 'A new class that starts as a copy of one of the game\'s', onclick: () => newClass() }, '+ New class');
  roster.append(h('div', { class: 'roster-tools' }, search, addBtn), list);
  const likeOf = c => (T.new_classes?.rows || []).find(r => r.class === c.index)?.like;

  // ---------------------------------------------------------------- a new class (72-79)
  // The game looks a class up in several tables (stats, map sprite, battle looks, kind, AI); a new one
  // gets a copy of a game class's entry in each, then you change what you want.
  function newClass() {
    document.querySelector('.modal.clsnew')?.remove();
    const game = T.classes.rows.filter(c => !likeOf(c));
    const free = 80 - T.classes.rows.length;
    const name = h('input', { class: 'in', maxlength: 12, 'aria-label': 'Name', placeholder: 'e.g. Blademaster' });
    const like = h('select', { class: 'in', 'aria-label': 'Starts as a copy of' }, game.filter(c => c._name).map(c => h('option', { value: c.index }, c._name)));
    if (sel !== null && !likeOf(T.classes.rows[sel])) like.value = T.classes.rows[sel].index;
    const ok = h('button', { class: 'btn btn-gilt' }, 'Add class');
    const modal = h('div', { class: 'modal clsnew', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'New class' },
      h('div', { class: 'modal-box' }, h('h2', {}, 'New class'),
        h('div', { class: 'itgrid wide' },
          h('label', { class: 'lbl' }, h('span', {}, 'Name'), name),
          h('label', { class: 'lbl' }, h('span', {}, 'Starts as a copy of'), like)),
        h('p', { class: 'hint' }, `It gets that class's stats, growths, weapon ranks, skills, map sprite and battle looks, and the game treats it the same way (mounted, flying, armored and how the computer plays it). Change any of it afterwards. Room for ${free} more.`),
        h('div', { class: 'modal-actions' }, h('button', { class: 'btn btn-line', onclick: () => modal.remove() }, 'Cancel'), ok)));
    if (free <= 0) { ok.disabled = true; modal.querySelector('.hint').textContent = 'The game has room for 8 new classes (72-79), and they are all used.'; }
    ok.onclick = async () => {
      const body = { name: name.value.trim(), like: Number(like.value) };
      ok.disabled = true;
      try {
        const r = await api('newclass', body); modal.remove(); await refreshSession(); await loadTables(NEEDED, true);
        sel = T.classes.rows.findIndex(c => c.index === String(r.class)); drawList(); drawSheet();
        toast(`${body.name} added (Ctrl+Z undoes it)`);
      } catch (e) { toast(e.message, true); ok.disabled = false; }
    };
    modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); if (e.key === 'Enter' && e.target === name) ok.click(); });
    document.body.append(modal);
    name.focus();
  }
  search.oninput = () => { query = search.value; drawList(); };

  const users = c => [...(T.units_playable?.rows || []), ...(T.units_npc?.rows || []), ...(T.units_children?.rows || [])]
    .filter(u => u.class === c.index && u._name).map(u => u._name);

  function drawList() {
    const q = query.trim().toLowerCase();
    list.replaceChildren(...T.classes.rows.filter(c => !q || c._name.toLowerCase().includes(q)).map(c => {
      const u = users(c);
      return h('button', { 'aria-pressed': String(c._row === sel), onclick: () => { sel = c._row; drawList(); drawSheet(); } },
        h('span', {}, c._name || `Class ${c.index}`), h('span', { class: 'sub' }, u.length ? u.slice(0, 3).join(', ') + (u.length > 3 ? ` +${u.length - 3}` : '') : ''));
    }));
  }

  function input(row, field, opts = {}) {
    const c = T.classes.rows[row];
    const e = h('input', { class: 'in' + (opts.num !== false ? ' num' : ''), value: c[field] ?? '', 'aria-label': opts.label || field, title: opts.title || null });
    e.onchange = async () => {
      try { e.value = await setField('classes', row, field, e.value); e.classList.remove('bad'); opts.after?.(); }
      catch (err) { e.classList.add('bad'); toast(err.message, true); }
    };
    return e;
  }
  const labeled = (label, el) => h('label', { class: 'lbl' }, h('span', {}, label), el);

  function drawSheet() {
    sheetWrap.replaceChildren();
    if (sel === null) {
      here('', { page: 'classes' });
      sheetWrap.append(emptyHelp('classes', 'A unit\'s stats are its class bases plus its own. Growths add up the same way.', 'Choose a class on the left, or compare them all on Balance.'));
      return;
    }
    const c = T.classes.rows[sel], row = sel;
    here(c._name, { page: 'classes', row: sel });
    const sheet = h('article', { class: 'sheet' });
    const u = users(c);
    const like = likeOf(c);
    let added = null;
    if (like !== undefined) {
      const tmpl = T.classes.rows.find(x => x.index === like);
      const nameRow = (T.names?.rows || []).findIndex(n => n.kind === 'class' && n.id === c.index);
      const nm = h('input', { class: 'in', maxlength: 12, value: nameRow >= 0 ? T.names.rows[nameRow].name : c._name, 'aria-label': 'Name in the game' });
      nm.onchange = async () => {
        try {
          const v = nm.value.trim();
          if (!v) throw new Error('A class needs a name.');
          await api('setmany', { changes: [{ table: 'names', row: nameRow, field: 'name', value: v }, { table: 'classes', row, field: '_name', value: v }] });
          T.names.rows[nameRow].name = v; c._name = v; nm.classList.remove('bad'); drawList(); sheetWrap.querySelector('h2').textContent = v; here(v, { page: 'classes', row });
          await refreshSession();
        } catch (e) { nm.classList.add('bad'); toast(e.message, true); }
      };
      const gen = (T.units_generic?.rows || []).filter(x => x.class === c.index).length;
      added = h('div', {}, h('div', { style: 'max-width:220px;margin:-4px 0 8px' }, labeled('Name in the game', nameRow >= 0 ? nm : h('span', {}, c._name))),
        h('p', { class: 'note', style: 'margin:0 0 10px' }, `A class you added · started as a copy of ${tmpl?._name || 'class ' + like} (its map sprite, battle looks, kind and AI) `,
          h('button', { class: 'btn btn-line', onclick: async () => {
            try { await api('newclass', { delete: Number(c.index) }); await refreshSession(); await loadTables(NEEDED, true); sel = null; drawList(); drawSheet(); toast(`${c._name} deleted`); }
            catch (e) { toast(e.message, true); }
          } }, 'Delete')),
        gen ? h('p', { class: 'note', style: 'margin:0 0 10px' }, `${gen} generic unit${gen > 1 ? 's' : ''} use${gen > 1 ? '' : 's'} it.`) : null);
    }
    sheet.append(h('div', { class: 'sheet-head', style: 'grid-template-columns:1fr' },
      h('div', { class: 'who' }, h('h2', {}, c._name || `Class ${c.index}`), added,
        h('p', { class: 'note', style: 'margin:0 0 10px' }, u.length ? 'Used by ' + u.join(', ') + '.' : 'No named unit starts in this class.'),
        h('div', { class: 'facts' }, labeled('Movement', input(row, 'move')),
          labeled('Flying', sel2(row, 'flier', [['0', 'No'], ['1', 'Yes']])),
          labeled('Group', input(row, 'group', { title: 'Class group number (used for effectiveness and promotion)' }))))));
    const body = h('div', { class: 'sheet-body' });
    const st = h('div', { class: 'stats', style: 'grid-template-columns: 92px 70px 70px 1fr' },
      h('span', {}), h('span', { class: 'h' }, 'Base'), h('span', { class: 'h' }, 'Growth %'), h('span', {}));
    for (const [f, label] of STATS) {
      const bar = h('div', { class: 'bar' });
      const max = f === 'hp' ? 80 : 30;
      const paint = () => bar.replaceChildren(h('i', { class: 'own', style: `width:${Math.min(100, Number(c['base_' + f] || 0) / max * 100)}%` }));
      paint();
      st.append(h('span', { class: 'name' }, label), input(row, 'base_' + f, { label: `${label} base`, after: () => { paint(); paintGen(); } }), input(row, 'g_' + f, { label: `${label} growth`, after: () => paintGen() }), bar);
    }
    // what a generic soldier of this class has at a level (the game's own formula)
    const genLv = h('input', { class: 'in clsgenlv', type: 'number', min: 1, max: 30, value: genLevel, 'aria-label': 'Level for a generic soldier' });
    const genOut = h('span', { class: 'clsgen' });
    const paintGen = () => { const g = genericStats(T.classes.rows[row], genLevel); genOut.textContent = GSTATS.map(([k, l]) => `${l} ${g[k]}`).join(' · '); };
    genLv.oninput = () => { genLevel = Math.max(1, Math.min(30, Number(genLv.value) || 1)); paintGen(); };
    paintGen();
    const left = h('section', {}, h('h3', {}, 'Bases & growths'), st,
      h('p', { class: 'hint', style: 'margin-top:10px' }, 'Luck has no class base: it is always the unit\'s own.'),
      h('div', { class: 'clsgenrow' }, h('label', {}, 'A generic soldier at level ', genLv, ':'), genOut),
      h('p', { class: 'note' }, 'Generic units have no stats of their own: each is the base plus the growth × level ÷ 100, rounded down, with no cap and no Luck.'));
    const ranks = h('div', { class: 'ranks' });
    for (const [w, label] of WEAPONS) ranks.append(labeled(label, sel2(row, 'rank_' + w, [['-', '–'], ['C', 'C'], ['B', 'B'], ['A', 'A']])));
    const right = h('section', {}, h('h3', {}, 'Weapons'), h('p', { class: 'hint' }, 'The best rank this class can use for each weapon type.'), ranks,
      h('h3', {}, 'Class skills'), chips(row));
    body.append(left, right);
    sheet.append(body);
    sheetWrap.append(sheet);
  }

  function sel2(row, field, options) {
    const c = T.classes.rows[row];
    const e = h('select', { class: 'in', 'aria-label': field });
    for (const [v, t] of options) { const o = h('option', { value: v }, t); if (v === c[field]) o.selected = true; e.append(o); }
    e.onchange = async () => { try { await setField('classes', row, field, e.value); } catch (err) { toast(err.message, true); drawSheet(); } };
    return e;
  }

  function chips(row) {
    const c = T.classes.rows[row];
    const have = new Set((c.skills || '').split(';').filter(Boolean));
    let names = (T.skills?.rows || []).filter(s => s.class_bit !== '').map(s => s.name);
    for (const n of have) if (!names.includes(n)) names.push(n);
    names = names.filter(n => have.has(n) || !(/^(Hidden|Unused)\d*/.test(n) || n.endsWith('?')));
    const desc = Object.fromEntries((T.skills?.rows || []).map(s => [s.name, s.description || s._notes || '']));
    const box = h('div', { class: 'chips' });
    for (const n of names) {
      const b = h('button', { class: 'chip', 'aria-pressed': String(have.has(n)), title: desc[n] || n }, n);
      b.onclick = async () => {
        const next = new Set(have); next.has(n) ? next.delete(n) : next.add(n);
        const v = names.filter(x => next.has(x)).join(';');
        try { await setField('classes', row, 'skills', v); have.clear(); v.split(';').filter(Boolean).forEach(x => have.add(x)); b.setAttribute('aria-pressed', String(have.has(n))); }
        catch (e) { toast(e.message, true); }
      };
      box.append(b);
    }
    return box;
  }

  drawList(); drawSheet();
  return { refresh() { drawList(); drawSheet(); } };
}
