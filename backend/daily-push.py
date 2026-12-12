"""Verify the actual public edition before creating a daily campaign."""
import json,re,time,subprocess,urllib.request,urllib.error,urllib.parse
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
PARIS=ZoneInfo('Europe/Paris')
SITE='https://tivi5.github.io/'
def fetch(path):
    req=urllib.request.Request(SITE+path+'?pushcheck='+str(time.time_ns()),headers={'Cache-Control':'no-cache','User-Agent':'TIVI5-Publication-Check'})
    with urllib.request.urlopen(req,timeout=15) as r:
        if r.status!=200 or not r.geturl().startswith(SITE):raise ValueError('public resource unavailable')
        return r.read(2000000).decode('utf-8')
def verify(day):
    try:
        html=fetch('')
        match=re.search(r'<script\s+src=["\']\./(editions[^"\'?]+\.js)(?:\?[^"\']*)?["\']',html)
        if not match:return False
        raw=fetch(match.group(1))
        m=re.fullmatch(r'\s*window\.TIVI5_EDITIONS\s*=\s*(.*?)\s*;?\s*',raw,re.S)
        if not m:return False
        data=json.loads(m.group(1))
        editions=data['editions']
        if data['schema']!=1 or not editions or max(e['date'] for e in editions if e['date']<=day)!=day:return False
        today=[e for e in editions if e['date']==day]
        if len(today)!=1:return False
        stories=today[0]['stories']
        if len(stories)!=5:return False
        if not all(all(isinstance(s.get(k),str) and s[k].strip() for k in ('title','fact','why')) and isinstance(s.get('sources'),list) and s['sources'] for s in stories):return False
        return len({s['title'].strip() for s in stories})==5
    except Exception as e:
        print('Publication check blocked:',type(e).__name__)
        return False
def prepare(m):
    now=datetime.now(PARIS)
    if not 6<=now.hour<12:return
    day=now.date().isoformat()
    cid='booster-'+day
    try:m.request('pushCampaigns/'+cid);return
    except urllib.error.HTTPError as e:
        if e.code!=404:raise
    if not verify(day):
        print('Booster withheld: no valid public edition for',day);return
    catalog=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require(process.argv[1]).catalog.morning))",str(Path(__file__).resolve().parent.parent/'notification-copy.js')],text=True))
    item=catalog[now.date().toordinal()%len(catalog)]
    try:m.request('pushCampaigns/'+cid,'PATCH',m.packed(title=item['iosTitle'],body=item['body'],audience='morning',status='queued',dueEpoch=int(time.time()),editionDate=day),{'currentDocument.exists':'false'})
    except urllib.error.HTTPError as e:
        if e.code not in (409,412):raise
    print('Daily campaign prepared:',day)
