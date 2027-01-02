"""Download the official Météo-France departmental vigilance map; publish only validated public data."""
import json, os, re, sys, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

URL = "https://public-api.meteofrance.fr/public/DPVigilance/v1/cartevigilance/encours"
def date(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00"))

def normalize(payload):
    product = payload["product"]
    if str(product.get("warning_type", "")).lower() != "vigilance" or product.get("domain_id") != "FRA":
        raise ValueError("Wrong official product")
    issued = product["update_time"]
    now = datetime.now(timezone.utc)
    if not -300 <= (now-date(issued)).total_seconds() <= 18*3600:
        raise ValueError("Stale or future product")
    periods = []
    for period in product["periods"]:
        if period.get("echeance") not in ("J", "J1"):
            continue
        begin, end = period["begin_validity_time"], period["end_validity_time"]
        if date(end) <= date(begin):
            raise ValueError("Invalid period")
        departments = {}
        coasts = {}
        for domain in period["timelaps"]["domain_ids"]:
            code = str(domain["domain_id"])
            coast = re.fullmatch(r"([0-9]{2}|2A|2B)10", code)
            if not coast and not re.fullmatch(r"(?:[0-9]{2}|2A|2B)", code):
                continue
            level = int(domain["max_color_id"])
            if level not in (1,2,3,4):
                raise ValueError("Invalid vigilance level")
            events = []
            for item in domain.get("phenomenon_items", []):
                hazard, colour = int(item["phenomenon_id"]), int(item["phenomenon_max_color_id"])
                if 1 <= hazard <= 9 and colour in (1,2,3,4):
                    events.append({"id":hazard,"level":colour})
            if coast:
                coasts[coast.group(1)] = {"level":level, "events":[dict(e, coastal=True) for e in events if e["level"] > 1]}
            else:
                departments[code] = {"level":level, "events":events}
        for code, coastal in coasts.items():
            if code in departments:
                entry = departments[code]
                entry["level"] = max(entry["level"], coastal["level"])
                entry["events"].extend(coastal["events"])
        if len(departments) < 90:
            raise ValueError("Incomplete map")
        periods.append({"begin":begin, "end":end, "departments":departments})
    if not periods or not any(date(p["begin"]) <= now < date(p["end"]) for p in periods):
        raise ValueError("No current period")
    return {"source":"Météo-France","issuedAt":issued,"periods":periods}

def download(key):
    for mode in ("apikey", "Authorization"):
        headers={"Accept":"application/json",mode:key if mode=="apikey" else "Bearer "+key}
        try:
            with urllib.request.urlopen(urllib.request.Request(URL, headers=headers), timeout=25) as response:
                return json.load(response)
        except urllib.error.HTTPError as error:
            if error.code not in (401,403) or mode=="Authorization":
                raise
    raise RuntimeError("Authentication failed")

if __name__ == "__main__":
    key=os.environ.get("METEOFRANCE_API_KEY","").strip()
    if not key:
        print("::warning::Vigilance indisponible : secret METEOFRANCE_API_KEY absent. Configurez la clé dans GitHub Actions.")
        sys.exit(0)
    result=normalize(download(key))
    path=Path(__file__).resolve().parents[1]/"weather-vigilance.json"
    raw=json.dumps(result,ensure_ascii=False,sort_keys=True,separators=(",",":"))+"\n"
    if not path.exists() or path.read_text()!=raw:
        tmp=path.with_suffix(".tmp")
        tmp.write_text(raw)
        tmp.replace(path)
        print("Carte officielle mise à jour.")
    else:
        print("Carte officielle inchangée.")
