"""My changes (editor 2.1): what a project changes from the game, and the project's saved versions.

The game as it comes is a project read fresh from the ROM by this kit ("the original"), kept once per
ROM and kit version next to the settings file. A project is compared with it file by file:
tables cell by cell (columns starting with _ are worked out from others, so they're skipped),
maps tile by tile, event files line by line, dialogue message by message, other files byte by byte.

Versions: before a save overwrites a file, the file as it was goes into <project>/.history/<time>/.
A new version folder starts when the last one is more than VERSION_GAP seconds old; within it only
a file's first copy is kept, so each folder holds the project as it was when the folder started.
"""
import csv
import difflib
import json
import os
import re
import shutil
import threading
import time

HISTORY = '.history'
VERSION_GAP = 300           # seconds between version folders
KEEP_VERSIONS = 40
SKIP_DIRS = {HISTORY, '.cache', '__pycache__'}

_lock = threading.Lock()
_building = {}              # original folder -> error text or None while building


# ---------------------------------------------------------------- the original game
def original_dir(settings_dir, sha, version):
    return os.path.join(settings_dir, f'original_{sha[:12]}_{version}')


def original_status(path):
    """'ready' | 'building' | 'failed: ...' | 'missing'."""
    if os.path.exists(os.path.join(path, '.done')):
        return 'ready'
    with _lock:
        if path in _building:
            return 'building' if _building[path] is None else 'failed: ' + _building[path]
    return 'missing'


def build_original(rom_path, path):
    """Read the ROM into the original project in the background (about 15 s)."""
    with _lock:
        if path in _building and _building[path] is None:
            return
        _building[path] = None

    def go():
        import contextlib
        import io
        import fe4hack
        tmp = path + '.tmp'
        try:
            shutil.rmtree(tmp, ignore_errors=True)
            with contextlib.redirect_stdout(io.StringIO()):
                fe4hack.extract(rom_path, tmp)
            shutil.rmtree(path, ignore_errors=True)
            os.replace(tmp, path)
            open(os.path.join(path, '.done'), 'w').close()
            with _lock:
                _building.pop(path, None)
        except Exception as e:          # noqa: BLE001
            with _lock:
                _building[path] = str(e) or type(e).__name__
    threading.Thread(target=go, daemon=True).start()


# ---------------------------------------------------------------- comparing
def _files(root):
    out = set()
    for d, dirs, files in os.walk(root):
        dirs[:] = [x for x in dirs if x not in SKIP_DIRS and not x.startswith('.')]
        for f in files:
            if f.startswith('.') or f.endswith('.tmp'):
                continue
            out.add(os.path.relpath(os.path.join(d, f), root).replace(os.sep, '/'))
    return out


def _csv(path):
    with open(path, newline='', encoding='utf-8') as f:
        rd = csv.DictReader(f)
        return list(rd.fieldnames or []), [dict(r) for r in rd]


def _map_words(path):
    words = []
    with open(path, newline='') as f:
        for row in csv.reader(f):
            words += [int(v, 0) for v in row if v.strip()]
    return words


def _text_lines(path):
    with open(path, encoding='utf-8') as f:
        return f.read().split('\n')


def _evt_keys(lines):
    """[(what the line says to the game, line number)] for an event file's lines, comments left out."""
    import fe4project
    out = []
    for i, line in enumerate(lines):
        t = line.strip()
        if not t or t.startswith(';'):
            continue
        m = fe4project.EVT_LINE.match(line)
        out.append(((m.group(2).upper() + ' ' + ' '.join(m.group(4).upper().split())) if m else t.split(';')[0].strip(), i))
    return out


def _dialogue(path):
    import fe4project
    return fe4project.Dialogue(path)


STAT = {'hp': 'HP', 'str': 'Strength', 'mag': 'Magic', 'skl': 'Skill', 'spd': 'Speed', 'def': 'Defense',
        'res': 'Resistance', 'lck': 'Luck'}
