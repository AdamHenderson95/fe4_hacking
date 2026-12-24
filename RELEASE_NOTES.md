# PC port 1.2.2: units on castles placed right in the 3D map view

- Units on a castle or village now stand on its picture exactly where they are on the flat map, so a unit on top of
  a castle is centred on it as in 2D (before, it stood behind the castle and the camera's perspective pushed it
  sideways).
- Tall units (mounted units, lords) are one whole figure. They were two separate halves, and the top half could end
  up behind the castle, which made the units in front of a castle look covered.

---

# PC port 1.2.1: units easy to see in the 3D map view

- In the 3D map view, every unit is drawn in front of whatever is on the tile it stands on: the castle, village,
  trees or hill there no longer hide it. Units on a castle now stand where they really are on it (1.2 moved them all
  to the castle's front row). Things on tiles nearer the camera can still pass in front of a unit, as you'd expect.

---

# PC port 1.2: 3D map view

The map can be drawn as a lit 3D diorama, in the style of HD-2D games like Octopath Traveler.

### New
- **3D map view** (F12, or Menu → Graphics → 3D map view; experimental): hills, mountains and cliffs rise, sea and
  rivers sit low, trees, castles, villages and units stand up with shadows, and the picture gets sunlight, shimmering
  water, depth of field and glow. It is built while you play from the map the game has loaded, so it works on every
  chapter, in hacks and on edited maps. The cursor, menus, windows and movement ranges are the game's own, drawn over
  it unchanged; battles and story scenes look as usual.
- Menu settings: camera angle and distance, depth of field, glow, sunlight and shadows, and picture size
  (960×540, 1280×720, 1920×1080). The 3D picture is drawn by the processor on all its cores; choose a smaller size
  if the map slows down.

Download **FE4Port.zip** (the PC port with Builder of the Holy War 2.9).

---

# Builder of the Holy War 2.9

New chapters can have map tiles of their own.

### New
- **Give it tiles of its own** (Maps, in the note above a new chapter's map): the chapter gets its own copies of its
  template's terrain, redrawn tiles and tile set picture. From then on **Edit tile…** and **Map picture & tile
  set…** change its tiles alone, so a new chapter can look nothing like the one it copies. **Show … tiles again**
  goes back to the template's (Undo brings its own back).
- Until then a new chapter shows its template's tiles as you change them there, and a resized new chapter now
  closes off the cells outside its map the way a game chapter does.

Download **BuilderOfTheHolyWar-2.9.zip**. The PC port is still 1.1.1.

---

# Builder of the Holy War 2.8

New chapters get their own armies and arena, and play the way the chapter they copy does.

### New
- **Armies:** a new chapter has its own copies of the armies it starts with, AI programs included. Change their
  castles, names or orders on Armies & AI without touching the chapter it copies. (Chapters made with 2.5-2.7
  get them the first time the project is opened.)
- **Arena:** a new chapter has its own arena opponents (Items, shops & villages → Arena).
- **+ New army** gives the new army its own copies of the AI programs of the army it copies (before, the two
  shared them), and works in new chapters.

### Fixed
- In a new chapter, the scenes and talks it shares with the chapter it copies checked that chapter's event flags,
  which a new chapter keeps under its own number, so they took the wrong turn. A copy of chapter 8 now plays
  exactly as chapter 8, its enemies' turn included (checked in the emulator frame by frame).
- A new chapter's opening set up the AI for the template's deploy list instead of its own copy.
- A new army with castles could fail to build when the bank its record went into was nearly full.
- The Armies & AI page showed a stray "null" under an enemy army's castles.
- A chapter's events that no longer fit in their own bank failed to build ("opcode 02 takes … bytes"); they now go
  to the free banks at an address where the game's event code can still keep its working values.

Download **BuilderOfTheHolyWar-2.8.zip**. The PC port is still 1.1.1.

---

# Builder of the Holy War 2.7

New chapters become their own.

### New
- **Castles and villages:** a new chapter has its own. Move, add or remove them on its map without touching the
  chapter it copies. (Projects made with 2.5 or 2.6 get them the first time they're opened.)
- **Scenes:** on Events, a scene or message a new chapter still shares with the chapter it copies says so, with
  **Make it this chapter's own**: the chapter gets its own copy, and its words can then change on their own.
  Changing a new chapter's opening on Maps makes its own copy by itself.

### Fixed
- A game saved inside a new chapter made the title screen hang. Saves in new chapters now show the chapter's name
  in the save list and load back into the chapter.
- Deleting a new chapter gives back the scenes and messages it had made its own.
- **Check my hack** no longer warns about game text copied unchanged, and counts lines the way the game shows
  them: the box scrolls after each wait, so only more than three lines before a wait is a problem.

Download **BuilderOfTheHolyWar-2.7.zip**. The PC port is still 1.1.1.

---

# Builder of the Holy War 2.6

New chapters get their own title card and name.

### New
- **Chapter title…** on a new chapter's map makes its own title card, drawn in the game's style like the other
  chapters' (without the "Chapter N" line, which belongs to the game's chapters).
- The save screen shows a new chapter's own name (the name you gave it, or its title).

### Fixed
- With a custom title card on the Prologue, a new chapter showed the wrong letters on its card.

Download **BuilderOfTheHolyWar-2.6.zip**. The PC port is still 1.1.1.

---

# Builder of the Holy War 2.5

New chapters.

### New
- **New chapters:** **Chapters…** (on Events, on Maps, or in Ctrl+K) shows the order the chapters are played in
  and adds up to 6 new ones. Each starts as a copy of one of chapters 6-10 and goes after the chapter you choose
  (6-10 or another new one), before the Final Chapter. It has its own events, map, units and songs: paint it,
  place units, add events and test it like any other chapter. Its castles, villages, armies, scenes, map tiles and
  title card are those of the chapter it copies.
- New classes are now checked on screen too: a new class's name and stats on the status screen, and its own
  battle look in a real battle.

Download **BuilderOfTheHolyWar-2.5.zip**. The PC port is still 1.1.1.

---

# Builder of the Holy War 2.4 and PC port 1.1.1

New classes, and enemy stats you can see.

### New
- **New classes:** **+ New class** on the Classes page adds a class (up to 8, numbers 72-79). It starts as a
  copy of one of the game's classes, with its stats, growths, weapon ranks, skills, map sprite, battle looks and
  the way the game treats it (mounted, flying, armored, how the computer plays it). Give it its own name and
  change anything afterwards.
- **Enemy stats:** generic soldiers' stats come from their class and level (the class base plus the growth ×
  the level ÷ 100). Balance > Enemies now shows HP, Str, Mag, Skl, Spd, Def and Res for every enemy, the Classes
  page shows what a soldier of the class has at any level, and the unit card on Maps shows them too.

### PC port 1.1.1
- Select's growth rates on the status screen read the class the way the game does, so soldiers in a class a
  hack added show the right growths.

Download **BuilderOfTheHolyWar-2.4.zip** and **FE4Port-1.1.1.zip** (it carries the same editor in `fe4kit`).

---

# Builder of the Holy War 2.3.1

- **Units a problem points at are outlined in red on Maps** (the problem is in their tooltip too).
- **Short help** (⋯ menu, on by default): long help paragraphs show their first sentence and a **more** link;
  turn it off to see them in full.

Download **BuilderOfTheHolyWar-2.3.1.zip**. The PC port is still 1.1.

---

# Builder of the Holy War 2.3

The editor tells you what's wrong where it is, and lets you play from where you are.

### New
- **Problems where they are:** Check my hack now runs by itself a few seconds after you stop editing. What it
  finds shows as a count next to the page in the sidebar, a **⚠** button in the top bar, and a strip at the top
  of the page (only the chapter on screen, on pages with chapters) with **Show** on each.
- **Play from where you are:** **▶ Play this chapter** on Events (like ▶ Test this chapter on Maps) and
  **▶ Watch it in the game** on Openings.
- **Empty panes help:** Characters, Classes, Items, Events, Armies and Portraits show what the page is for, what
  you opened there lately and the goals that start there, until you pick something.
- **A look around:** five short cards the first time Start opens; **Show me around** plays them again.

Download **BuilderOfTheHolyWar-2.3.zip**. The PC port is still 1.1.

---

# Builder of the Holy War 2.2

Start from what you want to make.

### New
- **Start** is the first page of a project: "What do you want to make?" Pick a goal (your first hack in
  10 minutes, add a character who joins later, change a boss, make a class stronger, rebalance the game,
  add enemies, redraw a map, rewrite a chapter's story, make an opening, share your hack…) and a checklist
  opens beside the page. **Go there** takes you to each step and highlights the button to press. Start also
  lists the last places you opened and how many changes your hack has.
- **The sidebar is grouped** as People, World, Story and Art & sound. Project & settings moved under the
  project's name; Save is hidden while the editor saves by itself.
- **Balance** (under People): characters, bosses & NPCs, enemies, classes and weapons in sortable, filterable
  tables. Edit any cell, see each character's **average stats at a level**, or tick rows and change them all
  at once (add, take away, %, set), e.g. every enemy +2 levels or prices −20%. One undo step per change.
- Goals are in Ctrl+K search too.

Download **BuilderOfTheHolyWar-2.2.zip**. The PC port is still 1.1.

---

# Builder of the Holy War 2.1

Easier to get around and harder to lose work.

### New
- **Search everything** (Ctrl+K, or the box at the top): characters, classes, items, skills, chapters (their
  map, events and armies), armies, songs, any line of dialogue, every page and every action. Type a few letters
  and press Enter.
- **Names open their editor:** a character's class and items, the characters who start with an item and the
  events that give one. **Back / Forward** (Alt+← / Alt+→) step through what you opened, and the top bar says
  where you are (*Characters › Sigurd*).
- **My changes** (top bar): everything your project changes from the game as it comes, page by page
  (*Sigurd: Strength 4 → 12*, *Chapter 1 map: 2 tiles changed*, each message, each picture), with **Show** and
  **Undo** on each one. Ctrl+Z brings an undone change back.
- **Saves by itself** a moment after each change ("All changes saved" at the top; ⋯ turns it off), and keeps
  **earlier versions**: a version every five minutes or so in the project's `.history` folder (the last 40).
  **Go back to this** in My changes restores one, keeping how it is now as a version too.
- **Plain words:** the four event conditions the editor didn't know are named (*Sigurd goes into Chalphy*,
  *someone wins at the arena of …*, *Quan is beaten (dies or leaves the battle)*, *fights … up close*), armies
  are named instead of numbered (army relations too: *… and … are enemies*), and unnamed speakers show as
  "Someone". Game IDs, event bytes and message codes are hidden unless you turn on **⋯ → Advanced view**.

Download **BuilderOfTheHolyWar-2.1.zip**. The PC port is still 1.1.

---

# FE4 PC Port 1.1 and Builder of the Holy War 2.0

### PC port 1.1
- **Growth rates on the status screen:** press **Select** on a unit's status screen and its numbers become the
  unit's growth rates, in the game's own lettering (with a %, HP included, the heading reads "Growth Rates").
  L / R go through your units with them still showing; Select again brings the numbers back. Children show
  what they inherited, generic soldiers their class's growths. Menu > Enhancements > Status screen turns it off.
- The port's `fe4kit` folder has Builder of the Holy War 2.0.

### Builder of the Holy War 2.0
- **Openings** (new page): what plays **before the title screen** and **when a new game starts** can now be the
  game's, skipped, or **your own scenes**. A scene is a picture (screen-sized, or wide or tall to pan across)
  with an optional layer in front of it, captions that fade in and out, sprites that animate and move across
  the screen, a song, fades, and camera moves (a pan from one place to another, or a drift for skies and
  clouds). **▶ Play** previews a scene in the editor. For a new game the Jugdral chronology can be left out too.
  Start skips to the end in the game, as in the original.
- How it works: the build adds a small scene player to your ROM that runs from the game's own state machine
  (ROM_MAP "Custom openings").

Download **FE4Port-1.1.zip** (replace your FE4Port folder's files; saves, settings, mods and music stay) and/or
**BuilderOfTheHolyWar-2.0.zip**.

---

# Builder of the Holy War 1.9

### New
- **The opening's story pictures** now cover the layers around the paintings too (Title screen page, grouped by
  scene): the devil's fire's red clouds, the tower's cliff and dark clouds, and the last scene's seal and sky.
  The seal can have up to 194 colours. The sky and the red clouds repeat as they scroll, so make their edges
  meet.

### Not replaceable
- The burst of light and its sun ring, the rays and streaks, and the holy dragon's golden burst: the game makes
  their colours as they play (cycling and fading), so a new picture would not keep its colours. The flames,
  weapons and sparks are sprites.

# Builder of the Holy War 1.8

### New
- **The opening's story pictures** (Title screen page): replace the main painting of four scenes of the opening:
  the devil's fire, the tower, the devil and the holy dragon. **Download PNG** gives each painting to paint over.
  **Replace with a picture…** fits yours and reduces it to the colours and tiles the scene allows. Transparent
  parts show the scene's other layers (fire, clouds, light, the flames and sparks), which stay the game's.

# Builder of the Holy War 1.7

### New
- **The opening's captions** (Title screen page): the line of words under each of the 13 story pictures in the
  opening ("In an age beyond living memory…"). Project Naga drew these as pictures, so the editor draws new ones
  in the same style from the words you type, with a choice of font and size. The new caption is centred under
  its picture in the game.

# Builder of the Holy War 1.6

### New
- **World map narration**: the story told over the map of Jugdral before each chapter's title can now be
  edited. For the Prologue, that's the history of Grannvale a new game opens with. It's listed at the top of each
  chapter's timeline (Events & dialogue > Chapter timeline); **Edit** opens a box like any other message.
  Projects made with older versions pick up the narration the first time 1.6 opens them, and nothing else
  changes.

# Builder of the Holy War 1.5

### New
- **Chapter timeline** (Events & dialogue, the button under the chapter list; also **Timeline** on the Maps
  page): a chapter's whole story in order. It starts with the opening, then each turn's events, then what
  happens when a castle is taken, someone reaches a place, talks, fights or dies, or visits a village. It ends
  with how the chapter is won and lost. Each entry says in plain words who talks, which units come onto the
  map, who joins your army, what is given, and whether it wins or loses the chapter. **Open** jumps to that
  event to change it.

# Builder of the Holy War 1.4

Chapters can now be lost as well as won, and **Check my hack** looks the whole project over for mistakes
before you test. The PC port is unchanged (1.0.1).

### New
- **Lose conditions** (Maps page, next to Win condition, and on the right-click menu): the game is lost when
  someone the player must protect is defeated, or when an enemy takes a castle the player must hold. Pick who
  speaks and what they say; the music fades, the message shows and the Game Over screen follows, as when
  Sigurd falls. The card also shows the rules the game always has (your leader falls, an enemy takes your
  base castle) and lets you remove the ones you added.
- **Check my hack** (under Save): lists problems in every chapter, each with **Show** to go straight there.
  It finds:
  - units placed outside the map, or two units of one group on the same cell;
  - soldiers whose class can't use their weapons, or can't move where they stand;
  - chapters nothing wins, or win conditions that could end a chapter early;
  - messages too wide or too long for the text box;
  - added characters without a name;
  - when room is running out for new scenes or units.
  It can also try a full build. The game's own oddities aren't reported, only your changes.

### Fixed
- Messages longer than three lines ran on in the same box after the button press; they now start a fresh
  box, as the game's own text does. Conversations that go back to the first speaker now clear that speaker's
  box first. This affects talks, recruit events, opening scenes and arriving characters' conversations.
- In messages you write, a new line now starts a new line in the box.

# Builder of the Holy War 1.3.1

A full test pass of the editor (every page, every chapter, the map cards, builds on Linux and Windows, the
new 1.3 features in the game) and the fixes it led to.

### Fixed
- Unnamed enemy commanders (Kinbaith, Gandolf, Elliot…) showed as "unit" in win conditions and event
  descriptions; they now show their names.
- **Place a unit** no longer copies a nearby boss's class and weapons as the starting choice: it starts from
  the nearest ordinary soldier.
- The right-click menu no longer offers "Taking this castle wins the chapter" on a castle you already hold.

### New for people working on the editor
- `dev/selftest.py` and `dev/pagetour.js`: an automatic check of the editor (see "Also included" in the
  manual).

# Builder of the Holy War 1.3

Making story events easier: characters who come onto the map during a chapter, more ways to win a chapter, and
chapters where your army starts without a castle. The PC port is unchanged (1.0.1).

### New
- **A character arrives here:** right-click an empty cell on the Maps page. Pick who arrives and whether
  they **join your army at once** (as Azel and Lex do in the Prologue) or **arrive in another army**, enemy or
  neutral (as Dew does), optionally to be recruited by talking to them. They **walk in** from a cell you pick
  or **appear** on the spot, **when** the opening scene ends, a turn starts, someone reaches an area or a
  castle is taken. A short conversation over the map can follow.
- **More win conditions** in **★ Win condition**:
  - **Boss:** the chapter ends when someone you pick is defeated.
  - **Rout:** the chapter ends when every unit of the armies you tick is gone.
  - **Defend:** survive until a turn starts (the "survive" choice from 1.2, under a clearer name).
  - **Seize** a castle, as before.
- **Chapters without a castle:** on the Armies & AI page, untick all your army's castles and the chapter
  starts with your units in the field. The page explains what that means.

### Fixed
- A colon (`:`) in event text no longer stops the card with "no FE4 text code".

### Good to know
- Rout is checked as each army's phase starts, so the chapter ends at the start of the next phase after the
  last unit falls. An army with no one on the map yet counts as gone: don't tick armies that arrive later,
  or your allies.
- Boss can only pick characters used by one unit on the map. Most soldiers share theirs with others.
- Defend can't make losing a castle a game over yet.
- Without a castle there are no shops, arena or retreating until your army takes one, and characters who
  join have no home castle. Tested in the Prologue.

Download **BuilderOfTheHolyWar-1.3.zip** and replace your old editor folder's files with it; your projects
keep working.

# Builder of the Holy War 1.2

Everything a brand-new chapter needs. Most of it is on the **Maps** page: in the buttons above the map and in
the right-click menu. Every change is one Ctrl+Z. The PC port is unchanged (1.0.1).

### New
- **★ Win condition:** the chapter ends when you take a castle you pick, or when a turn starts ("survive
  until turn 8"). The chapter's own ending scene, the Save Game screen and the next chapter follow as before.
  The winning castle shows a ★ on the map.
- **Chapter title:** type a new title and the editor draws the title card in the game's style (light letters
  with a black outline), with a preview of the card. Pick the font, size and width. The chapter's name in the
  game's text and in the editor's chapter list changes too.
- **Opening scene:** build what plays when the chapter starts from simple steps: music, camera, units
  arrive, a conversation over the map, a pause, fade the music. Replace the game's opening (its map set-up is
  always kept) or keep it and play your steps after it.
