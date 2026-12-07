"""New classes: classes 72-79, each starting as a copy of a class the project names ("like").

What the game looks up by class number, and how a new class gets each one:
  class records   $87:A49D: X = 2 x class + T, T = word $83:8006 (0x0F35): record = $83:8000 + T +
                  word $83:8000,X.  The directory of 72 words sits at $83:8F35, the 31-byte records
                  after it.  A new directory (72 + N words) goes to free space in bank $83 with the
                  new records right after it; the game's records stay where they are, and T is
                  rewritten.  So the class count is where the first record after the directory starts.
  kind flags      $84:A05F LDA $838016,X (1 mounted, 2 pegasus, 6 dragon, 8 armored, 16 magic) - 72 bytes
  AI values       $86:C34A LDA $86C359,X and $86:C3B7 LDA $86C3C6,X - 72 bytes each
                  (each table is moved to the free banks with the new classes' values added)
  map sprites     $84:A84D LDA $83805E,X: word per class, offset (+$805E) of its sprite list.  The
                  directory moves to bank $83 free space; each new class gets its own copy of the list.
  map battle      the kit's figure hook (fe4mapbattle.build_pick) with a row per class
  battle looks    $95:A2C8 searches $97:88C9 (8-byte rows, CPX #$0670 bounds it): the table moves
                  to the free banks with copies of the template's rows (class byte changed); its 17
                  operands and the bound are patched.
  name            Naga's slot 576 + class ($87:A4C2 -> $51:0F00).  Slots 648-655 are empty, so
                  classes 72-79 need no code; slot 656 is in use, which is why the limit is 80.
Promotion is per character ($83:833C), not per class, so nothing class-wide needs adding there.
"""
import csv
import os

from dis65816 import snes_to_file

FIRST_NEW = 72
MAX_CLASSES = 80
FILE = 'new_classes.csv'
FIELDS = ['class', 'like']

DIR_T = 0x838006
REC_SIZE = 31
KIND_OP = 0x84A060           # operand of LDA $838016,X
AI_OPS = (0x86C34B, 0x86C3B8)
SPRITE_OP = 0x84A84E         # operand of LDA $83805E,X; list offsets stay relative to $805E
SPRITE_BASE = 0x805E
BATTLE_OPS = (0x95A2E2, 0x95A2FF, 0x95A314, 0x95A320, 0x95A33D, 0x95A356, 0x95A35E, 0x95A366, 0x95A36E,
              0x95A379, 0x95A381, 0x95A389, 0x95A391, 0x95A39C, 0x95A3A4, 0x95A3AC, 0x95A3B4)
BATTLE_GAME = 0x9788C9
BATTLE_BOUND = 0x95A34F      # operand of CPX #$0670
NAME_SLOT = 576


def _w(rom, snes):
    f = snes_to_file(snes)
    return rom[f] | rom[f + 1] << 8


def _l(rom, snes):
    f = snes_to_file(snes)
    return rom[f] | rom[f + 1] << 8 | rom[f + 2] << 16


def _put_w(rom, snes, v):
    f = snes_to_file(snes)
    rom[f:f + 2] = (v & 0xFFFF).to_bytes(2, 'little')


def _put_l(rom, snes, v):
    f = snes_to_file(snes)
    rom[f:f + 3] = v.to_bytes(3, 'little')


# ---------------------------------------------------------------- reading
def class_count(rom):
    t = _w(rom, DIR_T)
    least, i = 0x10000, 0
    while 2 * i < least and i < 256:
        e = _w(rom, 0x838000 + ((t + 2 * i) & 0xFFFF))
        if e >= 2 * (i + 1):          # records after the directory (the game's own are before a moved one)
            least = min(least, e)
        i += 1
    return i


def record_snes(rom, c):
    t = _w(rom, DIR_T)
    e = _w(rom, 0x838000 + ((t + 2 * c) & 0xFFFF))
    return 0x830000 | ((e + t + 0x8000) & 0xFFFF)


def record_file(rom, c):
    return snes_to_file(record_snes(rom, c))


def kind_table(rom):
    return _l(rom, KIND_OP)


def ai_tables(rom):
    return [_l(rom, op) for op in AI_OPS]


def sprite_dir(rom):
    return _l(rom, SPRITE_OP)


def battle_table(rom):
    """(snes address of the class/weapon look table, row count)"""
    return _l(rom, BATTLE_OPS[0]), _w(rom, BATTLE_BOUND) // 8


def read(proj):
    """{new class: template class} from new_classes.csv"""
    p = os.path.join(proj, FILE)
    out = {}
    if not os.path.exists(p):
        return out
    with open(p, newline='', encoding='utf-8') as f:
        for ln, r in enumerate(csv.DictReader(f), start=2):
            if not (r.get('class') or '').strip():
                continue
            try:
                c, like = int(r['class']), int(r['like'])
            except (KeyError, ValueError):
                raise SystemExit(f'{p}:{ln}: class and like are class numbers')
            if c in out:
                raise SystemExit(f'{p}:{ln}: class {c} is listed twice')
            out[c] = like
    return out


def export(path):
    with open(path, 'w', newline='', encoding='utf-8') as f:
        csv.DictWriter(f, fieldnames=FIELDS).writeheader()