FIELD_WORDS = {'mt': 'Might', 'hit': 'Hit', 'wt': 'Weight', 'min_range': 'Shortest range', 'max_range': 'Longest range',
               'move': 'Move', 'level': 'Level', 'class': 'Class', 'gold_x1000': 'Gold (thousands)',
               'item1': 'Item 1', 'item2': 'Item 2', 'item3': 'Item 3', 'holy_blood': 'Holy blood',
               'skills': 'Skills', 'portrait': 'Portrait', 'uses': 'Uses', 'price': 'Price', 'rank': 'Rank',
               'char_id': 'Character ID', 'name_id': 'Name ID', 'slot': 'Army slot', 'x': 'x', 'y': 'y',
               'gender': 'Gender', 'authority': 'Leadership stars', 'heir': 'Heir', 'song': 'Song', 'name': 'Name',
               'description': 'Description', 'members': 'Members', 'castles': 'Castles', 'melee': 'Close fighter',
               'ranged': 'Ranged fighter', 'growth': 'Growth', 'start': 'Starting love', 'shop': 'Shop',
               'gold': 'Gold', 'sprite': 'Sprite', 'anim': 'Animation', 'body': 'Body graphics', 'palette': 'Palette'}


def field_label(f):
    if f in FIELD_WORDS:
        return FIELD_WORDS[f]
    if f.startswith('g_') and f[2:] in STAT:
        return STAT[f[2:]] + ' growth'
    if f.startswith('base_') and f[5:] in STAT:
        return 'Base ' + STAT[f[5:]].lower()
    if f.startswith('rank_'):
        return f[5:].capitalize() + ' rank'
    if f in STAT:
        return STAT[f]
    return f.replace('_', ' ').capitalize()


# table -> (page, what one row is)
TABLE_PAGE = {
    'units_playable': ('characters', 'Characters'), 'units_npc': ('characters', 'Other characters'),
    'units_children': ('characters', 'Children'), 'units_generic': ('characters', 'Generic units'),
    'names': ('characters', 'Names'), 'classes': ('classes', 'Classes'), 'skills': ('skills', 'Skills'),
    'items': ('items', 'Items'), 'rings': ('items', 'Rings'), 'item_instances': ('items', 'Item copies'),
    'locations': ('items', 'Castles and villages'), 'arena': ('items', 'Arena'),
    'lovers': ('love', 'Love'), 'gen2_rules': ('love', 'Children rules'), 'talks': ('events', 'Talks'),
    'armies': ('armies', 'Armies'), 'deploy': ('maps', 'Units on the maps'), 'map_sizes': ('maps', 'Map sizes'),
    'map_terrain': ('maps', 'Terrain'), 'music': ('music', 'Music'), 'music_bosses': ('music', 'Boss music'),
    'battle_anims': ('battle', 'Battle animations'), 'spells': ('battle', 'Spells'),
    'skill_anims': ('battle', 'Skill animations'), 'map_battle': ('battle', 'Map battles'),
    'map_spells': ('battle', 'Map spells'), 'map_palettes': ('battle', 'Map palettes'),
    'map_colour_words': ('battle', 'Map colours'), 'map_spell_block': ('battle', 'Map spells'),
    'map_sprites': ('sprites', 'Map sprites'),
}
HIDDEN_FIELDS = {'flag', 'flag_chapter', 'char_id', 'name_id', 'unk0', 'unk1', 'unk2', 'unk6', 'unk9', 'unk19', 'unk30', 'unk6'}
PAGE_TITLES = {'characters': 'Characters', 'classes': 'Classes', 'skills': 'Skills', 'items': 'Items, shops & villages',
               'love': 'Love & children', 'events': 'Events & dialogue', 'armies': 'Armies & AI', 'maps': 'Maps',
               'music': 'Music', 'battle': 'Battle animations', 'sprites': 'Map sprites', 'portraits': 'Portraits',
               'title': 'Title screen', 'openings': 'Openings', 'home': 'Other files'}
PAGE_ORDER = list(PAGE_TITLES)


def _title(page, what, label):
    return label if what == PAGE_TITLES.get(page) else f'{what}: {label}'


def _row_label(table, r, i):
    for k in ('_name', 'name', '_class_name', '_item_name', '_woman', '_from_name', '_class'):
        if r.get(k):
            extra = f" and {r['_man']}" if k == '_woman' and r.get('_man') else ''
            extra = f" to {r['_to_name']}" if k == '_from_name' and r.get('_to_name') else extra
            return r[k] + extra
    if table == 'locations':
        return f"Chapter {r.get('chapter')} {r.get('kind', 'place')} {r.get('index')}"
    return f'Row {i + 1}'


def _row_link(table, r, i):
    page = TABLE_PAGE.get(table, ('home', ''))[0]
    if table == 'units_generic':
        return {'page': 'maps'}
    if page == 'characters' and table.startswith('units_'):
        return {'page': page, 'group': table, 'row': i}
    if page == 'classes':
        return {'page': page, 'row': i}
    if table in ('items', 'rings'):
        return {'page': 'items', 'item': f'{table}:{i}'}
    if table == 'skills':
        return {'page': 'skills', 'id': int(r.get('id') or 0)}
    if table == 'deploy':
        return {'page': 'maps'}
    return {'page': page}


