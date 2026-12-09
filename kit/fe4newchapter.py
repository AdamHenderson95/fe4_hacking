"""New chapters: chapters 12-17, each starting as a copy of a second-generation chapter ("like") and played
after a chapter you choose ("after", 6-10), before the Final Chapter.

What the game looks up by chapter number ($0D6A: 0 Prologue .. 11 Final Chapter), and what a new chapter gets:
  next chapter     $81:B30C INC $0D6A -> a hook reads a byte table: the chapter after each one.  The game's
                   order stays 0, 1, ... 11 unless a new chapter is put after one.
  event header     $86:C739 13 x ptr24 ([chapter word][opening ptr24][triggers ptr24]; the 13th is a stub)
                   readers $86:C4CC/C4D2 and $86:C511/C518
  chapter info     $86:C760 12 x ptr24 (castles, villages, shops, arena)       readers $86:C534/C53A
  map header       $88:9FC3 12 x ptr24 (27-byte headers: layout, tiles, palettes, terrain, size)
                   readers $88:9271/9277 and $88:930E/9314
  songs            $81:AB0E first phase, $81:AA4D your phase, $91:F7B7 world-map opening (words)
  opening timer    $91:F872 (word: frames the world map shows before the chapter; $91:F838 each frame)
  narration        $8D:FC56 (word per chapter, scripts in bank $8D; $91:D6A0 reads entry 0 past 17)
  turn count       $81:B2CC stores turns at $0D93 + 2 x chapter (12 words; $0DAB is something else):
                   a hook skips it for new chapters
  title, name      $80:F3F5 (title picture, CMP #$0C or hang), $80:DB0C (name on the save screen),
                   $91:AB91 (world map highlight, CMP #$0C): hooks show the template chapter's
The generation-2 checks (chapter >= 6) hold for chapters 12+, which is why new chapters go after chapter 6.
The Final Chapter's ending checks (chapter == 11) stay as they are, so the ending still follows chapter 11.
"""
import csv
import os

from dis65816 import snes_to_file

FIRST_NEW = 12
LIKE = {}                  # {new chapter: like} of the open project, for readers that work on the clean ROM
NAMES = {}                 # {new chapter: name}
OWN_TILES = set()          # new chapters with map tiles of their own (else their template's, as it is built)
MAP_HEADER = 27
MAX_CHAPTERS = 18          # narration reads entry 0 past 17
FILE = 'new_chapters.csv'
FIELDS = ['chapter', 'after', 'like', 'name', 'tiles']

NEXT_AT = 0x81B30C         # INC $0D6A / STZ $0D79 (6 bytes)
TURNS_AT = 0x81B2CC        # LDA $0D6A / ASL / TAX / LDA $0D8F / STA $0D93,X (11 bytes)
EVENT_OPS = ((0x86C4CD, 1), (0x86C4D3, 0), (0x86C512, 1), (0x86C519, 0))
INFO_OPS = ((0x86C535, 1), (0x86C53B, 0))
MAP_OPS = ((0x889272, 1), (0x889278, 0), (0x88930F, 1), (0x889315, 0))
WORD_TABLES = {'first_song': 0x81AB07, 'phase_song': 0x81AA11, 'opening_song': 0x91F7AE,
               'opening_timer': 0x91F843, 'narration': 0x91D6AE}
NAME_AT = 0x91AB91         # PHP / LDX #0 / STA $7E8B88: the chapter's name for the save screen
SLOT = 32                  # a name: $09, Naga text, $01
TITLE_AT = 0x91ACE2        # ASL / TAX / LDA #$5000 / STA $25 / LDA $8D9BF6,X / STA $24 / RTL: a chapter's title text
LABEL_AT = 0x91AC96        # CMP #$000B / BCS: the label before a save slot's turn
FLAGS_AT = 0x86821F        # PHB / PHP / PHK / PLB: find the event flags of the chapter in A ($7E:52B7)


def _l(rom, snes):
    f = snes_to_file(snes)
    return rom[f] | rom[f + 1] << 8 | rom[f + 2] << 16


def _put(rom, snes, data):
    f = snes_to_file(snes)
    rom[f:f + len(data)] = data


def _get(rom, snes, n):
    f = snes_to_file(snes)
    return bytes(rom[f:f + n])


def installed(rom):
    return _get(rom, NEXT_AT, 1) == b'\x22'


