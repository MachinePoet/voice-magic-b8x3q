/* ---------- the engine: one frame of the film at time t ----------
   Order: camera (with shake and punch) -> plate and layers (life, blinks, mouths) and lettering on the painting
   -> particles and light -> the finish (grade, grain, vignette) -> flashes and dips -> screen lettering and captions.
   Everything is a pure function of t, so scrubbing, preview and the render all match frame for frame. */
const hash=s=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0};
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function smoothNoise(seed,t){const r=rng(seed);let v=0,a=1,n=0;for(let k=0;k<3;k++){const f=(0.9+r()*0.6)*Math.pow(2.1,k),p=r()*Math.PI*2;v+=Math.sin(t*f*Math.PI*2+p)*a;n+=a;a*=0.5}return v/n}
const ENV=t=>t;

/* active effects at time t, with their 0..1 progress */
function fxAt(t){const out=[];if(!CUT.doc)return out;for(const f of CUT.doc.fx){const r=fxTime(f);if(t>=r.at&&t<r.end)out.push({f,k:(t-r.at)/Math.max(0.001,r.dur),u:t-r.at,r})}return out}
function edgeFade(a){return a.f.dur==null||['rain','snow','dust','embers','fog','glow'].includes(a.f.type)?Math.min(1,a.u/0.35,(a.r.end-(a.r.at+a.u))/0.35):1}

/* the camera, with shake and punch on top of the shot's move */
function camAt(x,t,W){
  const f=frameAt(x,t);if(!f)return null;let sx=0,sy=0,rot=0,zoom=1,blur=0;
  for(const a of fxAt(t)){const amt=a.f.amount;
    if(a.f.type==='shake'){const tr=amt*(1-a.k),s=tr*tr,seed=hash(a.f.id);sx+=40*s*smoothNoise(seed,a.u*7);sy+=40*s*smoothNoise(seed+1,a.u*7);rot+=0.045*s*smoothNoise(seed+2,a.u*6)}
    else if(a.f.type==='punch'){const env=a.u<2/24?a.u/(2/24):Math.pow(1-a.k,2);zoom*=1+0.14*amt*env}
    else if(a.f.type==='blur'){blur=Math.max(blur,amt*Math.sin(Math.PI*a.k))}}
  // whip: the last 3 frames of the shot before a whip blur toward the next
  const T=T_(),i=T.indexOf(x),nx=T[i+1];
  if(nx&&nx.s.trans==='whip'&&t>nx.at-0.125){const k=(t-(nx.at-0.125))/0.125;sx-=W*0.5*k*k;blur=Math.max(blur,k)}
  if(x.s.trans==='whip'&&t<x.at+0.125&&i>0){const k=1-(t-x.at)/0.125;sx+=W*0.5*k*k;blur=Math.max(blur,k)}
  const w=f.w/zoom,h=w/AR,cx=f.x+f.w/2,cy=f.y+f.h/2,pxs=w/W;
  return{x:cx-w/2-sx*pxs,y:cy-h/2-sy*pxs,w,h,rot,blur}}

/* life: breath and sway (and both, at uneven rates, so nothing visibly loops) */
function lifeXform(g,l,t,bx,by,bw,bh){
  const ax=bx+bw/2,ay=by+bh,seed=hash(l.file)%1000/1000,A=l.amt==null?1:l.amt;
  if(l.life==='breath'||l.life==='idle'){const v=l.life==='idle'?0.009*Math.sin((t+seed*6)*2*Math.PI/3.5345)+0.004*Math.sin((t+seed*3)*2*Math.PI/6.5345):0.012*Math.sin(t*2*Math.PI/3.6);g.translate(ax,ay);g.scale(1+v*0.4*A,1+v*A);g.translate(-ax,-ay)}
  if(l.life==='sway'||l.life==='idle'){const a=l.life==='idle'?0.006*Math.sin((t+seed*9)*2*Math.PI/4.7345)+0.003*Math.sin((t+seed*2)*2*Math.PI/15.5345):0.011*Math.sin(t*2*Math.PI/4.2);g.translate(ax,ay);g.rotate(a*A);g.translate(-ax,-ay)}}
