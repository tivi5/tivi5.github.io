"""Private Live lab: bounded RSS watch + optional official YouTube Data API.
No Codex, no model, no rewriting, no automatic alerts. Only public source metadata."""
import datetime as dt
import email.utils
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "live-data.json"
PARIS = ZoneInfo("Europe/Paris")
FEEDS = {
    "Assemblée nationale": "https://www.assemblee-nationale.fr/rss/communiques-de-presse.xml",
    "Sénat": "https://www.senat.fr/rss/presse.rss",
    "Sénat · vidéos": "https://videos.senat.fr/video/videos.rss",
    "France 24 · Monde": "https://www.france24.com/fr/monde/rss",
    "RFI": "https://www.rfi.fr/fr/rss",
    "Le Monde": "https://www.lemonde.fr/rss/une.xml",
}
CHANNELS = {
    "UCnflyRN1KOXDp6VM-_EZJgw": "Assemblée nationale",
    "UCK5wDULXMDasfob_yHPI2rQ": "Sénat",
}
ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
UA = "TIVI5-Live/1.0 (institutional feed monitor; https://tivi5.github.io)"
MAX = 2_000_000

def stamp(value):
    try:
        try:
            d = dt.datetime.fromisoformat(value.replace("Z", "+00:00"))
        except (ValueError, AttributeError):
            d = email.utils.parsedate_to_datetime(value)
        return int(d.timestamp()*1000) if d.tzinfo else 0
    except (ValueError, TypeError, AttributeError, OverflowError):
        return 0

def safe_url(v):
    try:
        u = urllib.parse.urlsplit(v)
        return v if u.scheme == "https" and u.hostname and not u.username and not u.password else ""
    except (TypeError, ValueError):
        return ""

def read(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA,"Accept":"application/xml, application/json, */*"}), timeout=12) as res:
        data = res.read(MAX+1)
        if len(data)>MAX: raise ValueError("response too large")
        return data

def text(v, limit):
    return " ".join(str(v or "").split())[:limit]

def parse_rss(raw, source, now):
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper(): raise ValueError("DTD not allowed")
    r = ET.fromstring(raw)
    def tag(x): return x.tag.split("}")[-1]
    result = []
    for item in r.iter():
        if tag(item) not in ("item","entry"): continue
        fields = {tag(x): x for x in item}
        def val(*names):
            for name in names:
                if name in fields and fields[name].text: return fields[name].text
            return ""
        link = val("link")
        if not link:
            link = next((x.attrib.get("href","") for x in item if tag(x)=="link" and x.attrib.get("rel","alternate")=="alternate"),"")
        title = text(val("title"),160)
        published = stamp(val("pubDate","published","updated","date"))
        if title and safe_url(link) and now-48*3600_000 <= published <= now+120_000:
            result.append({"title":title,"source":source,"url":link,"published":published})
    return sorted(result,key=lambda x:-x["published"])[:8]

def api(method, key, **params):
    q = urllib.parse.urlencode({**params, "key":key})
    return json.loads(read("https://www.googleapis.com/youtube/v3/"+method+"?"+q))

def video_events(rows, now):
    events=[]
    for row in rows:
        meta=row.get("snippet",{}); details=row.get("liveStreamingDetails",{}); status=row.get("status",{})
        id=row.get("id",""); channel=meta.get("channelId")
        if not ID.fullmatch(id) or channel not in CHANNELS or status.get("embeddable") is not True: continue
        actual=stamp(details.get("actualStartTime","")); scheduled=stamp(details.get("scheduledStartTime",""))
        end_actual=stamp(details.get("actualEndTime",""))
        if end_actual or not (scheduled or actual): continue
        start=actual or scheduled
        # A long event is refreshed from official metadata, never labeled live from its start time alone.
        end=max(stamp(details.get("scheduledEndTime","")),start+4*3600_000)
        end=min(end,start+24*3600_000)
        if actual and end<now: end=min(start+24*3600_000, now+3600_000)
        if end<=now or start>now+48*3600_000: continue
        live=bool(actual and not end_actual and meta.get("liveBroadcastContent")=="live")
        title=text(meta.get("title"),140)
        if not title: continue
        events.append({"id":"yt-"+id,"url":"https://www.youtube.com/watch?v="+id,"title":title,"source":CHANNELS[channel],"start":start,"end":end,"status":"confirmed" if live else "planned","checked":now,"origin":"scanner"})
    return sorted(events,key=lambda e:(e["start"],e["id"]))[:40]

