// Start (2.2): "What do you want to make?" Guided goals, where you left off, and the hack so far.
import { api, h, app, go, openTarget, recentPlaces, ACTIONS } from '../app.js';
import { RECIPES, RECIPE_GROUPS } from '../recipes.js';
import { openGuide, openChanges, startTour, tourDone } from '../shell.js';

export async function startPage(root) {
  const page = h('div', { class: 'start' });
  root.append(page);

  const card = r => h('button', { class: 'stcard' + (r.id === 'first' ? ' first' : ''), onclick: () => openGuide(r.id, true) },
    h('b', {}, r.title), h('span', {}, r.blurb),
    h('small', {}, `${r.steps.length} steps${r.time ? ' · about ' + r.time : ''}`));

  const goals = h('div', { class: 'stgoals' });
  for (const g of RECIPE_GROUPS) {
    const rs = RECIPES.filter(r => r.group === g);
    if (!rs.length) continue;
    goals.append(h('section', { class: 'stgroup' + (g === 'Start here' ? ' here' : '') }, h('h3', {}, g), h('div', { class: 'stcards' }, rs.map(card))));
  }

  const recent = recentPlaces();
  const so = h('div', { class: 'stsofar' }, h('p', { class: 'note' }, 'Looking…'));
  const aside = h('aside', { class: 'staside' },
    h('section', {}, h('h3', {}, 'Pick up where you left off'),
      recent.length
        ? h('ul', { class: 'strecent' }, recent.map(e => h('li', {}, h('button', { onclick: () => openTarget(e.t) }, h('b', {}, e.label), h('span', {}, e.title)))))
        : h('p', { class: 'note' }, 'The characters, maps and events you open show up here.')),
    h('section', {}, h('h3', {}, 'Your hack so far'), so,
      h('div', { class: 'stbtns' },
        h('button', { class: 'btn btn-line btn-sm', onclick: () => ACTIONS.check.run() }, 'Check my hack'),
        h('button', { class: 'btn btn-gilt btn-sm', onclick: () => ACTIONS.play.run() }, '▶ Test play'))));

  page.append(
    h('div', { class: 'sthead' },
      h('h2', {}, 'What do you want to make?'),
      h('p', { class: 'lead' }, 'Pick a goal. A checklist opens beside the page and takes you to each place in turn. ',
        'Or search for anything with ', h('kbd', {}, 'Ctrl K'), '. ', h('button', { class: 'linkbtn', onclick: () => startTour() }, 'Show me around'))),
    h('div', { class: 'stbody' }, goals, aside));

  // the hack so far: the number of changes, once the original game is ready to compare with
  let timer;
  async function sofar() {
    clearTimeout(timer);
    if (!document.body.contains(page)) return;
    try {
      const c = await api('changes');
      if (c.status === 'ready') {
        const n = c.count || 0;
        so.replaceChildren(
          h('p', {}, n ? h('span', {}, h('b', {}, String(n)), ` change${n === 1 ? '' : 's'} from the game, across ${c.groups.length} page${c.groups.length === 1 ? '' : 's'}.`) : 'No changes yet: this is the game as it comes.'),
          n ? h('ul', { class: 'stpages' }, c.groups.slice(0, 6).map(g => h('li', {}, h('button', { class: 'linkbtn', onclick: () => go(g.page) }, g.title), ` ${g.items.length}`))) : null,
          n ? h('button', { class: 'linkbtn', onclick: () => openChanges() }, 'See them all in My changes') : null);
      } else if (c.status === 'building' || c.status === 'missing') {
        so.replaceChildren(h('p', { class: 'note' }, 'Reading the original game to compare with (first time only)…'));
        timer = setTimeout(sofar, 2500);
      } else so.replaceChildren();
    } catch (e) { so.replaceChildren(); }
  }
  sofar();
  if (!tourDone()) setTimeout(() => { if (document.body.contains(page)) startTour(); }, 700);   // the first time only
  return { refresh: sofar };
}

export { RECIPES };
