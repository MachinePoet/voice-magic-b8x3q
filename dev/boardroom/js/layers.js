/* ---------- stage 2: plates, layers and depth ----------
   A shot can sit on its painting's plate, with layers stacked on it. Each layer has a depth from 0 (the plate)
   to 10 (at the lens). When the camera moves, nearer layers move further, so the foreground slides past the
   background. The first frame always looks exactly like the painting. */
const DEPTH_K=0.08; // depth 10 moves 1.8 times as far as the plate
const LIFE=[['none','Still'],['breath','Breathes'],['sway','Sways']];
const parts=path=>{const i=path.lastIndexOf('/'),dir=i<0?'':path.slice(0,i+1),file=path.slice(i+1),stem=file.replace(/\.(png|jpe?g|webp)$/i,'');return{dir,file,stem}};
function partsOf(paint){ // its plate and layers, by the naming rule: <stem>_plate.png, <stem>_layer-<name>.png
  const {dir,stem}=parts(paint),pl=[],ly=[];
  for(const it of ART.items){if(it.path===paint)continue;const p=parts(it.path);if(p.dir!==dir)continue;const f=p.stem.toLowerCase(),s=stem.toLowerCase();
    if(f===s+'_plate'||f.startsWith(s+'_plate_')||f.startsWith(s+'_plate-'))pl.push(it);else if((f.startsWith(s+'_layer-')||f.startsWith(s+'_layer_'))&&!/[-_](blink|mouth([-_][a-hx])?|mouth-open)$/i.test(f))ly.push(it)} // a layer's blink and mouths belong to Eye Magic, not the board
  return{plate:pl[0]||null,layers:ly};
}
const lname=path=>{const s=parts(path).stem,m=s.match(/_layer[-_](.+)$/i);return m?m[1].replace(/[-_]+/g,' '):s};
function newLayer(path,depth){return{file:path,depth:depth==null?4:depth,life:'none',move:null}}
function applyParts(s,quiet){const p=partsOf(s.painting);if(!p.plate&&!p.layers.length)return false;
  s.plate=p.plate?p.plate.path:null;s.layers=p.layers.map((l,i)=>newLayer(l.path,Math.min(10,4+i*2)));
  if(!quiet)toast('Using its plate'+(p.layers.length?' and '+p.layers.length+' layer'+(p.layers.length>1?'s':''):'')+'. Set each layer\'s depth on the right; nearer layers slide past the plate.',6000);return true}

/* where a layer sits in the frame: the camera, pushed by its depth */
function depthFrame(f,f0,depth){const p=1+depth*DEPTH_K,c0x=f0.x+f0.w/2,c0y=f0.y+f0.h/2,cx=f.x+f.w/2,cy=f.y+f.h/2,w=f0.w*Math.pow(f.w/f0.w,p),h=w/AR;
  return{x:c0x+(cx-c0x)*p-w/2,y:c0y+(cy-c0y)*p-h/2,w,h}}
