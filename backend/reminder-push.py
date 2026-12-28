"""One reminder per reader per Paris day, only for a valid published edition."""
import hashlib,json,subprocess,urllib.parse,urllib.error
from datetime import datetime
from pathlib import Path

HOURS={'12:00','16:00','18:30','20:00'}

def eligible_profile(m, user, now):
    pref=user.get('notifications',{}).get('mapValue',{}).get('fields',{})
    if pref.get('reminder',{}).get('booleanValue') is not True:return False
    hour=m.string(pref,'hour')
    if hour not in HOURS:return False
    h,minute=map(int,hour.split(':'))
    delay=now.hour*60+now.minute-h*60-minute
    if not 0<=delay<60:return False
    day=now.date().isoformat()
    if m.string(user,'lastCompletedDate')==day:return False
    history=user.get('readingProgress',{}).get('mapValue',{}).get('fields',{})
    reads=history.get(day,{}).get('arrayValue',{}).get('values',[])
    completed={int(v['integerValue']) for v in reads if v.get('integerValue') in ('0','1','2','3','4',0,1,2,3,4)}
    return len(completed)<5

def run(m):
    if not (m.os.environ.get('PUBLIC_PUSH_ENABLED')=='true' and m.os.environ.get('PUBLIC_PUSH_MODE')=='live'):return
    now=datetime.now(m.daily.PARIS)
    if not 12<=now.hour<21:return
    day=now.date().isoformat()
    if not m.daily.verify(day):
        print('Reminders withheld: no valid public edition');return
    catalog=json.loads(subprocess.check_output(['node','-e',"console.log(JSON.stringify(require(process.argv[1]).catalog.reminder))",str(Path(__file__).resolve().parent.parent/'notification-copy.js')],text=True))
    item=catalog[now.date().toordinal()%len(catalog)]
    key=m.fields(m.request('studioPrivate/webPushKey'))
    public=m.string(key,'public')
    accepted=failed=0
    for uid,device,digest,sub in m.eligible('reminder',public):
        userpath='users/'+urllib.parse.quote(uid,safe='')
        try:
            profile=m.fields(m.request(userpath))
            current=m.fields(m.request(userpath+'/pushDevices/'+urllib.parse.quote(device,safe='')))
            if not eligible_profile(m,profile,datetime.now(m.daily.PARIS)) or m.string(current,'invalidated') or json.loads(m.string(current,'subscription'))!=sub:continue
        except (ValueError,KeyError):continue
        except urllib.error.HTTPError as e:
            if e.code==404:continue
            raise
        # Reserve by reader and day, plus endpoint and day to prevent shared-device duplicates.
        paths=['pushDeliveries/'+hashlib.sha256(('reminder-reader:'+day+':'+uid).encode()).hexdigest(),
               'pushDeliveries/'+hashlib.sha256(('reminder-device:'+day+':'+digest).encode()).hexdigest()]
        records=[]
        for path in paths:
            try:records.append((path,m.request(path,'PATCH',m.packed(campaign='reminder-'+day,status='claimed'),{'currentDocument.exists':'false'})))
            except urllib.error.HTTPError as e:
                if e.code in (409,412):break
                raise
        if len(records)!=2:continue
        result=m.deliver(sub,item['iosTitle'],item['body'],m.string(key,'private'))
        for path,record in records:m.patch(path,record,status=result)
        if result=='accepted':accepted+=1
        else:
            failed+=1
            m.invalidate_registration(uid,device,sub,result)
    print(json.dumps({'reminders':day,'accepted':accepted,'failed':failed}))
