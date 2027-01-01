"""Server-side aggregate metrics only. Never publish reader identifiers or push secrets."""
import os,json,urllib.request,urllib.error,urllib.parse,re
from collections import Counter
from datetime import datetime,timezone,timedelta
from zoneinfo import ZoneInfo
from importlib.machinery import SourceFileLoader
m=SourceFileLoader('sender',os.path.join(os.path.dirname(__file__),'public-push-send.py')).load_module()
def fv(v):
    if isinstance(v,bool):return {'booleanValue':v}
    if isinstance(v,int):return {'integerValue':str(v)}
    if isinstance(v,list):return {'arrayValue':{'values':[fv(x) for x in v]}}
    if isinstance(v,dict):return {'mapValue':{'fields':{k:fv(x) for k,x in v.items()}}}
    if v is None:return {'nullValue':None}
    return {'stringValue':str(v)}
def save(name,data):
    m.request('studioMetrics/'+name,'PATCH',{'fields':{k:fv(v) for k,v in data.items()}})
def query(collection,field,op,value,limit=None):
    q={'from':[{'collectionId':collection}],'where':{'fieldFilter':{'field':{'fieldPath':field},'op':op,'value':fv(value)}}}
    if limit is not None:q['limit']=limit
    rows=m.request(':runQuery','POST',{'structuredQuery':q})
    return [row['document'] for row in rows if 'document' in row]

def failure_reasons(f,cid):
    try:
        stored=json.loads(m.string(f,'failureReasons'))
        if isinstance(stored,dict):return {k:v for k,v in stored.items() if isinstance(k,str) and re.fullmatch(r'HTTP_[0-9]{3}|uncertain',k) and type(v) is int and v>0}
    except (ValueError,TypeError):pass
    if not m.number(f,'failed'):return {}
    try:
        statuses=[m.string(m.fields(d),'status') for d in query('pushDeliveries','campaign','EQUAL',cid)]
        return dict(Counter(x for x in statuses if re.fullmatch(r'HTTP_[0-9]{3}|uncertain',x)))
    except Exception:return {}

def parse_diagnostics(f):
    try:
        v=json.loads(m.string(f,'audienceDiagnostics'))
        return {k:n for k,n in v.items() if isinstance(k,str) and type(n) is int and n>=0} if isinstance(v,dict) else {}
    except (ValueError,TypeError):return {}

def notifications():
    key=m.fields(m.request('studioPrivate/webPushKey'))
    public=m.string(key,'public')
    counts={}; diagnostics={}
    for c in ('morning','special','reminder'):
        stats=Counter();counts[c]=sum(1 for _ in m.eligible(c,public,stats));diagnostics[c]=dict(stats)
    day=datetime.now(ZoneInfo('Europe/Paris')).date().isoformat()
    campaigns=[]
    for d in m.audit.pages('pushCampaigns'):
        f=m.fields(d)
        campaigns.append({'id':d['name'].rsplit('/',1)[1],'title':m.string(f,'title'),'audience':m.string(f,'audience'),'status':m.string(f,'status'),'dueEpoch':m.number(f,'dueEpoch'),'accepted':m.number(f,'accepted'),'failed':m.number(f,'failed'),'skipped':m.number(f,'skipped'),'reason':m.string(f,'reason'),'finishedEpoch':m.number(f,'finishedEpoch'),'audienceDiagnostics':parse_diagnostics(f)})
    campaigns.sort(key=lambda c:c['dueEpoch'],reverse=True)
    for c in campaigns[:30]:
        if c['failed']:
            try:c['failureReasons']=failure_reasons(m.fields(m.request('pushCampaigns/'+urllib.parse.quote(c['id'],safe=''))),c['id'])
            except Exception:c['failureReasons']={}
    reminder={'accepted':0,'failed':0,'uncertain':0}
    # Each reminder has two reservation records; count endpoint records only once
    # once explicit record kind is present. Older records cannot be distinguished.
    return {'status':'ok','subscribers':counts,'audienceDiagnostics':diagnostics,'editionDate':day,'editionValid':m.daily.verify(day),'campaigns':campaigns[:30]}
def guest_audience(day,dates):
    result={d:{'readers':0,'completed':0,'cards':0} for d in dates}
    try:
        config=m.fields(m.request('audienceConfig/public'))
        start=m.string(config,'startDate')
        if config.get('enabled',{}).get('booleanValue') is not True or not re.fullmatch(r'\d{4}-\d{2}-\d{2}',start) or start>day:return 'disabled','',result
    except urllib.error.HTTPError as e:
        return ('disabled' if e.code==404 else 'unavailable'),'',result
    except Exception:return 'unavailable','',result
    try:
        cutoff=dates[0]
        for doc in query('guestReadings','day','GREATER_THAN_OR_EQUAL',cutoff):
            f=m.fields(doc);d=m.string(f,'day');n=m.number(f,'count')
            if d in result and d>=start and 1<=n<=5:
                result[d]['readers']+=1;result[d]['completed']+=n==5;result[d]['cards']+=n
        # Bounded retention. Delete only records older than the seven-day window.
        try:
            for doc in query('guestReadings','day','LESS_THAN',cutoff,100):
                name=doc['name'].split('/documents/',1)[1]
                if name.startswith('guestReadings/'):
                    try:m.request(name,'DELETE',query={'currentDocument.updateTime':doc['updateTime']})
                    except urllib.error.HTTPError:pass
        except Exception:pass
        return 'ok',start,result
    except Exception:return 'unavailable',start,result