- **Add and remove castles and villages:** right-click an empty cell to add one, or right-click one to
  remove it. A new one can copy the map tiles of one of the chapter's own castles or villages; a castle gets a
  name and the army that holds it, a village its gold. Removing one keeps the numbering in order and updates
  the events, armies and enemy orders that point at the others. Up to 16 per chapter.
- **New first-generation characters:** **+ New character** on the Characters page. The game has 24
  character places and all are used, so a new character takes the place of someone your story leaves out
  (their love and children rules come with it). It can start in Sigurd's army instead of them.
- **New armies:** **+ New army** on the Armies & AI page adds an army to the chapter in its next free slot,
  with its own phase, working like an army you pick (its side, allies and enemies, and AI orders).

### Fixed
- New data the build puts in free space never starts at an address ending in `0000`, which the game reads
  as "nothing" in places.
- Map cards close when you go to another page, and Esc closes any card even before you click in it.

### Good to know
- A new character's name can show blank in unit lists that have no room left for drawn names (new
  children have the same limit).
- A new army shares the AI orders of the army it copies: changing one changes both.
- Win conditions are "take a castle" and "survive until a turn" for now. Chapter 2's ending is part of its
  story sequence and can't be changed.

The guide **Your first chapter** walks through making a chapter with all of this.