const BBOX=new Map();
function bboxOf(path,bm){if(BBOX.has(path))return BBOX.get(path);const W=96,H=Math.max(1,Math.round(96*bm.height/bm.width)),c=new OffscreenCanvas(W,H),g=c.getContext('2d');g.drawImage(bm,0,0,W,H);
  const d=g.getImageData(0,0,W,H).data;let x0=W,y0=H,x1=-1,y1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(d[(y*W+x)*4+3]>16){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  const k=bm.width/W,b=x1<0?{x:0,y:0,w:bm.width,h:bm.height}:{x:x0*k,y:y0*k,w:(x1-x0+1)*k,h:(y1-y0+1)*k};BBOX.set(path,b);return b}
/* draws one shot at time t into a canvas of W x H; returns false if a picture is still loading */
function drawShot(g,W,H,x,t,want){
  const s=x.s,f=frameAt(x,t);if(!f)return true;const L=s.layers&&s.layers.length?s.layers:null,base=L&&s.plate?s.plate:s.painting;
  const bmBase=base?ART.ready.get(base):null,paintBm=s.painting?ART.ready.get(s.painting):null;let ok=true;
  if(!bmBase){if(base)want(base);ok=false}
  const pw=paintBm?paintBm.width:(bmBase?bmBase.width:1),ph=paintBm?paintBm.height:(bmBase?bmBase.height:1);
  g.imageSmoothingQuality='high';
  if(bmBase){const sx=bmBase.width/pw,sy=bmBase.height/ph;g.drawImage(bmBase,f.x*sx,f.y*sy,f.w*sx,f.h*sy,0,0,W,H)}
  if(!L)return ok;
  const f0=s.start,k=x.len>0?clamp((t-x.at)/x.len,0,1):0,e=(EASE[s.ease||'smooth']||EASE.smooth)(k);
  for(const l of L.slice().sort((a,b)=>(a.depth||0)-(b.depth||0))){
    const bm=ART.ready.get(l.file);if(!bm){want(l.file);ok=false;continue}
    const fd=depthFrame(f,f0,l.depth||0),sc=W/fd.w;
    g.save();g.setTransform(sc,0,0,sc,-fd.x*sc,-fd.y*sc); // painting space -> canvas
    const bb=bboxOf(l.file,bm),bx=bb.x*pw/bm.width,by=bb.y*ph/bm.height,bw=bb.w*pw/bm.width,bh=bb.h*ph/bm.height;
    if(l.move){const dx=(l.move.dx||0)*e,dy=(l.move.dy||0)*e,ds=1+((l.move.scale||1)-1)*e,ax=bx+bw/2,ay=by+bh/2;g.translate(ax+dx,ay+dy);g.scale(ds,ds);g.translate(-ax,-ay)}
    if(l.life==='breath'){const v=1+0.012*Math.sin(t*2*Math.PI/3.6),ax=bx+bw/2,ay=by+bh;g.translate(ax,ay);g.scale(1+(v-1)*0.4,v);g.translate(-ax,-ay)}
    else if(l.life==='sway'){const a=0.011*Math.sin(t*2*Math.PI/4.2),ax=bx+bw/2,ay=by+bh;g.translate(ax,ay);g.rotate(a);g.translate(-ax,-ay)}
    g.drawImage(bm,0,0,pw,ph);g.restore();
  }
  return ok;
}

/* ---------- the layers panel: plate, layers, and the side view ---------- */
const LV={drag:null};
function renderLayers(){
  const el=$('#layers');if(!el)return;const x=selShot();
  if(!x||!x.s.painting){el.hidden=true;return}el.hidden=false;const s=x.s,L=s.layers||[];
  const plates=ART.items.filter(i=>i.kind==='plate'),layers=ART.items.filter(i=>i.kind==='layer'&&!L.some(l=>l.file===i.path)),p=partsOf(s.painting);
  const offer=!L.length&&(p.plate||p.layers.length);
  el.innerHTML='<h3>Plate and layers<span class="grow"></span>'+(L.length?'<button id="lyFlat" title="Back to the flat painting">Flat</button>':'')+'</h3>'+
    (offer?'<div class="ly-offer">This painting has '+(p.plate?'a plate':'no plate')+(p.layers.length?' and '+p.layers.length+' layer'+(p.layers.length>1?'s':''):'')+'. <button id="lyUse" class="primary">Use them</button></div>':'')+
    (L.length||!offer?'<label class="ly-row">Plate <select id="lyPlate"><option value="">'+(L.length?'The painting itself':'None (flat painting)')+'</option>'+plates.map(i=>'<option value="'+esc(i.path)+'"'+(i.path===s.plate?' selected':'')+'>'+esc(i.name)+'</option>').join('')+'</select></label>':'')+
    (L.length?'<canvas id="lySide" width="400" height="'+(46+L.length*26)+'" title="The side view: drag a layer toward the camera (left) to bring it nearer"></canvas>':'')+
    L.map((l,i)=>'<div class="ly" data-i="'+i+'"><span class="ly-n">'+esc(lname(l.file))+'</span><span class="ly-d">depth '+(+l.depth||0).toFixed(1)+'</span><select data-life="'+i+'">'+LIFE.map(([k,t])=>'<option value="'+k+'"'+((l.life||'none')===k?' selected':'')+'>'+t+'</option>').join('')+'</select>'+
      '<button data-mv="'+i+'" class="'+(l.move?'on':'')+'" title="Let this layer move by itself during the shot">Moves</button><button data-rm="'+i+'" title="Take this layer off the shot">×</button>'+
      (l.move?'<div class="ly-mv">Across <input type="number" data-k="dx" data-i="'+i+'" value="'+(l.move.dx||0)+'" step="10"> Down <input type="number" data-k="dy" data-i="'+i+'" value="'+(l.move.dy||0)+'" step="10"> Size <input type="number" data-k="scale" data-i="'+i+'" value="'+Math.round((l.move.scale||1)*100)+'" step="5">%<span class="hint">by the end of the shot, in painting pixels</span></div>':'')+'</div>').join('')+
    (layers.length?'<label class="ly-row">Add a layer <select id="lyAdd"><option value="">Pick one…</option>'+layers.map(i=>'<option value="'+esc(i.path)+'">'+esc(lname(i.path))+' · '+esc(i.folder||'')+'</option>').join('')+'</select></label>':(L.length?'':'<p class="hint">Layers are cutouts on a transparent background, named like <b>'+esc(parts(s.painting).stem)+'_layer-raccoon.png</b>. None in the folder for this painting yet.</p>'));
  const u=$('#lyUse');if(u)u.onclick=()=>change(()=>applyParts(s));
  const fl=$('#lyFlat');if(fl)fl.onclick=()=>change(()=>{s.layers=[];s.plate=null});
  const pl=$('#lyPlate');if(pl)pl.onchange=e=>change(()=>{s.plate=e.target.value||null},true);
  const ad=$('#lyAdd');if(ad)ad.onchange=e=>{if(e.target.value)change(()=>{(s.layers||(s.layers=[])).push(newLayer(e.target.value))})};
  el.querySelectorAll('[data-life]').forEach(q=>q.onchange=e=>change(()=>{s.layers[+q.dataset.life].life=e.target.value},true));
  el.querySelectorAll('[data-mv]').forEach(q=>q.onclick=()=>change(()=>{const l=s.layers[+q.dataset.mv];l.move=l.move?null:{dx:0,dy:0,scale:1}}));
  el.querySelectorAll('[data-rm]').forEach(q=>q.onclick=()=>change(()=>{s.layers.splice(+q.dataset.rm,1)}));
  el.querySelectorAll('.ly-mv input').forEach(q=>q.onchange=e=>change(()=>{const l=s.layers[+q.dataset.i],v=+e.target.value||0;if(q.dataset.k==='scale')l.move.scale=clamp(v/100,0.2,5);else l.move[q.dataset.k]=v},true));
  drawSide();
}
function drawSide(){
  const cv=$('#lySide');if(!cv)return;const x=selShot();if(!x)return;const L=x.s.layers||[],g=cv.getContext('2d'),W=cv.width,H=cv.height;g.clearRect(0,0,W,H);
  const X=d=>W-30-(W-100)*(d/10); // depth 10 at the camera (left), 0 at the plate (right)
  g.fillStyle=css('--mute');g.font='600 12px Archivo,system-ui';g.fillText('camera',8,H/2+4);
  g.strokeStyle=css('--line2');g.lineWidth=1;g.beginPath();g.moveTo(60,H/2);g.lineTo(W-20,H/2);g.stroke();
  g.strokeStyle=css('--mute');g.lineWidth=4;g.beginPath();g.moveTo(X(0),8);g.lineTo(X(0),H-8);g.stroke();g.fillStyle=css('--mute');g.font='600 11px Archivo,system-ui';g.fillText('plate',X(0)-32,H-8);
  L.forEach((l,i)=>{const xx=X(l.depth||0),y=24+i*26;g.strokeStyle=css('--gold')||'#d4a017';g.lineWidth=4;g.beginPath();g.moveTo(xx,y-10);g.lineTo(xx,y+10);g.stroke();g.fillStyle=css('--ink');g.font='600 12px Archivo,system-ui';const t=lname(l.file);g.fillText(t,Math.min(xx+8,W-g.measureText(t).width-4),y+4)});
  cv.onpointerdown=e=>{const r=cv.getBoundingClientRect(),py=(e.clientY-r.top)*H/r.height,i=clamp(Math.round((py-24)/26),0,L.length-1);if(!L.length)return;cv.setPointerCapture(e.pointerId);LV.drag={i,on:BD.doc};move(e)};
  const move=e=>{if(!LV.drag)return;const r=cv.getBoundingClientRect(),px=(e.clientX-r.left)*W/r.width,d=clamp((W-30-px)/(W-100)*10,0,10);if(!HAND.live(()=>{L[LV.drag.i].depth=Math.round(d*10)/10},{on:LV.drag.on})){LV.drag=null;return}drawSide();CAM.draw();const dd=$$('#layers .ly-d')[LV.drag.i];if(dd)dd.textContent='depth '+L[LV.drag.i].depth.toFixed(1)};
  cv.onpointermove=move;cv.onpointerup=cv.onpointercancel=()=>{if(!LV.drag)return;LV.drag=null;HAND.done();renderLayers()};
}
