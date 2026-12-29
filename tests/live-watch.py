import importlib.util
import pathlib
import unittest
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('watch',pathlib.Path(__file__).resolve().parents[1]/'scripts/live_watch.py')
w=importlib.util.module_from_spec(spec);spec.loader.exec_module(w)
NOW=w.stamp('2026-12-29T14:00:00Z')
class Watch(unittest.TestCase):
    def test_rss(self):
        raw=b'<rss><channel><item><title>Communique de test</title><link>https://www.senat.fr/test</link><pubDate>Tue, 29 Dec 2026 13:00:00 GMT</pubDate></item><item><title>Trop ancien</title><link>https://www.senat.fr/old</link><pubDate>Tue, 01 Dec 2026 13:00:00 GMT</pubDate></item></channel></rss>'
        self.assertEqual(len(w.parse_rss(raw,'Senat',NOW)),1)
    def row(self,**changes):
        row={'id':'abcdefghijk','snippet':{'title':'Test','channelId':next(iter(w.CHANNELS)), 'liveBroadcastContent':'live'}, 'status':{'embeddable':True},'liveStreamingDetails':{'scheduledStartTime':'2026-12-29T13:00:00Z','actualStartTime':'2026-12-29T13:15:00Z'}}
        row['liveStreamingDetails'].update(changes);return row
    def test_live(self):
        self.assertEqual(w.video_events([self.row()],NOW)[0]['status'],'confirmed')
    def test_wait(self):
        self.assertEqual(w.video_events([self.row(actualStartTime='')],NOW)[0]['status'],'planned')
    def test_finished(self):
        self.assertEqual(w.video_events([self.row(actualEndTime='2026-12-29T13:59:00Z')],NOW),[])
    def test_embed_refused(self):
        r=self.row();r['status']['embeddable']=False
        self.assertEqual(w.video_events([r],NOW),[])
    def test_channel(self):
        r=self.row();r['snippet']['channelId']='unknown'
        self.assertEqual(w.video_events([r],NOW),[])
    def test_fail_safe(self):
        prior=w.video_events([self.row()],NOW-3600000)
        with patch.object(w,'read',side_effect=TimeoutError),patch.object(w,'api',side_effect=TimeoutError):
            data=w.scan({'events':prior},NOW,'secret')
        self.assertEqual(data['events'][0]['checked'],NOW-3600000)
        self.assertNotIn('secret',str(data))
    def test_un_agenda_and_channel(self):
        html=b'<h2>Live Now</h2><a href="/en/asset/test"><h3>Security Council - test meeting</h3></a><h2>Coming Up</h2><h4>General Assembly - test</h4><h2>Previously</h2><h3>Old</h3>'
        agenda=w.parse_un_agenda(html,NOW)
        self.assertEqual(len(agenda),2)
        self.assertEqual(agenda[0]['status'],'announced_live')
        self.assertEqual(agenda[0]['url'],'https://webtv.un.org/en/asset/test')
        self.assertEqual(w.CHANNELS['UC5O114-PQNYkurlTg6hekZw'],'Nations unies')
        r=self.row();r['snippet'].update(channelId='UC5O114-PQNYkurlTg6hekZw',title='Security Council - test')
        self.assertEqual(w.video_events([r],NOW)[0]['priority'],100)
        r['snippet']['title']='United Nations - LIVE';self.assertEqual(w.video_events([r],NOW),[])
    def test_budget_and_metadata(self):
        r=self.row();r['snippet'].update(channelId='UC5O114-PQNYkurlTg6hekZw',title='Security Council - test')
        atom=b'<feed xmlns:yt="http://www.youtube.com/xml/schemas/2015"><entry><yt:videoId>abcdefghijk</yt:videoId></entry></feed>'
        def provider(method,key,**kw):
            if method=='search':return {'items':[]}
            return {'items':[r]}
        with patch.object(w,'read',return_value=atom),patch.object(w,'api',side_effect=provider):
            out=w.scan({},NOW,'secret')
        self.assertEqual(out['events'][0]['status'],'confirmed')
        self.assertEqual(out['events'][0]['channelId'],'UC5O114-PQNYkurlTg6hekZw')
        self.assertLessEqual(out['searchBudget']['count'],w.SEARCH_CAP)
    def test_no_key(self):
        with patch.object(w,'read',return_value=b'<rss/>'),patch.object(w,'api') as api:
            data=w.scan({},NOW,'')
        api.assert_not_called();self.assertEqual(data['events'],[])
    def test_v175_decision_and_un(self):
        title="Threats to international peace and security (Cuba) - Security Council"
        self.assertEqual(w.editorial_decision(title,"Nations unies",[],NOW)["action"],"break")
        self.assertEqual(w.editorial_decision("Security Council - routine meeting","Nations unies",[],NOW)["action"],"keep")
        self.assertEqual(w.editorial_decision("Security Council Media Stakeout","Nations unies",[],NOW)["action"],"keep")
        url="https://webtv.un.org/en/asset/k1d/k1dkmbjo9l"
        raw=("<title>"+title+" | UN Web TV</title><script src='"+w.UN_PLAYER+"'></script><script>const kentryID = '1_dkmbjo9l'; const config={provider:{uiConfId:49754663,partnerId:2503451}};</script>").encode()
        self.assertEqual(w.un_asset(raw,url)[0],"1_dkmbjo9l")
        self.assertIsNone(w.un_asset(raw,"https://wrong.test/en/asset/k1d/k1dkmbjo9l"))
        self.assertIsNone(w.un_asset(raw.replace(b"2503451",b"1234"),url))
        for status,expected in [(True,"confirmed"),(None,"planned"),(False,None)]:
            ag=[{"title":title,"url":url,"status":"announced_live"}]
            with patch.object(w,"read",return_value=raw),patch.object(w,"un_live_status",return_value=status):
                found,_=w.un_events(ag,{},[],NOW)
            self.assertEqual(found[0]["status"] if found else None,expected)
            if found:self.assertEqual(found[0]["probe"],status is None)
        with patch.object(w,"read",return_value=b'{"objectType":"KalturaAPIException"}'):
            self.assertIsNone(w.un_live_status("1_dkmbjo9l"))
if __name__=='__main__':unittest.main()
