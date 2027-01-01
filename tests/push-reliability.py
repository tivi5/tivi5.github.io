"""Offline push reliability checks. No Firebase calls or Web Push traffic."""
import json, unittest, urllib.error
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from unittest.mock import patch
from importlib.machinery import SourceFileLoader
ROOT=Path(__file__).resolve().parent.parent
m=SourceFileLoader('sender',str(ROOT/'backend/public-push-send.py')).load_module()
def doc(name,**fields):
    return {'name':name,'fields':m.packed(**fields)['fields'],'updateTime':'test'}
def sub(endpoint):
    return {'endpoint':endpoint,'keys':{'p256dh':'test','auth':'test'},'vapid':'public'}
def device(uid,id,endpoint,invalidated=''):
    d=doc('users/'+uid+'/pushDevices/'+id,subscription=json.dumps(sub(endpoint)),invalidated=invalidated)
    d['fields']['updatedAt']={'timestampValue':datetime.now(timezone.utc).isoformat()}
    return d
def profile(uid):
    d=doc('users/'+uid)
    d['fields']['notifications']={'mapValue':{'fields':{'morning':{'booleanValue':True}}}}
    return d
class Tests(unittest.TestCase):
    def test_multi_device_and_exclusions(self):
        a='https://web.push.apple.com/apple-phone';b='https://web.push.apple.com/apple-tablet'
        data={'users':[profile('one'),profile('two'),profile('three')],'users/one/pushDevices':[device('one','phone',a),device('one','tablet',b),device('one','duplicate',b)],'users/two/pushDevices':[device('two','expired',a,'HTTP_410')],'users/three/pushDevices':[]}
        stats=Counter()
        with patch.object(m.audit,'pages',side_effect=lambda path:iter(data[path])):
            out=list(m.eligible('morning','public',stats))
        self.assertEqual([x[1] for x in out],['phone','tablet'])
        self.assertEqual(stats,{'opted_in_profiles':3,'eligible_devices':2,'duplicate_endpoint':1,'expired_subscription':1,'profiles_without_device':1})
    def test_ttl_and_retry_only_explicit(self):
        self.assertEqual(m.campaign_ttl('morning','booster-today'),14400)
        self.assertEqual(m.campaign_ttl('special','alert'),1800)
        with patch.object(m,'deliver_once',side_effect=[('HTTP_503','1'),('accepted',None)]) as send,patch.object(m.time,'sleep'):
            self.assertEqual(m.deliver({},'t','b','k',before_retry=lambda:True,ttl=1800),'accepted')
            self.assertEqual(send.call_count,2);self.assertEqual(send.call_args.args[-1],1800)
        with patch.object(m,'deliver_once',return_value=('uncertain',None)) as send:
            self.assertEqual(m.deliver({},'t','b','k',before_retry=lambda:True),'uncertain');self.assertEqual(send.call_count,1)
    def test_expired_not_sent_and_empty_campaign_visible(self):
        now=int(datetime.now(timezone.utc).timestamp())
        campaigns=[doc('pushCampaigns/old',status='queued',title='t',body='b',audience='morning',dueEpoch=now-8000,expiresEpoch=now-1,kind='manual'),doc('pushCampaigns/scheduled-new',status='queued',title='t',body='b',audience='morning',dueEpoch=now-1,expiresEpoch=now+100,kind='manual')]
        updates=[]
        def update(path,d,**kw):
            updates.append((path,kw));return d
        with patch.dict(m.os.environ,{'PUBLIC_PUSH_ENABLED':'true','PUBLIC_PUSH_MODE':'live'}),patch.object(m,'request',return_value=doc('key',public='public')),patch.object(m.audit,'pages',side_effect=lambda path:iter(campaigns if path=='pushCampaigns' else [])),patch.object(m,'patch',side_effect=update),patch.object(m,'deliver') as send:
            m.main()
        self.assertFalse(send.called)
        self.assertEqual(updates[0][1]['reason'],'missed_window')
        self.assertEqual(updates[-1][1]['status'],'no_recipients')
    def test_schedule_guard(self):
        source=(ROOT/'.github/workflows/public-push-send.yml').read_text()
        self.assertIn("cid.startswith('scheduled-') and not os.environ.get('DUE')",source)
        self.assertIn("Scheduled campaign missing due date",source)
if __name__=='__main__':unittest.main()
