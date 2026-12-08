// Builder of the Holy War: app shell (session, navigation, saving, undo, build / test play, jobs).
import { homePage } from './pages/home.js';
import { charactersPage } from './pages/characters.js';
import { classesPage } from './pages/classes.js';
import { mapsPage } from './pages/maps.js';
import { eventsPage } from './pages/events.js';
import { itemsPage } from './pages/items.js';
import { armiesPage } from './pages/armies.js';
import { portraitsPage } from './pages/portraits.js';
import { titlePage } from './pages/title.js';
import { openingsPage } from './pages/openings.js';
import { spritesPage } from './pages/sprites.js';
import { battlePage } from './pages/battle.js';
import { skillsPage } from './pages/skills.js';
import { lovePage } from './pages/love.js';
import { soonPage } from './pages/soon.js';
import { musicPage } from './pages/music.js';
import { openSearch, openChanges, reloadChanges, openMore, openGuide, guideButton, scheduleCheck, drawFindings, startTour, foldHints, unfoldHints, openChapters } from './shell.js';
import { startPage } from './pages/start.js';
import { balancePage } from './pages/balance.js';

const TOKEN = location.hash.slice(1).split('/')[0] || sessionStorage.getItem('fe4studio-token') || '';
try { sessionStorage.setItem('fe4studio-token', TOKEN); } catch (e) { /* storage may be off */ }

// ---------------------------------------------------------------- API
export async function api(name, body) {
  const opt = { method: body === undefined ? 'GET' : 'POST', headers: { 'X-Studio-Token': TOKEN } };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch('/api/' + name, opt); }
  catch (e) { throw new Error('The editor stopped running. Start Builder of the Holy War again.'); }
  const data = await r.json().catch(() => ({ error: 'Unexpected reply from the editor.' }));
  if (!r.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

// ---------------------------------------------------------------- tiny DOM helper
export function h(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'text') e.textContent = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k instanceof Node ? k : document.createTextNode(k));
  return e;
}

// ---------------------------------------------------------------- feedback
let toastTimer;
export function toast(msg, err) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = 'toast' + (err ? ' err' : ''); }, err ? 4200 : 2200);
}

// ---------------------------------------------------------------- session and tables
export const app = { session: null, tables: {}, page: null };

export async function refreshSession() {
  const before = app.session;
  app.session = await api('session');
  const s = app.session;
  document.getElementById('projectName').textContent = s.projectName ? s.projectName : 'No project open';
  document.body.classList.toggle('adv', !!s.advanced);
  const shortHelp = !!s.shorthelp;
  if (document.body.classList.contains('shorthelp') !== shortHelp) {
    document.body.classList.toggle('shorthelp', shortHelp);
    if (shortHelp) foldHints(document.getElementById('page')); else unfoldHints(document.getElementById('page'));
  }
  saveState(s);
  if (s.dirty && s.autosave && s.project) autosaveSoon();
  if (before && (before.canUndo !== s.canUndo || before.canRedo !== s.canRedo || before.dirty !== s.dirty || s.dirty)) changesSoon();
  document.getElementById('btnUndo').disabled = !s.canUndo;
  document.getElementById('btnRedo').disabled = !s.canRedo;
  for (const id of ['btnSave', 'btnBuild', 'btnIps', 'btnPlay']) document.getElementById(id).disabled = !s.project;
  document.getElementById('btnSave').disabled = !s.dirty;
  document.getElementById('btnSave').hidden = !!(s.autosave && s.project);   // saving by itself: the top bar says so
  document.getElementById('btnChanges').disabled = !s.project;
  guideButton();
  scheduleCheck(s);
  document.title = (s.projectName ? s.projectName + (s.dirty ? ' (unsaved)' : '') + ' - ' : '') + 'Builder of the Holy War';
  return s;
}

export async function loadTables(names, force) {
  const need = names.filter(n => force || !app.tables[n]);
  if (need.length) Object.assign(app.tables, await api('tables', { names: need }));
  return app.tables;
}

// Change one field. Returns the stored value, or throws with a message for the person.
export async function setField(table, row, field, value) {
  const r = await api('set', { table, row, field, value });
  const t = app.tables[table];
  if (t) {
    t.rows[row][field] = r.value;
    if ('portrait' in r) t.rows[row]._portrait = r.portrait;
  }
  if (r.warning) toast(r.warning);
  await refreshSession();
  return r.value;
}

