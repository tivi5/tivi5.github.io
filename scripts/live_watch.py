"""Private Live lab: bounded RSS watch + optional official YouTube Data API.
No Codex, no model, no rewriting, no automatic alerts. Only public source metadata."""
import datetime as dt
import email.utils
from html.parser import HTMLParser
from concurrent.futures import ThreadPoolExecutor
import json
import os
import re
import sys
import urllib.parse
import urllib.request
import unicodedata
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
    "UC5O114-PQNYkurlTg6hekZw": "Nations unies",
    "UCnflyRN1KOXDp6VM-_EZJgw": "Assemblée nationale",
    "UCK5wDULXMDasfob_yHPI2rQ": "Sénat",
}
ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
UA = "TIVI5-Live/1.0 (institutional feed monitor; https://tivi5.github.io)"
MAX = 2_000_000
UN_WEBTV = "https://webtv.un.org/en/webtv"
UN_PLAYER = "https://cdnapisec.kaltura.com/p/2503451/embedPlaykitJs/uiconf_id/49754663"
UN_ASSET = re.compile(r"^https://webtv\.un\.org/(?:en|fr)/asset/k[a-z0-9]{2}/k[0-9a-z]{9}$")
PACIFIC = ZoneInfo("America/Los_Angeles")
SEARCH_CAP = 72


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