def _short(v, n=60):
    v = ' '.join(str(v).split())
    return v if len(v) <= n else v[:n - 1] + '…'


def _chapter_of(evt_name):
    import re
    m = re.match(r'ch(\d\d)_', evt_name)
    return int(m.group(1)) if m else None


def _plain_text(t):
    import re
    return re.sub(r'\{[^}]*\}', ' ', t).strip()


def compare(project, orig, value_words=None):
    """Every change the project makes, grouped by editor page:
    [{'page', 'title', 'items': [{'id', 'title', 'detail', 'link', 'undo'}]}].
    value_words(table, field, value) -> words for a value (or None)."""
    words = value_words or (lambda t, f, v: None)
    items = {}

    def add(page, it):
        items.setdefault(page, []).append(it)

    mine, theirs = _files(project.path), _files(orig)
    # tables
    for rel in sorted(mine & theirs):
        if '/' in rel or not rel.endswith('.csv'):
            continue
        name = rel[:-4]
        t = project.table(name)
        if t is None:
            continue
        ofields, orows = _csv(os.path.join(orig, rel))
        fields = [f for f in t.fields if f in ofields and not f.startswith('_')]
        page, what = TABLE_PAGE.get(name, ('home', name.replace('_', ' ').capitalize()))
        key = lambda r: tuple(r.get(f) or '' for f in fields)  # noqa: E731
        sm = difflib.SequenceMatcher(None, [key(r) for r in orows], [key(r) for r in t.rows], autojunk=False)
        pairs, added, removed = [], [], []
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == 'equal':
                continue
            n = min(i2 - i1, j2 - j1) if tag == 'replace' else 0
            pairs += [(i1 + k, j1 + k) for k in range(n)]
            added += list(range(j1 + n, j2))
            removed += list(range(i1 + n, i2))
        if name == 'deploy':                           # by deploy list: "3 added, 1 changed"
            lists = {}
            for oi, i in pairs:
                lists.setdefault(t.rows[i]['index'].split('.')[0], [0, 0, 0, t.rows[i]])[1] += 1
            for i in added:
                lists.setdefault(t.rows[i]['index'].split('.')[0], [0, 0, 0, t.rows[i]])[0] += 1
            for oi in removed:
                lists.setdefault(orows[oi]['index'].split('.')[0], [0, 0, 0, orows[oi]])[2] += 1
            for n, (a_, c_, r_, row) in sorted(lists.items(), key=lambda x: int(x[0]) if x[0].isdigit() else 0):
                bits = [f'{a_} added' if a_ else '', f'{c_} changed' if c_ else '', f'{r_} removed' if r_ else '']
                add(page, {'id': f'deploy:{n}', 'title': f"{row.get('_name') or 'Units'} (deploy list {n})",
                           'detail': ', '.join(b for b in bits if b), 'link': {'page': 'maps'}, 'undo': False})
            continue
        for oi, i in pairs:
            r, o = t.rows[i], orows[oi]
            diffs = [f for f in fields if (r.get(f) or '') != (o.get(f) or '')]
            shown = [f for f in diffs if f not in HIDDEN_FIELDS]
            parts = []
            for f in shown[:6]:
                a_, b_ = o.get(f) or '', r.get(f) or ''
                parts.append(f'{field_label(f)} {_short(words(name, f, a_) or a_ or "none", 30)} → {_short(words(name, f, b_) or b_ or "none", 30)}')
            if len(shown) > 6:
                parts.append(f'and {len(shown) - 6} more')
            if len(shown) < len(diffs):
                parts.append('game details' if parts else 'Game details changed')
            add(page, {'id': f'cell:{name}:{i}:{oi}', 'title': _title(page, what, _row_label(name, r, i)), 'detail': '; '.join(parts),
                       'link': _row_link(name, r, i), 'undo': True})
        for i in added:
            r = t.rows[i]
            add(page, {'id': f'row:{name}:{i}', 'title': _title(page, what, _row_label(name, r, i)), 'detail': 'Added',
                       'link': _row_link(name, r, i), 'undo': False})
        for oi in removed:
            add(page, {'id': f'gone:{name}:{oi}', 'title': _title(page, what, _row_label(name, orows[oi], oi)), 'detail': 'Removed',
                       'link': {'page': page}, 'undo': False})
    # maps
    for rel in sorted(mine & theirs):
        if not (rel.startswith('maps/ch') and rel.endswith('.csv')):
            continue
        ch = int(rel[7:9])
        m = project.map(ch)
        if m is None:
            continue
        ow = _map_words(os.path.join(orig, rel))
        n = sum(1 for a, b in zip(m.words, ow) if a != b) + abs(len(m.words) - len(ow))
        if n:
            add('maps', {'id': f'map:{ch}', 'title': f'Chapter {ch} map' if ch else 'Prologue map',
                         'detail': f'{n} tile{"s" if n != 1 else ""} changed', 'link': {'page': 'maps', 'ch': ch},
                         'undo': len(m.words) == len(ow)})
    # event files
    evts = [r for r in mine & theirs if r.endswith('.evt')]
    for rel in sorted(evts):
        name = rel.split('/')[-1]
        f = project.evt(name)
        if f is None:
            continue
        ol = _text_lines(os.path.join(orig, rel))
        if f.lines == ol:
            continue
        a, b = _evt_keys(ol), _evt_keys(f.lines)      # bytes only: comments differ between kit versions
        if [k for k, _ in a] == [k for k, _ in b]:
            continue
        sm = difflib.SequenceMatcher(None, [k for k, _ in a], [k for k, _ in b], autojunk=False)
        ch = _chapter_of(name)
        changed = []
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == 'equal':
                continue
            for _, li in b[j1:j2]:
                line = f.lines[li]
                c = line.split(';', 1)[1].strip() if ';' in line else ''
                words_ = c.split()
                while words_ and re.fullmatch(r'[A-Z0-9_?]+', words_[0]) and len(words_[0]) > 2:
                    words_ = words_[1:]              # the command's code names; the rest says it in words
                if words_ and not re.match(r'OP_|SC_', words_[0]):
                    changed.append(' '.join(words_)[:1].upper() + ' '.join(words_)[1:])
        n = sum(max(i2 - i1, j2 - j1) for tag, i1, i2, j1, j2 in sm.get_opcodes() if tag != 'equal')
        if name == project.AI_FILE:
            page, title, link = 'armies', 'Enemy AI programs', {'page': 'armies'}
        elif name == 'scenes.evt':
            page, title, link = 'events', 'Scenes', {'page': 'events'}
        else:
            page, title = 'events', ('Prologue events' if ch == 0 else f'Chapter {ch} events' if ch is not None else name)
            link = {'page': 'events', 'ch': ch} if ch is not None else {'page': 'events'}
        detail = f'{n} line{"s" if n != 1 else ""} changed'
        if changed:
            detail += ': ' + '; '.join(_short(c, 50) for c in changed[:3]) + ('…' if len(changed) > 3 else '')
        add(page, {'id': f'evt:{rel}', 'title': title, 'detail': detail, 'link': link, 'undo': True})
    # dialogue
    d = project.dialogue()
    if d is not None and os.path.exists(os.path.join(orig, 'events', 'dialogue.txt')):
        od = _dialogue(os.path.join(orig, 'events', 'dialogue.txt'))
        for k in d.order:
            if k not in od.text:
                add('events', {'id': f'msgnew:{k}', 'title': 'New message', 'detail': _short(_plain_text(d.text[k]), 90),
                               'link': {'page': 'events', 'q': _short(_plain_text(d.text[k]), 40).rstrip('…')}, 'undo': False})
            elif d.text[k] != od.text[k]:
                add('events', {'id': f'msg:{k}', 'title': 'Message changed', 'detail': _short(_plain_text(d.text[k]), 90),
                               'link': {'page': 'events', 'q': _short(_plain_text(d.text[k]), 40).rstrip('…')}, 'undo': True})
    # other files
    known = lambda r: (r.endswith('.csv') and '/' not in r) or r.endswith('.evt') or r == 'events/dialogue.txt' \
        or r.startswith('maps/')  # noqa: E731   (maps/*.png are pictures of the CSVs)
    groups = {}
    for rel in sorted((mine | theirs)):
        if known(rel) and rel in mine and rel in theirs:
            continue
        a, b = os.path.join(project.path, rel), os.path.join(orig, rel)
        if rel in mine and rel in theirs:
            blob = project.blobs.get(rel)
            data = blob.data if blob is not None else open(a, 'rb').read()
            if data == open(b, 'rb').read():
                continue
            what = 'Changed'
        elif rel in mine:
            what = 'Added'
        else:
            if known(rel):
                continue
            what = 'Removed'
        grp = _file_group(rel)
        if grp is None:
            add(_file_page(rel), {'id': f'file:{rel}', 'title': _file_title(rel), 'detail': what, 'link': _file_link(rel),
                                  'undo': True})
        else:
            groups.setdefault(grp, []).append((rel, what))
    for grp, files in groups.items():
        page = _file_page(files[0][0])
        if len(files) == 1:
            rel, what = files[0]
            add(page, {'id': f'file:{rel}', 'title': grp, 'detail': f'{what}: {rel}', 'link': _file_link(rel), 'undo': True})
            continue
        n = {}
        for _, what in files:
            n[what] = n.get(what, 0) + 1
        add(page, {'id': f'files:{grp}', 'title': grp, 'detail': ', '.join(f'{v} file{"s" if v != 1 else ""} {k.lower()}' for k, v in n.items()),
                   'link': {'page': page}, 'undo': False})
    out = []
    for page in sorted(items, key=lambda p: PAGE_ORDER.index(p) if p in PAGE_ORDER else 99):
        out.append({'page': page, 'title': PAGE_TITLES.get(page, page), 'items': items[page]})
    return out