async function undoRedo(which) {
  const r = await api(which, {});
  if (!r.change) return;
  const c = r.change;
  const stale = c.tables.filter(t => app.tables[t]);
  if (stale.length) await loadTables(stale, true);
  await refreshSession();
  await app.page?.refresh?.(c);
  toast(which === 'undo' ? 'Undid a change' : 'Redid a change');
}

export async function save(quiet) {
  clearTimeout(autosaveTimer);
  if (!app.session?.dirty) return;
  saving = true; saveState(app.session);
  try { await api('save', {}); }
  finally { saving = false; }
  await refreshSession();
  if (!quiet) toast('Saved');
}

// ---------------------------------------------------------------- saving by itself (2.1)
let autosaveTimer, saving = false, saveFailed = false, changesTimer;
function autosaveSoon() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    save(true).then(() => { saveFailed = false; }).catch(e => { saveFailed = true; saveState(app.session); toast("Couldn't save: " + e.message, true); });
  }, 1200);
}
function changesSoon() { clearTimeout(changesTimer); changesTimer = setTimeout(reloadChanges, 700); }
function saveState(s) {
  const el = document.getElementById('dirty');
  el.hidden = !s?.project;
  el.className = 'savestate' + (s?.dirty && (!s.autosave || saveFailed) ? ' unsaved' : '');
  el.textContent = saving ? 'Saving…' : !s?.dirty ? 'All changes saved' : s.autosave && !saveFailed ? 'Saving…' : 'Unsaved changes';
}

export async function setSetting(key, value) {
  await api('settings', { [key]: value });
  await refreshSession();
  if (key === 'advanced') toast(value ? 'Advanced view: game IDs, bytes and codes are shown' : 'Plain view: game IDs, bytes and codes are hidden');
  if (key === 'autosave') toast(value ? 'Changes are saved as you make them' : 'Save with Ctrl+S');
  if (key === 'shorthelp') toast(value ? 'Help shows its first sentence; "more" opens the rest' : 'Help is shown in full');
}

// ---------------------------------------------------------------- jobs (build, test play, new project)
export async function watchJob(job, onDone, keepOpen = false) {
  const box = document.getElementById('job');
  box.querySelector('.ipsreveal')?.remove();
  box.hidden = false; box.className = 'job';
  document.getElementById('jobTitle').textContent = job.what + '…';
  const log = document.getElementById('jobLog');
  for (;;) {
    log.textContent = job.log; log.scrollTop = log.scrollHeight;
    if (!job.running) break;
    await new Promise(r => setTimeout(r, 400));
    job = (await api('job')).job;
  }
  box.className = 'job ' + (job.ok ? 'ok' : 'err');
  document.getElementById('jobTitle').textContent = job.ok ? job.what + ': done' : job.what + ': stopped with an error';
  log.textContent = job.log; log.scrollTop = log.scrollHeight;
  if (job.ok && !keepOpen) setTimeout(() => { if (!box.matches(':hover')) box.hidden = true; }, 6000);
  await refreshSession();
  if (job.ok && onDone) onDone(job);
}

async function build() {
  try { await watchJob(await api('build', {})); }
  catch (e) { toast(e.message, true); }
}

