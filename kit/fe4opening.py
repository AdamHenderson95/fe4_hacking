"""Custom openings (editor 2.0): the intro before the title screen and what a new game shows before the
Prologue, made of scenes the editor builds; or skipped.

Project file: openings.json
  {"intro":   {"mode": "game" | "skip" | "custom", "scenes": [scene, ...]},
   "newgame": {"chronology": "game" | "skip", "mode": "game" | "skip" | "custom", "scenes": [...]}}
Scene:
  {"id": "a1b2", "seconds": 8, "song": 0, "fade_in": 1.0, "fade_out": 1.0, "music_fade": false,
   "layers": [{"size": [512, 256], "from": [0, 16], "to": [256, 16], "drift": [0, 0]}, ...],
               # [0] the picture (BG1), [1] an optional layer in front of it (BG2, transparent where BG1 shows)
   "captions": [{"text": "...", "start": 1.0, "end": 6.0, "px": "<4096 digits 0-3>"}],
   "sprites": [{"frame": [32, 32], "frames": 4, "fps": 8, "from": [x, y], "to": [x, y],
                "start": 0.0, "end": 8.0}]}
Pictures: openings/<id>_l0.png, _l1.png (layers, transparent where the layer behind shows), _s0.png ... (sprite
sheets: the frames side by side).

What the game does is in fe4player (the player) and ROM_MAP "Custom openings".  VRAM for a scene (word
addresses): BG1 tiles $0000 (768), BG2 tiles $3000 (256), sprites $4000 (512 8x8 tiles), caption tiles $6000,
BG1 map $6800, BG2 map $7000, caption map $7800.  Colours: row 0 = captions (and black), BG1 rows 1-7 (1-4 when
there is a second layer), BG2 rows 5-7, sprites one row each from 8.
"""
import hashlib
import json
import os

import fe4gfx as G
import fe4lz
import fe4player as P
import fe4story as ST
import fe4title as T
from dis65816 import snes_to_file as _fo

FILE = 'openings.json'
FOLDER = 'openings'
CONVERTER = 1
SIZES = ((256, 256), (512, 256), (256, 512))
SC_SIZE = {(256, 256): 0, (512, 256): 1, (256, 512): 2}
BG1_LIMIT, BG2_LIMIT, OBJ_PIECES = 768, 256, 128
CAP_W, CAP_H = 256, 16
CAP_ROW = 25                                   # caption on screen rows 25-26 (y 200-215)
NARR_TABLE = 0x8DFC56
CHRONO_CHOICE = 0x91D89D                       # New Game -> sub-step $1C (chronology); $22 skips it
INTRO_SKIP_OP = 0x80C0B8                       # LDA #$0000 operand at $80:C0B7 -> 1: straight to the title
CAP_GREYS = (0x2108, 0x4E73, 0x7FFF)           # caption colours 1-3 at full level: dark, mid, white


def default():
    return {'intro': {'mode': 'game', 'scenes': []},
            'newgame': {'chronology': 'game', 'mode': 'game', 'scenes': []}}


def parse(blob):
    d = default()
    if blob:
        got = json.loads(blob)
        for k in ('intro', 'newgame'):
            d[k].update(got.get(k) or {})
    return d


def load(proj):
    p = os.path.join(proj, FILE)
    return parse(open(p, encoding='utf-8').read() if os.path.exists(p) else None)


def disk_reader(proj):
    def read(rel):
        p = os.path.join(proj, *rel.split('/'))
        return open(p, 'rb').read() if os.path.exists(p) else None
    return read


def dump(data):
    return (json.dumps(data, indent=1, ensure_ascii=False) + '\n').encode('utf-8')


def used(data):
    return (data['intro']['mode'] != 'game' or data['newgame']['mode'] != 'game'
            or data['newgame'].get('chronology', 'game') != 'game')


# ---------------------------------------------------------------- pictures
def layer_spec(w, h, rows, limit):
    return {'w': w, 'h': h, 'bpp': 4, 'groups': ST._rows4(*rows), 'limit': limit}


def layer_rows(n_layers, i):
    if n_layers == 1:
        return (1, 2, 3, 4, 5, 6, 7), BG1_LIMIT
    return ((1, 2, 3, 4), BG1_LIMIT) if i == 0 else ((5, 6, 7), BG2_LIMIT)


