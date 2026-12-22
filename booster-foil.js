/* TIVI5 foil renderer: presentation only. The reader remains responsible for all gestures,
   edition selection, accessibility, pack state, streaks and publishing. */
(()=>{
'use strict';
function createFoil(shell,stage,options={}){
const rig=shell?.querySelector('.pack-rig');
if(!shell||!stage||!rig)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),canvas=document.createElement('canvas');
canvas.className='tivi5-foil-canvas';canvas.setAttribute('aria-hidden','true');canvas.hidden=true;shell.append(canvas);
let gl=null,program=null,U={},faceMesh,edgeMesh,front,back,cutMap,frame=0,dead=false,ready=false,dirty=true,cutDirty=true,texKey='',lastW=0,lastH=0,rot=0,pitch=0,goalYaw=0,goalPitch=0,progress=0,physicalDir=1,trace=[],fall=0,openingAt=0,immediate=true,timing=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vs="precision mediump float;attribute vec2 aUV;uniform vec2 uRot;uniform float uAspect,uSide,uProgress,uPart,uFall,uTime,uPress,uEdge,uZoom,uHalfWidth,uDirection;varying vec2 vUV;varying vec3 vN,vP;varying float vSeal;\nconst float PI=3.14159265;float sq(float a){return a*a;}\nfloat dragPress(vec2 q){return 0.;}\nvec3 surface(vec2 q){\n float x=q.x*2.-1.,y=q.y*2.-1.;float edge=pow(max(0.,1.-x*x),.68);float pillow=max(0.,sin(q.y*PI));float seal=smoothstep(.86,.95,abs(y));\n // A fresh, taut packet: smooth central panel, small folds only in the welds and side edges.\n float edgeZone=smoothstep(.66,.99,abs(x));\n float endZone=smoothstep(.64,.95,abs(y));\n // Original inflated pillow silhouette; the central artwork is no longer covered in small waves.\n float rip=.006*sin(12.*x+5.*y)*endZone+.0035*sin(17.*y+x*3.)*edgeZone;\n float crease=.016*sin(7.*x+4.*y)*exp(-sq((abs(y)-.82)*12.))+.006*sin(12.*y+x*2.)*edgeZone;\n float crimp=.0036*sin(96.*q.x)*seal;\n float z=uSide*max(.015,.028+.15*edge*pillow+rip+crease+crimp-dragPress(q));\n return vec3(x*uHalfWidth*(1.-.009*sin(y*5.)),y*1.28,z);\n}\nvec3 rotate(vec3 p){float a=uRot.x,b=uRot.y;vec3 v=vec3(cos(a)*p.x+sin(a)*p.z,p.y,-sin(a)*p.x+cos(a)*p.z);return vec3(v.x,cos(b)*v.y-sin(b)*v.z,sin(b)*v.y+cos(b)*v.z);}\nvoid main(){\n vec2 q=aUV;\n if(uEdge>.5&&uEdge<2.5)q=vec2(uEdge<1.5?0.:1.,aUV.y);\n if(uEdge>2.5)q=vec2(aUV.y,uEdge<3.5?0.:1.);\n vUV=q;vec3 p=surface(q);vec3 dx=surface(q+vec2(.002,0.))-p,dy=surface(q+vec2(0.,.002))-p;vec3 n=normalize(cross(dx,dy))*uSide;\n if(uEdge>.5){p.z=abs(p.z)*(aUV.x*2.-1.);n=uEdge<1.5?vec3(-1.,0.,0.):uEdge<2.5?vec3(1.,0.,0.):uEdge<3.5?vec3(0.,-1.,0.):vec3(0.,1.,0.);}\n float tearX=uDirection>0.?q.x:1.-q.x;\n if(uPart>.5){float k=max(0.,uProgress-tearX),f=uFall;p.y+=.16*k+f*.9;p.x-=uDirection*f*.48;p.z+=.15*k+f*.28;p.y+=sin(aUV.x*8.)*.045*k;}\n else {float bend=exp(-sq((q.y-.9)*12.))*exp(-sq((tearX-uProgress)*8.))*sin(uProgress*PI);p.z+=uSide*bend*.085;p.y-=bend*.025;}\n p=rotate(p);vP=p;vN=rotate(n);vSeal=smoothstep(.86,.95,abs(q.y*2.-1.));float w=4.8-p.z;gl_Position=vec4(p.x*uZoom/uAspect,p.y*uZoom,w*.6-.13,w);\n}",fs="precision mediump float;uniform sampler2D uMap,uCutMap;uniform float uSide,uProgress,uPart,uFall,uEdge,uDirection;uniform vec2 uLight;varying vec2 vUV;varying vec3 vN,vP;varying float vSeal;\nvoid main(){\n float tear=texture2D(uCutMap,vec2(vUV.x,.5)).r;\n float tx=uDirection>0.?vUV.x:1.-vUV.x;\n if(uPart>.5){if(vUV.y<tear||tx>uProgress)discard;}else{if(vUV.y>tear&&tx<uProgress)discard;}\n vec2 v=vec2(uSide>0.?vUV.x:1.-vUV.x,1.-vUV.y);\n vec3 ink=texture2D(uMap,v).rgb; if(uEdge>.5)ink=vec3(.76,.77,.73)+.08*sin(vUV.y*420.);\n float edgeMask=smoothstep(.68,.995,abs(vUV.x*2.-1.));float weld=max(vSeal,edgeMask*.75);if(uEdge>.5)weld=1.;\n vec3 n=normalize(vN);n=normalize(n+vec3(sin(vUV.x*192.+vUV.y*77.)*.012,cos(vUV.y*173.-vUV.x*12.)*.007,0.)*weld);\n vec3 eye=normalize(vec3(0.,0.,4.8)-vP);\n // Offset key and fill lights: no frontal white spotlight at rest; the highlights return as the pack rotates.\n vec3 l=normalize(vec3(-2.8+uLight.x*.55,1.65+uLight.y*.4,2.0));vec3 l2=normalize(vec3(2.9,-.60,1.65));\n float spec=pow(max(0.,dot(n,normalize(l+eye))),24.);float sheen=pow(max(0.,dot(n,normalize(l2+eye))),46.);\n float band=pow(max(0.,1.-abs(n.x-.53-uLight.x*.10)*2.65),4.)*.25;\n float rim=pow(1.-clamp(dot(n,eye),0.,1.),2.5);\n float dif=.70+.24*max(0.,dot(n,l))+.13*max(0.,dot(n,l2));\n float chroma=max(ink.r,max(ink.g,ink.b))-min(ink.r,min(ink.g,ink.b));\n float r=length(vec2((v.x-.5)*.6154,v.y-.49));\n float rings=smoothstep(.225,.247,r)*(1.-smoothstep(.350,.366,r))*smoothstep(.20,.45,chroma)*step(0.,uSide);\n // Restore the expressive V1 foil lighting across the whole pack, strengthened on seams and outer rings.\n vec3 metal=vec3(.70,.86,1.)*spec*.55+vec3(1.,.86,.75)*sheen*.48+vec3(.7,.82,1.)*band;\n vec3 base=ink*dif;\n // A gentle exposure shoulder leaves the printing readable on the brightest foil.\n vec3 color=base+metal*(.49+weld*.40+rings*.13)*(1.-.38*clamp(base,0.,1.))+rim*vec3(.07,.13,.2)*(.6+weld*.4);\n color+=rings*spec*.12*vec3(.55,.05,.35);\n if(uPart>.5)color*=1.-uFall*.45;\n gl_FragColor=vec4(color,1.);\n}";
function visible(){return shell.isConnected&&!document.hidden&&!stage.hidden&&shell.offsetWidth>0&&shell.offsetHeight>0&&getComputedStyle(stage).visibility!=='hidden'}
function fallback(e){if(e)console.warn('TIVI5 foil fallback:',e);dead=true;ready=false;if(frame)cancelAnimationFrame(frame);frame=0;canvas.hidden=true;shell.classList.remove('foil-3d-ready')}
function shader(type,src){const sh=gl.createShader(type);gl.shaderSource(sh,src);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));return sh}
function texture(){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);return t}
function mesh(nx,ny){let a=[],idx=[];for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++)a.push(x/nx,y/ny);for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const q=y*(nx+1)+x;idx.push(q,q+1,q+nx+1,q+1,q+nx+2,q+nx+1)}const b=gl.createBuffer(),i=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(a),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,i);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);return {b,i,n:idx.length}}
function init(){
 gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false,powerPreference:'low-power'});if(!gl)throw Error('WebGL indisponible');
 const prec=gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER,gl.HIGH_FLOAT)?.precision?'highp':'mediump';
 program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vs.replace('precision mediump float;','precision '+prec+' float;')));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs.replace('precision mediump float;','precision '+prec+' float;')));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);faceMesh=mesh(56,76);edgeMesh=mesh(5,76);U.loc=gl.getAttribLocation(program,'aUV');gl.enableVertexAttribArray(U.loc);
 ['uRot','uAspect','uSide','uProgress','uPart','uFall','uEdge','uZoom','uHalfWidth','uDirection','uLight','uMap','uCutMap'].forEach(k=>U[k]=gl.getUniformLocation(program,k));
 gl.uniform1i(U.uMap,0);gl.uniform1i(U.uCutMap,1);
 gl.activeTexture(gl.TEXTURE0);front=texture();back=texture();gl.activeTexture(gl.TEXTURE1);cutMap=texture();gl.activeTexture(gl.TEXTURE0);
 gl.clearColor(0,0,0,0);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.clearDepth(1);
}
/* Paint the original live artwork, using its measured type, placement, colours and SVG logo.
   This avoids a second editorial or design template, including for automatic special editions. */