// ---------------------------------------------------------------- Check my hack (1.4)
async function checkHack() {
  document.querySelector('.modal.checkdlg')?.remove();
  const list = h('div', { class: 'checklist' }, h('p', { class: 'hint' }, 'Looking the hack over…'));
  const tryBuild = h('input', { type: 'checkbox' });
  const again = h('button', { class: 'btn btn-line' }, 'Check again');
  const close = h('button', { class: 'btn btn-gilt' }, 'Close');
  const modal = h('div', { class: 'modal checkdlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Check my hack' },
    h('div', { class: 'modal-box' }, h('h2', {}, 'Check my hack'),
      h('p', { class: 'sub' }, 'Units, win conditions, messages and room left, in every chapter. Nothing is changed.'),
      list,
      h('label', { class: 'checkrow' }, tryBuild, ' Also try building the ROM (slower; finds problems only the build sees)'),
      h('div', { class: 'modal-actions' }, again, close)));
  close.onclick = () => modal.remove();
  modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
  modal.addEventListener('pointerdown', e => { if (e.target === modal) modal.remove(); });
  document.body.append(modal);
  close.focus();
  const show = f => {
    const L = f.link;
    if (!L) return null;
    return h('button', { class: 'btn btn-line btn-sm', onclick: () => {
      modal.remove();
      if (L.page === 'maps') openTarget({ page: 'maps', ch: L.ch, cell: L.x !== undefined ? { x: L.x, y: L.y, row: L.row } : null });
      else openTarget(L);
    } }, 'Show');
  };
  async function run() {
    again.disabled = true;
    list.replaceChildren(h('p', { class: 'hint' }, tryBuild.checked ? 'Looking the hack over and building it…' : 'Looking the hack over…'));
    try {
      const r = await api('check' + (tryBuild.checked ? '?build=1' : ''));
      const { error, warn, info } = r.counts;
      const head = error + warn === 0
        ? h('p', { class: 'check-ok' }, '✓ No problems found.' + (info ? ' A few notes below.' : ''))
        : h('p', { class: 'check-sum' }, [error ? `${error} problem${error > 1 ? 's' : ''} to fix` : '', warn ? `${warn} thing${warn > 1 ? 's' : ''} to look at` : ''].filter(Boolean).join(', ') + '.');
      const label = { error: 'Fix', warn: 'Look', info: 'Note' };
      list.replaceChildren(head, r.findings.length ? h('ul', { class: 'check-items' }, r.findings.map(f => h('li', { class: 'check-' + f.level },
        h('span', { class: 'check-tag' }, label[f.level]),
        h('span', { class: 'check-text' }, h('b', {}, f.area + ': '), f.text), show(f)))) : null,
      h('p', { class: 'hint' }, `Checked in ${r.seconds} s.`));
    } catch (e) { list.replaceChildren(h('p', { class: 'check-fail' }, e.message)); }
    again.disabled = false;
  }
  again.onclick = run;
  run();
}

async function ipsPatch() {
  document.querySelector('.modal.ipsdlg')?.remove();
  let info;
  try { info = await api('patchinfo'); } catch (e) { toast(e.message, true); return; }
  const name = h('input', { class: 'in', value: info.name, maxlength: 60, 'aria-label': 'Patch name' });
  const author = h('input', { class: 'in', value: info.author, maxlength: 80, placeholder: 'optional', 'aria-label': 'Made by' });
  const notes = h('textarea', { class: 'in', rows: 5, maxlength: 4000, placeholder: 'What your hack changes (optional; goes in the read-me)', 'aria-label': 'Description' }, info.notes);
  let out = info.out;
  const where = h('span', { class: 'ipswhere' }, out);
  const pick = h('button', { class: 'btn btn-line', type: 'button' }, 'Change…');
  pick.onclick = async () => {
    const r = await api('dialog', { kind: 'save', ext: '.ips', title: 'Save the IPS patch as', initial: (name.value.trim() || 'patch') + '.ips' }).catch(() => ({}));
    if (r.path) { out = r.path; where.textContent = out; }
  };
  name.oninput = () => {
    // follow the name until a place was picked by hand
    if (out === info.out || out.endsWith(`${info.name}.ips`)) {
      const dir = out.slice(0, Math.max(out.lastIndexOf('/'), out.lastIndexOf('\\')) + 1);
      out = dir + (name.value.trim() || 'patch') + '.ips'; where.textContent = out; info.out = out; info.name = name.value.trim();
    }
  };
  const ok = h('button', { class: 'btn btn-gilt' }, 'Create IPS patch');
  const modal = h('div', { class: 'modal ipsdlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Create IPS patch' },
    h('div', { class: 'modal-box' }, h('h2', {}, 'Create IPS patch'),
      h('p', { class: 'hint' }, 'Builds your hack and saves only the changes as an .ips file, with a .txt read-me that says which ROM it needs and how to apply it. Players apply it to their own ROM; the game itself is never in the patch.'),
      h('div', { class: 'itgrid wide' },
        h('label', { class: 'lbl' }, h('span', {}, 'Patch name'), name), h('label', { class: 'lbl' }, h('span', {}, 'Made by'), author)),
      h('label', { class: 'lbl ipsnotes' }, h('span', {}, 'Description'), notes),
      h('div', { class: 'ipsout' }, h('span', { class: 'lbl-t' }, 'Saved to'), where, pick),
      h('div', { class: 'modal-actions' }, h('button', { class: 'btn btn-line', onclick: () => modal.remove() }, 'Cancel'), ok)));
  ok.onclick = async () => {
    try {
      const job = await api('ipspatch', { name: name.value.trim(), author: author.value.trim(), notes: notes.value, out });
      modal.remove();
      await watchJob(job, () => {
        const box = document.getElementById('job');
        const btn = h('button', { class: 'btn btn-line ipsreveal', onclick: () => api('reveal', { path: out }).catch(e => toast(e.message, true)) }, 'Show the patch');
        box.querySelector('.ipsreveal')?.remove(); box.append(btn);
        toast('IPS patch created');
      }, true);
    } catch (e) { toast(e.message, true); }
  };
  modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
  document.body.append(modal);
  name.focus();
}

