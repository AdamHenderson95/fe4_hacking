// Guided recipes for the Start page (2.2): each is a short checklist whose steps open the right page.
// t = where the step's "Go there" button goes (openTarget); spot = a button whose text starts with this
// is highlighted when the page opens.
export const RECIPES = [
  {
    id: 'first', group: 'Start here', title: 'Your first hack in 10 minutes', time: '10 min',
    blurb: 'Rename Sigurd, hand him a new weapon, change a line he says, then play it.',
    steps: [
      { text: 'Open Sigurd and type a new name over his.', t: { page: 'characters', group: 'units_playable', row: 0 } },
      { text: 'Still on his sheet, pick a different weapon in Item 1.', t: { page: 'characters', group: 'units_playable', row: 0 } },
      { text: 'Open Events & dialogue, pick the Prologue and change any line Sigurd says in the opening.', t: { page: 'events', ch: 0 } },
      { text: 'Press Test play: the game opens in the PC port with your changes.', t: { page: 'start' }, spot: '#btnPlay' },
    ],
  },
  {
    id: 'newchar', group: 'People', title: 'Add a character who joins later',
    blurb: 'A new playable unit: stats, a face, and the moment they arrive on the map.',
    steps: [
      { text: 'Make the character: + New character, then name, class, stats and items.', t: { page: 'characters', group: 'units_playable' }, spot: '+ New character' },
      { text: 'Give them a face: import a picture on Portraits (48 × 64), then pick it on their sheet.', t: { page: 'portraits' } },
      { text: 'On Maps, pick the chapter, right-click where they should appear and choose “A character arrives here…”.', t: { page: 'maps' } },
      { text: 'Optional: give them a line in the arrival card, or a Talk event on Events & dialogue.', t: { page: 'events' }, spot: '+ New event' },
      { text: 'Play the chapter to see them arrive.', t: { page: 'maps' }, spot: '▶ Test this chapter' },
    ],
  },
  {
    id: 'boss', group: 'People', title: 'Change a boss',
    blurb: 'Tougher stats, a new weapon, what they say and the music they fight to.',
    steps: [
      { text: 'Find the boss under Bosses & NPCs (or Ctrl+K and type their name). Change stats, growths, items.', t: { page: 'characters', group: 'units_npc' } },
      { text: 'Their battle and death lines: on Maps, right-click the boss → “Battle quote for …” / “Death quote for …”.', t: { page: 'maps' } },
      { text: 'Their music: Music → Where songs play → Bosses.', t: { page: 'music', tab: 'where' } },
      { text: 'Play the chapter and fight them.', t: { page: 'maps' }, spot: '▶ Test this chapter' },
    ],
  },
  {
    id: 'class', group: 'People', title: 'Make a class stronger',
    blurb: 'Bases, growths, movement, weapon ranks and skills.',
    steps: [
      { text: 'Open the class: bases, growths, Move and weapon ranks are on its sheet.', t: { page: 'classes' } },
      { text: 'Give the class a skill (or make a new one) on Skills, under Who has it.', t: { page: 'skills' } },
      { text: 'Compare it with the others on Balance, sorted by any column.', t: { page: 'balance', table: 'classes' } },
    ],
  },
  {
    id: 'balance', group: 'People', title: 'Rebalance the game',
    blurb: 'Every unit, class and weapon in one table; change many at once.',
    steps: [
      { text: 'Open Balance and pick a table: characters, bosses, classes or weapons.', t: { page: 'balance' } },
      { text: 'Sort or filter, tick the rows to change, then “Change ticked rows” (e.g. all bosses +2 Defense).', t: { page: 'balance', table: 'units_npc' } },
      { text: 'Check the stats a unit will have at a level with “Average at level”.', t: { page: 'balance', table: 'units_playable' } },
      { text: 'Everything you changed is listed in My changes, each one with Undo.', t: { page: 'balance' }, spot: '#btnChanges' },
    ],
  },
  {
    id: 'love', group: 'People', title: 'Change who falls in love',
    blurb: 'Starting love, how fast it grows, and the children.',
    steps: [
      { text: 'Love & children → Love: each couple\'s starting love and how fast it grows.', t: { page: 'love', tab: 'love' } },
      { text: 'Families: who each child\'s parents are, or + New child.', t: { page: 'love', tab: 'families' }, spot: '+ New child' },
    ],
  },
  {
    id: 'enemies', group: 'World', title: 'Add enemies or reinforcements',
    blurb: 'Place units, choose when they come and how they fight.',
    steps: [
      { text: 'On Maps, pick the chapter. Right-click a cell → “Place an enemy here…” (or press E).', t: { page: 'maps' } },
      { text: 'For later waves: right-click → “Reinforcements arrive here…” and pick the turn.', t: { page: 'maps' } },
      { text: 'How they behave: Armies & AI → their army → orders and fight style.', t: { page: 'armies' } },
      { text: 'Play the chapter.', t: { page: 'maps' }, spot: '▶ Test this chapter' },
    ],
  },
  {
    id: 'map', group: 'World', title: 'Redraw a map',
    blurb: 'Paint tiles, change the size, or bring in a whole new picture.',
    steps: [
      { text: 'On Maps, pick the chapter and paint with the tile palette (fill and pick are in the tool bar).', t: { page: 'maps' } },
      { text: 'Smaller map: Map size…', t: { page: 'maps' }, spot: 'Map size' },
      { text: 'A whole new look: Map picture & tile set… imports a picture of the whole map.', t: { page: 'maps' }, spot: 'Map picture' },
      { text: 'Castles and villages: right-click → Add a castle / Add a village; drag them to move.', t: { page: 'maps' } },
    ],
  },
  {
    id: 'shops', group: 'World', title: 'Change shops, villages and the arena',
    blurb: 'What shops sell, what villages give, who fights in the arena.',
    steps: [
      { text: 'Items, shops & villages → Shops & villages: pick the chapter.', t: { page: 'items', tab: 'shops' } },
      { text: 'Arena: the seven ranks of opponents.', t: { page: 'items', tab: 'arena' } },
      { text: 'A brand-new weapon: copy one on Weapons & items and change it.', t: { page: 'items', tab: 'items' } },
    ],
  },
  {
    id: 'chapter', group: 'Story', title: 'Rewrite a chapter\'s story',
    blurb: 'Its opening scene, its title, the talks and how it is won.',
    steps: [
      { text: 'See the chapter at a glance: Events & dialogue → Chapter timeline.', t: { page: 'events', view: 'timeline' } },
      { text: 'What plays when it starts: Maps → Opening scene…', t: { page: 'maps' }, spot: 'Opening scene' },
      { text: 'Its name on the title card: Maps → Chapter title…', t: { page: 'maps' }, spot: 'Chapter title' },
      { text: 'How it\'s won and lost: Maps → ★ Win condition… and Lose conditions…', t: { page: 'maps' }, spot: '★ Win condition' },
      { text: 'Add talks, visits, turn events: + New event.', t: { page: 'events' }, spot: '+ New event' },
    ],
  },
  {
    id: 'words', group: 'Story', title: 'Reword dialogue',
    blurb: 'Find any line and change it.',
    steps: [
      { text: 'Press Ctrl+K and type a few words of the line; pick it under Dialogue.', t: { page: 'events' }, spot: '#btnSearch' },
      { text: 'Edit it in the speech bubble; the gauge shows when a line is too wide for the box.', t: { page: 'events' } },
      { text: 'Check my hack lists every message that runs too long.', t: { page: 'events' }, spot: '#btnCheck' },
    ],
  },
  {
    id: 'opening', group: 'Story', title: 'Make an opening for your hack',
    blurb: 'Your own scenes before the title screen and when a new game starts.',
    steps: [
      { text: 'Openings: choose the game\'s opening, skip it, or make your own scenes.', t: { page: 'openings' } },
      { text: 'Title screen: your logo, background and emblem.', t: { page: 'title' } },
    ],
  },
  {
    id: 'art', group: 'Art & sound', title: 'New faces, sprites and animations',
    blurb: 'Portraits, map sprites, battle frames and spells.',
    steps: [
      { text: 'Portraits: import a picture for anyone.', t: { page: 'portraits' } },
      { text: 'Map sprites: redraw a class\'s map sprite or walking frames.', t: { page: 'sprites' } },
      { text: 'Battle animations: redraw frames, change motions, spells and skill effects.', t: { page: 'battle' } },
    ],
  },
  {
    id: 'music', group: 'Art & sound', title: 'Change the music',
    blurb: 'Pick songs for maps, phases and bosses, or add your own files.',
    steps: [
      { text: 'Music → Where songs play: choose the song for each chapter, phase and boss.', t: { page: 'music', tab: 'where' } },
      { text: 'Songs & your music: add .ogg, .flac, .mp3 or .wav files (they play in the PC port).', t: { page: 'music', tab: 'songs' } },
    ],
  },
  {
    id: 'share', group: 'Share', title: 'Share your hack',
    blurb: 'Look it over, then make a patch others apply to their own ROM.',
    steps: [
      { text: 'Check my hack: fix anything it finds.', t: { page: 'start' }, spot: '#btnCheck' },
      { text: 'Play it through the chapters you changed.', t: { page: 'start' }, spot: '#btnPlay' },
      { text: 'Create IPS patch: a .ips file and a read-me with how to apply it.', t: { page: 'start' }, spot: '#btnIps' },
    ],
  },
];

export const RECIPE_GROUPS = ['Start here', 'People', 'World', 'Story', 'Art & sound', 'Share'];

globalThis.__fe4recipes = RECIPES;   // for dev/pagetour.js