function blinkShut(l,t){if(!l.blink)return false;const r=rng(hash(l.file));let x=0.6+r()*1.6;while(x<=t+0.2){if(t>=x&&t<x+0.125)return true;x+=2+r()*4}return false}

/* a picture the engine needs: paintings, plates and layers come from the art; videos are decoded on demand */
const dimW=m=>m.videoWidth||m.width||m.displayWidth||1,dimH=m=>m.videoHeight||m.height||m.displayHeight||1;
const isVid=p=>/\.(mp4|webm|mov|m4v)$/i.test(p||'');
function pic(path,want,t){if(!path)return null;if(isVid(path))return vidFrame(path,t,want);if(path[0]==='/')return extPic(path,want);const b=ART.ready.get(path);if(!b)want(path);return b||null}
/* a picture shared across shorts, named from the Titles folder: /<folder>/<file>.png (the opening signature, the website card) */
const EXT=new Map();function extPic(path,want){const e=EXT.get(path);if(e&&e.b)return e.b;if(!e){const n={b:null};EXT.set(path,n);(async()=>{try{n.b=await createImageBitmap(await fileAt(F.titles,path.slice(1)))}catch(err){n.bad=true}if(typeof pvSoon==='function')pvSoon()})()}want('ext:'+path);return null}

/* one shot, in painting space through camera c */
function drawShotAt(g,W,H,x,t,c,want){
  const s=x.s,L=s.layers&&s.layers.length?s.layers:null,base=L&&s.plate?s.plate:s.painting,local=Math.max(0,t-x.at)+(s.vin||0);
  const bmBase=pic(base,want,local),paintBm=s.painting&&!isVid(s.painting)?ART.ready.get(s.painting):bmBase;let ok=!!bmBase||!base;
  const pw=paintBm?dimW(paintBm):(bmBase?dimW(bmBase):1),ph=paintBm?dimH(paintBm):(bmBase?dimH(bmBase):1);
  g.save();if(c.rot){g.translate(W/2,H/2);g.rotate(c.rot);g.translate(-W/2,-H/2)}
  g.imageSmoothingQuality='high';
  if(bmBase){const k=W/c.w;g.save();g.transform(k,0,0,k,-c.x*k,-c.y*k);g.drawImage(bmBase,0,0,dimW(bmBase),dimH(bmBase),0,0,pw,ph);g.restore()}
  // layers and painting-anchored lettering, back to front by depth
  const items=[];if(L)for(const l of L)items.push({d:l.depth||0,l});
  for(const tx of CUT.doc.texts)if(tx.place==='painting'&&tx.shot===s.id)items.push({d:tx.depth||0,tx});
  items.sort((a,b)=>a.d-b.d);
  const f0=s.start,cam0=frameAt(x,t),k=x.len>0?clamp((t-x.at)/x.len,0,1):0,e=(EASE[s.ease||'smooth']||EASE.smooth)(k);
  for(const it of items){
    // the layer's frame: the camera pushed by its depth, with shake/punch carried over
    const fd0=depthFrame(cam0,f0,it.d),sc0=c.w/cam0.w,fd={x:fd0.x+(c.x-cam0.x)*(fd0.w/cam0.w),y:fd0.y+(c.y-cam0.y)*(fd0.w/cam0.w),w:fd0.w*sc0,h:fd0.h*sc0},sc=W/fd.w;
    g.save();g.transform(sc,0,0,sc,-fd.x*sc,-fd.y*sc);
    if(it.l){const l=it.l,bm=pic(l.file,want,local);if(!bm){ok=false;g.restore();continue}
      const bb=bboxOf(l.file,bm),bx=bb.x*pw/dimW(bm),by=bb.y*ph/dimH(bm),bw=bb.w*pw/dimW(bm),bh=bb.h*ph/dimH(bm);
      if(l.move){const dx=(l.move.dx||0)*e,dy=(l.move.dy||0)*e,ds=1+((l.move.scale||1)-1)*e,ax=bx+bw/2,ay=by+bh/2;g.translate(ax+dx,ay+dy);g.scale(ds,ds);g.translate(-ax,-ay)}
      const pose=poseXform(g,l,t,bx,by,bw,bh);lifeXform(g,l,t,bx,by,bw,bh);const W_=warpAt(l,t),wb=W_&&warpMoves(W_)?{x:bx,y:by,w:bw,h:bh}:null,put=im=>wb?drawWarped(g,im,l,W_,wb,pw,ph):g.drawImage(im,0,0,pw,ph);put(bm);
      if(l.blink&&((pose&&pose.eyes==='shut')||blinkShut(l,t))){const b2=pic(l.blink,want);if(b2)put(b2);else ok=false}
      const mp=mouthFor(l,t);if(mp){const m=pic(mp,want);if(m)put(m);else ok=false}}
    else drawText(g,it.tx,t,1);
    g.restore()}
  g.restore();return ok}

