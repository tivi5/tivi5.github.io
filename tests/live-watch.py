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
    def test_no_key(self):
        with patch.object(w,'read',return_value=b'<rss/>'),patch.object(w,'api') as api:
            data=w.scan({},NOW,'')
        api.assert_not_called();self.assertEqual(data['events'],[])
if __name__=='__main__':unittest.main()