# ---------------------------------------------------------------- adding
def battle_rows(proj, game_rows):
    """{new class: [8-byte rows]} from battle_anims.csv rows past the game's (the editor adds them)."""
    p = os.path.join(proj, 'battle_anims.csv')
    out = {}
    if not os.path.exists(p):
        return out
    with open(p, newline='', encoding='utf-8') as f:
        for ln, r in enumerate(csv.DictReader(f), start=2):
            try:
                if int(r['row']) < game_rows:
                    continue
                vals = [int(r[k]) for k in ('class', 'weapon', 'character', 'gender', 'anim', 'body', 'upper', 'palette')]
            except (KeyError, ValueError):
                raise SystemExit(f'{p}:{ln}: the cells of a row are numbers')
            if not all(0 <= v <= 255 for v in vals):
                raise SystemExit(f'{p}:{ln}: the cells of a row are 0-255')
            out.setdefault(vals[0], []).append(bytes(vals))
    return out


def add(rom, like, space, far, battle=None):
    """like: {new class: template}, numbered from the ROM's class count with no gaps.
    space: fe4lib.BankSpace (bank $83), far: fe4lib.FreeSpace.
    battle: {new class: [8-byte rows]} - its battle-look rows; else copies of the template's.
    Returns the new class numbers."""
    if not like:
        return []
    n0 = class_count(rom)
    new = sorted(like)
    if new != list(range(n0, n0 + len(new))):
        raise SystemExit(f'{FILE}: new classes are numbered {n0}, {n0 + 1}, ... with no gaps (got {new})')
    n = n0 + len(new)
    if n > MAX_CLASSES:
        raise SystemExit(f'{FILE}: at most {MAX_CLASSES - n0} new classes ({n0}-{MAX_CLASSES - 1}); '
                         f'the game has name places for classes up to {MAX_CLASSES - 1}')
    for c in new:
        if not 0 <= like[c] < n0:
            raise SystemExit(f'{FILE}: class {c} is like class {like[c]}, which is not one of the game\'s 0-{n0 - 1}')
    tmpl = [like[c] for c in new]

    # class records: a longer directory and the new records after it, in bank $83
    old = [record_snes(rom, c) & 0xFFFF for c in range(n0)]
    recs = b''.join(bytes(rom[record_file(rom, t):record_file(rom, t) + REC_SIZE]) for t in tmpl)
    fo, a = space.alloc(0x838000, 2 * n + len(recs))
    if not 0x838000 <= a <= 0x83FFFF:
        raise SystemExit('no room for new classes in bank $83')
    t = ((a & 0xFFFF) - 0x8000) & 0xFFFF
    ents = [(r - 0x8000 - t) & 0xFFFF for r in old] + [2 * n + REC_SIZE * j for j in range(len(new))]
    rom[fo:fo + 2 * n] = b''.join(e.to_bytes(2, 'little') for e in ents)
    rom[fo + 2 * n:fo + 2 * n + len(recs)] = recs
    _put_w(rom, DIR_T, t)

    # byte tables indexed by class: kind flags and the two AI values
    for op in (KIND_OP,) + AI_OPS:
        src = snes_to_file(_l(rom, op))
        data = bytes(rom[src:src + n0]) + bytes(rom[src + x] for x in tmpl)
        b = far.alloc(len(data))
        rom[b:b + len(data)] = data
        _put_l(rom, op, b)               # banks $70-$7D: file offset == snes address

    # map sprites: a longer directory; each new class gets a copy of its template's list
    import fe4sprites as SP
    d = snes_to_file(sprite_dir(rom))
    offs = [rom[d + 2 * c] | rom[d + 2 * c + 1] << 8 for c in range(n0)]
    for tc in tmpl:
        lst, _ = SP.class_list(rom, tc)
        data = b''.join(bytes([ch & 0xFF, ch >> 8, g, sp & 0xFF, sp >> 8]) for ch, g, sp in lst)
        lf, la = space.alloc(0x838000, len(data))
        rom[lf:lf + len(data)] = data
        offs.append(((la & 0xFFFF) - SPRITE_BASE) & 0xFFFF)
    df, da = space.alloc(0x838000, 2 * n)
    rom[df:df + 2 * n] = b''.join(o.to_bytes(2, 'little') for o in offs)
    _put_l(rom, SPRITE_OP, da)

    # battle looks: the table with copies of the template's rows
    base, rows = battle_table(rom)
    bf = snes_to_file(base)
    table = bytes(rom[bf - 4:bf + 8 * rows])        # 4 bytes before: "the row before" row 0
    extra = b''
    battle = battle or {}
    for c, tc in zip(new, tmpl):
        if c in battle:
            extra += b''.join(battle[c])
            continue
        for k in range(rows):
            r = rom[bf + 8 * k:bf + 8 * k + 8]
            if r[0] == tc:
                extra += bytes([c]) + bytes(r[1:])
    data = table + extra
    nb = far.alloc(len(data)) + 4
    rom[nb - 4:nb - 4 + len(data)] = data
    for op in BATTLE_OPS:
        _put_l(rom, op, nb + (_l(rom, op) - base))
    if rows + len(extra) // 8 > 0x1FFF:
        raise SystemExit('too many battle-look rows')
    _put_w(rom, BATTLE_BOUND, 8 * (rows + len(extra) // 8))

    # names: the template's picture until names.csv gives one
    from fe4names import SLOTS
    for c, tc in zip(new, tmpl):
        s, ts = SLOTS + 16 * (NAME_SLOT + c), SLOTS + 16 * (NAME_SLOT + tc)
        if not any(rom[s:s + 16]):
            rom[s:s + 16] = rom[ts:ts + 16]
    return new