class AgendaHTML(HTMLParser):
    """Read public headings/links, never infer a verified video or a real start time."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.heading=None; self.buf=[]; self.href=""; self.anchor=""; self.section=""; self.items=[]
    def handle_starttag(self,tag,attrs):
        attrs=dict(attrs)
        if tag=="a": self.anchor=attrs.get("href","")
        if tag in ("h2","h3","h4","h5","h6"):
            self.heading=tag;self.buf=[];self.href=self.anchor
        if tag=="a" and self.heading: self.href=self.anchor
    def handle_data(self,data):
        if self.heading:self.buf.append(data)
    def handle_endtag(self,tag):
        if tag=="a":self.anchor=""
        if tag!=self.heading:return
        value=text("".join(self.buf),180); self.heading=None
        lower=value.lower()
        if lower in ("live now","coming up","previously"):
            self.section={"live now":"announced_live","coming up":"upcoming","previously":"previous"}[lower];return
        if tag not in ("h3","h4") or self.section not in ("upcoming","announced_live") or not value:return
        if "24 hour" in lower or lower in ("meetings & events","live schedule","security council","general assembly","media stakeouts","press conferences"):return
        url=urllib.parse.urljoin(UN_WEBTV,self.href or "")
        if urllib.parse.urlsplit(url).hostname!="webtv.un.org":url=UN_WEBTV
        self.items.append({"title":value,"source":"Nations unies · UN Web TV","url":url,"status":self.section})
def parse_un_agenda(raw,now):
    parser=AgendaHTML();parser.feed(raw.decode("utf-8","replace"))
    seen=set();out=[]
    for item in parser.items:
        if item["title"] in seen:continue
        seen.add(item["title"]);out.append({**item,"checked":now})
    return out[:24]

def channel_rss_ids(raw):
    if b"<!DOCTYPE" in raw.upper() or b"<!ENTITY" in raw.upper():raise ValueError("DTD")
    root=ET.fromstring(raw)
    return {x.text for x in root.iter() if x.tag.split("}")[-1]=="videoId" and ID.fullmatch(x.text or "")}

def editorial_priority(title,source):
    t=title.lower()
    # Deterministic editorial policy, not a claim that Mistral analyzed the event.
    if source=="Nations unies":
        if re.search(r"24.?7|24 hour|24/7|united nations - live|pre.recorded",t):return 0
        if "security council" in t or "conseil de sécurité" in t:return 100
        if "general assembly" in t or "assemblée générale" in t:return 85
        if "press briefing" in t or "press conference" in t or "stakeout" in t:return 65
        return 40
    if re.search(r"questions au gouvernement|séance publique|déclaration du gouvernement|motion de censure",t):return 90
    return 45

def fold(value):
    return "".join(c for c in unicodedata.normalize("NFD",str(value).lower()) if unicodedata.category(c)!="Mn")

def editorial_decision(title, source, headlines, now):
    """Bounded, auditable editorial desk; never infer facts from a model or a headline."""
    t=fold(title)
    # Routine institutional sessions and continuous channels are not breaking news.
    urgent=bool(re.search(r"emergency|urgent|extraordinary|exceptionnel|threats? to international peace|menaces? contre la paix|motion de censure|declaration du gouvernement|vote de confiance",t))
    council=bool(re.search(r"security council|conseil de securite|threats? to international peace|menaces? contre la paix",t))
    routine=bool(re.search(r"committee on|comite des|side event|24.?7|24 hour|stakeout|press briefing|press conference|conference de presse",t))
    # A specific subject, matched in independent recent editorial feeds, raises priority.
    subjects=set(re.findall(r"\(([a-z][a-z -]{2,45})\)",t))
    words=set(re.findall(r"[a-z]{4,}",t))-set("security council threats international peace meeting nations united general assembly session public official seance nationale parlement conseil securite internationale reunion urgence".split())
    topics={x for x in subjects if not re.fullmatch(r"\d+.*|part .*|meeting.*",x)}
    topics|=words
    evidence=[]
    for h in headlines:
        if not now-6*3600_000<=h.get("published",0)<=now+120_000:continue
        ht=fold(h.get("title",""))
        if any(re.search(r"\b"+re.escape(w)+r"\b",ht) for w in topics) and re.search(r"urgence|urgent|frapp|crise|attaque|conseil de securite|conflict|guerre|censure|confiance|rupture",ht):
            if h.get("source") not in {x["source"] for x in evidence}:
                evidence.append({"source":h["source"],"title":h["title"],"url":h["url"]})
    major=not routine and (urgent and (council or "general assembly" in t or "assemblee generale" in t or source in ("Assemblée nationale","Sénat")) or council and len(evidence)>=2)
    return {"action":"break" if major else "keep","reason":"Événement institutionnel majeur ou exceptionnel" if major and urgent else "Sujet institutionnel recoupé par plusieurs rédactions" if major else "Rendez-vous ordinaire ou importance insuffisamment établie","evidence":evidence[:3],"at":now}

def un_asset(raw, url):
    """Read only the public UN player configuration; never execute source HTML."""
    if not UN_ASSET.fullmatch(url):return None
    h=raw.decode("utf-8","replace")
    if UN_PLAYER not in h or not re.search(r"partnerId\s*:\s*2503451\b",h) or not re.search(r"uiConfId\s*:\s*49754663\b",h):return None
    m=re.search(r"const\s+kentryID\s*=\s*['\"](1_[a-z0-9]{8})['\"]",h)
    if not m:return None
    # The canonical title is often longer than the truncated schedule title.
    title=re.search(r"<title[^>]*>(.*?)</title>",h,re.I|re.S)
    import html
    name=text(html.unescape(title.group(1)).split("| UN Web TV")[0],140) if title else ""
    return m.group(1),name

def un_live_status(entry):
    """Public Kaltura isLive API, not a bypass of protected playback. Fail closed."""
    q=urllib.parse.urlencode({"format":1,"partnerId":2503451,"entryId":entry,"protocol":"auto"})
    try:
        v=json.loads(read("https://www.kaltura.com/api_v3/service/livestream/action/islive?"+q))
        if v is True or v is False:return v
    except Exception:pass
    return None

def un_events(agenda, old, headlines, now):
    prior={e["id"]:e for e in old.get("events",[]) if e.get("provider")=="un-webtv"}
    events=[]; diagnostics=[]; decisions=[]
    # Only current official announcements, bounded to avoid overloading the provider.
    for a in [x for x in agenda if x["status"]=="announced_live"][:6]:
        decision=editorial_decision(a["title"],"Nations unies",headlines,now)
        a["editorial"]=decision
        if not UN_ASSET.fullmatch(a["url"]):continue
        try:found=un_asset(read(a["url"]),a["url"])
        except Exception:found=None
        if not found:
            diagnostics.append("configuration absente");continue
        entry,title=found;title=title or a["title"];decision=editorial_decision(title,"Nations unies",headlines,now)
        a["editorial"]=decision
        live=un_live_status(entry)
        a["videoStatus"]="verified_live" if live is True else "not_live" if live is False else "player_check"
        diagnostics.append(a["videoStatus"])
        if live is False:continue
        # Unknown API status permits an invisible, consented player probe only. No replay on air.
        if live is None and decision["action"]!="break":continue
        id="un-"+entry;start=prior.get(id,{}).get("start",now-1000)
        if now-start>12*3600_000:continue
        events.append({"id":id,"provider":"un-webtv","entryId":entry,"url":a["url"],"title":title,"source":"Nations unies · UN Web TV","start":start,"end":min(start+24*3600_000,now+15*60_000),"status":"confirmed" if live is True else "planned","probe":live is None,"checked":now,"origin":"scanner","channelId":"un-webtv","priority":100 if decision["action"]=="break" else 40,"editorial":decision})
    return events,diagnostics

def api(method, key, **params):
    q = urllib.parse.urlencode({**params, "key":key})
    return json.loads(read("https://www.googleapis.com/youtube/v3/"+method+"?"+q))

def video_events(rows, now):
    events=[]
    for row in rows:
        meta=row.get("snippet",{}); details=row.get("liveStreamingDetails",{}); status=row.get("status",{})
        id=row.get("id",""); channel=meta.get("channelId")
        if not ID.fullmatch(id) or channel not in CHANNELS or status.get("embeddable") is not True or status.get("privacyStatus","public")!="public": continue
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
        priority=editorial_priority(title,CHANNELS[channel])
        if priority==0:continue
        events.append({"id":"yt-"+id,"url":"https://www.youtube.com/watch?v="+id,"title":title,"source":CHANNELS[channel],"start":start,"end":end,"status":"confirmed" if live else "planned","checked":now,"origin":"scanner","channelId":channel,"priority":priority})
    return sorted(events,key=lambda e:(e["start"],e["id"]))[:40]

def scan(old, now, key):
    sources=[]; headlines=[];agenda=[]
    def rss(pair):
        name,url=pair
        try:return name,parse_rss(read(url),name,now),True
        except Exception:return name,[x for x in old.get("headlines",[]) if x.get("source")==name and now-48*3600_000<=x.get("published",0)<=now],False
    with ThreadPoolExecutor(max_workers=6) as pool:
        for name,found,ok in pool.map(rss,FEEDS.items()):
            headlines.extend(found);sources.append({"name":name,"status":"ok" if ok else "indisponible"})
    try:
        agenda=parse_un_agenda(read(UN_WEBTV),now)
        sources.append({"name":"UN Web TV","status":"ok" if agenda else "agenda vide ou structure non reconnue"})
    except Exception:
        sources.append({"name":"UN Web TV","status":"indisponible"})
    headlines=sorted({x["url"]:x for x in headlines}.values(),key=lambda x:-x["published"])[:64]
    prior=[e for e in old.get("events",[]) if e.get("end",0)>now and e.get("provider")!="un-webtv"]
    events=[]; status="agenda institutionnel · clé YouTube absente, directs non vérifiables"
    discovery=old.get("discoveryByChannel",{}) if isinstance(old.get("discoveryByChannel"),dict) else {}
    day=dt.datetime.fromtimestamp(now/1000,dt.timezone.utc).astimezone(PACIFIC).date().isoformat()
    budget=old.get("searchBudget",{});count=int(budget.get("count",0)) if budget.get("day")==day else 0
    if key:
        try:
            ids={m.group(1) for e in prior if (m:=re.search(r"v=([\w-]{11})$",e.get("url","")))}
            # Public Atom feeds are discovery only; official API proves live/broadcast status.
            def feed_ids(channel):
                try:return channel_rss_ids(read("https://www.youtube.com/feeds/videos.xml?channel_id="+channel))
                except Exception:return set()
            with ThreadPoolExecutor(max_workers=3) as pool:
                for found in pool.map(feed_ids,CHANNELS):ids.update(found)
            for channel,name in CHANNELS.items():
                for kind in ("live","upcoming"):
                    slot=channel+":"+kind
                    interval=(40 if name=="Nations unies" else 120) if kind=="live" else 240
                    # Announced UN live agenda raises the discovery priority, capped globally.
                    if kind=="live" and name=="Nations unies" and any(a["status"]=="announced_live" for a in agenda):interval=15
                    if count>=SEARCH_CAP or now-int(discovery.get(slot,0))<interval*60_000:continue
                    count+=1
                    try:
                        data=api("search",key,part="snippet",channelId=channel,type="video",eventType=kind,maxResults=12,videoEmbeddable="true")
                    except Exception:raise
                    discovery[slot]=now
                    ids.update(x["id"]["videoId"] for x in data.get("items",[]) if ID.fullmatch(x.get("id",{}).get("videoId","")))
            videos=[]
            for offset in range(0,len(ids),50):
                chunk=sorted(ids)[offset:offset+50]
                videos.extend(api("videos",key,part="snippet,liveStreamingDetails,status",id=",".join(chunk)).get("items",[]))
            events=video_events(videos,now)
            status="veille institutionnelle · signaux vérifiés par API YouTube"
            sources.append({"name":"YouTube officiel","status":"ok"})
        except Exception as e:
            print("YouTube: "+type(e).__name__)
            events=prior;status="veille institutionnelle · API YouTube indisponible"
            sources.append({"name":"YouTube officiel","status":"indisponible"})
    else:sources.append({"name":"YouTube officiel","status":"clé absente"})
    # Cloud editorial decision for each YouTube candidate; no rights are inferred here.
    for e in events:
        e["editorial"]=editorial_decision(e["title"],e["source"],headlines,now) if e["checked"]==now else e.get("editorial",{"action":"keep","reason":"Vérification ancienne","at":e["checked"],"evidence":[]})
    un,diagnostics=un_events(agenda,old,headlines,now)
    sources.append({"name":"UN Web TV · vidéo","status":"ok" if "verified_live" in diagnostics else "contrôle lecteur requis" if "player_check" in diagnostics else "aucun signal actif vérifié" if diagnostics else "aucun candidat exploitable"})
    events.extend(un)
    status+=" · ONU : "+str(len(un))+" candidat(s) lecteur"
    result={"schema":1,"status":status,"sources":sources,"headlines":headlines,"events":events,"agenda":agenda,"discoveryByChannel":discovery,"searchBudget":{"day":day,"count":count},"lastDiscovery":max(discovery.values(),default=0)}
    result["scannedAt"]=now
    return result

def main():
    now=dt.datetime.now(dt.timezone.utc)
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
