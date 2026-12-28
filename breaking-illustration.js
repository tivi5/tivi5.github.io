// One optional, compressed, editorial image; no Storage bucket or external upload.
export const MAX_ALERT_IMAGE = 240000;
export function alertIllustration(alertId, data) {
  if (!alertId || data?.alertId !== alertId || typeof data.image !== 'string'
      || data.image.length > MAX_ALERT_IMAGE
      || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.image)
      || typeof data.credit !== 'string' || !data.credit.trim() || data.credit.length > 180) return null;
  return {image:data.image,credit:data.credit.trim()};
}
export async function compressAlertImage(file) {
  if (!file || file.size > 30*1024*1024) throw Error('Choisis une photo de 30 Mo maximum.');
  const url=URL.createObjectURL(file), image=new Image();
  try {
    await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(Error('Photo non lisible. Essaie un JPEG ou un PNG.'));image.src=url});
    if(!image.naturalWidth||!image.naturalHeight)throw Error('Photo vide.');
    const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
    for (const limit of [1200,1000,800,640,480]) {
      const ratio=Math.min(1,limit/Math.max(image.naturalWidth,image.naturalHeight));
      canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      for(const q of [.84,.72,.6,.48]) {
        const result=canvas.toDataURL('image/jpeg',q);
        if(result.length<=MAX_ALERT_IMAGE&&result.startsWith('data:image/jpeg;base64,'))return result;
      }
    }
    throw Error('Impossible de compresser cette image. Essaie une autre photo.');
  } finally {URL.revokeObjectURL(url)}
}
