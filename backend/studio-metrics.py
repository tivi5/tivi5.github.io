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
    try:
        # Today is in the Analytics property's timezone; expose that distinction in UI.
        today=ga(prop,'runReport',{'dateRanges':[{'startDate':'today','endDate':'today'}],'metrics':[{'name':x} for x in ('activeUsers','screenPageViews','sessions','newUsers')]})
        days=ga(prop,'runReport',{'dateRanges':[{'startDate':'6daysAgo','endDate':'today'}],'dimensions':[{'name':'date'}],'metrics':[{'name':'activeUsers'},{'name':'screenPageViews'}],'orderBys':[{'dimension':{'dimensionName':'date'}}]})
        hours=ga(prop,'runReport',{'dateRanges':[{'startDate':'today','endDate':'today'}],'dimensions':[{'name':'hour'}],'metrics':[{'name':'activeUsers'}],'orderBys':[{'dimension':{'dimensionName':'hour'}}]})
        realtime=ga(prop,'runRealtimeReport',{'metrics':[{'name':'activeUsers'}]})
        rows=today.get('rows',[])
        return {'status':'ok','active30min':metric(realtime.get('rows',[])),'todayUsers':metric(rows,0),'todayViews':metric(rows,1),'todaySessions':metric(rows,2),'todayNew':metric(rows,3),'days':[{'date':r['dimensionValues'][0]['value'],'users':int(r['metricValues'][0]['value']),'views':int(r['metricValues'][1]['value'])} for r in days.get('rows',[])],'hours':[{'hour':r['dimensionValues'][0]['value'],'users':int(r['metricValues'][0]['value'])} for r in hours.get('rows',[])]}
    except urllib.error.HTTPError as e:return {'status':'api_error','code':e.code}
    except Exception:return {'status':'unavailable'}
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
def main():
    stamp=datetime.now(timezone.utc).isoformat()
    for name,fn in [('notifications',notifications),('audience',audience)]:
        try:data=fn()
        except urllib.error.HTTPError as e:data={'status':'api_error','code':e.code}
        except Exception:data={'status':'unavailable'}
        save(name,dict(data,updatedAt=stamp))
        print(name,data['status'])
if __name__=='__main__':main()
