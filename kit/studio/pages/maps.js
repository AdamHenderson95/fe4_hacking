// Maps: paint chapter maps with the game's own tiles; drag castles, villages and units into place.
import { api, h, app, toast, refreshSession, go, setField, watchJob, registerOpener, here, loadTables, rerender } from '../app.js';
import { GSTATS, genericStats } from '../stats.js';
import { markFindings, openChapters } from '../shell.js';
import { openEventAt, openTimeline } from './events.js';
import { mapActions } from './mapcards.js';

const TOOLS = [
  ['select', 'Select', 'V', 'Select and drag castles, villages and units', 'M4 3l11 6-5 1.5L8 16z'],
  ['brush', 'Paint', 'B', 'Paint the chosen tiles (right-click picks a tile)', 'M13 3l4 4-8 8H5v-4z M11 5l4 4'],
  ['fill', 'Fill', 'G', 'Fill an area of the same tile', 'M4 10l6-6 6 6-6 6z M16 12c1 2 2 3 2 4a2 2 0 0 1-4 0c0-1 1-2 2-4z'],
  ['pick', 'Pick', 'I', 'Pick a tile, or drag to copy a block of tiles', 'M14 3l3 3-2 2-3-3z M12 5l3 3-7 7H5v-3z'],
];
const ZOOMS = [1, 1.5, 2, 3, 4];
export const ARMY_COLORS = ['#3B6FD8', '#C8343F', '#D9822B', '#8A4FC2', '#2E9A5B', '#1F8A8A', '#8B6A3E', '#B83E8C'];
const TERRAIN_TINT = {
  0: '#6B5A4A', 7: '#8C7458', 2: '#A2673A', 1: '#1F5A2A', 4: '#2F8A3C', 5: '#1D4FA8', 6: '#3E86D6', 8: '#E0C26A',
  9: '#E1A92C', 10: '#E1A92C', 12: '#E1A92C', 13: '#B9852A', 14: '#9C8E6E', 15: '#C9C1AE', 18: '#3CC4D6', 22: '#3CC4D6',
  24: '#D65A9A', 25: '#D9B98A', 26: '#AAAAAA',
};
const AREA_COLORS = ['#E5484D', '#3E63DD', '#30A46C', '#F76B15', '#8E4EC6', '#12A594'];
// castle / village footprints from the game's table at $87:F455: (dx1, dy1, dx2, dy2)
export const FOOT = { castle: [-1, -1, 1, 2], village: [-1, -1, 1, 0], site1: [0, 0, 1, 0] };

const st = {
  ch: null, tool: 'select', zoom: 2, stamp: { w: 1, h: 1, tiles: [0] }, palZoom: 1,
  layers: { grid: true, terrain: false, areas: false, sites: true, units: true, events: true },
  hidden: new Set(), terrainFilter: '', sel: null, multi: new Set(),
};

export function setMapChapter(ch, list, cell) {
  st.ch = ch;
  if (list !== undefined && list !== null) st.focusList = list;
  if (cell) st.focusCell = cell;           // {x, y, row?}: scroll there and select it once the map is drawn
}

registerOpener('maps', t => { if (t.ch !== undefined && t.ch !== null) setMapChapter(t.ch, t.list, t.cell); });