def _file_page(rel):
    top = rel.split('/')[0]
    return {'portraits': 'portraits', 'openings': 'openings', 'openings.json': 'openings', 'title': 'title',
            'sprites': 'sprites', 'battle': 'battle', 'music': 'music', 'msu': 'music', 'events': 'events',
            'maps': 'maps', 'story': 'title', 'story_captions.json': 'title', 'skillmenu': 'skills'}.get(top, 'title' if top.startswith('title') else 'home')


FILE_GROUPS = (('openings', 'Your opening scenes'), ('openings.json', 'Your opening scenes'),
               ('story_captions.json', 'Opening captions'), ('story', 'Opening story pictures'),
               ('title', 'Title screen pictures'), ('battle', 'Battle animation drawings'), ('music', 'Your music files'),
               ('msu', 'Your music files'), ('sprites', 'Map sprite drawings'), ('skillmenu', 'Skills menu pictures'))


def _file_group(rel):
    if re.match(r'portraits/p\d+\.png$', rel):
        return None
    top = rel.split('/')[0]
    for k, g in FILE_GROUPS:
        if top == k or (k == 'title' and top.startswith('title')):
            return g
    return None


def _file_title(rel):
    import re
    m = re.match(r'portraits/p(\d+)\.png$', rel)
    if m:
        return f'Portrait {int(m.group(1))}'
    return rel


