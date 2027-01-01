"""Remove only the seasonal overlay; never reset the branch or editorial commits."""
from pathlib import Path
import datetime, json, re, sys
from zoneinfo import ZoneInfo
root = Path(__file__).resolve().parents[1]
manifest = root / 'scripts/new-year-cleanup.json'
dry = '--check' in sys.argv
if not dry and datetime.datetime.now(ZoneInfo('Europe/Paris')) < datetime.datetime(2027,1,4,tzinfo=ZoneInfo('Europe/Paris')):
    print('Not expired; no changes.'); sys.exit(0)
if not manifest.exists():
    print('Already removed.'); sys.exit(0)
data = json.loads(manifest.read_text())
pending = {}
def clean(path, operations):
    source = (root/path).read_text()
    for after, before in operations:
        if source.count(after) != 1:
            raise SystemExit(f'Seasonal patch conflict: {path}. No files changed.')
        source = source.replace(after, before, 1)
    pending[path] = source
for route in data['routes']:
    clean(route, data['index'])
clean('booster-foil.js', data['foil'])
# Bump the current version, retaining any intervening release numbering.
version_file = root / 'app-version.json'
v = json.loads(version_file.read_text())
old = v['version']
parts = old.split('.')
if not all(x.isdigit() for x in parts) or len(parts)!=4:
    raise SystemExit('Version format changed; no files changed.')
parts[-1] = str(int(parts[-1])+1)
v['version'] = '.'.join(parts)
for route in data['routes']:
    needle = "VERSION='" + old + "'"
    if pending[route].count(needle)!=1:
        raise SystemExit(f'Version mismatch: {route}; no files changed.')
    pending[route] = pending[route].replace(needle, "VERSION='"+v['version']+"'",1)
pending['app-version.json'] = json.dumps(v,indent=2)+'\n'
removed = ['new-year.js','new-year.css','new-year-wishes.json','tests/new-year.cjs','scripts/new-year-cleanup.json','scripts/new-year-cleanup.py']
if dry:
    print('PASS: seasonal rollback preserves every unrelated modification; files:', len(pending)); sys.exit(0)
for path, text in pending.items():
    (root/path).write_text(text)
for path in removed:
    (root/path).unlink(missing_ok=True)
print('Seasonal assets removed; editorial data untouched.')
