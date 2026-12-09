# FE4 (Project Naga) ROM map

Built from: `Fire Emblem Genealogy of the Holy War - Copy.smc`
(8 MB + 512-byte copier header; headerless SHA-1 `2b6eb74646a527ba293b0e004db3e0134a28dc6c`).

- **Mapping:** ExHiROM (header map byte `0x35`). Internal name `FIREEMBLEM4`.
  The header exists at both `0x00FFC0` and `0x40FFC0`. Emulators read the
  second copy, which declares 8 KB SRAM.
- **Checksum:** 16-bit sum of all 8 MB. `fe4hack.py build` rewrites it in both headers.
- **Offsets:** all offsets below are headerless file offsets. Add `0x200` for the
  `.smc` file. Bank `$C3`/`$83` = file `0x03xxxx`.
- **Layout:** the original 4 MB game lives in `0x000000-0x3FFFFF`. Naga's
  English text, name tables and new code live in `0x500000+`, and script
  text starts around `0x600000`.
- **Free space the kit writes to:**
  - `$70:0000–$7D:EFFF`: edited dialogue (from `$70`) and maps (from `$78`)
  - `$7D:F000–$7D:FFFF`: code hooks (village gold)
  - the zero-filled tail of each chapter-info bank, after a 32-byte gap:
    `$86` 1,370 bytes, `$90` 2,528, `$B0` 324, `$B1` 618, `$B2` 298.
    Longer armory lists and new arena tables go here, since their pointers
    are 16-bit. Grown chapter scripts, scenes and AI programs go here too
    when they fit (scenes also use `$70–$7D`).
  - `$81` tail (4,664 bytes): grown deploy lists
  - `$83` tail (2,108 bytes): the enlarged unit pointer table and new units

Status key: **V** = verified by editing the ROM and checking the running game;
**C** = consistent across all records and the game's own data but not
edit-tested; **?** = unknown, kept as raw.

## Text encoding (Naga name tables)

| Byte | Meaning |
|---|---|
| `0x10–0x29` | `A–Z` |
| `0x2A–0x43` | `a–z` |
| `0xBF` | space |
| `0x48` | `'` |
| `0x01` | end of string |

Name slots are 16 bytes each:

- Characters: `0x500000`. The name starts at +8; the first 8 bytes are a VWF tile header.
- Classes: `0x506200`
- Items: `0x506700`
- Skills: `0x507A00`. 32-byte blocks with the name at the end.

### Pre-drawn names (V)

- **Slot table:** 16-byte slots at `0x500000`. Naga draws names from them
  with `$51:1321`, and the tiles are DMA'd or copied by `$51:0C63`.

| Slots | What | Layout |
|---|---|---|
| 0–575 | characters, by name ID | `[width][ptr24]`, text at +8 |
| 576–647 | classes | slot 586 (female Paladin) repeats 585 |
| 768–799 | terrain names | |
| 800–845 | castle names for the map terrain window | `[w][ptr24]` normal, `[8][ptr24]` centred in 64 px, `[w][ptr24]` right-aligned; 4 text bytes |
| 1024–1145 | items | second variant at +4, right-aligned in the same width |
| 1280–1325 | castles | second variant at +4: 8 tiles, right-aligned |

- **Graphic format:** 2bpp, top tile row then bottom row (16 px tall).
  Colour 2 = letter, 3 = outline, 0 = clear.
- **Font:** 1-px strokes with an outline. Neighbouring glyphs share their
  outline column, letter strokes are 1 px apart, and a space adds 3 px.
  - `fe4font.py` holds the glyphs, extracted from 425 names. It re-renders
    them pixel-for-pixel.
  - `I` and `l` are drawn identically.
- **Verified in-game:** renaming Sigurd, the Knight Lord class, the Steel
  sword and Chalphy shows the new names on the map, the status page, the
  castle view and the terrain window.

## Units: 569 records, IDs 1–569 (V)

Every unit in the game has one record: playable characters, children,
substitutes, bosses, NPCs and generic enemies.

- **ID lookup:** bank `$83` starts with a directory of word offsets.
  `$83:8002` (`0x038002`) gives the offset of the unit pointer table, which
  is `0x2DF5`, so the table is at file `0x03ADF5`.
- **Pointers:** ID *n* lives at `0x38000 + 0x2DF5 + word[n−1]`. Word 0 doubles
  as the table length (`0x472` = 569 × 2), because the records start right
  after the table. This is routine `$84:8481`.
- **Record type:** the first byte selects one of four formats. Spawning
  (`$84:8397`) dispatches through the jump table at `$84:83B0`.
- **Adding IDs (V):** `$84:8481` computes `CLC; ADC base; ADC #$8000`, keeping
  the carry of the first add. It also rejects IDs whose `(n−1)·2` is not below
  word 0.
  - `add_generic_units` rebuilds the table in bank `$83`'s free tail (2,108
    bytes from `$83:F7C4`) as `[table][copy of unit 1][new records]`, so
    word 0 is still the exact table size.
  - Pointers to records below the new table are stored minus 1, to cancel
    that carry.
  - **Pitfalls:** a table with a loose bound (word 0 larger than the table)
    crashes at chapter start, and so does ignoring the carry. Both were seen
    in testing.
  - **Verified:** new unit 570 (Paladin, level 15, Javelin) deployed in the
    Prologue shows correctly on its status page.
- **Room for new units (1.1, V):** once the table is rebuilt the old table
  (1,138 bytes at `$83:ADF5`) is free; new records go there first (87 fit),
  then the tail. Verified: records 769-770 in the old table and 808 in the
  tail deploy with their class and items. About 107 new units fit in all.
- **IDs 570–768 (V):** not units. The portrait table (`$8B:9A88`, read only by
  `$84:861C`) has 768 entries, and scripts use 570–768 for the portraits of
  people who only speak. A unit at 570 changes those portraits; in testing it
  hung the opening narration.
  - Since v12 the kit pads the pointer table to 768 (padding points at the
    copy of unit 1), so new units start at 769.
  - A JSL at `$84:8491`, in place of the bound check, still answers "no such
    unit" for 570–768.
- **Save format (V):** `$91:EFC4` lists the bit widths of each saved unit's
  header. The unit ID is 9 bits (max 511), so any unit past 511 loads as
  someone else. The kit makes it 10 bits when units are added.
  - Slots are 2 KB (`$30:6000` + slot × `$800`), and the checksum covers
    `$7BE` bytes.
  - At the start of chapter 6 a save uses about 1,890 bytes. Each extra
    child costs about 50.
- **Names by ID (V):** `$84:84F6` (battle screen, a child's parents) draws
  name slot ID − 1 through Naga's `$51:0C00`. For IDs past 569 the kit reads
  the record's `name_id` instead.

| Type | Size | Count | Who |
|---|---|---|---|
| 0 | 38 | 46 | Playable with fixed stats: all of gen 1, plus gen 2 substitutes (Shanan, Oifey, Hannibal, Julia…) |
| 1 | 12 | 17 | Playable children with inherited stats: Seliph, Leif, Altena, Ulster, Larcei, Lana… |
| 2 | 38 | 53 | Named NPCs and bosses with personal stats, growths and blood (Eldigan, …) |
| 3 | 13 | 453 | Class-based units: generic enemies and most bosses (Gerrard, DiMaggio, …) |

Unit objects in WRAM hold a long pointer into the record: +13 for types
0 and 2, +1 for type 3.

### Types 0 and 2: 38 bytes

| Off | Field | Notes |
|---|---|---|
| 0 | type | |
| 1 | HP | absolute (V) |
| 2–8 | Str Mag Skl Spd Def Res Lck | **added to class bases**; Lck is absolute because classes have no Lck (V) |
| 9 | class | (V) |
| 10 | level | (V) |
| 11 | authority | leadership stars (V: Sigurd 2★) |
| 12 | gold ÷1000 | (V) |
| 13–14 | char ID | equals the record's ID |
| 15–16 | name ID | index into the name table at `0x500000` |
| 17 | army slot | a child and the substitute who replaces them share a slot (Larcei 17 = Radney 17) |
| 18 | gender | 0 male, 1 female |
| 19 | ? | |
| 20–27 | growths HP Str Mag Skl Spd Def Res Lck | (V: a level-up with 100% Str/Skl/Def and 0 elsewhere raised exactly Str, Skl, Def) |
| 28–30 | skills | 24-bit field, see below (V) |
| 31–34 | holy blood | 13 × 2-bit slots, LSB first: 0 none, 1 minor, 2 major (C: matches canon for every character) |
| 35–37 | items | type 0: item **instance** IDs (V). Type 2: item **type** IDs (C). `255` = empty |

### Type 1: child, 12 bytes

| Off | Field |
|---|---|
| 0 | type |
| 1 | class |
| 2 | level |
| 3–4 | char ID |
| 5–6 | name ID |
| 7 | army slot |
| 8 | gender |
| 9–10 | item instances |
| 11 | heir: 1 = father (his blood in full, his items), 0 = mother |

Stats, growths and blood are inherited from the parents at runtime.

### Type 3: class-based, 13 bytes

| Off | Field |
|---|---|
| 0 | type |
| 1–2 | char ID |
| 3–4 | name ID |
| 5 | class |
| 6 | ? (0 bosses, 255 generics) |
| 7 | level |
| 8 | authority |
| 9 | ? (1 bosses, 255 generics) |
| 10–12 | item **type** IDs |

Stats come from class bases plus class growths × level. Verified: making unit
69 a Lv 15 Swordmaster with item 2 spawned a Silver-sword Swordmaster.

**How a class-based unit's stats are worked out (2.4, V).** Nothing is stored: every stat getter
(table below) checks the handle's type and, for type 3, calls a per-stat routine (`$84:FB98` HP,
`$84:FBC0` Str, `$84:FBE8` Mag, `$84:FC10` Skl, `$84:FC38` Spd, `$84:FC60` Def, `$84:FC88` Res) that
loads the class growth (`$84:A78D`…) into `$4C` and the class base (`$87:A4F9` HP, `$87:A511` Str …
`$87:A589` Res; class record via `$057A`, from `$84:A084`) into `$4E`, then `$84:FB61`:
`stat = base + floor(growth × level / 100)` (multiply `$80:A096`: `$4C`×`$4E` → `$50`/`$52`; divide
`$80:A17E`: `$50`/`$52` → `$50`; level = record + 7). The named-unit path caps at 30 (HP at 80); the
type-3 path branches past the cap, so generic stats are **not capped**. The getter then adds the
holy-blood bonus (`$84:A6B6`, none for generics) and +5 when the unit's item bits (`$84:97BA`) have
`$80` (Power ring, Str), `$40` (Magic ring), `$20` (Skill ring) or `$10` (Speed ring). Luck has no
type-3 path: `$84:9DE8` returns `$FFFF` for them. Verified by running the game's own getters (kit
`cpu65816`) on every class-based unit in the Prologue's WRAM: all match the formula except one Lv 20
Warrior carrying two Skill rings (+5 Skl).

Item loading (`$84:F0E9`) dispatches on type: types 0/1 look up pre-created
instances, while types 2/3 create a fresh item of the given type.

**Holy blood slot order:** Baldur, Naga, Dain, Nova, Odo, Ullur, Neir, Fala,
Tordo, Forseti, Bragi, Hezul, Loptyr.

**Skill bits (V):** these were mapped by giving Sigurd one bit at a time and
reading the in-game Skills screen.

| Bit | Skill | Bit | Skill | Bit | Skill |
|---|---|---|---|---|---|
| 0 | Wrath | 8 | Critical | 13 | Sol |
| 1 | Pursuit | 9 | Vantage | 16 | Renewal |
| 2 | Adept | 10 | Accost | 17 | Paragon |
| 4 | Charm | 11 | Astra | 20 | Bargain |
| 6 | Nihil | 12 | Luna | | |
| 7 | Miracle | | | | |

Bits 3, 5, 14, 15, 18, 19 and 21–23 don't show up as skills. Bit 18 is set on
Quan, Ethlyn and Finn, so it's probably a story flag. Pavise, Steal and Dance
come from classes.

## Deployment lists: `0x01C000` (`$81:C000`), 58 lists (V)

The directory holds 58 word offsets from `0x1C000`. Each list is a run of
8-byte entries ending with char ID `0xFFFF`.

| Off | Field |
|---|---|
| 0–1 | char ID |
| 2 | X |
| 3 | Y |
| 4 | leader flag (1 = army leader; 254/255 = special, e.g. Gerrard stays in his castle) |
| 5 | AI orders: program number in the army's list (1-based, 0 = none) (V) |
| 6 | army slot (0 player; others filled per chapter by event `$4B`) (V) |
| 7 | slot/formation index |

- **How lists are used:** event command `$86:91A7` takes a one-byte list
  number and spawns that list through `$84:87BA`. List 0 is the Prologue's
  opening army.
- **Verified:** moving entry 0.0 by one tile changed exactly that unit's Y in
  RAM (`$7E:4507`), its pixel Y (`$7E:4627`) and the occupancy grid. Moving it
  to (60, 14) spawned it next to Sigurd.
- **List 57** has no terminator before unrelated data, so the tools stop it at `0x1EBBC`.
- **Inline lists:** a second event command (`$86:91CD`) deploys lists stored
  inline in event scripts. Those aren't extracted yet.

- **Growing a list (V):** `$86:91A7` sets `$24` = `$81:C000` + directory
  word, so a list can live anywhere in `$81:C000–$81:FFFF`. Grown lists move
  to the free tail (4,664 bytes from `$81:EDC8`). Verified: two extra Prologue
  entries, one of them new unit 570, spawn at their positions.
- **More lists (V, 1.1):** four routines load the directory with `LDA #$C000;
  STA $24` and then add a list's word through `$82:F4DE` (`$24` + word at
  `$24` + 2n): `$86:9146` (AI regroup), `$86:91B2` (event `$4E`), `$86:91E0`
  (`$4F`) and `$84:C7F0` (one entry). The build moves the directory to the
  `$81` tail with 128 words relative to its new address and patches the four
  immediates (`fe4lib.DEPLOY_DIR_READERS`); unused lists point at a shared
  `FF FF`. `$0D7D` (the list number `$4E` stores) is only written. Verified:
  list 58 deployed from the Prologue's opening scene, and from new turn
  events.