function makeClone(w,h){
 const box=shell.cloneNode(true);box.classList.remove('foil-3d-ready','tearing','turning','orbiting','tear-ready','tear-complete','back-side');box.querySelectorAll('canvas,.tear-strip,.tear-hit,.tear-guide').forEach(n=>n.remove());box.removeAttribute('id');box.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));box.setAttribute('aria-hidden','true');
 Object.assign(box.style,{position:'fixed',left:'-20000px',top:'0',width:w+'px',height:h+'px',margin:'0',visibility:'hidden',pointerEvents:'none',opacity:'0',animation:'none'});
 box.style.setProperty('transform','none','important');if(options.preview)box.style.setProperty('--pack-w',w+'px');document.body.append(box);
 for(const el of box.querySelectorAll('.pack-rig,.pack,.pack-back')){el.style.setProperty('transform','none','important');el.style.setProperty('clip-path','none','important');el.style.setProperty('opacity','1','important');el.style.setProperty('visibility','hidden','important');}
 return box;
}
function paint(face,special,isBack,w,h){
 const collector=face.closest('.first-day-collector')!==null;
 const cv=document.createElement('canvas'),scale=Math.min(3,768/w);cv.width=Math.round(w*scale);cv.height=Math.round(h*scale);const c=cv.getContext('2d');c.scale(cv.width/w,cv.height/h);
 const base=face.getBoundingClientRect(),bx=base.left,by=base.top;
 const rect=el=>{const r=el.getBoundingClientRect();return {x:r.left-bx,y:r.top-by,w:r.width,h:r.height}};
 const get=sel=>face.querySelector(sel);
 function rectFill(b,color){c.fillStyle=color;c.fillRect(b.x,b.y,b.w,b.h)}
 function glow(x,y,rx,ry,col){c.save();c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()}
 function disc(b,stops){const r=Math.min(b.w,b.h)/2,x=b.x+b.w/2,y=b.y+b.h/2;if(r<=0)return;let g=c.createRadialGradient(x,y,0,x,y,r);for(const [p,col] of stops)g.addColorStop(p,col);c.fillStyle=g;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
 function textTree(root){if(!root)return;const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){
  if(!node.textContent.trim())continue;const owner=node.parentElement,st=getComputedStyle(owner);if(st.display==='none')continue;
  const lines=[];let range=document.createRange(),prev=null;for(let i=0;i<node.length;i++){range.setStart(node,i);range.setEnd(node,i+1);let r=range.getBoundingClientRect();if(!r.width||!r.height)continue;if(!prev||Math.abs(r.top-prev.top)>2){prev={txt:'',left:r.left,top:r.top,right:r.right,height:r.height};lines.push(prev)}prev.txt+=node.textContent[i];prev.right=r.right}
  c.save();c.font=st.fontStyle+' '+st.fontWeight+' '+st.fontSize+' '+st.fontFamily;c.fillStyle=st.color;c.textBaseline='middle';c.textAlign='left';c.globalAlpha=clamp(Number(st.opacity)||1,0,1);
  for(const l of lines){const text=l.txt;if(!text.trim())continue;const n=c.measureText(text).width;if(!n)continue;const measured=l.right-l.left;c.save();c.translate(l.left-bx,l.top-by+l.height/2);c.scale(clamp(measured/n,.65,1.35),1);c.fillText(text,0,0);c.restore()}c.restore();
 }}
 function drawLogo(sel){const el=get(sel);if(!el)return;const b=rect(el);const source=shell.querySelector(isBack?'.official-back-logo':'.official-pack-logo');if(!source?.complete||!source.naturalWidth)return;const ratio=Math.min(b.w/source.naturalWidth,b.h/source.naturalHeight);c.drawImage(source,b.x+(b.w-source.naturalWidth*ratio)/2,b.y+(b.h-source.naturalHeight*ratio)/2,source.naturalWidth*ratio,source.naturalHeight*ratio)}
 function weld(b){if(b.h<=0)return;const g=c.createLinearGradient(0,b.y,0,b.y+b.h);(collector?[[0,'#b48b47'],[.12,'#fff0b8'],[.25,'#cfaa65'],[.46,'#fffbe1'],[.62,'#c49b58'],[.85,'#ffecb6'],[1,'#a77b37']]:[[0,'#b7bdb4'],[.12,'#f8f8ec'],[.25,'#d8d9cf'],[.46,'#fffef3'],[.62,'#c9cdc3'],[.85,'#fdfcf2'],[1,'#aeb5ab']]).forEach(([p,col])=>g.addColorStop(p,col));rectFill(b,g);c.save();c.beginPath();c.rect(b.x,b.y,b.w,b.h);c.clip();c.lineWidth=.55;for(let x=-b.h;x<b.w+b.h;x+=5){c.strokeStyle='#ffffffa0';c.beginPath();c.moveTo(b.x+x,b.y);c.lineTo(b.x+x+b.h,b.y+b.h);c.stroke();c.strokeStyle='#66766a66';c.beginPath();c.moveTo(b.x+x,b.y);c.lineTo(b.x+x-b.h,b.y+b.h);c.stroke()}c.restore()}
 c.fillStyle='#f4f4e9';c.fillRect(0,0,w,h);
 if(collector){glow(w*1.08,h*.08,w*.59,h*.6,'#e6be6bc0');glow(-w*.1,h*.99,w*.62,h*.6,'#d7a259aa')}
 else if(special){glow(w*1.08,h*.06,w*.49,h*.46,'#ff005c80');glow(w*1.10,h*.98,w*.56,h*.58,'#ff005c9c');if(isBack)glow(-w*.1,h,w*.55,h*.48,'#ffb0ca80')}
 else{glow(w*1.08,h*.08,w*.51,h*.43,'#4197fbdb');glow(w*1.10,h*.98,w*.59,h*.6,'#ff005c');glow(-w*.12,h*.96,w*.57,h*.53,'#ffc700')}
 if(!isBack){const ring=get('.pack-rainbow');if(ring)disc(rect(ring),special?[[0,'#ff005c'],[.615,'#ff005c'],[.616,'#ff679f'],[.75,'#ff679f'],[.751,'#ffc3d9'],[.87,'#ffc3d9'],[.871,'#ff005c'],[1,'#ff005c']]:[[0,'#3d90e8'],[.615,'#3d90e8'],[.616,'#ffc700'],[.75,'#ffc700'],[.751,'#ff6b00'],[.87,'#ff6b00'],[.871,'#ff005c'],[1,'#ff005c']]);
  drawLogo('.official-pack-logo');const count=get('.foil-count');if(count){const b=rect(count);disc(b,[[0,'#f4f4e9'],[1,'#f4f4e9']]);c.strokeStyle='#06235b';c.lineWidth=.75;c.beginPath();c.arc(b.x+b.w/2,b.y+b.h/2,b.w/2-.5,0,Math.PI*2);c.stroke()}
  textTree(get('.pack-logotype'));textTree(get('.foil-meta'));textTree(count);
 }else{
  const small=get('.back-smallrings');if(small)disc(rect(small),special?[[0,'#ff005c'],[.47,'#ff005c'],[.48,'#ff70a5'],[.64,'#ff70a5'],[.65,'#ffc4db'],[.8,'#ffc4db'],[.81,'#a80045'],[1,'#a80045']]:[[0,'#4197fb'],[.47,'#4197fb'],[.48,'#ffc700'],[.64,'#ffc700'],[.65,'#ff6b00'],[.8,'#ff6b00'],[.81,'#ff005c'],[1,'#ff005c']]);
  drawLogo('.official-back-logo');const stamp=get('.back-stamp');if(stamp){const b=rect(stamp);c.strokeStyle='#06235b66';c.lineWidth=.7;c.beginPath();if(c.roundRect)c.roundRect(b.x,b.y,b.w,b.h,b.h/2);else c.rect(b.x,b.y,b.w,b.h);c.stroke()}
  face.querySelectorAll('.back-right i').forEach(el=>{const b=rect(el);disc(b,[[0,special?'#ff005c':getComputedStyle(el).backgroundColor],[1,special?'#ff005c':getComputedStyle(el).backgroundColor]])});
  const barcode=get('.back-barcode');if(barcode){const b=rect(barcode);rectFill(b,'#f4f4e9');for(let x=0,i=0;x<b.w;x+=1.3+(i++%3)*.65)rectFill({x:b.x+x,y:b.y,w:.6+(i%3)*.4,h:b.h},'#06235b')}
  textTree(get('.back-left'));textTree(get('.back-right'));const seam=get('.back-seam');if(seam){const b=rect(seam),g=c.createLinearGradient(b.x,0,b.x+b.w,0);g.addColorStop(0,'#d1d2c6');g.addColorStop(.5,'#fffef5');g.addColorStop(1,'#d5d6cd');rectFill(b,g);for(let y=0;y<b.h;y+=4)rectFill({x:b.x,y:b.y+y,w:b.w,h:.65},'#06235b25')}
 }
 for(const v of ['.pack-top','.pack-bottom']){const el=get(v);if(el)weld(rect(el))}
 return cv;
}
function upload(t,cv){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,cv)}
function refreshTextures(w,h){const logo=shell.querySelector('.official-pack-logo');if(!logo?.complete)return false;if(!logo.naturalWidth)throw Error('Logo indisponible');const special=!options.preview&&(document.body.classList.contains('special-demo')||document.body.classList.contains('editorial-special')||window.TIVI5_READER_SPECIAL_MODE===true),box=makeClone(w,h);try{const f=box.querySelector('.pack'),b=box.querySelector('.pack-back');if(!f||!b)throw Error('Artwork not found');upload(front,paint(f,special,false,w,h));upload(back,paint(b,special,true,w,h));}finally{box.remove()}return true}
function updateCut(){const a=new Uint8Array(128*4);for(let i=0;i<128;i++){const x=i/127;let y=.88;for(let j=1;j<trace.length;j++){let p=trace[j-1],q=trace[j];if(x>=Math.min(p[0],q[0])&&x<=Math.max(p[0],q[0])){const t=clamp((x-p[0])/(q[0]-p[0]||.00001),0,1);y=1-(p[1]+(q[1]-p[1])*t);break}}a[i*4]=Math.round(clamp(y,0,1)*255);a[i*4+3]=255}gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,cutMap);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,128,1,0,gl.RGBA,gl.UNSIGNED_BYTE,a);gl.activeTexture(gl.TEXTURE0);cutDirty=false}
function bindMesh(m){gl.bindBuffer(gl.ARRAY_BUFFER,m.b);gl.vertexAttribPointer(U.loc,2,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,m.i)}
function render(t){
 frame=0;if(dead||!visible())return;try{
 const w=shell.offsetWidth,h=shell.offsetHeight;if(!gl)init();
 const key=[w,h,document.body.classList.contains('special-demo')||document.body.classList.contains('editorial-special'),shell.querySelector('.foil-edition b')?.textContent,shell.querySelector('.pack-name')?.textContent].join('|');
 if(dirty||texKey!==key){if(!refreshTextures(w,h))return;texKey=key;dirty=false}
 if(cutDirty)updateCut();
 canvas.hidden=false;const cw=canvas.clientWidth,ch=canvas.clientHeight;if(!cw||!ch)return;const dpi=Math.min(devicePixelRatio||1,1.8);const dw=Math.round(cw*dpi),dh=Math.round(ch*dpi);if(canvas.width!==dw||canvas.height!==dh){canvas.width=dw;canvas.height=dh;gl.viewport(0,0,dw,dh)}
 const dt=Math.min(32,t-(timing||t-16));timing=t;const eased=immediate||reduced.matches?1:1-Math.pow(.80,dt/16);rot+=(goalYaw-rot)*eased;pitch+=(goalPitch-pitch)*eased;
 if(openingAt){fall=clamp((t-openingAt)/420,0,1);canvas.style.opacity=String(1-clamp((t-openingAt-240)/420,0,1))}else{fall=0;canvas.style.opacity='1'}
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniform2f(U.uRot,rot,pitch);gl.uniform1f(U.uAspect,dw/dh);gl.uniform1f(U.uZoom,4.72*h/(1.28*ch));gl.uniform1f(U.uHalfWidth,1.28*w/h);gl.uniform1f(U.uProgress,progress);gl.uniform1f(U.uFall,fall);gl.uniform1f(U.uDirection,physicalDir);gl.uniform2f(U.uLight,(parseFloat(shell.style.getPropertyValue('--lx'))/50-1)||0,(1-parseFloat(shell.style.getPropertyValue('--ly'))/50)||0);
 for(let part=0;part<=1;part++){if(part===1&&(progress===0||fall>=1))continue;gl.uniform1f(U.uPart,part);gl.uniform1f(U.uEdge,0);bindMesh(faceMesh);for(const side of [-1,1]){gl.uniform1f(U.uSide,side);gl.bindTexture(gl.TEXTURE_2D,side===1?front:back);gl.drawElements(gl.TRIANGLES,faceMesh.n,gl.UNSIGNED_SHORT,0)}bindMesh(edgeMesh);gl.uniform1f(U.uSide,1);for(let edge=1;edge<=4;edge++){gl.uniform1f(U.uEdge,edge);gl.drawElements(gl.TRIANGLES,edgeMesh.n,gl.UNSIGNED_SHORT,0)}}
 if(!ready){if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw failed');ready=true;shell.classList.add('foil-3d-ready')}
 if(Math.abs(rot-goalYaw)>.001||Math.abs(pitch-goalPitch)>.001||(openingAt&&t-openingAt<660))frame=requestAnimationFrame(render)
 }catch(e){fallback(e)}
}
function request(){if(!frame&&!dead&&visible())frame=requestAnimationFrame(render)}
function syncPose(){const y=parseFloat(shell.style.getPropertyValue('--yaw'))||0,x=parseFloat(shell.style.getPropertyValue('--pitch'))||0;goalYaw=y*Math.PI/180;goalPitch=x*Math.PI/180;immediate=!shell.classList.contains('turning');request()}
const api={pose:syncPose,tear(p,dir,reverse,points){progress=clamp(p,0,1);physicalDir=dir*(reverse?-1:1);trace=(points||[]).map(([x,y])=>[reverse?1-x/100:x/100,y/100]);cutDirty=true;request()},reset(){progress=fall=0;openingAt=0;trace=[];cutDirty=true;canvas.style.opacity='1';syncPose()},open(){openingAt=performance.now();request()},artwork(){dirty=true;request()},dispose(){dead=true;cancelAnimationFrame(frame);frame=0;observers.forEach(o=>o.disconnect());listeners.abort();gl?.getExtension('WEBGL_lose_context')?.loseContext();canvas.remove();shell.classList.remove('foil-3d-ready')}};
const listeners=new AbortController(),signal=listeners.signal,observers=[];
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fallback()},{signal});
if('ResizeObserver'in window){const o=new ResizeObserver(()=>{dirty=true;request()});o.observe(shell);observers.push(o)}
function watch(node,callback,config){if(!node)return;const o=new MutationObserver(callback);o.observe(node,config);observers.push(o)}
watch(stage,()=>{if(!visible()){if(frame)cancelAnimationFrame(frame);frame=0}else request()},{attributes:true,attributeFilter:['hidden','class','style']});
if(!options.preview)watch(document.body,()=>{dirty=true;request()},{attributes:true,attributeFilter:['class']});
watch(shell.querySelector('.foil-edition b'),()=>{dirty=true;request()},{subtree:true,childList:true,characterData:true});
document.fonts?.ready.then(()=>{dirty=true;request()});shell.querySelector('.official-pack-logo')?.addEventListener('load',()=>{dirty=true;request()},{signal});document.addEventListener('visibilitychange',request,{signal});window.addEventListener('tivi5-route-changed',request,{signal});window.addEventListener('resize',()=>{dirty=true;request()},{signal});
syncPose();return api;
}
window.TIVI5_CREATE_FOIL=createFoil;
window.TIVI5_FOIL=createFoil(document.getElementById('packShell'),document.getElementById('packStage'));
})();