/* ---------- particles: positions are a function of time, so any frame can be drawn on its own ---------- */
function particles(g,W,H,a,t){const type=a.f.type,amt=a.f.amount*edgeFade(a),r=rng(hash(a.f.id)),s=W/1080;g.save();
  if(type==='rain'){const n=Math.round(60+380*a.f.amount);g.strokeStyle='rgba(210,225,255,'+(0.18+0.3*amt)+')';g.lineWidth=2*s;g.beginPath();
    for(let i=0;i<n;i++){const x0=r()*W*1.3,sp=(1500+r()*900)*s,len=(40+r()*50)*s,ph=r();const y=((ph*H*1.4+t*sp)%(H*1.4))-H*0.2,x=x0-y*0.18;g.moveTo(x,y);g.lineTo(x-len*0.18,y+len)}g.stroke()}
  else if(type==='snow'){const n=Math.round(40+220*a.f.amount);g.fillStyle='rgba(255,255,255,'+(0.5+0.4*amt)+')';
    for(let i=0;i<n;i++){const x0=r()*W,sz=(2+r()*5)*s,sp=(60+r()*120)*s,ph=r(),y=((ph*H*1.2+t*sp)%(H*1.2))-H*0.1,x=x0+Math.sin(t*0.8+i)*30*s;g.globalAlpha=amt*(0.4+0.6*r());g.beginPath();g.arc(x,y,sz,0,6.283);g.fill()}}
  else if(type==='dust'){const n=Math.round(30+140*a.f.amount);g.globalCompositeOperation='screen';
    for(let i=0;i<n;i++){const x0=r()*W,y0=r()*H,sz=(1.2+r()*3.2)*s,x=x0+Math.sin(t*0.21+i*1.7)*40*s+t*6*s,y=y0+Math.cos(t*0.17+i)*30*s-t*4*s,tw=0.5+0.5*Math.sin(t*(0.7+r())+i);g.fillStyle='rgba(255,236,200,'+(0.55*amt*tw)+')';g.beginPath();g.arc(((x%W)+W)%W,((y%H)+H)%H,sz,0,6.283);g.fill()}}
  else if(type==='embers'){const n=Math.round(20+110*a.f.amount);g.globalCompositeOperation='lighter';
    for(let i=0;i<n;i++){const x0=r()*W,sp=(90+r()*160)*s,ph=r(),y=H*1.05-((ph*H*1.2+t*sp)%(H*1.2)),x=x0+Math.sin(t*1.3+i)*26*s,sz=(1.5+r()*3)*s,fl=0.6+0.4*Math.sin(t*9+i*3);g.fillStyle='rgba(255,'+(120+Math.round(r()*80))+',40,'+(0.8*amt*fl)+')';g.beginPath();g.arc(x,y,sz,0,6.283);g.fill()}}
  else if(type==='fog'){const sp=fogSprite();g.globalAlpha=0.55*amt;for(let i=0;i<5;i++){const w=W*(1.2+r()*0.8),h=w*0.5,x=((r()*W+t*(12+r()*18)*s)%(W+w))-w,y=H*(0.45+r()*0.5)-h/2;g.drawImage(sp,x,y,w,h)}}
  else if(type==='leak'){const k=a.k,x=-W*0.6+k*W*2.2,gr=g.createRadialGradient(x,H*0.3,0,x,H*0.3,W*0.9);gr.addColorStop(0,'rgba(255,170,80,'+0.65*amt+')');gr.addColorStop(0.5,'rgba(255,90,40,'+0.25*amt+')');gr.addColorStop(1,'rgba(255,60,20,0)');g.globalCompositeOperation='screen';g.fillStyle=gr;g.fillRect(0,0,W,H)}
  g.restore()}
