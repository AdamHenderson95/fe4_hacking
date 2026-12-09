# fe4kit: FE4 hacking toolkit (Project Naga ROM)

**Builder of the Holy War 2.9** (1.0 was the first public release; test
builds were numbered up to v57, and the "kit vNN" notes below refer to those).
1.1 added right-click cards on the Maps page for placing units, reinforcements
and events, danger zones, and testing a chapter in the PC port. 1.2 adds what
a whole new chapter needs: its win condition, title card, opening scene,
castles and villages, new armies and new first-generation characters. 1.3
adds characters who arrive during a chapter (as Azel and Lex do), more win
conditions (defeat a boss, rout armies) and chapters where your army starts
without a castle. 1.4 adds lose conditions and **Check my hack**, which looks
the whole project over for mistakes. 1.5 adds the **chapter timeline**: a
chapter's story in order, from its opening to how it ends. 1.6 makes the
world-map narration before each chapter editable, 1.7 the captions of the
opening's story pictures, 1.8 the pictures themselves and 1.9 the layers
around them (clouds, the cliff, the sky, the seal). 2.0 adds **Openings**:
your own scenes (pictures, a layer in front, captions, moving sprites, music
and camera moves) before the title screen and when a new game starts, or
skipping them. 2.1 makes the editor easier to get around: **search
everything** with Ctrl+K, names that open their own editor, Back and Forward,
**My changes** (everything you changed from the game, each one undoable),
saving by itself with earlier versions kept, and plain words in place of the
game's codes (an **Advanced view** shows them again). 2.2 opens on **Start**:
"What do you want to make?", with guided goals that take you to each place in
turn (your first hack in 10 minutes, a new character, a boss, a class, enemies,
a map, a chapter's story…); the pages are grouped as People, World, Story and
Art & sound; and **Balance** puts every character, boss, enemy, class and
weapon in sortable tables where you change many rows at once. 2.3 looks the
hack over by itself as you work and shows what it finds where it is (a count
on the sidebar, a strip on the page), adds ▶ Play this chapter on Events and
▶ Watch it in the game on Openings, fills empty panes with goals and the last
things you opened, and shows new users around once. 2.4 adds **new classes**
(up to 8, each starting as a copy of one of the game's) and shows what every
enemy's stats will be, worked out the way the game does it. 2.5 adds **new
chapters** (up to 6, played in the second generation before the Final
Chapter); 2.6 gives them their own title card and save-screen name, 2.7
their own castles and villages, scenes when you want them, and working saves,
2.8 their own armies (with their AI) and arena, and 2.9 map tiles of their own. Free software
under the MIT license (`licenses/`).

Make hacks and randomized games of Fire Emblem: Genealogy of the Holy War
(the Project Naga translation). You need your own copy of the ROM; the tools
read everything out of it and never ship any of the game.

## Builder of the Holy War, the editor (Windows)

Run **`BuilderOfTheHolyWar.exe`**. Nothing to install. It opens **Builder of
the Holy War** in its own window (it uses the Edge browser that comes with
Windows, in app mode; if Edge isn't there it uses Chrome, or opens in your
default browser). The editor runs on your PC only: nothing is sent anywhere.
(Up to kit v15 the editor was called FE4 Studio and the program FE4KitEditor.exe.)

1. **Project & settings** (click the project name under the title; it is
   the first page while no project is open): **Choose your ROM…**, then
   **New project…** picks a folder and a name; the editor reads the whole
   game into that project folder. Open an existing project with **Open a
   project folder…** or from **Recent**. The build options are here too.
   With a project open the editor starts on **Start** (see *Getting around*).
2. **Characters** shows every unit as a portrait (read from your ROM). Pick
   one to open their sheet, laid out like the game's status screen
   (**+ New character** adds a first-generation character, 1.2: see "Adding
   new things"):
   - name, class, level, gender, leadership stars and gold;
   - **Fighting skill**: each stat's total (the class base plus the unit's
     own value) with a bar, the unit's own value and its growth;
   - **Holy blood**: minor or major for each of the 13 bloodlines;
   - **Items** (it warns when two units are given the same item),
     **Skills** (click to give or take away), **Love** partners and the
     game IDs.
   - **Children** have their own sheet: the parent, who passes on the holy
     weapon, how much of the parents' growths and stats they inherit, and
     the skills they can inherit.
3. **Love & children**: a check at the top says whether children, love and
   inheritance build (after every change).
   - **Love**: one table per generation, women down and men across. Each
     square shows the love a couple gains per turn near each other and where
     they start (500 makes them lovers); × means never. Click a square to
     change it, or a name to set a whole row or column.
   - **Families**: each parent with the children tied to them (born to that
     parent and whoever they marry). Change a child's parent here; click a
     child to open them on the Characters page for inheritance, stand-in
     and skills.
     **+ New child** adds a brand-new child: name (up to 7 tiles wide),
     class, level, parent, the chapter they join (6–11), which parent's holy
     blood they get, a stand-in and a portrait to borrow (a name like "Lex"
     or a portrait number). The name takes one of the 6 free name slots, and
     the child joins at the start of that chapter. New children show a
     **new** tag and can be deleted (the newest first). See "New children"
     below for their limits (one extra child fits the save).
   - **Inheritance rules**: children's gold and the highest stat they can
     inherit.
4. **Classes**: bases, growths, weapon ranks, movement, flying and class
   skills, with the units that use each class, and what a generic soldier of
   the class has at any level. **+ New class** adds a class (2.4, see Adding
   new things).
5. **Skills**: FE4's own skills and new ones, with a line at the top that
   says whether the skills build (checked after every change).
   - FE4's skills: who has them (units, classes, the items that give them)
     and, for Wrath, Charm, Miracle, Renewal, Astra, Luna and Sol, their
     numbers (Astra, Luna and Sol can also work with any weapon).
   - **+ New skill** adds one: a stat bonus, battle bonuses (Atk, Def, Hit,
     Avoid, Crit, attack speed, for the unit or against the foe, always or
     only when attacking, attacked, at low HP, at full HP, or as an aura for
     nearby allies), or an effect from later games (Aether, Ignis, Colossus,
     Vengeance, Deadeye, Lethality, Sure Strike, Great Shield, Aegis, Pray,
     Counter, Galeforce, Lifetaker) with its rate and power.
   - Give a new skill to units and classes, and set its icon, type and help
     text for the map menu's Skills list. Renaming or deleting a skill
     updates every unit, class and item that has it.
6. **Maps**: each chapter's map drawn with the game's own tiles, with its
   castles, villages and units on top.
   - **Paint** (B): pick a tile in the **Tiles** panel and paint. Drag across
     several tiles in the panel to paint them as a block (a house, a castle
     wall). Right-click (or Alt+click) on the map picks the tile under the
     pointer. The **terrain** list in the Tiles panel shows only the tiles of
     one terrain (all the forest tiles, all the water tiles…).
   - **Fill** (G) fills the area of the same tile that you click.
   - **Pick** (I): click to pick one tile, or drag over the map to copy a
     block of tiles and paint it elsewhere.
   - **Select** (V): click a castle, village or unit to see it and change
     its position, AI orders or village gold; drag it to move it. Clicking
     the ground shows its terrain.
   - **Right-click anything** on the map (1.1) for what you can do there.
     Each choice opens one small card with sensible values already filled in;
     **Enter** confirms and **Esc** closes.
     - **Place an enemy here…** (or double-click an empty spot, or point and
       press **E**): a soldier by class, level, up to three weapons or items
       and the name shown on the map, or a named character; its army, what it
       does (the army's AI programs in words), army leader, and when it
       arrives. The card starts as a copy of the nearest enemy, offers the
       weapons the class can use first, and says when a spot is taken or the
       class can't stand there. A soldier with the same class, level, weapons
       and name as one already in the game reuses it; otherwise the editor
       makes a new kind of unit (about 100 fit).
     - **Reinforcements arrive here…**: the same card, arriving as a new group
       at the start of a turn (2 and on; they appear as your phase starts and
       move in their army's phase) or when someone reaches an area you pick
       on the map. Later units can join that group from the **Arrives** list.
     - **Edit unit…** (or double-click it): many soldiers share one kind of
       unit. When you change the class, level, weapons or name of one of them
       the card lists the others and asks: **just this one** (it gets its own
       copy) or **all of them**.
     - Events from the map: **Talk event**, **Recruit by talking** (the second
       unit joins your army), **Battle quote** and **Death quote** on a unit;
       **Event when someone reaches here**, **Village visit event** and
       **Message at the start of a turn** on the ground. Type the words in the
       card (they are wrapped to the game's text box), or leave them for the
       Events page.
     - **Copy** (Ctrl+C), **Paste** (Ctrl+V where the pointer is, or
       right-click a spot), **Duplicate** (Ctrl+D) and **Remove** (Delete).
       Drag across the map to select several units, Ctrl+click to add or take
       one away, Ctrl+A for all; dragging one of a selection moves them all.
       Pasting into another chapter asks for the army and when they arrive.
     - **Danger zones**: where an enemy can move (red) and hit (orange), for
       one unit or all of them (the **Danger zones** button in the Units
       panel). Movement follows the game's own terrain costs per movement type
       (roads count half); units in the way and skills aren't counted, so it's
       a guide.
     - **Add a castle here…** / **Add a village here…** on an empty cell, and
       **Remove this castle/village** on one (1.2; also in the castle's
       panel). A new castle gets a name from the game's list and an army that
       holds it; either kind can copy the map tiles of one of the chapter's
       own castles or villages so it looks right at once. Up to 16 per
       chapter. They are numbered without gaps, so removing one that isn't
       the last gives the last one its number, and that one's events, army
       and enemy orders follow. The removed one's own events stop playing.
     - **A character arrives here…** (1.3) on an empty cell: someone comes
       onto the map during the chapter and ends up on that cell.
       - **Joins your army at once** (as Azel and Lex do in the Prologue):
         they are yours from that moment, and their home castle is your
         army's first castle (none in a chapter without one).
       - **Arrives in another army** (enemy or neutral, as Dew does): pick
         the army and what its units do. "Can be recruited by talking to
         them" also adds a Recruit-by-talking event for the person you pick.
       - **Walks in** from a cell you pick (the nearest map edge to start
         with) or **appears** on the spot.
       - **When**: at the end of the opening scene, as a turn starts, when
         someone reaches an area you pick, or when a castle is taken.
       - An optional conversation over the map follows (two people, `2:` at
         the start of the second person's lines).
     - Everything is one undo step (Ctrl+Z).
   - **★ Win condition…** (1.2, also on the right-click menu and a castle's
     panel). The chapter's own ending scene still plays, then the Save Game
     screen and the next chapter. Chapter 2 ends through its story sequence
     and can't be changed here. The chapter ends when:
     - **Seize**: you take a castle you pick. Its label shows ★.
     - **Boss** (1.3): someone you pick is defeated, by anyone. Only
       characters used by one unit on the map can be picked (most soldiers
       share theirs).
     - **Rout** (1.3): every unit of the armies you tick is gone. It is
       checked as each army's phase starts, so the chapter ends at the next
       phase after the last one falls. An army with no one on the map yet
       counts as gone: leave out armies that arrive later, and allies.
       The game has no rout condition; the editor adds one when a chapter
       uses it (it takes the place of event condition $03, which no chapter
       uses).
     - **Defend** (survive until turn N): the chapter ends as your phase of
       that turn begins.
   - **Lose conditions…** (1.4, also on the right-click menu). The game
     always ends when your leader (Sigurd, then Seliph) falls or an enemy
     takes your base castle (the chapter's first castle). Add more:
     - **Someone is defeated**: a unit the player must protect (one of
       yours, an ally or a guest).
     - **An enemy takes a castle**: a castle the player must hold.
     - Choose who speaks and what they say (a new line in the message starts
       a new line in the box). The music fades, the message shows over the
       map and the Game Over screen follows, as when Sigurd falls.
     - The card lists the chapter's lose conditions; **Remove** takes one out.
   - **Chapter title…** (1.2): the title card shown as the chapter starts
     ("Prologue / Birth of a Crusader") is a picture Project Naga drew. Type a
     new title (up to 30 letters); the editor draws it in a font from your
     computer styled like the game's (light letters with a black outline) and
     shows the card as the game will. Font, size and width can be changed.
     The title is also written into the game's text (the chapter name the
     save screen and the end-of-game record show). The chapter list on the
     Maps page shows it too.
   - **Opening scene…** (1.2): what plays when the chapter starts, as steps:
     **Music**, **Camera** (the cell to look at), **Units arrive** (a group
     of units, as the Maps page shows them), **Conversation** (two people,
     their portraits over the map: one line each, `2:` at the start of the
     second person's lines), **Pause** and **Fade music**. Either the steps
     *are* the opening (the game's own story animations are left out; its
     map set-up is always kept), or the game's opening plays and then your
     steps. Keep the game's "Units arrive" steps, or its enemies never
     appear.
   - **▶ Test this chapter** builds the game and opens the PC port with New
     Game going straight to the chapter on screen (see "Testing a chapter"
     below for how each chapter is reached).
   - The terrain comes with the tile: painting water makes the cell water
     for the game too. **Show → Terrain** colours the map by terrain; the
     status line under the map names the terrain under the pointer.
   - **Edit tile…** (on the Tiles panel, or for the cell you clicked) shows a
     tile large with how many cells use it.
     - **Terrain in this chapter** changes what the game thinks the tile is
       (make a decorative tile a forest, a wall passable…), for every tile.
     - **Replace drawing…** redraws one of the chapter's own tiles (0–255)
       from a picture: 16 × 16 pixels, or bigger pixel art (2× to 8×), or any
       picture (it is shrunk). Colours become the nearest of the chapter's map
       palettes. Each 8 × 8 quarter that isn't already in the chapter needs
       a free 8 × 8 tile: the chapter's own (3–22 of them), then a pool of 25
       shared by all chapters and handed out from the Prologue on (the dialog
       says how many are left). Drawings that reuse the map's own grass, water
       or walls fit best. Redrawing a tile the map doesn't use frees
       its quarters. Tiles 256–1023 are shared by every chapter and can't be
       redrawn.
   - **Map size…** (kit v57) sets how much of the 64 × 64 layout the chapter
     uses: any width from 16 and height from 14 (one screen) up to 64, at any
     place in the layout. The camera and the cursor stop at its edges, and the
     cells outside get a tile no unit can enter. The dialog lists castles,
     villages and units left outside: move them in, because an army whose
     goal lies outside finds no way there and the game stops. The rest of
     the layout is kept, so a map can grow again. (The Prologue is 64 × 32 in
     the game.) Bigger than 64 × 64 isn't possible: the game's map memory and
     movement grids are 64 cells wide.
   - **Map picture & tile set…** (kit v55) gives a chapter a whole new look:
     - **Draw the whole map**: **Download map picture** saves the map as one
       1024 × 1024 picture (16 pixels a cell). Paint over it, or draw a new
       map from scratch in any program, and **Import a map picture…**: the
       editor makes the chapter's own set of tiles from it and places them.
       A map can have up to 989 different 16 × 16 tiles and 639 different
       8 × 8 pieces (a map built from 16 × 16 tiles, the way FE4's own are,
       stays far under that); where a picture has more, the pieces that
       matter least are shown with the most alike ones instead. Each cell's
       terrain comes **from the tile in the same place now**, or **from the
       game's tile it looks most like** (draw a forest and it is a forest);
       change any tile's terrain afterwards with **Edit tile…**.
     - **The tile set**: all 1024 tiles of the chapter as one 512 × 512
       picture (32 to a row). Redraw any of them and import it; the map keeps
       its tile numbers. With a set of its own, **Edit tile…** can redraw any
       of the 1024 tiles.
     - Any colours: they become 5 palettes of 15 (pure black is free). A
       picture in the game's own colours keeps them exactly, and its water
       keeps animating.
     - About 35 tiles are ones the game itself puts on the map during play (a
       village as raiders damage and destroy it, castle and village
       footprints, the chapter's scripted changes such as a bridge). They keep
       their numbers and pictures; redraw them in the tile set to change how
       those look.
     - **Use the game's tiles** goes back to the game's tiles, map and terrain
       for the chapter. Ctrl+Z undoes an import.
   - Units come onto the map in groups (deploy lists) as the chapter goes on;
     the **Units** panel shows or hides each group.
   - **Event areas** outlines each area event of the chapter (*Sigurd
     reaches …*); with the Select tool, click its label to open the event.
   - **Area flags** shows bits stored with each map cell above the tile
     number. The game uses them (what for isn't known yet); painting keeps
     them as they are.
   - Zoom with − / + or Ctrl+mouse wheel; drag with the middle mouse button
     (or Shift+drag) to move around.
7. **Events & dialogue**: each chapter's script as a list of events in
   plain words: *Turn 3*, *Sigurd talks to Ayra*, *Someone visits village 5*,
   *Midir fights Gerrard*, *Sigurd reaches (12, 38)–(17, 43)*, … with the
   first line of what's said. Filter by talks, turns, villages, battles and
   areas, or **search all dialogue** in the game.
   - **Chapter timeline** (1.5, also **Timeline** on the Maps page): the
     whole chapter in the order a player meets it. The opening, then each
     turn, then what happens when a castle is taken, someone reaches a place,
     talks, fights or dies, or visits a village, and finally how the chapter
     is won and lost. Each entry says what happens in plain words: who talks
     (with their first words), which units come onto the map and for which
     army, who joins your army, what is given, and whether it wins or loses
     the chapter. **Open** goes to that event. Nothing in the timeline
     changes the chapter.
   - **World map narration** (1.6): the story told over the map of Jugdral
     before each chapter's title (for the Prologue, the history of
     Grannvale a new game opens with) is listed at the top of the timeline,
     one box per line. **Edit** opens it like any other message; the
     narration box shows two lines at a time. Codes such as `{00 80 …}`
     (portraits and highlighted lands on the map) are kept as they are;
     **Show codes** shows them. Projects made with older versions get the
     narration the first time this version opens them.
   - **When**: the condition's settings as fields (the turn, who talks to
     whom, which village, the area's corners, who fights whom). Pick people
     from a list of names.
   - **Then**: the steps that follow. *Play scene N* and *Show a message*
     open the conversation right there; *Units arrive: deploy list N* has a
     **See them on the map** button; items given, stat boosts and army
     changes have their own fields.
   - **Conversations** are speech bubbles with the speakers' portraits, left
     and right as in the game. Each bubble is one box of text (one button
     press): type into it, Enter starts a new line. Click a portrait to
     change who speaks. Under each box, a gauge measures the widest line
     with the game's own letter widths: the box holds 224 pixels and 3 lines.
     Letters the game has: A–Z, a–z, 0–9, space and `. , : ? ! ' - " á é ö`.
   - **Show codes** shows the whole message with its control codes for
     anything else (new boxes, pauses, portraits coming and going).
   - Steps and conditions whose meaning isn't known yet say so; their bytes
     can still be changed under **Bytes** (same length).
   - **+ New event** adds a talk, a turn event, a village visit, an area
     someone reaches, a battle quote or a death quote. Each new event comes
     with a fresh conversation to write in; new talks get their own scene
     and an entry in the chapter's **Talk menu**, so the map menu offers
     *Talk* for that pair until the talk has played. New turn events on a
     turn that already plays a scene add their message to that scene (the
     game plays one scene per check).
   - Add steps to an event (*someone says something*, *give an item*,
     *raise a stat*, *units arrive*), remove steps with ×, or **Delete
     event**. Messages only a deleted event used go with it. Every one of
     these is one undo step.
   - Area events show a picture of their part of the map. Click it (or
     **Pick on map**) and drag a box across the chapter map, with castles,
     villages, starting units and the chapter's other areas drawn on it.
     New area events have the same picker.
   - Talk events show whether the pair is in the Talk menu, with a button
     to add or remove it. Changing who talks keeps the menu entry in step.
8. **Items, shops & villages**, in three tabs:
   - **Weapons & items**: every weapon, staff and ring, grouped by type.
     Rename it, and set Might, Hit, Weight, range, uses, price, rank, weapon
     type, what it's effective against, its special effect (brave, magic
     sword spell, status edge…), which holy blood it needs, and the skills
     it gives while equipped. **Copies in the game** lists each of the
     item's numbered copies (FE4 has 141) with who starts with it, which
     shop sells it and which event gives it; any copy can be turned into
     another item, and unused copies can be turned into this one.
   - **Shops & villages**, per chapter: each castle's town buttons (Armory,
     Pawnbroker, Blacksmith, Supply, Augury, Arena) and what its Armory
     sells (add or remove item copies; it warns when someone already starts
     with a copy, since that copy won't go on sale). Each village's gold and
     what visiting gives (the item, or the stat and amount), with a link to
     the visit event.
   - **Arena**: the seven opponents per chapter for melee and ranged
     fighters, with each opponent's class and level.
9. **Armies & AI**, per chapter: the armies the chapter sets up, by slot
   (slot 0 is yours). **+ New army** (1.2) adds one in the chapter's next free
   slot, working like an army you pick (side, colour, AI programs).
   - **The army**: its name on the map, the castles it holds and its
     members (units that join when it's set up).
   - **A chapter without a castle** (1.3): untick all the castles of your
     army (slot 0). Your units start in the field: no shops, arena or
     retreating to a castle until you take one, and characters who join
     have no home castle. Tested in the Prologue (Azel and Lex still join).
   - **What its units do**: each AI program in words (*Seize Jungby*,
     *From turn 3 on, go to step 4*, *Attack anyone*…), with fields for the
     castle, turn or target. **Change what it does…** rewrites a program:
     attack anyone, attack only what's in reach, seize a castle, guard a
     castle, raid villages, go after one unit, or stay put, optionally
     only from a given turn (until then they wait or attack what's in reach).
     It can also set a marching formation and facing, a **fight style**
     (kit v56, below), a player unit they never attack, and an HP % at
     which they go home to heal.
     Every command in the game now has a plain description; formation,
     facing, fight style, spared unit and percentages have their own fields.
   - **Fight styles** (the game's AI "modes") decide which attacks a unit
     takes:
     - **Careful**: only when the counter-attack wouldn't cost it much HP
       (less careful as the turns go by).
     - **Normal**: the game's default; any enemy it can reach. It turns
       Aggressive once its group has targets.
     - **Aggressive**: the best target, meaning the most damage, enemies low
       on HP, and kills.
     - **Never attacks**: moves as told but never starts a fight.
     - **Hold the area**: its group stays where it is, and it attacks only
       when quite safe.
     - **Stand still**: its group stays, and it attacks only what it can hit
       without moving.
     - **Never attacks, presses on** and **Hunter**: the game's own styles
       for a march to a point and for going after one unit; they fight like
       Never attacks and Aggressive.

     Seize and Guard steps carry their own style. Several commands set
     one while they act: attack in reach sets Hold the area, hold sets
     Stand still, going home sets Aggressive, and move-to sets Careful.
   - **Units on the map**: every deployed unit of the army, grouped by
     deploy list, with the program it follows. **Set all to…** changes a
     whole list at once.
10. **Portraits**: all 247 faces with who uses each one (units, generic
   classes, people who only speak). Pick one to see it large, with a
   talking preview.
   - **Replace with a picture…** takes any image. It is fitted to 48 × 64
     (fill and crop, or fit inside) and reduced to the 15 colours a
     portrait can have. The colour in the corners becomes transparent
     unless you keep the background.
   - **Download PNG** gives the 80 × 64 sheet: the face, plus the two
     talking-mouth frames at the right (each is the face's 32 × 16 block at
     the left, 32 pixels down, with the mouth open). Edit it and replace
     with it to draw your own talking frames.
   - **Use the original** goes back to the game's picture. On a character's
     sheet, **Change picture** opens that character's portrait.
11. **Map sprites**: the little unit each class shows on the map.
   - The list shows every class's sprite, animated, in the army colour you
     pick (player, enemy, ally, other, has moved).
   - Some classes have extra entries the game checks first: one for women,
     or one for a single character (Knight Lord: Sigurd and Seliph each have
     their own). **Use another sprite…** picks from all 63 sprites on foot
     and 31 mounted or flying ones.
   - **Add a sprite for** adds a row for one character (say, Noish gets his
     own look as a Cavalier) or for all women or all men of the class;
     **Remove** takes a row out. Rows are checked from the top, so new ones
     go above "Everyone else".
   - **Edit drawing** shows a sprite's three frames. **Replace drawing…**
     takes a PNG of the three frames side by side (48 × 16 on foot, 48 × 24
     mounted; 2× to 4× bigger also works); colours become the nearest of the
     map palette, so every army recolours it. **Download PNG** gives the
     current drawing to edit. Classes that share a sprite all change.
   - **Edit walking** shows what the unit looks like while it moves (and
     while you have it picked up): four steps for each direction, with a
     walker per direction playing them. **Replace walking pictures…** takes
     one PNG with the steps across and left, right, up and down from the top
     (96 × 96 on foot, four 24 × 24 frames per row; 128 × 128 mounted or
     flying, 32 × 32 frames; 2× to 4× bigger also works), in the same
     colours as the drawing. **Download PNG** gives the current pictures to
     start from; **Use the original** goes back.
12. Changes are checked as you type (a value out of range turns red and
   says why). **Undo / Redo** (Ctrl+Z / Ctrl+Y) cover every change (a whole
   paint stroke or fill is one step). Changes are **saved by themselves** a
   moment after you make them (the top bar says "All changes saved"); turn
   that off with **⋯ → Save automatically** and save with **Save** (Ctrl+S).
   See *Getting around* below for search, My changes and earlier versions.
13. **Build ROM** writes the hacked ROM plus a shareable `.ips` patch next to
   the project folder. **Test play** (F6) builds it and opens it straight
   away in the FE4 PC port (FE4Port.zip), without your mods and with its own
   saves. The editor finds FE4.exe when the kit sits in the port's `fe4kit`
   folder (as it comes in FE4Port.zip) or next to it; otherwise it asks once.
   **IPS patch** (Create IPS patch) is the one to give other people: name the patch, add
   who made it and a description, pick where to save it. It writes
   `name.ips` plus `name.txt`, a read-me with your description, which ROM
   the patch needs (Project Naga, headerless or not, with its SHA-1 and
   CRC32) and how to apply it (Flips, Lunar IPS, or soft-patching in an
   emulator). It checks the patch by applying it to your ROM before it
   finishes. The patch holds only your changes, never the game. The dialog
   remembers what you typed for next time.

   **Check my hack** (1.4, the button under Save) looks every chapter over
   without changing anything and lists what it finds, each with **Show** to
   go there:
   - **Fix**: units placed outside the map; a chapter nothing wins; a ROM that doesn't build (tick
     "Also try building the ROM").
   - **Look**: soldiers carrying weapons their class can't use, or standing where their class can't
     move; two units of one group on the same cell; a rout that counts an army with no units as gone; a
     boss used by several units; a castle to take that your army already holds; messages you wrote with
     a line too wide for the box or more than three lines before a wait; characters you added without a
     name; a chapter with every event flag in use.
   - **Note**: little room left for new scenes or units.
   - The game's own oddities (Elliot's Killer bow) aren't reported, only changes you made.
14. **Battle animations** lists every class with a row for each weapon kind
   (and gender, and the few character-only rows such as Julia's). Pick one
   to watch it: a player runs any of the animation's motions (the game's own
   scripts: frames, timings and loops) at ¼× to 2× speed, frame by frame or
   mirrored as the left-hand fighter, with any weapon in hand, plus a strip of
   every frame and a PNG download. Below it are the four numbers the game
   uses: **Animation** (moves, frames and timing), **Body graphics** (the
   drawings), **Upper body** (rider, torso and head tiles) and **Palette**,
   each saying which other classes share it. **Use its look** gives the row
   another class's look in one step (Undo puts it back).
   **Redraw frames**: **Download frames to draw on** gives a PNG of every
   frame's body and rider side by side, with the look's two palettes as
   swatches along the top (the weapon and shadow aren't in it and stay as
   they are). Paint over it with the swatch colours, keep its size, and
   **Import drawn frames…**. Only frames you changed are re-cut into the
   game's sprite pieces (up to 64 tiles of 8x8 a frame); the import says which
   frames changed. Your drawings become a new animation and body graphics for
   that row only (or **every row that looks like this**), so classes that
   shared the old ones don't change. Rows using your drawings show ✎;
   **Use the game's animation** goes back.
   **Edit motions**: each motion is the list of steps the game plays: frames
   with how long each shows (in 1/60 s) and commands (Wait, Go back, Start
   over, Signal / Wait for signal between the two fighters, effects, End).
   Change frames and times, reorder, remove or add steps; the player shows
   the change before you **Save motion**. **New frame: a copy of frame N**
   adds a frame you can then redraw and use in any motion (up to 230 frames).
   Like redrawing, this makes a new animation for that row (or every row that
   looks like this). The standing pose is motion 0, which the game shows
   but doesn't time, so a standing loop won't move in battle.
   **Spells** (the switch above the class list) is the list of items that
   play a spell effect in battle: tomes, staves and the magic swords. Pick
   which effect each one plays (the effects are named after the item that
   uses them in the game), and the one it plays "at range" (Physic and the
   status staves cast from far away). **Give an item an effect** adds any
   item; it only shows if that attacker's animation casts (a plain sword
   swing or thrown axe ignores it). Saved in `spells.csv`.
   **Spell pictures** (the third switch) lists every effect that draws
   pictures: fireballs, flame pillars, lightning, Naga's dragon, the staff
   sparkles. Pick one to see how its pictures are laid out on screen and each
   picture as a sheet of 8x8 tiles. **Download** a sheet, paint over it and
   **Import…** it back at the same size; **Use the game's** goes back. The
   colours in the sheets are stand-ins: each is a colour number, and the
   battle supplies the real colours (they cycle and fade while the spell
   plays), so paint with the colours already in the sheet (anything else is
   matched to the nearest). Background sheets have 15 colours plus
   transparent, overlay sheets 3. A picture several spells share (Fire and
   Elfire's fireball) says so, and changes for all of them. Saved as
   `spell_gfx/rNNN.png`; the build packs each into free space.
   **Battle colours / Stand-in colours** switches the pictures between the
   colours the spell sets and the stand-ins. Under **Colours** are the
   spell's own colour sets (set at the start, cycling, changing every few
   frames, or fading): click a colour to change it, or use **Hue**,
   **Saturation** and **Brightness** with **Apply to this spell** to
   recolour the whole effect (blue fire, green thunder). Colour numbers the
   spell doesn't set take whatever the battle scene has there. Saved in
   `spell_gfx/colors.json`.
   **New effect from this one…** makes your own effect: a copy with its own
   pictures and colours, so you can make Blue Fire and keep Fire. It starts
   with any changes you made to the original, shows in the list as NEW, and
   is picked for items on the **Spells** tab like any other effect.
   **Rename…** and **Delete** (once no item uses it) are on its page. Saved
   in `spell_gfx/effects.json` (plus `sNN_rNNN.png` pictures and `sNN:`
   colours); the build moves the game's spell tables to free space to make
   room.
   **Steps** lists what the effect does, in order: load pictures, colour
   effects, background motions, sounds, pauses, waits ("Wait for the steps
   above to finish") and the signals that tell the fighters' animations to
   go on. Change a **Pause** length (60 frames = 1 second) or a **Sound**
   number, move, copy or remove steps, **Add a pause** or **Add a sound**,
   then **Save steps** (**Use the game's steps** goes back). Each cycling
   or changing colour set also has **Changes every N frames** to speed its
   colours up or slow them down. Saved in `spell_gfx/steps.json` and
   `spell_gfx/timing.json`. Removing the Signal or Hit steps can leave a
   fighter waiting forever, so check changes with Watch in battle.
   **Background** steps move the effect's pictures: **Move** slides them a
   number of pixels across and down each frame for a number of frames (the
   game mirrors it for the other side), **Fly to the target** sends them at
   the target at a speed (higher is faster: Fire's fireball is 12). Other
   effects can share a background step; make a new effect to keep them
   apart. Saved in `spell_gfx/motions.json`.
   **Watch in battle** shows the effect in a real battle in the PC port
   (0.9 or newer, set in Settings): it builds a copy of your ROM with your
   battle and spell changes only, races through the Prologue to the fight
   where Gandolf attacks Midir, makes Gandolf a Fire Mage casting your
   effect, and replays that battle until you close the window. The first
   time takes about a minute; then it starts straight at the battle.
   **Skill animations** (the fourth switch) is the sparkle each skill shows
   when it activates: Astra, Luna, Sol and Pavise; Adept, Vantage and Wrath,
   which show nothing in the game but can have a sparkle now (Adept's plays
   before the extra strike, Vantage's when it makes the defender strike
   first, Wrath's on each strike it makes critical); plus every new skill you
   made on the Skills page from later games (Aether, Lethality, Great Shield
   and the rest). For each one pick the **Animation** (the game's sparkles,
   or your own), its five **Sparkle colours** (click one, or use Hue,
   Saturation and Brightness and **Apply colours**), and for defence skills
   what happens **When the hit lands** (Pavise's shield, or nothing). A new
   skill starts with the sparkle of the skill it borrows from (most attack
   skills borrow Luna's) or none; it can have nothing at all. **Make it its
   own sparkle** gives the skill a copy of the animation (a new effect), so
   **Edit its pictures and steps** (Spell pictures) changes only it.
   **Use the game's** goes back. **Watch in battle** plays the sparkle in
   the PC port at the start of the same Prologue battle as for spells, so
   you can see it whatever the skill really needs to activate. Saved in
   `skill_anims.csv`.

   **Map battles** (the fifth switch) is what fights on the map when battle
   animations are off: two little figures. Each class shows a figure (most
   their own; some classes have another for women, and Sigurd with Tyrfing
   has his own). Pick any figure for a class under **Figure** and **Women
   show**. A figure has a sheet for each way it can face its foe (left,
   up-left, up, right, down-right, down; up-right uses the right sheet and
   down-left the left one): 256 tiles as the game keeps them, 16 across, the
   poses in 16 × 16 pieces with weapons and mounts further down.
   **Download** one, paint over the pieces and **Replace…** it (128 × 128,
   or 2× to 4× that, in the map palette's colours); every class showing the
   figure changes. **Watch a map battle** opens the PC port on the Prologue
   fight as a map battle, with Midir shown as the class's figure. **How it
   moves** plays the figure's motions (standing or being hit, dodging, an
   attack that misses, an attack that hits) for the way it faces and the
   weapon it holds, drawn from its sheets, so a redrawn
   sheet shows at once. Saved in `map_battle.csv` and `mapbattle/`.

   **Map spells** (the sixth switch) is what tomes and staves show on the map
   in those battles: the fireball, bolt, rock or sparkle that flies to the
   target (Fire, Thunder, Wind, Light, Meteor and the rest, plus Return,
   Warp, Rescue, Restore, Sleep and Thief). Each spell has a sheet of 32
   tiles (128 × 16); **Download**, paint and **Replace…** it in the spell's
   colours. Colours are one of six sets the spells share: pick which one a
   spell uses, change a colour by clicking it, or shift them all with the
   sliders (every spell using that set changes). **Watch on the map** opens
   the PC port on the Prologue fight with Midir casting the tome (a staff
   plays its effect as if he attacked with it). Every
   spell (also Forseti, Blizzard, Aura and the healing staves, which have no
   flying piece) has a **Background** too: the big picture drawn over the
   darkened map while it plays (Meteor's falling rock, Fire's flame trail,
   Forseti's storm). **Download** it, paint over it and **Replace…** it
   (256 × 256, up to 128 different 8 × 8 tiles, mirrored ones count once);
   each 8 × 8 square keeps the colours the game gives it there. **Colours
   while it plays** are the colours the background really shows: most tomes
   cycle through lists of their own (Meteor's reds, Thunder's flashes), and
   Wind, Tornado, Blizzard, Fenrir and a few more use two rows of seven.
   Click any colour to change it; spells that share a list (Thunder,
   Elthunder and Bolting) change together. Staves have theirs too (Heal,
   Mend, Recover, Physic and Charm share Loptyr's list); Valkyria leaves the
   colours alone. Saved
   in `map_spells.csv`, `map_palettes.csv`, `map_colour_words.csv`,
   `map_spell_block.csv` and `mapfx/`.
15. **Music** (kit v49), in two tabs:
   - **Where songs play** (kit v50: everything the game picks a song for):
     the opening, title screen and Jugdral Chronology; for each chapter the
     song when it opens, when its map first starts and in your phase; for each
     enemy or other army (by the name it shows on the map) the song in its
     phase; **Battles**: the rules that pick a battle's music, from the top
     (Seliph or Julia against Julius, fighting Julia, fighting Arvis, fighting
     a boss, two special cases, your army or an ally, other battles), the
     **Bosses** list (which units count as bosses: pick any unit) and the
     battles that set their own music (an event battle such as the Prologue's
     first fight, and others not identified yet); **Story scenes**: every
     scene that starts a song, by chapter, with its first line of dialogue.
     Pick any of the game's 160 songs from the list. Saved in `music.csv`,
     `music_bosses.csv` and the scenes' `PLAY_SONG` steps in `events/scenes.evt`.
   - **Songs & your music**: every song with what it is (map music, battle
     music, other music) and where it plays. **Use a music file…** gives a
     song your own music (.ogg, .flac, .mp3, .wav or an MSU-1 .pcm): the PC
     port (0.10 or newer) plays it instead of the game's music, with the game's
     sound effects on top, and **Test play** uses this project's files. Listen
     to a file right there; **Remove** goes back to the game's music. The files
     are kept in the project's `music` folder as `17.ogg` and so on; to share
     them, players put them in the PC port's `music` folder. Loop points:
     LOOPSTART / LOOPLENGTH tags in .ogg files, or a `.txt` with the same name
     (`loop_start = 12.5` in seconds). To find a song's number, play in the PC
     port: its menu (F1) > Audio shows the song playing now.
   - **MSU-1 music for emulators**: with **Make an MSU-1 music version for
     emulators** ticked on Project & settings, **Build ROM** also adds the
     MSU-1 music hooks to the ROM and writes `name.msu` and `name-17.pcm` (one
     per music file) next to it. bsnes, Snes9x and RetroArch's bsnes / Snes9x
     cores then play your music when they load that ROM; other emulators play
     the game's own. The tracks are converted by the PC port (0.11 or newer,
     found as for Test play); `.pcm` files are copied as they are.
16. **Title screen** (kit v53): the title is three layers, and each can be
   replaced with any picture: **Background** (the knights), **Logo** (the
   title text, subtitle box and copyright line, in front of everything) and
   **Emblem** (the sword and book, in between). **Replace with a picture…**
   fits the picture to 256 × 224 (as is, inside the screen, or filling it) and
   the editor reduces it to what the SNES allows, telling you how it fits:
   - background: two palettes of 15 colours (pure black is free), up to 512
     different 8 × 8 tiles; similar tiles are merged when a picture has more;
   - logo: transparent around it; three palettes (15, 15 and 8 colours), up
     to 270 different tiles. When the opening runs into the title, the logo
     flies in with only its top part showing (down to y = 168); keep the main
     title text there and put the subtitle below;
   - emblem: transparent around it; two palettes of 15 colours, at most 128
     sprites (16 × 16 squares) and 356 sprite tiles, about the size of the
     original emblem. **Hide it** removes the sword and book.
   **Download PNG** gives the layer as it is now, to edit and put back; **Use
   the original** goes back to the game's. The preview switches between your
   title and the game's. The pictures are kept as `title/background.png`,
   `title/logo.png` and `title/emblem.png` (256 × 224, any colours), so you
   can also draw them in any paint program. The menu and the Jugdral
   Chronology keep the game's knights; the logo's moving shine works with any
   logo, and the old logo's drop shadow is removed with it.

   **The opening's story pictures** (1.8; 1.9 adds the layers around them;
   further down the same page): the background layers of the opening's
   scenes, grouped by scene, front layer first:

   | scene | layer | size | colours | different tiles |
   |---|---|---|---|---|
   | The devil's fire | the painting | 512 × 256 | 15 | 768 |
   | | the red clouds (added on top: black adds nothing) | 256 × 256 | 15 | 256 |
   | The tower | the painting | 512 × 256 | 30 | 512 |
   | | the cliff | 512 × 256 | 30 | 512 |
   | | the dark clouds | 512 × 256 | 12 (four sets of 3) | 256 |
   | The devil | the painting | 512 × 256 | 45 | 448 |
   | The holy dragon | the painting | 512 × 256 | 30 | 512 |
   | Time flows on | the seal | 256 × 256 | 194 | 128 |
   | | the sky | 256 × 256 | 15 | 256 |

   The camera pans across the 512-wide ones, so the screen shows part of
   each at a time; the red clouds and the sky scroll and repeat on all sides,
   so make their edges meet. **Download PNG** gives a layer as it is (use it
   as the layout to paint over), **Replace with a picture…** fits a picture
   to the layer's size and reduces it to what the layer allows (mirrored
   tiles count once; similar ones are merged when there are too many).
   Transparent parts show the layers behind. The seal has room for only 128
   tiles, so keep it about the size of the game's. **Use the original** goes
   back. Kept as `story/<layer>.png`. Not replaceable: the burst of light
   and its sun ring, the rays and streaks, the holy dragon's golden burst
   (their colours are made by the game as they play), and the sprites: the
   twelve gods' flames, the weapons and the sparks.

   **The opening's captions** (1.7, further down the same page): the line of
   words under each of the 13 story pictures of the opening ("In an age
   beyond living memory…"). Project Naga drew them as pictures, so the editor
   draws new ones: type the words, pick a font and size, and the preview
   shows the 256 × 16 strip as the game will (light letters on black, 16
   greys). **Save** keeps it, **Use the original** goes back. The build
   centres each new caption under its picture. Kept in
   `story_captions.json`.
17. **Openings** (2.0): what plays before the title screen and what a new
   game shows before the Prologue, in two tabs. Each can be **the game's**
   (the intro with your Title screen page changes; the history of Grannvale
   on the world map), **Skip it** (straight to the title screen; straight to
   the Prologue's title card) or **My scenes**. For a new game you can also
   leave out the Jugdral chronology. Press Start in the game to skip to the
   end, as in the original.

   A scene has:

   | part | what you can do |
   |---|---|
   | Length, fades | seconds on screen, fade in and fade out |
   | Music | a song to start (or keep what is playing), fade it out at the end |
   | Picture | 256 × 256 (the screen shows 256 × 224), 512 × 256 or 256 × 512; 105 colours and 768 tiles |
   | Camera | from / to: the part of the picture at the screen's top left at the start and the end (presets pan across a wide or tall picture); or a drift in pixels a second that repeats the picture, for skies |
   | Layer in front | a second picture, transparent where the first shows (45 colours, 256 tiles; the first then has 60), with its own camera |
   | Captions | one line each near the bottom, faded in and out between two times |
   | Sprites | a sprite sheet (its pictures side by side, up to 64 × 64 each, 15 colours), frames a second, from / to on the screen while it shows; up to 8 a scene, 128 pieces of 16 × 16 in all |

   **▶ Play** shows the scene as the game will (from the pictures as
   converted); the slider scrubs through it. Kept as `openings.json` and
   `openings/<scene>_l0.png`, `_l1.png`, `_s0.png`… The game plays them with
   a small player the build adds to your ROM.

18. On Project & settings, **Add unit stats to the map box** puts the PC port's
   MT / HIT / AS / AVO box into the ROMs and patches you build, so players
   on emulators get it too (the port can still switch it off).

### Getting around (2.1, 2.2)

| | |
|---|---|
| **Start** (2.2, top of the sidebar) | "What do you want to make?": goals in plain words (*Your first hack in 10 minutes*, *Add a character who joins later*, *Change a boss*, *Make a class stronger*, *Rebalance the game*, *Add enemies or reinforcements*, *Redraw a map*, *Rewrite a chapter's story*, *Make an opening*, *Share your hack* and more). Picking one opens a checklist beside the page; **Go there** opens the right page for each step and highlights the button to press. Hide it with ×; the **Guide 2/5** button in the top bar brings it back. Start also lists the last places you opened and how many changes the hack has so far. Goals are in Ctrl+K too. |
| **Problems where they are** (2.3) | About six seconds after you stop editing, the editor runs Check my hack by itself. What it finds shows as a red count next to the page in the sidebar, a **⚠ n** button in the top bar (it opens the full list), and a strip along the top of the page with **Show** buttons. On pages with chapters (Maps, Events, Armies) the strip lists only the chapter on screen, and on Maps the units it points at are outlined in red. × hides it until the editor is opened again. |
| **Short help** (2.3.1, ⋯ menu, on by default) | Long help paragraphs show their first sentence and a **more** link for the rest (the whole text is also in the tooltip). Turn it off to see every paragraph in full. |
| **Play from where you are** (2.3) | **▶ Test this chapter** on Maps and **▶ Play this chapter** on Events build the game and start a new game straight in the chapter on screen; **▶ Watch it in the game** on Openings opens the PC port, where the opening plays after the Nintendo logo. |
| **Empty panes** (2.3) | Where a page has nothing chosen yet (Characters, Classes, Items, Events, Armies, Portraits), it shows what the page is for, what you opened there lately and the goals that start there. |
| **A look around** (2.3) | The first time Start opens, five short cards point out the sidebar, the goals, search, My changes and Test play. **Show me around** on Start (or in Ctrl+K) plays them again. |
| **Balance** (2.2, under People) | Tables of characters, bosses & NPCs, enemies (generic units: level, leadership and, from 2.4, the stats the game gives them), classes (bases, growths, Move) and weapons (Mt, Hit, Wt, range, uses, price). Click a heading to sort, type to filter, edit any cell (Enter goes down a row). **Average at level** shows what each character can expect at a level (their stats plus their growths for each level gained, before caps or a promotion). Tick rows (or the box in the heading for every row shown), then **Change**: add, take away, change by % or set a value for one column or every growth at once: one undo step, kept inside the game's limits. **Ideas** fill in common changes (*every enemy +2 levels*, *prices −20%*). |
| **Search** (Ctrl+K, or the box at the top) | Characters, classes, items, rings, skills, chapters (their map, events and armies), each chapter's armies, songs, any line of dialogue, every page and every action (Build ROM, Test play, Check my hack, Undo…). Type a few letters, pick with ↑ ↓ and Enter. |
| **Names that open their editor** | On a character, **Open** next to the class and each item; on an item, the characters who start with each copy and the events that give one; **Show** in Check my hack and My changes. |
| **Back / Forward** (‹ › at the top left, or Alt+← / Alt+→) | Every character, class, item, skill, map, event, army, portrait or song you open is a step; the top bar says where you are (*Characters › Sigurd*). |
| **My changes** (top bar) | Everything the project changes from the game as it comes, by page: each character, class or item with what changed (*Strength 4 → 12*), each map with how many tiles, each chapter's events, each message, each picture or file you added. **Show** opens it; **Undo** puts it back as the game has it (and Ctrl+Z brings your change back). The first time, the editor reads your ROM into a copy to compare with (about 15 seconds, kept next to the editor's settings). |
| **Earlier versions** (in My changes) | Each save keeps the files it replaces in the project's `.history` folder, a version every five minutes or so (the last 40). **Go back to this** puts the project back as it was then; how it is now is kept as a version first, so you can come back. |
| **Advanced view** (⋯ at the top right) | Off: game IDs, event bytes, message addresses and control codes are hidden, and everything is said in words (armies by name, every event condition the game uses). On: they are shown, for hand-editing. |

The **classic editor** (link on Project & settings, or run
`BuilderOfTheHolyWar.exe classic`) still has every table as rows, for the
few things the new editor doesn't show yet (AI orders, armies, love
growth). Adding or removing event steps is done by hand in the `.evt` files
(see below). In the classic editor, pick a page on the left, select a row, edit it in the panel on the right and press Apply. Its
Build menu also has **Test generation 2**, which writes a copy whose New Game
opens on chapter 6, and **Test play generation 2 in the PC port**.

**Maps in projects from kit v15 or older:** those kits read the chapter 5 and
endgame maps wrongly (and drew the chapter 9 map picture with the wrong
tiles). The editor re-reads those two maps from your ROM when it opens the
project, as long as they haven't been edited; building still works with the
old files either way.

The project folder is plain CSV and text files, so you can also edit it in a
spreadsheet. The editor, the classic editor and the Python scripts below all
read the same projects. Run the editor from Python with `python fe4studio.py`.

## Randomizer

The **Randomizer** page (or `BuilderOfTheHolyWar.exe rando ROM out.smc --preset standard`)
makes a randomized ROM, an `.ips` patch and a spoiler log, from the clean game
or from your own hack.

| Option | What it does |
|---|---|
| Growth rates | vary each growth, redistribute the same total, or pick freely between a min and max |
| Personal base stats | vary or redistribute each character's stat bonuses |
| Playable classes | a random class of the same tier and gender; starting weapons change to match |
| Keep Sigurd, Seliph and Julia / dancers | story units and dancers keep their class |
| Healers stay healers | units who start with staves get a class that can use them |
| Holy blood keeps its weapon | major blood (Lewyn's Forseti, Quan's Gáe Bolg…) and carried holy weapons stay usable. Children follow the parent they're tied to |
| Personal skills | random personal skills, plus extra ones |
| Skills from later games | Aether, Galeforce, Vengeance, Great Shield, Lifetaker, Pray, Counter… join the pool |
| Random minor holy blood | generation-1 units may gain a minor blood, which their children inherit |
| Child parents | `split` gives each sibling a different mother. `any_parent` ties children to fathers too, e.g. Ced to Lewyn and Fee to Ayra |
| Children per parent | at most this many children per parent |
| Inheritance weights | how much of each parent the children get |
| Love affinities | random starting love and growth for every pair |
| Weapon stats | Mt, Hit and Wt of ordinary weapons vary |
| Enemy classes | generic enemies get a class that moves on the same terrain; their weapons follow |

- **Presets:** `light`, `standard` and `chaos`.
- **Seeds:** the same seed and options always make the same ROM.
- **Substitutes:** a substitute always shares a weapon type with the child it
  replaces, because they share their starting items.

## Command line (Python 3, no extra packages)

```
python fe4hack.py extract  "Fire Emblem....smc"  myhack          # once: dump editable CSVs
python fe4hack.py build    "Fire Emblem....smc"  myhack  myhack.smc  --ips myhack.ips
python fe4hack.py build    "Fire Emblem....smc"  myhack  myhack.smc  --hover-stats   # with the unit stats box
python fe4hack.py build    "Fire Emblem....smc"  myhack  myhack.smc  --msu           # with the MSU-1 music hooks
python fe4hack.py diff     "Fire Emblem....smc"  myhack.smc     # see exactly what changed
python fe4rando.py "Fire Emblem....smc" rando.smc --seed 42 --preset chaos --opt parents=any_parent
python fe4rando.py --list                                        # every randomizer option
python fe4rando.py --list-tsv options.tsv                        # the same, for other programs
python fe4rando.py ... --log run.txt                             # output and errors to a file
```

`BuilderOfTheHolyWar.exe extract|build|diff|rando …` takes the same arguments.

Play the ROM in the FE4 PC port or any SNES emulator: Snes9x, bsnes or
RetroArch. The `.ips` file is a shareable patch, since it contains only your
changes; PC port players drop it in their `mods` folder. The PC port also
runs this randomizer from its own menu (Mods → Randomizer).

## What you can edit

| File | Rows | Contents |
|---|---|---|
| `units_playable.csv` | 46 | Gen 1 characters and gen 2 substitutes: starting HP/stats, class, level, authority, gold, growths, skills, holy blood, starting items |
| `units_children.csv` | 17+ | Seliph, Leif, Altena and the other children: class, level, starting items, and generation 2: whose child each one is, what they inherit, their substitute. New children can be added |
| `lovers.csv` | 503 | Starting love and love growth per turn for every couple the game tracks |
| `gen2_rules.csv` | 3 | Children's gold and the cap on inherited stats |
| `units_npc.csv` | 53 | Named NPCs and bosses with full personal data (Eldigan and others) |
| `units_generic.csv` | 453 | Class-based enemies and bosses (Gerrard, DiMaggio…): class, level, authority, items |
| `deploy.csv` | 1328 | Where every unit spawns: list.entry, unit ID, X/Y, AI orders, army slot, leader flag |
| `classes.csv` | 72 | Base stats, class growths, weapon ranks (A/B/C/-), movement |
| `items.csv` | 106 | Weapons and staves: Mt, Hit, Wt, range, uses, price, rank, effectiveness, special effects |
| `rings.csv` | 16 | Rings: price, stat bonus, skill bits |
| `item_instances.csv` | 141 | Which item type each physical item in the campaign is |
| `events/chNN_*.evt` | 2,643 | Each chapter's opening script and trigger list: turn, talk, area, battle and death conditions; scenes to run; deployments |
| `events/scenes.evt` | 12,170 | All 562 cutscenes and conversations |
| `events/dialogue.txt` | 785 | Every message those scripts show, as editable text |
| `locations.csv` | 132 | Every castle and village: position, castle name, castle-town facilities, armory stock, village gold |
| `arena.csv` | 71 | Arena opponents for each chapter and rank |
| `talks.csv` | 42 | Each chapter's Talk menu: which unit can Talk to which, until which event flag is set |
| `map_terrain.csv` | 12,288 | The terrain type of each chapter's 1024 tiles |
| `maps/tiles/<map>/tNNN.png` | – | Your own drawings for a chapter's tile NNN (0–255), 16 × 16 or bigger pixel art; only redrawn ones exist |
| `map_sizes.csv` | ✓ | Each chapter's map area in the 64 × 64 layout: x, y, width, height in cells (kit v57) |
| `maps/tilesets/<map>.png` | – | A chapter's own whole tile set (kit v55): 512 × 512, its 1024 tiles of 16 × 16, 32 to a row; only chapters that have one. Drawings in `maps/tiles/` don't apply to such a chapter |
| `map_sprites.csv` | 119 | Which map sprite each class uses (`S0`–`S62` on foot, `T0`–`T30` mounted/flying), with the per-gender and per-character rows; a class's last row is `default`, and a class can have up to 30 rows |
| `sprites/sNN.png`, `sprites/tNN.png` | – | Your own drawings for map sprites (48 × 16 or 48 × 24, the map palette's colours); only replaced ones exist |
| `map_battle.csv` | 72 | Which map battle figure each class shows (`figure`, and `women` for women), figure numbers in hex (00-5D) |
| `mapbattle/figNN_K.png` | – | Your own sheets for map battle figure NN, direction K (128 × 128, 16 tiles across); only replaced ones exist |
| `map_spells.csv` | 24 | Which colour set (0-5) each spell's map effect uses |
| `map_palettes.csv` | 6 | The six colour sets of map spell effects (16 hex colours each) |
| `map_colour_words.csv` | 743 | The colour lists map spell backgrounds cycle through (address in bank $9F, colour) |
| `map_spell_block.csv` | 12 | Background colours of the spells that don't cycle (palette 6 then 7, colours 9-15) |
| `music.csv` | 114 | Which song (1-160) plays: the opening, title and chronology (`fixed`), when each chapter opens (`opening`, 0 = none), when its map starts (`first`), in your phase (`phase`), in each army's phase by its name number (`army`), the battle music rules (`battle`) and other battles (`battle_more`) |
| `music_bosses.csv` | 20 | The units whose battles play the boss music (unit numbers) |
| `music/NNN.ogg` (.flac, .mp3, .wav, .pcm) | – | Your own music for song NNN, played by the PC port (0.10+) instead of the game's |
| `mapfx/bgNN.png` | – | Your own map spell backgrounds (256 × 256); only replaced ones exist |
| `mapfx/spellNN.png` | – | Your own map effect sheets (128 × 16; kept in stand-in colours, one per colour number); only replaced ones exist |
| `sprites/walk_sNN.png`, `sprites/walk_tNN.png` | – | Your own walking pictures for map sprites (96 × 96 or 128 × 128: four steps across; left, right, up, down from the top); only replaced ones exist |
| `portraits/pNNN.png` | – | Your own pictures for portrait NNN (80 × 64 sheet or 48 × 64 face, 15 colours + transparency); only replaced ones exist |
| `armies.csv` | 72 | Every army: name, member units, castles it holds |
| `ai_orders.evt` | 737 | Enemy AI programs: which castle to seize, which turn to march, what to attack |
| `skills.csv` | 29+ | Every skill: who has it, activation rates and effect numbers, plus new skills from later games (Aether, Galeforce, Great Shield…) with their Skills-menu entries |
| `names.csv` | 810 | Character, class, item and castle names as shown in game |
| `maps/chNN_*.csv` | 12 maps | Each battlefield as a 64-column grid of tile numbers, with a `.png` preview and a `_tiles.png` tile sheet |

## Column conventions

- **`index`** is the unit ID in the unit files and `list.entry` in `deploy.csv`.
- **Rows** can be edited in every file. Rows can also be added to `units_generic.csv`,
  `units_children.csv` and `deploy.csv`, and removed from `deploy.csv` (see "Adding new things").
- **`portrait`** (all four unit files) is the face a unit shows. Write a number or
  another unit's name to borrow theirs, e.g. `Lex`.
- **Unit stats** (`str` … `res`) are bonuses added to the class bases, which is how FE4 itself works. `hp` and `lck` are absolute.
- **Item columns**
  - Playable and children files use item **instance** numbers (see `item_instances.csv`).
  - NPC and generic files use item **type** numbers (see `items.csv`).
  - `255` = empty.
- **Skills** are written by name, separated by `;`: `Pursuit;Astra;Sol`. Names follow `skills.csv`. Use `bit3` and so on for unnamed bits.
- **Holy blood** is written like `Baldur:major;Naga:minor`.
- **Weapon ranks** are `A`, `B`, `C`, `-`, or `*` for holy weapons.
- **Columns starting with `_`** are for reference only and ignored on build.
- **Names:** the `_name` columns are reference only. Rename things in `names.csv`.

## Events and dialogue

**`.evt` lines** look like this:

```
86C8A7: 02 00 00 00 01 00      ; COND_TURN      turn 1
908106: 30 FF 18 00            ; RUN_SCENE      scene 24
```

- Edit the hex bytes; the part after `;` is a comment.
- An edited command must keep its length. To add or remove commands, see
  "Adding new things".
- Examples of edits: change which scene a talk or visit triggers, the turn a
  reinforcement wave arrives, a deploy list number, or a unit ID in a condition.
- Names ending in `?` are educated guesses.
- `OP_xx` / `SC_xx` commands aren't identified yet, but they still edit safely.

**`dialogue.txt`** holds one block per message:

```
@602487  ; ch00 908141 TALK
{07}{00 3D}{00 3F 07 00}{09}Urgh...{02}
Milady, I...{02}
Forgive me...{08}{01}
```

- Change the words freely, and make a message as long as you like.
  - Changed messages are moved into empty ROM space.
  - Every script that uses the message is repointed.
- Keep the `{..}` control codes:
  - `{02}` = new line
  - `{08}` = wait for button
  - `{06}`/`{07}` = left/right speaker
  - `{00 3F pp 00}` = portrait
  - `{01}` = end
- Line breaks in the file itself are ignored.
- Lines in the game box fit about 44 characters.

**`talks.csv`** is the map menu's Talk list for each chapter:

| column | meaning |
|---|---|
| `chapter` | 0–11 |
| `flag` | the event flag the talk event sets; once set, *Talk* is no longer offered |
| `from` | unit who talks, or `any` |
| `to` | unit talked to |
| `needs` | empty = always; `gold10000` = only while the talker has 10,000 gold (hiring Beowulf) |
| `flag_chapter` | the chapter whose flags hold `flag` (normally the same chapter) |

A row only makes *Talk* appear. What happens is the chapter's talk event
(`COND_TALK` `04`, or `16` from chapter 6 on) with the same units and flag.
Same-army talks need both; the editor's **+ New event** writes both.

## Maps

- **Easiest:** the **Maps** page of Builder of the Holy War (above).
- **Without the editor:** open `map_editor.html` in a browser. Load a chapter's
  `maps/chNN_*.csv` and its `chNN_*_tiles.png`, then paint:
  - Click a tile, or drag across the tile sheet to pick a block such as a castle.
  - Right-click the map to copy tiles from it.
  - **Fill box** paints a rectangle.
  - Save the CSV back into `maps/`.
- **By hand:** edit the CSV values directly. Each number is a tile from the
  tile sheet, counted left to right, top to bottom, 32 per row.
- **Rules:**
  - Keep the same number of cells (every map is 64 × 64).
  - The bits above the tile number (`value >> 10`) are per-cell area flags; keep them.
  - Terrain follows the tile, so water tiles block walking.
  - Edited maps are recompressed and stored in free ROM space automatically.
- **A whole new map:** give the chapter its own tile set
  (`maps/tilesets/<map>.png`, 512 × 512, tile k at column k % 32, row k ÷ 32)
  and point the CSV's cells at its tiles. The Maps page's **Map picture & tile
  set…** makes both from one picture of the whole map. For a smaller map, set
  its area in `map_sizes.csv` (or **Map size…**); the picture is then just
  that area.
- **Previews:** PNGs need Pillow (`pip install pillow`). Everything else needs only Python.

## Castles and villages

`locations.csv` has one row per castle or village in each chapter.

| Column | Applies to | What it does |
|---|---|---|
| `x`, `y` | both | A castle's seize point, or the spot you stand on to visit a village |
| `castle_id` | castles | The castle's name, from the game's list of 46 castles |
| `facilities` | castles | Castle-town buttons, separated by `;`: `Armory`, `Pawnbroker`, `Blacksmith`, `Supply`, `Augury`, `Arena`. Use `-` for none |
| `shop` | castles | What the Armory sells: item **instance** numbers separated by `;` (see `item_instances.csv`). Usually only the chapter's first castle has one |
| `gold` | villages | Gold paid on the first visit, 1–50000 (the game's default is 5000 for every village) |

- **The map is separate:** the castle or village graphics are map tiles, so
  paint them in the map painter too when you move one.
- **Previews:** map PNGs outline each location, labelled with its index.
- **Shop rules:**
  - Each item instance is a single physical item, so a shop sells one of each.
  - An item only goes on sale if nobody owns it yet when the chapter starts.
  - The `Armory` button must be in `facilities` for the shop to be reachable.
    The Prologue has neither by default, but both can be added.
  - Shops can be longer than the original; extra space comes from free space
    in the same ROM bank (about 300–2,500 bytes per chapter group).
- **Village gold** only changes the first-visit payout. Brigands still loot it as normal.
- **New and removed rows (1.2):** add a row with the chapter's next index to
  add a castle or village; leave out the last ones to remove them. Indexes
  must run 0, 1, 2, … without gaps (16 at most). A chapter whose list changes
  gets a new list and new records in its info block's bank. The Maps page's
  right-click menu does this for you, renumbers what refers to the places,
  and copies map tiles. A new castle belongs to whichever army lists it in
  `armies.csv`'s `castles`.
- **Verified (1.2):** a village and a castle added to the Prologue: the new
  village got its gold (brigands raided it too) and the chapter played two
  full turns.

### What a village gives besides gold

Item and stat rewards are scene commands in `events/scenes.evt`. Find the
scene from the village's `COND_VISIT` line in the chapter's `.evt` file:

```
B18627: 4A 57 FF FF 7B   ; EVENT  GIVE_ITEM visitor gets Speed ring(#123)
9D914C: 4A 70 FF 05 01   ; EVENT  STAT_UP visitor Def +1
```

- `GIVE_ITEM`: the last byte is the item instance. `FF FF` means the visiting unit.
- `STAT_UP`: the bytes are the unit (`FF` = visitor), the stat (0 HP, 1 Str,
  2 Mag, 3 Skl, 4 Spd, 5 Def, 6 Res, 7 Lck) and the amount.

## Arena

`arena.csv` lists the 7 arena opponents for each chapter.

- **`melee` / `ranged`** are unit IDs. The game uses the `ranged` opponent
  when your fighter's weapon reaches 2 or more spaces.
- **Changing an opponent's stats:** opponents are ordinary units, so their
  class, level and weapons are in `units_generic.csv` (IDs 480 onward).
- **Rank 8 rows** are fallbacks. If the rank 7 opponent has already joined
  your army, the game uses rank 8 instead. That is how chapter 2's Holyn is
  replaced by Chaimos once he joins.
- **New arenas:** the Prologue and chapter 6 have no arena. Add 7 rows for
  that chapter, and add `Arena` to its home castle's `facilities`.

## Armies and enemy AI

FE4 groups units into armies, for example "Evans" (Gandolf's Verdane force)
or "Jungby". Three files work together:

- **Which army a unit is in:** in `deploy.csv`, `army_slot` puts the unit in
  one of the chapter's army slots (0 is always you). The chapter's opening
  script fills the slots with `SET_ARMY` lines, such as
  `4B 01 02 ; slot 1 = army 2`.
- **`armies.csv`:** one row per army.
  - `name`: the castle name it uses.
  - `members`: units that join it when it's set up. Sigurd's army lists Sigurd, Noish, Alec and Arden.
  - `castles`: location indices it holds from the start. When two armies
    claim the same castle, the one set up later wins.
  - `_orders`: how many AI programs it has.
- **How a unit behaves:** `orders` in `deploy.csv` picks one of its army's
  programs (1, 2, …; 0 = stands still). The programs are in `ai_orders.evt`:

```
== army 2 orders 2 @9081A8
9081A8: 1F 03 AE 81   ; IF_TURN_GOTO      turn >= 3 -> 81AE
9081AC: 0A            ; ATTACK_IN_REACH
9081AD: FF            ; END
9081AE: 06 01 01      ; SEIZE_CASTLE      location 1 (Jungby)
9081B1: 06 00 01      ; SEIZE_CASTLE      location 0 (Chalphy)
9081B4: 18            ; ATTACK_ANY
```

  Each turn a unit runs its program from the top, and the first command that
  can act does. This one means "until turn 3, only attack what's in reach;
  from turn 3, march on Jungby, then Chalphy, then attack anyone". Change
  `03` to `01` and that group marches on turn 1.
- **Useful commands:**

| Command | Bytes | Meaning |
|---|---|---|
| `SEIZE_CASTLE` | `06 loc mode` | march on and take an enemy castle |
| `GUARD_CASTLE` | `07 loc mode` | go back to and hold one of its own castles |
| `RAID_VILLAGE` | `08 loc` | destroy a village |
| `RAID_ANY_VILLAGE` | `17` | destroy any village |
| `ATTACK_IN_REACH` | `0A` | attack only what it can reach this turn |
| `ATTACK_ANY` | `18` | go after any enemy |
| `ATTACK_UNIT` | `0D unit` | target one unit (word) |
| `MOVE_TO` | `09 flag bit x y` | walk to (x, y) unless the event flag is set; set it on arrival |
| `IF_TURN_GOTO` | `1F turn addr` | jump once the turn number is reached |
| `IF_FLAG_GOTO` / `IF_NOT_FLAG_GOTO` | `20`/`21 flag bit addr` | jump on an event flag |
| `GOTO` | `01 addr` | jump |
| `STOP` / `END` | `00` / `FF` | do nothing more this turn |

- **Settings and retreats** (v30; decoded from the game's code, see
  ROM_MAP.md). Settings change how later commands behave and then go on to
  the next line, so they go at the top of a program:

| Command | Bytes | Meaning |
|---|---|---|
| `FORMATION` | `0C shape facing` | (not yet seen working in a test) march as a group in a shape (0 none, 1 narrow wedge, 2 wide wings, 3 arrowhead, 4 triangle, 5 one row, 6 two rows, 7 single file, 8–9 columns two/three wide, 10 wide V, 11 zigzag, 12 ring, 13–14 clusters); facing 0 south, 1 west, 2 north, 3 east |
| `SET_MODE` | `02 m` | fight style for the rest of the turn: 0 Careful, 1 Normal (default), 2 Aggressive, 3 Never attacks, 4 Hold the area, 5 Stand still, 6 Never attacks/presses on, 7 Hunter |
| `PACE` | `03 n` | move only about n/256 of its movement each turn (`00` = full) |
| `SPARE_SLOT` | `04 slot` | never attack the player unit in that army slot (e.g. `04 12` spares Raquesis) |
| `RETREAT_IF_HURT` | `1E n 00 01` | go back to its castle to heal when HP ≤ n/256 (`4C` ≈ 30%) |
| `RETREAT_IF_GROUP_LOW` | `11 n` | go back to its castle when less than n/256 of its group is left |
| `RETREAT` / `RETREAT_IF_CLEAR` | `0F` / `10` | go back to its castle (always / when no enemy is near) |
| `HOLD` | `13` | stay in place |
| `ATTACK_IN_REACH_OR_GO_ON` | `0B` | attack what's in reach, else go on to the next line |
| `FOLLOW_UNIT` | `0E unit n` | stay within n tiles of a unit (word) |
| `IF_NO_TARGET_GOTO` | `22 addr` | jump when nothing can be attacked this turn |
| `REINFORCE_EVERY` | `14 n` | every n turns, sends out group members who are off the map (unconfirmed) |

- **Editing rules:** the same as the other `.evt` files (see "Adding new things").
  Jump addresses are the low 16 bits of an address in
  the same bank. A new line can jump to another command of the same
  program by its position instead: `@L3` is the program's 4th command
  (counting from 0), wherever the build puts it:

```
== army 2 orders 1 @9081A0
+ 1F 03 @L2   ; from turn 3, go to the third command
+ 00          ; until then: stay put
+ 18          ; attack anyone
+ FF
```
- **Old projects:** older `deploy.csv` files use `army` and `faction` for
  `orders` and `army_slot`, and they still build.

## Skills

`skills.csv` has one row per skill. Rows 1–29 are FE4's own skills; add rows
from id 30 up for new ones.

### Who has a skill

| Column | Gives the skill to | Notes |
|---|---|---|
| `personal_bit` | units that list it in their `skills` column | 24 bits; 22 and 23 are free |
| `class_bit` | classes that list it in `classes.csv` `skills` | 16 bits; 13–15 are free |
| `item_bit` | anyone carrying an item/ring that lists it | 16 bits; 13–15 are free |
| `units` | these units, e.g. `Sigurd;Ayra;769` | new skills only, no bit needed |
| `classes` | these classes, e.g. `Swordmaster;Bow Knight` | new skills only, no bit needed |

Bits are scarce, so for new skills use `units` and `classes`. They take names
or index numbers. Write the index when a name repeats: Finn has two records,
so he is `5` or `34`.

### FE4's own skills

`stat`, `amount` and `amount2` tune the built-in effects:

| Skill | What the numbers mean | Game default |
|---|---|---|
| Astra, Luna, Sol | activation % = `stat` × `amount` / 100 + `amount2` | Skl × 100 + 0 |
| Wrath | crit % when HP ≤ half | 100 |
| Charm | hit/avoid bonus given to nearby allies | 10 |
| Miracle | below `amount` HP, avoid + (`amount` − HP) × `amount2` | 11, 10 |
| Renewal | heals `amount` + random(`amount2`) HP per turn | 5, 6 |

- **`weapons`:** in FE4, Astra, Luna and Sol only trigger with swords. Set
  `weapons` to `any` and they trigger with any weapon except staves. Leave it
  blank, or set `sword`, to keep FE4's rule.
- **`stat`:** Str, Mag, Skl, Spd, Def, Res or Lck.

### New skills (id 30+)

The `effect` column picks what a new skill does.

**`stat`:** a permanent stat bonus, `stat` + `amount` (1–30), e.g. `Str` `5`.
It shows on the status page like a ring.

**`combat`:** battle bonuses, written in `bonus` with an optional `when`.

| Column | Values |
|---|---|
| `bonus` | `atk`, `def`, `hit`, `avoid`, `crit`, `speed` with + or −, separated by `;`. Prefix `foe_` to change the enemy's number instead. |
| `when` | blank = always, `attacking` (you started the fight), `defending`, `hp<=50`, `hp<=25`, `hp_full`, `ally_near` |

`ally_near` turns the skill into an aura: allies within 3 spaces of the skill
holder get the bonus, but the holder doesn't. The bonuses show in the battle
forecast. Examples:

| Skill | `bonus` | `when` |
|---|---|---|
| Death Blow | `atk+6` | `attacking` |
| Darting Blow | `speed+5` | `attacking` |
| Defiant Str | `atk+7` | `hp<=25` |
| Fortune | `foe_crit-100` | |
| Hit +20 | `hit+20` | |
| Rally | `atk+3;def+3` | `ally_near` |

**Skills from later games.** The activation rate is `stat` × `amount` / 100 +
`amount2`, like Astra; blank columns use the defaults below. `stat` can also
be `Lv` or `none`. `power` is the effect's strength.

| `effect` | What it does | Default rate | `power` |
|---|---|---|---|
| `aether` | ignores defence and heals the damage dealt (Sol + Luna) | Skl × 50% | |
| `ignis` | damage + a stat | Skl | `Def 50` (half Def) |
| `colossus` | damage + a stat | Str | `Str 100` |
| `vengeance` | damage + HP lost | Skl × 200% | `50` (half) |
| `deadeye` | damage × power % | Skl × 50% | `200` |
| `lethality` | defeats the enemy outright | Skl × 25% | |
| `sure_strike` | attacks always hit | Skl | |
| `great_shield` | blocks a hit completely (Pavise effect) | Lv | |
| `aegis` | damage × power % from magic or ranged hits | Skl | `50` |
| `pray` | survive a deadly hit with 1 HP (needs 2+ HP) | Lck | |
| `counter` | the attacker takes the same damage when hitting from 1 space (never below 1 HP) | always | `100` |
| `galeforce` | player units: after defeating an enemy, act again | always | |
| `lifetaker` | after defeating an enemy, heal power % of max HP | always | `50` |

- **When they trigger:** attack skills work like Astra/Luna/Sol. They are rolled
  when the unit's attack starts, apply to that whole attack, always hit, and
  show Luna's or Sol's battle effect. Defensive skills roll on each hit.
- **Nihil:** blocks both attack and defensive skills from the other side.
- **Weapons:** new attack skills work with any weapon except staves. Set
  `weapons` to `sword` for FE4's swords-only rule.
- **Counter:** its damage shows on the map after the battle, not in the battle
  animation.

### The Skills menu

New skills appear in the map menu's Skills list, after FE4's 18. Each one gets
its name, an icon, a type and a help text, and the bearers are listed just
like FE4's own skills.

| Column | Meaning |
|---|---|
| `menu` | `no` hides the skill |
| `icon` | borrow a listed skill's icon (`Pavise`, `Luna`, `Charm`…), use one of the six unused ones, `spare1`–`spare6`, or a picture of your own: `rally.png` for `skill_icons/rally.png` (kit v54) |
| `type` | `Combat`, `Field` or `Sword` |
| `description` | help text, wrapped to 3 lines; `/` forces a line break. Defaults to a short description of the effect. |

**Icons of your own** (kit v54): on the Skills page, **Your own picture…**
under a new skill's icon takes any picture, fits it to 16 × 16 and keeps it as
`skill_icons/NAME.png`. Icons are drawn with the 15 colours all skill icons
share, so each colour of your picture becomes the nearest of those; the
preview shows how it will look. Up to six skills can have pictures of their
own (they use the six unused icon slots, so fewer if a skill picks `spare1`–
`spare6` by name). The icon shows in the Skills menu and on the unit's status
page.

**On the status page** (kit v54): a unit's new skills appear in the row of
skill icons on the second page of its status (X on the map, then down), up to
7 skills in all. Press X there and pick one with left and right to see its
help text, the same as in the Skills menu; skills given to units by name
say "Personal skill", ones from a class say "Class skill".

**Limits:**
- The menu holds 32 rows, so up to 14 new skills can be listed.
- The names share 57 spaces 8 pixels wide. A name like "Vengeance" uses 7 and
  "Rally" uses 3, and a name can be at most 56 pixels.
- Help text is limited to 3 lines of about 96 pixels each. The build tells you
  when something doesn't fit.

### Other limits
- Changing the names of FE4's own skills in the menu isn't supported yet.
- The effects of Pavise, Adept, Vantage, Accost, Pursuit and Paragon are fixed.
  Who has them can still be changed.

## Generation 2

Everything about who the children are and what they get from their parents
is in `units_children.csv`, `lovers.csv` and `gen2_rules.csv`.

### How children are born

At the end of chapter 5 FE4 makes each married mother's two children, then
sends the generation-1 cast away. The kit replaces that step:

- Any unit can be a child's **`parent`**, father or mother. The other parent
  is whoever that unit married. FE4's pairs are the defaults: Ulster and
  Larcei are Ayra's, Ced and Fee are Erin's, and so on.
- To tie Ced to Lewyn instead of Erin, write `Lewyn` in Ced's `parent`. Ced is
  then Lewyn's son with whoever Lewyn marries. Fee stays Erin's daughter.
- A parent can have any number of children: give several rows the same parent.
- Children are made in row order, one couple at a time.

### `units_children.csv` columns

| Column | Meaning |
|---|---|
| `parent` | the unit the child is tied to (name or ID) |
| `always` | `yes`: born even if that parent has died. FE4 does this for Deirdre and Ethlyn. The parent still has to have married |
| `born_flag` | event flag set when the child is born. Scripts test it to choose the child or the substitute. Fixed for FE4's own children; new children get one from 128 up when left blank |
| `substitute` | who appears instead when the child isn't born (Rodolbahn for Ulster, …) |
| `joins` | for new children: the chapter (6–11) whose opening adds them to Seliph's army |
| `inherit_skills` | which of the parents' personal skills pass down, e.g. `Pursuit;Astra`. Blank on FE4's own children means none; blank on a new child means all |
| `growth_father`, `growth_mother` | percent of each parent's growth rates the child gets. FE4: 100 from the same-gender parent, 50 from the other |
| `stats_father`, `stats_mother` | percent of each parent's stats added to the child's base. FE4: 20 and 10 |
| `heir` | `father` or `mother`: whose holy blood passes in full and whose items the child inherits |

Example (Ced as Lewyn's son, with more of his father's growths):

```
index,_name,...,parent,always,born_flag,substitute,joins,inherit_skills,growth_father,growth_mother,...
53,Ced,...,Lewyn,,25,Hawke,,Pursuit;Adept;...,120,50,...
```

### New children

Add a row to `units_children.csv` with the next free ID (769, or after your new
generic units). Fill in at least `class`, `level`, `gender`, `parent` and `joins`.
Blank cells get defaults.

- **`name_id`** defaults to an empty name slot (570–575). Name it in
  `names.csv`, e.g. `character,570,Kian`. The build stops if a new unit has no name.
- **`portrait`:** borrow one, e.g. `Lex`.
- **`slot`** (the army and love slot) defaults to the substitute's slot, or to
  128 (none) if there is no substitute.
- **Joining:** `joins` adds the child at the start of that chapter (or the
  substitute, if the child wasn't born). The commands go into the chapter's
  opening scene. To recruit them some other way, write your own events and
  test the child's `born_flag`.

Limits of new children:

- **Saves.** FE4's save slot is nearly full at the start of chapter 6: about
  1,900 of its 1,982 bytes with the usual 17 children. Every extra child who
  is born adds about 50 bytes, so one extra child fits. More than that can
  break saving. The build prints a note when more than 18 children can be born.
  Substitutes cost nothing extra.
- **Love.** New children have no love slot, so they can't fall in love or have
  lover conversations.
- **Unit lists.** Lists such as the Unit list draw names from a pre-drawn sheet,
  and generation 2's sheet has room for about 5 more tiles (one short name).
  - Any further names show blank in those lists only. Status pages, battles
    and dialogue show them normally.
  - Renamed characters are redrawn in their sheet when they fit.
- **Memory.** FE4 keeps children in a heap that holds exactly 17. Extra
  children go in the generation-1 heap, which the departing cast frees.

### Substitutes

Changing `substitute` puts the new unit wherever a script picks between the
child and the substitute, such as the chapter-6 opening.

- Conversations written for the old substitute still use the old one. Edit
  those in `events/` if needed.
- A generation-1 character used as a substitute shows a wrong name in unit
  lists, because the lists use generation 2's name sheet.

### `lovers.csv`

One row per woman–man pair the game tracks. Generation-1 women pair with
generation-1 men, and generation-2 women with generation-2 men.

| Column | Meaning |
|---|---|
| `start` | love at the start of the chapter, in points: `0`–`2530` in steps of 10, `499`, or `no` (never) |
| `growth` | love gained every turn they stand near each other; negative values lower it |

At 500 points they become lovers.

### `gen2_rules.csv`

| Rule | FE4 | Meaning |
|---|---|---|
| `gold_divisor` | 10 | a child's gold = (mother's + father's) / this + `gold_base` |
| `gold_base` | 2000 | |
| `stat_cap` | 15 | highest inherited Str, Mag, Skl, Spd, Def and Res (not HP or Luck) |

### Testing a chapter (and generation 2) quickly

`fe4teststart.py` (1.1; `dev/ch6start.py` still works and does the same)
makes a test copy of your built ROM whose New Game goes to one chapter. The
Maps page's **▶ Test this chapter** does this for the chapter on screen and
opens it in the PC port.

- **Chapters 1-5:** New Game opens the Prologue, and every chapter before the
  one you asked for ends right after its opening scene. Press A through the
  scenes and save in any slot at each Save Game screen; the next chapter opens
  with the army carried over. Units that join later in a chapter (talks,
  visits) aren't there.
- **Chapter 6 and on:** as below.

```
python fe4teststart.py myhack.smc test3.smc --chapter 3
python fe4teststart.py myhack.smc test6.smc --marry Lewyn-Ayra,Lex-Erin --single Bridget
```

The children are born through the real transition, with your parent links and
rules. Generation-1 stats are their starting values, so the children come out
weaker than in a full playthrough.

`--chapter 7` or `--chapter 8` opens that chapter instead (kit v51), to test a
hack's later maps, events and AI. The army is then only the units that chapter
adds itself, since the earlier chapters didn't run.

`--chapter 9`, `10` or `11` (kit v52) gets there the game's own way: New Game
opens chapter 6, and every chapter before the one you asked for ends right after
its opening scene. Save in any slot at each Save Game screen and the
next chapter opens with the army carried over, as at a real chapter end. That
army is chapter 6's (Seliph, Oifey, Shannan and the children placed there),
since the recruits of chapters 6-10 never had their turns.

```
python dev/ch6start.py myhack.smc test10.smc --chapter 10
python dev/ch6start.py myhack.smc testend.smc --ending
```

`--ending` goes on through the Final Chapter too: its opening scene runs straight
into the ending (scene 412: Belhalla taken, the farewells, the epilogue and the
chapter records), to check a hack's ending, its text and its music.

## Names

`names.csv` has one row per name the game draws. Change the `name` column to rename it.

| `kind` | `id` is |
|---|---|
| `character` | the `name_id` from the unit files (Sigurd = 0) |
| `class` | the class number (`classes.csv` index) |
| `item` | the item number (`items.csv` / `rings.csv` index) |
| `castle` | the castle number (`castle_id` in `locations.csv`) |

- **How it works:** Project Naga stores English names as pre-drawn pictures,
  so the build draws the new name with the game's own name font. That font
  was lifted from the existing names and re-draws them pixel-for-pixel. The
  new picture goes into free space.
  - Castles are drawn in all five places they appear, including the map's
    terrain window.
  - The class and item text tables are updated too.
- **Characters you can use:** letters, digits, spaces and `. , ' - ! ? : / & ( )`.
- **Length limits:** the build stops if a name is too wide for its window.
  Roughly 7–9 letters, depending on the letters.

| Kind | Widest |
|---|---|
| Characters | 7 tiles (56 px) |
| Classes | 8 tiles |
| Items | 9 tiles |
| Castles | 7 tiles |

- **Several slots per name:** generic units share names such as "Verdane", and
  each slot is renamed separately. To rename one enemy group, give its units
  a `name_id` of their own.
- **Empty slots:** character slots 570–575 are empty and listed too. Use
  them to name new units.
- **Unit lists:** the Unit list and similar screens use a separate pre-drawn
  sheet per generation. Renamed player characters are redrawn there too, when
  the sheet has room (see "Generation 2").
- **Not covered:** names inside dialogue are ordinary text in
  `events/dialogue.txt`.

## Adding new things

**New first-generation characters (1.2).** The game keeps 24 places for
characters (`slot` in `units_playable.csv`), one per first-generation character
and shared with a second-generation child or stand-in, and every place is
used. A new character takes the place of someone your story leaves out: add a
row to `units_playable.csv` with the next new unit number and that person's
`slot` (the **+ New character** button on the Characters page copies their row
and gives it a free name). Their love, children and stand-in rules come with
the place, so don't have both in your army. "In Sigurd's army from the
Prologue" also swaps them into Sigurd's army and the Prologue's opening group.
Verified: a new Cavalier in Arden's place started in Sigurd's army and played
two turns. Like new children, the name can be blank in unit lists that have
no room left for drawn names.

**New chapters (2.5).** The game has 12 chapters; a hack can add 6 more
(numbered 12-17). **Chapters…** on the Events page or the Maps page (or
"Chapters" in Ctrl+K) shows the order the game plays them in and adds one: give
it a name, the chapter it comes after (6-10, or another new chapter) and the
chapter it starts as a copy of (6-10). The new chapter gets its own events file
(`events/ch12_ch12.evt`, its scripts copied from the template, with its own
copies of the deploy lists those scripts bring in), its own map
(`maps/ch12_ch12.csv`), its own songs and map size; paint its map, place its
units, add events and test it with **▶ Test this chapter** like any other.
**Chapter title…** on its map gives it its own title card (2.6; the card
has no "Chapter N" line above the title, since the game's lines name the
game's chapters), and the save screen and the title screen's save list show its
name. Its castles and villages are its own (2.7: copies of the template's rows
in `locations.csv`; move, add or remove them on its map). Its scenes start
shared with the template: on Events, a scene or message the new chapter shares
says so, with **Make it this chapter's own**, which gives the chapter a copy (and
copies of the messages it shows) so its words can change on their own; changing
a new chapter's opening on Maps does that by itself. Its armies are its own
(2.8: new rows of `armies.csv`, with their own copies of the AI programs in
`ai_orders.evt`, so changing an army's castles or orders on Armies & AI leaves
the template alone), and so is its arena (2.8: its own rows of `arena.csv`). Its
map tiles are the template's, as you change them there, until **Give it tiles of
its own** in the note above its map (2.9): then it gets its own copies of the
template's terrain rows (`map_terrain.csv`), redrawn tiles (`maps/tiles/chNN/`)
and tile set picture (`maps/tilesets/chNN.png`), and **Edit tile…** and **Map
picture & tile set…** work on it alone; `tiles` = `own` in `new_chapters.csv`
records it. **Show … tiles again** goes back (its own go; Undo brings them back). The event flags the shared scenes and talks ask
about (they name the template) are the new chapter's own, so they work in it as
they do in the template (2.8; before, a copy of chapter 8 took the wrong branch
in its opening scene). Saving in a new chapter and loading the save from the title
screen work (2.7 fixed the title screen hanging on such a save). In the project, `new_chapters.csv` lists them (`chapter,after,like,
name`). New chapters go in the second generation because the game treats every
chapter from 6 on as the second generation, and before the Final Chapter because
the ending follows it. Only the newest can be deleted. How the game is changed:
ROM_MAP.md, "Everything the game looks up by chapter number". Verified in the
emulator: a copy of chapter 8 plays exactly as chapter 8, its armies' turn included; a copy of chapter 9 put
after chapter 6 opens from chapter 6's Save Game screen; an edited copy shows its
own map and its own units.

**New classes (2.4).** The game has 72 classes; a hack can add 8 more
(72-79). **+ New class** on the Classes page asks for a name and a class to
start from, and the new class gets a copy of that class's everything: stats,
growths, weapon ranks and skills (a row in `classes.csv`), map sprite (rows in
`map_sprites.csv`), map battle figure (`map_battle.csv`), battle looks (rows
past the game's 206 in `battle_anims.csv`), and how the game treats it (mounted,
flying, armored, magic) and how the computer plays it. Change any of it
afterwards on the usual pages; give units the class on Characters, Maps or
Balance. In the project, `new_classes.csv` lists each new class and the class it
started from (`class,like`); the name is a `class` row in `names.csv`. When the
ROM is built the game's class directory, kind and AI tables, sprite list
directory and battle-look table move to free space with the new entries added
(ROM_MAP.md, "Everything the game looks up by class number"). The limit of 8 is
the game's name list: the places after class 79 hold other names. Only the
newest added class can be deleted, and only once no unit uses it. Verified in
the emulator: the Prologue's axe fighters in a new class (a Barbarian with Str
base 15) look the same and have Str 15. Promotions are per character, so a new
class is promoted into by giving a character it on Characters.

**Enemy stats (2.4).** Generic soldiers have no stats of their own: the game
gives each one its class's base plus the class growth × its level ÷ 100,
rounded down, for HP, Str, Mag, Skl, Spd, Def and Res (no cap, no Luck; a
Power, Magic, Skill or Speed ring adds 5, and holy blood adds its bonus). Balance
(Enemies), the Classes page and the unit card on Maps show these numbers.

**New armies (1.2).** Rows in `armies.csv` past army 71 are new armies: `name`
(a castle name), `unk1`/`unk2` (copy them from an army on the same side) and
`orders_like` (an existing army whose AI programs it uses; they are shared,
so changing one changes both). Since 2.8 a new army can have programs of its
own: blocks `== army N orders k @addr` in `ai_orders.evt` for an army N past
71 are laid out as new programs (the address names the bank and where the
copied commands came from; jumps inside the block follow it), and take the
place of program k of `orders_like`. **+ New army** and new chapters write such
copies, so their armies' orders change on their own. The build moves the army
table to free space and points the game's lookup (`$86:C55A`) at it. A chapter uses an army when
its opening sets it into a slot: `4B slot army`, its relations to the other
slots (`4D 01 a b` enemies, `4D 02 a b` allies) and `50 slot 00 00 00 00`.
The **+ New army** button on the Armies & AI page writes all of that (the new
army gets the relations of the army it copies and is allied with it). Then
place units in it on the Maps page. Verified: units in a new army in the
Prologue through two turns.

**New enemies in a chapter.** Add rows to `deploy.csv` with the next entry
number in a list, e.g. `0.34` and `0.35` after the Prologue's `0.33`.

- Fill in every column. `army_slot` 1 is the Prologue's Verdane army, and
  `orders` 0 makes a unit stand still.
- To remove an entry, delete its row.
- Each list is spawned by an event `DEPLOY` command, so its units appear when
  that command runs. List 0 is the Prologue's opening army.
- Lists that grow move into free space automatically (about 4.6 KB is free).
- New lists 58-127 (1.1): the build moves the list directory to bank
  `$81`'s free space and points the game's four readers at it. Bring a new
  list in from a scene (`4A 4E nn`, as the game does); the Maps page's
  **Reinforcements arrive here…** writes the event and the scene for you.
- Units of your own army (army slot 0) come from the army's members; a list
  only places them. A soldier put in slot 0 doesn't appear, so the editor
  keeps soldiers in the other armies.

**New unit types.** Add rows to `units_generic.csv` with IDs from 769 up:
769, 770, … (new children in `units_children.csv` share the same numbering).

- IDs 570–768 aren't units: the game's scripts use them for the portraits of
  people who only talk (narrators, villagers). The kit keeps them that way.
  - Projects from before v12 that start at 570 still build, with a note.
  - Saves now keep unit IDs in 10 bits instead of 9, so units past 511 survive
    saving and loading. That makes saves from an earlier build of your hack
    unreadable.
- Copy `char_id` and `name_id` from the unit you based it on, e.g. `69` and `68`
  for a Verdane axe fighter. Menus take the name from `name_id`, and the
  battle screen takes it from name slot `char_id − 1`.
- Then use the new ID in `deploy.csv`, `arena.csv` or `armies.csv`.
- About 100 new units fit (1.1: the first ones go where the game's old unit
  table was, the rest into bank `$83`'s free tail with the new table).

**New script commands.** In any `.evt` file (`events/chNN_*.evt`,
`events/scenes.evt`, `ai_orders.evt`), a line starting with `+` adds a
command after the line above it, and deleting a line removes a command:

```
908040: 30 FF 01 00   ; RUN_SCENE scene 1
+ 57 01 00 7B         ; new: Sigurd starts with the Speed ring
908044: FF FF         ; END
```

- A block that changes size is moved into free space and everything that
  starts it is repointed. That means the chapter header, the scene table or
  the army's orders list.
- Jumps inside the block are fixed up. Write jump targets as the original
  addresses shown in the file.
- The build checks each new command against the game's own length rules and
  names the line if one is wrong.
- Some AI programs share code with one listed earlier, marked
  "(shared, listed above)". Add commands to the earlier program instead.

**New messages.** In `events/dialogue.txt`, a block headed `@N00001`
(`@N` and five digits) is a new message. Use it in any `.evt` file by
writing `@N00001` where its 3-byte address goes:

```
+ 0C @N00001          ; SC_TEXT  a new line of dialogue
```

- The build puts new messages into free space and fills in their addresses.
- The editor makes these for you when you add an event or a step.

**New conversations (scenes).** 88 of the 562 scenes are empty and nothing
starts them. The editor uses those for new events: it writes the scene in
`scenes.evt` under its `scene N` label and starts it with `RUN_SCENE`.
Only one scene plays per event check, so an event should start one scene.

## Also included

- **`ROM_MAP.md`:** every offset and field, how each one was verified, and the engine routines found so far.
- **`map_editor.html`:** the map painter described above, also usable as a hosted page.
- **`fe4locations.py`:** castles, villages, shops, village gold and arenas.
- **`fe4armies.py`:** armies and the enemy AI program decoder.
- **`fe4names.py`, `fe4font.py`:** name drawing and the name font.
- **`fe4skills.py`:** skill tables, effect numbers and the hooks for rates and new skills.
- **`fe4skillfx.py`:** the engine code for new skills: combat bonuses, attack and defensive skills, kill triggers, and the extra `units`/`classes` lists.
- **`fe4skillmenu.py`:** the Skills menu extension: names, icons, help text and bearers.
- **`fe4studio.py`, `studio/`:** Builder of the Holy War, the visual editor: a small local web server with the interface in `studio/` (fonts: Pirata One and Alegreya Sans, SIL Open Font License, see `studio/fonts/`).
- **`fe4gfx.py`:** pictures for the editor without Pillow: portraits (tables at `$8B:9A88`, `$8A:B4F9`, `$8A:B7E1`) and each chapter's tile sheet with its terrain.
- **`fe4project.py`:** project files with undo, shared by both editors.
- **`fe4editor.py`:** the app's entry point and the classic table editor (`BuilderOfTheHolyWar.exe` is this, packaged for Windows).
- **`fe4rando.py`:** the randomizer.
- **`fe4gen2.py`:** generation 2: parent links, inheritance, new children, substitutes, love tables.
- **`asm65816.py`:** the small 65816 assembler those hooks are written with.
- **`fe4maps.py`, `fe4lz.py`:** map export/import and the game's compression format.
- **`fe4events.py`:** the event/scene/dialogue decoder used by `extract` and `build`.
- **`cpu65816.py`:** a small 65816 CPU emulator. It measures command lengths by running the game's own handlers.
- **`dis65816.py`:** a 65816 disassembler for reading the game's code: `python dis65816.py rom.smc 848397 40 --m16 --x16`.
- **`dev/`:** the headless test harness used to verify edits, `ch6start.py` (see "Generation 2"), plus `snes9x_trace.patch`.
  - `selftest.py` (1.3.1): `python dev/selftest.py ROM WORKDIR` extracts your ROM and checks that an unedited
    build is byte-identical, that every page's data loads for every chapter, and that one edit of each kind
    (characters, items, classes, map units, win conditions, arriving characters, talks, castle-less
    chapters, undo/redo) survives a build and a re-extract. It prints one line per check.
  - `pagetour.js` (1.3.1): `node dev/pagetour.js URL SHOTS` (needs Playwright) opens every page and every
    chapter in a running editor, clicks through the map's right-click cards and reports any errors.
  - The patch adds read, write and exec tracing to Snes9x (upstream commit `1bcc369`).
  - It's how the engine routines in `ROM_MAP.md` were located.
  - To build it, apply the patch, then run `make` in `snes9x/libretro`.
