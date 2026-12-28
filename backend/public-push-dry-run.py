"""Read-only audience validation. No notification is sent; no subscription is logged."""
import os, json, urllib.request, urllib.parse, hashlib
from datetime import datetime, timezone

ROOT = 'https://firestore.googleapis.com/v1/projects/tivi5-e81fa/databases/(default)/documents'
def read(url):
    req = urllib.request.Request(url, headers={'Authorization': 'Bearer '+os.environ['ACCESS']})
    with urllib.request.urlopen(req, timeout=30) as res:
        return json.load(res)
def pages(path):
    token = ''
    while True:
        params = {'pageSize': 100}
        if token: params['pageToken'] = token
        page = read(ROOT+'/'+path+'?'+urllib.parse.urlencode(params))
        yield from page.get('documents', [])
        token = page.get('nextPageToken')
        if not token: break
def valid_subscription(s, public):
    try:
        u = urllib.parse.urlsplit(s['endpoint'])
        h = u.hostname or ''
        allowed = h in ('fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com') or h.endswith('.push.apple.com') or h.endswith('.notify.windows.com')
        return (u.scheme == 'https' and allowed and not u.username and not u.password and u.port in (None,443)
                and isinstance(s['keys']['p256dh'],str) and isinstance(s['keys']['auth'],str)
                and s.get('vapid') == public)
    except (ValueError, KeyError, TypeError):
        return False

def main():
    public = read(ROOT+'/studioPrivate/webPushKey')['fields']['public']['stringValue']
    counts = {'morning':set(), 'special':set()}
    invalid = 0
    for user in pages('users'):
        prefs = user.get('fields',{}).get('notifications',{}).get('mapValue',{}).get('fields',{})
        categories = [k for k in counts if prefs.get(k,{}).get('booleanValue') is True]
        if not categories: continue
        uid = user['name'].rsplit('/',1)[1]
        for device in pages('users/'+urllib.parse.quote(uid,safe='')+'/pushDevices'):
            try:
                fields = device['fields']
                if fields.get('invalidated',{}).get('stringValue') in ('HTTP_404','HTTP_410'):
                    invalid += 1
                    continue
                updated = datetime.fromisoformat(fields['updatedAt']['timestampValue'].replace('Z','+00:00'))
                age = (datetime.now(timezone.utc)-updated).total_seconds()
                sub = json.loads(fields['subscription']['stringValue'])
                if not 0 <= age <= 90*86400 or not valid_subscription(sub,public):
                    invalid += 1
                    continue
                digest = hashlib.sha256(sub['endpoint'].encode()).hexdigest()
                for category in categories: counts[category].add(digest)
            except (ValueError, KeyError, TypeError):
                invalid += 1
    print(json.dumps({'mode':'dry-run','eligible_devices':{k:len(v) for k,v in counts.items()},'invalid_or_stale':invalid,'sent':0}))
if __name__ == '__main__': main()