async function testPlay() {
  try {
    if (!app.session.port) {
      const { path } = await api('dialog', { kind: 'exe', title: 'Where is FE4.exe (the FE4 PC port)?' });
      if (!path) return;
      await api('settings', { port: path });
    }
    await watchJob(await api('testplay', {}));
  } catch (e) { toast(e.message, true); }
}

// ---------------------------------------------------------------- things Ctrl+K can do
const hasProject = () => !!app.session?.project;
export const ACTIONS = {
  save: { label: 'Save', keys: 'Ctrl+S', run: () => save().catch(e => toast(e.message, true)), when: hasProject },
  changes: { label: 'My changes', run: () => { if (!document.querySelector('.chpanel')) openChanges(); }, when: hasProject },
  goals: { label: 'What do you want to make? (goals)', run: () => go('start'), when: hasProject },
  helpOn: { label: 'Short help: first sentences only', run: () => setSetting('shorthelp', true), when: () => !app.session?.shorthelp },
  helpOff: { label: 'Show help in full', run: () => setSetting('shorthelp', false), when: () => app.session?.shorthelp },
  tour: { label: 'Show me around the editor', run: () => { go('start'); setTimeout(startTour, 900); }, when: hasProject },
  chapters: { label: 'Chapters: the play order, new chapters', run: () => openChapters(ch => { if (ch !== undefined) rerender(); }), when: hasProject },
  check: { label: 'Check my hack', run: () => checkHack(), when: hasProject },
  build: { label: 'Build ROM', run: () => build(), when: hasProject },
  ips: { label: 'Create IPS patch', run: () => ipsPatch(), when: hasProject },
  play: { label: 'Test play', keys: 'F6', run: () => testPlay(), when: hasProject },
  undo: { label: 'Undo', keys: 'Ctrl+Z', run: () => undoRedo('undo').catch(e => toast(e.message, true)), when: () => app.session?.canUndo },
  redo: { label: 'Redo', keys: 'Ctrl+Y', run: () => undoRedo('redo').catch(e => toast(e.message, true)), when: () => app.session?.canRedo },
  advOn: { label: 'Advanced view: show game IDs, bytes and codes', run: () => setSetting('advanced', true), when: () => !app.session?.advanced },
  advOff: { label: 'Plain view: hide game IDs, bytes and codes', run: () => setSetting('advanced', false), when: () => app.session?.advanced },
  autoOn: { label: 'Save automatically', run: () => setSetting('autosave', true), when: () => !app.session?.autosave },
  autoOff: { label: 'Stop saving automatically', run: () => setSetting('autosave', false), when: () => app.session?.autosave },
};

// ---------------------------------------------------------------- pages
const PAGES = {
  start: { title: 'Start', make: startPage, needsProject: true },
  home: { title: 'Project & settings', make: homePage },
  balance: { title: 'Balance', make: balancePage, needsProject: true },
  characters: { title: 'Characters', make: charactersPage, needsProject: true },
  skills: { title: 'Skills', make: skillsPage, needsProject: true },
  love: { title: 'Love & children', make: lovePage, needsProject: true },
  classes: { title: 'Classes', make: classesPage, needsProject: true },
  maps: { title: 'Maps', make: mapsPage, needsProject: true },
  events: { title: 'Events & dialogue', make: eventsPage, needsProject: true },
  items: { title: 'Items, shops & villages', make: itemsPage, needsProject: true },
  armies: { title: 'Armies & AI', make: armiesPage, needsProject: true },
  portraits: { title: 'Portraits', make: portraitsPage, needsProject: true },
  sprites: { title: 'Map sprites', make: spritesPage, needsProject: true },
  battle: { title: 'Battle animations', make: battlePage, needsProject: true },
  music: { title: 'Music', make: musicPage, needsProject: true },
  title: { title: 'Title screen', make: titlePage, needsProject: true },
  openings: { title: 'Openings', make: openingsPage, needsProject: true },
};

