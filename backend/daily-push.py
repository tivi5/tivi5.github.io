"""Verify the actual public edition before creating a daily campaign."""
import json,re,time,subprocess,urllib.request,urllib.error,urllib.parse
from datetime import datetime
from zoneinfo import ZoneInfo
from pathlib import Path
PARIS=ZoneInfo('Europe/Paris')
SITE='https://tivi5.github.io/'
_verified_editions={}
def fetch(path):
    req=urllib.request.Request(SITE+path+'?pushcheck='+str(time.time_ns()),headers={'Cache-Control':'no-cache','User-Agent':'TIVI5-Publication-Check'})
    with urllib.request.urlopen(req,timeout=15) as r:
        if r.status!=200 or not r.geturl().startswith(SITE):raise ValueError('public resource unavailable')
        return r.read(32000000).decode('utf-8')
def verify(day):
    _verified_editions.pop(day,None)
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
        # Match the editorial watchdog: no push for an incomplete booster.
        def https(value):
            if not isinstance(value,str):return False
            u=urllib.parse.urlparse(value)
            return u.scheme=='https' and bool(u.netloc)
        for story in stories:
            if not all(isinstance(story.get(k),str) and story[k].strip() for k in ('cat','title','fact','why','image')):return False
            key=story.get('key')
            if not isinstance(key,dict) or not key.get('type'):return False
            sources=story.get('sources')
            if not isinstance(sources,list) or len(sources)<2:return False
            if not all(isinstance(s,list) and len(s)>=2 and isinstance(s[0],str) and s[0].strip() and https(s[1]) for s in sources):return False
            if len({s[1] for s in sources})<2:return False
            credit=story.get('imageCredit')
            if not isinstance(credit,dict) or not all(isinstance(credit.get(k),str) and credit[k].strip() for k in ('author','caption','license','url','licenseUrl')):return False
            if not all(https(credit[k]) for k in ('url','licenseUrl')):return False
        if len({s['title'].strip().casefold() for s in stories})!=5:return False
        _verified_editions[day]=today[0]
        return True
    except Exception as e:
        print('Publication check blocked:',type(e).__name__)
        return False
def is_special(edition):
    return edition.get('special') is True or edition.get('kind')=='special' or bool(re.match(r'^édition spéciale\b',str(edition.get('label','')),re.I))

def select_copy(day,edition,catalog):
    if day=='2027-01-02' and edition.get('special') is True and edition.get('label')=='édition spéciale · Iran':
        return {
            'iosTitle': '🚨 Édition spéciale · Iran',
            'body': 'Cinq éclairages pour comprendre l’actualité en Iran, les faits confirmés et les informations encore provisoires.',
        }
    if is_special(edition):
        items=catalog['specialMorning']
    elif day=='2026-12-25':
        return {'iosTitle':'Tout commence aujourd’hui. 🩷','body':'Vos tout premiers 5 essentiels vous attendent. Découvrez une nouvelle façon de vous informer.'}
    else:
        items=catalog['morning']
    return items[datetime.fromisoformat(day).date().toordinal()%len(items)]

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
    edition=_verified_editions.get(day)
    if edition is None:return
    catalog=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require(process.argv[1]).catalog))",str(Path(__file__).resolve().parent.parent/'notification-copy.js')],text=True))
    item=select_copy(day,edition,catalog)
    try:m.request('pushCampaigns/'+cid,'PATCH',m.packed(title=item['iosTitle'],body=item['body'],audience='morning',status='queued',dueEpoch=int(time.time()),editionDate=day),{'currentDocument.exists':'false'})
    except urllib.error.HTTPError as e:
        if e.code not in (409,412):raise
    print('Daily campaign prepared:',day)
