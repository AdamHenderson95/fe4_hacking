"""Builder of the Holy War self-test.

    python3 dev/selftest.py ROM WORKDIR [phase ...]

Phases (all by default):
  roundtrip  extract the ROM, build it unedited: must be byte-identical
  reads      every read-only API call for every chapter must answer without an error
  edits      one edit per feature through the API, then save, build and re-extract: each edit must be
             in the rebuilt project, and the project must build again from its own output unchanged
WORKDIR gets the projects and ROMs (t_clean, t_edit, edit.smc ...).  Prints one line per check and a
summary; the exit code is the number of failures.
"""
import json
import os
import shutil
import subprocess
import sys
import time
import traceback

KIT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, KIT)

FAILS = []
COUNT = [0]


def check(name, fn):
    COUNT[0] += 1
    t = time.time()
    try:
        r = fn()
    except Exception as e:          # noqa: BLE001
        FAILS.append(name)
        print(f'FAIL {name}: {type(e).__name__}: {e}')
        tb = traceback.format_exc().strip().splitlines()
        print('     ' + '\n     '.join(tb[-4:]))
        return None
    dt = time.time() - t
    print(f'ok   {name}' + (f'  ({dt:.1f}s)' if dt > 2 else ''))
    return r


def hack(*args):
    r = subprocess.run([sys.executable, os.path.join(KIT, 'fe4hack.py'), *args], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError((r.stdout + r.stderr).strip()[-800:])
    return r.stdout


# ---------------------------------------------------------------- phases
def roundtrip(rom, work):
    proj = os.path.join(work, 't_clean')
    out = os.path.join(work, 'clean.smc')

    def go():
        shutil.rmtree(proj, ignore_errors=True)
        hack('extract', rom, proj)
        hack('build', rom, proj, out)
        a, b = open(rom, 'rb').read(), open(out, 'rb').read()
        if a != b:
            diff = sum(1 for x, y in zip(a, b) if x != y)
            raise AssertionError(f'{diff} bytes differ')
    check('roundtrip: unedited build is byte-identical', go)


def studio(rom, proj):
    import fe4studio as S
    S.settings['rom'] = rom
    S.open_project(proj)
    return S


def q(**k):
    return {a: [str(v)] for a, v in k.items()}


def page_scripts(rom, work):
    """Every page script parses as an ES module (a stray quote blanks the whole editor)."""
    node = shutil.which('node')
    if not node:
        return
    root = os.path.join(KIT, 'studio')
    for d, _, fs in os.walk(root):
        for f in sorted(fs):
            if not f.endswith('.js'):
                continue
            src = os.path.join(d, f)
            def go(src=src):
                tmp = os.path.join(work, 'chk.mjs')
                shutil.copy(src, tmp)
                r = subprocess.run([node, '--check', tmp], capture_output=True, text=True)
                assert r.returncode == 0, r.stderr.strip().splitlines()[-1] if r.stderr.strip() else 'syntax error'
            check(f'page script parses: {os.path.relpath(src, root)}', go)


def reads(rom, work):
    proj = os.path.join(work, 't_clean')
    if not os.path.isdir(proj):
        hack('extract', rom, proj)
    S = studio(rom, proj)
    p = S.project()
    check('read session', lambda: S.api_session({}, {}))
    chs = check('read chapters', lambda: S.api_chapters({}, {}))
    nch = 12
    for name in sorted(p.tables):
        check(f'read table {name}', lambda name=name: S.api_table({}, q(name=name)))
    for fn in ('people', 'textinfo', 'portraits', 'mapsprites', 'skills', 'music', 'title', 'maps', 'itemuse',
               'battleanims', 'battlespells', 'skillanims', 'spellgfx', 'mapbattle', 'mapspells', 'patchinfo',
               'eventinfo'):
        check(f'read {fn}', lambda fn=fn: getattr(S, 'api_' + fn)({}, {}))
    check('read dsearch', lambda: S.api_dsearch({}, q(q='Sigurd')))
    check('read scene 1', lambda: S.api_scene({}, q(id=1)))
    check('read battlemotions', lambda: S.api_battlemotions({}, q(row=0)))
    check('read mbplayer', lambda: S.api_mbplayer({}, q(fig=0)))

    def r_story():
        import fe4story
        res = S.api_storypics({}, {})
        assert len(res['scenes']) == len(fe4story.SCENES) and not any(x['custom'] for x in res['scenes'])
        for sc in fe4story.SCENES:
            px = fe4story.render(S.story_layer(sc['key'])[0], sc)
            assert len(px) == sc['w'] * sc['h'] and sum(c is not None for c in px) > 500, sc['key']
    check('read storypics: every layer draws', r_story)
    for ch in range(nch):
        for fn in ('events', 'map', 'mapinfo', 'armies', 'villages', 'wincond', 'losecond', 'timeline', 'opening', 'chaptitle', 'tileset'):
            check(f'read {fn} ch{ch}', lambda fn=fn, ch=ch: getattr(S, 'api_' + fn)({}, q(ch=ch)))
        check(f'read tileinfo ch{ch}', lambda ch=ch: S.api_tileinfo({}, q(ch=ch, k=5)))
    def clean_check():
        r = S.api_check({}, {})
        bad = [f['text'] for f in r['findings'] if f['level'] != 'info']
        if bad:
            raise AssertionError('the unedited game has findings: ' + '; '.join(bad[:3]))
    check('Check my hack: nothing to report on the unedited game', clean_check)
    return chs


# ---------------------------------------------------------------- edits
def edits(rom, work):
    proj = os.path.join(work, 't_edit')
    out = os.path.join(work, 'edit.smc')
    shutil.rmtree(proj, ignore_errors=True)
    check('edits: extract', lambda: hack('extract', rom, proj))
    S = studio(rom, proj)
    p = S.project()
    expect = []        # (description, function(project dir) -> bool)

    def table_row(t, key, val):
        tb = p.table(t)
        return next(i for i, r in enumerate(tb.rows) if r.get(key) == val)

    # characters / classes / items: plain table edits
    def e_unit():
        tb = p.table('units_playable')
        i = next(i for i, r in enumerate(tb.rows) if r.get('_name') == 'Sigurd')
        S.api_set({'table': 'units_playable', 'row': i, 'field': 'level', 'value': '7'}, {})
        expect.append(('Sigurd level 7', lambda d: _csv(d, 'units_playable.csv')[i]['level'] == '7'))
    check('edit: character level', e_unit)

    def e_item():
        S.api_set({'table': 'items', 'row': 1, 'field': 'mt', 'value': '9'}, {})
        expect.append(('item 1 might 9', lambda d: _csv(d, 'items.csv')[1]['mt'] == '9'))
    check('edit: item might', e_item)

    def e_class():
        tb = p.table('classes')
        col = 'move' if 'move' in tb.rows[0] else next(c for c in tb.rows[0] if 'mov' in c)
        S.api_set({'table': 'classes', 'row': 3, 'field': col, 'value': '6'}, {})
        expect.append(('class 3 move 6', lambda d: _csv(d, 'classes.csv')[3][col] == '6'))
    check('edit: class move', e_class)

    # a new class: a copy of Barbarian, stronger, given to the Prologue's axe fighters
    def e_newclass():
        S.api_newclass({'name': 'Raider', 'like': 38}, {})
        r = next(i for i, x in enumerate(p.table('classes').rows) if x['index'] == '72')
        S.api_set({'table': 'classes', 'row': r, 'field': 'base_str', 'value': '15'}, {})
        g = next(i for i, x in enumerate(p.table('units_generic').rows) if x['index'] == '69')
        S.api_set({'table': 'units_generic', 'row': g, 'field': 'class', 'value': '72'}, {})
        expect.append(('new class 72 Raider, Str base 15', lambda d: [(x['_name'], x['base_str']) for x in _csv(d, 'classes.csv')
                                                                    if x['index'] == '72'] == [('Raider', '15')]))
        expect.append(('unit 69 in class 72', lambda d: [x['class'] for x in _csv(d, 'units_generic.csv') if x['index'] == '69'] == ['72']))
        expect.append(('class 72 named Raider', lambda d: any(x['kind'] == 'class' and x['id'] == '72' and x['name'] == 'Raider'
                                                          for x in _csv(d, 'names.csv'))))
    check('edit: a new class', e_newclass)

    # a new chapter: a copy of chapter 8 played after chapter 6, with its own deploy list for the enemy army
    def e_newchapter():
        r = S.api_newchapter({'name': 'The New Road', 'after': 6, 'like': 8}, {})
        assert r['ch'] == 12 and r['lists'], r
        import fe4chaptitle as CT                           # its own title card (chapter 9's title as the picture)
        sheet, mp = CT.read(S.rom_data())
        S.api_chaptitle_set({'ch': 12, 'text': 'The New Road', 'px': CT.picture(sheet, mp, 9, (3, 4, 5))}, {})
        # its own copy of the opening scene, with its first line changed; chapter 8 keeps the game's
        own = S.api_ownscene({'ch': 12, 'scene': S._opening_scene(12)}, {})
        d = p.dialogue()
        k = next(k for k in S.story_index()['scenes'][own['scene']]['messages'] if 'Curses' in d.text.get(k, ''))
        S.api_msg({'key': k, 'text': d.text[k].replace('Nngh... Curses!', 'So this is the new road...')}, {})
        expect.append(('chapter 12 has its own opening line, chapter 8 the game\'s', lambda d: 'So this is the new road...' in
                       open(os.path.join(d, 'events', 'dialogue.txt'), encoding='utf-8').read() and 'Nngh... Curses!' in
                       open(os.path.join(d, 'events', 'dialogue.txt'), encoding='utf-8').read()))
        expect.append(('new chapter 12 after 6, like 8', lambda d: [(x['chapter'], x['after'], x['like']) for x in
                                                                     _csv(d, 'new_chapters.csv')] == [('12', '6', '8')]))
        # map tiles of its own: tile 5 drawn mirrored, tile 7 made a forest (chapter 8 keeps the game's)
        try:
            S.api_tiledraw({'ch': 12, 'k': 5, 'png': ''}, {})
            raise AssertionError('a new chapter sharing its template\'s tiles took a drawing')
        except ValueError:
            pass
        S.api_owntiles({'ch': 12, 'own': True}, {})
        import base64
        import fe4maptiles as MTx
        from fe4gfx import png as png_
        rgba = MTx.ChapterGfx(S.rom_data(), 8).metatile_rgba(5)
        S.api_tiledraw({'ch': 12, 'k': 5, 'png': base64.b64encode(
            png_(16, 16, [b''.join(bytes(px) for px in reversed(r_)) for r_ in rgba])).decode()}, {})
        S.api_set({'table': 'map_terrain', 'row': S.terrain_row(p.table('map_terrain'), 12, 7),
                   'field': 'terrain', 'value': '9'}, {})
        assert S.new_chapter_info(12)['ownTiles'] and S.chapter_terrain(12)[7] == 9 != S.chapter_terrain(8)[7]
    check('edit: a new chapter', e_newchapter)

    # a second new chapter with its own opening, deleted again: its scene goes back to the spare ones
    def e_newchapter_delete():
        spare0, keys0 = len(S.spare_scenes()), {k for k in p.dialogue().text if k.startswith('N')}
        armies0, ai0 = [dict(r) for r in p.table('armies').rows], list(p.evt(S.AI).lines)
        terr0 = len(p.table('map_terrain').rows)
        r = S.api_newchapter({'name': 'Gone Again', 'after': 7, 'like': 9}, {})
        own = S.api_ownscene({'ch': r['ch'], 'scene': S._opening_scene(r['ch'])}, {})
        S.api_owntiles({'ch': r['ch'], 'own': True}, {})
        assert len(p.table('map_terrain').rows) == terr0 + 1024 and S.terrain_row(p.table('map_terrain'), r['ch']) == terr0
        assert len(S.spare_scenes()) == spare0 - 1 and own['scene'] not in S.spare_scenes()
        assert {k for k in p.dialogue().text if k.startswith('N')} > keys0
        S.api_newchapter({'delete': r['ch']}, {})
        assert len(S.spare_scenes()) == spare0 and own['scene'] in S.spare_scenes(), 'scene not given back'
        assert {k for k in p.dialogue().text if k.startswith('N')} == keys0, 'its messages are still there'
        assert len(p.table('map_terrain').rows) == terr0, 'its terrain rows are still there'
        assert [dict(r) for r in p.table('armies').rows] == armies0, 'its armies are still there'
        assert list(p.evt(S.AI).lines) == ai0, 'its AI programs are still there'
        assert not [x for x in S.project_check() if x['area'] == 'Dialogue'], 'Check my hack warns about copied messages'
        # an army added to chapter 8 after a new chapter's armies moves down when that chapter goes
        r = S.api_newchapter({'name': 'Gone Again', 'after': 7, 'like': 9}, {})
        first = len(p.table('armies').rows) - 5          # chapter 9 has five armies
        na = S.api_newarmy({'ch': 8, 'like': 46}, {})
        assert na['army'] == first + 5 and S._chapter_slots(8)[na['slot']] == na['army']
        assert any(l.startswith('== army %d orders 1 ' % na['army']) for l in p.evt(S.AI).lines), 'own programs'
        S.api_newchapter({'delete': r['ch']}, {})
        assert S._chapter_slots(8)[na['slot']] == first, S._chapter_slots(8)
        assert [x['army'] for x in p.table('armies').rows][-1] == str(first)
        assert any(l.startswith('== army %d orders 1 ' % first) for l in p.evt(S.AI).lines), 'programs renamed'
        S.api_undo({}, {})                               # the delete
        S.api_undo({}, {})                               # the army
        S.api_undo({}, {})                               # the chapter
        assert [dict(r) for r in p.table('armies').rows] == armies0 and list(p.evt(S.AI).lines) == ai0, 'undo'
    check('edit: deleting a new chapter gives back its scenes, messages and armies', e_newchapter_delete)

    # map unit: add a new enemy
    def e_mapunit():
        r = S.api_mapunit({'op': 'add', 'ch': 0, 'x': 50, 'y': 12, 'list': 0, 'slot': 1, 'orders': 1,
                           'generic': {'class': 2, 'level': 7, 'items': [3], 'name_id': 65}}, {})
        row = p.table('deploy').rows[r['rows'][0]]
        expect.append(('new enemy at 50,12', lambda d: any(x['x'] == '50' and x['y'] == '12' and x['index'].startswith('0.')
                                                            for x in _csv(d, 'deploy.csv'))))
        return row
    check('edit: add a map unit', e_mapunit)

    # win condition: rout, then boss, then turn (last one stays)
    def e_win():
        w = S.api_wincond({}, q(ch=1))
        line = w['endings'][0]['line']
        S.api_wincond({'ch': 1, 'line': line, 'kind': 'rout', 'slots': [w['armies'][0]['slot']]}, {})
        w2 = S.api_wincond({}, q(ch=1))
        assert w2['endings'][0]['kind'] == 'rout', w2['endings'][0]
        people = [x for x in w2['people'] if not x['shared']]
        S.api_wincond({'ch': 1, 'line': line, 'kind': 'boss', 'unit': people[0]['id']}, {})
        w3 = S.api_wincond({}, q(ch=1))
        assert w3['endings'][0]['kind'] == 'boss', w3['endings'][0]
        S.api_wincond({'ch': 3, 'line': S.api_wincond({}, q(ch=3))['endings'][0]['line'], 'kind': 'rout',
                       'slots': [S.api_wincond({}, q(ch=3))['armies'][0]['slot']]}, {})
        expect.append(('ch1 boss ending', lambda d: _evt_has(d, 1, '1A ')))
        expect.append(('ch3 rout ending', lambda d: _evt_has(d, 3, '03 ')))
    check('edit: win conditions (rout, boss)', e_win)

    # arrival: join + enemy, several triggers
    def e_arrival():
        finn = next(x['id'] for x in S.api_people({}, {})['people'] if x.get('name') == 'Finn')
        S.api_arrival({'ch': 0, 'unit': finn, 'side': 'join', 'x': 40, 'y': 12, 'entrance': 'walk', 'fx': 63, 'fy': 12,
                       'when': {'kind': 'turn', 'turn': 2},
                       'talk': {'a': finn, 'b': 1, 'lines': [{'who': 'a', 'text': 'Hello.'}, {'who': 'b', 'text': 'Welcome.'}]}}, {})
        S.api_arrival({'ch': 0, 'unit': 69, 'side': 'other', 'slot': 1, 'orders': 1, 'x': 30, 'y': 10, 'entrance': 'appear',
                       'when': {'kind': 'area', 'unit': 1, 'x1': 30, 'y1': 5, 'x2': 40, 'y2': 15}}, {})
        S.api_arrival({'ch': 0, 'unit': 69, 'side': 'other', 'slot': 1, 'orders': 1, 'x': 31, 'y': 10, 'fx': 25, 'fy': 10,
                       'when': {'kind': 'opening'}}, {})
        S.api_arrival({'ch': 0, 'unit': 69, 'side': 'other', 'slot': 1, 'orders': 1, 'x': 32, 'y': 10, 'fx': 25, 'fy': 11,
                       'when': {'kind': 'seize', 'loc': 1, 'by': 0}}, {})
        expect.append(('arrival scenes in the Prologue', lambda d: _evt_has(d, 0, '0B ') and _evt_has(d, 0, '01 ')))
    check('edit: arrivals (turn, area, opening, castle taken)', e_arrival)

    def e_newevent():
        S.api_newevent({'ch': 0, 'kind': 'talk', 'a': 1, 'b': 2, 'line1': 'Test line.', 'line2': 'Reply.'}, {})
    check('edit: new talk event', e_newevent)

    def e_title():
        S.api_chaptitle_set({'ch': 0, 'title': 'The Test'}, {}) if 'digits' not in S.api_chaptitle.__doc__ else None
    # chapter titles need a browser-drawn picture; covered by the page test

    def e_castleless():
        tb = p.table('armies')
        i = next(i for i, r in enumerate(tb.rows) if r.get('army') == '0')
        S.api_set({'table': 'armies', 'row': i, 'field': 'castles', 'value': ''}, {})
        expect.append(('army 0 has no castles', lambda d: _csv(d, 'armies.csv')[i]['castles'] == ''))
    check('edit: castle-less Prologue', e_castleless)

    def e_lose():
        S.api_losecond({'ch': 0, 'kind': 'death', 'unit': 6, 'text': 'Quan has fallen...\nWe cannot go on.'}, {})
        S.api_losecond({'ch': 0, 'kind': 'castle', 'loc': 1}, {})
        rules = S.api_losecond({}, q(ch=0))['rules']
        assert sorted(r['kind'] for r in rules) == ['castle', 'death'], rules
        expect.append(('lose if Quan is defeated', lambda d: _evt_has(d, 0, '1A FF 06 00 FF FF')))
        expect.append(('lose scenes end the game', lambda d: '45 81 ED 80' in open(os.path.join(d, 'events', 'scenes.evt')).read()))
    check('edit: lose conditions (someone defeated, a castle taken)', e_lose)

    def e_check():
        r = S.api_check({}, {})
        texts = [f['text'] for f in r['findings']]
        assert any("can't use" in t for t in texts), texts      # the soldier added above (class 2, item 3)
    check('edit: Check my hack finds the added soldier\'s unusable weapon', e_check)

    def e_timeline():
        T = S.api_timeline({}, q(ch=0))
        beats = [b['text'] for e in T['turns'] for b in e['beats']] + [b['text'] for b in T['opening']]
        assert any('joins your army' in t for t in beats), beats[:5]            # Finn's arrival at turn 2
        assert any(e.get('loses') for sec in T['when'].values() for e in sec), 'lose rules not marked'
        assert len(T['loses']) >= 4, T['loses']
    check('edit: the timeline shows arrivals and lose rules', e_timeline)

    def e_narration():
        T = S.api_timeline({}, q(ch=1))
        assert len(T['narration']) >= 3, T['narration']
        k = T['narration'][0]['key']
        d = S.project().dialogue()
        S.api_msg({'key': k, 'text': d.text[k].replace('Sigurd', 'Sigurd the Test', 1)}, {})
        expect.append(('chapter 1 narration edited', lambda dd: 'Sigurd the Test' in open(os.path.join(dd, 'events', 'dialogue.txt'), encoding='utf-8').read()))
    check('edit: world map narration text', e_narration)

    def e_caption():
        C = S.api_captions({}, {})
        assert len(C['captions']) == 13, len(C['captions'])
        px = ['0'] * 4096
        for y in range(4, 12):                       # a bar in the middle of the strip
            for x in range(96, 160):
                px[y * 256 + x] = 'f'
        S.api_captions({'i': 4, 'text': 'A test caption', 'px': ''.join(px)}, {})
        captions_px.append(''.join(px))
    captions_px = []
    check('edit: an opening caption', e_caption)

    def e_story(key):
        import base64
        import fe4story
        import fe4gfx
        sc = fe4story.BY_KEY[key]
        lay = fe4story.read_scene(open(rom, 'rb').read(), sc)
        png = fe4story.png(lay, 1, sc)
        w, h, px = fe4gfx.read_png(png)
        rows = []
        for y in range(h):                      # a red box near the middle, the rest as the game has it
            r = bytearray()
            for x in range(w):
                c = px[y * w + x]
                r += bytes((200, 30, 30, 255) if 96 <= x < 160 and 96 <= y < 144 else c)
            rows.append(bytes(r))
        data = fe4gfx.png(w, h, rows)
        res = S.api_storypics({'key': key, 'png': base64.b64encode(data).decode()}, {})
        story[key] = fe4story.converted(proj, key, data)[0]
        assert res['note']['tiles'] <= sc['limit'], res['note']
    story = {}
    for key in ('tower', 'tower_clouds', 'seal', 'sky'):
        check(f'edit: an opening story picture ({key})', lambda key=key: e_story(key))

    def e_openings():
        import base64
        import fe4gfx
        import fe4opening
        def pngb(w, h, f):
            rows = [bytes(b for x in range(w) for b in f(x, y)) for y in range(h)]
            return base64.b64encode(fe4gfx.png(w, h, rows)).decode()
        cap = ''.join('3' if 100 <= x < 156 and 4 <= y < 12 else '0' for y in range(16) for x in range(256))
        scene = {'id': 'st1', 'seconds': 3, 'song': 1, 'fade_in': 0.5, 'fade_out': 0.5,
                 'layers': [{'size': [512, 256], 'from': [0, 0], 'to': [256, 0]}, {'size': [256, 256], 'from': [0, 0], 'drift': [10, 0]}],
                 'captions': [{'text': 'test', 'px': cap, 'start': 0.5, 'end': 2.5}],
                 'sprites': [{'frame': [32, 32], 'frames': 2, 'fps': 4, 'from': [10, 10], 'to': [100, 50], 'start': 0, 'end': 3}]}
        data = {'intro': {'mode': 'custom', 'scenes': [scene]},
                'newgame': {'mode': 'custom', 'chronology': 'skip', 'scenes': [dict(scene, id='st2')]}}
        S.api_openings({'data': data}, {})
        for sid in ('st1', 'st2'):
            S.api_openingpic({'id': sid, 'slot': 'l0', 'png': pngb(512, 256, lambda x, y: ((x * 7) % 256, (y * 5) % 256, (x ^ y) % 256, 255))}, {})
            S.api_openingpic({'id': sid, 'slot': 'l1', 'png': pngb(256, 256, lambda x, y: (255, 255, 255, 255) if (x // 32 + y // 32) % 2 else (0, 0, 0, 0))}, {})
            r = S.api_openingpic({'id': sid, 'slot': 's0', 'png': pngb(64, 32, lambda x, y: (255, 200 if x < 32 else 50, 0, 255) if abs(x % 32 - 16) + abs(y - 16) < 12 else (0, 0, 0, 0))}, {})
        n = S.api_openings({}, {})['notes']['st1']
        assert n['layers'][0]['tiles'] <= 768 and n['layers'][1]['colour_limit'] == 45 and n['sprites']['pieces'] >= 2, n
    check('edit: custom openings (intro and new game)', e_openings)

    def e_undo_redo():
        n = len(p.table('deploy').rows)
        S.api_mapunit({'op': 'add', 'ch': 0, 'x': 51, 'y': 13, 'list': 0, 'slot': 1, 'orders': 1, 'char_id': 69}, {})
        assert len(p.table('deploy').rows) == n + 1
        S.api_undo({}, {})
        assert len(p.table('deploy').rows) == n, 'undo'
        S.api_redo({}, {})
        assert len(p.table('deploy').rows) == n + 1, 'redo'
        S.api_undo({}, {})
    check('edit: undo and redo', e_undo_redo)

    check('edits: save', lambda: S.api_save({}, {}))
    check('edits: build', lambda: hack('build', rom, proj, out))
    back = os.path.join(work, 't_back')

    def reextract():
        shutil.rmtree(back, ignore_errors=True)
        hack('extract', out, back)
    check('edits: re-extract the built ROM', reextract)
    for desc, fn in expect:
        check(f'kept: {desc}', lambda fn=fn: _assert(fn(back)))

    def caption_kept():
        import fe4captions
        rom2 = open(out, 'rb').read()
        pics = fe4captions.read(rom2)
        got = ''.join('%x' % v for v in pics[4])
        assert got == captions_px[0], 'caption 5 differs in the built ROM'
        o = fe4captions._fo(fe4captions.SCROLLS) + 4
        assert rom2[o] == fe4captions.CENTRED, rom2[o]
    if captions_px:
        check('kept: caption 5 in the built ROM, centred', caption_kept)

    def story_kept(key):
        import fe4story
        import fe4lz
        rom2 = open(out, 'rb').read()
        sc = fe4story.BY_KEY[key]
        want = story[key]
        tiles = fe4lz.decompress(rom2, fe4story._ptr(rom2, sc['tiles'][1][0]))
        assert tiles[:len(want['tiles'])] == want['tiles'], f'the {key} tiles differ in the built ROM'
        for part in ('tiles', 'map'):
            got = {fe4story._ptr(rom2, ref) for ref in sc[part][1]}
            assert len(got) == 1 and sc[part][0] not in got, f'the {key} {part} references: {got}'
        built = fe4story.read_scene(rom2, sc)
        assert fe4story.render(built, sc) == fe4story.render({**want, 'pals': {**built['pals'], **want['pals']}}, sc), \
            f'the {key} picture draws differently from the built ROM'
    for key in story:
        check(f'kept: the {key} picture in the built ROM', lambda key=key: story_kept(key))

    def openings_kept():
        import fe4player as PL
        from dis65816 import snes_to_file as fo
        rom2 = open(out, 'rb').read()
        o = fo(PL.STEP_TABLE) + 3 * PL.STEP
        step = rom2[o] | rom2[o + 1] << 8 | rom2[o + 2] << 16
        assert step >> 16 in range(0x30, 0x3E), 'the player step is not in the ROM'
        h = fo(PL.INTRO_HOOK)
        assert rom2[h] == 0x5C, 'the intro does not jump to the player'
        t = fo(0x8DFC56)
        a = 0x8D0000 | rom2[t] | rom2[t + 1] << 8
        assert rom2[fo(a)] == 0x45, 'the new game does not start the player'
        assert rom2[fo(0x91D89D)] == 0x22, 'the chronology is not skipped'
        assert rom2[fo(PL.MAIN_STUB)] == 0x22, 'no main-loop hook'
    check('kept: the custom openings in the built ROM', openings_kept)

    def newclass_kept():
        import fe4newclass as NC
        from cpu65816 import CPU
        from dis65816 import snes_to_file
        rom2 = open(out, 'rb').read()
        assert NC.class_count(rom2) == 73, NC.class_count(rom2)
        c = CPU(rom2)                                    # the game's own class lookup ($87:A49D -> $057A)
        c.P, c.A, c.DB = 0x04, 72, 0x87
        c.call(0x87A49D, long=True)
        rec = 0x830000 | c.r16(0x057A)
        assert rom2[snes_to_file(rec) + 2] == 15, 'class 72 Str base'
        base, rows = NC.battle_table(rom2)
        looks = [rom2[snes_to_file(base) + 8 * k:snes_to_file(base) + 8 * k + 8] for k in range(rows)]
        assert [x[1:] for x in looks if x[0] == 72] == [x[1:] for x in looks if x[0] == 38], 'battle looks'
        assert rom2[snes_to_file(NC.kind_table(rom2)) + 72] == rom2[snes_to_file(NC.kind_table(rom2)) + 38]
        import fe4names
        assert fe4names.current_name(rom2, 576 + 72) == 'Raider'
    check('kept: the new class in the built ROM (the game\'s lookup, battle looks, kind, name)', newclass_kept)

    def newchapter_kept():
        import fe4newchapter as NCH
        import fe4events as EV
        import fe4maps as MP
        NCH.LIKE.clear()
        rom2 = open(out, 'rb').read()
        assert NCH.order(rom2) == [0, 1, 2, 3, 4, 5, 6, 12, 7, 8, 9, 10, 11], NCH.order(rom2)
        scr = {ch: dict(s) for ch, _, s in EV.Ctx(rom2).chapter_scripts()}
        assert scr[12]['init'] != scr[8]['init'], 'chapter 12 has its own scripts'
        assert MP.header(rom2, 12)['file'] != MP.header(rom2, 8)['file'], 'chapter 12 has its own map header'
        import fe4maptiles as MTx                        # its own tiles: tile 5 mirrored, tile 7 a forest
        g12, g8, g0 = MTx.ChapterGfx(rom2, 12), MTx.ChapterGfx(rom2, 8), MTx.ChapterGfx(open(rom, "rb").read() if isinstance(rom, str) else bytes(rom), 8)
        m5 = [list(reversed(r_)) for r_ in g0.metatile_rgba(5)]
        assert g12.metatile_rgba(5) == m5 != g0.metatile_rgba(5) and g8.metatile_rgba(5) == g0.metatile_rgba(5), 'own tile 5'
        assert g12.terrain[7] == 9 and g8.terrain[7] == g0.terrain[7] != 9, 'own terrain'
        assert MP.load_map(rom2, 12) == MP.load_map(rom2, 8), 'chapter 12 starts as chapter 8\'s map'
        import fe4locations as LOC                       # its own castles and villages, copies of chapter 8's
        r8 = [(q, bytes(rom2[q:q + min(n, 6)])) for c, q, n in LOC.records(rom2) if c == 8]     # +6 = its own stock list
        r12 = [(q, bytes(rom2[q:q + min(n, 6)])) for c, q, n in LOC.records(rom2) if c == 12]
        assert [b for _, b in r8] == [b for _, b in r12] and not {q for q, _ in r8} & {q for q, _ in r12}, 'own sites'
        import fe4armies as AR                           # its own armies: copies of chapter 8's, AI programs too
        sets = {}
        for a, uses in AR.slot_assignments(rom2).items():
            for c_, s_ in uses:
                sets.setdefault(c_, {})[s_] = a
        assert sorted(sets[12]) == sorted(sets[8]) and all(a >= AR.ARMY_COUNT for a in sets[12].values()), sets[12]

        def shape(start):                                # a program with its jumps as positions, not addresses
            w = AR.ai_walk(rom2, start)
            pos = {a: i for i, a in enumerate(sorted(w))}
            out_ = []
            for a in sorted(w):
                b = bytearray(w[a])
                for p_, _ in AR.jumps_ai(b):
                    b[p_:p_ + 2] = pos[(a & 0xFF0000) | b[p_] | b[p_ + 1] << 8].to_bytes(2, 'little')
                out_.append(bytes(b))
            return out_
        for s_, a in sets[12].items():
            mine, theirs = AR.army(rom2, a), AR.army(rom2, sets[8][s_])
            assert (mine['name'], mine['castles']) == (theirs['name'], theirs['castles']), (a, mine, theirs)
            mo, to = mine['orders'] or [], theirs['orders'] or []
            assert len(mo) == len(to) and not set(mo) & set(to), ('own programs', a)
            assert all(shape(x) == shape(y) for x, y in zip(mo, to)), ('programs copied', a)
        assert LOC.arena_lists(rom2, 12) == LOC.arena_lists(rom2, 8), 'arena copied'
        _, i8 = LOC.info_block(rom2, 8)
        _, i12 = LOC.info_block(rom2, 12)
        assert rom2[i8 + 4:i8 + 6] != rom2[i12 + 4:i12 + 6], 'own arena'
        from dis65816 import snes_to_file as fo_
        assert rom2[fo_(0x86821F)] == 0x5C, 'event flags: the template\'s are the new chapter\'s'
        from cpu65816 import CPU
        import fe4chaptitle as CT
        c = CPU(rom2)                                    # the save screen's name, through the game's routine
        c.P, c.A, c.DB = 0x04, 12, 0x80
        c.call(0x91AB91, long=True)
        txt = bytes(c.wram[0x8B88:0x8BB8])
        assert CT.decode(txt[1:txt.find(b'\x01')]) == 'The New Road', txt
        c = CPU(rom2)                                    # the save slots' title for a new chapter (title screen)
        c.P, c.A, c.DB = 0x04, 12, 0x91
        c.call(0x91ACE2, long=True)
        p = c.r16(0x24) | c.wram[0x26] << 16
        from dis65816 import snes_to_file as fo
        slot = rom2[fo(p):fo(p) + 32]
        assert CT.decode(slot[1:slot.find(b'\x01')]) == 'The New Road', slot
        o = fo(0x80F3DD)                                 # the title card's layout map: chapter 12 has its own
        h = int.from_bytes(rom2[o + 1:o + 4], 'little')
        assert rom2[o] == 0x22, 'layout map hook'
        tbl = int.from_bytes(rom2[fo(h) + 11:fo(h) + 14], 'little') - 1
        ents = [int.from_bytes(rom2[fo(tbl) + 4 * k:fo(tbl) + 4 * k + 3], 'little') for k in range(13)]
        assert ents[12] != ents[8] and len(set(ents[:12])) == 1, [hex(e) for e in ents]
    check('kept: the new chapter in the built ROM (order, own scripts, map header, name, title card)', newchapter_kept)

    def rebuild_same():
        out2 = os.path.join(work, 'edit2.smc')
        hack('build', rom, proj, out2)
        if open(out, 'rb').read() != open(out2, 'rb').read():
            raise AssertionError('building twice gave different ROMs')
    check('edits: building again gives the same ROM', rebuild_same)
    return out


def _assert(v):
    if not v:
        raise AssertionError('not found')


def _csv(d, name):
    import csv
    with open(os.path.join(d, name), encoding='utf-8', newline='') as f:
        return list(csv.DictReader(f))


def _evt_has(d, ch, hexstart):
    ev = os.path.join(d, 'events')
    for f in os.listdir(ev):
        if f.startswith('ch%02d' % ch) and f.endswith('.evt'):
            for line in open(os.path.join(ev, f), encoding='utf-8'):
                h = line.split(';', 1)[0].split(':', 1)
                if len(h) == 2 and h[1].strip().startswith(hexstart):
                    return True
    return False


def changes(rom, work):
    """My changes and versions (2.1): a copy of the clean project, edited, compared with the clean one."""
    import fe4changes
    from fe4project import Project
    clean = os.path.join(work, 't_clean')
    proj = os.path.join(work, 't_changes')
    shutil.rmtree(proj, ignore_errors=True)
    shutil.copytree(clean, proj)
    p = Project(proj)

    def none_yet():
        g = fe4changes.compare(p, clean)
        assert g == [], g
    check('changes: a fresh project changes nothing', none_yet)

    def edit_and_list():
        p.set_many([('units_playable', 0, 'str', '12'), ('classes', 2, 'g_hp', '99')])
        p.paint(1, [(0, 5), (1, 5)])
        d = p.dialogue()
        key = d.order[3]
        p.set_message(key, 'Hello.{01}')
        name = next(f for f in p.evt_files() if f.startswith('ch01_'))
        f = p.evt(name)
        i = next(i for i, ln in enumerate(f.lines) if ln.split(':', 1)[-1].strip().startswith('02 01 00 00'))
        hexs = ' '.join(f.lines[i].split(':', 1)[1].split(';')[0].split())
        p.set_command(name, i, hexs[:-5] + ' 07 00', 'changed')
        p.save()
        g = fe4changes.compare(p, clean)
        ids = sorted(it['id'] for x in g for it in x['items'])
        want = sorted(['cell:units_playable:0:0', 'cell:classes:2:2', 'map:1', f'msg:{key}', f'evt:events/{name}'])
        assert ids == want, ids
        return name, key
    r = check('changes: edits are listed by page', edit_and_list)

    def comments_only():
        name = r[0]
        f = p.evt(name)
        i = next(i for i, ln in enumerate(f.lines) if ';' in ln and fe4changes._evt_keys([ln]))
        p.edit([('evt', name, i, f.lines[i], f.lines[i].split(';')[0] + '; another comment')])
        assert len([1 for x in fe4changes.compare(p, clean) for it in x['items'] if it['id'].startswith('evt:')]) == 1
    if r:
        check('changes: event comments alone are no change', comments_only)

    def undo_each():
        g = fe4changes.compare(p, clean)
        for x in g:
            for it in x['items']:
                assert it['undo'], it
                fe4changes.undo_item(p, clean, it['id'])
        assert fe4changes.compare(p, clean) == []
        p.undo()                                   # Ctrl+Z brings the last one back
        assert len([1 for x in fe4changes.compare(p, clean) for it in x['items']]) == 1
        p.redo()
        p.save()
    if r:
        check('changes: each can be undone, and Ctrl+Z brings it back', undo_each)

    def inserted_row():
        t = p.table('talks')
        row = dict(t.rows[0])
        p.edit([('rows', 'talks', 0, [], [row])])           # a row inserted at the top shifts all the others
        items = [it for x in fe4changes.compare(p, clean) for it in x['items'] if 'talks' in it['id']]
        assert [it['id'] for it in items] == ['row:talks:0'], [it['id'] for it in items]
        p.undo()
    if r:
        check('changes: an inserted row is one change, not a shifted table', inserted_row)

    def versions():
        v = fe4changes.versions(proj)
        assert v, 'no version kept'
        first = v[-1]['id']
        p.set_many([('classes', 3, 'g_hp', '5')])
        p.save()
        n = fe4changes.restore(proj, first)
        assert n >= 1, n
        q = Project(proj)
        assert fe4changes.compare(q, clean) == [], 'not back to the start'
        back = fe4changes.versions(proj)[0]
        assert back['restore']
        fe4changes.restore(proj, back['id'])
        q = Project(proj)
        assert q.table('classes').rows[3]['g_hp'] == '5'
    check('versions: saving keeps them; going back and forth works', versions)

    def cond_names():
        import fe4events as E
        for op in (0x05, 0x07, 0x0E, 0x0F):
            assert '?' not in E.EV_NAMES[op] and not E.EV_NAMES[op].endswith(('_05', '_07')), E.EV_NAMES[op]
    check('events: every condition the game uses has a name', cond_names)


def main():
    rom, work = sys.argv[1], sys.argv[2]
    phases = sys.argv[3:] or ['page_scripts', 'roundtrip', 'reads', 'edits', 'changes']
    os.makedirs(work, exist_ok=True)
    os.environ.setdefault('HOME', work)
    t = time.time()
    for ph in phases:
        print(f'--- {ph}')
        globals()[ph](rom, work)
    print(f'--- {COUNT[0]} checks, {len(FAILS)} failed, {time.time() - t:.0f}s')
    for f in FAILS:
        print('  failed:', f)
    sys.exit(len(FAILS))


if __name__ == '__main__':
    main()