def set_project(chapters):
    """The editor and the build tell readers about the project's new chapters (from read())."""
    LIKE.clear()
    NAMES.clear()
    OWN_TILES.clear()
    for c in chapters:
        LIKE[c['chapter']] = c['like']
        NAMES[c['chapter']] = c.get('name') or f'Chapter {c["chapter"]}'
        if c.get('tiles') == 'own':
            OWN_TILES.add(c['chapter'])


def shares_tiles(ch):
    """True for a new chapter that shows its template's map tiles (as the build leaves them)."""
    return ch >= FIRST_NEW and ch not in OWN_TILES


def tiles_source(ch):
    """The chapter whose tiles a chapter shows: itself, or for a new chapter sharing them, its template's
    (following new chapters that copy new chapters)."""
    while shares_tiles(ch) and ch in LIKE:
        ch = LIKE[ch]
    return ch


def count(rom):
    """Chapters the ROM has, or the open project will have once built."""
    return max(chapter_count(rom), FIRST_NEW + len(LIKE))


def rom_ch(rom, ch):
    """The chapter whose entries to read in this ROM: ch itself, or for a new chapter the ROM doesn't have yet
    (the clean ROM the editor reads), the game chapter it copies."""
    if ch < chapter_count(rom):
        return ch
    while ch >= FIRST_NEW and ch in LIKE:
        ch = LIKE[ch]
    return ch if ch < FIRST_NEW else 0


def chapter_count(rom):
    if not installed(rom):
        return 12
    hook = _l(rom, NEXT_AT + 1)
    return _get(rom, hook + 0x20, 1)[0]          # stored by add()


def order(rom):
    """The chapters in the order they are played."""
    if not installed(rom):
        return list(range(12))
    nxt = _l(rom, _l(rom, NEXT_AT + 1) + 0x21)
    n = chapter_count(rom)
    seq, c = [], 0
    while c < n and c not in seq:
        seq.append(c)
        c = _get(rom, nxt + c, 1)[0]
    return seq


def event_table(rom):
    """Where the game reads the chapter event headers now (ptr24 per chapter)."""
    return _l(rom, EVENT_OPS[1][0]) - EVENT_OPS[1][1]


def info_table(rom):
    return _l(rom, INFO_OPS[1][0]) - INFO_OPS[1][1]


def map_table(rom):
    return _l(rom, MAP_OPS[1][0]) - MAP_OPS[1][1]


def word_table(rom, name):
    """first_song, phase_song, opening_song, opening_timer or narration: where the game reads it now."""
    return _l(rom, WORD_TABLES[name])


def source(rom, ch):
    """The game chapter (0-11) a chapter started as a copy of."""
    if ch < FIRST_NEW or not installed(rom):
        return ch
    return _get(rom, _l(rom, _l(rom, NEXT_AT + 1) + 0x24) + ch, 1)[0]


def alias_routine(rom):
    """A routine (JSL, 16-bit A) that returns in A the game chapter whose title and tiles the current chapter
    shows (for a new chapter, the one it copies), or None without new chapters."""
    return _l(rom, _l(rom, NEXT_AT + 1) + 0x27) if installed(rom) else None


def map_headers(rom):
    """{new chapter: its 27-byte map header} (taken before the tile changes, for sync_graphics)."""
    if not installed(rom):
        return {}
    table = map_table(rom)
    return {ch: _get(rom, _l(rom, table + 3 * ch), MAP_HEADER) for ch in range(FIRST_NEW, chapter_count(rom))}


def sync_graphics(rom, before=None):
    """After the tile and tile-set changes: each new chapter that shares its template's tiles takes the
    template's tiles, metatiles and palettes as built, and its terrain unless the build gave it its own (a
    resized map: the template's terrain with the outside closed off).  A chapter with its own tiles keeps
    what the build made for it.  before: map_headers() from before the tile changes."""
    if not installed(rom):
        return 0
    before = before or {}
    table = map_table(rom)
    n = 0
    for ch in range(FIRST_NEW, chapter_count(rom)):
        if not shares_tiles(ch):
            continue
        src = ch
        while src >= FIRST_NEW and shares_tiles(src):
            src = source(rom, src)
        mine, theirs = _l(rom, table + 3 * ch), _l(rom, table + 3 * src)
        _put(rom, mine + 3, _get(rom, theirs + 3, 13))
        if ch not in before or _get(rom, mine + 24, 3) == before[ch][24:27]:
            _put(rom, mine + 24, _get(rom, theirs + 24, 3))
        n += 1
    return n


