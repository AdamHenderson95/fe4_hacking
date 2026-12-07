// Openings (editor 2.0): what plays before the title screen and when a new game starts — the game's own,
// nothing, or scenes made here (pictures, a layer in front, captions, sprites, music, camera moves).
import { api, h, toast, refreshSession, ACTIONS } from '../app.js';
import { renderCaption } from './title.js';

const SIZES = [['256x256', 'Screen (256 × 256)'], ['512x256', 'Wide (512 × 256): pan sideways'], ['256x512', 'Tall (256 × 512): pan up or down']];
const PARTS = { intro: 'Before the title screen', newgame: 'When a new game starts' };
const CAP_LEVELS = [[0, 0, 0], [66, 66, 66], [156, 156, 156], [255, 255, 255]];

const sid = () => Math.random().toString(36).slice(2, 8).replace(/[^a-z0-9]/g, 'x');
const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };

/** A caption picture with 4 levels (0-3) from the editor's caption renderer (16 levels). */
function caption4(text, look) {
  const r = renderCaption(text, look || {});
  const px = r.px.split('').map(c => { const k = parseInt(c, 16); return k === 0 ? '0' : k < 7 ? '1' : k < 12 ? '2' : '3'; }).join('');
  return { px, wide: r.wide };
}

export async function openingsPage(root) {
  let O = await api('openings');
  let tab = 'intro';
  let ver = Date.now().toString(36);
  const tabs = h('div', { class: 'tabs', role: 'tablist' });
  const body = h('div', { class: 'opbody' });
  root.append(h('div', { class: 'oppage' },
    h('p', { class: 'hint oplead' }, 'Make your own opening, or skip it. Each scene is a picture (and an optional layer in front of it), captions, moving sprites and music. Press Start in the game to skip to the end.'),
    h('div', { class: 'optabrow' }, tabs,
      h('button', { class: 'btn btn-line btn-sm', title: 'Build the game and open it in the PC port: the opening plays after the Nintendo logo; choose New Game for the other one',
        onclick: async () => { await saving; ACTIONS.play.run(); } }, '▶ Watch it in the game')), body));

  let saving = Promise.resolve();
  async function store(msg) {
    saving = saving.then(async () => {
      try {
        const r = await api('openings', { data: O.data });
        O.notes = r.notes; await refreshSession(); if (msg) toast(msg);
      } catch (e) { toast(e.message, true); }
    });
    return saving;
  }

  function drawTabs() {
    tabs.replaceChildren(...Object.entries(PARTS).map(([k, t]) =>
      h('button', { role: 'tab', 'aria-selected': String(tab === k), onclick: () => { tab = k; drawTabs(); draw(); } }, t)));
  }

  function draw() {
    const part = O.data[tab];
    const choice = (value, label, hint) => h('label', { class: 'opchoice' },
      h('input', { type: 'radio', name: 'opmode', value, checked: part.mode === value, onchange: () => { part.mode = value; store(); draw(); } }),
      h('span', {}, h('b', {}, label), h('span', { class: 'hint' }, hint)));
    const modes = h('fieldset', { class: 'opmodes' }, h('legend', {}, tab === 'intro' ? 'After the Nintendo logo' : 'After choosing New Game'),
      tab === 'intro'
        ? [choice('game', 'The game’s opening', 'With the captions and pictures you changed on the Title screen page.'),
           choice('skip', 'Skip it', 'Straight to the title screen.'),
           choice('custom', 'My scenes', 'The scenes below, then the title screen.')]
        : [choice('game', 'The game’s', 'The history of Grannvale on the world map, then the Prologue.'),
           choice('skip', 'Skip it', 'Straight to the Prologue’s title card.'),
           choice('custom', 'My scenes', 'The scenes below, then the Prologue’s title card.')]);
    const parts = [modes];
    if (tab === 'newgame') {
      const chrono = h('label', { class: 'opchk' }, h('input', { type: 'checkbox', checked: part.chronology !== 'skip',
        onchange: e => { part.chronology = e.target.checked ? 'game' : 'skip'; store(); } }),
        ' Show the Jugdral chronology first (the scrolling list of years)');
      parts.push(chrono);
    }
    if (part.mode === 'custom') {
      if (!part.scenes.length) parts.push(h('p', { class: 'hint' }, 'No scenes yet: add one to start. With no scenes, the game’s own plays.'));
      part.scenes.forEach((sc, i) => parts.push(sceneCard(part, sc, i)));
      parts.push(h('div', { class: 'opadd' },
        h('button', { class: 'btn btn-gilt', onclick: () => {
          part.scenes.push({ id: sid(), name: '', seconds: 6, fade_in: 1, fade_out: 1, song: 0, music_fade: false, layers: [], captions: [], sprites: [] });
          store(); draw();
        } }, '+ Add a scene')));
    }
    body.replaceChildren(...parts);
  }

  const picUrl = (sc, slot, src) => `/gfx/opening/${sc.id}_${slot}.png?src=${src || 'file'}&c=${ver}`;

  function sceneCard(part, sc, i) {
    const note = O.notes?.[sc.id] || {};
    const total = () => Math.round(sc.seconds * 60);
    // ---- preview
    const cv = h('canvas', { class: 'opprev', width: 256, height: 224, 'aria-label': `Scene ${i + 1} preview` });
    const imgs = {};
    const load = (key, url) => new Promise(res => { const im = new Image(); im.onload = () => { imgs[key] = im; res(); }; im.onerror = () => { delete imgs[key]; res(); }; im.src = url; });
    const loads = [];
    sc.layers.forEach((L, k) => loads.push(load('l' + k, picUrl(sc, 'l' + k, 'game'))));
    sc.sprites.forEach((sp, k) => loads.push(load('s' + k, picUrl(sc, 's' + k))));
    const capImgs = sc.captions.map(c => capCanvas(c.px));
    let t = Math.round(Math.min(sc.seconds, 2) * 60), playing = null;
    const paint = () => drawFrame(cv, sc, t, imgs, capImgs);
    Promise.all(loads).then(paint);
    const playBtn = h('button', { class: 'btn btn-line btn-sm' }, '▶ Play');
    const slider = h('input', { type: 'range', min: 0, max: total(), value: t, 'aria-label': 'Time in the scene' });
    slider.oninput = () => { t = +slider.value; paint(); };
    playBtn.onclick = () => {
      if (playing) { clearInterval(playing); playing = null; playBtn.textContent = '▶ Play'; return; }
      if (t >= total()) t = 0;
      playBtn.textContent = '❚❚ Pause';
      playing = setInterval(() => { t++; slider.value = t; paint(); if (t >= total()) { clearInterval(playing); playing = null; playBtn.textContent = '▶ Play'; } }, 1000 / 60);
    };
    // ---- fields
    const field = (label, input, hint) => h('label', { class: 'lbl' }, h('span', {}, label), input, hint ? h('span', { class: 'hint' }, hint) : null);
    const numIn = (obj, key, step = 0.5, min = 0, max = 120, after) => h('input', { class: 'in opnum', type: 'number', step, min, max, value: obj[key],
      onchange: e => { obj[key] = Math.max(min, Math.min(max, num(e.target.value, obj[key]))); store(); if (after) after(); } });
    const song = h('select', { class: 'in', onchange: e => { sc.song = +e.target.value; store(); } },
      h('option', { value: 0 }, 'Keep what is playing'), ...O.songs.map(s => h('option', { value: s.n, selected: s.n === sc.song }, s.label)));
    const mfade = h('label', { class: 'opchk' }, h('input', { type: 'checkbox', checked: sc.music_fade, onchange: e => { sc.music_fade = e.target.checked; store(); } }), ' Fade the music out at the end');
    const head = h('div', { class: 'ophead' },
      h('h3', {}, `Scene ${i + 1}`),
      h('input', { class: 'in opname', placeholder: 'Name (for you)', value: sc.name || '', onchange: e => { sc.name = e.target.value; store(); } }),
      h('div', { class: 'opbtns' },
        h('button', { class: 'btn btn-line btn-sm', disabled: i === 0, title: 'Earlier', onclick: () => { part.scenes.splice(i - 1, 0, part.scenes.splice(i, 1)[0]); store(); draw(); } }, '↑'),
        h('button', { class: 'btn btn-line btn-sm', disabled: i === part.scenes.length - 1, title: 'Later', onclick: () => { part.scenes.splice(i + 1, 0, part.scenes.splice(i, 1)[0]); store(); draw(); } }, '↓'),
        h('button', { class: 'btn btn-line btn-sm danger', onclick: () => { part.scenes.splice(i, 1); store('Scene removed (Ctrl+Z brings it back)'); draw(); } }, 'Remove')));
    const timing = h('div', { class: 'itgrid wide' },
      field('Length (seconds)', numIn(sc, 'seconds', 0.5, 1, 120, draw)),
      field('Fade in (s)', numIn(sc, 'fade_in', 0.25, 0, 10)),
      field('Fade out (s)', numIn(sc, 'fade_out', 0.25, 0, 10)),
      field('Music', song), mfade);
    return h('section', { class: 'opscene' }, head,
      h('div', { class: 'opcols' },
        h('div', { class: 'opleft' }, cv, h('div', { class: 'opplay' }, playBtn, slider)),
        h('div', { class: 'opright' }, timing,
          layerBox(sc, 0, note), layerBox(sc, 1, note), captionBox(sc), spriteBox(sc, note))));
  }

  function layerBox(sc, k, note) {
    const L = sc.layers[k];
    const title = k === 0 ? 'Picture' : 'Layer in front (optional)';
    if (!L) {
      if (k === 1 && !sc.layers[0]) return null;
      return h('div', { class: 'opbox' }, h('h4', {}, title),
        h('p', { class: 'hint' }, k === 0 ? 'The scene’s picture: 256 × 256 (the screen shows 256 × 224), or wider or taller to pan across.' : 'Clouds, a frame or anything in front of the picture; transparent where the picture shows. Up to 45 colours and 256 tiles; the picture then has 60 colours.'),
        h('button', { class: 'btn btn-gilt btn-sm', onclick: () => choosePicture(sc, k) }, 'Choose a picture…'));
    }
    const n = note.layers?.[k];
    const pt = (key, idx) => h('input', { class: 'in opnum', type: 'number', step: 8, value: (L[key] || [0, 0])[idx], 'aria-label': `${key} ${idx ? 'y' : 'x'}`,
      onchange: e => { L[key] = L[key] || [0, 0]; L[key][idx] = Math.round(num(e.target.value)); store(); draw(); } });
    const [w, hh] = L.size;
    const preset = h('select', { class: 'in', 'aria-label': 'Camera' },
      h('option', { value: '' }, 'Camera…'), h('option', { value: 'still' }, 'Still'),
      w > 256 ? [h('option', { value: 'right' }, 'Pan to the right'), h('option', { value: 'left' }, 'Pan to the left')] : null,
      hh > 256 ? [h('option', { value: 'down' }, 'Pan down'), h('option', { value: 'up' }, 'Pan up')] : null);
    preset.onchange = () => {
      const maxX = w - 256, maxY = hh - 224;
      const P = { still: [[0, 0], [0, 0]], right: [[0, 0], [maxX, 0]], left: [[maxX, 0], [0, 0]], down: [[0, 0], [0, maxY]], up: [[0, maxY], [0, 0]] }[preset.value];
      if (P) { L.from = P[0]; L.to = P[1]; L.drift = [0, 0]; store(); draw(); }
    };
    return h('div', { class: 'opbox' }, h('h4', {}, title),
      h('div', { class: 'oprow' },
        h('img', { class: 'opthumb checker', src: picUrl(sc, 'l' + k, 'game'), alt: '' }),
        h('div', {},
          h('p', { class: 'hint' }, `${w} × ${hh}` + (n ? ` · ${n.tiles} of ${n.tile_limit} tiles, ${n.colours} of ${n.colour_limit} colours${n.exact ? '' : ' (reduced)'}` : '')),
          h('div', { class: 'oprow' }, h('button', { class: 'btn btn-line btn-sm', onclick: () => choosePicture(sc, k) }, 'Change…'),
            h('button', { class: 'btn btn-line btn-sm danger', onclick: async () => {
              // removing the picture removes the layer in front too
              const gone = k === 0 ? sc.layers.length : 1;
              sc.layers.splice(k, gone);
              for (let m = k; m < k + gone; m++) await api('openingpic', { id: sc.id, slot: 'l' + m, reset: true }).catch(() => {});
              store(); ver = Date.now().toString(36); draw();
            } }, 'Remove')))),
      h('div', { class: 'opcam' }, preset,
        h('span', {}, 'From x ', pt('from', 0), ' y ', pt('from', 1)), h('span', {}, ' to x ', pt('to', 0), ' y ', pt('to', 1)),
        h('span', {}, ' or drift ', h('input', { class: 'in opnum', type: 'number', step: 1, value: (L.drift || [0, 0])[0], 'aria-label': 'Drift x (pixels a second)',
          onchange: e => { L.drift = [num(e.target.value), (L.drift || [0, 0])[1]]; L.to = [...L.from]; store(); draw(); } }),
        ' ', h('input', { class: 'in opnum', type: 'number', step: 1, value: (L.drift || [0, 0])[1], 'aria-label': 'Drift y (pixels a second)',
          onchange: e => { L.drift = [(L.drift || [0, 0])[0], num(e.target.value)]; L.to = [...L.from]; store(); draw(); } }), ' px/s')),
      h('p', { class: 'hint' }, 'From / to: the part of the picture at the screen’s top left at the start and the end. A drift keeps moving and repeats the picture (for clouds and skies).'));
  }

  function choosePicture(sc, k) {
    const file = h('input', { type: 'file', accept: 'image/*' });
    file.onchange = () => {
      const f = file.files[0]; if (!f) return;
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = () => {
        const sizeSel = h('select', { class: 'in' }, SIZES.map(([v, t]) => h('option', { value: v }, t)));
        const cur = sc.layers[k]?.size;
        if (cur) sizeSel.value = cur.join('x');
        else if (im.width >= im.height * 1.6) sizeSel.value = '512x256';
        else if (im.height >= im.width * 1.6) sizeSel.value = '256x512';
        const fitSel = h('select', { class: 'in' }, [['fill', 'Fill (crop)'], ['fit', 'Fit inside (transparent around)'], ['as', 'As it is (top left)']].map(([v, t]) => h('option', { value: v }, t)));
        const cvs = h('canvas', { class: 'opdlgcv checker' });
        const dims = () => sizeSel.value.split('x').map(Number);
        const paint = () => {
          const [W, H] = dims(); cvs.width = W; cvs.height = H;
          const g = cvs.getContext('2d'); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
          const kk = fitSel.value === 'as' ? 1 : fitSel.value === 'fill' ? Math.max(W / im.width, H / im.height) : Math.min(W / im.width, H / im.height);
          const w = im.width * kk, hh = im.height * kk;
          g.drawImage(im, fitSel.value === 'as' ? 0 : (W - w) / 2, fitSel.value === 'as' ? 0 : (H - hh) / 2, w, hh);
        };
        if (im.width === dims()[0] && im.height === dims()[1]) fitSel.value = 'as';
        sizeSel.onchange = paint; fitSel.onchange = paint;
        const cancel = h('button', { class: 'btn btn-line' }, 'Cancel');
        const ok = h('button', { class: 'btn btn-gilt' }, 'Use this picture');
        const modal = h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Choose a picture' },
          h('div', { class: 'modal-box opdlg' }, h('h2', {}, k === 0 ? 'The scene’s picture' : 'The layer in front'),
            cvs, h('div', { class: 'itgrid wide' }, h('label', { class: 'lbl' }, h('span', {}, 'Size'), sizeSel), h('label', { class: 'lbl' }, h('span', {}, 'Fit'), fitSel)),
            h('p', { class: 'hint' }, k === 0 ? 'Reduced to 105 colours (60 with a layer in front) and 768 different 8 × 8 tiles; similar tiles are merged when there are more.' : 'Transparent parts show the picture behind. Reduced to 45 colours and 256 tiles.'),
            h('div', { class: 'modal-actions' }, cancel, ok)));
        cancel.onclick = () => modal.remove();
        modal.addEventListener('keydown', e => { if (e.key === 'Escape') modal.remove(); });
        ok.onclick = async () => {
          ok.disabled = true; ok.textContent = 'Converting…';
          try {
            const [W, H] = dims();
            const L = sc.layers[k] || { from: [0, 0], to: [0, 0], drift: [0, 0] };
            L.size = [W, H];
            sc.layers[k] = L;
            await api('openings', { data: O.data });
            const r = await api('openingpic', { id: sc.id, slot: 'l' + k, png: cvs.toDataURL('image/png').split(',')[1] });
            modal.remove(); ver = Date.now().toString(36);
            O = await api('openings'); await refreshSession(); draw();
            const n = r.note?.layers?.[k];
            toast(n ? `Picture in: ${n.tiles} tiles, ${n.colours} colours (Ctrl+Z undoes it)` : 'Picture in');
          } catch (e) { ok.disabled = false; ok.textContent = 'Use this picture'; toast(e.message, true); }
        };
        document.body.append(modal); paint(); ok.focus(); URL.revokeObjectURL(u);
      };
      im.onerror = () => toast('That file is not a picture the browser can read.', true);
      im.src = u;
    };
    file.click();
  }

  function captionBox(sc) {
    const rows = sc.captions.map((c, j) => {
      const txt = h('input', { class: 'in opcaptext', value: c.text, 'aria-label': 'Caption text',
        onchange: e => {
          const text = e.target.value.trim();
          if (!text) return;
          const r = caption4(text, c.look);
          if (r.wide) toast('That caption is wider than the screen: it is cut at the sides.', true);
          c.text = text; c.px = r.px; store(); draw();
        } });
      const tt = (key) => h('input', { class: 'in opnum', type: 'number', step: 0.25, min: 0, value: c[key], 'aria-label': key === 'start' ? 'Shows from (s)' : 'Until (s)',
        onchange: e => { c[key] = Math.max(0, num(e.target.value, c[key])); store(); draw(); } });
      return h('div', { class: 'oprow opcap' }, txt, h('span', { class: 'hint' }, 'from'), tt('start'), h('span', { class: 'hint' }, 'to'), tt('end'), h('span', { class: 'hint' }, 's'),
        h('button', { class: 'btn btn-line btn-sm danger', 'aria-label': 'Remove caption', onclick: () => { sc.captions.splice(j, 1); store(); draw(); } }, '×'));
    });
    return h('div', { class: 'opbox' }, h('h4', {}, 'Captions'),
      ...rows,
      h('button', { class: 'btn btn-line btn-sm', onclick: () => {
        const text = 'Your words here';
        const last = sc.captions[sc.captions.length - 1];
        const start = last ? Math.min(sc.seconds - 1, last.end + 0.5) : 0.5;
        sc.captions.push({ text, px: caption4(text).px, start, end: Math.min(sc.seconds, start + 4) });
        store(); draw();
      } }, '+ Add a caption'),
      h('p', { class: 'hint' }, 'One line each, near the bottom of the screen; they fade in and out.'));
  }

  function spriteBox(sc, note) {
    const sn = note.sprites;
    const rows = sc.sprites.map((sp, j) => {
      const n = (obj, key, idx, step = 1) => h('input', { class: 'in opnum', type: 'number', step, value: idx == null ? obj[key] : obj[key][idx],
        onchange: e => { const v = num(e.target.value); if (idx == null) obj[key] = v; else obj[key][idx] = Math.round(v); store(); draw(); } });
      return h('div', { class: 'oprow opspr' },
        h('img', { class: 'opsprthumb checker', src: picUrl(sc, 's' + j), alt: `Sprite ${j + 1}` }),
        h('div', {},
          h('div', {}, h('span', { class: 'hint' }, 'Frames '), n(sp, 'frames', null), h('span', { class: 'hint' }, ' of '), n(sp, 'frame', 0, 16), h('span', { class: 'hint' }, ' × '), n(sp, 'frame', 1, 16),
            h('span', { class: 'hint' }, ' at '), n(sp, 'fps', null), h('span', { class: 'hint' }, ' a second')),
          h('div', {}, h('span', { class: 'hint' }, 'From x '), n(sp, 'from', 0), h('span', { class: 'hint' }, ' y '), n(sp, 'from', 1),
            h('span', { class: 'hint' }, ' to x '), n(sp, 'to', 0), h('span', { class: 'hint' }, ' y '), n(sp, 'to', 1)),
          h('div', {}, h('span', { class: 'hint' }, 'Shows from '), n(sp, 'start', null, 0.25), h('span', { class: 'hint' }, ' to '), n(sp, 'end', null, 0.25), h('span', { class: 'hint' }, ' s'))),
        h('button', { class: 'btn btn-line btn-sm danger', 'aria-label': 'Remove sprite', onclick: async () => {
          sc.sprites.splice(j, 1);
          // shift the files down so slot numbers keep matching
          for (let m = j; m < sc.sprites.length; m++) {
            const blob = await fetch(picUrl(sc, 's' + (m + 1))).then(r => r.ok ? r.blob() : null);
            if (blob) await api('openingpic', { id: sc.id, slot: 's' + m, png: await b64(blob) });
          }
          await api('openingpic', { id: sc.id, slot: 's' + sc.sprites.length, reset: true }).catch(() => {});
          store(); ver = Date.now().toString(36); draw();
        } }, '×'));
    });
    return h('div', { class: 'opbox' }, h('h4', {}, 'Sprites'),
      ...rows,
      sc.sprites.length < 8 ? h('button', { class: 'btn btn-line btn-sm', onclick: () => chooseSprite(sc) }, '+ Add a sprite…') : null,
      h('p', { class: 'hint' }, 'A sprite sheet: its pictures side by side, each up to 64 × 64, 15 colours per sprite. Sprites move from one place to the other while they show.' +
        (sn ? ` Used: ${sn.pieces} of ${sn.limit} 16 × 16 pieces.` : '')));
  }

  function chooseSprite(sc) {
    const file = h('input', { type: 'file', accept: 'image/png,image/gif,image/*' });
    file.onchange = () => {
      const f = file.files[0]; if (!f) return;
      const u = URL.createObjectURL(f), im = new Image();
      im.onload = async () => {
        const frames = Math.max(1, Math.min(16, Math.round(im.width / Math.max(1, im.height))));
        const fw = Math.min(64, Math.floor(im.width / frames)), fh = Math.min(64, im.height);
        const c = document.createElement('canvas'); c.width = fw * frames; c.height = fh;
        const g = c.getContext('2d');
        for (let k = 0; k < frames; k++) g.drawImage(im, k * im.width / frames, 0, im.width / frames, im.height, k * fw, 0, fw, fh);
        const j = sc.sprites.length;
        sc.sprites.push({ frame: [Math.max(16, Math.ceil(fw / 16) * 16), Math.max(16, Math.ceil(fh / 16) * 16)], frames, fps: 8,
          from: [32, 96], to: [192, 96], start: 0, end: sc.seconds });
        try {
          await api('openings', { data: O.data });
          await api('openingpic', { id: sc.id, slot: 's' + j, png: c.toDataURL('image/png').split(',')[1] });
          ver = Date.now().toString(36); O = await api('openings'); await refreshSession(); draw();
          toast(`Sprite added: ${frames} picture${frames > 1 ? 's' : ''} of ${fw} × ${fh}`);
        } catch (e) { toast(e.message, true); }
        URL.revokeObjectURL(u);
      };
      im.src = u;
    };
    file.click();
  }

  drawTabs(); draw();
  return {
    async refresh(change) {
      if (!change || change.files?.length) { O = await api('openings'); ver = Date.now().toString(36); draw(); }
    },
  };
}

