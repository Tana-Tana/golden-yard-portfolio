"""Copies the data desk's content into houses/*.json and houses/img/.
usage: python3 -I tools/sync-data.py DUMP ASSETS SITE...
  DUMP    the db_list output for the collection "items", one JSON document per line
  ASSETS  a folder with the uploaded pictures, plus index.json: {asset id: sha256}
  SITE    one or more site folders to write to"""
import hashlib, json, pathlib, re, sys
dump, assets, sites = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2]), [pathlib.Path(p) for p in sys.argv[3:]]
rows = [json.loads(l) for l in dump.read_text().splitlines() if l.startswith('{')]; rows = [r['data'] for r in rows if 'data' in r and 'id' in r]
LISTS = {'journey': ('milestones', 'projects'), 'games': ('games',), 'ideas': ('ideas',)}
assert rows and all(r['list'] in sum(LISTS.values(), ()) for r in rows), 'unexpected data, nothing written'
want = json.loads((assets / 'index.json').read_text()); have = {hashlib.sha256(p.read_bytes()).hexdigest(): p for p in assets.iterdir() if p.suffix != '.json'}
KIND = [(b'\xff\xd8', 'jpg'), (b'\x89PNG', 'png'), (b'GIF8', 'gif'), (b'RIFF', 'webp')]; names = {}
for i in sorted(set(re.findall(r'/_blob/([\w-]+)', json.dumps(rows)))):
    b = have[want[i]].read_bytes(); names[i] = (f"up-{i[:12]}.{next(e for m, e in KIND if b.startswith(m))}", b)
text = json.dumps(rows, ensure_ascii=False)
for i, (n, _) in names.items(): text = text.replace('/_blob/' + i, 'houses/img/' + n)
rows = json.loads(text)
for site in sites:
    img = site / 'houses/img'
    for n, b in names.values(): (img / n).write_bytes(b)
    for p in img.glob('up-*'):
        if p.name not in {n for n, _ in names.values()}: p.unlink()
    for house, lists in LISTS.items():
        d = {l: [{k: v for k, v in r.items() if k not in ('list', 'order')} for r in sorted((r for r in rows if r['list'] == l), key=lambda r: r.get('order', 1e9))] for l in lists}
        (site / f'houses/{house}.json').write_text(json.dumps(d, ensure_ascii=False, indent=1) + '\n')
print(len(rows), 'items,', len(names), 'uploaded pictures')