let FOG=null;function fogSprite(){if(FOG)return FOG;const c=new OffscreenCanvas(512,256),g=c.getContext('2d'),r=rng(7);for(let i=0;i<40;i++){const x=r()*512,y=128+(r()-0.5)*120,rad=40+r()*90,gr=g.createRadialGradient(x,y,0,x,y,rad);gr.addColorStop(0,'rgba(235,235,240,0.22)');gr.addColorStop(1,'rgba(235,235,240,0)');g.fillStyle=gr;g.fillRect(0,0,512,256)}return FOG=c}

/* ---------- light and the finish ---------- */
let SCR=null;function scratch(W,H){if(!SCR||SCR.width!==W||SCR.height!==H){SCR=new OffscreenCanvas(W,H)}return SCR}
function glow(g,W,H,amt){if(amt<=0.01)return;const w=Math.max(8,Math.round(W/6)),h=Math.max(8,Math.round(H/6)),c=glow.c&&glow.c.width===w?glow.c:(glow.c=new OffscreenCanvas(w,h)),cg=c.getContext('2d');
  cg.clearRect(0,0,w,h);cg.filter='brightness(0.8) contrast(2.4) blur('+Math.max(2,w/60)+'px)';cg.drawImage(g.canvas,0,0,w,h);cg.filter='none';
  g.save();g.globalCompositeOperation='screen';g.globalAlpha=Math.min(1,amt*0.9);g.imageSmoothingQuality='high';g.drawImage(c,0,0,W,H);g.restore()}
function chroma(g,W,H,amt){if(amt<=0.01)return;const c=scratch(W,H),cg=c.getContext('2d'),d=Math.round(10*amt*W/1080)||1;
  cg.globalCompositeOperation='copy';cg.drawImage(g.canvas,0,0);cg.globalCompositeOperation='multiply';cg.fillStyle='#f00';cg.fillRect(0,0,W,H);cg.globalCompositeOperation='destination-in';cg.drawImage(g.canvas,0,0);cg.globalCompositeOperation='source-over';
  g.save();g.globalCompositeOperation='screen';g.globalAlpha=0.6;g.drawImage(c,-d,0);g.restore();
  cg.globalCompositeOperation='copy';cg.drawImage(g.canvas,0,0);cg.globalCompositeOperation='multiply';cg.fillStyle='#00f';cg.fillRect(0,0,W,H);cg.globalCompositeOperation='destination-in';cg.drawImage(g.canvas,0,0);cg.globalCompositeOperation='source-over';
  g.save();g.globalCompositeOperation='screen';g.globalAlpha=0.6;g.drawImage(c,d,0);g.restore()}
const GRAIN=[];function grainTile(i){if(GRAIN[i])return GRAIN[i];const c=new OffscreenCanvas(256,256),g=c.getContext('2d'),im=g.createImageData(256,256),r=rng(1000+i);for(let p=0;p<im.data.length;p+=4){const v=Math.round(128+(r()+r()+r()-1.5)*90);im.data[p]=im.data[p+1]=im.data[p+2]=v;im.data[p+3]=255}g.putImageData(im,0,0);return GRAIN[i]=c}
function finish(g,W,H,t){const f=CUT.doc.finish||{};
  const ex=f.exposure||0,co=f.contrast||0,sa=f.saturation||0,wa=f.warmth||0;
  if(ex||co||sa){const c=scratch(W,H),cg=c.getContext('2d');cg.globalCompositeOperation='copy';cg.drawImage(g.canvas,0,0);cg.globalCompositeOperation='source-over';g.save();g.globalCompositeOperation='copy';g.filter='brightness('+(1+ex*0.5)+') contrast('+(1+co*0.5)+') saturate('+(1+sa)+')';g.drawImage(c,0,0);g.restore()}
  if(wa){g.save();g.globalCompositeOperation='soft-light';g.fillStyle=wa>0?'rgba(255,150,60,'+(wa*0.35)+')':'rgba(70,130,255,'+(-wa*0.35)+')';g.fillRect(0,0,W,H);g.restore()}
  if(f.vignette){g.save();const gr=g.createRadialGradient(W/2,H*0.46,Math.min(W,H)*0.35,W/2,H*0.46,Math.hypot(W,H)*0.6);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,'+(f.vignette*0.75)+')');g.fillStyle=gr;g.fillRect(0,0,W,H);g.restore()}
  if(f.grain){g.save();g.globalCompositeOperation='overlay';g.globalAlpha=f.grain*0.32;const tile=grainTile(Math.floor(t*24)%8),p=g.createPattern(tile,'repeat'),sc=W/1080;p.setTransform(new DOMMatrix([sc*1.4,0,0,sc*1.4,0,0]));g.fillStyle=p;g.fillRect(0,0,W,H);g.restore()}}