Download **BuilderOfTheHolyWar-1.2.zip** and replace your old editor folder's files with it; your projects
are kept.

---

# Builder of the Holy War 1.1

Placing units and making events on a map now happen right on the **Maps** page, in small pop-up cards.
The PC port is unchanged (1.0.1).

- **Right-click anything on the map** for what you can do there. Each choice opens one card with the
  values filled in from the nearest enemy; Enter confirms, Esc closes, and everything is one Ctrl+Z.
- **Place enemies and allies:** class, level, up to three weapons or items (the ones the class can use are
  listed first, and a class change picks one it can use), the name shown on the map, or a named character;
  their army, what they do (the army's AI programs in words), army leader, and when they arrive.
  Double-click an empty spot, or point and press E, for the same card.
- **Reinforcements:** "Reinforcements arrive here…" makes a new group that comes in at the start of a turn
  or when someone reaches an area you pick on the map. More units can join the group later.
- **Shared soldiers:** many enemies share one record. Changing one asks whether to change just that one
  (it gets its own copy) or all of them, and lists where the others are.
- **Events from the map:** talks, recruiting by talking, battle and death quotes from a unit; area,
  village and start-of-turn events from the ground. Type the words in the card (they are wrapped to the
  game's text box) or write them later on the Events page.
- **Copy, paste, duplicate and remove units** (Ctrl+C, Ctrl+V, Ctrl+D, Delete). Drag across the map to
  select several; dragging one of them moves them all. Pasting into another chapter asks for the army and
  when they arrive.
- **Danger zones:** where an enemy can move (red) and hit (orange), for one unit or all of them, using the
  game's own terrain costs.
- **▶ Test this chapter** builds your game and opens the PC port with New Game going straight to the
  chapter on screen. For chapters 1-5, press A through the earlier chapters' opening scenes and save at each
  Save Game screen.
- **More room:** up to 70 new groups of units (deploy lists 58-127) and about 100 new kinds of unit
  (was about 30).
- **Fix:** steps added to an event on the Events page (give an item, raise a stat, units arrive) now go
  into the event's scene. Before, they were written after the event's action, where the game runs them on
  every event check. Events that still have such steps show a warning: remove the extra steps and add them
  again.

Download **BuilderOfTheHolyWar-1.1.zip** and replace your old editor folder's files with it; your projects
are kept. The PC port's zip still has editor 1.0 in its `fe4kit` folder: replace those files with this
zip's to use 1.1 from there.

---

# FE4 PC Port 1.0.1

A fix release for the PC port's widescreen. The editor (Builder of the Holy War) is unchanged at 1.0.

- **Units in the extra area:** the map now shows every unit in the widescreen area at the sides, enemies
  included. Before, the game only drew units inside the original 4:3 area.
- **No more black sides on some maps:** on chapters whose maps carry area flags (chapters 2–5 and 7–11),
  the widescreen area could turn black, partly or completely. The map is now drawn there as everywhere else.
- **Battles:** when the battle camera pans past the end of the background art, the art now continues as its
  mirror image instead of a black edge.

Download **FE4Port-1.0.1.zip** and replace your old FE4Port folder's files with it (your saves, settings,
mods and music stay where they are). The first start translates the game again, which takes a few seconds.

---

# FE4 PC Port 1.0 and Builder of the Holy War 1.0

The first public release of a native PC port of *Fire Emblem: Genealogy of the
Holy War* and of an editor for making hacks and new games on it. Both run from
**your own ROM** (the Project Naga English translation is recommended) and
contain nothing from the game.

## Downloads

- **FE4Port-1.0.zip**: the PC port, with the editor included in its `fe4kit`
  folder. Unzip it, put your ROM next to `FE4.exe` and run it.
  `START HERE.txt` explains the rest.
- **BuilderOfTheHolyWar-1.0.zip**: the editor on its own, with the
  command-line kit (Python source) and the full manual.

64-bit Windows. The programs aren't signed yet, so Windows may show
"Windows protected your PC": click **More info**, then **Run anyway**.

## FE4 PC Port

- Runs the game as a native program: the game's code is translated to C on the
  first launch, which takes a few seconds.
- Widescreen (400 × 224, more of the map without stretching), fullscreen,
  window sizes, square or TV-shaped pixels.
- Fast-forward with music at normal speed, and automatic speed-ups for text,
  battles and enemy turns.
- 9 save-state slots. The game's own saves use the emulator `.srm` format.
- Keyboard and gamepad (Xbox, PlayStation, Switch), with every button
  remappable.
- Unit stats (Mt / Hit / AS / Avo) in the map's unit box.
- Rank tracker (F9): turns, level-ups and deaths, with the grade each would
  give.
- Love tracker (F10): every couple's love points, with an optional pop-up
  whenever they go up.
- Cheats: restore HP, gold, EXP.
- Mods folder (.ips / .bps, with load order). Each set of mods keeps its own
  saves.
- Randomizer built in (F1 > Mods > Randomizer).
- Custom music: drop OGG / FLAC / MP3 / WAV / MSU-1 files in the music folder.

## Builder of the Holy War

- Edits characters, classes, items, shops, villages and the arena.
- Skills: new skills with their own effects, menu icons and status-page
  entries.
- Love, children and generation 2, including new children.
- Maps: paint them; resize them up to 64 × 64; redraw tiles; give a chapter a
  whole new tile set, or draw a whole map as one picture.
- Castles and villages, armies and AI, including formations and fight styles.
- Events and dialogue: a conversation editor, new talk / turn / visit / area
  events.
- Portraits, map sprites, walking pictures, battle animations, spell effects,
  skill animations and map battles.
- Music: where songs play, your own music files, and MSU-1 for emulators.
- Title screen: your own background, logo and emblem.
- Builds a patched ROM or an `.ips` patch with a read-me, and has a Test play
  button that opens the hack in the PC port.

## Known limits

- Windows only for now. The port builds on Linux from source
  (`port/BUILDING.md`).
- The game has 12 chapters, and new chapters can't be added yet.
- Maps can be at most 64 × 64.

## License

MIT for this project's code; third-party parts keep their licenses
(`licenses` folders). Fire Emblem is a trademark of Nintendo / Intelligent
Systems. This is a fan project, not affiliated with or endorsed by them.
