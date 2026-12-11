import io, json, pathlib, re, urllib.parse
import requests
from PIL import Image
import numpy as np
from rembg import remove, new_session
root=pathlib.Path('.')
html=(root/'index.html').read_text(encoding='utf-8')
m=re.search(r'<script\s+src="\./(editions[^"?]+\.js)(?:\?[^"]*)?"',html)
if not m: raise SystemExit('Editorial file not found')
raw=(root/m.group(1)).read_text(encoding='utf-8')
data=json.loads(raw.split('=',1)[1].strip().rstrip(';'))
out=root/'media';out.mkdir(exist_ok=True)
session=None
failed=[]
for e in data['editions']:
    date=e['date']
    if not re.fullmatch(r'\d{4}-\d{2}-\d{2}',date): continue
    for i,story in enumerate(e['stories'],1):
        k=story.get('key',{})
        url=k.get('portrait','')
        if k.get('type')!='person' or not url: continue
        revision=str(k.get('portraitRevision',''))
        if revision and not re.fullmatch(r'[a-zA-Z0-9_-]{1,24}',revision): continue
        suffix=f'-{revision}' if revision else ''
        target=out/f'{date}-portrait-{i}{suffix}.png'
        if target.exists(): continue
        if urllib.parse.urlparse(url).hostname not in ('upload.wikimedia.org','commons.wikimedia.org'): continue
        match=re.match(r'(https://upload\.wikimedia\.org/wikipedia/commons/)thumb/(.+)/[^/]+$',url)
        choices=[url]
        if match: choices.insert(0,match.group(1)+match.group(2))
        try:
            img=None
            for source in choices:
                try:
                    r=requests.get(source,headers={'User-Agent':'TIVI5 editorial portrait preparation (https://tivi5.github.io/)'},timeout=30)
                    r.raise_for_status()
                    if urllib.parse.urlparse(r.url).hostname not in ('upload.wikimedia.org','commons.wikimedia.org'): raise ValueError('Unexpected image host')
                    if not r.headers.get('Content-Type','').startswith('image/'): raise ValueError('Not an image')
                    img=Image.open(io.BytesIO(r.content)).convert('RGB');break
                except Exception as exc: print('Image retry:',str(exc)[:180])
            if img is None: raise ValueError('Photo unavailable')
            if k.get('portraitCrop')=='upper-body-2026':
                img=img.crop((0,0,img.width,round(img.height*.77)))
            img.thumbnail((800,800))
            if session is None: session=new_session('u2netp')
            result=remove(img,session=session).convert('RGBA')
            alpha=np.array(result.getchannel('A'))
            if (alpha<10).mean()<.025 or (alpha>245).mean()<.025: raise ValueError('Invalid alpha')
            bounds=result.getchannel('A').point(lambda p:255 if p>35 else 0).getbbox()
            if not bounds: raise ValueError('Empty silhouette')
            result.crop(bounds).save(target,optimize=True)
            print('Prepared',target)
        except Exception as exc:
            failed.append(str(target));print('Failed:',target,str(exc)[:200])
if failed: print('Portraits unavailable:', ', '.join(failed))
