"""Server-side aggregate metrics only. Never publish reader identifiers or push secrets."""
import os,json,urllib.request,urllib.error,urllib.parse
from datetime import datetime,timezone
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
def ga(property_id,method,body):
    url='https://analyticsdata.googleapis.com/v1beta/properties/'+property_id+':'+method
    req=urllib.request.Request(url,data=json.dumps(body).encode(),headers={'Authorization':'Bearer '+os.environ['ACCESS'],'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=20) as r:return json.load(r)
def metric(rows,i=0):return sum(int(r['metricValues'][i]['value']) for r in rows)
def audience():
    prop=os.environ.get('GA4_PROPERTY_ID','').strip()
    if not prop.isdigit():return {'status':'not_configured'}
    result={'status':'ok','active30min':None,'todayUsers':None,'todayViews':None,'todaySessions':None,'todayNew':None,'days':[],'hours':[]}
    errors=[]
    def report(label,method,body,read):
        try:
            result.update(read(ga(prop,method,body).get('rows',[])))
        except urllib.error.HTTPError as e:
            errors.append({'report':label,'code':e.code})
        except Exception:
            errors.append({'report':label})
    report('Aujourd’hui','runReport',{'dateRanges':[{'startDate':'today','endDate':'today'}],'metrics':[{'name':x} for x in ('activeUsers','screenPageViews','sessions','newUsers')]},lambda rows:dict(zip(('todayUsers','todayViews','todaySessions','todayNew'),(metric(rows,i) for i in range(4)))))
    report('7 jours','runReport',{'dateRanges':[{'startDate':'6daysAgo','endDate':'today'}],'dimensions':[{'name':'date'}],'metrics':[{'name':'activeUsers'},{'name':'screenPageViews'}],'orderBys':[{'dimension':{'dimensionName':'date'}}]},lambda rows:{'days':[{'date':r['dimensionValues'][0]['value'],'users':int(r['metricValues'][0]['value']),'views':int(r['metricValues'][1]['value'])} for r in rows]})
    report('Heures','runReport',{'dateRanges':[{'startDate':'today','endDate':'today'}],'dimensions':[{'name':'hour'}],'metrics':[{'name':'activeUsers'}],'orderBys':[{'dimension':{'dimensionName':'hour'}}]},lambda rows:{'hours':[{'hour':r['dimensionValues'][0]['value'],'users':int(r['metricValues'][0]['value'])} for r in rows]})
    report('Temps réel','runRealtimeReport',{'metrics':[{'name':'activeUsers'}]},lambda rows:{'active30min':metric(rows)})
    if errors:result['errors']=errors
    if len(errors)==4:
        result['status']='api_error' if any(e.get('code') for e in errors) else 'unavailable'
        result['code']=next((e['code'] for e in errors if 'code' in e),None)
    return result
def notifications():
    key=m.fields(m.request('studioPrivate/webPushKey'))
    public=m.string(key,'public')
    counts={c:sum(1 for _ in m.eligible(c,public)) for c in ('morning','special','reminder')}
    day=datetime.now(ZoneInfo('Europe/Paris')).date().isoformat()
    campaigns=[]
    for d in m.audit.pages('pushCampaigns'):
        f=m.fields(d)
        campaigns.append({'id':d['name'].rsplit('/',1)[1],'title':m.string(f,'title'),'audience':m.string(f,'audience'),'status':m.string(f,'status'),'dueEpoch':m.number(f,'dueEpoch'),'accepted':m.number(f,'accepted'),'failed':m.number(f,'failed'),'skipped':m.number(f,'skipped')})
    campaigns.sort(key=lambda c:c['dueEpoch'],reverse=True)
    reminder={'accepted':0,'failed':0,'uncertain':0}
    # Each reminder has two reservation records; count endpoint records only once
    # once explicit record kind is present. Older records cannot be distinguished.
    return {'status':'ok','subscribers':counts,'editionDate':day,'editionValid':m.daily.verify(day),'campaigns':campaigns[:30]}
def accounts():
    day=datetime.now(ZoneInfo('Europe/Paris')).date().isoformat()
    profiles=set(); completed=0; morning=0; new=0
    for u in m.audit.pages('users'):
        uid=u['name'].rsplit('/',1)[1]; profiles.add(uid); f=m.fields(u)
        preferences=f.get('notifications',{}).get('mapValue',{}).get('fields',{})
        morning+=preferences.get('morning',{}).get('booleanValue') is True
        readings=f.get('readingProgress',{}).get('mapValue',{}).get('fields',{}).get(day,{}).get('arrayValue',{}).get('values',[])
        completed+=len({int(v['integerValue']) for v in readings if 'integerValue' in v and v['integerValue'] in ('0','1','2','3','4')})==5
        created=f.get('createdAt',{}).get('timestampValue') or u.get('createTime','')
        try:new+=datetime.fromisoformat(created.replace('Z','+00:00')).astimezone(ZoneInfo('Europe/Paris')).date().isoformat()==day
        except (ValueError,TypeError):pass
    data={'status':'ok','profiles':len(profiles),'completedToday':completed,'newProfilesToday':new,'morningProfiles':morning,'authStatus':'unavailable'}
    try:
        total=verified=without=0; page=''; seen=set()
        while True:
            params={'maxResults':1000}
            if page:params['nextPageToken']=page
            url='https://identitytoolkit.googleapis.com/v1/projects/tivi5-e81fa/accounts:batchGet?'+urllib.parse.urlencode(params)
            req=urllib.request.Request(url,headers={'Authorization':'Bearer '+os.environ['ACCESS']})
            with urllib.request.urlopen(req,timeout=20) as r:payload=json.load(r)
            for user in payload.get('users',[]):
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
    for name,fn in [('notifications',notifications),('audience',audience),('accounts',accounts)]:
        try:data=fn()
        except urllib.error.HTTPError as e:data={'status':'api_error','code':e.code}
        except Exception:data={'status':'unavailable'}
        save(name,dict(data,updatedAt=stamp))
        print(name,data['status'])
        if name=='audience':print('analytics',data.get('code',''),data.get('errors',[]))
        if name=='accounts':print('authentication',data.get('authStatus','unavailable'),data.get('authCode',''),data.get('authReason',''))
if __name__=='__main__':main()


