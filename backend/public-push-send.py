"""Collective push engine. Dry-run by default; live requires explicit server switch."""
import os, json, hashlib, urllib.parse, urllib.request, urllib.error, re, time
from collections import Counter
from datetime import datetime, timezone
from importlib.machinery import SourceFileLoader
audit=SourceFileLoader('audit',os.path.join(os.path.dirname(__file__),'public-push-dry-run.py')).load_module()
ROOT=audit.ROOT
daily=SourceFileLoader('daily',os.path.join(os.path.dirname(__file__),'daily-push.py')).load_module()
def request(path,method='GET',data=None,query=None):
    url=ROOT+('' if path.startswith(':') else '/')+path+('?' + urllib.parse.urlencode(query) if query else '')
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
def eligible(category,public,diagnostics=None):
    seen=set()
    diagnostics=diagnostics if diagnostics is not None else Counter()
    for user in audit.pages('users'):
        if not launch_allows(user):continue
        prefs=fields(user).get('notifications',{}).get('mapValue',{}).get('fields',{})
        if prefs.get(category,{}).get('booleanValue') is not True:continue
        diagnostics['opted_in_profiles']+=1
        uid=user['name'].rsplit('/',1)[1]
        has_device=False
        for device in audit.pages('users/'+urllib.parse.quote(uid,safe='')+'/pushDevices'):
            has_device=True
            try:
                f=fields(device)
                if string(f,'invalidated') in ('HTTP_404','HTTP_410'):
                    diagnostics['expired_subscription']+=1;continue
                age=(datetime.now(timezone.utc)-datetime.fromisoformat(f['updatedAt']['timestampValue'].replace('Z','+00:00'))).total_seconds()
                sub=json.loads(string(f,'subscription'))
                if not 0<=age<=90*86400:
                    diagnostics['stale_subscription']+=1;continue
                if not audit.valid_subscription(sub,public):
                    diagnostics['invalid_subscription']+=1;continue
                digest=hashlib.sha256(sub['endpoint'].encode()).hexdigest()
                if digest in seen:
                    diagnostics['duplicate_endpoint']+=1;continue
                seen.add(digest)
                diagnostics['eligible_devices']+=1
                yield uid,device['name'].rsplit('/',1)[1],digest,sub
            except (ValueError,TypeError,KeyError):diagnostics['invalid_subscription']+=1;continue
        if not has_device:diagnostics['profiles_without_device']+=1

def deliver_once(sub,title,body,private,url='/',ttl=3600):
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
            res=webpush(subscription_info={'endpoint':sub['endpoint'],'keys':sub['keys']},data=json.dumps({'title':title,'body':body,'url':url}),vapid_private_key=Vapid.from_der(private.encode('ascii')),vapid_claims={'sub':'mailto:contact@tivi5.github.io','aud':endpoint.scheme+'://'+endpoint.netloc,'exp':int(datetime.now(timezone.utc).timestamp())+3600},ttl=ttl,timeout=20,requests_session=session)
        return ('accepted' if 200<=res.status_code<300 else 'HTTP_'+str(res.status_code),res.headers.get('Retry-After'))
    except WebPushException as e:
        return ('HTTP_'+str(e.response.status_code),e.response.headers.get('Retry-After')) if e.response is not None else ('uncertain',None)
    except Exception:return 'uncertain',None
def retry_delay(status,header):
    # Explicit temporary refusals only. Ambiguous timeouts are never retried.
    if status not in ('HTTP_429','HTTP_503'):return None
    if header:
        try:delay=max(1,int(header))
        except (ValueError,TypeError):
            try:
                from email.utils import parsedate_to_datetime
                delay=max(1,int((parsedate_to_datetime(header)-datetime.now(timezone.utc)).total_seconds())+1)
            except Exception:return None
    else:delay=4
    return delay if delay<=15 else None

def deliver(sub,title,body,private,url='/',before_retry=None,ttl=3600):
    status,header=deliver_once(sub,title,body,private,url,ttl)
    delay=retry_delay(status,header)
    if delay is not None and before_retry is not None:
        time.sleep(delay)
        if before_retry():status,_=deliver_once(sub,title,body,private,url,ttl)
    return status

def current_subscription(uid,device,sub,category,alert_id=None):
    userpath='users/'+urllib.parse.quote(uid,safe='')
    try:
        user=fields(request(userpath))
        pref=user.get('notifications',{}).get('mapValue',{}).get('fields',{})
        current=fields(request(userpath+'/pushDevices/'+urllib.parse.quote(device,safe='')))
        if alert_id:
            alert=fields(request('breakingNews/current'))
            if string(alert,'id')!=alert_id or alert.get('active',{}).get('booleanValue') is not True:return False
        return pref.get(category,{}).get('booleanValue') is True and not string(current,'invalidated') and json.loads(string(current,'subscription'))==sub
    except (ValueError,KeyError,TypeError,urllib.error.URLError):return False