def _file_link(rel):
    import re
    m = re.match(r'portraits/p(\d+)\.png$', rel)
    if m:
        return {'page': 'portraits', 'sel': int(m.group(1))}
    return {'page': _file_page(rel)}


def undo_item(project, orig, item_id):
    """Put one change back the way the game has it, as one undo step. Returns the ops (or raises)."""
    kind, _, rest = item_id.partition(':')
    if kind == 'cell':
        name, i, oi = rest.split(':')
        i, oi = int(i), int(oi)
        t = project.table(name)
        ofields, orows = _csv(os.path.join(orig, name + '.csv'))
        o = orows[oi]
        ch = [(name, i, f, o.get(f) or '') for f in t.fields
              if f in ofields and not f.startswith('_') and (t.rows[i].get(f) or '') != (o.get(f) or '')]
        return project.set_many(ch)
    if kind == 'map':
        ch = int(rest)
        ow = _map_words(os.path.join(orig, [r for r in _files(orig) if r.startswith('maps/ch%02d_' % ch) and r.endswith('.csv')][0]))
        return project.paint(ch, list(enumerate(ow)))
    if kind == 'evt':
        name = rest.split('/')[-1]
        f = project.evt(name)
        ol = _text_lines(os.path.join(orig, rest))
        return project.edit([('lines', name, 0, list(f.lines), ol)])
    if kind == 'msg':
        od = _dialogue(os.path.join(orig, 'events', 'dialogue.txt'))
        return project.set_message(rest, od.text[rest])
    if kind == 'file':
        b = os.path.join(orig, rest)
        return project.set_blob(rest, open(b, 'rb').read() if os.path.exists(b) else None)
    raise ValueError("That change can't be undone from here; change it back on its page.")


