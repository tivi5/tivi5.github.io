"""Download only reusable Commons portraits for known public figures. Never guess identities."""
import json,re,html,urllib.parse,urllib.request,datetime,time
from pathlib import Path
from PIL import Image,ImageOps
from io import BytesIO
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/presidentielle/portraits';OUT.mkdir(parents=True,exist_ok=True)
MAN=ROOT/'assets/presidentielle/candidate-portraits.json'
data=json.loads((ROOT/'candidate-data.js').read_text().split('=',1)[1].strip().rstrip(';'))
manifest=json.loads(MAN.read_text()) if MAN.exists() else {}
# Explicitly limit lookup to unambiguous French Wikipedia titles of public figures.
allowed={'nathalie-arthaud','francois-asselineau','delphine-batho','olivier-becht','juan-branco','dominique-de-villepin','nicolas-dupont-aignan','clara-egger','anasse-kazib','francis-lalanne','florian-philippot','gilles-platret','natacha-polony','teddy-riner','xavier-bertrand','jean-lassalle','bernard-cazeneuve','francois-ruffin','karim-bouamrane'}
def get(url,params=None):
    if params:url+='?'+urllib.parse.urlencode(params)
    req=urllib.request.Request(url,headers={'User-Agent':'TIVI5/1.0 (editorial portrait attribution; https://tivi5.github.io/)'})
    with urllib.request.urlopen(req,timeout=22) as r:
        return r.read(8_000_000)
def api(host,params):
    return json.loads(get(host,dict(params,format='json')))
def plain(x):return html.unescape(re.sub('<[^>]*>','',x or '')).strip()
# Exact, editorially identified source files; not fuzzy person matching.
preferred={
 'francois-asselineau':'2024-05-25 15-43-55 ConfAsselineau-Hirsingue (cropped).jpg',
 'delphine-batho':'Delphine Batho (cropped-2).png',
 'olivier-becht':'Olivier Becht 2023 (cropped).jpg',
 'juan-branco':'2019 - Centre Stage - Day 2 VJR21625 (49024215596).jpg',
 'dominique-de-villepin':'Dominique de Villepin 20100330 Salon du livre de Paris 2 cropped.jpg',
 'clara-egger':'Clara Egger.jpg',
 'francis-lalanne':'Lalanne 2021 (cropped).jpg',
 'florian-philippot':'2022-04-16 16-49-26 MAM-Paris 02.jpg',
 'gilles-platret':'GPlatret.jpg',
 'jean-lassalle':'Jean Lassalle.jpg',
 'karim-bouamrane':'Karim Bouamrane en 2026 (cropped).jpg',
}

for c in data:
    id=c['id']
    if c['portrait'] or id not in allowed:continue
    if id in manifest and id not in preferred:continue
    try:
        # Exact title, no fuzzy search; require human and matching age where known.
        name=c['first']+' '+c['last']
        res=api('https://www.wikidata.org/w/api.php',{'action':'wbgetentities','sites':'frwiki','titles':name,'props':'claims|labels|sitelinks','languages':'fr'})
        e=next(iter(res['entities'].values()))
        if id not in preferred and ('missing' in e or e.get('sitelinks',{}).get('frwiki',{}).get('title')!=name):continue
        claims=e.get('claims',{})
        def values(prop):return [x['mainsnak']['datavalue']['value'] for x in claims.get(prop,[]) if x['mainsnak'].get('datavalue') and x.get('rank')!='deprecated']
        if id not in preferred and not any(x.get('id')=='Q5' for x in values('P31')):continue
        age=None
        dates=values('P569')
        if dates and dates[0].get('precision',0)>=11:
            birth=datetime.date.fromisoformat(dates[0]['time'][1:11])
            now=datetime.date(2026,12,13)
            age=now.year-birth.year-((now.month,now.day)<(birth.month,birth.day))
            if c['age'] and abs(age-c['age'])>1:continue
        pics=values('P18')
        if not pics and id not in preferred:continue
        file=preferred.get(id) or pics[0]
        inf=api('https://commons.wikimedia.org/w/api.php',{'action':'query','titles':'File:'+file,'prop':'imageinfo','iiprop':'url|extmetadata|mime','iiurlwidth':600})
        p=next(iter(inf['query']['pages'].values()))
        ii=p['imageinfo'][0];meta=ii.get('extmetadata',{})
        license=plain(meta.get('LicenseShortName',{}).get('value',''))
        credit=plain(meta.get('Artist',{}).get('value',''))
        url=ii.get('thumburl',ii.get('url',''));source=ii.get('descriptionurl','')
        if not credit or not source or not re.match(r'^(CC BY(?:-SA)? [1234]\.0|CC0|Public domain)$',license,re.I):continue
        if urllib.parse.urlparse(url).hostname!='upload.wikimedia.org':continue
        raw=get(url);im=ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert('RGB');im.thumbnail((600,750));path=OUT/(id+'.webp');im.save(path,'WEBP',quality=84)
        manifest[id]={'path':'/'+str(path.relative_to(ROOT)),'credit':credit,'license':license,'source':source,'age':age,'wikidata':e.get('id'),'date':plain(meta.get('DateTimeOriginal',{}).get('value',''))[:10],'modifications':'Redimensionnement et compression WebP'}
        print('OK',name,license)
    except Exception as exc:print('Portrait indisponible',id,str(exc)[:150])
    time.sleep(.3)
# Generate alpha-preserving, compact WebP assets offline, including TIVI5 originals.
from rembg import remove,new_session
session=None
for c in data:
    id=c['id'];record=manifest.get(id,{})
    source=c.get('portrait') or record.get('path')
    if not source:continue
    dest=OUT/(id+'-cutout.webp')
    src=ROOT/source.lstrip('/')
    if not src.is_file():continue
    try:
        # Keep source assets untouched; always preserve an existing valid output.
        if not dest.exists() or dest.stat().st_mtime < src.stat().st_mtime:
            im=ImageOps.exif_transpose(Image.open(src)).convert('RGBA')
            im.thumbnail((720,850))
            lo,hi=im.getchannel('A').getextrema()
            if lo<12 and hi>240:
                result=im
            else:
                if session is None:session=new_session('u2netp')
                result=remove(im.convert('RGB'),session=session).convert('RGBA')
            alpha=result.getchannel('A')
            hist=alpha.histogram();total=result.width*result.height
            if sum(hist[:16])<total*.025 or sum(hist[240:])<total*.025:raise ValueError('Mask validation failed')
            bounds=alpha.point(lambda x:255 if x>35 else 0).getbbox()
            if not bounds:raise ValueError('Empty cutout')
            result.crop(bounds).save(dest,'WEBP',quality=87,method=4)
        record['cutout']='/'+str(dest.relative_to(ROOT))
        record['modifications']='Détourage, recadrage et compression WebP'
        manifest[id]=record
        print('Cutout ready',id)
    except Exception as exc:print('Cutout unavailable',id,str(exc)[:150])
MAN.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('Portraits with transparent backgrounds:',sum(bool(v.get('cutout')) for v in manifest.values()))