def invalidate_registration(uid,device,sub,status):
    # Conditional tombstone: no valid replacement or opt-out can be overwritten.
    if status not in ('HTTP_404','HTTP_410'):return
    path='users/'+urllib.parse.quote(uid,safe='')+'/pushDevices/'+urllib.parse.quote(device,safe='')
    try:
        current=request(path)
        if json.loads(string(fields(current),'subscription'))==sub:
            patch(path,current,invalidated=status)
    except (ValueError,KeyError,TypeError,urllib.error.URLError):pass

def campaign_ttl(category,cid):
    return 4*3600 if category=='morning' else 1800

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
        expiry=number(f,'expiresEpoch') or due+3600
        if category not in ('morning','special') or not (0<len(title)<=80 and 0<len(body)<=240):
            patch(path,doc,status='expired_or_invalid',reason='invalid_campaign');continue
        if now>expiry:
            patch(path,doc,status='expired_or_invalid',reason='missed_window');print(json.dumps({'campaign':cid,'status':'expired','reason':'missed_window'}));continue
        if category=='morning' and (cid.startswith('booster-') or string(f,'kind')!='manual'):
            target=datetime.fromtimestamp(due,daily.PARIS).date().isoformat()
            today=datetime.now(daily.PARIS).date().isoformat()
            if target!=today or datetime.now(daily.PARIS).hour<6 or (cid.startswith('booster-') and datetime.now(daily.PARIS).hour>=12) or not daily.verify(today):
                print('Morning campaign withheld: public edition unavailable');continue
        url='/'
        if cid.startswith('alert-'):
            match=re.fullmatch(r'alert-([0-9a-f-]{36})(?:-([0-9a-f-]{36}))?',cid)
            if not match:
                patch(path,doc,status='expired_or_invalid');continue
            alert_id=match.group(1)
            try: alert=fields(request('breakingNews/current'))
            except urllib.error.HTTPError as e:
                if e.code==404: patch(path,doc,status='expired_or_invalid');continue
                raise
            if category!='special' or string(alert,'id')!=alert_id or alert.get('active',{}).get('booleanValue') is not True:
                patch(path,doc,status='expired_or_invalid');continue
            url='/?alert='+urllib.parse.quote(alert_id,safe='')
        # Claim before delivering. A crash leaves a visible sending state; never blindly retry.
        try:claimed=patch(path,doc,status='sending')
        except urllib.error.HTTPError as e:
            if e.code in (409,412):continue
            raise
        accepted=failed=skipped=0
        reasons=Counter()
        diagnostics=Counter()
        retry_budget=3
        for uid,device,digest,sub in eligible(category,public,diagnostics):
            # Recheck both registration and preference immediately before delivery.
            try:
                user=fields(request('users/'+urllib.parse.quote(uid,safe='')))
                pref=user.get('notifications',{}).get('mapValue',{}).get('fields',{})
                current=fields(request('users/'+urllib.parse.quote(uid,safe='')+'/pushDevices/'+urllib.parse.quote(device,safe='')))
                if pref.get(category,{}).get('booleanValue') is not True or string(current,'invalidated') or json.loads(string(current,'subscription'))!=sub:skipped+=1;continue
            except (ValueError,KeyError):skipped+=1;continue
            except urllib.error.HTTPError as e:
                if e.code==404:skipped+=1;continue
                raise
            delivery='pushDeliveries/'+hashlib.sha256((cid+':'+digest).encode()).hexdigest()
            try:record=request(delivery,'PATCH',packed(campaign=cid,status='claimed'),{'currentDocument.exists':'false'})
            except urllib.error.HTTPError as e:
                if e.code in (409,412):skipped+=1;continue
                raise
            def retry_check():
                return current_subscription(uid,device,sub,category,alert_id if cid.startswith('alert-') else None)
            # Bound additional delays in a single campaign even with many devices.
            def limited_retry():
                nonlocal retry_budget
                retry_budget-=1
                return retry_check()
            result=deliver(sub,title,body,string(key,'private'),url,before_retry=limited_retry if retry_budget>0 else None,ttl=campaign_ttl(category,cid))
            patch(delivery,record,status=result)
            if result=='accepted':accepted+=1
            else:
                failed+=1;reasons[result]+=1
                invalidate_registration(uid,device,sub,result)
        status='completed' if accepted or failed else 'no_recipients' if not skipped else 'no_delivery'
        patch(path,claimed,status=status,accepted=accepted,failed=failed,skipped=skipped,failureReasons=json.dumps(dict(reasons)),audienceDiagnostics=json.dumps(dict(diagnostics)),finishedEpoch=int(time.time()))
        print(json.dumps({'campaign':cid,'status':status,'accepted':accepted,'failed':failed,'skipped':skipped,'failureReasons':dict(reasons),'audienceDiagnostics':dict(diagnostics)}))
if __name__=='__main__':main()
