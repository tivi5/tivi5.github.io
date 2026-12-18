"""Collective push engine. Dry-run by default; live requires explicit server switch."""
import os, json, hashlib, urllib.parse, urllib.request, urllib.error, re
from datetime import datetime, timezone
from importlib.machinery import SourceFileLoader
audit=SourceFileLoader('audit',os.path.join(os.path.dirname(__file__),'public-push-dry-run.py')).load_module()
ROOT=audit.ROOT
daily=SourceFileLoader('daily',os.path.join(os.path.dirname(__file__),'daily-push.py')).load_module()
def request(path,method='GET',data=None,query=None):
    url=ROOT+'/'+path+('?' + urllib.parse.urlencode(query) if query else '')
    req=urllib.request.Request(url,data=json.dumps(data).encode() if data is not None else None,method=method,headers={'Authorization':'Bearer '+os.environ['ACCESS'],'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=30) as res:return json.load(res)
def fields(doc):return doc.get('fields',{})
def string(d,k):return d.get(k,{}).get('stringValue','')
def number(d,k):return int(d.get(k,{}).get('integerValue','0'))
def packed(**kw):
    return {'fields':{k:({'integerValue':str(v)} if isinstance(v,int) else {'stringValue':v}) for k,v in kw.items()}}
def patch(path,doc,**kw):
    return request(path,'PATCH',packed(**kw),[('currentDocument.updateTime',doc['updateTime'])]+[('updateMask.fieldPaths',k) for k in kw])
LAUNCH_AT=datetime.fromisoformat('2026-12-25T05:00:00+00:00')
BETA_CUTOFF=datetime.fromisoformat('2026-12-18T17:20:00+00:00')
def launch_allows(user,now=None):
    now=now or datetime.now(timezone.utc)
    if now>=LAUNCH_AT:return True
    raw=user.get('createTime') or fields(user).get('createdAt',{}).get('timestampValue','')
    try:return datetime.fromisoformat(raw.replace('Z','+00:00'))<BETA_CUTOFF
    except (ValueError,TypeError,AttributeError):return False
def eligible(category,public):
    seen=set()
    for user in audit.pages('users'):
        if not launch_allows(user):continue
        prefs=fields(user).get('notifications',{}).get('mapValue',{}).get('fields',{})
        if prefs.get(category,{}).get('booleanValue') is not True:continue
        uid=user['name'].rsplit('/',1)[1]
        for device in audit.pages('users/'+urllib.parse.quote(uid,safe='')+'/pushDevices'):
            try:
                f=fields(device)
                age=(datetime.now(timezone.utc)-datetime.fromisoformat(f['updatedAt']['timestampValue'].replace('Z','+00:00'))).total_seconds()
                sub=json.loads(string(f,'subscription'))
                if not 0<=age<=90*86400 or not audit.valid_subscription(sub,public):continue
                digest=hashlib.sha256(sub['endpoint'].encode()).hexdigest()
                if digest in seen:continue
                seen.add(digest)
                yield uid,device['name'].rsplit('/',1)[1],digest,sub
            except (ValueError,TypeError,KeyError):continue
def deliver(sub,title,body,private,url='/'):
    from pywebpush import webpush,WebPushException
    from py_vapid import Vapid
    import requests
    class SafeSession(requests.Session):
        def post(self,*args,**kwargs):
            kwargs['allow_redirects']=False
            return super().post(*args,**kwargs)
    endpoint=urllib.parse.urlsplit(sub['endpoint'])
    try:
        with SafeSession() as session:
            res=webpush(subscription_info={'endpoint':sub['endpoint'],'keys':sub['keys']},data=json.dumps({'title':title,'body':body,'url':url}),vapid_private_key=Vapid.from_der(private.encode('ascii')),vapid_claims={'sub':'mailto:contact@tivi5.github.io','aud':endpoint.scheme+'://'+endpoint.netloc,'exp':int(datetime.now(timezone.utc).timestamp())+3600},ttl=120,timeout=20,requests_session=session)
        return 'accepted' if 200<=res.status_code<300 else 'HTTP_'+str(res.status_code)
    except WebPushException as e:return 'HTTP_'+str(e.response.status_code) if e.response is not None else 'uncertain'
    except Exception:return 'uncertain'
def main():
    key=fields(request('studioPrivate/webPushKey'))
    public=string(key,'public')
    live=os.environ.get('PUBLIC_PUSH_ENABLED')=='true' and os.environ.get('PUBLIC_PUSH_MODE')=='live'
    if not live:
        print(json.dumps({'mode':'dry-run','morning':sum(1 for _ in eligible('morning',public)),'special':sum(1 for _ in eligible('special',public)),'sent':0}))
        return
    for doc in audit.pages('pushCampaigns'):
        f=fields(doc); cid=doc['name'].rsplit('/',1)[1]; path='pushCampaigns/'+cid
        if string(f,'status')!='queued':continue
        category=string(f,'audience');title=string(f,'title');body=string(f,'body');due=number(f,'dueEpoch')
        now=int(datetime.now(timezone.utc).timestamp())
        if due>now:continue
        if category not in ('morning','special') or not (0<len(title)<=80 and 0<len(body)<=240) or due<now-3600:
            patch(path,doc,status='expired_or_invalid');continue
        if category=='morning':
            target=datetime.fromtimestamp(due,daily.PARIS).date().isoformat()
            today=datetime.now(daily.PARIS).date().isoformat()
            if target!=today or datetime.now(daily.PARIS).hour<6 or (cid.startswith('booster-') and datetime.now(daily.PARIS).hour>=12) or not daily.verify(today):
                print('Morning campaign withheld: public edition unavailable');continue
        url='/'
        if cid.startswith('alert-'):
            try: alert=fields(request('breakingNews/current'))
            except urllib.error.HTTPError as e:
                if e.code==404: patch(path,doc,status='expired_or_invalid');continue
                raise
            if category!='special' or string(alert,'id')!=cid[6:] or alert.get('active',{}).get('booleanValue') is not True:
                patch(path,doc,status='expired_or_invalid');continue
            url='/?alert='+urllib.parse.quote(cid[6:],safe='')
        # Claim before delivering. A crash leaves a visible sending state; never blindly retry.
        try:claimed=patch(path,doc,status='sending')
        except urllib.error.HTTPError as e:
            if e.code in (409,412):continue
            raise
        accepted=failed=skipped=0
        for uid,device,digest,sub in eligible(category,public):
            # Recheck both registration and preference immediately before delivery.
            try:
                user=fields(request('users/'+urllib.parse.quote(uid,safe='')))
                pref=user.get('notifications',{}).get('mapValue',{}).get('fields',{})
                current=fields(request('users/'+urllib.parse.quote(uid,safe='')+'/pushDevices/'+urllib.parse.quote(device,safe='')))
                if pref.get(category,{}).get('booleanValue') is not True or json.loads(string(current,'subscription'))!=sub:skipped+=1;continue
            except (ValueError,KeyError):skipped+=1;continue
            except urllib.error.HTTPError as e:
                if e.code==404:skipped+=1;continue
                raise
            delivery='pushDeliveries/'+hashlib.sha256((cid+':'+digest).encode()).hexdigest()
            try:record=request(delivery,'PATCH',packed(campaign=cid,status='claimed'),{'currentDocument.exists':'false'})
            except urllib.error.HTTPError as e:
                if e.code in (409,412):skipped+=1;continue
                raise
            result=deliver(sub,title,body,string(key,'private'),url)
            patch(delivery,record,status=result)
            if result=='accepted':accepted+=1
            else:failed+=1
        patch(path,claimed,status='completed',accepted=accepted,failed=failed,skipped=skipped)
        print(json.dumps({'campaign':cid,'accepted':accepted,'failed':failed,'skipped':skipped}))
if __name__=='__main__':main()