def _cached(proj, key, data, fn):
    h = hashlib.sha1(data + key.encode() + bytes([CONVERTER])).hexdigest()[:16]
    cdir = os.path.join(proj, FOLDER, '.cache')
    cp = os.path.join(cdir, f'{h}.json')
    if os.path.exists(cp):
        try:
            return json.load(open(cp))
        except ValueError:
            pass
    out = fn()
    os.makedirs(cdir, exist_ok=True)
    json.dump(out, open(cp, 'w'))
    return out


def pic(scene, slot):
    return f"{FOLDER}/{scene['id']}_{slot}.png"


def convert_layer(proj, scene, i, read=None):
    """(layer {'tiles', 'map', 'pals'}, note) of scene layer i, or None when it has no picture."""
    read = read or disk_reader(proj)
    lays = scene.get('layers') or []
    data = read(pic(scene, 'l%d' % i)) if i < len(lays) else None
    if not data:
        return None
    w, h = lays[i].get('size') or (256, 256)
    rows, limit = layer_rows(min(2, len(lays)), i)
    spec = layer_spec(w, h, rows, limit)

    def go():
        layer, note = ST.convert(spec, data)
        return {'layer': T._pack(layer), 'note': note}
    got = _cached(proj, 'L%d,%d,%s,%d' % (w, h, rows, limit), data, go)
    return T._unpack(got['layer']), got['note']


def _sheet_cells(px, w, x0, y0, fw, fh):
    """8x8 cells (64 colours or None) of one frame."""
    cells = []
    for cy in range(0, fh, 8):
        for cx in range(0, fw, 8):
            cells.append([px[(y0 + cy + y) * w + x0 + cx + x] for y in range(8) for x in range(8)])
    return cells


