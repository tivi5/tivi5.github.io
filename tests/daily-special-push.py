"""Offline regression: special morning copy and one campaign per published edition."""
import json, subprocess, unittest, urllib.error
from datetime import datetime
from pathlib import Path
from unittest.mock import patch
from importlib.machinery import SourceFileLoader

ROOT=Path(__file__).resolve().parent.parent
daily=SourceFileLoader('daily',str(ROOT/'backend/daily-push.py')).load_module()
CATALOG=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require(process.argv[1]).catalog))',str(ROOT/'notification-copy.js')],text=True))
DAY='2026-12-29'
class Clock(datetime):
    @classmethod
    def now(cls,tz=None):
        return cls(2026,12,29,6,0,tzinfo=tz)

def edition(**flags):
    return {'date':DAY,'label':'édition quotidienne','stories':[{
        'cat':'info','title':'Carte '+str(i),'fact':'Fait synthétique','why':'Contexte','image':'https://example.test/illustration.png',
        'key':{'type':'number'},'sources':[['Source A','https://a.example.test/article'],['Source B','https://b.example.test/article']],
        'imageCredit':{'author':'Test','caption':'Test','license':'CC0','url':'https://example.test/photo','licenseUrl':'https://example.test/license'}
    } for i in range(5)],**flags}

def make_fetch(editions):
    def fetch(path):
        if not path:return '<script src="./editions-v164.js"></script>'
        return 'window.TIVI5_EDITIONS = '+json.dumps({'schema':1,'editions':editions})+';'
    return fetch

class Sender:
    def __init__(self):self.campaigns={}
    def packed(self,**kwargs):return kwargs
    def request(self,path,method='GET',data=None,query=None):
        if method=='GET':
            if path not in self.campaigns:raise urllib.error.HTTPError(path,404,'missing',None,None)
            return self.campaigns[path]
        assert method=='PATCH' and query=={'currentDocument.exists':'false'}
        assert path not in self.campaigns
        self.campaigns[path]=data
        return data

class TestDaily(unittest.TestCase):
    def test_select(self):
        for item in (edition(special=True),edition(kind='special'),edition(label='Édition spéciale · événement')):
            self.assertIn(daily.select_copy(DAY,item,CATALOG),CATALOG['specialMorning'])
        normal=edition();normal['stories'][0]['cat']='special'
        self.assertIn(daily.select_copy(DAY,normal,CATALOG),CATALOG['morning'])
        self.assertIn(daily.select_copy(DAY,edition(special='true'),CATALOG),CATALOG['morning'])
        self.assertEqual(daily.select_copy('2026-12-25',edition(),CATALOG)['iosTitle'],'Tout commence aujourd’hui. 🩷')
        for item in CATALOG['specialMorning']:
            self.assertTrue(0<len(item['iosTitle'])<=80 and 0<len(item['body'])<=240)
    def test_iran_copy_is_scoped_to_the_requested_edition(self):
        iran=edition(special=True,label='édition spéciale · Iran')
        copy=daily.select_copy('2027-01-02',iran,CATALOG)
        self.assertEqual(copy['iosTitle'],'🚨 Édition spéciale · Iran')
        self.assertIn('faits confirmés',copy['body'])
        self.assertIn(daily.select_copy('2027-01-03',iran,CATALOG),CATALOG['specialMorning'])
        self.assertIn(daily.select_copy('2027-01-02',edition(special=True),CATALOG),CATALOG['specialMorning'])
        self.assertIn(daily.select_copy('2027-01-02',edition(),CATALOG),CATALOG['morning'])
    def test_public_validation_and_unique_campaign(self):
        sender=Sender()
        with patch.object(daily,'datetime',Clock),patch.object(daily,'fetch',make_fetch([edition(special=True)])):
            daily.prepare(sender);daily.prepare(sender)
        self.assertEqual(list(sender.campaigns),['pushCampaigns/booster-'+DAY])
        c=next(iter(sender.campaigns.values()))
        self.assertEqual(c['audience'],'morning')
        self.assertEqual(c['title'],'🚨 Édition spéciale')
        self.assertIn(c['body'],[x['body'] for x in CATALOG['specialMorning']])
    def test_incomplete_or_duplicate_blocked(self):
        for items in ([edition(stories=[])],[edition(),edition(special=True)],[]):
            sender=Sender()
            with patch.object(daily,'datetime',Clock),patch.object(daily,'fetch',make_fetch(items)):
                daily.prepare(sender)
            self.assertFalse(sender.campaigns)
            self.assertNotIn(DAY,daily._verified_editions)
    def test_normal_after_special(self):
        for special in (True,False):
            sender=Sender()
            with patch.object(daily,'datetime',Clock),patch.object(daily,'fetch',make_fetch([edition(special=special)])):
                daily.prepare(sender)
            c=next(iter(sender.campaigns.values()))
            self.assertIn(c['body'],[x['body'] for x in CATALOG['specialMorning' if special else 'morning']])

if __name__=='__main__':unittest.main()