export async function mapsPage(root) {
  const { maps } = await api('maps');
  if (!maps.length) {
    root.append(h('div', { class: 'empty' }, 'This project has no maps folder. Make a new project from your ROM to get the chapter maps.'));
    return {};
  }
  if (st.ch === null || !maps.some(m => m.ch === st.ch)) st.ch = maps[0].ch;
  let focus = st.focusList; st.focusList = undefined;

  let M = null;                 // map data from the editor
  let atlas = null;             // the chapter's 1024 tiles as an image
  let hover = null;             // {x, y}
  let drag = null;              // what the pointer is doing
  const acts = mapActions({
    M: () => M, ch: () => st.ch, reload: () => reloadData(), redraw: () => drawOverlay(),
    select: rows => {
      st.multi = new Set(rows.length > 1 ? rows : []);
      st.sel = rows.length === 1 ? { type: 'unit', row: rows[0] } : null;
      drawObjects(); drawInspector(); drawOverlay();
    },
  });
  const selectedUnits = () => {
    const rows = st.multi.size ? [...st.multi] : st.sel?.type === 'unit' ? [st.sel.row] : [];
    return rows.map(r => acts.unitAt(r)).filter(Boolean);
  };

  // ------------------------------------------------------------ layout
  const chapterSel = h('select', { class: 'in', 'aria-label': 'Chapter' },
    maps.map(m => h('option', { value: m.ch, selected: m.ch === st.ch }, m.title)));
  const toolBtns = {};
  const toolbar = h('div', { class: 'mtools' }, chapterSel,
    h('div', { class: 'mseg', role: 'group', 'aria-label': 'Tools' }, TOOLS.map(([id, label, key, tip, d]) => {
      const b = h('button', { class: 'mtool', title: `${tip} (${key})`, 'aria-pressed': String(st.tool === id), onclick: () => setTool(id) },
        svg(d), h('span', {}, label));
      toolBtns[id] = b;
      return b;
    })),
    h('div', { class: 'mseg' },
      h('button', { class: 'mtool', title: 'Zoom out (-)', 'aria-label': 'Zoom out', onclick: () => zoomBy(-1) }, '−'),
      h('span', { class: 'mzoom', id: 'mzoom' }),
      h('button', { class: 'mtool', title: 'Zoom in (+)', 'aria-label': 'Zoom in', onclick: () => zoomBy(1) }, '+')),
    h('div', { class: 'mlayers', role: 'group', 'aria-label': 'Show' },
      [['grid', 'Grid'], ['terrain', 'Terrain'], ['areas', 'Area flags'], ['sites', 'Castles & villages'], ['units', 'Units'], ['events', 'Event areas']].map(([k, label]) =>
        h('button', { class: 'chip', 'aria-pressed': String(st.layers[k]), onclick: e => { st.layers[k] = !st.layers[k]; e.currentTarget.setAttribute('aria-pressed', String(st.layers[k])); drawOverlay(); drawObjects(); } }, label))),
    h('button', { class: 'btn btn-line mtileset', title: 'How much of the 64 × 64 layout the chapter uses', onclick: () => sizeDialog() }, 'Map size…'),
    h('button', { class: 'btn btn-line mtileset2', title: 'Draw the whole map as one picture, or give the chapter a whole new set of tiles', onclick: () => tilesetDialog() }, 'Map picture & tile set…'),
    h('button', { class: 'btn btn-line', title: 'How this chapter is won', onclick: () => acts.winCard() }, '★ Win condition…'),
    h('button', { class: 'btn btn-line', title: 'How this chapter is lost', onclick: () => acts.loseCard() }, 'Lose conditions…'),
    h('button', { class: 'btn btn-line', title: 'The chapter\'s story in order, on the Events page', onclick: () => { openTimeline(st.ch); go('events'); } }, 'Timeline'),
    h('button', { class: 'btn btn-line mtitlebtn', title: 'The title shown when the chapter starts', onclick: () => acts.titleCard() }, 'Chapter title…'),
    h('button', { class: 'btn btn-line', title: 'The chapters in the order they are played, and new chapters', onclick: () => openChapters(ch => { if (ch !== undefined) { if (ch !== null) st.ch = ch; rerender(); } }) }, 'Chapters…'),
    h('button', { class: 'btn btn-line', title: 'What plays when the chapter starts', onclick: () => acts.openingCard() }, 'Opening scene…'),
    h('button', { class: 'btn btn-gilt mtest', title: 'Build the game and open the PC port with New Game going straight to this chapter', onclick: () => testChapter() }, '▶ Test this chapter'));

  const base = h('canvas', { class: 'mbase' });
  const over = h('canvas', { class: 'mover' });
  const objs = h('div', { class: 'mobjs' });
  const stage = h('div', { class: 'mstage' }, base, over, objs);
  const view = h('div', { class: 'mview', tabindex: '0', 'aria-label': 'Map' }, stage);
  const inspector = h('section', { class: 'mpanel minspect' });
  const palCanvas = h('canvas', { class: 'mpal' });
  const palOver = h('canvas', { class: 'mpal-over' });
  const terrainSel = h('select', { class: 'in', 'aria-label': 'Show tiles of terrain' });
  const stampInfo = h('span', { class: 'note' });
  const palette = h('section', { class: 'mpanel' },
    h('div', { class: 'mpanel-head' }, h('h3', {}, 'Tiles'), stampInfo,
      h('button', { class: 'btn btn-line mtile-edit', title: 'Redraw the selected tile or change its terrain', onclick: () => tileDialog(st.stamp.tiles[0]) }, 'Edit tile…')),
    h('div', { class: 'mpal-tools' }, terrainSel,
      h('button', { class: 'btn btn-line', title: 'Palette size', onclick: () => { st.palZoom = st.palZoom === 1 ? 2 : 1; drawPalette(); } }, '1× / 2×')),
    h('div', { class: 'mpal-wrap' }, h('div', { class: 'mpal-stage' }, palCanvas, palOver)),
    h('p', { class: 'hint' }, 'Click a tile, or drag across several to paint them as a block. Terrain comes with the tile: painting water makes the cell water to the game too.'));
  const listsBox = h('div', { class: 'mlists' });
  const unitsPanel = h('section', { class: 'mpanel' }, h('div', { class: 'mpanel-head' }, h('h3', {}, 'Units')), listsBox);
  const side = h('div', { class: 'mside' }, inspector, palette, unitsPanel);
  const status = h('div', { class: 'mstatus', 'aria-live': 'off' });
  const newNote = h('p', { class: 'note mnewch', hidden: true });
  root.append(newNote, h('div', { class: 'mapedit' }, toolbar, view, side, status));

  chapterSel.onchange = () => { st.ch = Number(chapterSel.value); st.sel = null; load(); };
  terrainSel.onchange = () => { st.terrainFilter = terrainSel.value; drawPalette(); };

  // a new chapter's own map tiles, or its template's again
  async function ownTiles(own) {
    const nc = M.newChapter;
    if (!own && !confirm(`Show ${nc.likeTitle}'s tiles in ${nc.name} again? Its own terrain, redrawn tiles and tile set picture go (Undo brings them back).`)) return;
    try { await api('owntiles', { ch: M.ch, own }); toast(own ? `${nc.name} has tiles of its own now.` : `${nc.name} shows ${nc.likeTitle}'s tiles again.`); await load(); }
    catch (e) { toast(e.message, true); }
  }

  // ------------------------------------------------------------ loading
  async function load() {
    view.classList.add('loading');
    M = await api('map?ch=' + st.ch);
    here(maps.find(m => m.ch === st.ch)?.title || '', { page: 'maps', ch: st.ch });
    // a chapter the project added: its tiles, castles and title are those of the chapter it copies
    const nc = M.newChapter;
    const shared = !!nc && !nc.ownTiles;          // it shows its template's tiles: their tools are the template's
    for (const sel of ['.mtileset2']) { const b = toolbar.querySelector(sel); if (b) b.hidden = shared; }
    const te = palette.querySelector('.mtile-edit'); if (te) te.hidden = shared;
    newNote.hidden = !nc;
    newNote.replaceChildren();
    if (nc) {
      newNote.append(`${nc.name} is a chapter you added (chapter ${M.ch}): a copy of ${nc.likeTitle}, played after ${nc.afterTitle}. `
        + 'Paint its map, move or add its castles and villages, place its units, change its events and give it a title card (Chapter title…). '
        + (shared ? `Its map tiles are ${nc.likeTitle}'s, as you change them there. `
          : `It has map tiles of its own (they started as ${nc.likeTitle}'s): redraw them with Edit tile or Map picture & tile set. `),
      h('button', { class: 'btn btn-small btn-line', onclick: () => ownTiles(shared) },
        shared ? 'Give it tiles of its own' : `Show ${nc.likeTitle}'s tiles again`));
    }
    atlas = await loadImage(`/gfx/tiles/${st.ch}.png${M.tilesVer && M.tilesVer !== 'rom' ? '?c=' + M.tilesVer : ''}`);
    view.classList.remove('loading');
    const used = [...new Set(M.terrain)].sort((a, b) => a - b);
    terrainSel.replaceChildren(h('option', { value: '' }, 'All terrain'),
      ...used.map(t => h('option', { value: t, selected: String(t) === st.terrainFilter }, terrainName(t))));
    if (!used.map(String).includes(st.terrainFilter)) st.terrainFilter = '';
    if (focus !== undefined && M.deploy.some(l => l.list === focus)) {
      M.deploy.forEach(l => (l.list === focus ? st.hidden.delete(`${M.ch}:${l.list}`) : st.hidden.add(`${M.ch}:${l.list}`)));
      st.layers.units = true; focus = undefined;
    }
    const fc = st.focusCell; st.focusCell = undefined;
    if (fc) st.sel = fc.row !== undefined && fc.row !== null ? { type: 'unit', row: fc.row } : { type: 'cell', x: fc.x, y: fc.y };
    layout(); drawBase(); drawOverlay(); drawObjects(); drawPalette(); drawLists(); drawInspector();
    if (fc) {
      const s = st.zoom * 16;
      view.scrollLeft = (fc.x + 0.5) * s - view.clientWidth / 2;
      view.scrollTop = (fc.y + 0.5) * s - view.clientHeight / 2;
    }
  }

  function loadImage(src) {
    return new Promise((ok, bad) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => bad(new Error('Couldn\'t draw the map: choose your FE4 ROM on the Project page.')); i.src = src; });
  }

  const terrainName = t => M.terrainNames[t] || `Terrain ${t}`;
  const tileAt = (x, y) => M.words[y * M.width + x];
  const inMap = (x, y) => x >= 0 && y >= 0 && x < M.width && y < M.height && y * M.width + x < M.words.length;

  // ------------------------------------------------------------ drawing
  function layout() {
    const W = M.width * 16, H = M.height * 16, z = st.zoom;
    base.width = W; base.height = H;
    for (const c of [base, over]) { c.style.width = W * z + 'px'; c.style.height = H * z + 'px'; }
    over.width = Math.round(W * z); over.height = Math.round(H * z);
    stage.style.width = W * z + 'px'; stage.style.height = H * z + 'px';
    document.getElementById('mzoom').textContent = Math.round(z * 100) + '%';
  }

  function drawCell(ctx, i) {
    const k = M.words[i] & 0x3FF, x = i % M.width, y = Math.floor(i / M.width);
    ctx.drawImage(atlas, (k % 32) * 16, (k >> 5) * 16, 16, 16, x * 16, y * 16, 16, 16);
  }

  function drawBase() {
    const ctx = base.getContext('2d');
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, base.width, base.height);
    for (let i = 0; i < M.words.length; i++) drawCell(ctx, i);
  }

  function drawOverlay() {
    if (!M) return;
    const ctx = over.getContext('2d'), s = 16 * st.zoom;
    ctx.clearRect(0, 0, over.width, over.height);
    if (st.layers.terrain || st.layers.areas) {
      ctx.globalAlpha = .42;
      for (let i = 0; i < M.words.length; i++) {
        const x = i % M.width, y = Math.floor(i / M.width);
        if (st.layers.terrain) {
          const c = TERRAIN_TINT[M.terrain[M.words[i] & 0x3FF]];
          if (c) { ctx.fillStyle = c; ctx.fillRect(x * s, y * s, s, s); }
        }
        if (st.layers.areas) {
          const a = M.words[i] >> 10;
          for (let b = 0; b < 6; b++) if (a & (1 << b)) { ctx.fillStyle = AREA_COLORS[b]; ctx.fillRect(x * s, y * s + b * s / 6, s, s / 6); }
        }
      }
      ctx.globalAlpha = 1;
    }
    acts.drawDanger(ctx, s);
    // outside the chapter's map area (kit v57): the game never shows it and nothing can enter it
    if (M.area && (M.area[2] < M.width || M.area[3] < M.height)) {
      const [ax, ay, aw, ah] = M.area;
      ctx.fillStyle = 'rgba(14,16,28,.72)';
      ctx.fillRect(0, 0, over.width, ay * s);
      ctx.fillRect(0, (ay + ah) * s, over.width, over.height - (ay + ah) * s);
      ctx.fillRect(0, ay * s, ax * s, ah * s);
      ctx.fillRect((ax + aw) * s, ay * s, over.width - (ax + aw) * s, ah * s);
      ctx.strokeStyle = '#e0b04a'; ctx.lineWidth = 2;
      ctx.strokeRect(ax * s + 1, ay * s + 1, aw * s - 2, ah * s - 2);
    }
    if (st.layers.grid && st.zoom >= 1.5) {
      ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = 1; x < M.width; x++) { ctx.moveTo(Math.round(x * s) + .5, 0); ctx.lineTo(Math.round(x * s) + .5, over.height); }
      for (let y = 1; y < M.height; y++) { ctx.moveTo(0, Math.round(y * s) + .5); ctx.lineTo(over.width, Math.round(y * s) + .5); }
      ctx.stroke();
    }
    // what the pointer would do
    let r = null;
    if (drag?.kind === 'pick' || drag?.kind === 'box') r = rectOf(drag.x0, drag.y0, drag.x, drag.y);
    else if (hover && (st.tool === 'brush')) r = { x: anchorX(hover.x), y: anchorY(hover.y), w: st.stamp.w, h: st.stamp.h };
    else if (hover && st.tool !== 'select') r = { x: hover.x, y: hover.y, w: 1, h: 1 };
    else if (hover) r = { x: hover.x, y: hover.y, w: 1, h: 1, faint: true };
    if (r && st.tool === 'brush' && !drag) {
      ctx.globalAlpha = .7;
      for (let dy = 0; dy < r.h; dy++) for (let dx = 0; dx < r.w; dx++) {
        if (!inMap(r.x + dx, r.y + dy)) continue;
        const k = st.stamp.tiles[dy * r.w + dx];
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(atlas, (k % 32) * 16, (k >> 5) * 16, 16, 16, (r.x + dx) * s, (r.y + dy) * s, s, s);
      }
      ctx.globalAlpha = 1;
    }
    if (r) {
      ctx.lineWidth = 2;
      ctx.strokeStyle = r.faint ? 'rgba(255,255,255,.55)' : '#F3E3B8';
      ctx.strokeRect(r.x * s + 1, r.y * s + 1, r.w * s - 2, r.h * s - 2);
      if (!r.faint) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 1; ctx.strokeRect(r.x * s - .5, r.y * s - .5, r.w * s + 1, r.h * s + 1); }
    }
    if (st.sel?.type === 'cell') {
      ctx.strokeStyle = '#B98B2F'; ctx.lineWidth = 3; ctx.setLineDash([5, 3]);
      ctx.strokeRect(st.sel.x * s + 1.5, st.sel.y * s + 1.5, s - 3, s - 3); ctx.setLineDash([]);
    }
  }

  function visibleUnits() {
    return st.layers.units ? M.deploy.filter(l => !st.hidden.has(`${M.ch}:${l.list}`)).flatMap(l => l.units.map(u => ({ ...u, list: l.list }))) : [];
  }

  function drawObjects() {
    if (!M) return;
    const s = 16 * st.zoom;
    objs.replaceChildren();
    objs.classList.toggle('live', st.tool === 'select');
    if (st.layers.events) for (const a of M.areas || []) {
      const e = h('div', { class: 'mevarea', title: `${a.who} reaches (${a.x1}, ${a.y1})–(${a.x2}, ${a.y2}): open the event`,
        style: `left:${a.x1 * s}px;top:${a.y1 * s}px;width:${(a.x2 - a.x1 + 1) * s}px;height:${(a.y2 - a.y1 + 1) * s}px` },
      h('button', { type: 'button', onpointerdown: e => e.stopPropagation(), onclick: () => { openEventAt(M.ch, a.line); go('events'); } }, `⌖ ${a.who}`));
      objs.append(e);
    }
    if (st.layers.sites) for (const L of M.locations) {
      const f = FOOT[L.kind] || [0, 0, 0, 0];
      const x = Number(L.x) + f[0], y = Number(L.y) + f[1], w = f[2] - f[0] + 1, hh = f[3] - f[1] + 1;
      const ends = L.kind === 'castle' && (M.endings || []).some(x => x.kind === 'seize' && x.loc === Number(L.index));
      const label = (L.kind === 'castle' ? (L.name || 'Castle') : L.kind === 'village' ? 'Village' : L.kind) + (ends ? ' ★' : '');
      const e = h('div', { class: `msite ${L.kind}${ends ? ' ends' : ''}`, title: `${label} (${L.kind} ${L.index}) at ${L.x}, ${L.y}${ends ? ': taking it wins the chapter' : ''}`,
        style: `left:${x * s}px;top:${y * s}px;width:${w * s}px;height:${hh * s}px`, 'data-row': L._row,
        'aria-selected': String(st.sel?.type === 'site' && st.sel.row === L._row) },
      h('span', {}, label));
      e.onpointerdown = ev => startMove(ev, { type: 'site', row: L._row }, Number(L.x), Number(L.y));
      objs.append(e);
    }
    for (const u of visibleUnits()) {
      const slot = Number(u.army_slot) || 0;
      const e = h('div', { class: 'munit' + (u.leader ? ' leader' : ''), title: `${u.name}${u.class ? ', ' + u.class : ''}${u.level ? ' Lv ' + u.level : ''} (list ${u.list})`,
        style: `left:${Number(u.x) * s}px;top:${Number(u.y) * s}px;width:${s}px;height:${s}px;--c:${ARMY_COLORS[slot % ARMY_COLORS.length]}`, 'data-row': u._row,
        'aria-selected': String((st.sel?.type === 'unit' && st.sel.row === u._row) || st.multi.has(u._row)) },
      u.portrait != null ? h('img', { src: `/gfx/portrait/${u.portrait}.png?s=1`, alt: '', draggable: 'false' })
        : h('b', {}, (u.class || u.name || '?').slice(0, 2)));
      e.onpointerdown = ev => startMove(ev, { type: 'unit', row: u._row }, Number(u.x), Number(u.y));
      objs.append(e);
    }
    markFindings(objs);
  }

  function markSelected() {
    for (const e of objs.querySelectorAll('.munit, .msite')) {
      const row = Number(e.dataset.row), unit = e.classList.contains('munit');
      e.setAttribute('aria-selected', String(unit ? (st.sel?.type === 'unit' && st.sel.row === row) || st.multi.has(row) : st.sel?.type === 'site' && st.sel.row === row));
    }
  }

  function drawPalette() {
    if (!atlas) return;
    const z = st.palZoom, S = 16 * z;
    palCanvas.width = 512; palCanvas.height = 512;
    palCanvas.style.width = palOver.style.width = 512 * z + 'px';
    palCanvas.style.height = palOver.style.height = 512 * z + 'px';
    const ctx = palCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 512);
    ctx.drawImage(atlas, 0, 0);
    palOver.width = 512 * z; palOver.height = 512 * z;
    const o = palOver.getContext('2d');
    o.clearRect(0, 0, palOver.width, palOver.height);
    if (st.terrainFilter !== '') {
      o.fillStyle = 'rgba(20,22,40,.72)';
      for (let k = 0; k < 1024; k++) if (String(M.terrain[k]) !== st.terrainFilter) o.fillRect((k % 32) * S, (k >> 5) * S, S, S);
    }
    if (st.stamp.src) {
      const { x, y } = st.stamp.src;
      o.lineWidth = 2; o.strokeStyle = '#F3E3B8';
      o.strokeRect(x * S + 1, y * S + 1, st.stamp.w * S - 2, st.stamp.h * S - 2);
      o.strokeStyle = 'rgba(0,0,0,.7)'; o.lineWidth = 1;
      o.strokeRect(x * S - .5, y * S - .5, st.stamp.w * S + 1, st.stamp.h * S + 1);
    }
    const k0 = st.stamp.tiles[0];
    stampInfo.textContent = st.stamp.w * st.stamp.h > 1 ? `${st.stamp.w}×${st.stamp.h} block` : `Tile ${k0} · ${terrainName(M.terrain[k0])}`;
  }

  function drawLists() {
    listsBox.replaceChildren(h('div', { class: 'mlist-tools' },
      h('button', { class: 'btn btn-gilt', title: 'Place an enemy in the middle of the view (or right-click any spot)', onclick: () => { const c = viewCenter(); acts.unitCard({ x: c.x, y: c.y }); } }, '+ Place an enemy'),
      h('button', { class: 'chip', 'aria-pressed': String(acts.danger.all), title: 'Where every enemy can move (red) and attack (orange)', onclick: () => { acts.toggleDanger('all'); drawLists(); } }, 'Danger zones')));
    if (!M.deploy.length) { listsBox.append(h('p', { class: 'hint' }, 'No enemy or allied units are placed on this map by its deploy lists.')); return; }
    listsBox.append(h('p', { class: 'hint' }, 'Units come onto the map in groups (deploy lists) as the chapter goes on. Show the ones you\'re working on.'));
    for (const l of M.deploy) {
      const key = `${M.ch}:${l.list}`;
      const armies = [...new Set(l.units.map(u => u.army).filter(Boolean))];
      const cb = h('input', { type: 'checkbox', checked: !st.hidden.has(key) });
      cb.onchange = () => { cb.checked ? st.hidden.delete(key) : st.hidden.add(key); drawObjects(); };
      const slots = [...new Set(l.units.map(u => Number(u.army_slot) || 0))];
      listsBox.append(h('label', { class: 'mlist' }, cb,
        h('span', { class: 'mlist-dots' }, slots.map(sl => h('i', { style: `background:${ARMY_COLORS[sl % ARMY_COLORS.length]}` }))),
        h('span', {}, h('b', {}, l.when || `List ${l.list}`), ` · ${l.units.length} unit${l.units.length === 1 ? '' : 's'}`,
          h('span', { class: 'sub' }, ` · list ${l.list}`), armies.length ? h('span', { class: 'sub' }, ' · ' + armies.slice(0, 3).join(', ')) : null,
          l.sure ? null : h('span', { class: 'sub', title: 'No chapter script names this list; it is shown with the chapter whose lists come just before it.' }, ' (probably)'))));
    }
    listsBox.append(h('div', { class: 'row', style: 'display:flex;gap:8px;margin-top:8px' },
      h('button', { class: 'btn btn-line', onclick: () => { M.deploy.forEach(l => st.hidden.delete(`${M.ch}:${l.list}`)); drawLists(); drawObjects(); } }, 'Show all'),
      h('button', { class: 'btn btn-line', onclick: () => { M.deploy.forEach(l => st.hidden.add(`${M.ch}:${l.list}`)); drawLists(); drawObjects(); } }, 'Hide all')));
  }

  // ------------------------------------------------------------ inspector
  function numIn(label, value, onset, opts = {}) {
    const e = h('input', { class: 'in num', value, 'aria-label': label, inputmode: 'numeric' });
    e.onchange = async () => { try { await onset(e.value); e.classList.remove('bad'); } catch (err) { e.classList.add('bad'); toast(err.message, true); } };
    return h('label', { class: 'lbl' }, h('span', {}, label), e);
  }

  function drawInspector() {
    inspector.replaceChildren();
    const sel = st.sel;
    if (sel?.type === 'unit') {
      const u = M.deploy.flatMap(l => l.units.map(x => ({ ...x, list: l.list }))).find(x => x._row === sel.row);
      if (!u) { st.sel = null; return drawInspector(); }
      inspector.append(h('div', { class: 'mins-head' },
        h('div', { class: 'mins-face' }, u.portrait != null ? h('img', { src: `/gfx/portrait/${u.portrait}.png?s=2`, alt: '' }) : h('span', { class: 'noface' }, (u.class || '?').slice(0, 1))),
        h('div', {}, h('h3', {}, u.name), h('p', { class: 'note', style: 'margin:0' },
          [u.class, u.level ? 'Lv ' + u.level : '', u.army ? u.army + ' army' : `Army slot ${u.army_slot}`].filter(Boolean).join(' · ')),
        h('p', { class: 'note', style: 'margin:0' }, `Deploy list ${u.list}, entry ${u.entry}${u.leader ? ' · leader' : ''}`))),
      h('div', { class: 'mins-grid' },
        numIn('X', u.x, v => moveTo(sel, Number(v), Number(u.y))),
        numIn('Y', u.y, v => moveTo(sel, Number(u.x), Number(v))),
        numIn('AI orders', u.orders, v => setMany([['deploy', u._row, 'orders', v]]))),
      h('div', { class: 'mins-actions' },
        h('button', { class: 'btn btn-gilt', onclick: () => acts.unitCard({ edit: u }) }, 'Edit unit…'),
        h('button', { class: 'chip', 'aria-pressed': String(acts.danger.rows.has(u._row)), onclick: e => { acts.toggleDanger([u._row]); e.currentTarget.setAttribute('aria-pressed', String(acts.danger.rows.has(u._row))); } }, 'Danger zone'),
        h('button', { class: 'btn btn-line danger', onclick: () => acts.remove([u]) }, 'Remove')),
      u.table === 'units_generic' ? genericLine(u) : h('p', { class: 'hint' }, 'Stats, items and skills are on the Characters page.'));
      return;
    }
    if (st.multi.size > 1) {
      const us = selectedUnits();
      inspector.append(h('h3', {}, `${us.length} units selected`),
        h('p', { class: 'note', style: 'margin:0 0 8px' }, us.slice(0, 8).map(x => x.name).join(', ') + (us.length > 8 ? '…' : '')),
        h('div', { class: 'mins-actions' },
          h('button', { class: 'btn btn-line', onclick: () => acts.copy(us) }, 'Copy'),
          h('button', { class: 'btn btn-line', onclick: () => acts.duplicate(us) }, 'Duplicate'),
          h('button', { class: 'chip', onclick: () => acts.toggleDanger(us.map(x => x._row)) }, 'Danger zones'),
          h('button', { class: 'btn btn-line danger', onclick: () => acts.remove(us) }, 'Remove')),
        h('p', { class: 'hint' }, 'Drag one of them to move them all. Right-click for more; Ctrl+C copies, Delete removes.'));
      return;
    }
    if (sel?.type === 'site') {
      const L = M.locations.find(x => x._row === sel.row);
      if (!L) { st.sel = null; return drawInspector(); }
      inspector.append(h('h3', {}, L.kind === 'castle' ? (L.name || 'Castle') : 'Village'),
        h('p', { class: 'note', style: 'margin:0 0 8px' }, `${L.kind === 'castle' ? 'Castle' : L.kind === 'village' ? 'Village' : L.kind} ${L.index} of this chapter${L.facilities && L.facilities !== '-' ? ' · ' + L.facilities.split(';').join(', ') : ''}`),
        h('div', { class: 'mins-grid' },
          numIn('X', L.x, v => moveTo(sel, Number(v), Number(L.y))),
          numIn('Y', L.y, v => moveTo(sel, Number(L.x), Number(v))),
          L.kind === 'village' ? numIn('Gold', L.gold || '', v => setMany([['locations', L._row, 'gold', v]])) : null),
        L.kind === 'castle' ? h('div', { class: 'mins-actions' }, (M.endings || []).some(x => x.kind === 'seize' && x.loc === Number(L.index))
          ? h('p', { class: 'note', style: 'margin:0' }, '★ Taking this castle wins the chapter.')
          : h('button', { class: 'btn btn-line', onclick: () => acts.setWin({ kind: 'seize', loc: Number(L.index) }) }, '★ Taking this castle wins the chapter')) : null,
        h('div', { class: 'mins-actions' }, h('button', { class: 'btn btn-line danger', onclick: () => acts.removeSite(L) }, `Remove this ${L.kind === 'castle' ? 'castle' : 'village'}…`)),
        h('p', { class: 'hint' }, 'Moving the marker moves where the game counts the castle or village as being (seizing, visiting). The picture is the map tiles: paint those to match. Right-click an empty cell to add a castle or village.'));
      return;
    }
    if (sel?.type === 'cell' && inMap(sel.x, sel.y)) {
      const w = tileAt(sel.x, sel.y), k = w & 0x3FF, t = M.terrain[k];
      const c = h('canvas', { width: 16, height: 16, class: 'mins-tile' });
      c.getContext('2d').drawImage(atlas, (k % 32) * 16, (k >> 5) * 16, 16, 16, 0, 0, 16, 16);
      inspector.append(h('div', { class: 'mins-head' }, c,
        h('div', {}, h('h3', {}, terrainName(t)), h('p', { class: 'note', style: 'margin:0' }, `Cell ${sel.x}, ${sel.y} · tile ${k}${w >> 10 ? ` · area flags ${w >> 10}` : ''}`),
          M.impassable.includes(t) ? h('p', { class: 'note', style: 'margin:0' }, 'Most units can\'t enter this terrain.') : null)),
      h('div', { style: 'display:flex;gap:8px;flex-wrap:wrap' },
        h('button', { class: 'btn btn-line', onclick: () => { setStamp({ w: 1, h: 1, tiles: [k] }); setTool('brush'); } }, 'Paint with this tile'),
        h('button', { class: 'btn btn-line', onclick: () => tileDialog(k) }, 'Edit this tile…')));
      return;
    }
    inspector.append(h('h3', {}, M.title),
      h('p', { class: 'hint', style: 'margin:0' }, `${M.area ? `${M.area[2]} × ${M.area[3]}` : `${M.width} × ${M.height}`} cells${M.area && (M.area[0] || M.area[1]) ? ` from (${M.area[0]}, ${M.area[1]})` : ''} · ${M.locations.length} castles and villages · ${M.deploy.reduce((n, l) => n + l.units.length, 0)} deployed units`),
      h('p', { class: 'hint', style: 'margin:6px 0 0' }, 'Right-click anything on the map for what you can do there: place enemies, reinforcements, talks, quotes, village and area events. Double-click an empty spot to place an enemy; drag across units to select several. Paint (B) changes the ground.'));
  }

  // ------------------------------------------------------------ one tile: terrain and drawing
  async function tileDialog(k) {
    let T;
    try { T = await api(`tileinfo?ch=${st.ch}&k=${k}`); } catch (e) { toast(e.message, true); return; }
    document.querySelector('.modal.mtile')?.remove();
    const img = h('img', { class: 'mtile-big', src: `/gfx/tile/${st.ch}/${k}.png?s=8&c=${T.ver}`, alt: `Tile ${k}`, width: 128, height: 128 });
    const names = Object.entries(M.terrainNames).map(([t, n]) => [Number(t), n]);
    if (!names.some(([t]) => t === T.terrain)) names.push([T.terrain, `Terrain ${T.terrain}`]);
    names.sort((a, b) => a[0] - b[0]);
    const terr = h('select', { class: 'in', 'aria-label': 'Terrain' }, names.map(([t, n]) => h('option', { value: t, selected: t === T.terrain }, `${n} (${t})`)));
    terr.onchange = async () => {
      try { await setField('map_terrain', T.row, 'terrain', terr.value); await refreshSession(); await reloadData(); toast(`Tile ${k} is now ${terrainName(Number(terr.value))}`); }
      catch (e) { toast(e.message, true); }
    };
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true });
    const send = async (body, msg) => {
      try { await api('tiledraw', { ch: st.ch, k, ...body }); await refreshSession(); modal.remove(); await load(); toast(msg); }
      catch (e) { toast(e.message, true); }
    };
    file.onchange = () => {
      const f = file.files[0]; file.value = '';
      if (!f) return;
      const u = URL.createObjectURL(f), im = new Image();
      im.onerror = () => { URL.revokeObjectURL(u); toast('That file isn\'t a picture the browser can open.', true); };
      im.onload = () => {
        URL.revokeObjectURL(u);
        const c = document.createElement('canvas'); c.width = 16; c.height = 16;
        const ctx = c.getContext('2d');
        const pixel = im.width % 16 === 0 && im.width === im.height;   // pixel art at 1x-8x: keep it sharp
        ctx.imageSmoothingEnabled = !pixel;
        const sz = Math.min(im.width, im.height);
        ctx.drawImage(im, (im.width - sz) / 2, (im.height - sz) / 2, sz, sz, 0, 0, 16, 16);
        send({ png: c.toDataURL('image/png').split(',')[1] }, `Tile ${k} redrawn (Ctrl+Z undoes it)`);
      };
      im.src = u;
    };
    const modal = h('div', { class: 'modal mtile', role: 'dialog', 'aria-modal': 'true', 'aria-label': `Tile ${k}` },
      h('div', { class: 'modal-box' }, h('h2', {}, `Tile ${k}`),
        h('div', { class: 'mtile-row' }, img, h('div', { class: 'mtile-info' },
          h('p', { class: 'sub' }, T.onMap ? `On ${T.onMap} cell${T.onMap === 1 ? '' : 's'} of this map.` : 'Not on this map (the chapter may still use it later, e.g. for a destroyed village).'),
          h('label', { class: 'lbl' }, h('span', {}, 'Terrain in this chapter'), terr),
          T.terrain !== T.origTerrain ? h('p', { class: 'hint' }, `Originally ${terrainName(T.origTerrain)}.`) : null,
          T.custom ? h('span', { class: 'chip' }, 'Redrawn in this project') : null)),
        T.own
          ? h('div', {},
            h('div', { class: 'ptactions' },
              h('button', { class: 'btn btn-gilt', onclick: () => file.click() }, 'Replace drawing…'),
              h('a', { class: 'btn btn-line', href: `/gfx/tile/${st.ch}/${k}.png?s=1&c=${T.ver}`, download: `${M.title.split(':')[0].replace(/\W+/g, '_')}_tile_${k}.png` }, 'Download PNG'),
              T.custom || T.tileset ? h('button', { class: 'btn btn-line danger', onclick: () => send({ reset: true }, `Tile ${k} is the game's drawing again`) }, T.tileset ? 'Use the game\'s drawing' : 'Use the original') : null, file),
            T.tileset ? h('p', { class: 'hint' }, `A tile is 16 × 16 pixels (2× to 8× pixel art works too); it is drawn into this chapter's own tile set. `,
              T.reserved ? 'The game puts this tile on the map during play. ' : '',
              `${T.free} of the set's 8 × 8 pieces are free${T.merged ? ` (${T.merged} are merged with similar ones now)` : ''}.`) :
            h('p', { class: 'hint' }, `A tile is 16 × 16 pixels (2× to 8× pixel art works too). Colours become the nearest of the chapter's map palettes. `,
              `Each 8 × 8 quarter that doesn't match one already in the chapter takes a free 8 × 8 tile: ${T.free} left${T.freeShared ? ` (${T.freeShared} of them from a pool shared by all chapters, handed out from the Prologue on)` : ''}. Redrawing a tile that isn't on the map frees its quarters.`))
          : h('p', { class: 'hint' }, 'This tile is shared by every chapter, so its drawing can\'t be changed here; its terrain above is this chapter\'s own. To draw a new tile, redraw one of tiles 0–255 that this map doesn\'t use.'),
        h('div', { class: 'modal-actions' }, h('button', { class: 'btn btn-line', onclick: () => modal.remove() }, 'Close'))));
    modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
    document.body.append(modal);
    modal.querySelector('.modal-actions .btn:last-child').focus();
  }

  // ------------------------------------------------------------ map size (kit v57)
  function sizeDialog() {
    document.querySelector('.modal.msize-dlg')?.remove();
    const [ax, ay, aw, ah] = M.area || [0, 0, M.width, M.height];
    const num = (v, label, lo, hi) => h('input', { class: 'in num', type: 'number', value: v, min: lo, max: hi, 'aria-label': label });
    const fx = num(ax, 'Left column', 0, 48), fy = num(ay, 'Top row', 0, 50), fw = num(aw, 'Width', 16, 64), fh = num(ah, 'Height', 14, 64);
    const warn = h('div', { class: 'msize-warn', 'aria-live': 'polite' });
    const out = (x, y, b) => x < b[0] || y < b[1] || x >= b[0] + b[2] || y >= b[1] + b[3];
    const box = () => [fx, fy, fw, fh].map(e => Number(e.value));
    const check = () => {
      const b = box();
      const bad = !b.every(Number.isInteger) || b[2] < 16 || b[3] < 14 || b[0] < 0 || b[1] < 0 || b[0] + b[2] > 64 || b[1] + b[3] > 64;
      const lost = [];
      if (!bad) {
        for (const l of M.locations) if (out(Number(l.x), Number(l.y), b)) lost.push(`${l.kind === 'castle' ? (l.name || 'castle') : l.kind} at (${l.x}, ${l.y})`);
        for (const L of M.deploy) for (const u of L.units) if (u.x !== '' && out(Number(u.x), Number(u.y), b)) lost.push(`${u.name} (list ${L.list}) at (${u.x}, ${u.y})`);
      }
      warn.replaceChildren(
        bad ? h('p', { class: 'tinote bad' }, 'A map is at least 16 × 14 cells (one screen) and has to fit in the 64 × 64 layout.')
          : h('p', { class: 'hint' }, `${b[2]} × ${b[3]} cells: columns ${b[0]}–${b[0] + b[2] - 1}, rows ${b[1]}–${b[1] + b[3] - 1}.`),
        lost.length ? h('div', { class: 'tinote bad' }, h('p', {}, `Outside the map (${lost.length}): move them in, or the game may stop when an army can't find its way there.`),
          h('ul', {}, lost.slice(0, 12).map(t => h('li', {}, t)), lost.length > 12 ? h('li', {}, `and ${lost.length - 12} more`) : null)) : null);
      ok.disabled = bad;
    };
    const ok = h('button', { class: 'btn btn-gilt' }, 'Use this size');
    const full = h('button', { class: 'btn btn-line', onclick: () => { fx.value = 0; fy.value = 0; fw.value = 64; fh.value = 64; check(); } }, 'All 64 × 64');
    const cancel = h('button', { class: 'btn btn-line', onclick: () => modal.remove() }, 'Cancel');
    for (const e of [fx, fy, fw, fh]) e.oninput = check;
    ok.onclick = async () => {
      const [x, y, w, hh] = box();
      try { await api('mapsize', { ch: st.ch, x, y, w, h: hh }); await refreshSession(); modal.remove(); await load(); toast(`Map size ${w} × ${hh}. Ctrl+Z undoes it.`); }
      catch (e) { toast(e.message, true); }
    };
    const modal = h('div', { class: 'modal msize-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Map size' },
      h('div', { class: 'modal-box' }, h('h2', {}, 'Map size'),
        h('p', {}, 'The part of the 64 × 64 layout this chapter uses. The camera and the cursor stop at its edges; the cells outside get a tile no unit can enter. The rest of the layout is kept, so you can make the map bigger again later.'),
        h('div', { class: 'itgrid wide' },
          h('label', { class: 'lbl' }, h('span', {}, 'Width (cells)'), fw), h('label', { class: 'lbl' }, h('span', {}, 'Height (cells)'), fh),
          h('label', { class: 'lbl' }, h('span', {}, 'Left column'), fx), h('label', { class: 'lbl' }, h('span', {}, 'Top row'), fy)),
        warn,
        h('div', { class: 'modal-actions' }, full, cancel, ok)));
    modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
    document.body.append(modal);
    check(); fw.focus();
  }

  // ------------------------------------------------------------ whole map picture and tile set (kit v55)
  async function tilesetDialog() {
    let T;
    try { T = await api('tileset?ch=' + st.ch); } catch (e) { toast(e.message, true); return; }
    document.querySelector('.modal.mtileset-dlg')?.remove();
    const slug = M.title.split(':')[0].replace(/\W+/g, '_');
    const n = T.note;
    const state = T.custom
      ? (n?.error ? h('p', { class: 'tinote bad' }, n.error)
        : h('p', { class: 'tinote' }, `This chapter has its own tile set: ${n.tiles} of ${n.tile_limit} 8 × 8 pieces`,
          n.merged ? ` (${n.merged} more didn't fit and show the most alike piece instead)` : '',
          `, ${n.colours} colours${n.exact ? '' : ' (reduced)'}${n.animated ? '; its water animates' : ''}.`))
      : h('p', { class: 'hint' }, 'This chapter uses the game\'s own tiles.');
    const terrainSel = h('select', { class: 'in', style: 'width:auto', 'aria-label': 'Terrain of each cell' },
      h('option', { value: 'place' }, 'From the tile in the same place now'),
      h('option', { value: 'look' }, 'From the game\'s tile it looks most like'));
    const pick = (kind) => {
      const file = h('input', { type: 'file', accept: 'image/png', hidden: true });
      file.onchange = () => { const f = file.files[0]; if (f) send(kind, f); };
      document.body.append(file); file.click(); setTimeout(() => file.remove(), 60000);
    };
    async function send(kind, f) {
      const want = kind === 'map' ? [T.w, T.h] : [512, 512];
      const u = URL.createObjectURL(f), im = new Image();
      try {
        await new Promise((ok, bad) => { im.onload = ok; im.onerror = () => bad(new Error('That file isn\'t a picture the browser can open.')); im.src = u; });
      } catch (e) { toast(e.message, true); return; } finally { URL.revokeObjectURL(u); }
      if (im.width !== want[0] || im.height !== want[1]) {
        toast(`${kind === 'map' ? 'The map picture' : 'A tile set picture'} is ${want[0]} × ${want[1]} pixels; this one is ${im.width} × ${im.height}.`, true);
        return;
      }
      const buf = new Uint8Array(await f.arrayBuffer());
      let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      busy.textContent = kind === 'map' ? 'Making the tiles and the map…' : 'Converting the tile set…';
      modal.classList.add('loading');
      try {
        const r = await api('tilesetset', { ch: st.ch, kind, png: btoa(bin), terrain: terrainSel.value });
        await refreshSession(); modal.remove(); await load();
        const c = r.conv || {};
        toast(kind === 'map'
          ? `Map imported: ${r.note.kept} different tiles${r.note.merged ? ` (${r.note.merged} merged)` : ''}, ${c.tiles} of ${c.tile_limit} 8 × 8 pieces. Ctrl+Z undoes it.`
          : `Tile set replaced: ${c.tiles} of ${c.tile_limit} 8 × 8 pieces. Ctrl+Z undoes it.`);
      } catch (e) { modal.classList.remove('loading'); busy.textContent = ''; toast(e.message, true); }
    }
    async function reset() {
      if (!confirm('Use the game\'s own tiles for this chapter again? This also puts back the game\'s map and terrain for it (Ctrl+Z undoes it).')) return;
      try { await api('tilesetset', { ch: st.ch, reset: true }); await refreshSession(); modal.remove(); await load(); toast('The chapter uses the game\'s tiles again'); }
      catch (e) { toast(e.message, true); }
    }
    const busy = h('p', { class: 'hint', 'aria-live': 'polite' });
    const modal = h('div', { class: 'modal mtileset-dlg', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Map picture and tile set' },
      h('div', { class: 'modal-box' }, h('h2', {}, 'Map picture & tile set'), state,
        h('section', { class: 'mts-sec' }, h('h3', {}, 'Draw the whole map'),
          h('p', {}, `Download the map as one ${T.w} × ${T.h} picture (16 pixels a cell; the map's own area, see Map size), paint over it or draw a new one in any program, and import it: the editor makes this chapter's tiles from it and places them. Up to ${1024 - T.reserved.length} different 16 × 16 tiles and ${T.tileLimit} different 8 × 8 pieces; where there are more, the most alike are merged. Castles and villages stay where the Castles & villages layer has them.`),
          h('div', { class: 'itgrid wide' }, h('label', { class: 'lbl' }, h('span', {}, 'Terrain of each cell'), terrainSel)),
          h('div', { class: 'ptactions' },
            h('a', { class: 'btn btn-line', href: `/gfx/mappicture/${st.ch}.png?c=${T.ver}`, download: `${slug}_map.png` }, 'Download map picture'),
            h('button', { class: 'btn btn-gilt', onclick: () => pick('map') }, 'Import a map picture…'))),
        h('section', { class: 'mts-sec' }, h('h3', {}, 'The tile set'),
          h('p', {}, 'All 1024 tiles of the chapter as one 512 × 512 picture, 32 to a row (tile k at column k % 32, row k ÷ 32). Redraw any of them and import it; the map keeps its tile numbers. Any colours: they become 5 palettes of 15 (pure black is free).'),
          h('div', { class: 'ptactions' },
            h('a', { class: 'btn btn-line', href: `/gfx/tiles/${st.ch}.png?c=${T.ver}`, download: `${slug}_tiles.png` }, 'Download tile set'),
            h('button', { class: 'btn btn-gilt', onclick: () => pick('tiles') }, 'Import a tile set…'))),
        h('p', { class: 'hint' }, `${T.reserved.length} tiles are ones the game itself puts on the map during play (a village being raided and destroyed, castle and village footprints, this chapter's scripted changes): they keep their numbers and pictures, so redraw them in the tile set to change how those look. Terrain is per tile: use Edit tile… to change it.`),
        busy,
        h('div', { class: 'modal-actions' },
          T.custom ? h('button', { class: 'btn btn-line danger', onclick: reset }, 'Use the game\'s tiles') : null,
          h('button', { class: 'btn btn-line', onclick: () => modal.remove() }, 'Close'))));
    modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
    document.body.append(modal);
    modal.querySelector('.modal-actions .btn:last-child').focus();
  }

  // ------------------------------------------------------------ edits
  async function setMany(rows) {
    await api('setmany', { changes: rows.map(([table, row, field, value]) => ({ table, row, field, value: String(value) })) });
    await reloadData();
  }

  async function moveTo(sel, x, y) {
    if (!inMap(x, y)) throw new Error(`Keep it on the map: x 0–${M.width - 1}, y 0–${M.height - 1}.`);
    if (sel.type === 'unit') await setMany([['deploy', sel.row, 'x', x], ['deploy', sel.row, 'y', y]]);
    else await setMany([['locations', sel.row, 'x', x], ['locations', sel.row, 'y', y]]);
  }

  async function reloadData() {
    const fresh = await api('map?ch=' + st.ch);
    const sameWords = fresh.words.length === M.words.length && fresh.words.every((w, i) => w === M.words[i]);
    M = fresh;
    if (!sameWords) drawBase();
    drawOverlay(); drawObjects(); drawLists(); drawInspector(); drawPalette();
    await refreshSession();
  }

  function setTool(id) {
    st.tool = id;
    for (const [k, b] of Object.entries(toolBtns)) b.setAttribute('aria-pressed', String(k === id));
    view.dataset.tool = id;
    drawObjects(); drawOverlay();
  }

  function setStamp(s) {
    const k = s.tiles[0];
    st.stamp = { ...s, src: s.src || { x: k % 32, y: k >> 5 } };
    if (s.w * s.h > 1 && !s.src) st.stamp.src = null;
    drawPalette();
  }

  const anchorX = x => drag?.kind === 'paint' ? drag.ax + Math.floor((x - drag.ax) / st.stamp.w) * st.stamp.w : x;
  const anchorY = y => drag?.kind === 'paint' ? drag.ay + Math.floor((y - drag.ay) / st.stamp.h) * st.stamp.h : y;
  const rectOf = (x0, y0, x1, y1) => ({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(x1 - x0) + 1, h: Math.abs(y1 - y0) + 1 });

  function put(stroke, x, y, k) {
    if (!inMap(x, y)) return;
    const i = y * M.width + x, w = (M.words[i] & ~0x3FF) | k;
    if (M.words[i] === w) return;
    M.words[i] = w; stroke.set(i, w);
    drawCell(base.getContext('2d'), i);
  }

  function stampAt(stroke, x, y) {
    const { w, h: hh, tiles } = st.stamp;
    for (let dy = 0; dy < hh; dy++) for (let dx = 0; dx < w; dx++) put(stroke, x + dx, y + dy, tiles[dy * w + dx]);
  }

  function fill(x, y) {
    const target = tileAt(x, y) & 0x3FF, stroke = new Map(), seen = new Uint8Array(M.words.length);
    const { w, h: hh, tiles } = st.stamp;
    const q = [[x, y]];
    if (w * hh === 1 && tiles[0] === target) return stroke;
    while (q.length) {
      const [cx, cy] = q.pop();
      if (!inMap(cx, cy)) continue;
      const i = cy * M.width + cx;
      if (seen[i] || (M.words[i] & 0x3FF) !== target) continue;
      seen[i] = 1;
      q.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
    for (let i = 0; i < seen.length; i++) if (seen[i]) {
      const cx = i % M.width, cy = Math.floor(i / M.width);
      put(stroke, cx, cy, tiles[(((cy - y) % hh + hh) % hh) * w + (((cx - x) % w + w) % w)]);
    }
    return stroke;
  }

  async function commit(stroke, what) {
    if (!stroke.size) return;
    try {
      const r = await api('paint', { ch: M.ch, cells: [...stroke] });
      await refreshSession();
      if (what) toast(`${what}: ${r.changed} cell${r.changed === 1 ? '' : 's'}`);
    } catch (e) { toast(e.message, true); await reloadData(); }
  }

  function pickRect(r) {
    const tiles = [];
    for (let dy = 0; dy < r.h; dy++) for (let dx = 0; dx < r.w; dx++) tiles.push(inMap(r.x + dx, r.y + dy) ? tileAt(r.x + dx, r.y + dy) & 0x3FF : 0);
    const s = { w: r.w, h: r.h, tiles };
    // a single tile, or a block that sits in the palette as it does on the map, is shown there
    const k = tiles[0];
    const asInAtlas = tiles.every((t, j) => t === k + (j % r.w) + Math.floor(j / r.w) * 32) && (k % 32) + r.w <= 32;
    st.stamp = { ...s, src: asInAtlas ? { x: k % 32, y: k >> 5 } : null };
    drawPalette();
  }

  // ------------------------------------------------------------ pointer: map
  function cellOf(ev) {
    const b = stage.getBoundingClientRect(), s = 16 * st.zoom;
    return { x: Math.floor((ev.clientX - b.left) / s), y: Math.floor((ev.clientY - b.top) / s) };
  }

  function startMove(ev, sel, x, y) {
    if (st.tool !== 'select' || ev.button !== 0) return;
    ev.stopPropagation(); ev.preventDefault();
    if (sel.type === 'unit' && (ev.ctrlKey || ev.metaKey)) {          // add to / take from the selection
      if (!st.multi.size && st.sel?.type === 'unit') st.multi.add(st.sel.row);
      st.multi.has(sel.row) ? st.multi.delete(sel.row) : st.multi.add(sel.row);
      st.sel = st.multi.size === 1 ? { type: 'unit', row: [...st.multi][0] } : null;
      if (st.multi.size === 1) st.multi.clear();
      drawObjects(); drawInspector(); drawOverlay();
      return;
    }
    const group = sel.type === 'unit' && st.multi.has(sel.row) && st.multi.size > 1 ? [...st.multi] : null;
    if (!group) st.multi.clear();
    st.sel = group ? null : sel;
    const c = cellOf(ev);
    drag = { kind: 'move', sel, ox: c.x - x, oy: c.y - y, x, y, x0: x, y0: y, el: ev.currentTarget, group };
    ev.currentTarget.setPointerCapture(ev.pointerId);
    ev.currentTarget.onpointermove = e => {
      const p = cellOf(e), nx = p.x - drag.ox, ny = p.y - drag.oy;
      if (!inMap(nx, ny) || (nx === drag.x && ny === drag.y)) return;
      const s = 16 * st.zoom;
      const els = drag.group ? [...objs.querySelectorAll('.munit[aria-selected="true"]')] : [drag.el];
      for (const el of els) {
        el.style.left = (parseFloat(el.style.left) + (nx - drag.x) * s) + 'px';
        el.style.top = (parseFloat(el.style.top) + (ny - drag.y) * s) + 'px';
      }
      drag.x = nx; drag.y = ny;
      status.textContent = `Moving to ${nx}, ${ny}`;
    };
    ev.currentTarget.onpointerup = async e => {
      const d = drag; drag = null;
      e.currentTarget.onpointermove = e.currentTarget.onpointerup = null;
      if (d.group && (d.x !== d.x0 || d.y !== d.y0)) {
        const dx = d.x - d.x0, dy = d.y - d.y0;
        try {
          await api('mapunit', { op: 'editmany', ch: st.ch, edits: selectedUnits().map(u => ({ row: u._row, x: Number(u.x) + dx, y: Number(u.y) + dy })) });
          await reloadData();
        } catch (err) { toast(err.message, true); await reloadData(); }
      } else if (d.x !== d.x0 || d.y !== d.y0) {
        try { await moveTo(d.sel, d.x, d.y); } catch (err) { toast(err.message, true); await reloadData(); }
      } else { markSelected(); drawInspector(); drawOverlay(); }   // keep the elements: a double-click follows
    };
  }

  view.addEventListener('contextmenu', e => {
    e.preventDefault();
    if (st.tool !== 'select' || !M) return;
    const c = cellOf(e);
    if (!inMap(c.x, c.y)) return;
    const u = visibleUnits().find(v => Number(v.x) === c.x && Number(v.y) === c.y);
    if (u && !st.multi.has(u._row)) { st.multi.clear(); st.sel = { type: 'unit', row: u._row }; drawObjects(); drawInspector(); }
    acts.menu(e, { x: c.x, y: c.y, unit: u, rows: u && st.multi.has(u._row) ? [...st.multi] : [] });
  });
  stage.addEventListener('dblclick', e => {           // a unit: edit it; an empty spot: place an enemy
    if (st.tool !== 'select' || !M) return;
    const c = cellOf(e);
    if (!inMap(c.x, c.y)) return;
    const u = visibleUnits().find(v => Number(v.x) === c.x && Number(v.y) === c.y);
    if (u) acts.unitCard({ edit: u });
    else acts.unitCard({ x: c.x, y: c.y });
  });
  stage.addEventListener('pointerdown', ev => {
    if (!M) return;
    const c = cellOf(ev);
    if (ev.button === 1 || (ev.button === 0 && ev.shiftKey && st.tool === 'select')) {   // pan
      drag = { kind: 'pan', sx: ev.clientX, sy: ev.clientY, l: view.scrollLeft, t: view.scrollTop };
      stage.setPointerCapture(ev.pointerId); ev.preventDefault(); return;
    }
    if (!inMap(c.x, c.y)) return;
    if (ev.button === 2 || (ev.button === 0 && ev.altKey)) {         // pick under the pointer
      if (st.tool === 'select') return;
      pickRect({ x: c.x, y: c.y, w: 1, h: 1 }); drawOverlay(); ev.preventDefault(); return;
    }
    if (ev.button !== 0) return;
    stage.setPointerCapture(ev.pointerId);
    if (st.tool === 'select') { drag = { kind: 'box', x0: c.x, y0: c.y, x: c.x, y: c.y }; drawOverlay(); return; }
    if (st.tool === 'brush') {
      drag = { kind: 'paint', ax: c.x, ay: c.y, stroke: new Map() };
      stampAt(drag.stroke, c.x, c.y);
    } else if (st.tool === 'fill') {
      commit(fill(c.x, c.y), 'Filled'); drawOverlay();
    } else if (st.tool === 'pick') {
      drag = { kind: 'pick', x0: c.x, y0: c.y, x: c.x, y: c.y };
    }
    drawOverlay();
  });
  stage.addEventListener('pointermove', ev => {
    if (!M) return;
    if (drag?.kind === 'pan') { view.scrollLeft = drag.l - (ev.clientX - drag.sx); view.scrollTop = drag.t - (ev.clientY - drag.sy); return; }
    const c = cellOf(ev);
    const moved = !hover || hover.x !== c.x || hover.y !== c.y;
    hover = inMap(c.x, c.y) ? c : null;
    if (!moved) return;
    if (drag?.kind === 'paint' && hover) stampAt(drag.stroke, anchorX(c.x), anchorY(c.y));
    if ((drag?.kind === 'pick' || drag?.kind === 'box') && hover) { drag.x = c.x; drag.y = c.y; }
    showStatus(); drawOverlay();
  });
  stage.addEventListener('pointerleave', () => { if (!drag) { hover = null; showStatus(); drawOverlay(); } });
  stage.addEventListener('pointerup', () => {
    const d = drag;
    if (!d || d.kind === 'move') return;
    drag = null;
    if (d.kind === 'paint') commit(d.stroke);
    if (d.kind === 'pick') { pickRect(rectOf(d.x0, d.y0, d.x, d.y)); setTool('brush'); }
    if (d.kind === 'box') {
      const r = rectOf(d.x0, d.y0, d.x, d.y);
      if (r.w * r.h === 1) { st.multi.clear(); st.sel = { type: 'cell', x: d.x0, y: d.y0 }; }
      else {
        const inBox = visibleUnits().filter(u => Number(u.x) >= r.x && Number(u.x) < r.x + r.w && Number(u.y) >= r.y && Number(u.y) < r.y + r.h).map(u => u._row);
        st.multi = new Set(inBox.length > 1 ? inBox : []);
        st.sel = inBox.length === 1 ? { type: 'unit', row: inBox[0] } : null;
        if (inBox.length) status.textContent = `${inBox.length} unit${inBox.length > 1 ? 's' : ''} selected`;
      }
      drawObjects(); drawInspector();
    }
    drawOverlay();
  });

  function showStatus() {
    if (!hover) { status.textContent = ''; return; }
    const w = tileAt(hover.x, hover.y), k = w & 0x3FF;
    const here = [];
    for (const L of st.layers.sites ? M.locations : []) {
      const f = FOOT[L.kind] || [0, 0, 0, 0];
      if (hover.x >= Number(L.x) + f[0] && hover.x <= Number(L.x) + f[2] && hover.y >= Number(L.y) + f[1] && hover.y <= Number(L.y) + f[3])
        here.push(L.kind === 'castle' ? (L.name || 'castle') : 'village');
    }
    for (const u of visibleUnits()) if (Number(u.x) === hover.x && Number(u.y) === hover.y) here.push(`${u.name}${u.class ? ' (' + u.class + ')' : ''}`);
    status.replaceChildren(h('b', {}, `${hover.x}, ${hover.y}`), ` · ${terrainName(M.terrain[k])} · tile ${k}`,
      w >> 10 ? ` · area flags ${w >> 10}` : '', here.length ? h('span', { class: 'sub' }, ' · ' + here.join(', ')) : '');
  }

  // ------------------------------------------------------------ pointer: palette
  let palDrag = null;
  const palCell = ev => { const b = palCanvas.getBoundingClientRect(), S = 16 * st.palZoom; return { x: Math.max(0, Math.min(31, Math.floor((ev.clientX - b.left) / S))), y: Math.max(0, Math.min(31, Math.floor((ev.clientY - b.top) / S))) }; };
  palOver.addEventListener('pointerdown', ev => {
    const c = palCell(ev); palDrag = { x0: c.x, y0: c.y };
    palOver.setPointerCapture(ev.pointerId); selectPal(c);
  });
  palOver.addEventListener('pointermove', ev => {
    const c = palCell(ev), k = c.y * 32 + c.x;
    palOver.title = `Tile ${k} · ${terrainName(M.terrain[k])}`;
    if (palDrag) selectPal(c);
  });
  palOver.addEventListener('pointerup', () => { if (palDrag) { palDrag = null; if (st.tool !== 'fill') setTool('brush'); } });
  function selectPal(c) {
    const r = rectOf(palDrag.x0, palDrag.y0, c.x, c.y), tiles = [];
    for (let dy = 0; dy < r.h; dy++) for (let dx = 0; dx < r.w; dx++) tiles.push((r.y + dy) * 32 + r.x + dx);
    st.stamp = { w: r.w, h: r.h, tiles, src: { x: r.x, y: r.y } };
    drawPalette();
  }

  // ------------------------------------------------------------ zoom and keys
  function zoomBy(d, cx, cy) {
    const i = ZOOMS.indexOf(st.zoom), z = ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? 2 : i) + d))];
    if (z === st.zoom) return;
    const vb = view.getBoundingClientRect();
    cx ??= vb.width / 2; cy ??= vb.height / 2;
    const mx = (view.scrollLeft + cx) / st.zoom, my = (view.scrollTop + cy) / st.zoom;
    st.zoom = z; layout(); drawOverlay(); drawObjects();
    view.scrollLeft = mx * z - cx; view.scrollTop = my * z - cy;
  }
  view.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    const vb = view.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX - vb.left, e.clientY - vb.top);
  }, { passive: false });

  const onKey = e => {
    if (!document.body.contains(root) || !root.querySelector('.mapedit')) { removeEventListener('keydown', onKey); return; }
    if (document.querySelector('.modal') || document.activeElement?.matches('input, select, textarea')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey) {
      const k = e.key.toLowerCase(), us = selectedUnits();
      if (k === 'c' && us.length) { acts.copy(us); e.preventDefault(); }
      else if (k === 'd' && us.length) { acts.duplicate(us); e.preventDefault(); }
      else if (k === 'v') {
        e.preventDefault();
        if (!acts.hasClip()) toast('Nothing copied yet: select units and press Ctrl+C.', true);
        else { const c = hover || (st.sel?.type === 'cell' ? st.sel : viewCenter()); acts.paste(c.x, c.y); }
      } else if (k === 'a' && st.tool === 'select') {
        e.preventDefault();
        const all = visibleUnits().map(u => u._row);
        st.multi = new Set(all); st.sel = null; drawObjects(); drawInspector();
      }
      return;
    }
    if (e.altKey) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && selectedUnits().length) { acts.remove(selectedUnits()); e.preventDefault(); return; }
    if (e.key === 'Enter' && selectedUnits().length === 1) { acts.unitCard({ edit: selectedUnits()[0] }); e.preventDefault(); return; }
    if (e.key.toLowerCase() === 'e' && hover && st.tool === 'select') { acts.unitCard({ x: hover.x, y: hover.y }); e.preventDefault(); return; }
    if (e.ctrlKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    const t = { v: 'select', b: 'brush', g: 'fill', i: 'pick' }[k];
    if (t) { setTool(t); e.preventDefault(); }
    else if (k === '+' || k === '=') zoomBy(1);
    else if (k === '-') zoomBy(-1);
    else if (k === 'escape') { st.sel = null; st.multi.clear(); acts.closeMenu(); drawObjects(); drawInspector(); drawOverlay(); }
  };
  addEventListener('keydown', onKey);

  function viewCenter() {
    const s = 16 * st.zoom;
    const x = Math.floor((view.scrollLeft + view.clientWidth / 2) / s), y = Math.floor((view.scrollTop + view.clientHeight / 2) / s);
    const [ax, ay, aw, ah] = M.area || [0, 0, M.width, M.height];
    return { x: Math.max(ax, Math.min(ax + aw - 1, x)), y: Math.max(ay, Math.min(ay + ah - 1, y)) };
  }

  async function testChapter() {
    try { await watchJob(await api('testchapter', { ch: st.ch }), null, true); }
    catch (e) { toast(e.message, true); }
  }

  view.dataset.tool = st.tool;
  try { await load(); } catch (e) { view.replaceChildren(h('div', { class: 'empty' }, e.message)); }

  return {
    async refresh(change) {
      if (!M) return;
      if (change?.files?.some(f => f.startsWith('maps/tiles/') || f.startsWith('maps/tilesets/'))) { await load(); return; }
      if (!change || change.maps?.includes(M.ch) || change.events?.length ||
          change.tables?.some(t => ['deploy', 'locations', 'map_terrain', 'map_sizes', 'units_generic', 'armies'].includes(t))) await reloadData();
    },
  };
}

// a generic unit's stats, worked out from its class and level as the game does
function genericLine(u) {
  const p = h('p', { class: 'hint' }, 'A generic unit: its stats come from its class and level.');
  loadTables(['classes']).then(() => {
    const c = app.tables.classes.rows.find(x => x._name === u.class);
    if (!c || !u.level) return;
    const g = genericStats(c, u.level);
    p.replaceChildren(h('b', {}, GSTATS.map(([k, l]) => `${l} ${g[k]}`).join(' · ')), h('br'),
      `From its class and level (base + growth × ${u.level} ÷ 100). No Luck; a stat ring adds 5.`);
  }).catch(() => {});
  return p;
}

function svg(d) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 20 20'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.6'); p.setAttribute('stroke-linejoin', 'round'); p.setAttribute('stroke-linecap', 'round');
  s.append(p);
  return s;
}