- **Your army (V):** entries with army slot 0 only place units the player
  army already has (Arden's `0.25`); a generic unit there doesn't appear.
- **Bringing a list in (V):** as the game does, from a scene (`4A 4E nn`).
  Deploying from the opening script before its scene does nothing (the map
  isn't set up yet). A bare `4E nn` as a second command after a trigger's
  `RUN_SCENE` runs on every event check (25 copies of the list, then a
  crash; see "One action per trigger"), so the editor never writes one.
- **Start-of-turn events (V, 1.1):** condition `$01 [flag] [turn word]`
  (mode `$20`) is checked as each turn starts (`$81:AD08`), with `$0EBD` =
  `$0D8F` *before* the turn counter goes up, so `01 xx 02 00` fires as turn 3
  starts (verified: its list came in then); `FF FF` = every turn. The editor
  writes `$01`, first in the trigger list (see "One action per trigger").
- **Castle taken (V, 1.2):** condition `$02 [flag] [army slot word] [location word]`
  (mode 1) is checked by the task that runs when an army captures a castle
  (`$87:C056` → `$87:C1E8`; `$0EBD` = the army slot from `$1017,X`, `$0EBF` = the
  location from `$0FD7,X`). Army slot 0 = your army. Every chapter's ending but
  chapter 2's is one of these (the Prologue's `02 01 00 00 02 00` = you take
  Evans); chapter 2 ends from its structured tail. Earlier notes called this a
  turn condition: it is not.

### Runtime RAM, for debugging

| Address | Contents |
|---|---|
| `$7E:4440+` | unit X array (words) |
| `$7E:44F0+` | unit Y array (words) |
| `$7E:4627` | pixel Y (one example address) |
| `$7E:169EE` | occupancy grid, 64 tiles wide |
| unit object + `0x22` | EXP |

## Classes: `0x038FC5`, 72 × 31 bytes (V)

| Off | Field |
|---|---|
| 0 | ? (20, or 1 for Pegasus Rider, Dracorider, Archer, Myrmidon) |
| 1 | base HP |
| 2–7 | base Str Mag Skl Spd Def Res (V) |
| 8–14 | class growths HP Str Mag Skl Spd Def Res (used by generic units) (C) |
| 15–24 | weapon ranks: sword, lance, axe, bow, staff, fire, thunder, wind, light, dark (`0`=A `1`=B `2`=C `3`=none) (V) |
| 25 | movement (V; the status screen shows only the last digit for values ≥ 10) |
| 26 | class group |
| 27 | flier flag |
| 28 | class skill bits (different layout from personal skills) |
| 29–30 | ? |

The class name table skips class 10 (female Paladin), so names for class IDs
≥ 11 come from slot ID−1. Arden's class 37 is Armored Sword.

### Everything the game looks up by class number, and new classes 72–79 (editor 2.4, V)

- **Records** (`$87:A49D` → record address in `$057A`): `ASL; ADC $838006; TAX; LDA $838000,X;
  ADC $838006; ADC #$8000`. Word `$83:8006` (0x0F35) places a directory of 72 words at `$83:8F35`;
  each word is the record's distance from the directory, so the records (`$83:8FC5`) need only be
  in bank `$83`. A longer directory anywhere in bank `$83`, with `$83:8006` rewritten, adds classes;
  the kit puts the new records right after it, so the class count is where the first record after the
  directory starts (`fe4newclass.class_count`). Only `$87:A4A5`/`A4AF` read `$83:8006`.
- **Kind flags** `$83:8016`, a byte per class (1 mounted, 2 pegasus, 6 dragon, 8 armored, 16 magic,
  0 foot); only reader `$84:A05F LDA $838016,X` (class from `$84:A02D`).
- **AI values** `$86:C359` and `$86:C3C6`, a byte per class; only readers `$86:C34A` and `$86:C3B7`.
- **Map sprite lists** `$83:805E` (word per class, see Map sprites); only reader `$84:A84D`, then
  `ADC #$805E`, so the directory can move within bank `$83` while the list offsets stay as they are.
- **Map battle figure** `$9E:85A4` (see Map battles; the kit's figure hook takes a row per class).
- **Battle looks** `$97:88C9` (see Battle animations): 17 long operands in `$95:A2C8`–`A3B3` (the
  table, +1…+7, and −4…−1 for "the row before") and the bound `CPX #$0670` at `$95:A34E`.
- **Name**: `$87:A4BC` → `JSL $51:0F00` (Naga): slot 576 + class (× 16 + `$2400` → `$51:1300`).
  Slots 648–655 are empty and 656 is used, so classes 72–79 need no code; past 79 the name would need
  a hook at `$87:A4C2`. Naga's text table at 0x506200 has no code references.
- Promotion is per character (`$83:833C`), so there is no class table for it. Special cases by number:
  classes `$41`/`$42` (civilians) at `$84:882A`/`8A7A`/`BB6E`; 6/`$2C` (Knight Lord/Lord) at `$85:E43C`.
- The two `CMP #$0048` asserts at `$96:CA2E`/`CA76` guard an event-routine table (`$97:BDD4`), not classes.

A new class (`new_classes.csv`: class, like) starts as a copy of a game class in all of these: its
record (classes.csv rows fill in the rest), its kind and AI bytes (moved tables in banks `$70`–`$7D`),
its own copy of the sprite list, the template's map battle figures, and copies of the template's
battle-look rows (or the project's own rows for it, past the game's 206 in battle_anims.csv). Verified
in the emulator: Prologue axe fighters moved to a new class 72 (a Barbarian with Str base 15) draw the
same map sprite, and the game's own getters give Str 15 (5 before); the name lookup reaches slot 648,
the battle lookup returns the template's looks for each weapon kind.

## Items: `0x03EAE4`, 106 × 19 bytes, IDs 0–105 (V)

| Off | Field |
|---|---|
| 0 | id |
| 1 | category (0 weapon, 1 staff) |
| 2 | uses |
| 3–4 | price |
| 5 | holy-blood lock: 1–13 = bloodline in `fe4lib.BLOODS` order (Tyrfing 1 Baldur, Naga 2, Gungnir 3 Dain, … Mystletainn 12 Hezul, Loptyr 13); 14 Shield sword, 15 Barrier sword (their Def/Res bonus slots, guess) |
| 6 | staff effect |
| 7 | rank (0 A, 1 B, 2 C, 255 ★) |
| 8 | bonus flags |
| 9 | ? |
| 10 | weapon type |
| 11 | Mt (V) |
| 12 | Hit (V) |
| 13 | Wt |
| 14–15 | range min/max |
| 16 | effective-against flags (2 fliers, 8 armor) |
| 17–18 | special effect + argument: 1 magic sword casts item [arg] at range, 2 magic sword drains like [arg] (Earth sword → Nosferatu), 3 Nosferatu drain, 4 brave, 5 siege tome/ballista, 6 status edge (arg 4 silence, 5 sleep, 6 berserk), 7 Loptyr, 8 Naga (arg 84 Loptyr), 9 Hel, 10 Miracle sword — from the game's own items |

Each weapon type has three "broken" IDs (one per rank), but Naga's name table
has a single name for each set. `fe4lib.item_names()` handles the mismatch.

- **Rings:** `0x03F2C2`, 16 × 10 bytes, IDs 106–121. Fields: id, category, uses, price, stat bonus, ?, rank, 16-bit skill bits.
- **Item instances:** `0x03F488`, 141 bytes. FE4 tracks every physical item;
  this maps instance → item type. For example, instance 7 is Sigurd's Steel
  sword (type 1) and instance 45 is his Iron lance (type 28).

## Event system (V)

FE4 runs chapters through two bytecode interpreters plus the text renderer.
`fe4events.py` decodes all three: 2,643 event commands, 12,170 scene commands
and 785 messages, with every script decoded to its end.

### 1. Chapter event VM (`$86:83D8`)

- **Dispatch:** an opcode byte goes through a 121-entry table at `$86:83FA`.
- **Data bank:** the VM runs with DB = the script's bank and the handlers keep their state at `$0EAB`–`$0EBF`
  and so on through it, so a script must sit where `$0000-$1FFF` is RAM: banks `$80-$BF` (`$00-$3F`). The kit
  puts a chapter script that outgrows its bank, and every new chapter's scripts, in the upper half of a free bank
  `$70-$7D` and points at it through the `$30-$3D` mirror (2.8; at `$70:xxxx` a condition's `STX $0EB6` went to
  ROM). V: a copy of chapter 8 with its scripts at `$30:8000` plays as chapter 8 through its enemies' phase. Scenes read
  through long pointers and can be anywhere.
  A script ends at word `$FFFF`.
- **Skip mode:** handlers entered with carry set just step over their
  arguments. The decoder runs each handler that way on a 65816 emulator to
  get exact lengths.
- **Handler bugs:** three handlers have skip-path bugs, so their lengths are
  set by rule:
  - `$34` is 2 bytes
  - `$67` is 3 bytes
  - `$5F` is 8 bytes, or 10 when byte 5 is `$0B`
- **Chapter headers:** 13 three-byte pointers at `$86:C739`. Each header is
  `[chapter word][opening-script ptr24][trigger-list ptr24]`.
  - The opening script runs once.
  - The trigger list is a run of `[condition][action]`: one action each.
  - Condition flag byte: `$FF` = none; `$00–$4F` = fire once, then set the
    flag (`$86:99D6` sets, `$86:9A50` tests); `$80|n` = needs flag n, then
    clears it. Each condition handler also checks the event mode in `$0EBC`
    (talk = `$0A`).
  - **Condition handlers (V, 1.3):** entered with Y at the flag byte, carry
    set when the VM only steps over. A handler sets `$0EB6` = its length
    after the op byte and `$0EAB` = a matcher, loads A = the mode it answers
    to and jumps to `$86:84ED`, which compares the mode, checks the flag and
    calls the matcher (carry set = match). The generic matcher `$86:9BD4`
    compares `$0EBD`/`$0EBF` with the condition's two words (`$FFFF` = any).
    Modes seen: 1 castle taken (`$87:C1E8`), `$18` a unit dies (`$0EBD` =
    the unit), `$20` a turn starts (`$81:AD08`), `$21` an army's phase starts
    (`$81:A9AC`/`$81:ADB3`; `$0EBD` = turn, `$0EBF` = slot).
  - Ops `$20`/`$25`/`$2E`/`$21` start the list's structured tail; the editor
    adds new events before it.
  - **One action per trigger, first match wins (V, 1.1):** every condition
    goes through `$86:84ED`. When it matches (mode, flag, its own test), the
    flag is set, the VM runs the *one* command after it (`$86:83E6`) and then
    skips to the next `20 66 66` (`$86:8C37`), past the rest of the simple
    triggers. When it doesn't, the command after it is called with carry set
    (handlers start with `BCS` = step over) and the VM goes on. So a trigger
    is a condition plus one action (the game's are a `RUN_SCENE` or a
    `TALK`); a second command would run on *every* check (a `DEPLOY` there
    spawned its list 25 times). The editor puts extra steps into the event's
    scene (`4A` + the command) and new start-of-turn triggers first in the
    list; a second reinforcement or message for a turn that already starts
    with one of those goes into its scene, after its last `YIELD` (story
    scenes can end in event calls that leave the scene, like the Prologue's
    turn-2 scene's `4A 6D, 4A 34 00, 4A 78`).
  - Scenes 10 and up include 88 that are empty and unused; the editor
    writes new conversations there.
  - Per-chapter info pointers at `$86:C760` (12) and the army table at
    `$86:C784` (72) sit beside it.

| Op | Meaning | Evidence |
|---|---|---|
| `$01` | start of a turn `[flag][turn word]`: fires as turn n+1 starts (mode `$20`) | V (1.1) |
| `$02` | castle taken `[flag][army slot word][location word]`: fires when that army (0 = yours) takes the castle (mode 1) | V (1.2): every chapter's ending but chapter 2's |
| `$03` | unused by the game (handler `$86:898A`: mode 2, 5 bytes). The editor (1.3) repoints it to its **rout** test when a chapter uses one: `[flag][slot mask word][0000]`, true when every army slot in the mask has no units (`$7E:2180 + 2·slot` → list, count at +4), checked in mode `$21` | V (1.3): rout of an empty slot ends the Prologue as the first phase starts; rout of Verdane doesn't |
| `$0B` | unit in rectangle `[?][unit][x1 y1 x2 y2][?]` | |
| `$04` | talk: unit A talks to unit B `[flag][unit A word][unit B word][FFFF]` | V: Quan → Finn runs scene 426, Finn's talk boosts |
| `$16` | talk, same layout as `$04`; used from chapter 6 on (also enemy recruits) | V: Lana → Julia runs Lana's "Julia, right? Hello there!" |
| `$0C` | unit A next to unit B? `[flag][unit A][unit B][?][?]` | both orders listed, also between enemies |
| `$0D` | battle starts between units | boss quotes (Gerrard "Go to hell…") |
| `$05` | a unit goes into a castle `[flag][unit word][location word]` (mode 4, raised from the unit menu at `$81:AEE3`/`$81:B068` with `$0EBD` = the unit, `$0EBF` = where it stands, `$84:96DA`; no match opens the castle menu, `$8C:EDD0`) | 2.1: the Prologue's `05 18 0001 0000`, Sigurd back in Chalphy: "might I recommend stopping by the castle town" |
| `$07` | a unit wins at a castle's arena `[flag][unit word, $FFFF = anyone][location word]` (mode 6, raised at `$80:BA0D` and `$8A:97CF`; `$0EBF` = the arena's location, `$089F` from `$87:EC42`) | 2.1: chapter 2's five `07 17 FFFF 000n` run Holyn's "Nobody here's ever bested me before" |
| `$0E` | battle between units, as `$0D` (mode `$14`, 9 bytes) but only while `$7E:4EAB` < 3 | Jamke and Sandima's quote; the editor says "fights … up close" |
| `$0F` | a unit is beaten `[flag][unit word][FFFF]` (mode `$17`, raised at `$81:AE83` and `$81:B0C2`): dies, or leaves the battle as Quan and Ethlyn do early on | 2.1: Prologue and chapter 1 `0F FF 0006 FFFF` runs Ethlyn's "Quan! Hold on! … I'm taking you home" |
| `$1A` | unit dies `[flag][dying unit word][other word]` (mode `$18`, raised at `$84:B981`; `$FFFF` = anyone) | Midir's dying line; the editor's "boss" win (1.3) is `1A flag uu uu FF FF` |
| `$2B` | go-to (word address) | |
| `$30` | run scene `[once-bit][scene word]` via `$80:C1CB` | fails (carry set) while a scene runs (`$171A` ≠ 0): one scene per pass |
| `$31`/`$32` | show message `[speaker][ptr24][…]` | |
| `$4B` | set army slot `[slot][army ID]` | V: Prologue slot 1 = army 2 (Evans) |
| `$4D` | army relation `[relation][slot a][slot b]`: 1 = enemies, 2 = allies | the Prologue's six (see *New armies*) |
| `$4E` | deploy list `[n]` | V |
| `$4F` | deploy inline list | |
| `$20`/`$25`/`$2E` | 2-byte no-ops (`66 66`) | |
| `$57` | give item `[unit word, $FFFF = visiting unit][item instance]` | V: Prologue village 7 gives the Speed ring (#123) |
| `$70` | stat boost `[unit byte, $FF = visiting unit][stat 0–7][amount]`, capped by `$84:9FB1` | handler `$86:9852` → `$84:9F5A` |

### 2. Scene VM (`$91:A5FC`)

- **Where scenes live:** cutscenes and conversations are stored as 562
  three-byte pointers at `$8F:E8BF`. `RUN_SCENE` starts one.
- **Control bytes:**
  - word `$FFFF`: end of scene
  - word `$FEFE`: padding
  - `$FD`: yield one frame
  - anything else: one of 95 opcodes through `$91:A50A`
- **Control flow:**
  - `$01`: stop
  - `$02`: go to
  - `$03`/`$04`: if true / if false, go to (absolute)
  - `$05`/`$06`: relative jumps
  - `$07`: test a flag
- **Text:** `$0C [ptr24]` shows a message. `$14 [ptr24][3 bytes]` shows a message in a window.
- **Other special opcodes:**
  - `$4A`/`$4D` embed one event-VM command
  - `$45 [ptr24]` calls 65816 code
- **Measuring lengths:** the decoder runs handlers with calls outside bank
  `$91` stubbed. It follows every branch target.

### 3. Dialogue text (renderer `$91:8298`, control codes `$91:8A01`)

- **Characters:** text uses the name-table letters, plus digits `0x50–0x59`
  and `. , ? ! ' -` at `0x44–0x49`.
- **Control codes:** bytes below `0x10` are controls.
  - `$00 xx` is an extended code, with argument lengths measured from the game.
    For example, `{00 3F pp 00}` sets the portrait and `{00 1D xx}` takes one argument.
  - `{02}` is a new line.
  - `{08}` waits for a button press.
  - `{06}`/`{07}` select the left/right speaker.
  - `{01}` ends the message.
- **Letter widths (V):** `$91:9971`, one byte per text code − `$10` (Naga's VWF reads it at
  `$51:0083`): A 7, I 2, M 8, i 2, l 2, space 3… The widest line in the game's dialogue is
  223 px, so the box is taken as 224 px wide; pages are at most 3 lines.
- **More letters:** `{4A}` is `"`, `{89}` á, `{91}` é, `{9E}` ö (from the words they appear in);
  `{4C}` is probably `:` (2 px wide).
- **Portrait codes:** `{00 3F lo hi}` takes a character ID (570–768 are speakers with no unit).
  `{00 3D}` comes before it, `{00 40}{00 3E}` when a speaker leaves; `{04}` and `{00 29}` start a
  new box after `{08}` (guesses from the patterns).
- **Where text lives:** messages sit back to back in banks `$60–$68`.
- **Editing:** edited messages are written into the empty banks `$70–$7D`.
  All known pointers are then updated, and each message stays within one
  bank. Verified in-game: a longer Prologue line displayed correctly from
  `$70:0000`.

## Portraits (V)

- `$8B:9A88`: a word per character ID − 1 = portrait number (243 = none / picked at run time, e.g. by `$8A:B3E8`).
- `$8A:B4F9`: ptr24 per portrait number (248): compressed tiles, decoded through `$80:AA02`
  (not `$80:A9F2`: streams in the lower half of a HiROM bank need the `AA02` entry).
- `$8A:B7E1`: ptr24 per portrait number: 16 colours, raw; colour 0 is transparent.
- The 64 tiles form a 16-tile-wide block: the face is tiles 0–5 of rows 0–3 (top half) and tiles 6–11 of
  rows 0–3 (bottom half), 48×64 pixels.
- Tiles 12–15 of rows 0–3 are a 32×32 block holding two 32×16 talking frames (rows 0–1 and 2–3).
  Each matches the face's 32×16 block at (0, 32) in about 490 of 512 pixels across portraits:
  they are that block with the mouth open.
- Verified (kit v22): a 15-colour picture written as portrait 0 (tiles compressed with `fe4lz`,
  palette next to them, both pointers repointed) shows as Sigurd's face in a talk scene, with
  colour 0 transparent over the map.
- Most numbers from 185 on are class pictures for generic units. The status screen loads portraits at `$8A:B369`.

## Map sprites (V)

- **Small sprites** (on foot, ids 0–62): `$88:D526`, ptr24 each → three 16×16
  frames, `$80` bytes each (tiles TL TR BL BR, 4bpp, raw; data in `$D7`).
  The map plays frames 0 1 2 1 (`$88:DC20`).
- **Tall sprites** (mounted and flying, ids `$8000`–`$801E`): `$88:D5E3`,
  ptr24 each → three 16×24 frames, `$C0` bytes each (data in `$DA`). Tiles 0–1
  are the middle row, 2–3 the bottom row, 4–5 the top row (`$88:DC8B` sends
  `$40` bytes to VRAM `$6E00` and `$80` to `$6F00`).
- **Which sprite a unit uses:** `$84:A822` → `$84:A84A`. `$83:805E` has a word per
  class (72): offset + `$805E` in bank `$83` of 5-byte entries
  `[character word][gender][sprite word]`. Gender `$FF` ends the list and gives
  the default. An entry matches when its gender equals the unit's (ROM record
  +18: 0 male, 1 female) and its character is 0 or the unit's ID. For example,
  Knight Lord: Sigurd → `$800A`, Seliph → `$8008`, else `$8003`.
- The chosen ids are kept in RAM (`$7E:480B`, 8 slots) when the chapter loads;
  the frames are sent from ROM every animation step (queue at `$07ED`).
- **Palettes:** `$8C:9520`, 16 colours each: +`$00` player, +`$20` enemy, +`$40`
  ally, +`$60` other, +`$C0` grey (moved). Colour numbers mean the same in each.
- Longer lists (kit v25) move to the zero-filled end of bank `$83` (2 KB free from `$83:F7C4`;
  the class's word is the new address − `$805E`). Verified: a Cavalier row for Noish (char 2)
  → small sprite 12 shows Noish on foot while Alec and Arden stay mounted.
- Verified (kit v23): Sigurd's entry set to small sprite 3 shows him on foot
  on the Prologue map; a new drawing for small sprite 6 replaces the Verdane
  axe fighters (in enemy colours).

## Walking pictures (v42)

Found by moving Sigurd (tall sprite 10) and picking up Arden (small sprite 5) in the Prologue.

- **Sets:** `$88:D365` ptr24 x 63 (small sprites 0-62), `$88:D428` ptr24 x 31 (tall 0-30), one per map
  sprite, compressed (`$80:AA02` format; small sets unpack to `$1400` bytes, tall to `$2000`). When a unit
  is picked up, `$88:C9C0` (small) / `$88:C9F4` (tall) unpack its set to `$7E:AB88`.
- **Order:** 4 directions x 4 steps: left, right, up, down. `$07E2` = 0, 8, `$10`, `$18` from the d-pad
  bits `$0200`, `$0100`, `$0800`, `$0400` (`$88:AA30`); the step `$07DC` counts 0 1 2 3 (`$88:C90C`).
  The picked-up unit plays the same frames in place.
- **Small** (24 x 24, `$140` bytes = 10 tiles): `$88:CA80` sends `$A0` bytes to VRAM `$6200` and `$A0` to
  `$6300` (OBJ tiles `$20-$24`, `$30-$34`). Sprite record `$88:CC5F`: 16x16 `$20` at (0,0), 16x16 `$22`
  at (8,8) in front, 8x8 `$24` at (16,0), 8x8 `$34` at (0,16), so the 8x8 cells are
  `20 21 24 / 30 22 23 / 34 32 33`; tile `$31` (behind `$22`) is a copy of `$22` in every set. The frame
  is centred on the unit's tile with its bottom on the tile's bottom.
- **Tall** (32 x 32, `$200` bytes = 16 tiles): `$88:CB43`, `$100` bytes to `$6200` and `$100` to `$6300`.
  Record `$88:CC49`: 16x16 `$20 $22 / $24 $26`. Per-step offsets: `$88:D488` word per tall sprite ->
  offset into `$88:D4C6`, pairs of signed bytes (x, y) at offset + 2 x step + direction (`$88:C939`).
  Three sets: `+$00` (y 8 for every step), `+$20` (sprites 0, 12, 16, 25-27), `+$40` (2, 17, 18; the
  flyers' bob 0 3 10 7 left and right).
- The kit writes a redrawn set compressed into the free banks `$70-$7D` and changes only its pointer.
  Verified: Sigurd's set recoloured walks left and down in the new colours.

## Map battles (v43)

Found by making the Prologue fight a calculated one (`$84:B69E JSL $84:DF87` -> `JSL $84:DCA3`), which the
game shows as a map battle (Midir attacks Gandolf).

- **Figure:** `$9E:83DE JSL $9E:85A4` with `$00` = class (`$7E:4EBF`), `$02` = `$7E:4EC1` (1 for women),
  `$04` = weapon (`$7E:4EBD`). The figure is the class number, except class 6 with item `$19` -> `$5D`, and
  `$9E:85DF` (word per class, 72; `$FFFF` = none): its high byte is the figure when `$02` = 1 (Master
  Knight `$48`, Mage Knight `$49`, Dracorider-Hero `$4A-$51`, Priest-Wind Mage `$52-$56`, High Priest `$57`,
  Sage `$58`, Thief `$59`, Rogue `$5A`, Civilians `$5B`/`$5C`). Result `$7F:454E` (attacker), `$7F:4550`
  (defender).
- **Direction:** `$7F:455E` / `$7F:4560` from the fighter's position minus its foe's (`$9E:80CB`, 3-byte
  entries `x, y, direction`): by where the foe is, 0 left, 1 up-left, 2 up, 3 up-right, 4 right,
  5 down-right, 6 down, 7 down-left.
- **Records** `$9E:B50D`, `$31` bytes per figure (`$00-$5D`): 8 x [ptr24 script, ptr24 graphics] by
  direction, then a byte (0 or 1). Up-right shares the right graphics, down-left the left. Script blocks
  (2 KB, banks `$AD`/`$D5`) are shared by many figures; graphics (8 KB = 256 tiles) belong to one.
- **Loading** (`$9E:8941`...), queued for `$80:A5F8` (`$0449`: src24, dst24 per entry, `$80:AA02` format):
  attacker graphics -> `$7E:8B88`, defender -> `$7E:AB88`, the shared weapon sheet `$AC:CC17` ->
  `$7E:CB88`, attacker script -> `$7E:EB88`, defender -> `$7E:F408`. `$7E:8F88` (graphics + `$400`, 32
  tiles) goes to OBJ tiles `$40-$5F`.
- **Scripts** run on the bank `$81` sprite engine: `$81:8216` reads a command byte, `$81:823B` word per
  command. `00 d ptr` frame (layout pointer) for d ticks; `18` the same relative to the object;
  `0E d n` frame n of the script's own frame table; `03 n` tile page n (from graphics + `$1000`, via
  `$9E:B4DF`); `12 d` wait; `13`/`15`/`16` jumps; `01` end; `04-08`, `0B`, `0C`, `10`, `11`, `1A-1C` battle
  signals (`$7F:4580-4584`, `$7F:5091`, `$7F:4C1B`). A script block starts with 5 word offsets (sections);
  a section starts with the offset of its frame table, then motion offsets; frames are a word count then
  5-byte pieces (x, x high / size flags, y, tile, attribute) as in the map sprite records.
- **Sections and motions** (v44): the section is the weapon kind (`$7F:454A` / `$454C`, from `$9E:83FD`:
  0 sword, 1 lance, 2 axe, 3 bow, 4 magic or staff; `$9E:87F0` takes the script base `$7E:EB88` / `$F408` +
  word [section]). A kind the figure can't use points outside the block. A section: word offset of its frame
  table, then pairs of motion offsets (body, overlay object; an overlay outside the block = none). Pair 1 is
  standing (`0B` / `0C` go back to it); the battle picks the others (`$7F:4586`-`$458F`, read by `09` / `0A`):
  `$9E:832C` from each strike's flags (`$7E:4F85` list; bit 0 = the defender strikes): the striker plays pair 4
  when the strike hits (`$20`) and pair 3 when it misses (and always pair 3 from a diagonal, odd direction);
  the one struck plays pair 2 when it dodges (`$08`), else pair 1. Pair 0 is not used by map battles.
  Verified by forcing a miss (`$7E:4F85` = `$1D`): Gandolf plays pair 3, Midir pair 2 (and keeps his HP).
  Frame data come right after the header; the table holds one offset per frame. A motion is mostly
  `03 n` (page) and `0E ticks frame`, with battle signals (`04`-`08`, `0D`) between.
- **Tiles:** pages are `$140` bytes (small) or `$200` (tall) from graphics + `$1000` ($9E:B4E5 / B4F5), sent to
  the fighter's slot (`$9E:B4D7`: VRAM `$6200` attacker, `$6280` defender) as OBJ tiles `$20-$27` / `$30-$37`
  (frame tiles get + 8 for the defender). Graphics + `$400` goes to `$40-$5F` (riders, arms); a tall figure's
  overlay object adds `$20` to its tile numbers. `$1E`/`$1F` are the shadow (`$DF:FFC0`). The weapon's art goes
  over `$40-$43` / `$50-$53` (`$9E:8E01`: `$9E:8EC4` word per weapon item = art offset / `$100` in the weapon
  sheet `$AC:CC17`, colour variant; items `$3A`+ draw none).
- **Palettes:** OBJ 1 / 4 / 7 are the map palettes `$8C:9520` / `$8C:9580` / `$8C:95E0`; the fighters use
  `$8C:9540` / `$8C:9560` with colours 2-3 replaced; OBJ 5 is the white hit flash (made in code).
- The kit replaces `$9E:85A4` with a lookup in its own table (men, women per class; class 6 with item
  `$19` still gets `$5D`) when `map_battle.csv` differs from the game, and writes redrawn sheets compressed
  into the free banks (only that figure's pointers change). Verified: Bow Knight given the Knight Lord
  figure loads figure 6's sheet for Midir; a recoloured sheet loads byte for byte.

## Spell effects on the map (v44)

Found by freezing Midir's item (`$7E:4EDD`) to Fire in the Prologue map battle.

- `$7F:5089` = map spell = item - `$3E` (Fire 0 ... Thief staff 40; `$FFFF` for weapons).
- `$9F:8724`, 5 bytes per spell (`$9F:86BF`): word palette in bank `$9F` (`$FFFF` = no effect), ptr24
  sprite sheet (compressed, `$400` bytes = 32 tiles) -> `$7F:45D9` -> OBJ tiles `$00-$1F`; the palette's 16
  colours go to OBJ palette 6. Fire's fireball is the 16x16 object at tile `$04`. 24 spells have one
  (Forseti, Blizzard, Aura, Naga, Hel, Loptyr and most staves have none).
- Six palettes: `$9F:8800` (all zero; Return, Restore, Sleep), `8820` (Fire, Thunder, Wind, Warp...),
  `8840`, `8860` (Meteor), `8880` (Nosferatu), `88A0` (Light, Thief). Bank `$9F` has no free space, so the
  kit edits them in place and lets a spell point at another one.
- `$9F:80D9`, 9 bytes per spell (Fire to Broken staff (A), 42; many shared): ptr24 tiles (4 KB = 128 4bpp
  tiles, numbers `$380-$3FF`, unpacked to `$7E:CB88` and sent to BG2 at `+$3800` / `+$3C00`, $9F:85A3 /
  $9F:85CC), ptr24 tilemap (32 x 32 words, palette 6 or 7; `$7E:DB88` -> BG2 map `$5C00`; moved by BG2 scroll),
  ptr24 colours (256; `$7E:E388`). Meteor with `$7F:509B` >= `$A0` and Valflame with >= `$C0` use `$D6:1ECF` /
  `$D6:1D6C`. Mode 1 while it plays. The colours on screen (BG palette 6, colours 9-15) come from each spell's
  own code cycling tables in bank `$9F` (Fire `$DF:96D5`, Meteor `$9F:B37D` via `$9F:B33A`), not from the
  block. Colour lists (v46, found by tracing every tome: each colour = LDA list,X / STA $01D2...): Fire and
  Elfire `$9F:96D5` (7), Bolganone `$9F:A3DB` + 16 x i (18 groups of 7, `$FFFF` ends), Valflame `$9F:D513` (23,
  sliding), Meteor `$9F:B37D` (29, sliding, $9F:B33A), Thunder / Elthunder / Bolting `$9F:AB2B` + 16 x i
  (19 / 12 / 19 groups; the word before each group is not a colour), Thoron `$9F:AFA9` (18), Mjolnir
  `$9F:BE52` (15, colours 9-12) and `$9F:BEE8` (10, colours 13-15), Forseti `$9F:C0FD` (10 x 7), Light
  `$9F:AD32` (22), Nosferatu `$9F:C5AF` (18), Aura `$9F:98AA` (12 x 7), Loptyr and the drained tomes
  `$9F:9B0A` (31). Wind, Elwind, Tornado, Blizzard, Naga, Jormungand, Fenrir and Hel keep the block's
  colours 9-15 of palettes 6 and 7 (copied by $9F:8645; verified with Wind). Staves (v47, traced as if
  attacking): Heal, Mend, Recover, Physic and Charm use Loptyr's `$9F:9B0A`; Fortify `$9F:9B95` (15), Return
  `$9F:BC8F` (22), Restore `$9F:BBE5` (38), Silence `$9F:C7E0` (38), Sleep `$9F:BB30` (22), Berserk
  `$9F:9CE0` (22); Warp, Rescue, Thief and Broken staff (A) keep the block's; Valkyria writes none.
  Kit v45 replaces the picture (tiles + tilemap, each 8x8 cell keeping its palette, empty cells kept
  as the game has them); verified: a mirrored Meteor is in VRAM byte for byte and shows mirrored.
- Verified: a changed colour set reaches OBJ palette 6, and a redrawn Fire sheet is what `$7F:45D9` holds
  when Midir casts it.

## Battle animations (v32)

Found by watching a Prologue battle (Gandolf vs Midir) in the emulator: DMA log, RAM writes, traces.

- **Lookup** `$95:A2C8`: each fighter's (class `$0D4E`/`$0D5C`, weapon kind `$0D5B`/`$0D69` high
  nibble, character `$0D50`/`$0D5E`, gender `$0D5A`/`$0D68`) is matched against **`$97:88C9`**,
  206 rows of 8 bytes: `class, kind, character (0 = any), gender, anim, body, upper, palette`. Class
  must match; then kind (9 = any), then character when the row's is non-zero, then gender. When the
  search fails part-way it takes the result of the row before (`$95:A378`); no class match uses row 0. Results go to `$7F:E1B6`-`E1B9` (and `E1BA`-`E1BD` for the other side). Weapon kinds:
  0 sword, 1 lance, 2 axe, 3 bow, 5 thrown lance, 6 thrown axe, 7 magic, 8 staff. Rows 184/185 are
  Julia's own (character 43).
- **Animation** (`$95:8AB7`): byte at `$97:874F + 1 + id` -> record `$97:87AF + 6k`: ptr24 script
  base, ptr24 tile-page table. 47 records, ids 0-94.
  - Script base: word ?, word `lt` (offset of the frame-layout table), then motion offsets from +4
    up to `lt`. Layout table: one offset per frame (count = first motion offset - `lt`) / 2.
  - Frame layout: `page` (`$FF` = keep), `count`, a byte, then `count` x 5 bytes:
    x low, x high (bit 0 = sign, bit 1 = 16x16), y (signed), tile, OAM attribute (palette in bits 1-3:
    0 body, 1 second body palette, 2 weapon, 3 shadow; bits 6/7 flips). The right-hand fighter is drawn
    as stored; the left one mirrored. Second fighter's palettes are +4.
  - Motion (interpreter `$95:BB4D`): 2-byte steps. Below `$E7`: `frame, ticks` (ticks scaled by the
    object's speed, `$95:BFC6`; 0 = no wait). Commands (low byte, argument high byte):
    `$FE` end (stops the interpreter), `$FD` hold, `$FC` start the motion over (`+$1F`), `$FB n` go back
    n steps, `$FA n` wait n ticks, `$F9 n` sound n (`$98:ACC0`, unused), `$F8` nothing, `$F7` set the
    signal `$0C42` (the hit lands; almost every motion ends `F7, FE`), `$F6`/`$F5` clear/set flag bit 2,
    `$F4` wait until `$0C42` is set, then clear it, `$F3 n` set flag bit 6 and go back n, `$F2` count
    (`$95:C077`), `$F1` finish (`$95:AAFF`), `$F0` `$95:AEA2`, `$EF n` effect (`$96:DC7C`, `$96:BCEC`;
    thrown weapons), `$EE n` weapon effect from the item (`$95:DBDE`), `$ED` `$96:F9BF`, `$EC n` layer
    bits, `$EB n` show/hide (0-3), `$EA`, `$E9`, `$E8` (`$95:C697`), `$E7` count hit. Motion 0 is the
    standing pose: shown but not run (its timers don't count down). Motion numbers per action come
    from the battle code (Gandolf's hand-axe attack is motion 4).
  - Tile pages (`$95:C2A9`): word offsets per page; page = count, then count x (word sheet offset,
    word bytes); row r goes to OBJ tile 16 r. Sent each time the frame's page changes
    (`$95:C46F` queues DMAs at `$0CC4`). Fighter objects: `$0B00 + $43 n` (+`$19` script ptr24,
    +`$1D` frame, +`$21` script position, +`$27` sheet ptr24 in `$7F`, +`$2A` page table ptr24,
    +`$2D` VRAM base `$4000`/`$5000`).
- **Body graphics** (`$95:84D7`, uses `E1B7`): byte `$97:8039 + 1 + id` -> record `$97:80A1 + 5k`:
  ptr24 compressed sheet (`$80:AA02` format) to `$7F:0000` / `$7F:6000`, word overlay (`$FFFF` none,
  else `& $7FF` indexes ptr24s at `$97:84B6`; overlay = word count, then count x (word offset, 32-byte
  tile) patched into the sheet, `$95:90C6`).
- **Upper body** (`$95:8400`, uses `E1B8`): byte `$97:828B + 1 + id` -> record `$97:82D3 + 7k`: OBJ
  tile, tile count (both `$80` = tiles `$80-$FF`), ptr24 compressed tiles, word overlay. Record 0 =
  none.
- **Palette** (`$95:858D`, uses `E1B9`): byte `$97:84B6 + 1 + id` -> `$97:8521 + 4k`: ptr24 colours,
  byte count (30 = one palette, 62 = two). Colours go from OBJ colour 1 (`$0200 + 2`, other side
  `+$82`). `$97:86AD` overrides it per character: word character, byte class, byte palette; `$FFFF` ends.
- **Weapon** (`$95:8697`, A = item id): word `$99:8725 + 2 item`: low byte = sheet (ptr24 at
  `$99:881F + 3k`, 32 tiles to OBJ tiles `$40-$5F`), high byte = palette (15 colours at
  `$E0:0F30 + 30 p`) to OBJ palette 2.
- **Cue table** `$97:C884` (`$95:E400`, read when a motion's `$FA` cue fires): byte per animation id
  -> record at `+$60 + 9k`: ptr24, ptr24 (cue list, read with Y), word (to object `+$2F`). A new
  animation id needs an entry here too.
- **Data bank**: the frame code (`$95:C51F` and others) sets DB to the script's bank and also reaches
  RAM buffers through it, so a script (and its page table) must sit in a bank whose `$0000-$1FFF` is
  RAM: `$80-$9F`/`$00-$3F` style banks. The kit puts new ones in the upper halves of `$70-$7D`, used
  through their `$30-$3D` mirrors.
- **Kit v34**: a look can also change motions and add frames (copies of existing ones). Script blocks
  are rebuilt: `4`, layout-table offset, motion offsets, layout offsets, motions, layouts (all
  relative). Verified: Gandolf's motion 4 with its first frame at 48 ticks makes the battle 60 frames
  longer (two attacks); motion 4 with every time tripled, about 120.
- **Kit v33 (redrawn looks)**: the animation, body and cue tables are copied to free space with 256
  id bytes each (records after `+$100`); the reads above are repointed (`$95:8ABF`/`8AD2`/`8AD9`/
  `8AE0`/`8AE7`, `ADC` at `$95:8ACD`; `$95:84E2`/`84F5`/`84FB`/`8527`/`8538`, `ADC` at `$95:84F0`;
  `$95:E41E`/`E432`/`E438`/`E43E`/`E444`/`E44A`/`E450`, `ADC` at `$95:E42D`). New animations get ids
  `$5F+`, new bodies `$67+`; a new animation is a copy of its base script with new layouts for the
  redrawn frames and a page table with one new page each (one chunk to OBJ tiles `$00-$3F`), and the
  new body is the base sheet plus the new tiles (at most `$6000` bytes decompressed).
- Verified: rendering frames from these tables matches the battle on screen; changing row 10 (Bow
  Knight, bow) to the Paladin row's four numbers made Midir fight as a Paladin; a redrawn Bow Knight
  look (frames 1-5 recoloured) plays frame for frame like the original with the new drawings.

## Spell effects (v35)

Found by running the Prologue battle with Gandolf frozen as a Fire Mage holding Fire (`lsrun --freeze`
on `$0D5C`, `$0D60`, `$0D69`).

- **Item -> spell** `$99:832D`: 3-byte rows `item, spell, spell at range`, ending `$FFFF` (46 rows:
  the magic swords, tomes and staves). `$96:DC7C` looks the attacker's item (`$0D52`/`$0D60`) up when
  a motion's `$EF` step runs (`$95:BE26` -> `$96:BCEC`); not found = spell 0. The second spell is used
  when `$7E:4EAB` >= 3 (Physic 69/28, Restore 34/70, Silence 71/36, Sleep 37/72, Berserk 38/73).
  Read at `$96:DC91`, `$96:DCB6`, `$96:DCBC` (long addressing; the kit moves a longer table to free space).
- **Spell scripts** `$97:8F7D`: word offset per spell (105), relative to the table. `$96:A4B2` starts
  one (A = spell; pointer `$7F:E4B9`/`E4BC`, bank `$97`). Script words: command = bits 9-13
  (`$96:A3F3`, under `$19`), the rest an argument; commands run effects, palette changes, waits.
  Other effects started the same way: `$2D` and `$4A` at battle start (`$96:883B`, `$96:888B`), `$31`,
  `$34` (`$96:F33C`, `$96:F326`).
- **Effect graphics** `$97:B081`: 10-byte records (compressed source ptr24, destination ptr24, ...),
  queued by `$96:B945` (Y = record) through the decompression queue at `$04:49` (`$80:A637`, run by
  `$80:A5F8`); a spell's background tiles are then copied to BG VRAM (`$2000+`, `$3800+`).
- Verified: Fire -> spell 4 plays Bolganone's red blast; the table moved to `$70:0000` with an extra row
  still drives the effect.

## Spell graphics (v36)

- **Script stepping** (`$96:A28B`, once a frame): `$FFFF` ends the script, `$FFFE` waits until the
  spawn counter `$7F:E4B8` is 0, `$FFFD`/`$FFFC`/`$FFFB`/`$FFFA`/`$FFF9`/`$FFF8` run helpers and go on in
  the same frame; any other word is one command (`$96:A3F3`: bits 9-13 index the 3-byte table at
  `$96:A42C`, 25 commands; bits 14-15 = `01` count a spawned effect). Commands advance the pointer by 2.
  Spells 0-76 are real scripts; table entries 77-104 point into other data.
- Commands that load pictures: `$01` (`$96:B945`, record = arg & `$1FF`) and `$14` (record or record+1,
  by side). `$02` writes a byte/word program (`$97:B67D` table) into direct page/registers; `$03` n >= 8
  palette programs; `$04` scene set-up.
- **Records** `$97:B081`, 10 bytes: src ptr24 (fe4lz, `$80:AA02` format), dst ptr24 (always `$7E:8B88`),
  VRAM word address, byte count. 136 records; the ones with dst 0 (27-31, 34-35, 115, 117-118) are
  placeholders the Thief/Charm scripts name but never draw. 128 real ones; 94/95/97/98/108 unused by
  spells 0-76. The byte count can differ from the decompressed length (the DMA copies the count).
- **Layers during a spell** (from `lsrun` with `REGLOG`): mode 1, BG1 tiles from VRAM `$0000`
  (4 bpp; spell tiles go to `$0000-$37FF`), BG1 map usually `$3800` (64x32) or `$3000` (32x64),
  BG2 map `$6000`, BG3 map `$7000` (or `$2000`/`$2C00`/`$3000`) with 2-bpp tiles at `$3000` or `$7000`;
  sprites `$4000-$5FFF` (status staves: records 129-133 at `$47B0`/`$57B0`).
- How the kit tells them apart (fe4spellfx.survey): a record whose words use at most 4 palette numbers
  is a tilemap (always at `$3800-$3FFF` and `$6000+`), unless another tilemap of the spell points at
  tiles inside it; tiles are 4 bpp when a tilemap points into them counting from `$0000`, else 2 bpp
  when one points in counting from `$3000`/`$7000`.
- **Colours** are not in the records: the battle cycles them (Fire: colours 9-15 of palette 1 rotate
  every 6 frames) and takes some from the terrain, and no frame's palette is stored as-is in the ROM.
  The editor shows colour numbers through a fixed ramp.
- Verified: Fire's record 36 redrawn (colours swapped, pillars blanked) shows in battle with the new
  colours; Bolganone's 2-bpp record 14 mirrored shows mirrored flame strands in the pit.

## Spell colours and new effects (v37)

- The script table at `$97:8F7D` has **77** entries (the first offset is 210 because spell 0's script
  isn't first; the smallest offset, 154, ends the table). Kits up to v36 counted 105.
- Palette buffer `$7E:0100-$02FF`, sent to CGRAM every frame (DMA from `$00:0100`).
- **Command `$0E`** (`$96:BB70`): record from the word-offset table `$97:AFE5` (23 records):
  `start colour, count, ptr24`; copies `count` little-endian colours (bank `$E0`, e.g. Elfire's
  `$E0:20A0`) to the buffer at `start`.
- **Command `$0B`** (`$96:DB58` -> `$96:DB94`): record from `$97:A9A8` (191 records):
  `slot, type, start, count` + data; sets up a 10-byte slot at `$7F:FD9A + 10*slot` run every frame by
  `$96:D695` (type table `$96:D6DD`). Types: 0 frames of `count` colours, 1 and 12 push one new colour in
  at the end (12 transformed by `$96:DACB`), 2 at the start (Fire's fireball: `$9B:D9F2`, colours 9-15
  of palette 1), 3-6 rotate (one delay byte), 7 fade towards `count` colours at ptr24 (after a delay byte;
  bank `$E0` or the RAM copies `$7F:F636`/`$7F:FE62`), 8/9 clear/fill, 10 copy `count` colours from
  ptr24, 11 stop. Data types 0/1/2/12 point at streams in bank `$9B`: `$FF` end, `$FE` start over,
  `$80+n` delay n frames for this step, otherwise a colour high byte first.
- Spell colours live only in banks `$9B` and `$E0`; the kit edits a colour set by copying it to free
  space and repointing the spell records that used it.
- **Table pointers** (all in bank `$96`; LDA #bank00 / LDA-ADC #address):
  scripts `$A4D4` / `$A4DD`, `$A4EC`; pictures `$B950` / `$B961`; colour effects (`$0B`) `$DB6D` /
  `$DB78`, `$DB83`; palette loads (`$0E`) `$BB72` / `$BB88`, `$BB7D`. All reads go through `[$24]` long,
  so the tables (and scripts) can sit in any bank: a project with new effects moves all four to
  `$70+` free space with the copies appended. Script words carry 9-bit record numbers (511 max).
- Verified: a copy of Fire with blue colours and a redrawn fireball plays for the Fire tome while
  Elfire keeps its colours; a copy of Bolganone given to Thunder plays Bolganone; battles finish.

## Spell steps (v38)

Script commands by handler (table `$96:A42C`, 3 bytes each); arg = word & `$1FF`:

| Cmd | Handler | What |
|---|---|---|
| `$00` | `$96:ABF6` | sprite effect, record from `$97:A411` |
| `$01` | `$96:B945` | load picture record (`$97:B081`) |
| `$02` | `$96:BCF1` | byte/word program from `$97:B67D` into direct page / registers (layer set-up) |
| `$03` | `$96:BD93` | n < 8: palette set n+5 (`$82:C0EF`); n >= 8: screen colour program from `$97:BD3E` |
| `$04` | `$96:CA1C` | scene set-up |
| `$06`/`$07` | `$96:B9B7`/`BB0C` | load data records (`$97:B5D1` 6 bytes / `$97:B60D` 7 bytes) |
| `$08` | `$96:C9D9` | screen routine pointer from `$97:BDD4` to `$7F:ECFF` |
| `$0A` | `$96:BBC2` | **pause** arg frames (`$7F:E4BE`, counted down before the next step) |
| `$0B` | `$96:DB58` | colour effect (above) |
| `$0D` | `$96:DEC0` | background motion, record from `$97:BEAC` (layer, type `$96:DF60`, data) |
| `$0E` | `$96:BB70` | set colours (above) |
| `$14` | `$96:B9A4` | load picture record or record + 1 by side |
| `$15` | `$96:BC4C` | **sound**: word from `$98:AD04` + arg*2 -> `$80:900D` (+`$2000` for one side) |
| `$16`/`$17` | `$96:BC72`/`BCAF` | sound panned at the attacker / target (`$9E:B4BB`) |
| `$18` | `$96:BBD2` | pause arg frames (`$7F:E4C0`, cleared when `$E4` = `$80`) |

Bit 14 (`01` in bits 14-15) counts a spawned part in `$7F:E4B8`; `$FFFE` waits for it to reach 0.
Control words: `$FFFD`/`$FFFC` signal the attacker's / the other fighter's animation (`$95:C057`/`C077`,
`$7F:E184`, the `F4` wait-for-signal in motions), `$FFF9` hit or dodge (`$96:F9BF`), `$FFFA` `$95:AEA2`,
`$FFFB`/`$FFF8` `$95:B006`/`B02B`.
- Colour stream speed: a delay byte (`$80` + n) holds a step for n + 1 frames and stays in force for the
  steps after it; the kit's "Changes every N frames" writes one delay at the start of the stream.
- Verified: Fire with a 60-frame pause after its first wait shows the fireball 60 frames later and the
  battle ends normally; Bolganone with one colour set at 8 frames per step plays to the end.

## Background motions (v39)

- Command `$0D` records: word-offset table `$97:BEAC` (78 records, packed so that records share bytes).
  The handler reads it at `$96:DECA` (LDA #$9700), `$96:DECF` (LDA `$97BEAC`,X, long) and `$96:DED4`
  (ADC #$BEAC); the kit moves it with the other tables and gives each record its own bytes.
- Record: `layer (& 3), type (& $1F)` + data; slot of `$15` bytes at `$7F:E475` (flags, position
  `$E476/$E477`, velocity `$E47C/$E47E` 8.8, count `$E480`). Types (`$96:DF60`): `$01` place at the
  attacker, `$05` at the target (from `$0AF9`/`$95:B5FD`), `$17` move: x, y (signed pixels per frame,
  negated for one side by `$0B24` bit 15), frames (word); `$1A` the same and also sets `$7F:E4B4`;
  `$1B` fly to the target at a speed (byte; `$96:E654` works out the velocity: Fire's fireball is
  `$0C`, `$30` reaches Midir about 12 frames sooner, `$04` crawls); `$18` the same aimed 16 px higher;
  `$16` follow a motion path (ptr24, bank `$97`).
- Verified: Fire's record 18 at speed 4 / 48 changes the fireball's flight and the battle finishes.

## Skill activation animations (v40)

- When a skill activates the battle code adds `FE xx` (xx = the skill number) to the battle's event
  list (`$7E:4F81` descriptor, entries from `$7E:4F85`, pushed by `$82:E465`; the kit's new skills push
  through fe4skillfx `h_push`). `$95:A761` reads the list as the fighters' animations go; `FE` calls
  `$96:F697` with the byte after it.
- `$96:F697` (game): `$13` Astra, `$14` Luna, `$15` Sol: 5 colours from `$E0:27C3/27CD/27D7` to sprite
  palette 3 colours 10-14 (`$7E:0274`), effects `$36/$37/$38`; `$16`, `$17`, `$02` (Pavise): colours
  `$E0:27E1/27EB/27F5` to sprite palette 7 (`$7E:02F4`), `$7F:FC5F` = the number, effects
  `$39/$3A/$3F`. `$7F:FC5F` != `$FF` makes the hit (`$96:F9BF`) play the defender's reaction; `$96:FA39`
  picks its pictures by the number (`$17`, `$02` the shield, else the `$16` one).
- The kit (fe4skillanim) replaces it with `JML` to a table lookup: 16-byte rows `skill, reaction,
  effect (word), 5 colours, pad`, ending `$FF`; a reaction of 0 sends the colours to palette 3 and sets
  nothing, else palette 7 and `$FC5F` = the reaction.
- Verified by putting `FE 1E` (a new skill, 30) and `FE 14` (Luna) at the head of the event list with
  RAM freezes: the green and recoloured sparkles play over the attacker, and a copied sparkle effect
  (new effect 77 from `$37`) plays the same way. Pursuit, Miracle and Nihil still add no event.

### Engine skills that add an event (v41)

When Adept, Vantage or Wrath has a row with an animation, the kit hooks where the engine decides it and
pushes `FE nn` itself (a shared routine sets `$054A = nn<<8 | $FE`, `$055D = $7E00`, `$055C = $4F81` and
calls `$82:E465`, keeping X, Y and P):

| Skill | Site | Game code there | Hook |
|---|---|---|---|
| Adept (5) | `$84:E2E2` | `JSL $84:EF9C` (the Speed% roll; carry clear = a second strike) | `JSL` to the roll, push on success, same carry back |
| Vantage (17) | `$84:E23F` | `LDA $12,X; LSR; CMP $10,X; BCC; SEC; RTS` (HP at most half = strike first) | `JSL` + `RTS`; same test, push only when X = `$4F15` (the defender) |
| Wrath (3) | `$84:E67F` | `LDA #100; STA $38,X` (crit 100 when HP at most half, per strike) | `JSL` that stores 100 and pushes |

Verified: Adept's event in a real calculated battle (the Prologue's strikes are scripted by
`$84:B69E JSL $84:DF87`, so the test made it calculate them), Wrath's with the condition forced.
Vantage needs a counter at range 1 with low HP and hasn't been seen in a battle yet.

The **Watch in battle** for a skill freezes `$7E:4F85-4F8A` to `FE nn 35 20 FF FF` from frame 25000:
the game writes the Prologue battle's list (`35 20 FF FF`) at frame 25193, before the other freezes
(25200) start.

## Battle preview (PC port 0.9)

- The port takes `--turbo-until N` (no sound, as fast as possible until frame N), `--loop-at N` (then
  go back to frame N's state when reaching N), `--freeze ADDR VAL FROM` (from frame FROM, writes to RAM
  ADDR store VAL, through `snes_writeMap`), `--state-cache FILE` and `--title`.
- `dev/battle_preview.txt` is an input movie from power-on (new game, Prologue up to the enemy phase);
  the kit freezes `$0D5C=$35`, `$0D60=$3E`, `$0D69=$74` from frame 25200 (Gandolf becomes a Fire Mage
  with Fire), points Fire at the chosen effect in a copy of the ROM with only battle and spell changes,
  runs fast to frame 25300 (cached) and loops at 26250 plus the effect's pauses.

## Maps (V)

### Chapter map headers

Map headers are 12 records of 27 bytes. The pointer table is at `$88:9FC3` (file `0x089FC3`).

| Off | Field |
|---|---|
| +0 | ptr24, map layout, compressed |
| +3 | ptr24, chapter metatiles 0–255, compressed (2 KB) |
| +6 | ptr24, chapter BG tiles, compressed (4 KB, goes to VRAM `$5000`, tiles `$280–$2FF`) |
| +9 | ptr24, palettes 1–7, raw (224 bytes, goes to CGRAM byte 32) |
| +12 / +14 | words → `$075C` / `$075E`: 4 (screens of 256 px across / down; always 4) |
| +16 / +18 | words → `$0740` / `$0744`: camera min x / min y, pixels |
| +20 / +22 | words: map right / bottom edge in pixels; `$0742` = +20 − 256, `$0746` = +22 − 224 (camera max). The Prologue's +22 is `$200`: its map is 64 × 32 and the layout's lower half is unused |
| +24 | ptr24, terrain type per metatile, compressed (1 KB) |

- **Movement costs:** `$83:8008` is a word T; the row for movement type m
  (class byte `$1A`, `group` in classes.csv; `$87:A689`) is at
  `$83:(word[$83:8000 + T + 2m] + T + $8000)`, one byte per terrain type (26
  types; 128 = can't enter). `$87:B394` writes `$7E:9388` = row[terrain] + 1
  for all 64 × 64 cells (+8 where a unit stands). Plains are 1 (2 in the
  grid), roads and bridges 0 (1). The editor's danger zones spend 2 × Move
  per path on those grid values; the game's own range code wasn't traced.
- **Map size (kit v57):** `$88:92B5` copies +12–+22 at map load (both loader paths); `$88:BD3D` / `$88:BE8B`
  stop the camera at the bounds and the cursor stays on screen; the port's widescreen (fe4wide.c) draws
  only inside them. Movement costs are computed over all 64 × 64 cells (`$87:B394`: `$7E:9388` = 1 + cost
  from `$83:0000 + $C488` + terrain; `$C488` from `$83:8008` + 2 × movement type `$87:A689`; 128 =
  impassable), so the kit fills the cells outside a resized map with an unused tile whose terrain is 13
  (castle walls: 128 for every movement type, fliers included). A destination outside the area then has
  no route, and the game stops on its own error check (`$91:A852`) — verified by cropping the Prologue
  to 40 × 24 with Evans and Jungby outside. Verified working: Prologue at 62 × 31 (camera max x `$2E0`,
  max y `$110`; the view stops two columns and a row earlier than the game's).

### Map layout

- **Format:** 64 × 64 cells (all 12 maps), stored as 16-bit words. `word & $3FF` is the metatile.
- **Area flags (V):** bits 10–15 of a cell are flags. Each value seen is a single bit (1, 2, 4, 8, 16),
  in blocks of cells (chapters 2–5 and 7–11 use them; the prologue and chapters 1 and 6 don't). What
  reads them isn't mapped yet; the editors keep them when painting.
- **In RAM:** the game keeps the map at `$7F:2400`.
- **Drawing:** the draw code is `$88:8EBB`. The row stride comes from `$075C` (4 → 64 tiles, 8 → 128 tiles).
  It ANDs each cell with the mask at `$0596` (`$3FF`, so the area flags never reach the screen) and each
  tile word of the metatile with `$DFFF` (no priority bit). When `$075A` bit 1 is set it also draws a second
  layer from `$7F:6400` with the priority bit on.
- **Units on the map:** the army loop `$88:D0A0` (bank `$7E` tables at `$438B`.., Y = unit × 2) draws every
  unit as a sprite. Screen x = `$453B,Y` − camera `$0598`; the unit is skipped unless x + 7 < `$FF`
  (`$88:D0B7`), i.e. x from −7 to 247. The sprite writer `$80:897F` keeps the 9th x bit, so a wider check
  is all the PC port's widescreen needs (x from −80 to 335). The selected / moving unit is drawn by
  `$88:C844` with its own window (1 tile left of the camera, 18 wide: `$88:C8A5`, `$88:C8C3`).

### Metatiles

- **Layout:** each metatile is 4 tilemap words at `$7F:0000 + 8n`, ordered TL, BL, TR, BR.
- **Sources:** metatiles 0–255 are per chapter (the +3 pointer). Metatiles 256–1023 are shared, raw at `$D9:5000`.
- **Graphics:** shared BG tiles are raw at file `0x190000`.
- **Terrain:** terrain comes from the metatile, so painting water makes a cell impassable (V).
  The +24 header pointer is one terrain type byte per metatile (0–46 seen).
- **Terrain names:** a table of 13-byte records at file `0x503000` (`[tiles][0][word VRAM][word][0]` + text)
  has Naga's text for types 0–7: Peak, Thicket, Cliff, Plain, Woods, Sea, Stream, Mountain(s); later
  types have no text there. The editor names the others from how they look (8 desert, 9 castle,
  13 castle walls, 14 wasteland, 15 bridge, 18 houses, 22 village, 25 road…).

### Redrawing tiles (kit v24)

- Metatile words: tile (10 bits), palette row << 10, h-flip `$4000`, v-flip `$8000`; the priority
  bit is never set. Chapter metatiles use rows 1–5 (row 0 = `PAL0` rarely).
- Chapter 8×8 tiles 640–767: 106–125 are used by the chapter's metatiles (17 of them by shared
  metatiles), leaving 3–22 free per chapter.
- **Animated tiles:** `$88:CFC2` sends 32 tiles (`$400` bytes) from `$DC:xxxx` (frames `$400` apart,
  table `$88:D013`) to VRAM word `$0A00` = tiles 160–191; tiles up to 254 also changed during play.
- **BG1 and BG2 share char base 0** (`$7A` shadow of `$210B` = 0): BG2's windows use tiles 768–910,
  and dialogue fills tiles 928+, so those aren't free.
- **Shared pool (kit v26):** shared tiles 0–639 that no chapter's metatiles use, outside 128–255:
  25 tiles (264, 271, 280, …). Verified: the Prologue with 10 redrawn tiles (23 pool tiles in use)
  shows them right at the start and after enemy phase 1 with battles and scenes (VRAM matches the
  ROM data for every tile outside 128–255).
- Verified: Prologue tile 66 redrawn from a picture (4 new 8×8 tiles, grass reproduced by
  colour matching) shows on all 50 cells; its terrain set to Peak (0) takes those cells out of
  Sigurd's move range. The kit recompresses the chapter's +3, +6 and +24 data into free space.

### Whole tile sets (kit v55)

- **Loading:** two places load a map's shared graphics with the same 32 bytes: `$88:80C9` (chapter
  start, and the title demo's maps) and `$88:8252` (a loaded game):
  `JSL $80A4BD` + `02 00 00 D9 00 50 80 00 00` (queue a DMA, mode 2: `$D9:0000`, `$5000` bytes, VRAM 0),
  `JSL $889305`, then `LDX #$17FE / LDA $D95000,X / STA $7F0800,X / DEX / DEX / BPL` (shared
  metatiles 256–1023). They go on at `$88:80E9` / `$88:8272`.
- **DMA queue** (`$80:A4BD`): reads the bytes after its JSL with DB = the caller's bank and writes the
  queue (`$0343` index, entries at `$0346`: mode, then 8 bytes; `$0345` = 1) **through DB**, so a caller
  must run in a bank where `$0000–$1FFF` is RAM (`$80–$BF`, not the far banks `$40–$7D`). The queue
  runs at once when `$70` is negative (`JSL $80A34F`), else in the next NMI; mode 2 is a DMA on
  channel 1 to `$2118`.
- **The kit's loader:** both places get a `JML` to a routine in a bank `$80–$BF` (`$B3` first):
  `LDA $000D6A`, a table of 13 words (12 chapters + the game's own), `JSR ($table,X)` to the chapter's
  copy of the 32 bytes (with its own DMA source and metatile source), `JML` back. A chapter's block in
  the far banks: its 8×8 tiles 0–639 (`$5000`, tiles 128–255 copied from the game's: the water
  animation keeps writing 160–191) then its metatiles 256–1023 (`$1800`). Its metatiles 0–255, tiles
  640–767, palettes (rows 1–5 replaced, 6–7 kept) and terrain go through the chapter header.
- **Tiles the game writes to the map during play** (`$7F:2400`, writers `$86:C721`, `$87:F000`,
  `$88:B3CB`, `$88:B3D9`):
  - `$86:C6E8` pastes a block `[width][height][words]` (`$FFFF`/negative = leave the cell) at x, y.
    Its callers: the chapter's scripted changes (chapter info block +2: 7-byte records
    `[chapter][?][flag][x][y][block ptr16]`, `$FFFF` at the end, block in the same bank; 0–7 per
    chapter: bridges, walls, gates), village damage (`$87:F0A4`: 4 kinds × 9 blocks, by damage stage),
    the per-kind footprint at `$87:F453` + 8 (castle `$87:F4A7`, village `$87:F4C1`), `$87:EF38`, `$87:F096`.
  - `$87:EFD8`: a tile `$50`, `$53` or `$56` beside a raided village becomes one of 4 by damage
    (`$87:F007`: X = tile − `$50` indexes overlapping words; it writes only the low byte).
  - `$88:B3C2` writes tile 0.
  - Together (clean ROM): 0–7, 10–15, `$20–$22`, 42–47, `$50`, `$53`, `$56`, `$72`, `$75`, `$78`, 159, 177,
    179, 191, plus each chapter's scripted ones: 28–64 tiles per chapter.
- **Verified** (emulator, from power-on to the Prologue's first player phase): a recoloured whole set
  shows right; a whole-map picture import (a 5 × 5 forest and a 6 × 4 lake painted in, terrain from
  the look-alike game tile) builds 296 tiles, 421 8×8 pieces, colours exact, 271 water pieces
  animating; the terrain window shows Forest and Sea there.

### Compression

The decompressor is `$80:AA02`. `$80:A9F2` is a second entry that sets `$D2` = 1 and starts the
source index at 0; streams decoded through it go wrong after the source crosses `$xx:8000`
(chapter 5 and endgame maps, chapter 9 map tiles). Kits up to v15 used `A9F2`; v16 uses `AA02`
everywhere, which decodes all 12 maps to exactly 8192 bytes.

- Source pointer: `$C8–$CA`
- Destination: `$CB–$CD`

| Control byte | Meaning |
|---|---|
| `00–3F` | literal run of n+1 bytes |
| `40–7F` | packed and RLE variants |
| `80–BF xx` | back-reference: `((b>>2)&15)+2` bytes, `((b&3)<<8)|xx` bytes back |
| `C0–FD` | longer back-references and runs |
| `FE`/`FF` | end of stream |

- **Writing streams:** `fe4lz.py` writes streams using only literals, back-references and the end byte.
- **Verified:** all 12 maps round-trip byte-for-byte through the game's own decompressor (`AA02`), run on the emulator.
- **Edited maps:** these are written to banks `$78–$7D` (upper halves, never crossing a bank) and the header is repointed. Verified in-game.

## Map locations: castles, villages, sites (V)

- **Where:** per-chapter info pointers are at `$86:C760` (12 used). Each info
  block starts with five word pointers into its own bank:

| Off | Points to |
|---|---|
| +0 | location list `[count][word ptr × count]` |
| +2 | not decoded (7-byte records with x/y; possibly map changes) |
| +4 | arena table, or 0 (see below) |
| +6, +8 | not decoded |

- **Location record:**

| Off | Field |
|---|---|
| +0 | index in this chapter |
| +1 | castle name ID (names at `0x505000 + 16·id`, text at +8; e.g. `$0C` Chalphy, `$22` Evans) |
| +2 | kind: 0 castle, 2 village (the only kinds the game uses) |
| +3 | x |
| +4 | y |
| +5 | castles only: castle-town facilities (below); 0 on each chapter's final castle |
| +6–7 | castles only: armory stock pointer, or 0 |

- **Kind table:** `$87:F453` holds word offsets to 10-byte records, one per kind.
  - +0 word: starting village gold (`$1388` = 5,000 for kind 2)
  - +2..+5: footprint around (x, y): castle −1..+1 × −1..+2, village −1..+1 × −1..0
  - Lookup routine for map cells: `$87:EA09`.
- **Visiting:** event condition `$0A COND_VISIT` takes the location index. In
  the Prologue, villages 3–7 run scenes 20–24.

### Castle-town facilities (+5) (V)

The town menu (`$8A:9858`) blanks each button whose bit is clear:

| Bit | Button |
|---|---|
| `$80` | Armory |
| `$40` | Pawnbroker |
| `$20` | Blacksmith |
| `$10` | Supply |
| `$08` | Augury |
| `$04` | Arena |

Vanilla values: `$78` in the Prologue (no Armory or Arena), `$FC` in most
chapters, `$F8` in chapter 6 (no Arena). Verified: setting Chalphy to `$FC`
adds working Armory and Arena buttons to the Prologue.

### Armory stock (+6) (V)

- A word pointer (same bank) to item **instance** bytes, ending `$FF $FF`.
- At chapter start `$87:EBC8` walks the list. Each instance whose state is
  still 7 (unused) is set to state 4 (on sale) with this castle's location
  index as owner. Item states are kept in a list at `$7E:3D87` that
  `$82:E810` searches: state 7 = unused, 4 = on sale, 1 = carried by a unit.
- Vanilla: the first castle of chapters 1–4 and 6–10 has a list (4–23 items).
- Verified: pointing Chalphy at a five-item list in bank `$90`'s free tail
  shows those five items in a Prologue armory.

### Village gold (V)

- At chapter start `$87:EBEA` calls `$87:F391` (kind → gold) and stores the
  result at `$7E:4E55 + 2·index`. Visiting reads it back through `$87:EDEB`
  and adds it to the visitor with `$84:B23C`, capped at 50,000. Brigands
  reduce it through `$87:EDF8`.
- So every village starts with the same 5,000. `fe4locations.py` gives
  villages their own amounts with a hook: the call at `$87:EBEA` becomes
  `JSL $7D:F000`, which looks up `[record ptr16][bank][gold16]` entries
  (table at `$7D:F060`, ends `$FFFF`) and falls back to `$87:F391`.
- Verified: a village set to 12,345 pays exactly that; the others still pay 5,000.
- Item and stat rewards are ordinary scene commands: `$4A $57` (give item)
  and `$4A $70` (stat boost), listed in `events/scenes.evt`.

### Arena (+4) (V)

- `[melee list ptr][ranged list ptr]`, each a list of unit ID words ending `$FFFF`.
- `$87:A082` picks `list[rank]` (rank 0–6 from `$84:96A0`). The ranged list is
  used when the fighter's weapon reaches 2 or more. If that unit is already
  in play (`$84:84B4`), the next entry is used instead. That is how chapter 2's
  rank 7 is Holyn until he joins, then Chaimos.
- Opponents are ordinary units: their class, level and items are in
  `units_generic.csv` (IDs 480 onward).
- The Prologue and chapter 6 have no table (pointer 0).
- Verified: a new Prologue table put Tiburon at rank 1.

### Talk menu (+6) (V)

- Word pointer (same bank) to 8-byte entries ending `$FFFF`; 0 = none (chapter 4):
  `[flag-chapter word][flag][unit A word, $FFFF = anyone][unit B word][needs]`.
- `$87:9E42` (called from the map action menu, `$84:8A42` and others) walks the
  list. A = the moving unit (`$056F`), B = the unit beside it (`$0574`).
  - `$86:8294` skips the entry once the flag is set: `$86:821F` finds the
    flag-chapter's block in `$7E:52B7`, `$86:9A50` tests the flag.
  - needs 0 = always, 1 = the talker has 10,000 gold or more (`$84:9F0D`),
    e.g. chapter 2's "anyone → Beowulf".
- The talk itself is a trigger-list condition `$04`/`$16` with the same pair and
  flag. A `$04` condition without an entry here never fires from the menu.
- Verified: entries for Sigurd → Noish/Alec/Arden in the Prologue (new list at
  `$90:F7BE`) made "Talk" appear and the new talk scene play.
- Kit: `talks.csv`.

### Other verified edits

- Renaming Chalphy to castle ID 42 shows "Kapathogia" in the terrain window.
- Moving village 3 next to Sigurd gives him a Visit command there; the scene
  plays and pays the village's gold.
- **New and removed locations (1.2):** the list can grow (a new list and new
  records in the info block's bank; +0 is repointed). The index field matches
  the list position (0, 1, 2, …), and other data names places by it: event
  conditions `$02` (castle taken) and `$0A` (visit), armies' castle lists and
  AI commands `$06`/`$07`/`$08`. Verified: a village (index 8) and a castle
  (index 9) added to the Prologue; `$87:EBC8` gave the village its gold
  (`$7E:4E55 + 2 × 8`) and a brigand raided it during two full turns.

## Armies and enemy AI (V)

- **Army table:** `$86:C784`, 72 × ptr24 (army IDs 0–71). `$86:C55A` returns
  record n in Y with its bank in DB. Each chapter's opening script assigns
  armies to slots with `$4B [slot][army]`.
- **Army record (9 bytes):** the pointers are 16-bit, in the record's bank.

| Off | Field |
|---|---|
| +0 | name: castle name ID (`$35` reads "Sigurd's", `$FF` none) |
| +1, +2 | unknown (player armies 6/3; enemies mostly 7 or 4 / 13) |
| +3 | → member unit IDs (words, `$FFFF`), spawned or joined at setup (`$84:BC42`) |
| +5 | → location indices the army holds (words, `$FFFF`), claimed at setup (`$84:BC21`) |
| +7 | → AI programs (ptr24 each, `$FFFF`) |

- **Own AI programs (2.8):** a block `== army N orders k @addr` in `ai_orders.evt` with N past the game's armies
  is assembled as a new program (jumps inside it are moved with it) and takes the place of program k of the army
  `orders_like` names. The copies go in the upper half of a free bank, addressed through the `$30-$3D` mirror
  (RAM at `$0000-$1FFF`, as for chapter scripts); the new army's record, program list, members and castles go in
  one bank together, banks `$81`-`$8A` with `$86` last (chapter info, talks and scripts need its room).
- **New armies (1.2):** the only reader of the army table is `$86:C55A`
  (`LDA $86:C786,X` for the bank, `LDA $86:C784,X` for the pointer), so the
  table moves to free space with new entries after the 72 (followed by
  `$FFFFFF`). A chapter's opening sets a slot up with `$4B slot army`,
  `$4D rel a b` (relations between slots: 1 = enemies, 2 = allies; the
  Prologue's six) and `$50 slot 00 00 00 00`. Verified: army 72 in slot 4 of
  the Prologue, copying Evans's relations and programs, through two turns.
- **Setup:** `$84:BBD2` runs per slot in `$4B` order, so a later slot's castle
  claim overrides an earlier one. Verified: moving Jungby from army 1 to army
  2 makes it Verdane-held at the start (`$7E:4E45+1` owner = slot 1).
- **Program choice:** `$87:D9B9` takes the unit's deploy `orders` byte n and
  loads entry n−1 of the army's +7 list into `$0E90`.
- **AI VM:** `$87:CD1E`, 36 opcodes through `$87:CD38`, `$FF` ends.
  - Each handler returns carry set when the unit has a job (decision made)
    or clear to fall through to the next command.
  - The program restarts from the top on every unit turn.
  - Argument lengths are taken from the handlers' fall-through paths, and
    every program in the ROM decodes cleanly with them (737 commands).

| Op | Args | Meaning |
|---|---|---|
| `$00` | – | stop |
| `$01` | addr16 | go to |
| `$06` | loc, mode | seize an enemy-held castle |
| `$07` | loc, mode | return to and hold an own castle |
| `$08` | loc | raid a village (kind 2, not yet destroyed) |
| `$09` | flag16, bit, x, y | move to (x, y) unless flag set; set it on arrival |
| `$0A` | – | attack whatever is in reach |
| `$0D` | unit16 | target a unit |
| `$0E` | unit16, n | follow a unit, staying within n |
| `$15`/`$16` | flag16, bit | set / clear an event flag (`$8699D6` / `$869A13`) |
| `$17` | – | raid any village |
| `$18` | – | attack anyone |
| `$1F` | turn, addr16 | go to once turn ≥ n (turn at `$0D8F`) |
| `$20`/`$21` | flag16, bit, addr16 | go to if the flag is set / clear (`$868294`) |
| `$22` | addr16 | go to if nothing can be attacked this turn (`$87:D411` fails) |
| `$03` | n | pace: n/256 of its move (0 = full) |
| `$04` | slot | never attack the player unit in that slot |
| `$0C` | shape, facing | march in formation |
| `$0F`/`$10` | – | go back to its castle (always / when no enemy is near) |
| `$11` | n | go home when under n/256 of its group is on the map |
| `$1E` | n, word | go home to heal when HP ≤ n/256 |
| `$23` | ptr24, addr16 | go to if the 65816 routine returns carry |

- **Handler details** (v30; decision in `$7E:201A` = action, `$7E:2002` = mode).
  Handlers return carry set when the unit has its job for the turn, clear to
  go on to the next command. Settings (`$02 $03 $04 $05 $0C`) always go on.
  - `$00` sets action 0 and stops: the unit does nothing this turn.
  - `$02 m` sets the mode `$2002` (the editor's "fight style", kit v56). Every unit turn starts in mode 1
    (`$87:CCB4`). Modes set by commands: `$06`/`$07` their argument, `$09` 0, `$0A` 4 (no target),
    `$0B` 5, `$0F`/`$10`/`$12` 2, `$11` 1, `$13` 5, `$19` 7, `$1A`-`$1D` 0; `$18`, `$0D`, `$0E`, `$17`
    use whatever is set.
  - **What the mode does:** `$86:B526` copies it to `$7F:4448` (5 when the unit's status has bit 13);
    for each candidate attack `$86:A174` runs `JSR ($A18F,X)` by mode:
    - 0 `$A1A1`: in reach (`$7E:754A,X`), scored, and own HP / 2 + turn / 2 ≥ damage taken (and with
      `$2000` bit 2, `$445A` ≥ `$445C`). Careful.
    - 1 `$A1CD`: in reach only; the pick among candidates is random (`$86:A258`, `$80:A73A` vs `$4438`).
      Turns into 2 once the group has targets (`$86:AF43`, table `$86:AF57`).
    - 2, 7, 8 `$A1D1`: in reach and scored. Score (`$86:A2B1` → `$441C`) = damage dealt (`$86:A3AA`)
      + (21 − foe HP) (+20 when it kills) − damage taken (`$86:A3EC`) − (21 − own HP) − terrain
      (`$7E:654A,X`, ≤ 7). Mode 7 also skips `$86:B771` for targets with `$7E:438B` bit 4.
    - 3, 6 `$A1DF`: never. **Verified:** chapter 7 copy with the default changed to 3 at `$87:CCB5`:
      no battle in the enemy phase (default 1, 0 and 2: the same Mercenary/Javelin battles).
    - 4 `$A1E1`: scored and own HP − 5 + turn / 2 ≥ damage taken, ⌈dealt / 2⌉ + turn / 2 ≥ taken, own
      HP × 3 ≥ terrain. Also the group's centre stays (`$86:B090`). **Verified** (default 4): battles
      started at once, without the march.
    - 5 `$A221`: only from the tile it stands on (`$86:A23E`: distance 0), scored; centre stays.
      **Verified** (default 5): no battle.
  - Modes 3, 6 and 7 skip the after-move check `$86:B7E0`.
  - `$03 n` = **pace**: `$2008` = move (`$84:9D61`) × n / 256 + 1, or the full
    move when n = 0. `$86:B0B6` uses it to pick how far the group's centre
    advances (`$86:A6CD`, `$86:AD5E` → `$2010/$2012`).
  - `$04 n` = **spare a slot**: `$201E` = n; `$18`'s target loop skips a unit
    whose `$84:A358` (record +4 & `$7F`, the player army/love slot) equals it.
    Vanilla: `04 12` (Raquesis) in Eldigan's army, `04 08` Lewyn, `04 17` Aideen, `04 01` Sigurd.
  - `$05` sets bit 9 of `$7E:2000` (unused in the game; effect unknown).
  - `$06 loc mode` falls through once the castle check (`$84:C15F` ≠ 1) fails,
    i.e. after it is taken; otherwise action 1 toward the castle, mode = arg.
  - `$07 loc mode` only acts while the castle's owner is the unit's army
    (`$0E7E`); mode 5 runs `$0B` instead; if `$87:D411` finds a target it runs
    `$18`; otherwise action 6 and, when no formation is set, formation 13 facing 0.
  - `$0A`: if `$87:D411` finds something attackable this turn, `$18`; else
    action 4, mode 4 (stay). `$0B`: action 5, mode 5 when `$2000` bit 2 (targets
    listed) is set, else go on. `$22 addr` jumps when `$87:D411` finds nothing.
  - `$87:D411` walks the group's target list (`$7E:2022` count, 14-byte
    entries from `$2024`) through `$87:D45B`; carry set = a target can be hit
    (index in `$0E82`, sets `$2000` bit 6).
  - `$0C shape facing` = **formation**: `$2004` = shape, `$2006` = facing & 3.
    `$87:DA53` places each group member at the centre (`$2010/$2012`) plus an
    offset: shape table `$87:DCD8` (15 word pointers, then 18 signed x/y byte
    pairs per shape, indexed by the member's place `$84:C935`), turned by the
    facing (`$87:DAB0`: 0 = (x, y), 1 = (−y, x), 2 = (−x, −y), 3 = (y, −x)).
    With members behind the leader (negative y) facing 0 marches south.
    Not confirmed in game: in a Prologue test (DiMaggio's group, program
    replaced by `0C s 0` + seize or move-to), shapes 0, 5 and 7 left the
    group on the same tiles after enemy phase 1. It may only show when the
    leader is on the map or over several turns.
  - Tested from power-on (v30): the same group's program set to `00` keeps it
    at its start tiles; `09` move-to (22,16) moves it toward there.
  - `$0D unit` aims at the unit (action 3) unless it is off the map (status
    bit 9) or bit 13. `$0E unit n` follows it (action 8, distance `$201C` = n).
  - `$0F` = go back to its castle (action 9, mode 2, `$2000` bit 8). Actions
    9, 10 and 12 head for a castle the army holds (`$86:BD06`: `$84:BE3D` →
    kind 0) with command 3 (10: `$0D`). `$10` does it only while `$7E:5025` = 0
    (no enemy near). `$12` attacks via `$18` then action 11 (back toward the
    target tile).
  - `$11 n`: when the unit (`$2020`) is on the map and the share of its group
    still on the map (`$87:D3BD`: units with the same `$84:973F` as `$0E80`,
    minus those with status bit 9, ×256 / total) + 1 < n: action 10, home.
  - `$13`: action 7, mode 5 (hold). `$19`: `$18` with mode 7.
  - `$14 n`: on turns that are multiples of n (`$80:A17E` remainder), if the
    group is not all on the map, `$84:C54C` runs `$84:A9B6` on every member
    with status bit 9 (off the map) and `$87:D811` regroups: probably
    reinforcements.
  - `$1A`–`$1D` (one handler, `$87:D1FE`): for each enemy in `$7E:5030`
    (13-byte entries, count `$5025`), count its four neighbours that are free
    or held by the group; at 3 or more, follow it at distance 1 (close in).
  - `$1E n w`: when the unit's HP × 256 / max HP − 1 < n, or (status bit 15
    clear and HP share < word w, `$0100` = not full) → `$18` targets, then `$0F`.
    Vanilla `1E 4C 00 01`: home to heal at about 30%.
  - `$23 ptr24 addr` calls the routine and jumps when it returns carry clear.
- **Unit positions (RAM):** unit object +4 = index i, x = `$7E:441B + i`,
  y = `$7E:44AB + i` (words); +6 army slot, +7 deploy `orders`.
- **Verified in-game:**
  - Setting `orders` to 0 for four Prologue units kept them in place during
    enemy phase 1 while the rest moved as usual.
  - Changing army 2 orders 2 from "turn ≥ 3" to "turn ≥ 1" made exactly
    those four units (0.4–0.6, 0.17) march on turn 1.
  - Kit v21: army 2 program 1 rewritten as `00` ("stay put", via the editor)
    kept 0.0–0.3 at their starting tiles after enemy phase 1; in the
    unedited game they march toward Jungby ((45,17), (48,14), (51,13), (58,13)).
- **Kit:** new lines in `ai_orders.evt` can jump to a command of the same
  program with `@Lk` (k = its position in the program, from 0).

## Skills (V)

- **IDs:** 1–29. `HasSkill` (`$87:A19D`, ID in A, unit in `$056F`) tests three
  masks per ID, all in bank `$87`:

| Table | Entry size | Tested against |
|---|---|---|
| `$87:A1EA` | 3 bytes | the unit's 24-bit personal field (record +28), loaded by `$84:A58A` into `$0571/$0572` |
| `$87:A244` | 2 bytes | the class skill word (class +28), read by `$87:A6D1` |
| `$87:A280` | 2 bytes | each carried item's skill word (item +8), checked by `$87:A2EF` |

- **Names and sources:**

| ID | Name | Sources |
|---|---|---|
| 1 | Canto | class 0, item 12 (Knight ring) |
| 2 | Pavise | class 1 |
| 3 | Wrath | personal 0, class 2 |
| 4 | Pursuit | personal 1, class 3, item 11 |
| 5 | Adept | personal 2, class 4 |
| 6 | Steal | class 5, item 0 |
| 8 | Dance | class 7 |
| 10 | ? | class 9 (Troubadour), item 1 |
| 11 | ? | personal 3, class 10 (Knight Lord) |
| 12 | Charm | personal 4, class 11 |
| 13 | story flag | personal 5 (Deirdre, Julia) |
| 14 | Nihil | personal 6 |
| 15 | Miracle | personal 7, item 3 |
| 16 | Critical | personal 8, class 12, item 4 |
| 17 | Vantage | personal 9 |
| 18 | Accost | personal 10 |
| 19 | Astra | personal 11 |
| 20 | Luna | personal 12 |
| 21 | Sol | personal 13 |
| 22, 23 | unused | personal 14, 15 |
| 24 | Renewal | personal 16, item 5 |
| 25 | Paragon | personal 17, item 6 |
| 26 | story flag | personal 18, item 7 (Finn, Quan, Ethlyn) |
| 27 | Recover | personal 19, item 8 |
| 28 | Bargain | personal 20, item 9 |
| 29 | Return | personal 21, item 10 |

- **Skills menu:** lists the IDs in the word table at `$8B:DFBF`
  (2 3 4 5 6 8 12 14 … 28). Its names are pre-drawn tiles.
- **Activation:** `$84:E14C` loops IDs 19–23 for the attacker, unless the
  defender has Nihil (14).
  - The rate is `JSL $849BCB` (Skl), and `$84:EF9C` rolls it against
    `$80:A73A`. The activated ID goes to `$7E:CCDC`.
  - Verified: with a 100% Astra rate, `$7E:CCDC` = 19 and Sigurd strikes five times.
- **Effect constants:**

| Skill | Code | Constant(s) |
|---|---|---|
| Wrath | `$84:E663` | crit = `#100` at `$84:E67F` |
| Charm | `$84:DBDC` | `#10` |
| Miracle | `$84:FAC6` | threshold `#11` (`$84:FADC`, `$84:FAE6`), step `#10` (`$84:FAEB`) |
| Renewal | `$84:AFF9` | `random(#6) + #5` |
| Recover (27) | `$84:B022` | full heal |
| Paragon (25) | `$84:EF35` | experience ×2 (`ASL`) |
| Vantage (17) | `$84:E236` | HP ≤ max/2 |

- **Stat getters:**

| Stat | Getter |
|---|---|
| max HP | `$84:9AE5` (cap 80 for named units) |
| Str | `$84:9B15` |
| Mag | `$84:9B70` |
| Skl | `$84:9BCB` |
| Spd | `$84:9C26` |
| Def | `$84:9C81` |
| Res | `$84:9CED` |
| Lck | `$84:9DE8` (unit data +7; `$FFFF` for class-based units) |
| Move | `$84:9D59` (class +25, +3 with item bit `$0002`) |

  (Before 2.4 this table gave `$84:9D59` as the Luck getter; it is Move. The status screen calls
  Str Mag Skl Spd Lck Def Res from `$8B:B11C`.)

  Each getter calls `$84:A6B6` (holy-blood bonus) into `$4C`, which shows as
  "+n" on the status page.
- **Kit hooks:**
  - **Stat skills:** `$7D:F400` replaces those six JSLs. It adds `amount` for
    each `[id][stat][amount][0]` entry at `$7D:F480` when `HasSkill` or the
    item check passes. It saves `$0571`–`$0574` and `$0583`–`$0586` around the
    checks.
  - **Rates:** `$7D:F500` replaces `JSL $849BCB` at `$84:E156`. Entries are
    `[stat][pct][flat][0]` at `$7D:F5C0`, and it uses the SNES multiply/divide
    registers.
  - **More skill IDs:** these move the three mask tables to bank `$87`'s free
    tail. The kit patches the 10 operands at `$87:A1BA/A1C2/A1D4/A2D8/A2E0/A319/A38B/A3B1/A3BA/A400`,
    and keeps the names of new skills at `$7D:F600` (`'SKL'` + count).
- **Verified in-game:** a Str +5 personal skill and a Def +3 class skill show
  as "14+5" and "9+3". Knight Lord given Astra lists Sigurd as an Astra
  bearer in the Skills menu.

## Battle engine (V)

Combat structs in bank $7E: attacker (the unit that started the fight) `$4EB5`,
defender `$4F15`, `$60` bytes each.

| Off | Field | Off | Field |
|---|---|---|---|
| +00 | map slot (bit 15 = none) | +2A | weapon type |
| +06 | unit pointer (`$056F`) | +30 | attack speed (signed) |
| +08 / +0A | unit index / class | +32 | displayed hit = clamp(hit − foe avoid) |
| +10 / +12 | HP / max HP at start | +34 / +36 | hit / avoid (signed) |
| +14 | level | +38 / +3A | crit / attack (`$FF` = cannot attack) |
| +24 | flags (`$100` Pavise, `$2000` Adept) | +3C / +3E | defence vs the foe's weapon / bonus damage |
| +28 | item | +40..+5F | unused (cleared at setup) — the kit's scratch |

- **Setup:** `$84:D5DC` and `$84:B79A` end with `JSL $84D9B6` for the second
  side. The combat-bonus hook replaces that call.
- **Rounds:** `$84:DEEB` sets the striker `$CCD8` and target `$CCDA`.
  - `JSR $E0DE` picks the attack skill into `$CCDC`. It is sword-only through
    `JSL $87E48D` at `$84:E13D`; the rate is `JSL $849BCB` at `$84:E156`.
  - It pushes the event `(id<<8)|$FE` with `$82:E465` into the list at `$7E:4F81`.
  - `JSR $E2AB` counts strikes.
- **Per hit (`$84:E4ED`, variants `$E838`/`$E873`):**
  - `$E554` hit roll.
  - `$E5ED` Pavise: rate = level, event `$02FE`.
  - `$E686` crit.
  - `$E6C4` damage: atk + `$0574` − def − bonus, or no defence for Luna `$14`.
  - `$EEFF` Sol heal (`$84:A927`).
  - `$E6F6` apply (`$84:A8C7` subtracts HP from unit +0D).
- **Strike events:** `[flags][damage]`, where flag `$01` = defender struck,
  `$04` crit, `$08` miss, `$10` kill.
- **After the battle:** `$84:DD6B` (player turn) runs Canto `$84:C9E3`, then
  `$84:CAA9` to end the unit's action. That sets slot flag `$08` = done at
  `$84:CB24`. Slot flags are at `$7E:489B`/`$438B` (`$80` on map, `$40` acted,
  `$10` moved). `$7E:4EAA` bit `$30` = the attacker's blow defeated the foe.
- **Kit hooks:**
  - `$7D:E000` region: header `SFX` + table pointers (combat, effects, extra
    lists, menu).
  - JMLs at `$84:E554`, `$E5ED`, `$E6C4`, `$EEFF`, `$DD6B`, `$CB24` and
    `$87:A19D` (HasSkill: IDs 30+ also check the unit/class lists).
  - A trampoline in the `$84` tail replaces `JSR $E0DE` at `$84:DEFD`.

## Skills menu (Naga build) (V)

- **List:** 18 skill IDs at `$8B:DFBF`, read at `$80:D889`, `$8B:D9C6` and
  `$8B:DC58`. The row count is at `$80:D8E2` (CMP #18), the last row at
  `$8B:DCEE` and the bottom scroll at `$8B:DC09` (8-pixel steps).
- **Row text:** 32-byte strings at `$50:7A00` + 32×row, drawn by `$87:9354`
  from 18 unrolled calls at `$80:D523`.
  - Glyph code `$01NN` / `$02NN` = BG3 tile `$NN` / `$1NN` (top) and +16 (bottom).
  - `$8140` is the blank (tile `$FF`).
  - Glyph tiles: raw 2bpp at `$45:0000` (tiles 0–`$13F`) and `$45:D000`
    (`$140`–`$1FF`, bearer names). Free: `$E0`–`$EE`, `$100`–`$10F`,
    `$120`–`$12F`, `$1E6`–`$1EF`.
- **Help pane:** 128×64 2bpp picture per row at `$59:4000` + `$800`×row (name +
  3 lines). `$51:1500` DMAs it to VRAM `$1400` (word).
- **Icons:** 16×16 sprites from groups of 7 rows drawn by `$8B:DAB4`
  (`$80:87C7` lists). The pane icon is per row at `$8B:DB7E` (sprite tile −
  `$20`). Unused icon tiles: `$2A`, `$4C`, `$4E`, `$6A`, `$6C`, `$6E`.
- **Bearers:** `$7F:81F9` + `$40`×row, counts at `$7F:8741` (21 rows of room).
  The kit moves them to `$7F:A000` / `$7F:A800` for longer lists.
- **Icon pictures (v54):** raw 4bpp sprite tiles `$20`-`$7F` at `$DE:34C0`
  ($C00 bytes; the Skills menu DMAs them to OBJ VRAM `$4200`, the status page
  to sprite tile `$80`+), one palette for all: `$DE:00C0` (OBJ palette 3 in
  the menu, 7 on the status page). An icon at sprite tile T uses tiles T, T+1,
  T+16, T+17.
- **Status page (v54):** `$87:A415` sets `$7E:2002+id` for the unit's skills
  0-29 (`$87:A373`/`A39C`/`A3CD`), `$89:A376` lists up to 7 as (id, icon) at
  `$7F:81B3`/`$7F:81C1` (count `$7F:81B1`) with icons from `$89:92FE` (tile -
  `$20`, `FFFF` none). X on the page picks one (`$7F:81CF`): `$89:A3C0` shows
  its help picture from `$89:AC56` (ptr24) through `$51:1A00` (which forced
  bank `$59` with `LDA #$5900 / STA $25` at `$51:1A11`), the header icon from
  `$89:A52D` (tile add from `$80`), the text pointer `$89:ABF9`, and
  "Personal/Class skill" from `$87:A2BC` (carry = personal). The kit replaces
  `$89:A376` (new skills through HasSkill `$87:A19D`), repoints the four tables
  to copies with the new ids, NOPs the bank `$59` load and answers `$87:A2BC`
  for new ids from its unit list. `$89:D74A` (a list of skill names elsewhere)
  still loops over 0-30 only.

## Generation 2 (V)

- **Transition:** `$84:81FF`, called from the chapter loader `$84:80EC` when
  the chapter (`$0D6A`) is 6. It walks `$84:8237`: 6-byte entries (unit,
  action, param), ended by `$FFFF`, with handlers at `$84:822D`.
  - 0 = leave (`$84:B1E4`, then `$84:83B8`)
  - 1 = become another record (Finn → 34)
  - 2 = mother: make her children (`$84:BAA1`), then leave
  - 3 = Seliph
  - 4 = Altena
- **`$84:BAA1`** needs the mother alive (flags & `$200` clear), except
  Deirdre and Ethlyn, and married (lover = data block +3).
  - It takes the two children from `$83:8993` (9 offsets by army slot − 16,
    then child pairs) and the born flags from `$84:BB1E` (same layout).
  - It spawns them with `$00` = father and `$02` = mother.
- **A child's record (`$84:8F83`)** copies both parents into `$7F:EB66…`
  (mother) and `$7F:EBF4…` (father), then:

| What | Rule | Code |
|---|---|---|
| Growths | (2 × same-gender parent + other) / 2 | `$87:A9EA` |
| Stats | (2 × same-gender + other) / 10 + level-ups, capped at 15 by `$51:6300` | `$87:A83A` |
| Holy blood | heir's in full + the other parent's halved | `$87:A9FB` |
| Personal skills | (mother \| father) & a 3-byte mask per child at `$87:A975` | `$87:A8E1` |
| Gold | (mother + father) / 10 + 2000 | operands at `0x07A74F` and `0x07A75D` |
| Items | everything the heir carries | `$87:AA39` |

- **Personal block (`$16` bytes):** char ID (2), name ID (2), slot, gender,
  father ID, growths (8), skills (3), blood (4). The status screen's "mother"
  comes from `$84:A40D`, which searches `$83:8993`.
- **Heaps:** child unit objects come from the heap at `$7E:2D4F`, which is
  `$3DA` bytes, exactly 17 × (`$34` + 6). The 18th crashes the allocator
  (`$82:F032`, then BRK). Spawning is at `$84:8FDF` and loading a save at
  `$87:F611`.
- **Born flags:** event flags `$16`–`$23` (`$8680BE` sets, `$86812E` tests).
  Scripts use them as `07 f / 03 T / [substitute] / 02 E / T: [child]`.
  - Chapter 6's opening (scene 217) places Ulster or Rodolbahn, Larcei or
    Radney, Lana or Mana with event `$50` (unit, army, x, y).
  - `$91:AEF2` holds (substitute, child) pairs, with army slots at
    `$91:AF2C`. Scenes use it (`$91:AEAE`) to name whichever of the two exists.
- **Love:**
  - Men are listed at `$83:848D` (38) and women at `$83:84DB` (25).
  - Starting love is at `$83:850F` and growth at `$83:8738`: word offsets per
    woman, then one byte per man. Generation-2 women are indexed from man 15.
  - A start byte of `$FF` means never and `$FE` means 499; otherwise it is ×10.
    Growth bit 7 = negative.
  - Love is added at `$87:AE05`, and 500 marries the pair (`$84:8C31`).
  - **In RAM (port 0.15's love tracker):** a woman's unit handle +`$10` is a
    long pointer to her love block (0 for men): one word per man, word k =
    the man in army slot k + 1 (slots 1–15; `$1FF` in the low 9 bits =
    never). The slot is the record's +4 (`$84:A358`: handle +7 → record,
    +4, bit 7 = none; women are 16 and up). `$87:AE05` takes the man's slot
    in A and the woman in `$056F`; at 500 `$84:8C31` writes each one's slot
    into the other's unit object +3. Love rises at the start of the player's
    turn (verified: Nanna and Leif 107 → 114 at chapter 7, turn 2).
- **Unit-list names:** `$50:A000` + 16 × name ID holds up to 6 big-endian
  tile IDs (top row; bottom = +16). They point into a pre-drawn sheet in VRAM:
  generation 1 `$45:D000` (6 rows), generation 2 `$45:E000` (10 rows), loaded
  at `$80:F64B…`. Entries past name 511 overlap other data; the kit hooks
  `$51:0736` for 570–575.
- **The kit's replacement:** `fe4gen2.py`.
  - It hooks the transition with a trampoline at `$84:8204`.
  - Its table has 16-byte entries: child, parent, flag, always, weights ×4,
    mask ×3, joins, parent's gender.
  - Each couple's children are made, then the mother and (if the transition
    would only send him away) the father leave, which keeps memory free.
  - It hooks the mask, growth and stat code, the child heap, and `$84:A40D`.
- **Verified with `dev/ch6start.py`:** all 17 children plus a new one (18 in
  all); Ced as Lewyn's son; Ulster's substitute swapped; a new child joining
  at chapter 6; save and reload with 18 children.
- **Later chapters (v51):** `ch6start.py --chapter N` keeps the chapter number as data after its code
  (`LDA long`), so its code is identical for every chapter. Chapters 7 and 8 open and play (their own
  recruits only). Opening chapter 9-11 directly stops in their opening scenes: the player list
  `$7F:832D` (count `$7F:82CD` = 0) is sorted by `$8B:CCFA` / `$8B:CD20` with a bad index and the
  rotation at `$8B:CD3C` overwrites RAM. They need the army a chapter end carries over.
- **Chapter end (v52):** event `$78` (scenes call it as `4A 78`; handler `$86:99CF`) runs `$81:B2AA`:
  turns taken to `$0D93` + chapter x 2, `$0D79` |= `$0400` (cleared), kills two tasks (`$85:9B94`),
  then `$0D81` = 6 (outside the Final Chapter), which brings up the Save Game screen. That screen's end
  (`$91:D921`) tests `$0D79` bit `$0400` and calls `$81:B301`: fade (`E0`), `INC $0D6A`, `STZ $0D79`,
  and the task `$82:82D3` opens the next chapter with the army as it stands (no SRAM involved).
  Starting a map sets `$0D79` again and `$0508` = 1 (`$81:A97F`, cleared at `$81:A9A6`); song start
  commands (`$80:9846`) wait while `$0508` is set, and the Save Game screen ignores input while a
  song request (`$04BA`) is waiting, so a song asked for while no map runs blocks it.
  `ch6start.py --chapter 9-11` (v52) starts at chapter 6 and ends chapters 6 .. N-1 at once: each
  opening script is copied with `78` after its opening scene, its map-start song (`$81:AB0E`) is set to 0,
  and a hook at `$91:D921` treats those chapters as cleared (and clears `$0508`). `--ending` also turns
  the Final Chapter's turn-2 scene into scene 412 (`4A 78`, then the ending's scenes and songs 126/145).
- **The game's own error stop at `$91:A852`:** an army's move order (`$81:8FA1`, from the army AI at
  `$91:C2BA`; state in `$181E`-`$1830`, army in `$0574`) asks `$87:B01D` for a route to a location
  (`$1820`, from the chapter's table at `$83:8000`); if none is found (carry set) the next byte is
  `BRK` and the game stops. A random-input run of the chapter 10 test copy hit it (army `$36`,
  location 3) on frame 80,123; the interpreter and the translated code agree there.
- **Saves in generation 2:** each player phase can start with the "Save Game" screen (slots at
  `$30:6000` + slot x `$800`; written by `$91:ED47` and friends); the title then offers "Start Chapter",
  which resumes on the map.

## Moving script blocks (V)

`fe4asm.py` rebuilds any chapter script, scene or AI program that gained or
lost commands.

- **Where moved blocks go:**
  - into the zero tail of the block's own bank
  - otherwise scenes may go into banks `$70–$7D`, but only when every jump
    stays inside the block
- **What gets repointed:**
  - chapter header ptr24s (`$86:C739` + 2 or + 5)
  - scene table entries (`$8F:E8BF`)
  - army orders lists (army record +7)
- **Jumps:** event `$2B`, scene `$02–$04` (absolute) and `$05/$06`
  (relative), and AI `$01 $1F $20 $21 $22 $23`. Targets inside the block are
  remapped.
- **Checks:** the moved block is decoded again with the game's rules and must
  match the lines written.
- **Dialogue:** messages edited at the same time are repointed at the moved copy.
- **Verified in-game:**
  - A `GIVE_ITEM` added to Prologue scene 20 (moved to `$B1:FDB6`) gives the
    Speed ring on the village visit.
  - A `GIVE_ITEM` added to the Prologue opening script (moved to `$90:F678`)
    starts Sigurd with it.
  - `RAID_ANY_VILLAGE` added to the top of army 2 orders 1 (moved to
    `$90:F682`) sends those four units toward the villages on turn 1.

## Music (V)

Found for kit v49 by logging the SNES side of the sound chip ports and the song requests in the
Prologue (lsrun `--apu`, `--dsp`, `--wav`).
- The game asks for a song by writing its number to `$04BA` (slot 0; `$04BC` is a second slot). Each
  frame `$80:95CD` runs `$80:9677` for a new number: `$04C6` = the song running, `$0510` = the last one.
  Song n's script: word pointer `$F7:943E + 2(n-1)`, bank `$F7` (160 songs). A script word's top 6
  bits are a command (1-based, table `$80:9703`), the low 10 bits frames to wait; a command takes a
  word argument. 11 (0-based 10) uploads the music data (list at the argument, `$04FA`/`$04FC` = FD,
  sent by `$80:91B3` through ports 0-3), 16 starts it (`$80:9846`: C8-CA play, CB-CD play as map music
  that the sound option can bring back, `$04EB`), 17 picks the battle variant by the fighters' classes
  (`$7E:4EC3` / `$7E:4F23`, C2-C4), 0-3 queue sound effects. Ten numbers share another's script.
- Commands to the sound chip: queue `$04D8-$04DD` (`$80:8F6F`, `$80:8FA3`, `$80:8FAD`; `$04D6` is the
  one being sent through `$2140`), a second queue `$04E0-$04E8` for port 2 (`$80:900D`). Measured:
  E0 / E1 / E2 fade the music out in about 0.5 / 0.75 / 1.25 s, C0 and F8 stop it, C2 stops all sound.
  `$04F6` bit 1 = the chip says music is playing. `$04EA` bit 4 = the sound option "off" (no music,
  sound effects stay; `$87:BF70`), bit 6 = mono.
- Map music tables (bank `$81`, words): `$81:AB0E` the song when a chapter's map first starts and
  `$81:AA4D` your phase's song, 12 chapters each (they differ only in the final chapter, 46 / 45);
  `$81:AA65` + 2 x name: an army's phase song, by its name (army record +0, the castle name number;
  `$84:BD78`). `$81:AACF` picks song 32 instead of yours in some cases; `$84:C15F` gives some armies
  29 (`$1D`) or 42 (`$2A`). Verified: Prologue first song 17 -> 52 and Evans (name 34) 33 -> 60 play.
- Kit v50, also verified by changing them: `$91:F7B7` 12 words, the song when a chapter opens (its first
  scene, after an E2 fade at `$91:F7A1`; 0 = none, the final chapter); songs fixed in code: `$9B:FB8B`
  opening (1), `$9B:FBAA` title screen (3), `$91:E70A` the Jugdral Chronology (4) (operands of `LDA #`);
  scene command **`$0E nn` PLAY_SONG** (handler `$91:BF17`, writes `$04BA`; 379 in the scenes), `$0F` /
  `$10 nn` sound (`$80:8FAD`), `$11 nn` port-2 sound (`$80:900D`), `$12 nn nn` sound command (`$80:8FA3`,
  e.g. E0 fade). The opening narration (song 94) runs from a script at `$8D:FC70`, outside the scene table.
- Battle music: `$84:D694` sets `$7E:4EB3` (then `$96:95F5` plays it): the first rule that fits wins:
  attacker `$4EBD` Seliph (`$19`) or Julia (`$2B`) against `$4F1D` Julius (`$18E`/`$1C6`) 53; defender
  Julia 80; Arvis (`$190`) 52; a boss 54 (20 `CMP #unit` at `$84:D741-$84:D7A0`); a case at `$84:D6F2`
  62; one at `$84:D721` 51; attacker side (`$438B,X & 3` = 1 or 3) 50, else 49 (operands `$84:D6C9`-`D6EC`).
  Other battles store their own: `$84:E023` 51 (event battles, the Prologue's first fight), and `$84:AC15`,
  `B542`, `E1BD`, `E996`, `E9DB`, `EA2F`, `EAD0`, `EB67`, `EBCD`, `EC78`, `EDA6`, `EE2A`, `EEA9` (not identified).
- **MSU-1 hooks** (the PC port 0.10 adds them; `port/tools/music_patch.py`, kit `fe4msu_data.py`):
  `$80:968A` (`STA $04C6,X / AND #$00FF` -> `JSL $80:FD00`): for slot 0, if `$2002-$2007` read
  "S-MSU1", the track is chosen (`$2004/$2005`) and, when present, played (`$2006` = FF, `$2007` = 3),
  the game's music is stopped (F8 when `$04F6` bit 1) and the script ends (return to `$80:96F0`, A = 0);
  a missing track stops the MSU-1 track. `$80:8FD5` (`PLA / STA $04D8,X` -> `JSL $80:FD73`): E0-E2
  joining the queue also set the MSU-1 volume to 0 (a fade). Code at `$80:FD00-$80:FDAF` (bank `$80`'s
  empty end). Verified in lsrun and in FE4.exe under Wine (recompiled): OGG / FLAC / MP3 tracks play
  for songs 17, 51 and 107, the game's music stops and the sound effects stay; without the chip the
  patched ROM plays as before. Kit v50 `build --msu` adds the same hooks; the PC port 0.11 writes MSU-1
  tracks (`FE4.exe --make-pcm in out`: 44.1 kHz stereo, "MSU1" + loop point); verified the built ROM plays
  `name-17.pcm` and `name-51.pcm` through lsrun's MSU-1 chip.

## Title screen (v53)
Traced on the title (lsrun `--dump`, PPU line log) after Start and after the opening. Mode 1:
main screen BG1 + BG2 + OBJ, colour math adds the sub screen (BG3) to BG1 only.

| Layer | Data | Notes |
|---|---|---|
| BG2 background (knights) | tiles `$9C:8000` (LZ, $4800 bytes; first 512 tiles to VRAM $2000), map `$9C:BBB7` (32x32), palettes 5/6 = colours 1-15 of rows 5/6 of the LZ 256-colour block `$9C:BFA1` (copied via `$7F:6700`/`$7F:6720`) | vscroll 31: screen row y shows map line y + 32 |
| BG1 logo | tiles `$43:0000` (Naga, LZ, $2200 bytes = 272 tiles to VRAM $4000), map `$42:24D0` (32x32, via `$7F:6000`), palettes 2 `$E0:26FF`, 3 `$E0:26C3`, 4 `$E0:2759` (9 colours; its 9th is OBJ palette 4's 1st) | vscroll -1; content tiles have priority (in front of the sprites) |
| OBJ emblem | tiles `$F5:7E44` (LZ, $2C80 bytes to VRAM $6000, decompressed at `$7E:8B88`), OBJ palettes 2 `$E0:271D`, 4 `$E0:2769` | OBSEL size 0 (8x8 / 16x16) |
| BG3 shine (after Start) | map `$42:2B10` (64x32) to VRAM $5800, 2bpp tiles `$42:2660` to VRAM $5100 | added to BG1 |
| BG3 shadow (after the opening) | map `$42:29A0` to VRAM $0C00, same tiles | subtracted from BG2/OBJ |

- Loaders: `$95:EE73` (during the opening: logo tiles/map to `$7F:0000`/`$7F:6000`), `$95:EF54` (the title,
  `JSL $80:A4BD` + 9 inline bytes per DMA: mode, source, size, VMAIN, VRAM word address), palettes
  `$95:F07E`. Each source is `LDX #lo` / `LDA #bank` before `JSL $80:AA02`. The opening's path loads the
  same streams from a graphics script table at `$97:F369`: 11-byte entries (0, source, $7E:8B88,
  VRAM, size).
- The menu and the chronology load the knights again (`$97:F45B` map, `$97:F466` tiles) with a taller
  layout of their own (the parchment below the knights): a new title background must not move those.
- The opening's logo fly-in shows map rows 14-20 of the logo and fills rows 21-26 with tile `$0B`;
  the title it runs into keeps rows 25-26 filled with `$0B`.
- Sprite objects (`$95:F967` creates one from a 13-byte descriptor: script ptr, bank, frames table,
  x, y, tile add (`$7F:D09D`), attribute OR (`$7F:D09B`); `$95:F8BC` runs the script: `nn tt` = frame
  nn-1 for tt frames, `80 nn` = back nn entries): `$99:FE92`/`$99:FE9F` the sword sliding in after the
  opening, `$99:FEAC` the sword after Start, `$99:FEB9`-`$99:FF3B` the book in 11 pieces (both).
  Frames tables hold 16-bit offsets to metasprites in the same bank.
- Metasprites (`$80:87C7`, DB = their bank): count word, then 5 bytes each: x word (bit 15 = 16x16),
  y byte (signed), tile/attribute word. The routine writes the OAM buffer `$1C00` with `STA $1C00,X`
  through DB, so metasprites must be in a bank that mirrors RAM ($80-$BF).

## Opening scenes (editor 1.2)
A chapter's init block ends with `$30 RUN_SCENE`; the Prologue's opening is scene 1. Scene commands the
editor's opening builder writes (each verified on the Prologue in lsrun):

| Command | Meaning |
|---|---|
| `4A xx …` at the start | the map's set-up events (the Prologue: `4A 4A 00`, `4A 49 01 00` …); always kept |
| `3A x y`, `3B 80`, `34 02 00`, `FD` | put the view's top-left at cell (x, y), before the map fades in |
| `46 04` | the map fades in; `2A` then waits for it (a text started before it ends leaves the screen half dark and shows nothing) |
| `40 x y 04`, `FD` | scroll the view to (x, y) (speed 4) on a running map (scene 2 does this) |
| `0C ptr`, `FD` | a conversation with portraits over the map (scene 2's "You curs…") |
| `14 ptr 03 03 02` | a conversation in the castle (the Prologue's opening talks) |
| `34 n n`, `FD` | wait n frames |
| `12 E0 00` | fade the music out |
| `4A 4E nn` | deploy list nn comes onto the map |

- Free space at `$xx:0000` is never handed out: the decompression queue takes a `$xx:0000` source for
  "no job", and the first new message used to land at `$70:0000`.

### Custom openings and the game's state machine (editor 2.0)

Verified in lsrun: a custom intro (two scenes: a panned 512-wide picture, a layer in front, captions, an
animated sprite moving across) then the title; Start skips to the title; New Game with the chronology skipped
plays custom scenes, then the Prologue's title card and the chapter as usual; the editor's self-test ROM the same.

**State machine.** `$0300` = mode, `$0302` = step, `$0304` = sub-step. Every NMI, `$80:9BA9` calls the routine
of step `$0302`, then of mode `$0300`, from the table at `$80:9B01` (3-byte pointers, entry n at `$80:9B01 + 3n`;
a pointer with bank `$7D` is a "go to step" instead). Modes seen: 0 opening and title, 1 start-up, 4 title menu,
chronology and chapter title card (`$91:D61B` runs sub-steps from the table at `$91:D62A`), 7 a unit's status
screen (step 8 opening it, 9 showing it; `$0304` = page 0 Fighting Skill, 1 Personal Data, 2 Holy Blood), $0D
world map narration, $10 the map. Steps `$1C`-`$1F` point at `$9F:FACC` (zeros): unused; the kit's player is `$1C`.

**Handlers.** `$00D3` = the NMI's handler (via `JMP ($00D3)` at `$80:81D7`), `$00D7` = the main loop's (via
`JMP ($00D7)` at `$80:8EF3`, return address on the stack, so an RTS in bank `$80`). The common ones: NMI
`$80:F560` (VRAM queue `$80:A34F`, OAM from `$1C00` and colours from `$0100` `$80:807C`, HDMA `$80:A328`,
registers from the direct page `$80:80C3`, joypad `$80:8002` into `$E4` held / `$E8` pressed, `$80:9BA9`, then
`$80:826E`, which hides every sprite: sprites must be written in the main loop); main loop `$80:9D4F` (reset check,
the decompression queue `$80:A5E9`, `$80:9903`).

| direct page | register | direct page | register |
|---|---|---|---|
| `$70` | INIDISP (brightness; bit 7 = blank) | `$96` / `$97` | TM / TS |
| `$71` | OBSEL | `$9A` / `$9B` | CGWSEL / CGADSUB |
| `$74` | BGMODE | `$9D`-`$9F` | COLDATA |
| `$76`-`$79` | BG1SC-BG4SC | `$7F` / `$81` | BG1 H / V scroll (words; V is written minus 1) |
| `$7A` / `$7B` | BG12NBA / BG34NBA | `$83` / `$85`, `$87` / `$89` | BG2, BG3 scroll |

**Decompression queue** `$80:A637`: source in `$24`-`$26`, destination in `$27`-`$29`; done by the main loop
(`$0448` = 0 when empty), or at once when the screen is blanked (`$70` bit 7). **Task** `$82:8364` with `$0ECF` =
an init routine in bank `$80` (and `$033F` = 2): fades the screen out if needed, then `$80:A9D4` makes `$0ECF` the
main loop's handler (deferred while `$171A` bit 4 is set). Start one with `$62`/`$64` = `$8364`/`$82`, `JSL $82:801C`.

**The intro.** After the Nintendo screen the fade task reaches `$80:C0B6` (`PHP; LDA #$0000`: play the opening,
`$7F:D8B9` = 0), or `$80:C0BC` (`$7F:D8B9` = 1: straight to the title; also after a game over or reset). Mode 0's
steps `$1A` (`$9B:DC24`, set-up) and `$1B` (`$9B:DCBB`, every frame) run the opening's timeline at `$97:EC63`:
blocks of `[frame word] commands FF`, a command being `80|n ptr24` (call ptr with A = n) or `ch ptr24` (start the
per-frame routine of channel ch, 0-15); `$95:F248` loads the next record of the graphics list. Start: `$95:F13C`.

**New game.** The title menu's choice table `$91:D899` (New Game = entry 4: sub-step `$1C`, the Jugdral
chronology; `$22` skips it, as Start does there at `$91:E755`). Sub-step `$29` (`$91:D69B`) runs the world map
narration script of the chapter (`$8D:FC56` + 2 x `$0D6A`; 0 = the history of Grannvale). Narration ops: `$4F`
(`$91:CC15`) enters the world map (`$0ECF` = `$80:B3A2`), `$50` (`$91:CC31`) ends it: `$0ECF` = `$80:F2BE` (the
chapter title card), `$033F` = 2, task `$82:8364`.

**The kit's player** (fe4player.py; code in free space, run through the `$30`-`$3D` mirror so the low 8 KB is
WRAM): step `$1C` pointed at it; `$80:C0B6` → `JML` to its intro entry; narration script 0 → `45 <entry> FD FF FF`
(written over the game's, bank `$8D` has no free space); `$80:FC00` = `JSL main; JMP $9D4F` (the main-loop
handler while it plays: sprites). State at `$7E:F800`-`$7E:FAFF`, decompression into `$7F:0100`. The end (or
Start) does what op `$50` does, with `$80:C0BC` (title) or `$80:F2BE` (chapter). Skip options: `$80:C0B8` = 1
(intro straight to the title), narration script 0 = `50 FF FF`, `$91:D89D` = `$22` (no chronology).
Scene VRAM: BG1 tiles `$0000`, BG2 `$3000`, sprites `$4000` (OBSEL `$62`: 16 x 16 / 32 x 32), caption tiles
`$6000`, maps `$6800` / `$7000` / `$7800`; captions on BG3 (2 bpp, colours 1-3, priority) rows 25-26.

### The status screen's numbers (PC port 1.1: growth rates)

A unit's status screen (X on a unit): mode `$0300` = 7, step `$0302` = 9, page `$0304`; the unit is the handle in
`$056F` (L / R change it). Its text is BG3 (2 bpp, map `$5800`, tiles `$4000` on the Prologue's): big digits are
tiles `$120` + d (top half) and `$130` + d (bottom), palette 6 with priority (`$3920` = "0": colour 2 letter,
1 outline, 3 shadow); `$107` is a small "%". "Fighting Skill" = tiles `$60`-`$69` / `$70`-`$79` at rows 11-12,
columns 3-12 (palette 1); the stats' values end at column 11 on rows 13-26 (two rows each); HP "33/33" is at
rows 7-8, columns 5-9. Growth rates: personal record (ROM record + 13, or a child's block in RAM) + 7 = HP,
+8..+14 Str Mag Skl Spd Def Res Lck; generic units (handle type 3, record + 1 at handle +10) level with their
class's (`$83:8FC5` + 31 x class: +8 HP, +9..+14 Str..Res).

### The opening's story layers (editor 1.9; the paintings 1.8)

Verified in lsrun (1.8: the four paintings; 1.9: the five other layers replaced at once, each shown in place; the
title screen after the opening unharmed). Every stream below was checked against VRAM dumps of its scene.

| scene, layer | BG, bpp, map | tiles (compressed) | map (compressed) | tiles | colours | palette load |
|---|---|---|---|---|---|---|
| devil's fire, painting | BG1, 4, 64 x 32 | `$F3:426A`, code `$9B:E1E3` (LDX #/LDA #) | `$F4:0F1E`, code `$9B:E20C` | 768 | row 3 | `$9B:E286 LDA $E0:2299,X` (15) |
| devil's fire, red clouds | BG2 (sub-screen, added), 4, 32 x 32 | `$F4:68D3`, code `$9B:E235` | `$F4:7CBD`, code `$9B:E25E` | 256 (VRAM $6000) | row 2 | `$9B:E28D LDA $E0:23B1,X` (15) |
| tower, painting | BG1, 4, 64 x 32 | `$F6:4799`, record `$97:F1F4` | `$F5:222D`, record `$97:F1FF` | 512 | rows 3-4 | `$95:EADD LDA $E0:23ED,X` (31) |
| tower, cliff | BG2, 4, 64 x 32 | `$F6:76FE`, record `$97:F1B2` | `$F5:24B7`, record `$97:F1BD` | 512 (VRAM $4000) | rows 6-7 | `$95:EAE4 LDA $E0:242B,X` (31) |
| tower, dark clouds | BG3, 2, 64 x 32 | `$F4:7E55`, record `$97:F20A` | `$F5:27E5`, record `$97:F215` | 256 (VRAM $2000) | 2bpp palettes 4-7 (colours 17-31) | `$95:EB0C LDA $E0:23CF,X` (15) |
| devil, painting | BG1, 4, 64 x 32 | `$F4:1F38`, record `$97:F2C5` | `$F4:3803`, record `$97:F2D0` | 448 | rows 3-5 | `$95:EC93 LDA $E0:2315,X` (47) |
| holy dragon, painting | BG1, 4, 64 x 32 | `$F3:0E6F`, record `$97:F307` | `$F3:39EB`, record `$97:F312` | 512 | rows 3-4 | `$95:ED11 LDA $E0:221D,X` (31) |
| time flows on, seal | BG1 (mode 3), 8, 32 x 32 | `$F5:2B03`, record `$97:F38B` | `$F5:580C`, record `$97:F396` | 128 (VRAM $3000) | 194 | `$9B:F405/F410/F41B LDA $E0:24E3,X` (a fade, 194) |
| time flows on, sky | BG2, 4, 32 x 32 | `$94:E9EE`, record `$97:F35F` and code `$95:EE93` | `$F5:597A`, record `$97:F36A` and code `$95:EECB` | 256 (VRAM $1000) | row 7 | `$95:ED9D LDA $E0:2667,X` and `$95:F0A4` (halved, a later scene) (15) |

- Palette loads copy colours into the buffer at `$0100` (colour n at `$0100 + 2n`), which is sent to CGRAM every
  frame. Row 0 (`$E0:2787`: black and greys) is shared by all layers and the captions.
- The seal's table: entry i is colour 16 + i for i < 97, else colour 31 + i (found by writing i + 1 into the
  table and reading CGRAM). Colours 113-127 are the sky's row 7, 225-255 the weapons' sprite palettes
  (`$95:EDAE LDA $E0:2685,X`). `$9B:F3F3` fades the table in through `$7E:8B88/8D88/8F88` (red, green, blue).
- The seal can't take more tiles: a 256-tile seal (record size $4000) showed garbage in its lower half; VRAM
  $4000 is used during that scene.
- The first scene is loaded by code at `$9B:E1D0`-`$9B:E2A3`; the rest by the opening's graphics script
  (`$97:F1xx`, decompressed to `$7E:8B88`, then sent to VRAM). `$97:B2xx`-`$97:B6xx` (another script) loads some
  of the same pictures and keeps the game's.
- Not replaceable (their colours are made by code each frame): the burst scene's sun ring (BG1 `$F0:19F4` /
  map `$F5:299B`, row 4 animated), its rays (BG2 `$F0:2266` at tile $200 / map `$F0:3141`, row 2 built by
  `$7F:D8B6`'s task from row 1 `$E0:20FC`), the streaks (BG3 `$F0:2FC1` / `$F0:39A2`, shared with the devil's
  scene), the devil's rays (BG2 `$F0:3A1C` / `$F0:6B78`, row 2), the holy dragon's golden burst (BG2 `$F2:7E72` /
  `$F3:3663`, row 2 cycling `$E0:225B`). Sprites: the twelve gods' flames (`$F5:0A88` at VRAM $6000), the
  weapons and sparks (`$F5:47D4` at $2000).

### The opening's captions (editor 1.7)

Verified in lsrun (captions 1 and 3 replaced, both centred):

- The opening's graphics script table ($97:F1xx-$97:F4xx, 11-byte records [source 24][destination 24][VRAM
  word][size][flag]) has 13 caption records: destination `$7E:8B88`, VRAM `$7800`, sources `$41:5780` ..
  `$41:8DC0` and `$42:0010` (compressed, `$80:AA02` format, 2,048 bytes = 64 4bpp tiles). The queue at
  `$0448` (`$80:A63x` adds, `$80:A5E9` runs) unpacks them.
- Tile t of a strip is drawn at x = (t % 16) * 8 + (t // 32) * 128, y = (t // 16 % 2) * 8; the BG1 map (rows
  25-26 of `$7C00`, from the shared record at `$41:5710`) turns the strip by 64 px.
- Each caption's BG1 scroll: byte k of `$99:FFE7` (`$9B:F159` copies it to `$7F:D8AC`, counting with
  `$7F:D8AB`). Screen x shows strip x (scroll + 64) mod 256; Naga's captions sit off-centre in their strips
  and the scroll centres them. The editor draws centred strips and writes 192.
- Colours: palette 0, black to light grey (8-bit 0, 0, 8, 16, 40, 48, 56, 64, 72, 80, 88, 104, 120, 144, 168,
  200) at full brightness; the opening fades it.

### World map narration (editor 1.6)

Verified in lsrun (chapter 1's narration edited, shown in game):

- `$91:D69B` (map mode before a chapter) starts the scene VM (`$80:C1FC`) on the script at
  `$8D:[$8D:FC56 + 2 * $0D6A]` (chapter >= 18 reads entry 0). Entries 0-11 are the chapters, 12 repeats 0.
- The scripts use the scene VM: `0E` song (94, the map of Jugdral), `3A x y` and `51 ...` place and move the map
  view, `58 [message]` a narration box (2 lines, `{08}{02}` scrolls a line, `{08}{04}` clears), `5A` closes
  it, `56 n` / `52`-`55` / `5B` / `5C` portraits and highlighted lands, `12 E1 00` fades the music.
- The kit decodes them with the scene decoder (where `narrNN`), so `58` messages are in dialogue.txt and their
  pointers are moved like any other message's when the text grows.

### Everything the game looks up by chapter number, and new chapters 12–17 (editor 2.5, V)

`$0D6A` is the chapter (0 Prologue … 11 Final Chapter). Its readers (69 static, checked with an lsrun read
watch over New Game → Prologue → chapter 1 → chapter 2):

| What | Where | Readers |
|------|-------|---------|
| next chapter | `$81:B30C INC $0D6A` (from `$81:B301`, the Save Game screen's end) | — |
| event header (`[chapter word][opening ptr24][triggers ptr24]`) | `$86:C739`, 13 × ptr24 (the 13th, chapter 12, is an empty stub) | `$86:C4CC/C4D2`, `$86:C511/C518` |
| chapter info (castles, villages, shops, arena) | `$86:C760`, 12 × ptr24 | `$86:C534/C53A` |
| map header (27 bytes) | `$88:9FC3`, 12 × ptr24 | `$88:9271/9277`, `$88:930E/9314` |
| first-phase song / your-phase song / world-map song | `$81:AB0E` / `$81:AA4D` / `$91:F7B7`, words | `$81:AB06`, `$81:AA10`, `$91:F7AD` |
| frames the world map shows before a chapter | `$91:F872`, words (`$91:F838` every frame) | `$91:F842` |
| narration | `$8D:FC56`, words in bank `$8D` (entry 0 past 17) | `$91:D6AD` |
| turns taken | `$0D93` + 2 × chapter (12 words; `$0DAB` is used for something else) | `$81:B2D4` |
| title card | `$80:F3F5 CMP #$000C` (hangs past 11), `JSR ($F413,X)`: 12 DMA routines | — |
| save slots (title screen, Save Game screen) | `$91:ABEE` label (`$91:AC96`: Prologue / "Ch. N:" / "Endgame:" from 11) + turn "(nnn)"; `$91:AC79` → `$91:ACE2` title from `$8D:9BF6` (12 words) — a chapter-12 save read past it and the title screen hung | — |
| name on the save screen | `$80:DACB` → `$91:AB91`: "Ch. N: title" built at `$7E:8B88` from the label texts `$50:6000`/`6030`/`6180`/`61B0` (`$91:AC96`) and the title slot word table `$8D:9BF6` (`$91:ACE2`, slots in bank `$50`); `$80:DB0C`/`$80:DB74` 12 × ptr24 is the tile line above it | — |
| world-map highlight | `$91:AB91` (`CMP #$000C`, other path past 11) | — |
| gen-2 rules | about 20 `CMP #$0006` (chapter ≥ 6 = second generation), `== 6` the transition | — |
| ending | `$81:B2AF`/`B2E7`, `$84:B936` (`== 11`): no Save Game screen, the ending follows | — |
| event flags of a named chapter | `$86:821F` (A = chapter) finds that chapter's flag block in the list at `$7E:52B7` (each block starts with its chapter word); scene command `$08 cc ff` (handler `$91:BE69`, then `$86:9A50` tests flag ff), the talk list (`$86:8294`), `$87:D13A`/`$87:D150` and `$91:CB8D`/`$91:CBB5` ask it | `$86:81FD`, `$86:8298` and the others named |

**New chapters** (`fe4newchapter.py`, `new_chapters.csv`: chapter, after, like, name): numbered 12–17, each a copy
of a second-generation chapter (6–10) and played after chapter 6–10 or another new chapter, so the gen-2 checks
hold and the Final Chapter stays last. The build moves the event header, chapter info and map header tables and
the five word tables to free space with an entry per chapter (each new chapter gets its own event header with its
own chapter word, and its own map header), replaces `$81:B30C` with a JSL to a byte table "the chapter after
each", skips the turn record for new chapters (`$81:B2CC`), and points the title card, save-screen name and
world-map highlight at the template chapter (`$80:F3F5`, `$80:DB0C`; the kit's tile-set loader asks the same
routine). Its save-screen name: `$91:AB91` jumps to a hook that, for chapter ≥ 12, copies the chapter's own 32-byte
name slot (`$09` text `$01`) to `$7E:8B88` instead of building "Ch. N: title" (2.6). Its own title card (2.6): the
card is drawn from the template's block of the layout map, so a new chapter with a card gets its own copy of the
layout map with its title in that block (label rows blank) and its own letter sheet; `$80:F3DD` (`LDA #$425A …
STA $24`) becomes a JSL that picks the layout map by chapter, and the sheet hook's table grows to every chapter.
Saves (2.7): `$91:ACE2` jumps to a hook that gives chapters ≥ 12 their own name slot, and `$91:AC96` gives them an
empty label, so a save slot reads "(001) The New Road". V: saved from the map menu in chapter 12 (slot byte 1 =
`$0C`), reset, the title screen lists "(001) The New Road", Start Chapter loads chapter 12 with its own map (60 of
60 edited cells in `$7F:2400`). Castles and villages (2.7): each new chapter gets its own chapter info block in its
template's bank (header + list + records + armory stock lists; the arena and undecoded parts stay shared); V: a
castle moved two cells in the copy only, and A on the start castle tile opens the map menu instead of the castle.
Map tiles (2.9): a new chapter shares its template's tiles (sync_graphics copies the template's header +3..+15 as
built, and +24 terrain unless the build gave the chapter its own: a resized map, the template's terrain with the
outside closed off) until the project gives it its own (`tiles` = `own` in new_chapters.csv); then the tile build
treats it like a game chapter, starting from its header's copy of the template's original pointers. The tile set
loader (`$88:80C9`/`$88:8252` hooks) indexes its table by `$0D6A` directly, one entry per chapter (new chapters
sharing tiles take their template's entry) instead of going through the alias routine. V (lsrun): a copy of
chapter 8 with its own tile set picture (the most common tile painted red) shows the red tiles on its map; a second
copy sharing chapter 8's tiles (which has a tile set picture too) gives chapter 8's frames exactly.
Arena (2.8): the info block copy has its own arena table and lists too. Armies (2.8): the editor gives a new
chapter copies of the armies its opening sets up (new army records, each with its own copies of the AI programs:
see *New armies* for the `ai_orders.evt` blocks), and points the copy of event `$4A nn` (`$86:913F`: walks deploy
list nn through `$84:88EC`, the AI's set-up of that list's units) at the chapter's own copy of the list. Event
flags (2.8): the template's scripts, scenes and talks name the template when they ask for a flag (chapter 8's opening
scene 292 tests `08 08 2D` and `08 08 2E`), but a new chapter's flags are kept under its own number, so in chapter
12 those tests failed and the opening took the other branch (units walked out differently from frame 24675 of the
test movie). `$86:821F` now jumps to a hook: with chapter ≥ 12 playing, a request for its template's flags gets
its own. V (lsrun, `mvA` movie then ending the turn): an editor-made copy of chapter 8 with its own armies, AI
programs, castles and arena gives the same frames as chapter 8 through 40,000 frames and through its enemies'
first phase.
V: a copy of chapter 8 with chapter 9's title picture shows "For Whose Sake" alone on its card when reached from
chapter 6's Save Game screen; `$91:AB91` with A = 12 gives "The New Road". After the tile changes a new chapter's map header takes its template's tiles, palettes and
terrain (`sync_graphics`). The editor gives it its own events file (its own copies of the deploy lists its
scripts bring in with `4E`), map, songs and map size; scenes, castles, villages and armies are the template's.
Verified in lsrun: chapter 12 = copy of 8 opened directly gives the same frames as chapter 8; a copy of 9 after
chapter 6 is reached from chapter 6's Save Game screen through the hook; an edited copy shows its own map with its
own deploy list (32 units, the same as chapter 8's) and scripts in bank `$86`'s tail.

### Game over (editor 1.4)

Verified in lsrun (a Prologue soldier set as "must survive", and Sigurd at 1 HP):

- `$81:B32C` (A = 0 the leader fell, 1 the base castle fell) runs scene 558/559 (gen 1) or 560/561 (gen 2,
  `$0D6A` >= 6) from the table at `$81:B353` and sets the map mode `$0304` = `$0C`.
- Leader: `$81:B088` (after a unit dies) calls it when the unit's slot (`$84:A358`) is 1 (Sigurd / Seliph).
- Base castle: the castle-capture routine `$84:BCAF` calls it when the castle index (`$02`) is 0, the
  chapter's first location.
- Map mode `$0C` (`$81:AD6A`, from the mode table `$81:A8F8`) waits until no scene runs (`$171A` = 0),
  fades the music (`E0`) and starts the task `$82:82D3` with `$0ECF` = `$B1E1`: the Game Over screen, then the
  title.
- `$80:ED81` is `LDA #$000C : STA $0304 : RTL` on its own, so a scene ends the game with CALL_ASM
  `45 81 ED 80` (the scene VM's `$45` handler `$91:CA1F` does `JML [$24]` with 16-bit registers). The
  editor's lose conditions are `1A FF uu uu FF FF` (someone dies) or `02 FF slot loc` for each other army
  (a castle taken), each running a scene: music fade `12 E0 00`, `34 23 00`, song 106, `34 14 00`, the
  message, then `45 81 ED 80`. Flag `FF` = no flag, since the game ends anyway.
- Text: `{08}{04}` is the game's "wait, then a fresh box"; going back to the first speaker is
  `{08}{06}{00 29}`, to the second `{07}{00 1D 10}`. `{08}` alone waits and then carries on in the same box
  (1.3 and earlier wrote that after three lines, so a fourth line ran on).

### Characters arriving mid-chapter (editor 1.3)

Verified in lsrun on the Prologue (Finn joining, Dew arriving with Verdane):

| Command | Meaning |
|---|---|
| `4A 49 uu uu` | load unit uu into your army, off the map (`$84:8603`) |
| `24 uu uu 00 sx sy dx dy 04 02 00`, `29`, `2A`, `FD` | walk unit uu from (sx, sy) to (dx, dy); start = end makes it appear (scene handler `$91:C241`) |
| `4A 68 uu cc` | set unit uu's home castle to location cc (unit +0E; `$84:9EF7` sets, `$84:9EA3` reads, `$84:D1B8` clears it when that castle falls). Azel and Lex use `68 uu 01` |
| `23 ll ee ee sx sy 04 04`, `29`, `2A`, `FD` | walk a picture of deploy list ll, entry ee (1-based), from (sx, sy) to its cell. Only a picture (`$91:C191`): `4A 4E ll` then deploys the list for real |

Up to 4 walks run at once (slots at `$17C4`). Each chapter has its own player army record (Prologue 0,
chapter 1 4, 2 10, 3 16, 4 21, 5 26, 6 35…); clearing its castles in `armies.csv` starts the chapter
without a castle (tested on the Prologue for two turns, Azel and Lex still join).

## Chapter title cards (editor 1.2)
Traced on the Prologue's card (frames ~15186-15600 of a New Game). `$80:F390-$80:F412` draws it:

| Part | Data | Notes |
|---|---|---|
| letters | 4bpp tiles `$43:14F0` (LZ, $6000 bytes = 768 tiles to VRAM $0000) | named by the graphics-script entry `$80:F42B` (size, VRAM, `01`, ptr24); Naga drew every title into this one sheet (16 tiles wide, 24 px strips, titles running on from strip to strip) plus "Prologue", "Chapter", "Endgame" and the digits |
| layout | BG1 map `$42:5A10` (LZ, 12 × $180 bytes) | immediates `LDA #$425A` / `LDA #$5A10` at `$80:F3DD`; the block of chapter `$0D6A` (0 = Prologue … 11 = Endgame) goes to VRAM $5140 (screen rows 10-15): rows 0-2 the label, 3-5 the title |
| colours | palette 4, colours 1-8 | 1 = black outline, 2-8 greys dark to light; the card tints them. Tile `$033` is empty |

- The graphics-script runner `$87:8979` is a coroutine keyed on its caller's return address
  (`$0536-$0538`); it sets DB to the entry's bank and then reads the decompression queue at `$0446`
  with absolute addressing, so a script entry must sit in a bank that mirrors RAM ($80-$BF). The
  queue takes a `$xx:0000` source as "no job", and `$70-$7D:6000-7FFF` reads as save RAM: compressed
  streams go in the upper half of a bank.
- The editor (1.2) gives each retitled chapter its own copy of the sheet with the new title cut in
  (the old one's tiles and every other chapter's are free in that copy), and a hook at `$80:F392`
  (replacing `LDA #$8000 / STA $28 / LDA #$F42B / STA $27`) picks the script entry by `$0D6A`.
  Verified: "The Road to Jungby" on the Prologue card.
- The same names are in the Naga text table: 32-byte slots `09 text 01` at `$50:6010` (Prologue),
  `$50:6040`, `$50:6060`, … `$50:61C0` (Endgame); and in the end-of-game turn record `$68:3100`.

## Ranking (port 0.14)
The end-of-game grades (A-E) come from four counts; `$84:8ED7` picks the first of five (low, high)
ranges in a table that a value fits (`lo-1 < v` signed, `v <= hi`), else E.

| Grade | Count | Kept at | Grade code / table |
|---|---|---|---|
| Tactics | turns: sum of `$0D93` + 2 x chapter (12 words, written at a chapter clear from `$0D8F`, the current turn, by `$81:B2D1`), + `$0D73` castles lost (`INC` at `$84:CE89`), capped at E | `$0D93`, `$0D8F`, `$0D73` | `$84:8CFE`, table `$84:8D2F` (1-399, 400-549, 550-799, 800-1099) |
| Experience | level-ups of the army (`INC` at `$84:AADB`, after the new level is stored) | `$7E:3D83` | `$84:8D97`, table `$84:8DB1` (1000-1440, 800-999, 600-799, 400-599; above 1440 falls to E) |
| Combat | battle losses per character (48 bytes, `INC` at `$91:EB27`, capped at $FF) | `$7E:7358` | `$84:8D65` (sum via `$91:EBBE`), table `$84:8D8B` (0-3, 4-10, 11-30, 31-50) |
| Survival | living units of army 0 (`$84:BE6F`: status word bit `$0200` clear), added at the end of chapters 5 and 11 (`$81:B2BC`) | `$7E:3D85` | `$84:8D41`, table `$84:8D55` (44-48, 43, 42, 41) |

## Engine routines found so far

| Routine | Purpose |
|---|---|
| `$84:8481` | unit ID → record address |
| `$84:8397` | spawn unit (dispatch by record type) |
| `$84:931A` | spawn by ID |
| `$84:90D4` | build unit object for a type 3 record |
| `$84:87BA` | walk a deploy list |
| `$84:F0E9` | give a unit an item |
| `$82:F4DE` | generic "entry n of a word-offset directory" helper |
| `$86:83D8` | event VM main loop |
| `$80:C1CB` | start scene n |
| `$91:A5FC` | scene VM main loop |
| `$91:8A01` | text control-code dispatch |
| `$80:AA02` | decompress `[$C8]` to `$CD:$CB` (`$80:A9F2`: variant entry, see Compression) |
| `$88:8EBB` | draw map rows from `$7F:2400` |
| `$88:D0A0` | draw the map units (sprites) |
| `$95:C52C` | battle sprite writer (no x clipping) |
| `$87:EA09` | find the location covering a map cell |
| `$87:EBC8` | per-location chapter setup: village gold, armory stock |
| `$87:EDEB` | current gold of the visited village |
| `$84:B23C` | add `$0574` gold to a unit (cap 50,000) |
| `$8A:9858` | castle-town menu: hide buttons by facility bits |
| `$87:A082` | pick the arena opponent |
| `$86:C55A` | army ID → record (Y, DB) |
| `$84:BBD2` | set up an army slot: members, castles |
| `$87:D9B9` | select a unit's AI program |
| `$87:CD1E` | AI program interpreter |

## Not yet mapped

- What the map area flags (bits 10–15 of each cell) do.
- Meaning of most remaining event and scene opcodes. They decode and edit
  correctly, but are labeled `OP_xx` / `SC_xx`.
- Army record bytes +1/+2 and the unidentified AI opcodes
- Text referenced from places other than event and scene commands, such as
  villages and some battle quotes
- The +2, +6 and +8 lists in each chapter's info block
- Holy weapon stat bonuses
- Promotion table (there is none per class: promotion is per character, `$83:833C`)
- Engine code (65816)