def set_name(rom, ch, text, slot=None):
    """A new chapter's name as the save screen shows it (Naga text, at most 30 letters)."""
    import fe4chaptitle
    if slot is None:
        slot = _l(rom, _l(rom, _l(rom, NEXT_AT + 1) + 0x2A) + 4 * (ch - FIRST_NEW))
    try:
        b = b'\x09' + fe4chaptitle.encode(text)[:SLOT - 2] + b'\x01'
    except ValueError as e:
        raise SystemExit(f'{FILE}: chapter {ch}: {e}')
    _put(rom, slot, b.ljust(SLOT, b'\0'))


def read(proj):
    p = os.path.join(proj, FILE)
    out = []
    if not os.path.exists(p):
        return out
    with open(p, newline='', encoding='utf-8') as f:
        for ln, r in enumerate(csv.DictReader(f), start=2):
            if not (r.get('chapter') or '').strip():
                continue
            try:
                out.append({'chapter': int(r['chapter']), 'after': int(r['after']), 'like': int(r['like']),
                            'name': (r.get('name') or '').strip(),
                            'tiles': 'own' if (r.get('tiles') or '').strip().lower() == 'own' else ''})
            except (KeyError, ValueError):
                raise SystemExit(f'{p}:{ln}: chapter, after and like are chapter numbers')
    return out


def export(path, rom=None):
    """new_chapters.csv: empty for the game; for a ROM built with new chapters, what can be read back (the
    names aren't in the ROM)."""
    rows = []
    if rom is not None and installed(rom):
        seq = order(rom)
        for ch in range(FIRST_NEW, chapter_count(rom)):
            after = seq[seq.index(ch) - 1] if ch in seq and seq.index(ch) else 6
            rows.append({'chapter': ch, 'after': after, 'like': source(rom, ch), 'name': f'Chapter {ch}'})
    with open(path, 'w', newline='', encoding='utf-8') as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)


def _copy_info(rom, info, space):
    """A copy of a chapter info block ($86:C760 entry) with its own castle/village list, records, armory
    stock lists and arena opponents, in the block's bank (its word pointers point into that bank).  The
    undecoded parts stay shared."""
    bank = info & 0xFF0000
    w = lambda a: _get(rom, a, 2)[0] | _get(rom, a, 2)[1] << 8      # noqa: E731
    head = bytearray(_get(rom, info, 10))
    lst = bank | w(info)
    n = _get(rom, lst, 1)[0]
    ptrs = []
    for i in range(n):
        rec = bank | w(lst + 1 + 2 * i)
        size = 8 if _get(rom, rec + 2, 1)[0] == 0 else 5
        data = bytearray(_get(rom, rec, size))
        if size == 8 and (data[6] | data[7] << 8):
            stock = bank | data[6] | data[7] << 8
            k = 0
            while _get(rom, stock + k, 2) != b'\xff\xff':
                k += 1
            fo, sn = space.alloc(bank, k + 2)
            rom[fo:fo + k + 2] = _get(rom, stock, k + 2)
            data[6], data[7] = sn & 0xFF, sn >> 8 & 0xFF
        fo, sn = space.alloc(bank, size)
        rom[fo:fo + size] = data
        ptrs.append(sn & 0xFFFF)
    ldata = bytes([n]) + b''.join(p.to_bytes(2, 'little') for p in ptrs)
    fo, sn = space.alloc(bank, len(ldata))
    rom[fo:fo + len(ldata)] = ldata
    head[0:2] = (sn & 0xFFFF).to_bytes(2, 'little')
    arena = w(info + 4)
    if arena:                                   # [melee list][ranged list], each unit IDs ending $FFFF
        lists = []
        for i in range(2):
            src = bank | w(bank | arena + 2 * i)
            k = 0
            while _get(rom, src + k, 2) != b'\xff\xff':
                k += 2
            fo, sn = space.alloc(bank, k + 2)
            rom[fo:fo + k + 2] = _get(rom, src, k + 2)
            lists.append(sn & 0xFFFF)
        fo, sn = space.alloc(bank, 4)
        rom[fo:fo + 4] = lists[0].to_bytes(2, 'little') + lists[1].to_bytes(2, 'little')
        head[4:6] = (sn & 0xFFFF).to_bytes(2, 'little')
    fo, sn = space.alloc(bank, len(head))
    rom[fo:fo + len(head)] = head
    return sn