def accounts():
    day=datetime.now(ZoneInfo('Europe/Paris')).date().isoformat()
    profiles=set(); completed=0; started=0; cards_read=0; morning=0; new=0
    dates=[(datetime.fromisoformat(day).date()-timedelta(days=i)).isoformat() for i in range(6,-1,-1)]
    daily={date:{'date':date,'readers':0,'completed':0,'cards':0} for date in dates}
    for u in m.audit.pages('users'):
        uid=u['name'].rsplit('/',1)[1]; profiles.add(uid); f=m.fields(u)
        preferences=f.get('notifications',{}).get('mapValue',{}).get('fields',{})
        morning+=preferences.get('morning',{}).get('booleanValue') is True
        progress=f.get('readingProgress',{}).get('mapValue',{}).get('fields',{})
        for date in dates:
            readings=progress.get(date,{}).get('arrayValue',{}).get('values',[]) if day<'2026-12-25' or date>='2026-12-25' else []
            count=len({int(v['integerValue']) for v in readings if 'integerValue' in v and v['integerValue'] in ('0','1','2','3','4')})
            daily[date]['readers']+=count>0
            daily[date]['completed']+=count==5
            daily[date]['cards']+=count
        read_count=count
        completed+=read_count==5
        started+=read_count>0
        cards_read+=read_count
        created=f.get('createdAt',{}).get('timestampValue') or u.get('createTime','')
        try:new+=datetime.fromisoformat(created.replace('Z','+00:00')).astimezone(ZoneInfo('Europe/Paris')).date().isoformat()==day
        except (ValueError,TypeError):pass
    data={'status':'ok','profiles':len(profiles),'editionDate':day,'startedToday':started,'cardsReadToday':cards_read,'readDays':list(daily.values()),'completedToday':completed,'newProfilesToday':new,'morningProfiles':morning,'authStatus':'unavailable'}
    guest_status,guest_start,guest=guest_audience(day,dates)
    data.update(guestStatus=guest_status,guestStart=guest_start)
    if guest_status=='ok':
        g=guest[day];data.update(guestStartedToday=g['readers'],guestCompletedToday=g['completed'],guestCardsReadToday=g['cards'],totalStartedToday=started+g['readers'],totalCompletedToday=completed+g['completed'],totalCardsReadToday=cards_read+g['cards'])
        for row in data['readDays']:
            if row['date']>=guest_start:
                x=guest[row['date']];row.update(guestReaders=x['readers'],guestCompleted=x['completed'],guestCards=x['cards'],totalReaders=row['readers']+x['readers'])
    try:
        total=verified=without=0; page=''; seen=set()
        while True:
            params={'maxResults':1000}
            if page:params['nextPageToken']=page
            url='https://identitytoolkit.googleapis.com/v1/projects/tivi5-e81fa/accounts:batchGet?'+urllib.parse.urlencode(params)
            req=urllib.request.Request(url,headers={'Authorization':'Bearer '+os.environ['ACCESS']})
            with urllib.request.urlopen(req,timeout=20) as r:payload=json.load(r)
            for user in payload.get('users',[]):
                if not user.get('providerUserInfo') and not user.get('email') and not user.get('phoneNumber') and user.get('localId') not in profiles:continue
                total+=1;verified+=user.get('emailVerified') is True;without+=user.get('localId') not in profiles
            page=payload.get('nextPageToken','')
            if not page:break
            if page in seen:raise ValueError('Repeated page token')
            seen.add(page)
        data.update(authStatus='ok',authTotal=total,authVerified=verified,authWithoutProfile=without)
    except urllib.error.HTTPError as e:
        reason='unknown'
        try:
            error=json.loads(e.read(8192)).get('error',{})
            import re
            for candidate in [str(error.get('message','')).split(':',1)[0].strip(),str(error.get('status',''))]:
                if re.fullmatch(r'[A-Z][A-Z0-9_]{2,80}',candidate):
                    reason=candidate
                    break
        except Exception:pass
        data.update(authStatus='api_error',authCode=e.code,authReason=reason)
    except Exception:pass
    return data
def main():
    stamp=datetime.now(timezone.utc).isoformat()
    for name,fn in [('notifications',notifications),('accounts',accounts)]:
        try:data=fn()
        except urllib.error.HTTPError as e:data={'status':'api_error','code':e.code}
        except Exception:data={'status':'unavailable'}
        save(name,dict(data,updatedAt=stamp))
        print(name,data['status'])
        if name=='accounts':print('authentication',data.get('authStatus','unavailable'),data.get('authCode',''),data.get('authReason',''))
if __name__=='__main__':main()