def convert_sprites(proj, scene, read=None):
    """All sprites of a scene: {'tiles': OBJ bytes, 'pals': {colour: SNES}, 'actors': [actor bytes ...]},
    note.  Pieces are 16 x 16; piece k uses OBJ tiles t, t+1, t+16, t+17 with t = (k % 8) * 2 + (k // 8) * 32."""
    read = read or disk_reader(proj)
    sprites = scene.get('sprites') or []
    pieces, where = [], {}
    actors, pals, notes = [], {}, []
    for si, sp in enumerate(sprites[:8]):
        data = read(pic(scene, 's%d' % si))
        if not data:
            actors.append(None)
            continue
        w, h, raw = G.read_png(data)
        px = [None if a < 128 else G.snes_color((r, g, b)) for r, g, b, a in raw]
        fw, fh = sp.get('frame') or (w, h)
        fw, fh = max(16, fw // 16 * 16), max(16, fh // 16 * 16)
        n = max(1, min(int(sp.get('frames') or 1), w // fw if fw <= w else 1))
        cells = []
        for f in range(n):
            cells += _sheet_cells(px, w, f * fw, 0, min(fw, w), min(fh, h))
        palettes, assign, exact = T.reduce_cells(cells, (15,))
        pal = palettes[0]
        memo = {}
        pal_no = si                                     # OBJ palette (CGRAM row 8 + si)
        for k, c in enumerate(pal):
            pals[128 + 16 * pal_no + 1 + k] = c
        frames = []
        for f in range(n):
            plist = []
            for py in range(0, fh, 16):
                for pxx in range(0, fw, 16):
                    cell = []
                    for y in range(16):
                        for x in range(16):
                            gx, gy = f * fw + pxx + x, py + y
                            cell.append(px[gy * w + gx] if gx < w and gy < h else None)
                    idx = T._index_cell(cell, pal, memo)
                    if not any(idx):
                        continue
                    hit = None
                    for key, hf, vf in T._flips(idx, 16):
                        if (pal_no, key) in where:
                            hit = (where[(pal_no, key)], hf, vf)
                            break
                    if hit is None:
                        if len(pieces) >= OBJ_PIECES:
                            continue
                        where[(pal_no, tuple(idx))] = len(pieces)
                        pieces.append(tuple(idx))
                        hit = (len(pieces) - 1, 0, 0)
                    k, hf, vf = hit
                    t = (k % 8) * 2 + (k // 8) * 32
                    attr = (0x80 if vf else 0) | (0x40 if hf else 0) | 0x30 | pal_no << 1 | (t >> 8 & 1)
                    plist.append((pxx, py, t & 0xFF, attr, 0))
            frames.append(plist)
        actors.append(frames)
        notes.append({'colours': len(pal), 'exact': exact, 'frames': n})
    # tiles
    rows = 0 if not pieces else ((len(pieces) - 1) // 8 + 1) * 2
    tiles = bytearray(rows * 16 * 32)
    for k, idx in enumerate(pieces):
        t = (k % 8) * 2 + (k // 8) * 32
        for qy in range(2):
            for qx in range(2):
                sub = [[idx[(qy * 8 + y) * 16 + qx * 8 + x] for x in range(8)] for y in range(8)]
                tn = t + qy * 16 + qx
                tiles[tn * 32:tn * 32 + 32] = ST.tile_bytes(sub, 4)
    return {'tiles': bytes(tiles), 'pals': pals, 'frames': actors}, {'pieces': len(pieces), 'limit': OBJ_PIECES,
                                                                       'sprites': notes}


# ---------------------------------------------------------------- captions
def parse_cap(s):
    s = str(s or '')
    if len(s) != CAP_W * CAP_H or any(c not in '0123' for c in s):
        raise ValueError('a caption picture is 256 x 16 colour numbers 0-3')
    return [int(c) for c in s]


def cap_tiles(px):
    """256 x 16 (0-3) -> 65 2bpp tiles (the last blank); tile t at x = (t % 32) * 8, y = (t // 32) * 8."""
    out = bytearray(65 * 16)
    for t in range(64):
        x0, y0 = (t % 32) * 8, (t // 32) * 8
        for y in range(8):
            p0 = p1 = 0
            for x in range(8):
                c = px[(y0 + y) * CAP_W + x0 + x]
                p0 |= (c & 1) << (7 - x)
                p1 |= (c >> 1 & 1) << (7 - x)
            out[t * 16 + 2 * y], out[t * 16 + 2 * y + 1] = p0, p1
    return bytes(out)


def cap_map():
    m = bytearray()
    for ty in range(32):
        for tx in range(32):
            e = 64
            if CAP_ROW <= ty < CAP_ROW + 2:
                e = (ty - CAP_ROW) * 32 + tx | 0x2000
            m += bytes([e & 0xFF, e >> 8])
    return bytes(m)


def cap_levels():
    out = bytearray()
    for lv in range(17):
        for c in CAP_GREYS:
            r, g, b = c & 31, c >> 5 & 31, c >> 10 & 31
            v = (r * lv // 16) | (g * lv // 16) << 5 | (b * lv // 16) << 10
            out += bytes([v & 0xFF, v >> 8])
    return bytes(out)


# ---------------------------------------------------------------- compiling
class Out:
    def __init__(self, far, rom):
        self.far, self.rom = far, rom
        self.cache = {}

    def put(self, blob):
        """Stores a blob in the upper half of free space (once), returns its address."""
        if blob in self.cache:
            return self.cache[blob]
        a = self.far.alloc(len(blob) + 1, upper_half=True)
        self.rom[_fo(a):_fo(a) + len(blob)] = blob
        self.cache[blob] = a
        return a

    def packed(self, raw):
        return self.put(fe4lz.compress(raw))


def _w(v):
    v &= 0xFFFF
    return bytes([v & 0xFF, v >> 8])


def _l(v):
    return bytes([v & 0xFF, v >> 8 & 0xFF, v >> 16 & 0xFF])


def _speed(seconds, steps):
    return max(1, min(255, round(seconds * 60 / steps))) if seconds > 0 else 1


def compile_scenes(proj, scenes, out, first_fade=False):
    """Bytecode for the scenes (ends with END)."""
    code = bytearray()
    if first_fade:                               # the screen before (title menu, chronology) fades out
        code += b'\x07\x00\x02' + b'\x01' + _w(34)
    capstrip_blank = out.packed(bytes(65 * 16))
    capmap = out.packed(cap_map())
    caplev = out.put(cap_levels())
    for scene in scenes:
        secs = max(1.0, float(scene.get('seconds') or 6))
        total = round(secs * 60)
        fin, fout = float(scene.get('fade_in', 1.0)), float(scene.get('fade_out', 1.0))
        lays = [convert_layer(proj, scene, i) for i in range(min(2, len(scene.get('layers') or [])))]
        spr, _ = convert_sprites(proj, scene)
        caps = [c for c in (scene.get('captions') or []) if c.get('px')]
        tm = 0
        bgsc = [0x68, 0x70]
        for i, got in enumerate(lays):
            if got:
                tm |= 1 << i
                size = tuple((scene['layers'][i].get('size') or (256, 256)))
                bgsc[i] |= SC_SIZE.get(size, 0)
        if caps:
            tm |= 4
        if any(spr['frames']):
            tm |= 0x10
        # blank, registers, pictures
        code += b'\x02' + bytes([0x09, bgsc[0], bgsc[1], 0x78, 0x30, 0x06, tm, 0, 0, 0, 0x62])
        code += b'\x0B' + _l(caplev) + b'\x0A\x00\x01'
        for i, got in enumerate(lays):
            if not got:
                continue
            layer, _note = got
            tb = layer['tiles']
            code += b'\x03' + _l(out.packed(tb)) + _w(0x0000 if i == 0 else 0x3000) + _w(len(tb))
            # the second layer is in front: BG2 tiles with the priority bit go above BG1's (mode 1)
            mb = b''.join(_w(e | (0x2000 if i == 1 and e else 0)) for e in layer['map'])
            code += b'\x03' + _l(out.packed(mb)) + _w(0x6800 if i == 0 else 0x7000) + _w(len(mb))
            rows = sorted({c // 16 for c in layer['pals']})
            for r in rows:
                cols = b''.join(_w(layer['pals'].get(16 * r + k, 0)) for k in range(1, 16))
                code += b'\x04' + bytes([16 * r + 1, 15]) + _l(out.put(cols))
        if caps:
            code += b'\x03' + _l(capmap) + _w(0x7800) + _w(2048)
            code += b'\x03' + _l(capstrip_blank) + _w(0x6000) + _w(65 * 16)
        if spr['tiles']:
            code += b'\x03' + _l(out.packed(spr['tiles'])) + _w(0x4000) + _w(len(spr['tiles']))
            for r in range(8, 16):
                if any(16 * r + k in spr['pals'] for k in range(1, 16)):
                    cols = b''.join(_w(spr['pals'].get(16 * r + k, 0)) for k in range(1, 16))
                    code += b'\x04' + bytes([16 * r + 1, 15]) + _l(out.put(cols))
        # camera
        for i, got in enumerate(lays):
            if not got:
                continue
            L = scene['layers'][i]
            fx, fy = (L.get('from') or (0, 0))
            tx, ty = L.get('to') or (fx, fy)
            dx, dy = L.get('drift') or (0, 0)
            code += b'\x05' + bytes([i]) + _w(int(fx)) + _w(int(fy))
            if (tx, ty) != (fx, fy):
                code += b'\x06' + bytes([i]) + _w(round((tx - fx) * 256 / total)) + _w(round((ty - fy) * 256 / total)) + _w(total)
            elif dx or dy:
                code += b'\x06' + bytes([i]) + _w(round(dx * 256 / 60)) + _w(round(dy * 256 / 60)) + _w(0)
        if scene.get('song'):
            code += b'\x08' + bytes([int(scene['song']) & 0xFF])
        # timeline inside the scene (frames from the start of the fade-in)
        ev = []
        fade_out_at = max(0, total - round(fout * 60))
        ev.append((0, 0, b'\x07\x0F' + bytes([_speed(fin, 15)])))
        for k, c in enumerate(caps):
            st, en = round(float(c.get('start', 0)) * 60), round(float(c.get('end', secs)) * 60)
            strip = out.packed(cap_tiles(parse_cap(c['px'])))
            ev.append((max(0, st), 1, b'\x03' + _l(strip) + _w(0x6000) + _w(65 * 16) + b'\x0A\x10\x02'))
            ev.append((min(en, total), 2, b'\x0A\x00\x02'))
        for si, frames in enumerate(spr['frames']):
            if not frames:
                continue
            sp = scene['sprites'][si]
            st = round(float(sp.get('start', 0)) * 60)
            en = round(float(sp.get('end', secs)) * 60)
            fx, fy = sp.get('from') or (0, 0)
            tx, ty = sp.get('to') or (fx, fy)
            dur = max(1, en - st)
            fps = max(1.0, float(sp.get('fps') or 8))
            hdr = _w(int(fx)) + _w(int(fy)) + _w(round((tx - fx) * 256 / dur)) + _w(round((ty - fy) * 256 / dur))
            hdr += _w(dur if (tx, ty) != (fx, fy) else 0) + bytes([len(frames), max(1, min(255, round(60 / fps))), 0])
            body, offs = bytearray(), []
            base = len(hdr) + 2 * len(frames)
            for plist in frames:
                offs.append(base + len(body))
                body += bytes([len(plist)])
                for (dx, dy, t, attr, size) in plist:
                    body += bytes([dx & 0xFF, dy & 0xFF, t, attr, size])
            data = hdr + b''.join(_w(o) for o in offs) + bytes(body)
            ev.append((max(0, st), 3, b'\x0C' + bytes([si]) + _l(out.put(data))))
            if en < total:
                ev.append((en, 4, b'\x0E' + bytes([si])))
        ev.append((fade_out_at, 5, b'\x07\x00' + bytes([_speed(fout, 15)]) + (b'\x09' if scene.get('music_fade') else b'')))
        ev.sort(key=lambda e: (e[0], e[1]))
        t = 0
        for at, _k, b in ev:
            if at > t:
                code += b'\x01' + _w(at - t)
                t = at
            code += b
        code += b'\x01' + _w(max(1, total - t) + 4)       # let the fade-out finish
        code += b'\x0D\x0A\x00\x01'                        # sprites off, caption off
    code += b'\x00'
    return bytes(code)


def notes(proj, data, read=None):
    """Per scene: what each picture came to (for the editor)."""
    out = {}
    for part in ('intro', 'newgame'):
        for sc in data[part].get('scenes') or []:
            n = {'layers': [], 'sprites': None}
            for i in range(min(2, len(sc.get('layers') or []))):
                got = convert_layer(proj, sc, i, read)
                n['layers'].append(got[1] if got else None)
            if sc.get('sprites'):
                n['sprites'] = convert_sprites(proj, sc, read)[1]
            out[sc['id']] = n
    return out


def layer_png(proj, scene, i, read=None):
    """The layer as the game will show it (a PNG), or None."""
    got = convert_layer(proj, scene, i, read)
    if not got:
        return None
    layer = got[0]
    w, h = (scene['layers'][i].get('size') or (256, 256))
    spec = dict(layer_spec(w, h, (1,), 1))
    return ST.png(layer, 1, spec)


def validate(data):
    """Checks openings.json from the editor; returns the cleaned data."""
    out = default()
    for part in ('intro', 'newgame'):
        src = data.get(part) or {}
        o = out[part]
        mode = src.get('mode', 'game')
        if mode not in ('game', 'skip', 'custom'):
            raise ValueError('Unknown choice for the opening.')
        o['mode'] = mode
        if part == 'newgame':
            o['chronology'] = 'skip' if src.get('chronology') == 'skip' else 'game'
        scenes = []
        for sc in (src.get('scenes') or [])[:24]:
            sid = str(sc.get('id', ''))
            if not sid.isalnum() or len(sid) > 12:
                raise ValueError('A scene has a bad id.')
            c = {'id': sid, 'name': str(sc.get('name', ''))[:60],
                 'seconds': max(1.0, min(120.0, float(sc.get('seconds') or 6))),
                 'fade_in': max(0.0, min(10.0, float(sc.get('fade_in', 1.0)))),
                 'fade_out': max(0.0, min(10.0, float(sc.get('fade_out', 1.0)))),
                 'song': max(0, min(160, int(sc.get('song') or 0))), 'music_fade': bool(sc.get('music_fade')),
                 'layers': [], 'captions': [], 'sprites': []}
            for L in (sc.get('layers') or [])[:2]:
                size = tuple(int(v) for v in (L.get('size') or (256, 256)))
                if size not in SC_SIZE:
                    raise ValueError('A picture can be 256 x 256, 512 x 256 or 256 x 512.')
                pt = lambda k, d: [int(v) for v in (L.get(k) or d)][:2]  # noqa: E731
                c['layers'].append({'size': list(size), 'from': pt('from', (0, 0)), 'to': pt('to', L.get('from') or (0, 0)),
                                    'drift': [max(-200, min(200, float(v))) for v in (L.get('drift') or (0, 0))][:2],
                                    'fit': str(L.get('fit', ''))[:10]})
            for cap in (sc.get('captions') or [])[:16]:
                px = str(cap.get('px', ''))
                parse_cap(px)
                c['captions'].append({'text': str(cap.get('text', ''))[:120], 'px': px,
                                      'start': max(0.0, float(cap.get('start', 0))), 'end': max(0.0, float(cap.get('end', c['seconds']))),
                                      'look': cap.get('look') if isinstance(cap.get('look'), dict) else None})
            for sp in (sc.get('sprites') or [])[:8]:
                c['sprites'].append({'frame': [max(16, min(64, int(v))) for v in (sp.get('frame') or (32, 32))][:2],
                                     'frames': max(1, min(16, int(sp.get('frames') or 1))),
                                     'fps': max(1.0, min(60.0, float(sp.get('fps') or 8))),
                                     'from': [int(v) for v in (sp.get('from') or (0, 0))][:2],
                                     'to': [int(v) for v in (sp.get('to') or sp.get('from') or (0, 0))][:2],
                                     'start': max(0.0, float(sp.get('start', 0))), 'end': max(0.0, float(sp.get('end', c['seconds'])))})
            scenes.append(c)
        o['scenes'] = scenes
    return out


# ---------------------------------------------------------------- the build
def apply(rom, proj, far, space):
    data = load(proj)
    if not used(data):
        return 0
    n = 0
    intro, ng = data['intro'], data['newgame']
    out = Out(far, rom)
    if ng.get('chronology') == 'skip':
        if rom[_fo(CHRONO_CHOICE)] != 0x1C:
            raise SystemExit('openings: the title menu is not the one the editor knows')
        rom[_fo(CHRONO_CHOICE)] = 0x22
        n += 1
    scripts = {}
    if intro['mode'] == 'custom' and intro.get('scenes'):
        scripts['intro'] = out.put(compile_scenes(proj, intro['scenes'], out))
    if ng['mode'] == 'custom' and ng.get('scenes'):
        scripts['newgame'] = out.put(compile_scenes(proj, ng['scenes'], out, first_fade=True))
    if scripts:
        size = len(P.code(0x308000, {})[0])
        a = far.alloc(size + 1, upper_half=True)
        base = (a & 0xFFFF) | ((a >> 16) - 0x40) << 16          # run from the $3x mirror (WRAM at $0000-$1FFF)
        code, lab = P.code(base, scripts)
        rom[_fo(a):_fo(a) + len(code)] = code
        o = _fo(P.STEP_TABLE) + 3 * P.STEP
        if rom[o:o + 3] != bytes([0xCC, 0xFA, 0x9F]):
            raise SystemExit('openings: the game\'s step table is not the one the editor knows')
        rom[o:o + 3] = _l(lab['step'])
        o = _fo(P.MAIN_STUB)
        if any(rom[o:o + 8]):
            raise SystemExit('openings: $80:FC00 is not free in this ROM')
        rom[o:o + 7] = b'\x22' + _l(lab['main']) + b'\x4C' + _w(P.MAIN_HANDLER)
        if 'intro' in scripts:
            o = _fo(P.INTRO_HOOK)
            if rom[o:o + 4] != bytes([0x08, 0xA9, 0x00, 0x00]):
                raise SystemExit('openings: the intro code is not the one the editor knows')
            rom[o:o + 4] = b'\x5C' + _l(lab['intro'])
        if 'newgame' in scripts:
            _narr0(rom, space, b'\x45' + _l(lab['newgame']) + b'\xFD\xFF\xFF')
        n += 1
    if intro['mode'] == 'skip':
        o = _fo(INTRO_SKIP_OP)
        if rom[o - 1:o + 2] != bytes([0xA9, 0x00, 0x00]):
            raise SystemExit('openings: the intro code is not the one the editor knows')
        rom[o] = 1
        n += 1
    if ng['mode'] == 'skip':
        _narr0(rom, space, b'\x50\xFF\xFF')
        n += 1
    return n


def _narr0(rom, space, script):
    """Narration script 0 (a new game's world-map story, table $8D:FC56 entry 0) becomes script: written over
    the game's own (bank $8D has no free space; the table's 16-bit pointers need bank $8D)."""
    t = _fo(NARR_TABLE)
    a = 0x8D0000 | rom[t] | rom[t + 1] << 8
    rom[_fo(a):_fo(a) + len(script)] = script
