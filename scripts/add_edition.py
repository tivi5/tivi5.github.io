"""Append one immutable dated source to the compatibility catalogue, offline."""
import json
import sys
from datetime import date
from pathlib import Path
import runpy
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
CAT = ROOT / 'editions-v164.js'


def decode(raw):
    return json.loads(raw.split('=', 1)[1].strip().rstrip(';'))


def build(raw, edition, day):
    data = decode(raw)
    old = data['editions']
    dates = [entry['date'] for entry in old]
    if dates != sorted(set(dates), reverse=True) or day <= dates[0]:
        raise ValueError('Duplicate, unordered or stale date')
    if edition['date'] != day or not edition['label'].strip():
        raise ValueError('Mismatched date or missing label')
    prefix, sep, suffix = raw.partition('"editions": [\n')
    if not sep:
        raise ValueError('Unknown catalogue layout')
    block = json.dumps(edition, ensure_ascii=False, indent=2, allow_nan=False)
    result = prefix + sep + ''.join('    ' + line + '\n' for line in block.split('\n')).rstrip() + ',\n' + suffix
    if decode(result) != {**data, 'editions': [edition, *old]}:
        raise ValueError('Archive mismatch')
    verify = runpy.run_path(str(ROOT/'backend/daily-push.py'))['verify']
    def fetch(path):
        return result if path else (ROOT/'index.html').read_text(encoding='utf8')
    with patch.dict(verify.__globals__, fetch=fetch):
        if not verify(day):
            raise ValueError('Publication validation failed')
    return result


def main():
    day = date.fromisoformat(sys.argv[1]).isoformat()
    source = ROOT/'editions'/day[:4]/day[5:7]/(day+'.json')
    edition = json.loads(source.read_text(encoding='utf8'))
    result = build(CAT.read_bytes().decode(), edition, day)
    CAT.write_bytes(result.encode())
    print(day, len(decode(result)['editions']), 'editions')


if __name__ == '__main__':
    main()
