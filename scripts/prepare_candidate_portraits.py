"""Download only reusable Commons portraits for known public figures. Never guess identities."""
import json,re,html,urllib.parse,urllib.request,datetime,time,hashlib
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
        return r.read(25_000_000)
def api(host,params):
    return json.loads(get(host,dict(params,format='json')))
def plain(x):return html.unescape(re.sub('<[^>]*>','',x or '')).strip()
# Exact, editorially identified source files; not fuzzy person matching.
preferred={
  "olivier-becht": "Olivier Becht en 2026.png",
  "antoine-mikolajczak": "Antoine Mikolajczak.png",
  "florian-philippot": "Florian Philippot.jpg",
  "delphine-batho": "Delphine Batho (cropped-2).png",
  "francois-asselineau": "2024-05-25 15-43-55 ConfAsselineau-Hirsingue (cropped).jpg",
  "juan-branco": "Juan Branco portrait.png",
  "francis-lalanne": "Francis Lalanne, le 8 août 2025 à Sens de Bretagne..jpg",
  "gilles-platret": "GPlatret.jpg",
  "bernard-cazeneuve": "Bernard Cazeneuve, (42399145362) (cropped).jpg",
  "jean-lassalle": "Jean Lassalle.jpg",
  "dominique-de-villepin": "De Villepin PM portrait.png"
}
# Attribution verified on individual file description pages. Used only if API metadata is unavailable.
verified={
  "antoine-mikolajczak": [
    "JodyPriour",
    "CC BY 4.0",
    "2026-05-04"
  ],
  "florian-philippot": [
    "Films et documetnaires",
    "CC BY 4.0",
    "2024-09-12"
  ],
  "francois-asselineau": [
    "Thomas Bresson",
    "CC BY 4.0",
    "2024-05-25"
  ],
  "juan-branco": [
    "Yale University",
    "Public domain",
    "2016-12-23"
  ],
  "gilles-platret": [
    "Jérémy Viger",
    "CC0",
    "2017-01-03"
  ],
  "bernard-cazeneuve": [
    "Jérémy Barande / École polytechnique Université Paris-Saclay",
    "CC BY-SA 2.0",
    "2018-05-29"
  ],
  "delphine-batho": [
    "DeuxSevres79",
    "CC BY-SA 4.0",
    "2018-09-08"
  ]
}

for c in data:
    id=c['id']
    if manifest.get(id,{}).get('manual'):continue
    if manifest.get(id,{}).get('path','').startswith('https://'):continue
    if c['portrait'] or (id not in allowed and id not in preferred):continue
    if id in manifest and manifest[id].get('cutout') and id not in preferred:continue
    try:
        # Exact title, no fuzzy search; require human and matching age where known.
        name=c['first']+' '+c['last']
        e={}
        if id not in preferred:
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
        if manifest.get(id,{}).get('file')==file and manifest[id].get('cutout'):continue
        meta={}
        try:
            inf=api('https://commons.wikimedia.org/w/api.php',{'action':'query','titles':'File:'+file,'prop':'imageinfo','iiprop':'url|extmetadata|mime','iiurlwidth':720})
            p=next(iter(inf['query']['pages'].values()))
            ii=p['imageinfo'][0];meta=ii.get('extmetadata',{})
            license=plain(meta.get('LicenseShortName',{}).get('value',''))
            credit=plain(meta.get('Artist',{}).get('value',''))
            url=ii.get('thumburl',ii.get('url',''));source=ii.get('descriptionurl','')
        except Exception as exc:
            if id not in verified:raise
            credit,license,date=verified[id]
            filename=file.replace(' ','_')
            digest=hashlib.md5(filename.encode('utf-8')).hexdigest()
            url='https://upload.wikimedia.org/wikipedia/commons/'+digest[0]+'/'+digest[:2]+'/'+urllib.parse.quote(filename)
            source='https://commons.wikimedia.org/wiki/File:'+urllib.parse.quote(filename)
            print('Using verified file attribution',id)
        if not credit or not source or not re.match(r'^(CC BY(?:-SA)? [1234]\.0|CC0|Public domain)$',license,re.I):
            print('License unavailable',id,license)
            continue
        if urllib.parse.urlparse(url).hostname not in ('upload.wikimedia.org','thumb.wikimedia.org'):continue
        raw=get(url);im=ImageOps.exif_transpose(Image.open(BytesIO(raw))).convert('RGB');im.thumbnail((720,850));path=OUT/(id+'.webp');im.save(path,'WEBP',quality=84)
        manifest[id]={'path':'/'+str(path.relative_to(ROOT)),'file':file,'credit':credit,'license':license,'source':source,'age':age,'wikidata':e.get('id'),'date':verified[id][2] if id in verified else plain(meta.get('DateTimeOriginal',{}).get('value',''))[:10],'modifications':'Redimensionnement et compression WebP'}
        print('OK',name,license)
    except Exception as exc:print('Portrait indisponible',id,str(exc)[:150])
    time.sleep(.3)
# Generate alpha-preserving, compact WebP assets offline, including TIVI5 originals.
from rembg import remove,new_session
from PIL import ImageFilter
session=None
priority={'clara-egger','selma-labib','francis-lalanne','florian-philippot','teddy-riner','olivier-becht','dominique-de-villepin','christian-collovati','jean-francois-legendre'}
for c in data:
    id=c['id'];record=manifest.get(id,{})
    if record.get('manual'):continue
    source=c.get('portrait') or record.get('path')
    if not source:continue
    dest=OUT/(id+'-cutout.webp')
    src=ROOT/source.lstrip('/')
    try:
        if source.startswith('https://'):
            if id not in priority and record.get('cutout') and (ROOT/record['cutout'].lstrip('/')).is_file():continue
            original=ImageOps.exif_transpose(Image.open(BytesIO(get(source)))).convert('RGBA')
            original.thumbnail((1000,1200))
            src=OUT/(id+'-official.webp')
            original.save(src,'WEBP',quality=92)
        if not src.is_file():continue
        # Keep source assets untouched; always preserve an existing valid output.
        if id in priority or not dest.exists() or not record.get('cutout'):
            im=ImageOps.exif_transpose(Image.open(src)).convert('RGBA')
            im.thumbnail((720,850))
            lo,hi=im.getchannel('A').getextrema()
            if lo<12 and hi>240:
                result=im
            else:
                if session is None:session=new_session('isnet-general-use')
                result=remove(im.convert('RGB'),session=session,post_process_mask=True).convert('RGBA')
            alpha=result.getchannel('A')
            hist=alpha.histogram();total=result.width*result.height
            if sum(hist[:16])<total*.025 or sum(hist[240:])<total*.025:raise ValueError('Mask validation failed')
            bounds=alpha.point(lambda x:255 if x>48 else 0).getbbox()
            if not bounds:raise ValueError('Empty cutout')
            result.crop(bounds).save(dest,'WEBP',quality=90,method=4)
        record['cutout']='/'+str(dest.relative_to(ROOT))
        record['modifications']='Détourage, recadrage et compression WebP'
        manifest[id]=record
        print('Cutout ready',id)
    except Exception as exc:print('Cutout unavailable',id,str(exc)[:150])
MAN.write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
(ROOT/'candidate-portraits.js').write_text('window.TIVI5_CANDIDATE_PORTRAITS = '+json.dumps(manifest,ensure_ascii=False,indent=2)+';\n',encoding='utf-8')
print('Portraits with transparent backgrounds:',sum(bool(v.get('cutout')) for v in manifest.values()))