# ---------------------------------------------------------------- versions
def _copy(src, dst):
    # plain read and write: shutil.copy2 uses CopyFile2 on Windows, which some systems (Wine) lack
    with open(src, 'rb') as a, open(dst, 'wb') as b:
        b.write(a.read())


def backup_before_save(project_path, rels):
    """Copy the files about to be overwritten (paths relative to the project) into the current version."""
    hist = os.path.join(project_path, HISTORY)
    os.makedirs(hist, exist_ok=True)
    vers = sorted(x for x in os.listdir(hist) if x[:1].isdigit())
    now = time.time()
    cur = None
    if vers:
        last = os.path.join(hist, vers[-1])
        try:
            started = json.load(open(os.path.join(last, '.version.json')))['time']
        except (OSError, ValueError, KeyError):
            started = os.path.getmtime(last)
        if now - started < VERSION_GAP:
            cur = last
    if cur is None:
        cur = os.path.join(hist, time.strftime('%Y%m%d-%H%M%S', time.localtime(now)))
        os.makedirs(cur, exist_ok=True)
        json.dump({'time': now, 'files': []}, open(os.path.join(cur, '.version.json'), 'w'))
        for old in vers[:max(0, len(vers) + 1 - KEEP_VERSIONS)]:
            shutil.rmtree(os.path.join(hist, old), ignore_errors=True)
    meta_path = os.path.join(cur, '.version.json')
    meta = json.load(open(meta_path))
    for rel in rels:
        if rel in meta['files']:
            continue
        src = os.path.join(project_path, *rel.split('/'))
        dst = os.path.join(cur, *rel.split('/'))
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        if os.path.exists(src):
            _copy(src, dst)
        meta['files'].append(rel)
        meta.setdefault('missing', [])
        if not os.path.exists(src):
            meta['missing'].append(rel)
    json.dump(meta, open(meta_path, 'w'))


def versions(project_path):
    hist = os.path.join(project_path, HISTORY)
    out = []
    if not os.path.isdir(hist):
        return out
    for v in sorted((x for x in os.listdir(hist) if x[:1].isdigit()), reverse=True):
        try:
            meta = json.load(open(os.path.join(hist, v, '.version.json')))
        except (OSError, ValueError):
            continue
        out.append({'id': v, 'time': meta['time'], 'files': len(meta['files']), 'restore': bool(meta.get('note'))})
    return out


def restore(project_path, vid):
    """Put the project back as it was when version vid started. The files it changes are backed up first
    (as a new version), so the restore can itself be undone by restoring that one."""
    hist = os.path.join(project_path, HISTORY)
    vers = sorted(x for x in os.listdir(hist) if x[:1].isdigit())
    if vid not in vers:
        raise ValueError('That version is gone.')
    state = {}                                   # rel -> folder holding the file as it was at vid (None = absent)
    for v in vers[vers.index(vid):]:
        meta = json.load(open(os.path.join(hist, v, '.version.json')))
        for rel in meta['files']:
            if rel not in state:
                state[rel] = None if rel in meta.get('missing', []) else os.path.join(hist, v)
    changed = []
    for rel, folder in state.items():
        cur = os.path.join(project_path, *rel.split('/'))
        old = None if folder is None else open(os.path.join(folder, *rel.split('/')), 'rb').read()
        now = open(cur, 'rb').read() if os.path.exists(cur) else None
        if old != now:
            changed.append((rel, old))
    if not changed:
        return 0
    # back up "now" in a fresh version of its own
    stamp = time.strftime('%Y%m%d-%H%M%S')
    folder = os.path.join(hist, stamp)
    while os.path.exists(folder):
        stamp += 'x'
        folder = os.path.join(hist, stamp)
    os.makedirs(folder)
    meta = {'time': time.time(), 'files': [], 'missing': [], 'note': 'before restoring ' + vid}
    for rel, _ in changed:
        src = os.path.join(project_path, *rel.split('/'))
        meta['files'].append(rel)
        if os.path.exists(src):
            dst = os.path.join(folder, *rel.split('/'))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            _copy(src, dst)
        else:
            meta['missing'].append(rel)
    json.dump(meta, open(os.path.join(folder, '.version.json'), 'w'))
    for rel, old in changed:
        cur = os.path.join(project_path, *rel.split('/'))
        if old is None:
            if os.path.exists(cur):
                os.remove(cur)
        else:
            os.makedirs(os.path.dirname(cur), exist_ok=True)
            with open(cur, 'wb') as f:
                f.write(old)
    return len(changed)