/* ---------- lettering ---------- */
const FIT=new Map();
function fitText(g,tx,font,box){const key=tx.text+'|'+font+'|'+box.w+'|'+box.h+'|'+tx.size;if(FIT.has(key))return FIT.get(key);
  const words=tx.text.split(/\s+/).filter(Boolean),wrap=sz=>{g.font=sz+'px "'+font+'"';const lines=[];let cur='';for(const w of words){const n=cur?cur+' '+w:w;if(g.measureText(n).width>box.w&&cur){lines.push(cur);cur=w}else cur=n}if(cur)lines.push(cur);return lines};
  let sz=tx.size||0,lines;if(sz){lines=wrap(sz)}else{let lo=8,hi=Math.min(400,box.h);for(let i=0;i<14;i++){const m=(lo+hi)/2,ls=wrap(m),wid=Math.max(...ls.map(l=>g.measureText(l).width));if(ls.length*m*1.18<=box.h&&wid<=box.w)lo=m;else hi=m}sz=Math.floor(lo);lines=wrap(sz)}
  const r={sz,lines};if(FIT.size>400)FIT.clear();FIT.set(key,r);return r}
/* draws a text in the current space (screen pixels at 1080 wide, or painting pixels) */
function drawText(g,tx,t,scale){const r=textTime(tx);if(t<r.at||t>=r.end)return;
  const b=tx.box,font=tx.font||'Archivo',fit=fitText(g,tx,font,b),u=t-r.at;let alpha=1,shown=null,chars=null;
  if(tx.reveal==='fade')alpha=Math.min(1,u/0.25,(r.end-t)/0.25);
  else if(tx.reveal==='type'){const tot=tx.text.length,dur=Math.min(1.2,Math.max(0.3,r.dur*0.4));chars=Math.floor(tot*Math.min(1,u/dur))}
  let wt=null;if(tx.reveal==='read'||tx.reveal==='pop'){const ws=TM.words.filter(w=>w.at>=r.at-0.02);shown=0;wt=[];const n=tx.text.split(/\s+/).filter(Boolean).length;for(let i=0;i<n;i++){const w=ws[i];wt.push(w?w.at:r.at);if(!w||w.at<=t)shown=i+1;else break}}
  g.save();g.translate(b.x+b.w/2,b.y+b.h/2);if(b.rot)g.rotate(b.rot*Math.PI/180);g.globalAlpha*=alpha;
  g.font=(font==='Archivo'?'800 ':'')+fit.sz+'px "'+font+'"';g.textBaseline='middle';g.textAlign=tx.align||'center';
  const lh=fit.sz*1.18,y0=-((fit.lines.length-1)*lh)/2,x0=tx.align==='left'?-b.w/2:tx.align==='right'?b.w/2:0;let wi=0,ci=0;
  for(let i=0;i<fit.lines.length;i++){let line=fit.lines[i];const lw=line.split(' ');
    if(shown!=null){const keep=Math.max(0,Math.min(lw.length,shown-wi));wi+=lw.length;if(!keep)continue;line=lw.slice(0,keep).join(' ');
      // keep the words where they'll sit when the line is whole
      const full=g.measureText(fit.lines[i]).width,xl=tx.align==='left'?-b.w/2:tx.align==='right'?b.w/2-full:-full/2;g.textAlign='left';
      if(tx.reveal==='pop'){// each word lands as it's said: big, then settles
        let xx=xl;const sp=g.measureText(' ').width;lw.slice(0,keep).forEach((w,k)=>{const at=wt[wi-lw.length+k]||r.at,age=t-at,sc=age<0.16?1.45-0.45*EASE.out(age/0.16):1,ww=g.measureText(w).width;g.save();g.translate(xx+ww/2,y0+i*lh);g.scale(sc,sc);g.globalAlpha*=Math.min(1,0.3+age/0.08);drawLine(g,w,-ww/2,0,tx,fit.sz);g.restore();xx+=ww+sp})}
      else drawLine(g,line,xl,y0+i*lh,tx,fit.sz);
      g.textAlign=tx.align||'center';continue}
    if(chars!=null){const keep=Math.max(0,Math.min(line.length,chars-ci));ci+=line.length+1;if(!keep)continue;if(keep<line.length){const full=g.measureText(line).width;g.textAlign='left';const xl=tx.align==='left'?-b.w/2:tx.align==='right'?b.w/2-full:-full/2;drawLine(g,line.slice(0,keep),xl,y0+i*lh,tx,fit.sz);g.textAlign=tx.align||'center';continue}}
    drawLine(g,line,x0,y0+i*lh,tx,fit.sz)}
  g.restore()}
