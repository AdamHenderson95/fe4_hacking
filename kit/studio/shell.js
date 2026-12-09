// Builder of the Holy War 2.1: search (Ctrl+K) and the My changes panel.
import { api, h, toast, app, openTarget, refreshSession, loadTables, rerender, ACTIONS, PAGE_LIST, setSetting, go, currentPlace, recentPlaces } from './app.js';
import { RECIPES } from './recipes.js';

// ---------------------------------------------------------------- search
let index = null;

const fold = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

function score(e, words) {
  const label = fold(e.label), all = fold(`${e.label} ${e.kind} ${e.sub || ''}`);
  let sc = 0;
  for (const w of words) {
    const i = all.indexOf(w);
    if (i < 0) return -1;
    sc += label.startsWith(w) ? 30 : label.includes(' ' + w) ? 20 : label.includes(w) ? 10 : 2;
  }
  return sc - label.length / 100;
}

export async function openSearch(initial = '') {
  if (document.querySelector('.modal.kdlg')) { document.querySelector('.kdlg input')?.focus(); return; }
  const input = h('input', { class: 'kinput', type: 'search', placeholder: 'Find a character, item, class, chapter, song, line of dialogue, page or action…', 'aria-label': 'Search', value: initial, autocomplete: 'off', spellcheck: 'false' });
  const list = h('div', { class: 'klist', role: 'listbox' });
  const modal = h('div', { class: 'modal kdlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Search' },
    h('div', { class: 'kbox' }, input, list,
      h('div', { class: 'kfoot' }, h('span', {}, h('kbd', {}, '↑'), h('kbd', {}, '↓'), ' to choose · ', h('kbd', {}, 'Enter'), ' to open · ', h('kbd', {}, 'Esc'), ' to close'))));
  const close = () => modal.remove();
  modal.addEventListener('pointerdown', e => { if (e.target === modal) close(); });
  document.body.append(modal);
  input.focus();

  const statics = () => [
    ...PAGE_LIST().map(([key, title]) => ({ kind: 'Page', label: title, sub: '', t: { page: key } })),
    ...Object.entries(ACTIONS).filter(([, a]) => !a.when || a.when()).map(([k, a]) => ({ kind: 'Action', label: a.label, sub: a.keys || '', t: { page: 'action', action: k } })),
    ...(app.session?.project ? RECIPES.map(r => ({ kind: 'Goal', label: r.title, sub: r.blurb, goal: r.id, t: { page: 'start' } })) : []),
  ];
  let results = [], cur = 0, talk = [], talkFor = '';
  const draw = () => {
    list.replaceChildren();
    const all = results.concat(talk);
    if (!all.length) { list.append(h('p', { class: 'kempty' }, input.value.trim() ? 'Nothing matches.' : 'Type to search.')); return; }
    let last = null;
    all.forEach((e, i) => {
      if (e.kind !== last && (e.kind === 'Dialogue' || !results.slice(0, i).some(x => x.kind === e.kind))) {
        list.append(h('div', { class: 'kgroup' }, e.kind === 'Dialogue' ? 'Dialogue' : e.group || e.kind));
      }
      last = e.kind;
      const b = h('button', { class: 'kitem', role: 'option', 'aria-selected': String(i === cur), onclick: () => choose(e), onpointermove: () => { if (cur !== i) { cur = i; mark(); } } },
        h('span', { class: 'kkind' }, e.kind), h('span', { class: 'klabel' }, e.label), e.sub ? h('span', { class: 'ksub' }, e.sub) : null);
      list.append(b);
    });
    mark();
  };
  const mark = () => {
    const items = list.querySelectorAll('.kitem');
    items.forEach((b, i) => b.setAttribute('aria-selected', String(i === cur)));
    items[cur]?.scrollIntoView({ block: 'nearest' });
  };
  const choose = e => { close(); if (e.goal) openGuide(e.goal, true); else openTarget(e.t); };
  const run = () => {
    const q = fold(input.value.trim()), words = q.split(/\s+/).filter(Boolean);
    const pool = statics().concat(index || []);
    if (!words.length) results = statics().slice(0, 12).map(e => ({ ...e, group: e.kind === 'Page' ? 'Pages' : 'Actions' }));
    else {
      results = pool.map(e => [score(e, words), e]).filter(([s]) => s >= 0).sort((a, b) => b[0] - a[0]).slice(0, 40).map(([, e]) => e);
      // keep each kind together, kinds ordered by their best result
      const order = [];
      for (const e of results) if (!order.includes(e.kind)) order.push(e.kind);
      results.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    }
    cur = 0;
    if (input.value.trim().length < 3) talk = [];
    draw();
    findTalk();
  };
  let talkTimer;
  const findTalk = () => {
    clearTimeout(talkTimer);
    const q = input.value.trim();
    if (q.length < 3 || q === talkFor) return;
    talkTimer = setTimeout(async () => {
      try {
        const r = await api('dsearch?q=' + encodeURIComponent(q));
        if (input.value.trim() !== q) return;
        talkFor = q;
        talk = r.results.slice(0, 8).map(x => ({ kind: 'Dialogue', label: '“' + x.snippet.trim() + '”', sub: x.chapters.length ? x.chapters.map(c => c ? `Chapter ${c}` : 'Prologue').join(', ') : '', t: { page: 'events', q, ch: x.chapters[0] } }));
        draw();
      } catch (e) { /* no project yet */ }
    }, 250);
  };
  input.addEventListener('input', run);
  input.addEventListener('keydown', e => {
    const n = results.length + talk.length;
    if (e.key === 'ArrowDown') { e.preventDefault(); cur = Math.min(n - 1, cur + 1); mark(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cur = Math.max(0, cur - 1); mark(); }
    else if (e.key === 'Enter') { e.preventDefault(); const e2 = results.concat(talk)[cur]; if (e2) choose(e2); }
    else if (e.key === 'Escape') { e.preventDefault(); close(); }
  });
  run();
  if (app.session?.project) {
    try { index = (await api('searchindex')).index; if (document.body.contains(modal)) run(); }
    catch (e) { /* the pages and actions still work */ }
  }
}

// ---------------------------------------------------------------- My changes
const when = t => {
  const d = new Date(t * 1000), now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return `Today ${time}`;
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return `Yesterday ${time}`;
  return `${d.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`;
};

export async function openChanges() {
  let panel = document.querySelector('.chpanel.changes');
  if (panel) { panel.remove(); document.getElementById('btnChanges')?.setAttribute('aria-pressed', 'false'); return; }
  closeGuide();
  document.getElementById('btnChanges')?.setAttribute('aria-pressed', 'true');
  const body = h('div', { class: 'chbody' }, h('p', { class: 'hint' }, 'Looking…'));
  const filter = h('input', { class: 'search', type: 'search', placeholder: 'Filter changes', 'aria-label': 'Filter changes' });
  const closeBtn = h('button', { class: 'icon-btn', 'aria-label': 'Close', title: 'Close (Esc)' }, '×');
  const count = h('span', { class: 'chcount' });
  panel = h('aside', { class: 'chpanel changes', 'aria-label': 'My changes' },
    h('div', { class: 'chhead' }, h('h2', {}, 'My changes ', count), closeBtn),
    h('p', { class: 'sub chsub' }, 'Everything this project changes from the game as it comes.'),
    filter, body);
  closeBtn.onclick = () => openChanges();
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') openChanges(); });
  panel.style.top = document.querySelector('.topbar').offsetHeight + 'px';
  document.querySelector('.main').append(panel);
  let data = null, timer = null;
  const open = {};
  async function load() {
    clearTimeout(timer);
    try { data = await api('changes'); } catch (e) { body.replaceChildren(h('p', { class: 'check-fail' }, e.message)); return; }
    if (data.status === 'building' || data.status === 'missing') timer = setTimeout(() => { if (document.body.contains(panel)) load(); }, 2000);
    draw();
  }
  function draw() {
    body.replaceChildren();
    if (data.status === 'building' || data.status === 'missing') {
      count.textContent = '';
      body.append(h('p', { class: 'hint' }, 'Reading the original game to compare with. This happens once and takes about 15 seconds…'));
    } else if (data.status.startsWith('failed')) {
      body.append(h('p', { class: 'check-fail' }, "Couldn't read the original game: " + data.status.slice(8)));
    } else {
      count.textContent = data.count ? String(data.count) : '';
      const q = filter.value.trim().toLowerCase();
      if (!data.count) body.append(h('p', { class: 'check-ok' }, 'No changes yet: this is the game as it comes.'));
      for (const g of data.groups) {
        const items = g.items.filter(it => !q || `${g.title} ${it.title} ${it.detail}`.toLowerCase().includes(q));
        if (!items.length) continue;
        const shown = open[g.page] || q ? items : items.slice(0, 8);
        const sec = h('section', { class: 'chgroup' }, h('h3', {}, g.title, h('span', { class: 'chn' }, String(items.length))));
        for (const it of shown) {
          const undo = it.undo ? h('button', { class: 'btn btn-line btn-sm', title: 'Put this back the way the game has it (Ctrl+Z brings your change back)' }, 'Undo') : null;
          if (undo) undo.onclick = async () => {
            undo.disabled = true;
            try {
              const r = await api('changesundo', { id: it.id });
              if (r.tables?.length) await loadTables(r.tables.filter(t => app.tables[t]), true);
              await refreshSession();
              await rerender();
              toast('Put back as the game has it (Ctrl+Z brings your change back)');
              load();
            } catch (e) { undo.disabled = false; toast(e.message, true); }
          };
          sec.append(h('div', { class: 'chitem' },
            h('div', { class: 'chtext' }, h('b', {}, it.title), h('span', {}, it.detail)),
            h('div', { class: 'chbtns' }, h('button', { class: 'btn btn-line btn-sm', onclick: () => openTarget(it.link) }, 'Show'), undo)));
        }
        if (shown.length < items.length) sec.append(h('button', { class: 'linkbtn', onclick: () => { open[g.page] = true; draw(); } }, `Show all ${items.length}`));
        body.append(sec);
      }
    }
    // saved versions
    const vs = data.versions || [];
    const vsec = h('section', { class: 'chgroup chversions' }, h('h3', {}, 'Earlier versions'),
      h('p', { class: 'hint' }, 'Saving keeps a copy of what it replaces, a version every five minutes or so (the last 40, in the project\'s .history folder).'));
    if (!vs.length) vsec.append(h('p', { class: 'note' }, 'None yet: they start with your first save.'));
    for (const v of vs.slice(0, 15)) {
      const btn = h('button', { class: 'btn btn-line btn-sm' }, 'Go back to this');
      btn.onclick = async () => {
        if (!confirmBox(btn, `Put the project back as it was at ${when(v.time)}? How it is now is kept as a version too, so you can come back.`)) return;
        try {
          const r = await api('restore', { id: v.id });
          app.tables = {};
          await refreshSession();
          await rerender();
          toast(r.files ? `Back as it was at ${when(v.time)} (${r.files} file${r.files === 1 ? '' : 's'})` : 'Nothing to change: it was already like that');
          load();
        } catch (e) { toast(e.message, true); }
      };
      vsec.append(h('div', { class: 'chitem' }, h('div', { class: 'chtext' }, h('b', {}, when(v.time)), h('span', {}, v.restore ? 'Just before going back to an earlier version' : `${v.files} file${v.files === 1 ? '' : 's'} changed after this`)), h('div', { class: 'chbtns' }, btn)));
    }
    body.append(vsec);
  }
  // two clicks instead of a browser dialog: the first arms the button
  function confirmBox(btn, msg) {
    if (btn.dataset.armed) return true;
    btn.dataset.armed = '1';
    btn.textContent = 'Click again to go back';
    btn.title = msg;
    btn.classList.add('danger');
    toast(msg);
    setTimeout(() => { delete btn.dataset.armed; btn.textContent = 'Go back to this'; btn.classList.remove('danger'); }, 5000);
    return false;
  }
  filter.oninput = draw;
  panel._reload = load;
  await load();
}

export function reloadChanges() { document.querySelector('.chpanel.changes')?._reload?.(); }

// ---------------------------------------------------------------- the ⋯ menu
export function openMore(btn) {
  document.querySelector('.moremenu')?.remove();
  const s = app.session || {};
  const row = (label, help, key, val) => {
    const cb = h('input', { type: 'checkbox', checked: val ? true : null });
    cb.onchange = () => setSetting(key, cb.checked);
    return h('label', { class: 'morerow' }, cb, h('span', {}, h('b', {}, label), h('small', {}, help)));
  };
  const menu = h('div', { class: 'moremenu', role: 'dialog', 'aria-label': 'View options' },
    row('Save automatically', 'Every change is saved a moment after you make it.', 'autosave', s.autosave),
    row('Short help', 'Long help paragraphs show their first sentence; "more" opens the rest.', 'shorthelp', s.shorthelp),
    row('Advanced view', 'Show game IDs, event bytes and message codes.', 'advanced', s.advanced));
  const r = btn.getBoundingClientRect();
  menu.style.top = `${r.bottom + 6}px`;
  menu.style.right = `${innerWidth - r.right}px`;
  document.body.append(menu);
  const off = e => { if (!menu.contains(e.target) && e.target !== btn) { menu.remove(); removeEventListener('pointerdown', off, true); } };
  addEventListener('pointerdown', off, true);
  menu.addEventListener('keydown', e => { if (e.key === 'Escape') { menu.remove(); btn.focus(); } });
  menu.querySelector('input').focus();
}

// ---------------------------------------------------------------- guided goals (2.2)
const GKEY = 'fe4studio-guide';
const guideState = () => { try { return JSON.parse(localStorage.getItem(GKEY) || 'null'); } catch (e) { return null; } };
const saveGuide = g => { try { if (g) localStorage.setItem(GKEY, JSON.stringify(g)); else localStorage.removeItem(GKEY); } catch (e) { /* no storage */ } guideButton(); };

/** Show "Guide 2/5" in the top bar while a goal is under way and its panel is closed. */
export function guideButton() {
  const b = document.getElementById('btnGuide');
  if (!b) return;
  const g = guideState(), r = g && RECIPES.find(x => x.id === g.id);
  const open = !!document.querySelector('.guidepanel');
  b.hidden = !r || open || !app.session?.project;
  if (r) b.textContent = `Guide ${g.done.filter(Boolean).length}/${r.steps.length}`;
}

function closeGuide() { document.querySelector('.guidepanel')?.remove(); guideButton(); }

/** Highlight a button (a #selector, or the first button whose text starts with these words) once it shows. */
export function spotlight(spot) {
  if (!spot) return;
  const find = () => spot.startsWith('#') ? document.querySelector(spot)
    : [...document.querySelectorAll('button, a')].find(b => b.offsetParent && b.textContent.trim().startsWith(spot));
  let tries = 0;
  const look = () => {
    const el = find();
    if (!el) { if (++tries < 40) setTimeout(look, 150); return; }
    el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    el.classList.add('spot');
    setTimeout(() => el.classList.remove('spot'), 5000);
  };
  look();
}

/** Open the guide for a goal (or the one under way). fresh = start it from step 1. */
export function openGuide(id, fresh = false) {
  let g = guideState();
  if (id && (fresh || !g || g.id !== id)) g = { id, done: [], cur: 0 };
  const r = g && RECIPES.find(x => x.id === g.id);
  if (!r) return;
  document.querySelector('.chpanel')?.remove();
  document.getElementById('btnChanges')?.setAttribute('aria-pressed', 'false');
  const panel = h('aside', { class: 'chpanel guidepanel', 'aria-label': 'Guide: ' + r.title });
  panel.style.top = document.querySelector('.topbar').offsetHeight + 'px';
  const body = h('div', { class: 'chbody' });
  const hide = h('button', { class: 'icon-btn', 'aria-label': 'Hide the guide', title: 'Hide (the Guide button brings it back)' }, '×');
  hide.onclick = closeGuide;
  panel.append(h('div', { class: 'chhead' }, h('h2', {}, r.title), hide), h('p', { class: 'sub chsub' }, r.blurb), body);
  panel.addEventListener('keydown', e => { if (e.key === 'Escape') closeGuide(); });
  const goTo = i => {
    g.cur = i; saveGuide(g); draw();
    openTarget(r.steps[i].t);
    spotlight(r.steps[i].spot);
  };
  function draw() {
    body.replaceChildren(...r.steps.map((st, i) => {
      const cb = h('input', { type: 'checkbox', 'aria-label': `Step ${i + 1} done`, checked: g.done[i] ? true : null });
      cb.onchange = () => {
        g.done[i] = cb.checked;
        if (cb.checked && i === g.cur && i + 1 < r.steps.length) g.cur = i + 1;
        saveGuide(g); draw();
      };
      return h('div', { class: 'gstep' + (i === g.cur ? ' cur' : '') + (g.done[i] ? ' done' : '') }, cb,
        h('p', {}, h('span', { class: 'gnum' }, `${i + 1}.`), st.text),
        h('button', { class: 'btn btn-line btn-sm', onclick: () => goTo(i) }, 'Go there'));
    }));
    const all = r.steps.every((_, i) => g.done[i]);
    body.append(h('div', { class: 'gfoot' },
      h('button', { class: 'linkbtn', onclick: () => { closeGuide(); go('start'); } }, 'All goals'),
      h('button', { class: 'btn btn-sm ' + (all ? 'btn-gilt' : 'btn-line'), onclick: () => { saveGuide(null); closeGuide(); if (all) toast('Goal done'); } }, all ? 'Finish' : 'Stop this goal')));
  }
  saveGuide(g);
  draw();
  document.querySelector('.main').append(panel);
  guideButton();
  if (fresh) goTo(0);
}

// ---------------------------------------------------------------- problems where they are (2.3)
// Check my hack runs by itself a few seconds after you stop editing; what it finds shows as a count on
// the sidebar, a button in the top bar, and a strip on the page it concerns (this chapter only, where the
// page has chapters).
let findings = [], checkedFor = null, checkTimer = null, checking = false;
const hidden = new Set();          // pages whose strip was closed this session

export function scheduleCheck(s) {
  if (!s?.project) { findings = []; drawFindings(); return; }
  const key = `${s.project}:${s.changes}`;
  if (key === checkedFor || checking) return;
  clearTimeout(checkTimer);
  checkTimer = setTimeout(async () => {
    if (checking) return;
    checking = true;
    try {
      const r = await api('check');
      findings = r.findings.filter(f => f.level !== 'info');
      checkedFor = key;
    } catch (e) { /* no ROM yet, or a build running: try again after the next change */ }
    checking = false;
    drawFindings();
    if (app.session && `${app.session.project}:${app.session.changes}` !== checkedFor) scheduleCheck(app.session);
  }, checkedFor === null ? 2500 : 6000);
}

const findingPage = f => f.link?.page || null;

export function drawFindings() {
  const per = {};
  for (const f of findings) { const p = findingPage(f); if (p) per[p] = (per[p] || 0) + 1; }
  for (const a of document.querySelectorAll('#nav a')) {
    a.querySelector('.navbadge')?.remove();
    const n = per[a.dataset.page];
    if (n) a.append(h('span', { class: 'navbadge', title: `${n} thing${n === 1 ? '' : 's'} to look at` }, String(n)));
  }
  const pill = document.getElementById('btnFindings');
  if (pill) {
    const errs = findings.filter(f => f.level === 'error').length;
    pill.hidden = !findings.length;
    pill.textContent = `⚠ ${findings.length}`;
    pill.className = 'btn btn-sm findpill' + (errs ? ' err' : '');
    pill.title = `Check my hack found ${findings.length} thing${findings.length === 1 ? '' : 's'} to look at`;
  }
  markFindings();
  const strip = document.getElementById('pageFind');
  if (!strip) return;
  const here = currentPlace();
  const page = here?.page;
  let mine = findings.filter(f => findingPage(f) === page);
  if (here && here.ch !== undefined && here.ch !== null) mine = mine.filter(f => f.link.ch === undefined || f.link.ch === here.ch);
  strip.hidden = !mine.length || hidden.has(page);
  if (strip.hidden) { strip.replaceChildren(); return; }
  const show = f => h('button', { class: 'btn btn-line btn-sm', onclick: () => openTarget(f.link.page === 'maps'
    ? { page: 'maps', ch: f.link.ch, cell: f.link.x !== undefined ? { x: f.link.x, y: f.link.y, row: f.link.row } : null } : f.link) }, 'Show');
  const items = mine.slice(0, 3).map(f => h('li', { class: 'pf-' + f.level }, h('span', {}, h('b', {}, f.area + ': '), f.text), show(f)));
  strip.replaceChildren(
    h('ul', {}, items),
    h('div', { class: 'pfside' },
      mine.length > 3 ? h('button', { class: 'linkbtn', onclick: () => ACTIONS.check.run() }, `All ${mine.length}`) : null,
      h('button', { class: 'icon-btn', 'aria-label': 'Hide these for now', title: 'Hide these for now', onclick: () => { hidden.add(page); drawFindings(); } }, '×')));
}

// ---------------------------------------------------------------- empty panes that help (2.3)
/** What to show where a page has nothing chosen yet: a line about the page, goals that start here and
 * what you opened here last. */
export function emptyHelp(page, ...lines) {
  const goals = RECIPES.filter(r => r.id !== 'first' && r.steps[0]?.t?.page === page);
  const recent = recentPlaces().filter(e => e.t.page === page).slice(0, 5);
  return h('div', { class: 'empty emptyhelp' },
    lines.map(l => h('p', {}, l)),
    recent.length ? h('div', { class: 'ehsec' }, h('h4', {}, 'Opened lately'),
      h('div', { class: 'ehlinks' }, recent.map(e => h('button', { class: 'btn btn-line btn-sm', onclick: () => openTarget(e.t) }, e.label)))) : null,
    goals.length ? h('div', { class: 'ehsec' }, h('h4', {}, 'Goals that start here'),
      h('div', { class: 'ehlinks' }, goals.map(r => h('button', { class: 'btn btn-line btn-sm', onclick: () => openGuide(r.id, true) }, r.title)))) : null);
}

// ---------------------------------------------------------------- a first look around (2.3)
const TOUR = [
  ['#nav', 'The pages, grouped by what they change: People, World, Story, and Art & sound. Start is the page of goals.'],
  ['.stgoals', 'Not sure where to begin? Pick a goal and a checklist takes you to each place in turn.'],
  ['#btnSearch', 'Find anything: a character, an item, a chapter, a line of dialogue, or an action like Test play. Ctrl+K from anywhere.'],
  ['#btnChanges', 'Everything you changed from the game, each with Show and Undo, and earlier versions. Your work saves by itself.'],
  ['#btnPlay', 'Play your hack in the PC port. Maps also has ▶ Test this chapter, which starts a new game in the chapter you are on.'],
];

export function startTour() {
  document.querySelector('.tour')?.remove();
  let i = 0;
  const ring = h('div', { class: 'tourring' });
  const card = h('div', { class: 'tourcard', role: 'dialog', 'aria-label': 'A look around' });
  const layer = h('div', { class: 'tour' }, ring, card);
  const end = () => { layer.remove(); removeEventListener('resize', place); try { localStorage.setItem('fe4studio-toured', '1'); } catch (e) { /* none */ } };
  function place() {
    const [sel, text] = TOUR[i];
    const el = document.querySelector(sel);
    if (!el) { if (++i < TOUR.length) place(); else end(); return; }
    el.scrollIntoView({ block: 'nearest' });
    const r = el.getBoundingClientRect();
    Object.assign(ring.style, { left: `${r.left - 6}px`, top: `${r.top - 6}px`, width: `${r.width + 12}px`, height: `${Math.min(r.height, innerHeight - 40) + 12}px` });
    const next = h('button', { class: 'btn btn-gilt btn-sm' }, i === TOUR.length - 1 ? 'Done' : 'Next');
    next.onclick = () => { if (++i < TOUR.length) place(); else end(); };
    card.replaceChildren(h('p', {}, text), h('div', { class: 'tourbtns' },
      h('span', { class: 'note' }, `${i + 1} of ${TOUR.length}`), h('button', { class: 'linkbtn', onclick: end }, 'Skip'), next));
    const cw = 320, ch = card.offsetHeight || 140;
    let x = r.right + 16, y = r.top;
    if (x + cw > innerWidth - 10) { x = Math.max(10, r.left - cw - 16); }
    if (x < 10 || (r.width > innerWidth / 2)) { x = Math.min(innerWidth - cw - 10, Math.max(10, r.left)); y = r.bottom + 14; }
    if (y + ch > innerHeight - 10) y = Math.max(10, r.top - ch - 14);
    Object.assign(card.style, { left: `${x}px`, top: `${y}px` });
    next.focus();
  }
  layer.addEventListener('keydown', e => { if (e.key === 'Escape') end(); });
  document.body.append(layer);
  addEventListener('resize', place);
  place();
  place();         // again, now the card knows its height
}

export function tourDone() { try { return !!localStorage.getItem('fe4studio-toured'); } catch (e) { return true; } }

/** Outline the map's units that a finding points at (Maps calls this after drawing its units). */
export function markFindings(root = document) {
  const here = currentPlace();
  const mine = here?.page === 'maps' ? findings.filter(f => f.link?.page === 'maps' && f.link.row !== undefined && f.link.ch === here.ch) : [];
  const by = new Map(mine.map(f => [String(f.link.row), f]));
  for (const e of root.querySelectorAll('.munit')) {
    const f = by.get(e.dataset.row);
    e.classList.toggle('flagged', !!f);
    if (f) e.dataset.problem = f.text; else delete e.dataset.problem;
    if (f && !e.title.includes('⚠')) e.title += `\n⚠ ${f.text}`;
  }
}

// ---------------------------------------------------------------- short help text (2.3.1)
// With "Short help" on, a long hint shows its first sentence and a "more" button for the rest.
export function foldHints(root) {
  if (!document.body.classList.contains('shorthelp')) return;
  for (const el of root.querySelectorAll('.hint:not([data-folded])')) {
    el.dataset.folded = '1';
    if (el.querySelector('input, select, textarea, button')) continue;
    const text = el.textContent.trim();
    const m = text.match(/^(.{20,160}?[.!?:])\s+\S/);
    if (!m || text.length < 110) continue;
    const full = h('span', { class: 'hintfull' }, ...el.childNodes);
    const more = h('button', { type: 'button', class: 'hintmore', 'aria-expanded': 'false' }, 'more');
    more.onclick = () => { const open = el.classList.toggle('open'); more.textContent = open ? 'less' : 'more'; more.setAttribute('aria-expanded', String(open)); };
    el.classList.add('folded');
    el.title = text;
    el.replaceChildren(h('span', { class: 'hintshort' }, m[1] + ' '), full, ' ', more);
  }
}

export function unfoldHints(root) {
  for (const el of root.querySelectorAll('.hint.folded')) {
    const full = el.querySelector(':scope > .hintfull');
    if (full) el.replaceChildren(...full.childNodes);
    el.classList.remove('folded', 'open');
    el.removeAttribute('title');
    delete el.dataset.folded;
  }
  for (const el of root.querySelectorAll('.hint[data-folded]')) delete el.dataset.folded;
}

// ------------------------------------------------------------------ chapters (2.5)
// The play order with the chapters a project added, a form for a new one, and Delete for the newest.
// A new chapter starts as a copy of one of chapters 6-10 and is played after the chapter chosen.
export async function openChapters(onDone) {
  document.querySelector('.modal.chdlg')?.remove();
  const box = h('div', { class: 'modal-box' });
  const modal = h('div', { class: 'modal chdlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Chapters' }, box);
  const close = () => { modal.remove(); };
  modal.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  modal.addEventListener('click', e => { if (e.target === modal) close(); });
  document.body.append(modal);
  async function draw() {
    const { chapters } = await api('chapters');
    const added = chapters.filter(c => c.new);
    const newest = added.length ? Math.max(...added.map(c => c.ch)) : null;
    const game = chapters.filter(c => c.ch >= 6 && c.ch <= 10);
    const name = h('input', { class: 'in', maxlength: 30, 'aria-label': 'Name', placeholder: 'e.g. The Road to Grannvale' });
    const after = h('select', { class: 'in', 'aria-label': 'Comes after' },
      chapters.filter(c => (c.ch >= 6 && c.ch <= 10) || c.new).map(c => h('option', { value: c.ch }, c.title.split(':')[0] + (c.new ? ` (${c.title})` : ''))));
    const like = h('select', { class: 'in', 'aria-label': 'Starts as a copy of' }, game.map(c => h('option', { value: c.ch }, c.title)));
    const add = h('button', { class: 'btn btn-gilt' }, 'Add chapter');
    const full = added.length >= 6;
    add.disabled = full;
    add.onclick = async () => {
      add.disabled = true;
      try {
        const r = await api('newchapter', { name: name.value.trim(), after: Number(after.value), like: Number(like.value) });
        await refreshSession();
        toast(`${name.value.trim()} added as chapter ${r.ch} (Ctrl+Z undoes it)`);
        await draw();
        onDone?.(r.ch);
      } catch (e) { toast(e.message, true); add.disabled = full; }
    };
    name.addEventListener('keydown', e => { if (e.key === 'Enter') add.click(); });
    box.replaceChildren(
      h('h2', {}, 'Chapters'),
      h('p', { class: 'hint' }, 'The order the game plays them in. A new chapter starts as a copy of one of chapters 6-10, with its own events, map, units and songs, and the name you give it on the save screen; give it a title card with Chapter title… on Maps. Its castles, villages, arena and armies (AI included) start as copies of that chapter’s; its scenes are shared until you make one its own on Events, and its map tiles until you give it its own on Maps. New chapters go in the second generation, before the Final Chapter.'),
      h('ol', { class: 'chorder' }, chapters.map(c => h('li', { class: c.new ? 'isnew' : '' },
        h('span', {}, c.title), c.new ? h('span', { class: 'chtag' }, 'new') : null,
        c.ch === newest ? h('button', { class: 'btn btn-line btn-small', title: 'Delete this chapter (its events, map and its own deploy lists)', onclick: async () => {
          try { await api('newchapter', { delete: c.ch }); await refreshSession(); toast(`${c.title} deleted (Ctrl+Z brings it back)`); await draw(); onDone?.(null); }
          catch (e) { toast(e.message, true); }
        } }, 'Delete') : null))),
      h('h3', {}, 'New chapter'),
      full ? h('p', { class: 'note' }, 'The game has room for 6 new chapters, and they are all used.') :
        h('div', { class: 'itgrid wide' },
          h('label', { class: 'lbl' }, h('span', {}, 'Name'), name),
          h('label', { class: 'lbl' }, h('span', {}, 'Comes after'), after),
          h('label', { class: 'lbl' }, h('span', {}, 'Starts as a copy of'), like)),
      h('div', { class: 'modal-actions' }, h('button', { class: 'btn btn-line', onclick: close }, 'Close'), full ? null : add));
    if (!full) name.focus();
  }
  await draw();
}