def add(rom, chapters, far, space=None):
    """chapters: [{chapter, after, like}], numbered 12, 13, ... with no gaps.  space: fe4lib.BankSpace, for each
    new chapter's own castles and villages (in its template's chapter info bank).  Returns the new numbers."""
    if not chapters:
        return []
    chapters = sorted(chapters, key=lambda c: c['chapter'])
    nums = [c['chapter'] for c in chapters]
    if nums != list(range(FIRST_NEW, FIRST_NEW + len(nums))):
        raise SystemExit(f'{FILE}: new chapters are numbered 12, 13, ... with no gaps (got {nums})')
    n = FIRST_NEW + len(nums)
    if n > MAX_CHAPTERS:
        raise SystemExit(f'{FILE}: at most {MAX_CHAPTERS - FIRST_NEW} new chapters')
    for c in chapters:
        if not 6 <= c['like'] <= 10:
            raise SystemExit(f'{FILE}: chapter {c["chapter"]} is like chapter {c["like"]}; a new chapter copies '
                             'one of the second generation\'s chapters 6-10')
        if not (6 <= c['after'] <= 10 or c['after'] in nums) or c['after'] == c['chapter']:
            raise SystemExit(f'{FILE}: chapter {c["chapter"]} comes after chapter {c["after"]}; new chapters '
                             'go after chapter 6-10 or another new chapter (the Final Chapter stays last)')
    if installed(rom):
        raise SystemExit('this ROM already has new chapters')
    like = {c['chapter']: c['like'] for c in chapters}

    def src(ch):                      # the game chapter whose entry a chapter copies
        while ch >= FIRST_NEW:
            ch = like[ch]
        return ch

    # the order: each new chapter goes in right after its "after"
    nxt = list(range(1, 12)) + [11]   # 11's next is never used (the ending follows it)
    nxt += [0] * (n - 12)
    for c in chapters:
        a = c['after']
        nxt[c['chapter']] = nxt[a]
        nxt[a] = c['chapter']
    seen, k = set(), 0
    while k != 11:
        if k in seen:
            raise SystemExit(f'{FILE}: the chapter order goes round in a circle')
        seen.add(k)
        k = nxt[k]
    nxt_at = far.alloc(n)
    _put(rom, nxt_at, bytes(nxt))

    # ptr24 tables
    def grow24(ops, count):
        base = _l(rom, ops[0][0]) - ops[0][1]
        old = [_l(rom, base + 3 * i) for i in range(count)]
        ents = old[:12] + [old[src(ch)] for ch in range(12, n)]
        if count > n:
            ents += old[n:count]
        b = far.alloc(3 * len(ents))
        _put(rom, b, b''.join(e.to_bytes(3, 'little') for e in ents))
        for op, plus in ops:
            _put(rom, op, (b + plus).to_bytes(3, 'little'))
        return b
    tables = {'event': grow24(EVENT_OPS, 12), 'info': grow24(INFO_OPS, 12), 'map': grow24(MAP_OPS, 12)}
    # each new chapter gets its own event header ([chapter word][opening][triggers]) and map header, so its
    # scripts and map can change without touching the chapter it copies
    for ch in range(12, n):
        for key, size in (('event', 8), ('map', MAP_HEADER)):
            at = tables[key] + 3 * ch
            old = _l(rom, at)
            data = bytearray(_get(rom, old, size))
            if key == 'event':
                data[0:2] = ch.to_bytes(2, 'little')
            h = far.alloc(size)
            _put(rom, h, bytes(data))
            _put(rom, at, h.to_bytes(3, 'little'))
        if space is not None:                   # its own castles and villages
            at = tables['info'] + 3 * ch
            _put(rom, at, _copy_info(rom, _l(rom, at), space).to_bytes(3, 'little'))

    # word tables
    for name, op in WORD_TABLES.items():
        base = _l(rom, op)
        cnt = 13 if name == 'narration' else 12
        old = [_get(rom, base + 2 * i, 2) for i in range(cnt)]
        ents = old[:12] + [old[src(ch)] for ch in range(12, n)]
        b = far.alloc(2 * len(ents))
        _put(rom, b, b''.join(ents))
        _put(rom, op, b.to_bytes(3, 'little'))
        tables[name] = b

    # alias table: the game chapter whose title, save-screen name and world-map highlight a chapter shows
    alias_at = far.alloc(n)
    _put(rom, alias_at, bytes(src(ch) for ch in range(n)))

    code = far.alloc(0x100)
    c = bytearray()

    def here():
        return code + len(c)
    # +0x00 next chapter: PHX / LDA $0D6A / AND #$FF / TAX / LDA nxt,X / AND #$FF / STA $0D6A / LDA #0 /
    #       STA $0D79 / PLX / RTL
    nx = here()
    c += bytes([0xDA, 0xAF, 0x6A, 0x0D, 0x00, 0x29, 0xFF, 0x00, 0xAA, 0xBF]) + nxt_at.to_bytes(3, 'little')
    c += bytes([0x29, 0xFF, 0x00, 0x8F, 0x6A, 0x0D, 0x00, 0xA9, 0x00, 0x00, 0x8F, 0x79, 0x0D, 0x00, 0xFA, 0x6B])
    c += bytes(0x20 - len(c))
    c += bytes([n]) + nxt_at.to_bytes(3, 'little') + alias_at.to_bytes(3, 'little')   # +0x20 count, +0x21, +0x24
    c += bytes(0x30 - len(c))
    # +0x30 turns: LDA $0D6A / CMP #12 / BCS + / ASL / TAX / LDA $0D8F / STA $0D93,X / + RTL
    tu = here()
    c += bytes([0xAF, 0x6A, 0x0D, 0x00, 0xC9, 0x0C, 0x00, 0xB0, 0x0A, 0x0A, 0xAA, 0xAF, 0x8F, 0x0D, 0x00,
                0x9F, 0x93, 0x0D, 0x00, 0x6B])
    # alias: LDA $0D6A / PHX / AND #$FF / TAX / LDA alias,X / AND #$FF / PLX / then the original's next
    # instruction is done by the caller.  Returns A = the chapter to show, flags of A.
    al = here()
    c += bytes([0xAF, 0x6A, 0x0D, 0x00, 0xDA, 0x29, 0xFF, 0x00, 0xAA, 0xBF]) + alias_at.to_bytes(3, 'little')
    c += bytes([0x29, 0xFF, 0x00, 0xFA, 0x6B])
    # title: as alias, then CMP #$000C (the caller's branch on N follows)
    ti = here()
    c += bytes([0x22]) + al.to_bytes(3, 'little') + bytes([0xC9, 0x0C, 0x00, 0x6B])
    c[0x27:0x2A] = al.to_bytes(3, 'little')            # +0x27: the alias routine, for other hooks (fe4mapset)
    _put(rom, code, bytes(c))

    _put(rom, NEXT_AT, bytes([0x22]) + nx.to_bytes(3, 'little') + bytes([0xEA, 0xEA]))
    _put(rom, TURNS_AT, bytes([0x22]) + tu.to_bytes(3, 'little') + bytes([0xEA] * 7))
    # $80:F3F5 LDA $0D6A / CMP #$000C -> JSL title / NOP NOP
    assert _get(rom, 0x80F3F5, 6) == bytes.fromhex('ad6a0dc90c00')
    _put(rom, 0x80F3F5, bytes([0x22]) + ti.to_bytes(3, 'little') + bytes([0xEA, 0xEA]))
    # $80:DB0C LDA $0D6A / STA $00 -> JSL alias / STA $00 (5 bytes: LDA abs 3 + STA dp 2 -> JSL 4 + NOP)
    assert _get(rom, 0x80DB0C, 5) == bytes.fromhex('ad6a0d8500')
    _put(rom, 0x80DB0C, bytes([0x22]) + al.to_bytes(3, 'little') + bytes([0x85]))
    _put(rom, 0x80DB10, bytes([0x00]))
    # the name on the save screen: $91:AB91 builds "Ch. N: title" at $7E:8B88 from the chapter in A (called
    # from $80:DACE with $0D6A).  A new chapter shows its own name instead (32-byte Naga text slots).
    assert _get(rom, NAME_AT, 8) == bytes.fromhex('08a200008f888b7e')
    names = far.alloc(4 * (n - 12))
    for ch in range(12, n):
        slot = far.alloc(SLOT)
        _put(rom, names + 4 * (ch - 12), slot.to_bytes(3, 'little') + b'\0')
        set_name(rom, ch, next(c.get('name') or f'Chapter {ch}' for c in chapters if c['chapter'] == ch), slot)
    nm = code + len(c)
    tbl = names
    h = bytes([0xC9, 0x0C, 0x00, 0xB0, 0x08, 0x08, 0xA2, 0x00, 0x00, 0x5C, 0x95, 0xAB, 0x91,
               0x08, 0x8F, 0x88, 0x8B, 0x7E, 0x38, 0xE9, 0x0C, 0x00, 0x0A, 0x0A, 0xAA,
               0xBF]) + (tbl + 1).to_bytes(3, 'little') + bytes([0x85, 0x25, 0xBF]) + tbl.to_bytes(3, 'little')
    h += bytes([0x85, 0x24, 0xA9, 0x00, 0x7E, 0x85, 0x28, 0xA9, 0x88, 0x8B, 0x85, 0x27,
                0x22, 0xF5, 0x98, 0x91, 0x28, 0x6B])
    _put(rom, nm, h)
    _put(rom, code + 0x2A, tbl.to_bytes(3, 'little'))       # +0x2A: the name slots' table
    _put(rom, NAME_AT, bytes([0x5C]) + nm.to_bytes(3, 'little'))
    # the save slots on the title screen and the Save Game screen: $91:ABEE puts the label ($91:AC96: Prologue,
    # "Ch. N:", or "Endgame:" from 11 on) and the turn, $91:AC79 -> $91:ACE2 the title from the word table
    # $8D:9BF6, 12 entries.  A save made in a new chapter read past that table and the title screen hung.
    # New chapters: no label, their own name.
    assert _get(rom, TITLE_AT, 14)[:7] == bytes.fromhex('0aaaa9005085 25'.replace(' ', ''))
    orig = _get(rom, TITLE_AT, 14)
    t2 = far.alloc(40)
    h2 = bytes([0xC9, 0x0C, 0x00, 0xB0, len(orig)]) + orig
    h2 += bytes([0x38, 0xE9, 0x0C, 0x00, 0x0A, 0x0A, 0xAA, 0xBF]) + (tbl + 1).to_bytes(3, 'little') + bytes([0x85, 0x25, 0xBF])
    h2 += tbl.to_bytes(3, 'little') + bytes([0x85, 0x24, 0x6B])
    _put(rom, t2, h2)
    _put(rom, TITLE_AT, bytes([0x5C]) + t2.to_bytes(3, 'little'))
    assert _get(rom, LABEL_AT, 5) == bytes.fromhex('c90b00b02e')
    empty = far.alloc(2)
    _put(rom, empty, b'\x09\x01')
    t3 = far.alloc(40)
    h3 = bytes([0xC9, 0x0C, 0x00, 0x90, 0x0E,
                0xA9]) + (empty >> 8).to_bytes(2, 'little') + bytes([0x85, 0x25, 0xA9]) + (empty & 0xFFFF).to_bytes(2, 'little')
    h3 += bytes([0x85, 0x24, 0x5C, 0xD3, 0xAC, 0x91,
                 0xC9, 0x0B, 0x00, 0x90, 0x04, 0x5C, 0xC9, 0xAC, 0x91, 0x5C, 0x9B, 0xAC, 0x91])
    _put(rom, t3, h3)
    _put(rom, LABEL_AT, bytes([0x5C]) + t3.to_bytes(3, 'little') + b'\xEA')
    # event flags: scenes ($08 cc ff), talks and AI ask for a flag of a named chapter; the scenes and talks a
    # new chapter shares with (or copied from) its template name the template.  In a new chapter, the
    # template's flags are its own ($86:821F looks the chapter up in the flag blocks at $7E:52B7).
    assert _get(rom, FLAGS_AT, 5) == bytes.fromhex('8b084babda')
    t4 = far.alloc(52)
    h4 = bytes([0x8B, 0x08, 0x48, 0xAF, 0x6A, 0x0D, 0x00, 0x29, 0xFF, 0x00, 0xC9, 0x0C, 0x00, 0x90, 0x18,
                0xDA, 0xAA, 0xBF]) + alias_at.to_bytes(3, 'little')
    h4 += bytes([0x29, 0xFF, 0x00, 0xFA, 0xC3, 0x01, 0xD0, 0x0A,
                 0x68, 0xAF, 0x6A, 0x0D, 0x00, 0x29, 0xFF, 0x00, 0x80, 0x01,
                 0x68, 0xF4, 0x86, 0x86, 0xAB, 0xAB, 0x5C, 0x23, 0x82, 0x86])
    _put(rom, t4, h4)
    _put(rom, FLAGS_AT, bytes([0x5C]) + t4.to_bytes(3, 'little'))
    return nums