function drawLine(g,s,x,y,tx,sz){if(tx.edge){g.lineJoin='round';g.lineWidth=Math.max(2,sz*0.14);g.strokeStyle='rgba(0,0,0,.92)';g.strokeText(s,x,y)}g.fillStyle=tx.color||'#fff';g.fillText(s,x,y)}

/* captions: the read, a few words at a time, the word being said picked out */
let CAPC={rev:-1,src:'',list:[]};
function capChunks(){const c=CUT.doc.captions,key=CUT.rev+'|'+TM.words.length+'|'+(TM.words[0]?TM.words[0].at:0);if(CAPC.src===key)return CAPC.list;
  const ws=TM.words.filter(w=>!c.skip.includes(w.line)),out=[];let cur=null;
  for(const w of ws){const end=/[.,!?;:—]$/.test(w.word);if(!cur||cur.ws.length>=c.words||cur.line!==w.line||w.at-cur.ws[cur.ws.length-1].end>0.5){cur={line:w.line,ws:[]};out.push(cur)}cur.ws.push(w);if(end)cur.full=true;if(end)cur=null}
  out.forEach(ch=>{ch.at=ch.ws[0].at});out.forEach((ch,i)=>{const nx=out[i+1],last=ch.ws[ch.ws.length-1];ch.end=nx&&nx.at-last.end<0.7?nx.at:last.end+0.35});
  CAPC={src:key,list:out};return out}
function drawCaptions(g,W,H,t){const c=CUT.doc.captions;if(!c||!c.on||!TM.words.length)return;const ch=capChunks().find(x=>t>=x.at&&t<x.end);if(!ch)return;
  const s=W/1080,sz=c.size*s,y=H*c.y,words=ch.ws.map(w=>c.upper?w.word.toUpperCase():w.word);g.save();g.font='800 '+sz+'px "Archivo"';g.textBaseline='middle';
  const sp=g.measureText(' ').width,wid=words.map(w=>g.measureText(w).width),maxW=W*0.84;
  // wrap to two lines at most
  const lines=[[]];let lw=0;words.forEach((w,i)=>{if(lw+wid[i]>maxW&&lines[lines.length-1].length){lines.push([]);lw=0}lines[lines.length-1].push(i);lw+=wid[i]+sp});
  const lh=sz*1.16,y0=y-((lines.length-1)*lh)/2;
  lines.forEach((ln,li)=>{const tot=ln.reduce((a,i)=>a+wid[i],0)+sp*(ln.length-1);let x=(W-tot)/2;const yy=y0+li*lh;
    if(c.style==='box'){g.fillStyle='rgba(12,12,14,.78)';const p=sz*0.32;g.beginPath();g.roundRect(x-p,yy-lh/2-p*0.2,tot+p*2,lh+p*0.4,sz*0.22);g.fill()}
    for(const i of ln){const w=ch.ws[i],on=t>=w.at&&t<(w.end||w.at+0.3),pop=c.style==='pop'&&on?1+0.12*Math.max(0,1-(t-w.at)/0.12):1;
      g.save();g.translate(x+wid[i]/2,yy);g.scale(pop,pop);g.textAlign='center';
      if(c.style==='plain'){g.shadowColor='rgba(0,0,0,.75)';g.shadowBlur=sz*0.25;g.shadowOffsetY=sz*0.05}
      else if(c.style!=='box'){g.lineJoin='round';g.lineWidth=sz*0.16;g.strokeStyle='rgba(0,0,0,.95)';g.strokeText(words[i],0,0)}
      g.fillStyle=on&&c.style!=='plain'?'#ffd23f':'#ffffff';g.fillText(words[i],0,0);g.restore();x+=wid[i]+sp}});
  g.restore()}