async function b64(blob) {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = ''; for (let i = 0; i < buf.length; i++) s += String.fromCharCode(buf[i]);
  return btoa(s);
}

function capCanvas(px) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 16;
  const g = c.getContext('2d'), d = g.createImageData(256, 16);
  for (let i = 0; i < 4096; i++) {
    const v = +(px || '')[i] || 0;
    if (!v) continue;
    const [r, gg, b] = CAP_LEVELS[v];
    d.data.set([r, gg, b, 255], i * 4);
  }
  g.putImageData(d, 0, 0);
  return c;
}

/** One frame of a scene as the game will play it (close enough to judge timing and placement). */
function drawFrame(cv, sc, t, imgs, capImgs) {
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = false;
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 224);
  const total = Math.round(sc.seconds * 60);
  const fin = Math.max(1, sc.fade_in * 60), fout = Math.max(1, sc.fade_out * 60);
  let bright = Math.min(1, t / fin);
  if (t > total - fout) bright = Math.min(bright, Math.max(0, (total - t) / fout));
  sc.layers.forEach((L, k) => {
    const im = imgs['l' + k]; if (!im) return;
    const [w, hh] = L.size;
    const f = L.from || [0, 0], to = L.to || f, dr = L.drift || [0, 0];
    let x = f[0] + (to[0] - f[0]) * t / total + dr[0] * t / 60, y = f[1] + (to[1] - f[1]) * t / total + dr[1] * t / 60;
    x = ((Math.round(x) % w) + w) % w; y = ((Math.round(y) % hh) + hh) % hh;
    for (const ox of [-x, w - x]) for (const oy of [-y, hh - y]) if (ox < 256 && oy < 224) g.drawImage(im, ox, oy);
  });
  sc.sprites.forEach((sp, k) => {
    const im = imgs['s' + k]; if (!im) return;
    const st = sp.start * 60, en = sp.end * 60;
    if (t < st || t >= en) return;
    const p = Math.min(1, (t - st) / Math.max(1, en - st));
    const x = sp.from[0] + (sp.to[0] - sp.from[0]) * p, y = sp.from[1] + (sp.to[1] - sp.from[1]) * p;
    const fw = Math.min(sp.frame[0], im.width), fh = Math.min(sp.frame[1], im.height);
    const fr = Math.floor((t - st) / Math.max(1, Math.round(60 / sp.fps))) % Math.max(1, sp.frames);
    g.drawImage(im, fr * fw, 0, fw, fh, Math.round(x), Math.round(y), fw, fh);
  });
  sc.captions.forEach((c, k) => {
    const st = c.start * 60, en = c.end * 60;
    if (t < st || t >= en + 32) return;
    const lvl = t < en ? Math.min(1, (t - st) / 32) : Math.max(0, 1 - (t - en) / 32);
    g.globalAlpha = lvl; g.drawImage(capImgs[k], 0, 200); g.globalAlpha = 1;
  });
  if (bright < 1) { g.fillStyle = `rgba(0,0,0,${1 - bright})`; g.fillRect(0, 0, 256, 224); }
}