def scan(old, now, key):
    sources=[]; headlines=[]
    for name,url in FEEDS.items():
        try:
            found=parse_rss(read(url),name,now)
            headlines.extend(found);sources.append({"name":name,"status":"ok"})
        except Exception as e:
            # No exception URL or API key emitted.
            print(name+": "+type(e).__name__)
            headlines.extend(x for x in old.get("headlines",[]) if x.get("source")==name and now-48*3600_000<=x.get("published",0)<=now)
            sources.append({"name":name,"status":"indisponible"})
    headlines=sorted({x["url"]:x for x in headlines}.values(),key=lambda x:-x["published"])[:64]
    prior=[e for e in old.get("events",[]) if e.get("end",0)>now]
    events=[]; status="veille presse et institutions · direct automatique non configuré"
    if key:
        try:
            ids={m.group(1) for e in prior if (m:=re.search(r"v=([\w-]{11})$",e.get("url","")))}
            # Two channels, two event types, every ~2h at most. Cheap status polls on known IDs each run.
            discovery=int(old.get("lastDiscovery",0))
            if now-discovery>=110*60_000:
                for channel in CHANNELS:
                    for kind in ("live","upcoming"):
                        data=api("search",key,part="snippet",channelId=channel,type="video",eventType=kind,maxResults=12)
                        ids.update(x["id"]["videoId"] for x in data.get("items",[]) if ID.fullmatch(x.get("id",{}).get("videoId","")))
                discovery=now
            videos=[]
            for offset in range(0,len(ids),50):
                chunk=sorted(ids)[offset:offset+50]
                videos.extend(api("videos",key,part="snippet,liveStreamingDetails,status",id=",".join(chunk)).get("items",[]))
            events=video_events(videos,now)
            status="veille presse et institutions · signaux YouTube officiels"
            sources.append({"name":"YouTube officiel","status":"ok"})
        except Exception as e:
            print("YouTube: "+type(e).__name__)
            # Do not refresh old timestamps on errors. Client expires stale confirmation.
            events=prior;discovery=int(old.get("lastDiscovery",0));status="veille presse et institutions · contrôle des directs indisponible"
            sources.append({"name":"YouTube officiel","status":"indisponible"})
    else: discovery=0
    result={"schema":1,"status":status,"sources":sources,"headlines":headlines,"events":events,"lastDiscovery":discovery}
    unchanged=all(old.get(k)==v for k,v in result.items())
    result["scannedAt"]=old.get("scannedAt",now) if unchanged else now
    return result

def main():
    now=dt.datetime.now(dt.timezone.utc)
    if not 6<=now.astimezone(PARIS).hour<24 and "--force" not in sys.argv:
        print("Hors antenne, aucune collecte.");return
    local=now.astimezone(PARIS)
    if local.hour==6 and local.minute<30 and "--force" not in sys.argv:
        # Keep the morning publication lane clear if the essentials are running late.
        try:
            catalog=json.loads((ROOT/"editions-v164.js").read_text().split("=",1)[1].strip().rstrip(";"))
            if not any(e.get("date")==local.date().isoformat() and len(e.get("stories",[]))==5 for e in catalog.get("editions",[])):
                print("Édition du matin en attente ; veille reportée.");return
        except Exception:
            print("Catalogue non vérifiable ; veille reportée.");return
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    new=scan(old,int(now.timestamp()*1000),os.getenv("YOUTUBE_DATA_API_KEY",""))
    if new!=old:
        OUT.write_text(json.dumps(new,ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
    print("Veille:",len(new["headlines"]),"titres,",len(new["events"]),"signaux.")
if __name__=="__main__": main()