/* ---------- the whole frame ---------- */
function drawFrame(g,W,H,t,want){
  want=want||(()=>{});const T=T_();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';g.filter='none';g.fillStyle='#000';g.fillRect(0,0,W,H);
  if(!T.length||!CUT.doc)return true;const i=FORCE?Math.max(0,T.findIndex(y=>y.s.id===FORCE)):shotIndexAt(t),x=T[i];if(!x)return true;
  const c=camAt(x,t,W);let ok=true;
  if(c){if(c.blur>0.02)g.filter='blur('+(c.blur*14*W/1080).toFixed(1)+'px)';ok=drawShotAt(g,W,H,x,t,c,want);g.filter='none'}
  const act=fxAt(t);
  for(const a of act)if(['rain','snow','dust','embers','fog','leak'].includes(a.f.type))particles(g,W,H,a,t);
  let gl=0,cr=0;for(const a of act){if(a.f.type==='glow')gl=Math.max(gl,a.f.amount*edgeFade(a));if(a.f.type==='chroma')cr=Math.max(cr,a.f.amount*Math.sin(Math.PI*Math.min(1,a.k)))}
  glow(g,W,H,gl);chroma(g,W,H,cr);
  for(const a of act)if(a.f.type==='overlay'&&a.f.file){const m=pic(a.f.file,want,a.u);if(!m){ok=false;continue}const b=a.f.box||{x:0,y:0,w:1080},s=W/1080,mw=dimW(m),mh=dimH(m);
    g.save();g.globalCompositeOperation=a.f.blend==='multiply'?'multiply':a.f.blend==='normal'?'source-over':a.f.blend==='lighter'?'lighter':'screen';g.globalAlpha=a.f.amount*Math.min(1,a.u/0.2,(a.r.end-t)/0.2);const dh=b.w*s*mh/mw;if(a.f.reveal==='wipe'){const k=clamp(a.u/Math.max(0.2,a.r.dur*0.6),0,1);g.beginPath();g.rect(b.x*s,b.y*s-2,b.w*s*k,dh+4);g.clip()}g.drawImage(m,b.x*s,b.y*s,b.w*s,dh);g.restore()}
  finish(g,W,H,t);
  // flashes and dips, and the transitions that are flashes and dips
  for(const a of act){if(a.f.type==='flash'){g.save();g.globalAlpha=a.f.amount*Math.pow(1-a.k,2);g.fillStyle=a.f.color||'#fff';g.fillRect(0,0,W,H);g.restore()}
    else if(a.f.type==='dip'){g.save();g.globalAlpha=a.f.amount*Math.sin(Math.PI*a.k);g.fillStyle=a.f.color||'#000';g.fillRect(0,0,W,H);g.restore()}}
  if(x.s.trans==='flash'&&i>0&&t<x.at+0.25){g.save();g.globalAlpha=0.9*Math.pow(1-(t-x.at)/0.25,2);g.fillStyle='#fff';g.fillRect(0,0,W,H);g.restore()}
  if(x.s.trans==='dip'&&i>0&&t<x.at+0.2){g.save();g.globalAlpha=1-(t-x.at)/0.2;g.fillStyle='#000';g.fillRect(0,0,W,H);g.restore()}
  const nx=T[i+1];if(nx&&nx.s.trans==='dip'&&t>nx.at-0.2){g.save();g.globalAlpha=(t-(nx.at-0.2))/0.2;g.fillStyle='#000';g.fillRect(0,0,W,H);g.restore()}
  // words on the screen, then captions on top
  const s=W/1080;g.save();g.scale(s,s);for(const tx of CUT.doc.texts)if(tx.place==='screen')drawText(g,tx,t,s);g.restore();
  drawCaptions(g,W,H,t);
  return ok}
