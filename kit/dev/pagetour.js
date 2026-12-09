// Builder of the Holy War page tour: opens every page, every chapter where a page has a chapter picker,
// and the main map cards, and reports page errors, console errors and failed requests.
//   node dev/pagetour.js URL SHOTDIR        (URL = the editor's address with its #token)
const { chromium } = require('playwright');
const fs = require('fs');
const zlib = require('zlib');
const os = require('os');
const path = require('path');

// a small RGBA PNG for the picture choosers
function png(w, h, f) {
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = b => { let c = 0xFFFFFFFF; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const [r, g, b, a] = f(x, y); raw.set([r, g, b, a], y * (w * 4 + 1) + 1 + x * 4); }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

(async () => {
  const [url, shots] = process.argv.slice(2);
  fs.mkdirSync(shots, { recursive: true });
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1500, height: 950 } });
  const problems = [];
  let where = 'start';
  p.on('pageerror', e => problems.push(`${where}: page error: ${e.message}`));
  p.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) problems.push(`${where}: console: ${m.text()}`); });
  p.on('response', r => { if (r.status() >= 400) problems.push(`${where}: HTTP ${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '')}`); });
  p.on('dialog', d => { problems.push(`${where}: browser dialog: ${d.message()}`); d.dismiss(); });
  // the first-run tour would cover the page: walk through it once here, then mark it seen
  await p.goto(url); await p.waitForTimeout(2500);
  where = 'first-run tour';
  await p.evaluate(t => { location.hash = t + '/start'; }, url.split('#')[1]); await p.waitForTimeout(2500);
  if (await p.$('.tourcard')) {
    for (let i = 0; i < 8 && await p.$('.tourcard'); i++) { await p.click('.tourcard .btn-gilt'); await p.waitForTimeout(500); }
    if (await p.$('.tour')) problems.push('first-run tour: did not close');
  } else problems.push('first-run tour: did not start on a first visit');
  await p.evaluate(() => { try { localStorage.setItem('fe4studio-toured', '1'); } catch (e) { /* none */ } });
  const token = url.split('#')[1];
  const go = async page => { where = page; await p.evaluate(h => { location.hash = h; }, token + '/' + page); await p.waitForTimeout(3500); };
  const closeCards = async () => { for (let i = 0; i < 3; i++) { await p.keyboard.press('Escape'); await p.waitForTimeout(150); } };
  const pages = ['home', 'start', 'characters', 'skills', 'love', 'classes', 'balance', 'maps', 'events', 'items', 'armies',
    'portraits', 'sprites', 'battle', 'music', 'title', 'openings'];
  for (const pg of pages) {
    await go(pg);
    await p.screenshot({ path: `${shots}/${pg}.png` });
    // chapter pickers: a <select> offering the Prologue
    const sel = await p.$$eval('select', ss => ss.findIndex(s => [...s.options].some(o => /Prologue/.test(o.text))));
    if (sel >= 0) {
      const n = await p.$$eval('select', (ss, i) => ss[i].options.length, sel);
      for (let k = 0; k < n; k++) {
        where = `${pg} chapter option ${k}`;
        await p.$$eval('select', (ss, [i, k]) => { ss[i].selectedIndex = k; ss[i].dispatchEvent(new Event('change', { bubbles: true })); }, [sel, k]);
        await p.waitForTimeout(pg === 'maps' ? 3000 : 1500);
        if (pg === 'maps') {
          for (const label of ['Win condition', 'Lose conditions', 'Opening scene', 'Chapter title']) {
            const btn = await p.$(`button:has-text("${label}")`);
            if (btn) { where = `${pg} ch option ${k} ${label}`; await btn.click().catch(() => {}); await p.waitForTimeout(1200); await closeCards(); }
          }
        }
      }
    }
    // tabs inside a page (buttons with role=tab)
    const tabs = await p.$$('[role=tab]');
    for (let t = 0; t < tabs.length && t < 8; t++) {
      const name = (await tabs[t].innerText().catch(() => '')).trim().slice(0, 30);
      where = `${pg} tab ${name}`;
      await tabs[t].click().catch(() => {});
      await p.waitForTimeout(1500);
    }
    if (tabs.length) await p.screenshot({ path: `${shots}/${pg}_lasttab.png` });
  }
  // maps: every right-click menu item on an empty cell, a castle, a village and a unit (Prologue)
  await go('maps');
  await p.$$eval('select', ss => { const s = ss.find(s => [...s.options].some(o => /Prologue/.test(o.text))); s.selectedIndex = 0; s.dispatchEvent(new Event('change', { bubbles: true })); });
  await p.waitForTimeout(3000);
  const cellAt = async (x, y) => p.evaluate(([x, y]) => {
    const v = document.querySelector('.mview'), st = v.firstElementChild;
    const cw = st.getBoundingClientRect().width / 64;
    v.scrollLeft = x * cw - v.clientWidth / 2; v.scrollTop = y * cw - v.clientHeight / 2;
    const r = st.getBoundingClientRect();
    return [r.left + (x + 0.5) * cw, r.top + (y + 0.5) * cw];
  }, [x, y]);
  const menuAt = async (x, y) => {
    await closeCards();
    const [px, py] = await cellAt(x, y);
    await p.mouse.click(px, py, { button: 'right' }); await p.waitForTimeout(500);
    return p.$$eval('.mctx button:not([disabled])', bs => bs.map(x => x.textContent.trim()));
  };
  const skip = /^(Remove|Delete|Hide|Show all|Cut)/;
  for (const [x, y, tag] of [[45, 20, 'empty cell'], [60, 10, 'Chalphy castle'], [61, 12, 'unit near Chalphy']]) {
    const items = await menuAt(x, y);
    console.log(`menu at ${tag}: ${items.join(' | ')}`);
    for (let i = 0; i < items.length; i++) {
      if (skip.test(items[i])) continue;
      where = `maps ${tag} > ${items[i]}`;
      await menuAt(x, y);
      const bs = await p.$$('.mctx button:not([disabled])');
      if (!bs[i]) continue;
      await bs[i].click().catch(e => problems.push(`${where}: click failed ${e.message}`));
      await p.waitForTimeout(1500);
      await p.screenshot({ path: `${shots}/card_${tag.replace(/ /g, '_')}_${i}.png` });
    }
  }
  await closeCards();
  // the chapter timeline for every chapter
  await go('events');
  const evSel = await p.$$eval('select', ss => ss.findIndex(s => [...s.options].some(o => /Prologue/.test(o.text))));
  const nEv = await p.$$eval('select', (ss, i) => ss[i].options.length, evSel);
  await p.click('button:has-text("Chapter timeline")'); await p.waitForTimeout(3000);
  for (let k = 0; k < nEv; k++) {
    where = `events timeline chapter option ${k}`;
    await p.$$eval('select', (ss, [i, k]) => { ss[i].selectedIndex = k; ss[i].dispatchEvent(new Event('change', { bubbles: true })); }, [evSel, k]);
    await p.waitForSelector('.tl', { timeout: 120000 }).catch(() => problems.push(`${where}: no timeline`));
    await p.waitForTimeout(500);
  }
  await p.screenshot({ path: `${shots}/timeline.png` });
  // openings: a scene with a picture, a caption and a sprite, played
  await go('openings');
  where = 'openings: my scenes';
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'tour-'));
  const picF = path.join(tmp, 'pic.png'), sprF = path.join(tmp, 'spr.png');
  fs.writeFileSync(picF, png(320, 200, (x, y) => [x % 256, y, (x * y) % 256, 255]));
  fs.writeFileSync(sprF, png(64, 32, (x, y) => Math.abs((x % 32) - 16) + Math.abs(y - 16) < 12 ? [255, x < 32 ? 200 : 60, 0, 255] : [0, 0, 0, 0]));
  await p.click('label.opchoice:has-text("My scenes")'); await p.waitForTimeout(800);
  const nBefore = await p.$$eval('.opscene', x => x.length);
  await p.click('button:has-text("+ Add a scene")'); await p.waitForTimeout(1200);
  where = 'openings: picture';
  let fc = p.waitForEvent('filechooser');
  await p.click('.opscene:last-of-type button:has-text("Choose a picture")');
  await (await fc).setFiles(picF); await p.waitForTimeout(1200);
  await p.click('.opdlg button:has-text("Use this picture")');
  await p.waitForSelector('.opscene:last-of-type .opthumb', { timeout: 120000 }).catch(() => problems.push(`${where}: no picture after choosing one`));
  where = 'openings: caption';
  await p.click('.opscene:last-of-type button:has-text("+ Add a caption")'); await p.waitForTimeout(1500);
  where = 'openings: sprite';
  fc = p.waitForEvent('filechooser');
  await p.click('.opscene:last-of-type button:has-text("+ Add a sprite")');
  await (await fc).setFiles(sprF); await p.waitForTimeout(3000);
  where = 'openings: play';
  await p.click('.opscene:last-of-type .opplay button'); await p.waitForTimeout(2500);
  const nAfter = await p.$$eval('.opscene', x => x.length);
  if (nAfter !== nBefore + 1) problems.push(`openings: ${nAfter} scenes after adding one to ${nBefore}`);
  if (!(await p.$('.opscene:last-of-type .opsprthumb'))) problems.push('openings: the sprite is not listed');
  await p.screenshot({ path: `${shots}/openings_scene.png` });
  fs.rmSync(tmp, { recursive: true, force: true });
  // every goal on Start: each step's "Go there" opens its page (and its button, when it names one, shows)
  where = 'goals';
  await p.evaluate(t => { location.hash = t + '/start'; }, token); await p.waitForTimeout(2500);
  const goals = await p.$$eval('.stcard', cs => cs.length);
  for (let g = 0; g < goals; g++) {
    await p.evaluate(t => { location.hash = t + '/start'; }, token); await p.waitForTimeout(1500);
    const title = (await p.locator('.stcard b').nth(g).innerText()).trim();
    await p.locator('.stcard').nth(g).click(); await p.waitForTimeout(2500);
    const steps = await p.$$eval('.guidepanel .gstep', x => x.length);
    for (let k = 0; k < steps; k++) {
      where = `goal "${title}" step ${k + 1}`;
      await p.locator('.guidepanel .gstep').nth(k).locator('button').click();
      const wants = await p.evaluate(([g, k]) => window.__fe4recipes?.[g]?.steps[k]?.spot, [g, k]);
      if (wants) await p.waitForSelector('.spot', { timeout: 8000 }).catch(() => problems.push(`${where}: "${wants}" wasn't found to highlight`));
      else await p.waitForTimeout(1500);
    }
    await p.click('.guidepanel .gfoot .btn').catch(() => {}); await p.waitForTimeout(300);
  }
  await p.screenshot({ path: `${shots}/goals.png` });
  // Balance: every table, "at level", sort, a bulk change and its undo
  where = 'Balance';
  await p.evaluate(t => { location.hash = t + '/balance'; }, token); await p.waitForTimeout(2500);
  for (const tab of ['Characters', 'Bosses & NPCs', 'Enemies', 'Classes', 'Weapons & items']) {
    where = `Balance ${tab}`;
    await p.click(`.balance .tabs button:has-text("${tab}")`); await p.waitForTimeout(1200);
    const n = await p.$$eval('.baltable tbody tr', x => x.length);
    if (!n) problems.push(`${where}: no rows`);
    await p.locator('.balsort').nth(3).click(); await p.waitForTimeout(400);
  }
  await p.click('.balance .tabs button:has-text("Characters")'); await p.waitForTimeout(1000);
  await p.fill('.balat', '20'); await p.waitForTimeout(500);
  if (!(await p.$('.baltable td.calc'))) problems.push('Balance: "Average at level" shows nothing');
  await p.fill('.balat', ''); await p.waitForTimeout(300);
  await p.click('.balideas button'); await p.waitForTimeout(400);
  await p.click('.balgo'); await p.waitForTimeout(1500);
  if (!/Changed/.test(await p.textContent('#toast'))) problems.push('Balance: the bulk change did nothing');
  await p.screenshot({ path: `${shots}/balance_bulk.png` });
  await p.keyboard.press('Control+z'); await p.waitForTimeout(1500);
  // a new class: add a copy of Barbarian, rename it on its sheet, then delete it
  where = 'New class';
  await p.evaluate(t => { location.hash = t + '/classes'; }, token); await p.waitForTimeout(2500);
  await p.click('.roster-tools button:has-text("New class")'); await p.waitForTimeout(500);
  await p.fill('.modal.clsnew input', 'Raider');
  await p.selectOption('.modal.clsnew select', '38');
  await p.screenshot({ path: `${shots}/newclass_dialog.png` });
  await p.click('.modal.clsnew .btn-gilt'); await p.waitForTimeout(2500);
  if ((await p.textContent('.sheet h2').catch(() => '')) !== 'Raider') problems.push('New class: the new class did not open');
  if (!/copy of Barbarian/.test(await p.textContent('.sheet').catch(() => ''))) problems.push('New class: no "copy of Barbarian" note');
  if (!/HP \d+ · Str \d+/.test(await p.textContent('.clsgen').catch(() => ''))) problems.push('New class: no generic soldier line');
  const nm = p.locator('.sheet input[aria-label="Name in the game"]');
  await nm.fill('Reaver'); await nm.press('Enter'); await p.waitForTimeout(1500);
  if (!(await p.$('.roster .list button:has-text("Reaver")'))) problems.push('New class: the rename did not reach the list');
  await p.screenshot({ path: `${shots}/newclass.png` });
  await p.click('.sheet button:has-text("Delete")'); await p.waitForTimeout(2500);
  if (await p.$('.roster .list button:has-text("Reaver")')) problems.push('New class: Delete left it in the list');
  // a new chapter: add a copy of chapter 8 after chapter 6, see it on Maps, then delete it
  where = 'New chapter';
  await p.evaluate(t => { location.hash = t + '/events'; }, token); await p.waitForTimeout(3000);
  await p.click('.evside button:has-text("Chapters…")'); await p.waitForTimeout(1200);
  await p.fill('.modal.chdlg input', 'The New Road');
  await p.selectOption('.modal.chdlg select[aria-label="Comes after"]', '6');
  await p.selectOption('.modal.chdlg select[aria-label="Starts as a copy of"]', '8');
  await p.click('.modal.chdlg .btn-gilt'); await p.waitForTimeout(2500);
  const order = await p.$$eval('.modal.chdlg .chorder li', ls => ls.map(l => l.textContent));
  if (!(order[7] || '').startsWith('The New Road')) problems.push('New chapter: not after chapter 6 in the order: ' + order.join(' | '));
  await p.screenshot({ path: `${shots}/newchapter_dialog.png` });
  await p.click('.modal.chdlg button:has-text("Close")'); await p.waitForTimeout(1500);
  await p.evaluate(t => { location.hash = t + '/maps'; }, token); await p.waitForTimeout(2500);
  await p.selectOption('.mtools select[aria-label="Chapter"]', '12').catch(() => problems.push('New chapter: not on the Maps page'));
  await p.waitForTimeout(4000);
  if (!/copy of Chapter 8/.test(await p.textContent('.mnewch').catch(() => ''))) problems.push('New chapter: no note on its map');
  await p.screenshot({ path: `${shots}/newchapter_map.png` });
  if (await p.isVisible('.mtools .mtileset2')) problems.push('New chapter: tile set tools shown while it shares chapter 8\'s tiles');
  // map tiles of its own
  await p.click('.mnewch button:has-text("Give it tiles of its own")').catch(() => problems.push('New chapter: no "Give it tiles of its own"'));
  await p.waitForTimeout(4000);
  if (!(await p.isVisible('.mtools .mtileset2'))) problems.push('New chapter: no tile set tools once it has tiles of its own');
  if (!/tiles of its own/.test(await p.textContent('.mnewch').catch(() => ''))) problems.push('New chapter: the note does not say it has tiles of its own');
  await p.screenshot({ path: `${shots}/newchapter_owntiles.png` });
  // its own title card
  await p.click('.mtools button:has-text("Chapter title…")'); await p.waitForTimeout(1500);
  const tin = p.locator('.modal input[aria-label="Title"]');
  await tin.fill('The New Road'); await p.waitForTimeout(800);
  await p.screenshot({ path: `${shots}/newchapter_title.png` });
  await p.click('.modal .btn-gilt:has-text("Save")'); await p.waitForTimeout(2000);
  if (await p.$('.modal input[aria-label="Title"]')) { problems.push('New chapter: the title card did not save'); await p.keyboard.press('Escape'); }
  // its events: a scene it shares with chapter 8 becomes its own
  await p.evaluate(t => { location.hash = t + '/events'; }, token); await p.waitForTimeout(2500);
  await p.selectOption('.evside select[aria-label="Chapter"]', '12').catch(() => problems.push('New chapter: not on the Events page'));
  await p.waitForTimeout(2500);
  const firstRow = p.locator('.evlist button.evitem').first();
  await firstRow.click().catch(() => {}); await p.waitForTimeout(1500);
  const own = p.locator('.evshared button').first();
  if (await own.count()) {
    const before = await p.locator('.evshared').count();
    await own.click(); await p.waitForTimeout(3000);
    await p.screenshot({ path: `${shots}/newchapter_ownscene.png` });
    if ((await p.locator('.evshared').count()) >= before) problems.push('New chapter: "Make it this chapter\'s own" left the scene shared');
  } else problems.push('New chapter: no shared scene shown on its first event');
  // its own armies, with AI programs of their own
  await p.evaluate(t => { location.hash = t + '/armies'; }, token); await p.waitForTimeout(2500);
  await p.selectOption('.roster-tools select[aria-label="Chapter"]', '12'); await p.waitForTimeout(2500);
  await p.screenshot({ path: `${shots}/newchapter_armies.png` });
  if (!(await p.$$('.roster .list button')).length) problems.push('New chapter: Armies & AI lists no armies');
  if (!(await p.$$('.arsheet .arsteps li')).length) problems.push('New chapter: its army shows no AI program');
  await p.evaluate(t => { location.hash = t + '/maps'; }, token); await p.waitForTimeout(2500);
  await p.click('.mtools button:has-text("Chapters…")'); await p.waitForTimeout(1200);
  await p.click('.modal.chdlg .chorder button:has-text("Delete")'); await p.waitForTimeout(2500);
  if ((await p.$$('.modal.chdlg .chorder li.isnew')).length) problems.push('New chapter: Delete left it');
  await p.click('.modal.chdlg button:has-text("Close")'); await p.waitForTimeout(1500);
  // search (Ctrl+K): a character, then a link to their class, Back and Forward
  where = 'search';
  await p.keyboard.press('Control+k'); await p.waitForTimeout(400);
  await p.keyboard.type('sigurd'); await p.waitForTimeout(1200);
  await p.screenshot({ path: `${shots}/search.png` });
  await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
  if (!/Sigurd/.test(await p.textContent('#crumbHere'))) problems.push('search: Sigurd did not open');
  where = 'links';
  await p.click('.sheet .facts .xlink'); await p.waitForTimeout(2500);
  if ((await p.textContent('#pageTitle')) !== 'Classes') problems.push('links: the class link did not open Classes');
  await p.click('#btnBack'); await p.waitForTimeout(2500);
  if (!/Sigurd/.test(await p.textContent('#crumbHere'))) problems.push('links: Back did not return to Sigurd');
  await p.click('#btnFwd'); await p.waitForTimeout(2500);
  if ((await p.textContent('#pageTitle')) !== 'Classes') problems.push('links: Forward did not return to the class');
  for (const q of ['iron sword', 'chapter 3', 'pursuit', 'my changes']) {
    await p.keyboard.press('Control+k'); await p.waitForTimeout(300);
    await p.keyboard.type(q); await p.waitForTimeout(900);
    if (!(await p.$('.kitem'))) problems.push(`search: nothing for "${q}"`);
    await p.keyboard.press('Enter'); await p.waitForTimeout(3000);
  }
  // My changes (the search above opened it): every group draws; Show on the first change
  where = 'My changes';
  await p.waitForSelector('.chpanel .chitem, .chpanel .check-ok', { timeout: 60000 }).catch(() => problems.push('My changes: nothing listed'));
  console.log('changes:', await p.$$eval('.chpanel .chitem', x => x.length));
  await p.screenshot({ path: `${shots}/changes.png` });
  const show = await p.$('.chpanel .chitem button:has-text("Show")');
  if (show) { await show.click(); await p.waitForTimeout(3000); }
  await p.click('#btnChanges'); await p.waitForTimeout(300);
  // Advanced view on and off
  where = 'Advanced view';
  const advBox = p.locator('.moremenu label:has-text("Advanced view") input');
  await p.click('#btnMore'); await advBox.check(); await p.waitForTimeout(800);
  if (!(await p.evaluate(() => document.body.classList.contains('adv')))) problems.push('Advanced view: did not turn on');
  await advBox.uncheck(); await p.waitForTimeout(800);
  await p.keyboard.press('Escape');
  // problems where they are: after the automatic check, the sidebar count and the strip on the page
  where = 'problems in place';
  await p.waitForTimeout(9000);
  const badges = await p.$$eval('#nav .navbadge', x => x.map(b => b.closest('a').dataset.page + ' ' + b.textContent));
  console.log('badges:', badges.join(', ') || 'none', '| pill:', await p.isVisible('#btnFindings') ? await p.textContent('#btnFindings') : 'hidden');
  if (badges.length) {
    const pg = badges[0].split(' ')[0];
    await p.click('#btnFindings'); await p.waitForTimeout(9000);          // the full list, then Show on the first
    await p.click('.checkdlg .check-items button:has-text("Show")').catch(() => problems.push('problems in place: no Show in the list'));
    await p.waitForTimeout(3500);
    const strip = await p.isVisible('#pageFind');
    if (!strip) problems.push(`problems in place: no strip on ${pg} after Show`);
    if (pg === 'maps' && !(await p.$('.munit.flagged'))) problems.push('problems in place: the unit is not outlined on the map');
    console.log('strip on', pg, strip ? (await p.textContent('#pageFind')).slice(0, 120) : 'hidden');
    await p.screenshot({ path: `${shots}/problems_strip.png` });
    const sh = await p.$('#pageFind button:has-text("Show")');
    if (sh) { await sh.click(); await p.waitForTimeout(3000); }
  }
  // Check my hack
  where = 'Check my hack';
  await p.click('#btnCheck');
  await p.waitForSelector('.check-items, .check-ok, .check-fail', { timeout: 180000 }).catch(() => problems.push('Check my hack: no result'));
  console.log('check:', (await p.$eval('.checklist', e => e.innerText).catch(() => '?')).split('\n')[0]);
  await p.screenshot({ path: `${shots}/check.png` });
  await p.keyboard.press('Escape');
  console.log(`${problems.length} problem(s)`);
  for (const x of [...new Set(problems)]) console.log('  ' + x);
  await b.close();
  process.exit(problems.length ? 1 : 0);
})();