export const PAGE_LIST = () => Object.entries(PAGES).filter(([, p]) => !p.needsProject || app.session?.project).map(([k, p]) => [k, p.title]);

// ---------------------------------------------------------------- going places (2.1)
// A target says where something is: {page, ...what to select there}. Pages register an opener that
// selects it (they're called before the page is drawn) and report what they show with here().
export function registerOpener(page, fn) { (globalThis.__fe4openers ||= {})[page] = fn; }

let curKey = null, replaying = false;
const hist = [];
let hpos = -1;

export function openTarget(t, fromHistory = false) {
  if (!t?.page) return;
  if (t.page === 'action') { ACTIONS[t.action]?.run(); return; }
  (globalThis.__fe4openers || {})[t.page]?.(t);
  replaying = fromHistory;
  if (curKey === t.page) show(); else go(t.page);
}

/** A page says what it shows now: a short label for the breadcrumb and a target to come back to. */
export function here(label, t) {
  const el = document.getElementById('crumbHere');
  el.replaceChildren(...(label ? [h('span', { class: 'crumbsep', 'aria-hidden': 'true' }, '›'), h('span', {}, label)] : []));
  if (!t) return;
  const e = { t, label }, cur = hist[hpos];
  queueMicrotask(drawFindings);
  if (label && Object.keys(t).length > 1) remember(e);
  if (replaying || (cur && cur.t.page === t.page && (Object.keys(cur.t).length === 1 || JSON.stringify(cur.t) === JSON.stringify(t)))) {
    if (cur && cur.t.page === t.page) hist[hpos] = e;
  } else {
    hist.splice(hpos + 1);
    hist.push(e);
    if (hist.length > 100) hist.shift();
    hpos = hist.length - 1;
  }
  navButtons();
}

/** Where the page now shows (its target), for things that depend on the chapter on screen. */
export function currentPlace() { return hist[hpos]?.t || (curKey ? { page: curKey } : null); }

// the last places opened in this project, for the Start page
const recentKey = () => 'fe4studio-recent:' + (app.session?.project || '');
function remember(e) {
  try {
    const list = JSON.parse(localStorage.getItem(recentKey()) || '[]').filter(x => JSON.stringify(x.t) !== JSON.stringify(e.t) && x.label !== e.label);
    list.unshift({ t: e.t, label: e.label });
    localStorage.setItem(recentKey(), JSON.stringify(list.slice(0, 8)));
  } catch (er) { /* no storage: nothing to remember */ }
}
export function recentPlaces() {
  try {
    return JSON.parse(localStorage.getItem(recentKey()) || '[]').filter(x => PAGES[x.t?.page]).map(x => ({ ...x, title: PAGES[x.t.page].title }));
  } catch (e) { return []; }
}

function navButtons() {
  const b = document.getElementById('btnBack'), f = document.getElementById('btnFwd');
  b.disabled = hpos <= 0; f.disabled = hpos >= hist.length - 1;
  b.title = hpos > 0 ? `Back to ${hist[hpos - 1].label || PAGES[hist[hpos - 1].t.page]?.title} (Alt+←)` : 'Back (Alt+←)';
  f.title = hpos < hist.length - 1 ? `Forward to ${hist[hpos + 1].label || PAGES[hist[hpos + 1].t.page]?.title} (Alt+→)` : 'Forward (Alt+→)';
}

function step(d) {
  const n = hpos + d;
  if (n < 0 || n >= hist.length) return;
  hpos = n;
  openTarget(hist[n].t, true);
  navButtons();
}

/** A button that opens something in its editor. */
export function link(t, text, cls = 'xlink') {
  return h('button', { type: 'button', class: cls, title: `Open in ${PAGES[t.page]?.title || 'its editor'}`, onclick: e => { e.stopPropagation(); openTarget(t); } }, text);
}

/** Draw the current page again (after something changed it from outside). */
export async function rerender() { await show(); }

async function show() {
  let key = (location.hash.split('/')[1] || '').replace(/[^a-z]/g, '');
  if (!PAGES[key]) key = app.session?.project ? 'start' : 'home';
  if (PAGES[key].needsProject && !app.session?.project) key = 'home';
  const p = PAGES[key];
  const pageChanged = curKey !== key;
  curKey = key;
  document.getElementById('pageTitle').textContent = p.title;
  document.getElementById('crumbHere').replaceChildren();
  if (pageChanged && !replaying) here('', { page: key });
  for (const a of document.querySelectorAll('#nav a, #projectName')) {
    if (a.dataset.page === key) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  const root = document.getElementById('page');
  root.replaceChildren();
  try {
    app.page = await p.make(root);
  } catch (e) {
    root.append(h('div', { class: 'empty' }, e.message));
  }
  replaying = false;
  drawFindings();
}

export function go(page) { location.hash = TOKEN + '/' + page; }

// ---------------------------------------------------------------- start
async function start() {
  for (const a of document.querySelectorAll('#nav a, #projectName')) a.href = '#' + TOKEN + '/' + a.dataset.page;
  document.getElementById('btnSave').onclick = () => save().catch(e => toast(e.message, true));
  document.getElementById('btnBuild').onclick = build;
  document.getElementById('btnIps').onclick = ipsPatch;
  document.getElementById('btnCheck').onclick = checkHack;
  document.getElementById('btnPlay').onclick = testPlay;
  document.getElementById('btnUndo').onclick = () => undoRedo('undo').catch(e => toast(e.message, true));
  document.getElementById('btnRedo').onclick = () => undoRedo('redo').catch(e => toast(e.message, true));
  document.getElementById('jobClose').onclick = () => { document.getElementById('job').hidden = true; };
  document.getElementById('btnSearch').onclick = () => openSearch();
  document.getElementById('btnChanges').onclick = () => openChanges();
  document.getElementById('btnMore').onclick = e => openMore(e.currentTarget);
  document.getElementById('btnGuide').onclick = () => openGuide();
  document.getElementById('btnFindings').onclick = () => checkHack();
  // short help: fold the hints of whatever a page draws, as it draws it
  let foldQueued = false;
  new MutationObserver(() => {
    if (foldQueued || !document.body.classList.contains('shorthelp')) return;
    foldQueued = true;
    requestAnimationFrame(() => { foldQueued = false; foldHints(document.getElementById('page')); });
  }).observe(document.getElementById('page'), { childList: true, subtree: true });
  document.getElementById('btnBack').onclick = () => step(-1);
  document.getElementById('btnFwd').onclick = () => step(1);
  navButtons();
  addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (k === 'k' || k === 'p')) { e.preventDefault(); openSearch(); }
    else if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !document.activeElement?.matches('input, textarea, select')) { e.preventDefault(); step(e.key === 'ArrowLeft' ? -1 : 1); }
    else if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save().catch(er => toast(er.message, true)); }
    else if ((e.ctrlKey || e.metaKey) && (k === 'y' || (k === 'z' && e.shiftKey))) {
      if (document.activeElement?.matches('input, textarea')) return;
      e.preventDefault(); undoRedo('redo').catch(er => toast(er.message, true));
    } else if ((e.ctrlKey || e.metaKey) && k === 'z') {
      if (document.activeElement?.matches('input, textarea')) return;
      e.preventDefault(); undoRedo('undo').catch(er => toast(er.message, true));
    } else if (e.key === 'F6') { e.preventDefault(); if (app.session?.project) testPlay(); }
  });
  addEventListener('beforeunload', e => { if (app.session?.dirty) { e.preventDefault(); e.returnValue = ''; } });
  addEventListener('hashchange', show);
  setInterval(() => api('ping', {}).catch(() => {}), 10000);
  api('ping', {}).catch(() => {});
  try {
    await refreshSession();
  } catch (e) {
    document.getElementById('page').append(h('div', { class: 'empty' }, e.message));
    return;
  }
  const job = app.session.job;
  if (job && job.running) watchJob(job);
  show();
}
start();
