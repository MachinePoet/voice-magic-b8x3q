/* ---------- the cut page: preview, transport, timeline, inspector ---------- */
const PL={t:0,on:false,raf:0,end:null,res:null,safe:false};
const TLV={pps:60,drag:null};
const ED={draw(){}},CAM={draw(){}}; // Board Room names the shared code calls
function renderArt(){} function renderAll(){renderCut()}

/* the preview */
function pvCanvas(){return $('#pv')}
let PVW=0;
function pvDraw(){const cv=pvCanvas();if(!cv)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height;
  const ok=drawFrame(g,W,H,PL.t,p=>{if(p.startsWith('vid:')||p.startsWith('ext:'))return;if(isVid(p))return void setTimeout(pvSoon,120);picBitmap(p).then(b=>{if(b){ART.ready.set(p,b);pvSoon()}})});
  if(!PL.on)pvOverlay(g,W,H);tcUi()}
let PVQ=0;function pvSoon(){if(PVQ)return;PVQ=requestAnimationFrame(()=>{PVQ=0;pvDraw()})}
function pvOverlay(g,W,H){const s=W/1080;g.save();
  if(PL.safe){g.strokeStyle='rgba(255,210,63,.9)';g.setLineDash([8*s,6*s]);g.lineWidth=2*s;g.strokeRect(W*0.06,H*0.14,W*0.88,H*0.60);g.setLineDash([]);g.fillStyle='rgba(255,210,63,.9)';g.font='600 '+(22*s)+'px Archivo';g.fillText('safe area',W*0.06+6*s,H*0.14+26*s)}
  if(CUT.camEdit&&CUT.sel.k==='shot'){const x=T_().find(y=>y.s.id===CUT.sel.id);if(x&&PL.t>=x.at&&PL.t<x.end){const tg=camTarget(x,PL.t,false);g.fillStyle='rgba(22,168,154,.92)';g.font='700 '+(22*s)+'px Archivo';const lab='Camera: '+(tg?tg.what==='key'?'this key':tg.what==='start'?'the start':'the end':'drag to add a key here')+' · drag to move, wheel to size';const tw=g.measureText(lab).width;g.fillRect(10*s,10*s,tw+20*s,34*s);g.fillStyle='#fff';g.fillText(lab,20*s,34*s)}}
  for(const q of pinsOnScreen()){g.beginPath();g.arc(q.X,q.Y,7*Math.max(1,s*1.4),0,6.283);g.fillStyle=Math.abs(q.d[0])+Math.abs(q.d[1])>0.3?'#ffd23f':'#16a89a';g.fill();g.lineWidth=2;g.strokeStyle='#fff';g.stroke()}
  const sel=CUT.sel;if(sel.k==='text'){const x=CUT.doc&&CUT.doc.texts.find(y=>y.id===sel.id);if(x){const r=pvTextRect(x);if(r){g.strokeStyle='#5b93f5';g.lineWidth=2;g.setLineDash([6,4]);g.strokeRect(r.x,r.y,r.w,r.h);g.setLineDash([]);g.fillStyle='#5b93f5';g.fillRect(r.x+r.w-7,r.y+r.h-7,14,14)}}}
  g.restore()}
/* where a text's box sits on the preview (painting lettering goes through its shot's camera) */
function pvTextRect(x){const cv=pvCanvas(),W=cv.width,H=cv.height;
  if(x.place==='screen'){const k=W/1080;return{x:x.box.x*k,y:x.box.y*k,w:x.box.w*k,h:x.box.h*k}}
  const T=T_(),sh=T.find(y=>y.s.id===x.shot);if(!sh)return null;const t=clamp(PL.t,sh.at,sh.end-0.001),c=camAt(sh,t,W);if(!c)return null;const f0=sh.s.start,cam0=frameAt(sh,t),fd=depthFrame(cam0,f0,x.depth||0),k=W/fd.w;
  return{x:(x.box.x-fd.x)*k,y:(x.box.y-fd.y)*k,w:x.box.w*k,h:x.box.h*k,k,fd}}
function pvPoint(e){const cv=pvCanvas(),b=cv.getBoundingClientRect();return{px:(e.clientX-b.left)*cv.width/b.width,py:(e.clientY-b.top)*cv.height/b.height}}
/* which camera frame the playhead is on: the start, the end, a key, or a new key made where it stands */
/* a camera frame stays on its painting (no black edges), unless the painting is smaller than the frame */
function inPainting(f,s){if(f.h!=null)f.h=r3(f.w/AR);const b=ART.ready.get(s.painting)||ART.ready.get(s.plate),it=ART.byPath.get(s.painting);if(!b&&!(it&&it.w))return f;const pw=b?dimW(b):it.w,ph=b?dimH(b):it.h;f.w=r3(Math.min(f.w,pw,ph*AR));const h=f.w/AR;f.x=r3(clamp(f.x,0,pw-f.w));f.y=r3(clamp(f.y,0,ph-h));if(f.h!=null)f.h=r3(h);return f}
function camTarget(x,t,make){const s=x.s,k=x.len>0?(t-x.at)/x.len:0;if(k<0.03)return{f:s.start,what:'start'};if(k>0.97)return{f:s.end,what:'end'};
  for(const key of s.keys||[]){const kt=key.cue?cueTime(key.cue).t:x.at+(key.at||0);if(Math.abs(kt-t)<1.6/24)return{f:key,what:'key'}}
  if(!make)return null;const f=frameAt(x,t),key={cue:anchorAt(t,true),at:0,x:r3(f.x),y:r3(f.y),w:r3(f.w)};(s.keys||(s.keys=[])).push(key);return{f:key,what:'new key'}}
/* a layer's painting pixels <-> the preview, through the camera and the layer's depth (pose and breath left out) */
function layerSpace(x,l){const cv=pvCanvas(),t=clamp(PL.t,x.at,x.end-0.001),fd=depthFrame(frameAt(x,t),x.s.start,l.depth||0),k=cv.width/fd.w;return{to:(px,py)=>[(px-fd.x)*k,(py-fd.y)*k],from:(X,Y)=>[fd.x+X/k,fd.y+Y/k]}}
function pinsOnScreen(){const out=[];if(CUT.sel.k!=='shot'||!CUT.doc)return out;const x=T_().find(y=>y.s.id===CUT.sel.id);if(!x||PL.t<x.at||PL.t>=x.end)return out;
  (x.s.layers||[]).forEach((l,li)=>{if(!(l.pins||[]).length)return;const sp=layerSpace(x,l),D=warpAt(l,PL.t)||{};for(const p of l.pins){const d=D[p.id]||[0,0],[X,Y]=sp.to(p.x+d[0],p.y+d[1]);out.push({x,l,li,p,X,Y,d,sp})}});return out}
function pvInit(){const cv=pvCanvas();let drag=null;
  cv.onpointerdown=e=>{if(PL.on||!CUT.doc)return;const {px,py}=pvPoint(e),T=T_();
    if(CUT.pick){const P=CUT.pick,x=T.find(y=>y.s.id===P.shot);CUT.pick=null;cv.style.cursor='';if(!x)return;const l=x.s.layers[P.li],t=clamp(PL.t,x.at,x.end-0.001),fd=depthFrame(frameAt(x,t),x.s.start,l.depth||0),k=cv.width/fd.w;
      cutChange(()=>{l.pivot={x:r3(fd.x+px/k),y:r3(fd.y+py/k)}},true);toast('Pivot set. Poses turn about that point.',3000);return}
    if(CUT.pinMode){const P=CUT.pinMode,x=T.find(y=>y.s.id===P.shot);if(x&&PL.t>=x.at&&PL.t<x.end){const l=x.s.layers[P.li],[X,Y]=layerSpace(x,l).from(px,py);cutChange(()=>{(l.pins||(l.pins=[])).push({id:uid().slice(0,8),x:r3(X),y:r3(Y)})},true);toast('Pin '+l.pins.length+' set. Add more, or press Done; then drag a pin to bend the layer on the word under the playhead.',3500)}return}
    {const hit=pinsOnScreen().find(q=>Math.hypot(q.X-px,q.Y-py)<16);if(hit){cv.setPointerCapture(e.pointerId);drag={pin:hit,px,py,on:CUT.doc,cue:anchorAt(PL.t,false)};return}}
    if(CUT.camEdit&&CUT.sel.k==='shot'){const x=T.find(y=>y.s.id===CUT.sel.id);if(!x||PL.t<x.at||PL.t>=x.end)return toast('Put the playhead inside the selected shot to move its camera.');cv.setPointerCapture(e.pointerId);drag={cam:true,x,tg:null,px,py,on:CUT.doc};return}
    if(CUT.sel.k!=='text')return;const x=CUT.doc.texts.find(y=>y.id===CUT.sel.id);if(!x)return;const r=pvTextRect(x);if(!r)return;
    const corner=px>r.x+r.w-14&&px<r.x+r.w+10&&py>r.y+r.h-14&&py<r.y+r.h+10,inside=px>=r.x&&px<=r.x+r.w&&py>=r.y&&py<=r.y+r.h;if(!corner&&!inside)return;
    cv.setPointerCapture(e.pointerId);drag={x,mode:corner?'size':'move',px,py,box:{...x.box},k:x.place==='screen'?cv.width/1080:r.k,on:CUT.doc}};
  cv.onpointermove=e=>{if(!drag)return;const {px,py}=pvPoint(e);if(px===drag.px&&py===drag.py)return;
    if(CHAND.live(()=>move(px,py),{on:drag.on,full:!!drag.cam})){CUT.rev++;pvDraw()}else drag=null};
  const move=(px,py)=>{
    if(drag.pin){const q=drag.pin,[X,Y]=q.sp.from(px,py),l=q.l,cue=drag.cue;l.warp=l.warp||[];let k=l.warp.find(k=>k.cue.line===cue.line&&k.cue.word===cue.word&&!k.cue.offset);
      if(!k){const D=warpAt(l,PL.t)||{};k={cue,d:{}};for(const p of l.pins)k.d[p.id]=(D[p.id]||[0,0]).map(r3);l.warp.push(k)}k.d[q.p.id]=[r3(X-q.p.x),r3(Y-q.p.y)];return}
    if(drag.cam){if(!drag.tg){drag.tg=camTarget(drag.x,PL.t,true);drag.f0={x:drag.tg.f.x,y:drag.tg.f.y}}const f=drag.tg.f,sc=(f.w)/cv.width;f.x=r3(drag.f0.x-(px-drag.px)*sc);f.y=r3(drag.f0.y-(py-drag.py)*sc);inPainting(f,drag.x.s);return}
    const dx=(px-drag.px)/drag.k,dy=(py-drag.py)/drag.k,bx=drag.x.box;
    if(drag.mode==='move'){bx.x=r3(drag.box.x+dx);bx.y=r3(drag.box.y+dy)}else{bx.w=Math.max(20,r3(drag.box.w+dx));bx.h=Math.max(16,r3(drag.box.h+dy))}};
  cv.onpointerup=cv.onpointercancel=()=>{if(!drag)return;drag=null;CHAND.done()};
  cv.addEventListener('wheel',e=>{if(!CUT.camEdit||CUT.sel.k!=='shot'||PL.on)return;const x=T_().find(y=>y.s.id===CUT.sel.id);if(!x||PL.t<x.at||PL.t>=x.end)return;e.preventDefault();
    CHAND.live(()=>{const tg=camTarget(x,PL.t,true),f=tg.f,cx=f.x+f.w/2,cy=f.y+f.w/AR/2,w=clamp(f.w*(e.deltaY>0?1.05:1/1.05),40,6000);f.w=r3(w);f.x=r3(cx-w/2);f.y=r3(cy-w/AR/2);inPainting(f,x.s);CUT.rev++},{rest:400,full:true});pvDraw()},{passive:false})}
function tcUi(){const a=$('#tc'),b=$('#tc2'),s=fmtTc(PL.t);if(a)a.textContent=s;if(b)b.textContent=s+' / '+fmtTc(cutEnd());const h=$('#tlHead');if(h)h.style.left=(PL.t*TLV.pps)+'px'}
function fmtTc(t){const f=Math.round(t*24),s=Math.floor(f/24),m=Math.floor(s/60);return m+':'+pad2(s%60)+':'+pad2(f%24)}

/* playing: the sound is the clock */
async function warm(){const miss=[];ART.hold=true;for(const s of CUT.doc.shots)for(const p of [s.painting,s.plate,...(s.layers||[]).flatMap(l=>[l.file,l.blink,l.talk&&l.talk.file,...(l.talk&&l.talk.mouths?Object.values(l.talk.mouths):[])])])if(p&&!isVid(p)&&!ART.ready.has(p)){const b=await picBitmap(p);if(b)ART.ready.set(p,b);else miss.push(p)}return miss}
async function play(from){if(PL.on)return stopPlay();if(!CUT.doc)return;const end=cutEnd();if(from==null)from=PL.t>=end-0.05?0:PL.t;const still=onThis();await warm();if(!still()||PL.on||!CUT.doc)return;PL.on=true;PL.end=null;$('#bPlay').classList.add('on');$('#bPlay').textContent='■ Stop';sndPlay(from);loop()}
function loop(){if(!PL.on)return;const t=sndNow();PL.t=t==null?PL.t:t;const end=PL.end!=null?PL.end:cutEnd();if(PL.t>=end){PL.t=end;stopPlay();return}pvDraw();PL.raf=requestAnimationFrame(loop)}
function stopPlay(){if(!PL.on)return;PL.on=false;cancelAnimationFrame(PL.raf);sndStop();const b=$('#bPlay');if(b){b.classList.remove('on');b.textContent='▶ Play'}if(PL.res){const r=PL.res;PL.res=null;r()}pvDraw();renderInspTime()}
function playRange(a,b){return new Promise(async res=>{if(PL.on)stopPlay();PL.t=a;const still=onThis();await warm();if(!still()||!CUT.doc)return res();PL.on=true;PL.end=b;PL.res=res;sndPlay(a);loop()})}
function seek(t){PL.t=clamp(t,0,cutEnd());if(PL.on){sndPlay(PL.t)}else{pvDraw();renderInspTime()}}
function step(n){seek(Math.round(PL.t*24+n)/24)}

/* ---------- the timeline: a lane each for shots, the read's words, lettering, effects and the sound ---------- */
function tlFit(){const w=$('#tlSc').clientWidth-30;TLV.pps=clamp(w/Math.max(4,cutEnd()),12,600);renderTl()}
function renderTl(){const el=$('#tlIn2');if(!el||!CUT.doc)return;const pps=TLV.pps,end=cutEnd(),W=Math.ceil(end*pps)+40,T=T_();el.style.width=W+'px';
  const step=pps>160?0.5:pps>60?1:pps>25?2:5;let ru='';for(let s=0;s<=end;s+=step)ru+='<i style="left:'+(s*pps)+'px">'+(s%1?'':fmt(s).replace(/\.0$/,''))+'</i>';$('#tlRuler').innerHTML=ru;
  const sel=CUT.sel,pal=['#c98a2b','#4b7bd1','#3a9a64','#b8555e','#7d63c8','#2e98a8','#a3843a'],pIdx=new Map();
  $('#tlShots').innerHTML=T.map(x=>{if(!pIdx.has(x.s.painting))pIdx.set(x.s.painting,pIdx.size);const c=pal[pIdx.get(x.s.painting)%pal.length];
    return'<div class="blk shot'+(sel.k==='shot'&&sel.id===x.s.id?' on':'')+(flagsOf(x).length?' flag':'')+'" data-k="shot" data-id="'+x.s.id+'" style="left:'+(x.at*pps)+'px;width:'+Math.max(4,x.len*pps-2)+'px;--c:'+c+'" title="'+esc('Shot '+x.n+' · '+shotName(x.s)+' · '+cueLabel(x.s.cue)+' · '+fmtLen(x.len))+'"><b>'+x.n+'</b><span>'+esc(shotName(x.s))+'</span>'+(x.s.trans!=='cut'?'<em>'+x.s.trans+'</em>':'')+(x.n>1?'<s class="edge" data-edge="start"></s>':'')+'</div>'}).join('');
  {const B=beatsOf(),bl=$('#tlBeats');bl.hidden=!B;$('#labBeat').hidden=!B;if(B)bl.innerHTML=B.beats.map((t,i)=>'<i class="'+((i-B.down)%4===0?'bar':'')+'" style="left:'+(t*pps)+'px"></i>').join('')+(B.sections||[]).map(s=>'<b style="left:'+(s.start*pps)+'px;width:'+Math.max(4,(s.end-s.start)*pps)+'px">'+esc(s.label)+'</b>').join('')}
  {let free=-1;$('#tlWords').innerHTML=TM.words.map(w=>{const x=w.at*pps,room=x>=free;if(room)free=x+w.word.length*7+6;return'<i class="'+(w.est?'est':'')+(room?'':' tick')+'" style="left:'+x+'px" title="'+esc(w.word)+' · line '+w.line+', word '+w.idx+'">'+(room?esc(w.word):'')+'</i>'}).join('')}
  const lane=(arr,k,lab)=>arr.map(x=>{const r=fxTime(x),rows=lab(x);return'<div class="blk '+k+(sel.k===k&&sel.id===x.id?' on':'')+'" data-k="'+k+'" data-id="'+x.id+'" style="left:'+(r.at*pps)+'px;width:'+Math.max(6,r.dur*pps-2)+'px;top:'+(rows.row*24+3)+'px" title="'+esc(rows.t)+'"><span>'+esc(rows.t)+'</span><s class="edge r" data-edge="end"></s></div>'}).join('');
  const rowOf=arr=>{const ends=[];return x=>{const r=fxTime(x);let i=0;while(ends[i]!=null&&ends[i]>r.at+0.01)i++;ends[i]=r.end;return i}};
  const rt=rowOf(CUT.doc.texts),rf=rowOf(CUT.doc.fx);
  const texts=CUT.doc.texts.slice().sort((a,b)=>fxTime(a).at-fxTime(b).at),fxs=CUT.doc.fx.slice().sort((a,b)=>fxTime(a).at-fxTime(b).at);
  $('#tlTexts').innerHTML=lane(texts,'text',x=>({row:rt(x),t:(x.place==='painting'?'✎ ':'')+x.text}));
  $('#tlFx').innerHTML=lane(fxs,'fx',x=>({row:rf(x),t:(CUT_FX.find(z=>z[0]===x.type)||[0,x.type])[1]}));
  const nRows=(arr,f)=>{const g=rowOf(arr);let m=0;for(const x of arr.slice().sort((a,b)=>fxTime(a).at-fxTime(b).at))m=Math.max(m,g(x));return m+1};
  $('#tlTexts').style.height=(nRows(CUT.doc.texts)*24+8)+'px';$('#tlFx').style.height=(nRows(CUT.doc.fx)*24+8)+'px';
  $('#tlNotes').innerHTML=(CUT.doc.notes||[]).map(n=>'<b class="'+(n.done?'done':'')+'" style="left:'+(n.at*pps)+'px" title="'+esc(fmt(n.at)+' · '+(n.text||'note'))+'"></b>').join('')+(QC.last?QC.last.items.filter(i=>i.at!=null).map(i=>'<u class="'+i.level+'" style="left:'+(i.at*pps)+'px" title="'+esc(i.text)+'"></u>').join(''):'');
  drawWave();tcUi()}
function drawWave(){const cv=$('#tlWave');if(!cv)return;const pps=TLV.pps,end=cutEnd(),W=Math.ceil(end*pps)+40,H=56,dpr=Math.min(2,devicePixelRatio||1);cv.width=W*dpr;cv.height=H*dpr;cv.style.width=W+'px';cv.style.height=H+'px';
  const g=cv.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,W,H);const P=soundPeaks();if(!P)return;g.fillStyle=SND.scratch?css('--faint'):css('--blue');
  for(let x=0;x<W;x++){const t0=x/pps-SND.startsAt,t1=(x+1)/pps-SND.startsAt;if(t1<0)continue;const a=Math.floor(t0*P.rate),b=Math.ceil(t1*P.rate);let m=0;for(let i=Math.max(0,a);i<Math.min(P.p.length,b);i++)if(P.p[i]>m)m=P.p[i];const h=Math.max(1,m*(H-6));g.fillRect(x,(H-h)/2,1,h)}}
function tlInit(){const sc=$('#tlSc'),inn=$('#tlIn2');
  const tAt=e=>{const r=inn.getBoundingClientRect();return clamp((e.clientX-r.left)/TLV.pps,0,cutEnd())};
  inn.onpointerdown=e=>{const blk=e.target.closest('.blk'),edge=e.target.dataset.edge;
    if(!blk){seek(tAt(e));const mv=ev=>seek(tAt(ev)),up=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up)};addEventListener('pointermove',mv);addEventListener('pointerup',up);return}
    const k=blk.dataset.k,id=blk.dataset.id;select(k,id);
    const item=k==='shot'?CUT.doc.shots.find(s=>s.id===id):(k==='fx'?CUT.doc.fx:CUT.doc.texts).find(x=>x.id===id);if(!item)return;
    if(k==='shot'&&edge!=='start'){seek(Math.max(tAt(e),T_().find(x=>x.s.id===id).at+0.001));return}
    const r=k==='shot'?null:fxTime(item);TLV.drag={k,item,edge,on:CUT.doc,t0:tAt(e),at0:r?r.at:0,dur0:r?r.dur:0,moved:false};inn.setPointerCapture(e.pointerId)};
  inn.onpointermove=e=>{const d=TLV.drag;if(!d)return;const t=tAt(e);if(Math.abs(t-d.t0)*TLV.pps<3&&!d.moved)return;d.moved=true;const free=e.altKey;
    if(!CHAND.live(()=>move(d,t,free),{on:d.on,full:true})){TLV.drag=null;return}CUT.rev++;renderTl();pvDraw()};
  const move=(d,t,free)=>{const bt=snapBeat(t,free);
    if(d.k==='shot'){d.item.cue=bt!=null?anchorAt(bt,true):anchorAt(t,free)}
    else if(d.edge==='end'){let e2=t;if(!free){const w=TM.words.reduce((b,w)=>Math.abs(w.at-t)<Math.abs(b.at-t)?w:b,TM.words[0]||{at:t});if(w&&Math.abs(w.at-t)*TLV.pps<14)e2=w.at}d.item.dur=r3(Math.max(0.1,e2-d.at0));delete d.item.until}
    else{const at=d.at0+(t-d.t0),ba=snapBeat(at,free);d.item.cue=ba!=null?anchorAt(ba,true):anchorAt(Math.max(0,at),free);if(d.item.dur==null&&d.item.shot)d.item.dur=r3(d.dur0)}};
  inn.onpointerup=inn.onpointercancel=e=>{const d=TLV.drag;if(!d)return;TLV.drag=null;CHAND.done()};
  sc.addEventListener('wheel',e=>{if(!e.ctrlKey&&!e.metaKey)return;e.preventDefault();zoomTl(e.deltaY<0?1.25:0.8)},{passive:false});
  $('#tlZin').onclick=()=>zoomTl(1.4);$('#tlZout').onclick=()=>zoomTl(1/1.4);$('#tlZfit').onclick=tlFit}
/* a beat wins over a word when it's closer, within a few pixels */
function snapBeat(t,free){const B=beatsOf();if(!B||free)return null;let bb=null;for(const x of B.beats)if(bb==null||Math.abs(x-t)<Math.abs(bb-t))bb=x;if(bb==null||Math.abs(bb-t)*TLV.pps>10)return null;const w=TM.words.reduce((a,w)=>a&&Math.abs(a.at-t)<Math.abs(w.at-t)?a:w,null);return w&&Math.abs(w.at-t)<Math.abs(bb-t)?null:bb}
function zoomTl(k){const sc=$('#tlSc'),mid=(sc.scrollLeft+sc.clientWidth/2)/TLV.pps;TLV.pps=clamp(TLV.pps*k,8,900);renderTl();sc.scrollLeft=mid*TLV.pps-sc.clientWidth/2}

/* ---------- selection and the inspector ---------- */
function select(k,id){CUT.sel={k,id};renderInsp();renderTl();pvDraw()}
const wordOpts=(c,blank)=>(blank?'<option value="">'+blank+'</option>':'')+TM.lines.filter(l=>!l.sfx&&!l.note).map(L=>'<optgroup label="'+esc('Line '+L.line+': '+L.text.slice(0,50))+'">'+L.words.map((w,i)=>'<option value="'+L.line+'.'+(i+1)+'"'+(c&&c.line===L.line&&c.word===i+1?' selected':'')+'>'+esc(L.line+' · '+w.word)+'</option>').join('')+'</optgroup>').join('');
const cueOf=v=>{if(!v)return null;const [l,w]=v.split('.').map(Number);return{line:l,word:w,offset:0}};
const sel_=(id,opts,v)=>'<select id="'+id+'">'+opts.map(([k,t])=>'<option value="'+esc(k)+'"'+(String(v)===String(k)?' selected':'')+'>'+esc(t)+'</option>').join('')+'</select>';
const fld=(lab,inner,hint)=>'<label class="fld"><span>'+lab+'</span>'+inner+(hint?'<small>'+hint+'</small>':'')+'</label>';
function renderInsp(){const el=$('#insp');if(!el||!CUT.doc)return;const s=CUT.sel,tab=CUT.tab||'sel';
  const tabs='<div class="seg2 itabs"><button data-tab="sel" class="'+(tab==='sel'?'on':'')+'">Selected</button><button data-tab="add" class="'+(tab==='add'?'on':'')+'">Add</button><button data-tab="look" class="'+(tab==='look'?'on':'')+'">Look &amp; sound</button><button data-tab="check" class="'+(tab==='check'?'on':'')+'">Check<span class="badge" id="qcBadge"></span></button></div>';
  let body='';
  if(tab==='add')body=addPanel();else if(tab==='look')body=lookPanel();else if(tab==='check')body='<div id="qcList"></div>';
  else if(s.k==='shot'){const x=T_().find(y=>y.s.id===s.id)||T_()[shotIndexAt(PL.t)];if(x){CUT.sel={k:'shot',id:x.s.id};body=shotPanel(x)}}
  else if(s.k==='fx'){const f=CUT.doc.fx.find(y=>y.id===s.id);body=f?fxPanel(f):''}
  else if(s.k==='text'){const x=CUT.doc.texts.find(y=>y.id===s.id);body=x?textPanel(x):''}
  if(!body&&tab==='sel'){const x=T_()[shotIndexAt(PL.t)];if(x){CUT.sel={k:'shot',id:x.s.id};body=shotPanel(x)}}
  el.innerHTML=tabs+'<div class="ibody">'+body+'</div>';
  el.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{CUT.tab=b.dataset.tab;renderInsp()});
  wireInsp();if(tab==='check')renderQC();else qcBadge()}
function renderInspTime(){if(CUT.tab&&CUT.tab!=='sel')return;if(CUT.sel.k==='shot'){const x=T_()[shotIndexAt(PL.t)];if(x&&x.s.id!==CUT.sel.id){CUT.sel={k:'shot',id:x.s.id};renderInsp();renderTl()}else if(x&&(x.s.layers||[]).length&&!(document.activeElement&&document.activeElement.closest('#insp')))renderInsp()}}
function shotPanel(x){const s=x.s,arts=ART.items.filter(i=>i.kind==='painting'||isVid(i.path)),f=flagsOf(x);
  return'<h3>Shot '+x.n+' <small>'+esc(shotName(s))+' · '+fmtLen(x.len)+'</small></h3>'+(f.length?'<p class="lbad">'+esc(f.join(' · '))+'</p>':'')+
   '<div class="g2">'+fld('Starts on','<select id="iCue">'+wordOpts(s.cue)+'</select>')+fld('Comes in with',sel_('iTrans',[['cut','A cut'],['flash','A flash'],['dip','Through black'],['whip','A whip pan']],s.trans||'cut'))+
   fld('Painting','<select id="iPaint">'+arts.map(i=>'<option value="'+esc(i.path)+'"'+(i.path===s.painting?' selected':'')+'>'+esc(i.name)+'</option>').join('')+(s.painting&&!ART.byPath.has(s.painting)?'<option selected>'+esc(s.painting)+' (missing)</option>':'')+'</select>')+
   fld('Ease',sel_('iEase',EASES,s.ease||'smooth'))+'</div>'+
   '<div class="g2">'+fld('Start size','<input type="number" id="iZs" step="1" value="'+Math.round(zoomOf(s,s.start))+'">','% of the painting\'s width')+fld('End size','<input type="number" id="iZe" step="1" value="'+Math.round(zoomOf(s,s.end))+'">','smaller = closer')+'</div>'+
   '<label class="cb"><input type="checkbox" id="iHold"'+(s.hold?' checked':'')+'> Still on purpose (the check lets it hold)</label>'+
   '<h4>Camera</h4><label class="cb"><input type="checkbox" id="iCam"'+(CUT.camEdit?' checked':'')+'> Move the camera on the picture</label><p class="hint">Drag the picture to pan, wheel to size, at the playhead: on the start, the end, a key, or a new key where it stands. '+((s.keys||[]).length?(s.keys.length+' key'+(s.keys.length>1?'s':'')+' in this shot.'):'No keys yet: the camera runs start to end.')+'</p>'+
   ((s.keys||[]).length?'<ul class="klist">'+s.keys.map((k,j)=>({k,j,t:k.cue?cueTime(k.cue).t:x.at})).sort((a,b)=>a.t-b.t).map(({k,j,t})=>'<li><button class="linkish" data-kgo="'+j+'">'+fmt(t)+'</button> '+esc(k.cue?cueLabel(k.cue):'')+' · '+Math.round(zoomOf(s,k))+'% '+sel_('iKe'+j,[['','flows through'],['smooth','settles on it'],['out','leaves fast'],['in','lands hard'],['linear','even']],k.ease||'')+'</li>').join('')+'</ul>':'')+'<div class="row"><button id="iKey" title="Hold the camera\'s frame at this word; the move passes through it">Key the camera here</button>'+((s.keys||[]).length?'<button id="iKeyX">Remove the key here</button><button id="iKeysX">Clear the keys</button>':'')+'</div>'+
   ((s.layers||[]).length?'<h4>Layers</h4>'+s.layers.map((l,i)=>'<div class="lyr"><b>'+esc(lname(l.file))+'</b>'+sel_('iLife'+i,[['none','Still'],['breath','Breathes'],['sway','Sways'],['idle','Alive (both, never repeats)']],l.life||'none')+(l.life&&l.life!=='none'?sel_('iAmt'+i,[[0.5,'subtly'],[1,'as painted'],[2,'big']],l.amt==null?1:l.amt):'')+
     '<label>Depth <input type="number" min="0" max="10" step="0.5" id="iDep'+i+'" value="'+(l.depth||0)+'"></label>'+
     '<label class="cb" title="'+(l.blink?esc(l.blink):'Needs a picture named '+esc(l.file.replace(/\.png$/i,''))+'-blink.png')+'"><input type="checkbox" id="iBl'+i+'"'+(l.blink?' checked':'')+(!l.blink&&!blinkFile(l)?' disabled':'')+'> Blinks</label>'+
     '<label class="cb" title="'+(l.talk?esc(l.talk.mouths?Object.keys(l.talk.mouths).sort().join(' '):l.talk.file):'Needs '+esc(lname(l.file))+'-mouth-A.png to -mouth-X.png (or one -mouth.png)')+'"><input type="checkbox" id="iTk'+i+'"'+(l.talk&&l.talk.on?' checked':'')+(!l.talk?' disabled':'')+'> Talks'+(l.talk&&l.talk.mouths?' ('+Object.keys(l.talk.mouths).length+' mouths)':'')+'</label>'+
     (l.talk&&l.talk.on&&speakers().length>1?sel_('iWho'+i,[['','on every line'],...speakers().map(w=>[w,'on '+w+'\'s lines'])],l.talk.who||''):'')+
     '<div class="pose"><span>Pose here'+((l.keys||[]).length?' · '+l.keys.length+' key'+(l.keys.length>1?'s':''):'')+'</span>'+poseFields(l,i)+'<button id="iPiv'+i+'" title="Click the picture where this layer turns: a neck, a shoulder, a wrist">Pivot</button>'+'<button id="iPin'+i+'" title="Puppet pins: click the picture to pin the parts that stay and the part that moves">'+(CUT.pinMode&&CUT.pinMode.li===i&&CUT.pinMode.shot===s.id?'Done pinning':'Pins'+((l.pins||[]).length?' ('+l.pins.length+')':''))+'</button>'+((l.pins||[]).length?'<button id="iPinX'+i+'" title="Remove the pins and their bends">No pins</button>':'')+((l.keys||[]).length?'<button id="iPoseX'+i+'" title="Remove every pose on this layer">Clear</button>':'')+'</div></div>').join(''):
     '<p class="hint">Flat painting: no plate or layers yet. When GPT paints them (<b>'+esc(parts(s.painting||'x.png').stem)+'_plate.png</b>, <b>_layer-name.png</b>, and <b>_layer-name-blink.png</b> for blinks) they come in on the board.</p>')+
   fld('Note','<input type="text" id="iNote" value="'+esc(s.note||'')+'">')+(s.why?'<p class="hint">Why: '+esc(s.why)+'</p>':'')+
   '<div class="row"><button id="iSplit" title="Split this shot at the word under the playhead (S)">Split here</button><button id="iDel" title="Remove this shot (Delete)">Remove</button></div>'}
const speakers=()=>[...new Set(TM.lines.map(l=>l.who).filter(Boolean))];
function poseFields(l,i){const p=poseAt(l,PL.t)||{rot:0,dx:0,dy:0,scale:1};return'<label>Turn <input type="number" step="1" id="iPr'+i+'" value="'+Math.round(p.rot)+'">°</label><label>→ <input type="number" step="2" id="iPx'+i+'" value="'+Math.round(p.dx)+'"></label><label>↓ <input type="number" step="2" id="iPy'+i+'" value="'+Math.round(p.dy)+'"></label><label>Size <input type="number" step="0.02" id="iPs'+i+'" value="'+r3(p.scale)+'"></label>'+(l.blink?'<label class="cb"><input type="checkbox" id="iPe'+i+'"'+(p.eyes==='shut'?' checked':'')+'> Eyes shut</label>':'')}
/* a pose goes on the word under the playhead, replacing any pose already on that word */
function setPose(l,patch){const cue=anchorAt(PL.t,false);cutChange(()=>{l.keys=l.keys||[];let k=l.keys.find(k=>k.cue.line===cue.line&&k.cue.word===cue.word);const cur=poseAt(l,PL.t)||{rot:0,dx:0,dy:0,scale:1};
  if(!k){k={cue,rot:r3(cur.rot),dx:r3(cur.dx),dy:r3(cur.dy),scale:r3(cur.scale)};if(cur.eyes)k.eyes=cur.eyes;l.keys.push(k)}Object.assign(k,patch);if(k.eyes!=='shut')delete k.eyes},true);
  const L=lineOf(cue.line);toast('Pose on "'+(L&&L.words[cue.word-1]?L.words[cue.word-1].word:'')+'".',1800)}
function zoomOf(s,f){const b=ART.ready.get(s.painting)||(ART.byPath.get(s.painting)||{});const pw=b.width||b.w||1024;return f?100*f.w/pw:100}
function blinkFile(l){const st=l.file.replace(/\.(png|webp)$/i,'');const it=ART.items.find(i=>i.path.startsWith(st)&&/[-_]blink\.(png|webp)$/i.test(i.path));return it?it.path:null}
function fxPanel(f){const r=fxTime(f),T=T_(),inShot=T.find(x=>r.at>=x.at&&r.at<x.end);
  return'<h3>'+esc((CUT_FX.find(z=>z[0]===f.type)||[0,f.type])[1])+' <small>'+fmt(r.at)+' · '+fmtLen(r.dur)+'</small></h3>'+
   '<div class="g2">'+fld('Starts on','<select id="fCue">'+wordOpts(f.cue,f.cue?null:'At '+fmt(r.at)+(f.shot?' (into its shot)':''))+'</select>')+fld('Offset','<input type="number" id="fOff" step="0.04" value="'+((f.cue&&f.cue.offset)||0)+'">','seconds after the word')+
   fld('Ends','<select id="fUntil">'+wordOpts(f.until,f.dur==null&&f.shot?'With its shot':'After its length')+'</select>')+fld('Length','<input type="number" id="fDur" step="0.04" min="0.04" value="'+r3(r.dur)+'"'+(f.until?' disabled':'')+'>','seconds')+'</div>'+
   fld('Amount','<input type="range" id="fAmt" min="0" max="1" step="0.01" value="'+f.amount+'">')+
   (['flash','dip'].includes(f.type)?fld('Colour','<input type="color" id="fCol" value="'+(f.color||(f.type==='flash'?'#ffffff':'#000000'))+'">'):'')+
   (f.type==='overlay'?fld('Picture or video','<select id="fFile"><option value="">Pick one…</option>'+ART.items.concat(VIDS()).map(i=>'<option value="'+esc(i.path)+'"'+(i.path===f.file?' selected':'')+'>'+esc(i.path)+'</option>').join('')+'</select>')+fld('Or a shared file','<input type="text" id="fPath" placeholder="/boss/BOSS_589_Opening_Signature.png" value="'+esc(f.file&&f.file[0]==='/'?f.file:'')+'">','a path from the Titles folder, for the signature or the card')+fld('Blend',sel_('fBlend',[['screen','Light on dark (screen)'],['multiply','Dark on light (multiply)'],['normal','As it is']],f.blend||'screen'))+fld('Comes in',sel_('fRev',[['','Fades in'],['wipe','Writes on from the left']],f.reveal||''))+
     '<div class="g3">'+fld('Left','<input type="number" id="fBx" value="'+((f.box&&f.box.x)||0)+'">')+fld('Top','<input type="number" id="fBy" value="'+((f.box&&f.box.y)||0)+'">')+fld('Width','<input type="number" id="fBw" value="'+((f.box&&f.box.w)||1080)+'">')+'</div>':'')+
   (f.why?'<p class="hint">Why: '+esc(f.why)+'</p>':'')+'<div class="row"><button id="fDel">Remove</button></div>'}
function VIDS(){return(VIDLIST||[])}let VIDLIST=[];
function textPanel(x){const r=textTime(x),T=T_();
  return'<h3>'+(x.place==='painting'?'Lettering on the painting':'Words on the screen')+' <small>'+fmt(r.at)+' · '+fmtLen(r.dur)+'</small></h3>'+
   fld('Words','<textarea id="xText" rows="3">'+esc(x.text)+'</textarea>')+
   '<div class="g2">'+fld('Starts on','<select id="xCue">'+wordOpts(x.cue,x.cue?null:'At '+fmt(r.at))+'</select>')+fld('Ends','<select id="xUntil">'+wordOpts(x.until,x.dur==null&&x.shot?'With its shot':'After its length')+'</select>')+
   fld('Length','<input type="number" id="xDur" step="0.04" min="0.1" value="'+r3(r.dur)+'"'+(x.until?' disabled':'')+'>','seconds')+
   fld('Shows',sel_('xRev',[['cut','All at once'],['fade','Fades in'],['type','Letter by letter'],['read','Word by word, as it\'s said'],['pop','Each word lands as it\'s said (kinetic)']],x.reveal))+
   fld('Font',sel_('xFont',FONTS,x.font))+fld('Size','<input type="number" id="xSize" step="2" placeholder="fits the box" value="'+(x.size||'')+'">','blank: fills the box')+
   fld('Colour','<input type="color" id="xCol" value="'+(x.color||'#ffffff')+'">')+fld('Align',sel_('xAlign',[['left','Left'],['center','Centre'],['right','Right']],x.align))+'</div>'+
   '<label class="cb"><input type="checkbox" id="xEdge"'+(x.edge?' checked':'')+'> Dark edge</label>'+
   (x.place==='painting'?'<div class="g2">'+fld('On shot',sel_('xShot',T.map(y=>[y.s.id,'Shot '+y.n+' · '+shotName(y.s)]),x.shot))+fld('Depth','<input type="number" id="xDep" min="0" max="10" step="0.5" value="'+(x.depth||0)+'">','0: on the plate')+'</div>':'')+
   '<div class="g3">'+fld('Turn','<input type="number" id="xRot" step="1" value="'+(x.box.rot||0)+'">','degrees')+'</div>'+
   '<p class="hint">Drag the box on the picture to move it; drag its corner to size it.</p>'+(x.why?'<p class="hint">Why: '+esc(x.why)+'</p>':'')+'<div class="row"><button id="xDel">Remove</button></div>'}
function addPanel(){const x=T_()[shotIndexAt(PL.t)],w=anchorAt(PL.t,false),L=lineOf(w.line),ww=L&&L.words[w.word-1];
  return'<h3>Add at '+fmt(PL.t)+(ww?' <small>on "'+esc(ww.word)+'"</small>':'')+'</h3>'+
   '<h4>Words</h4><div class="row"><button id="aLetter">✎ Lettering on the painting</button><button id="aScreen">Words on the screen</button></div><p class="hint">Lettering moves with the camera: notes, signs, receipts. GPT paints no words, so they all go on here.</p>'+
   '<h4>Effects</h4><div class="fxg">'+CUT_FX.map(([k,t,h])=>'<button data-fx="'+k+'" title="'+esc(h)+'">'+esc(t)+'</button>').join('')+'</div><p class="hint">An effect starts on the word under the playhead. Rain, snow, dust, embers, fog and glow run to the end of the shot.</p>'+
   '<h4>A note</h4><div class="row"><button id="aNote">Note at '+fmt(PL.t)+'</button></div>'}
function lookPanel(){const c=CUT.doc.captions,f=CUT.doc.finish,sd=CUT.doc.sound||{};
  return'<h3>Captions</h3><label class="cb"><input type="checkbox" id="cOn"'+(c.on?' checked':'')+'> Caption the read</label>'+
   '<div class="g2">'+fld('Style',sel_('cStyle',CAP_STYLES.map(s=>[s[0],s[1]]),c.style))+fld('Words at once','<input type="number" id="cWords" min="1" max="8" value="'+c.words+'">')+
   fld('Size','<input type="number" id="cSize" min="24" max="160" step="2" value="'+c.size+'">')+fld('Height','<input type="range" id="cY" min="0.5" max="0.85" step="0.01" value="'+c.y+'">','keep within the safe area')+'</div>'+
   '<label class="cb"><input type="checkbox" id="cUp"'+(c.upper?' checked':'')+'> Capitals</label>'+
   fld('Leave out lines','<input type="text" id="cSkip" placeholder="e.g. 5" value="'+esc(c.skip.join(', '))+'">','lines already lettered on the painting')+
   '<h3>Finish</h3>'+[['exposure','Exposure'],['contrast','Contrast'],['saturation','Colour'],['warmth','Warmth']].map(([k,t])=>fld(t,'<input type="range" min="-1" max="1" step="0.02" data-fin="'+k+'" value="'+(f[k]||0)+'">')).join('')+
   [['grain','Grain'],['vignette','Vignette']].map(([k,t])=>fld(t,'<input type="range" min="0" max="1" step="0.02" data-fin="'+k+'" value="'+(f[k]||0)+'">')).join('')+'<label class="cb"><input type="checkbox" id="fMb"'+(f.mblur!==false?' checked':'')+'> Motion blur on fast moves, in the render</label>'+
   '<h3>Beat</h3><p class="hint">'+(beatsOf()?'From '+(beatsOf().src==='found'?'the sound':'the beats file')+' · '+(beatsOf().bpm||'?')+' BPM · '+beatsOf().beats.length+' beats. Shots and effects snap to beats as well as words.':'For music videos: find the beat in the sound, or the Hub writes '+esc(SH.def.titleId)+'_beats.json from Suno.')+'</p><div class="row"><button id="bBeat">'+(beatsOf()?'Find it again':'Find the beat')+'</button>'+(beatsOf()?'<button id="bBeatX">Clear</button>':'')+'</div>'+
   '<h3>Sound</h3><p class="hint">'+(SND.buf?(SND.scratch?'Scratch: the read only. Hand the mix off from Voice Magic and it comes in here.':esc(SND.name))+' · '+fmtLen(SND.buf.duration)+' · '+SND.lufs+' LUFS · peak '+SND.peak+' dB':'No sound yet.')+'</p>'+
   (SND.mixes.length?fld('Mix','<select id="sMix">'+SND.mixes.map(m=>'<option value="'+esc(m.path)+'"'+(m.path===SND.file?' selected':'')+'>'+esc(m.name)+'</option>').join('')+'</select>'):'')+
   '<div class="g2">'+fld('Starts at','<input type="number" id="sAt" step="0.04" value="'+(SND.startsAt||0)+'">','seconds on the cut')+fld('Level','<input type="number" id="sGain" step="0.5" value="'+(sd.gain||0)+'">','dB')+'</div>'+(SND.buf?fld('Loudness for',sel_('sTarget',LOUD.map(l=>[l[0],l[1]]),loudOf()[0]))+'<div class="row"><button id="sNorm" title="Sets the level so the mix sits at the target with peaks under the ceiling">Level it</button><span class="hint">Now '+(SND.lufs+(sd.gain||0)).toFixed(1)+' LUFS, peak '+(SND.peak+(sd.gain||0)).toFixed(1)+' dB</span></div>':'')}
/* a slider shows its value as it moves, and is one step to undo */
function slider(el,set){if(!el)return;el.oninput=()=>{if(CHAND.live(()=>{set(+el.value);CUT.rev++}))pvDraw()};el.onchange=()=>{el.oninput();CHAND.done()}}
function wireInsp(){const d=CUT.doc,s=CUT.sel,on=(id,ev,fn)=>{const e=$('#'+id);if(e)e[ev]=fn};
  if(CUT.tab==='add'){on('aLetter','onclick',()=>addText('painting'));on('aScreen','onclick',()=>addText('screen'));on('aNote','onclick',()=>typeNote());$$('#insp [data-fx]').forEach(b=>b.onclick=()=>addFx(b.dataset.fx));return}
  if(CUT.tab==='look'){const c=d.captions;on('cOn','onchange',e=>cutChange(()=>{c.on=e.target.checked},true));on('cStyle','onchange',e=>cutChange(()=>{c.style=e.target.value},true));on('cWords','onchange',e=>cutChange(()=>{c.words=clamp(Math.round(+e.target.value)||3,1,8)},true));
    on('cSize','onchange',e=>cutChange(()=>{c.size=clamp(+e.target.value||68,24,160)},true));slider($('#cY'),v=>{c.y=v});on('cUp','onchange',e=>cutChange(()=>{c.upper=e.target.checked},true));
    on('cSkip','onchange',e=>cutChange(()=>{c.skip=e.target.value.split(/[^\d]+/).map(Number).filter(n=>n>0)},true));
    $$('#insp [data-fin]').forEach(r=>slider(r,v=>{d.finish[r.dataset.fin]=v}));
    on('sMix','onchange',async e=>{cutChange(()=>{d.sound={file:e.target.value,startsAt:null,gain:(d.sound&&d.sound.gain)||0}},true);await loadSound();renderCut()});
    on('sAt','onchange',e=>cutChange(()=>{if(!d.sound)d.sound={file:SND.file,startsAt:0,gain:0};d.sound.startsAt=+e.target.value||0;SND.startsAt=d.sound.startsAt}));
    on('bBeat','onclick',async()=>{const still=onThis(),f=await beatsFile();if(!still())return;const B=f||(SND.buf&&!SND.scratch?detectBeats(SND.buf):null);if(!B)return toast('No music to find a beat in. Hand the mix off from Voice Magic first.');if(B.src==='found'&&SND.startsAt)B.beats=B.beats.map(t=>r3(t+SND.startsAt));cutChange(()=>{CUT.doc.beats=B});toast((f?'Read the beats file':'Found the beat')+': '+B.bpm+' BPM, '+B.beats.length+' beats.',5000)});on('bBeatX','onclick',()=>cutChange(()=>{d.beats=null}));on('fMb','onchange',e=>cutChange(()=>{d.finish.mblur=e.target.checked},true));on('sTarget','onchange',e=>cutChange(()=>{if(!d.sound)d.sound={file:SND.file,startsAt:SND.startsAt,gain:0};d.sound.target=+e.target.value}));on('sNorm','onclick',()=>{const LT=loudOf(),g=Math.round(Math.min(LT[0]-SND.lufs,LT[2]-SND.peak)*10)/10;cutChange(()=>{if(!d.sound)d.sound={file:SND.file,startsAt:SND.startsAt,gain:0};d.sound.gain=g});toast('Level set to '+(g>0?'+':'')+g+' dB: '+(SND.lufs+g).toFixed(1)+' LUFS, peak '+(SND.peak+g).toFixed(1)+' dB.'+(LT[0]-SND.lufs>g+0.05?' The peaks hold it under '+LT[0]+'; Voice Magic\'s limiter can bring it up.':''),6000)});on('sGain','onchange',e=>cutChange(()=>{if(!d.sound)d.sound={file:SND.file,startsAt:SND.startsAt,gain:0};d.sound.gain=clamp(+e.target.value||0,-24,12)},true));return}
  if(s.k==='shot'){const x=T_().find(y=>y.s.id===s.id);if(!x)return;const sh=x.s;
    on('iCue','onchange',e=>cutChange(()=>{sh.cue=cueOf(e.target.value)}));on('iTrans','onchange',e=>cutChange(()=>{sh.trans=e.target.value},true));on('iEase','onchange',e=>cutChange(()=>{sh.ease=e.target.value},true));
    on('iPaint','onchange',e=>setPaintingCut(sh,e.target.value));on('iHold','onchange',e=>cutChange(()=>{sh.hold=e.target.checked},true));on('iNote','onchange',e=>cutChange(()=>{sh.note=e.target.value},true));
    const rez=(which,v)=>{const b=ART.ready.get(sh.painting);const pw=b?b.width:1024,ph=b?b.height:1536;cutChange(()=>{const f=sh[which],k=clamp(v,6,100)*pw/100/f.w;sh[which]=scaled(f,k,pw,ph)},true)};
    on('iZs','onchange',e=>rez('start',+e.target.value));on('iZe','onchange',e=>rez('end',+e.target.value));
    (sh.layers||[]).forEach((l,i)=>{on('iLife'+i,'onchange',e=>cutChange(()=>{l.life=e.target.value},true));on('iDep'+i,'onchange',e=>cutChange(()=>{l.depth=clamp(+e.target.value||0,0,10)},true));
      on('iBl'+i,'onchange',e=>cutChange(()=>{l.blink=e.target.checked?blinkFile(l):null},true));on('iTk'+i,'onchange',e=>cutChange(()=>{if(l.talk)l.talk.on=e.target.checked},true))});
    on('iCam','onchange',e=>{CUT.camEdit=e.target.checked;pvDraw()});
    on('iKey','onclick',()=>{if(PL.t<x.at||PL.t>=x.end)return toast('Put the playhead inside this shot.');const tg=camTarget(x,PL.t,false);if(tg)return toast('The camera already has a frame here: the '+tg.what+'.');cutChange(()=>camTarget(x,PL.t,true));toast('Keyed the camera here. Tick "Move the camera on the picture" to reframe it.',4000)});
    on('iKeyX','onclick',()=>{const tg=camTarget(x,PL.t,false);if(!tg||tg.what!=='key')return toast('No key under the playhead.');cutChange(()=>{sh.keys=sh.keys.filter(k=>k!==tg.f)})});
    on('iKeysX','onclick',()=>cutChange(()=>{sh.keys=[]}));
    (sh.keys||[]).forEach((k,j)=>{on('iKe'+j,'onchange',e=>cutChange(()=>{k.ease=e.target.value||undefined}))});$$('#insp [data-kgo]').forEach(b=>b.onclick=()=>{const k=sh.keys[+b.dataset.kgo];seek(k.cue?cueTime(k.cue).t:x.at)});
    (sh.layers||[]).forEach((l,i)=>{on('iAmt'+i,'onchange',e=>cutChange(()=>{l.amt=+e.target.value},true));on('iWho'+i,'onchange',e=>cutChange(()=>{l.talk.who=e.target.value||null},true));
      for(const [id,k,f] of [['iPr','rot',v=>clamp(v,-180,180)],['iPx','dx',v=>v],['iPy','dy',v=>v],['iPs','scale',v=>clamp(v||1,0.2,5)]])on(id+i,'onchange',e=>setPose(l,{[k]:f(+e.target.value||0)}));
      on('iPe'+i,'onchange',e=>setPose(l,{eyes:e.target.checked?'shut':undefined}));
      on('iPiv'+i,'onclick',()=>{CUT.pick={shot:sh.id,li:i};pvCanvas().style.cursor='crosshair';toast('Click the picture where this layer turns.',3000)});
      on('iPoseX'+i,'onclick',()=>cutChange(()=>{l.keys=[]},true));
      on('iPin'+i,'onclick',()=>{if(CUT.pinMode&&CUT.pinMode.li===i&&CUT.pinMode.shot===sh.id){CUT.pinMode=null;pvCanvas().style.cursor=''}else{CUT.pinMode={shot:sh.id,li:i};CUT.camEdit=false;pvCanvas().style.cursor='crosshair';toast('Click the picture to set pins on '+lname(l.file)+'.',3000)}renderInsp();pvDraw()});
      on('iPinX'+i,'onclick',()=>cutChange(()=>{l.pins=[];l.warp=[]},true))});
    on('iSplit','onclick',()=>splitCut(PL.t));on('iDel','onclick',()=>removeSel());return}
  if(s.k==='fx'){const f=d.fx.find(y=>y.id===s.id);if(!f)return;
    on('fCue','onchange',e=>cutChange(()=>{const c=cueOf(e.target.value);if(c){c.offset=(f.cue&&f.cue.offset)||0;f.cue=c}}));on('fOff','onchange',e=>cutChange(()=>{if(f.cue)f.cue.offset=+e.target.value||0;else f.at=+e.target.value||0}));
    on('fUntil','onchange',e=>cutChange(()=>{f.until=cueOf(e.target.value)}));on('fDur','onchange',e=>cutChange(()=>{f.dur=Math.max(0.04,+e.target.value||0.5)}));
    slider($('#fAmt'),v=>{f.amount=v});on('fCol','onchange',e=>cutChange(()=>{f.color=e.target.value},true));
    on('fFile','onchange',e=>cutChange(()=>{f.file=e.target.value||undefined},true));on('fBlend','onchange',e=>cutChange(()=>{f.blend=e.target.value},true));on('fRev','onchange',e=>cutChange(()=>{f.reveal=e.target.value||undefined},true));on('fPath','onchange',e=>cutChange(()=>{const v=e.target.value.trim().replace(/\\/g,'/');f.file=v?(v[0]==='/'?v:'/'+v):undefined},true));
    for(const [id,k] of [['fBx','x'],['fBy','y'],['fBw','w']])on(id,'onchange',e=>cutChange(()=>{f.box=f.box||{x:0,y:0,w:1080};f.box[k]=+e.target.value||0},true));
    on('fDel','onclick',()=>removeSel());return}
  if(s.k==='text'){const x=d.texts.find(y=>y.id===s.id);if(!x)return;
    on('xText','onchange',e=>cutChange(()=>{x.text=e.target.value.slice(0,400)},true));on('xCue','onchange',e=>cutChange(()=>{x.cue=cueOf(e.target.value)}));on('xUntil','onchange',e=>cutChange(()=>{x.until=cueOf(e.target.value)}));
    on('xDur','onchange',e=>cutChange(()=>{x.dur=Math.max(0.1,+e.target.value||2)}));on('xRev','onchange',e=>cutChange(()=>{x.reveal=e.target.value},true));on('xFont','onchange',e=>cutChange(()=>{x.font=e.target.value},true));
    on('xSize','onchange',e=>cutChange(()=>{x.size=+e.target.value||null},true));on('xCol','onchange',e=>cutChange(()=>{x.color=e.target.value},true));on('xAlign','onchange',e=>cutChange(()=>{x.align=e.target.value},true));
    on('xEdge','onchange',e=>cutChange(()=>{x.edge=e.target.checked},true));on('xShot','onchange',e=>cutChange(()=>{x.shot=e.target.value}));on('xDep','onchange',e=>cutChange(()=>{x.depth=clamp(+e.target.value||0,0,10)},true));
    on('xRot','onchange',e=>cutChange(()=>{x.box.rot=+e.target.value||0},true));on('xDel','onclick',()=>removeSel())}}

/* editing */
async function setPaintingCut(s,path){const at=OPENING.n,b=await picBitmap(path);s=at===OPENING.n&&CUT.doc&&CUT.doc.shots.find(x=>x.id===s.id);if(!s)return;const pw=b?b.width:1080,ph=b?b.height:1920;cutChange(()=>{s.painting=path;const w=wideFrame(pw,ph);s.start=w;s.end=scaled(w,0.88,pw,ph);s.layers=[];s.plate=null;applyParts(s,true);s.layers=(s.layers||[]).filter(l=>!isLifePart(l.file)).map(lifeParts)})}
function splitCut(t){const T=T_(),x=T.find(y=>t>=y.at&&t<y.end);if(!x)return;const s=x.s,cue=anchorAt(t,false),ct=cueTime(cue).t;if(ct<=x.at+0.05||ct>=x.end-0.05)return toast('Put the playhead on a word inside the shot to split it there.');
  const k=(ct-x.at)/Math.max(0.01,x.len),e=EASE[s.ease||'smooth'](k),mid=lerpFrame(s.start,s.end,e);
  cutChange(()=>{const n=JSON.parse(JSON.stringify(s));n.id=uid();n.cue=cue;n.note='';delete n.why;n.trans='cut';n.start={x:r3(mid.x),y:r3(mid.y),w:r3(mid.w),h:r3(mid.h)};s.end={...n.start};CUT.doc.shots.splice(CUT.doc.shots.indexOf(s)+1,0,n);CUT.sel={k:'shot',id:n.id}});toast('Split on "'+((lineOf(cue.line)||{words:[]}).words[cue.word-1]||{}).word+'".',1800)}
function removeSel(){const s=CUT.sel,d=CUT.doc;if(s.k==='shot'){if(d.shots.length<2)return toast('A cut needs at least one shot.');cutChange(()=>{d.shots=d.shots.filter(x=>x.id!==s.id);d.texts=d.texts.filter(x=>x.shot!==s.id);d.fx.forEach(f=>{if(f.shot===s.id)f.shot=null})});toast('Shot removed. The one before it runs on. Ctrl+Z brings it back.',3500)}
  else if(s.k==='fx'){cutChange(()=>{d.fx=d.fx.filter(x=>x.id!==s.id)});CUT.sel={k:'shot',id:null}}
  else if(s.k==='text'){cutChange(()=>{d.texts=d.texts.filter(x=>x.id!==s.id)});CUT.sel={k:'shot',id:null}}renderCut()}
function addFx(type){const T=T_(),x=T[shotIndexAt(PL.t)],def=FX_DEF[type],cue=anchorAt(PL.t,false),f={id:uid(),type,cue,until:null,shot:x?x.s.id:null,at:0,dur:def.dur,amount:def.amount};
  if(def.color)f.color=def.color;if(type==='overlay'){f.blend='screen';f.box={x:0,y:0,w:1080}}
  cutChange(()=>{CUT.doc.fx.push(f);CUT.sel={k:'fx',id:f.id};CUT.tab='sel'});toast('Added '+(CUT_FX.find(z=>z[0]===type)||[0,type])[1].toLowerCase()+'. Drag it on the Effects lane; drag its right edge to make it longer.',3500)}
function addText(place){const T=T_(),x=T[shotIndexAt(PL.t)],cue=anchorAt(PL.t,false);let tx;
  if(place==='painting'){if(!x)return;const c=frameAt(x,clamp(PL.t,x.at,x.end-0.001));tx={id:uid(),text:'Words go here',place,shot:x.s.id,cue,until:null,at:0,dur:null,box:{x:r3(c.x+c.w*0.2),y:r3(c.y+c.h*0.3),w:r3(c.w*0.6),h:r3(c.w*0.3),rot:0},font:'Caveat',size:null,color:'#1d1a16',align:'center',reveal:'read',depth:0,edge:false}}
  else tx={id:uid(),text:'Words go here',place,shot:null,cue,until:null,at:0,dur:2,box:{x:90,y:420,w:900,h:240,rot:0},font:'Archivo',size:null,color:'#ffffff',align:'center',reveal:'fade',depth:0,edge:true};
  cutChange(()=>{CUT.doc.texts.push(tx);CUT.sel={k:'text',id:tx.id};CUT.tab='sel'});setTimeout(()=>{const a=$('#xText');if(a){a.focus();a.select()}},50)}

/* the check, listed */
function qcBadge(){const b=$('#qcBadge');if(!b||!QC.last)return;const n=QC.last.items.filter(i=>i.level==='fix').length,m=QC.last.items.length-n;b.textContent=n?n:m?m:'✓';b.className='badge '+(n?'bad':m?'warn':'ok')}
function renderQC(){qcBadge();const el=$('#qcList');if(!el)return;const q=QC.last;if(!q){el.innerHTML='';return}
  el.innerHTML=q.items.length?'<ul class="qc">'+q.items.map((i,k)=>'<li class="'+i.level+'"><button class="linkish" data-q="'+k+'">'+(i.at!=null?fmt(i.at):'—')+'</button> '+esc(i.text)+'</li>').join('')+'</ul>':'<p class="ok">Everything passes the house check.</p>';
  el.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{const i=q.items[+b.dataset.q];if(i.at!=null)seek(i.at+0.001);if(i.sel){if(i.sel.k==='look'){CUT.tab='look';renderInsp()}else{CUT.tab='sel';select(i.sel.k,i.sel.id)}}})}

/* the whole page */
function renderCut(soft){if(CUT.opening)return; // a title is opening: it draws itself when it's in
  if(!CUT.doc){$('#cutEmpty').hidden=!!CUT.lock;$('#cutMain').hidden=true;return}$('#cutEmpty').hidden=true;$('#cutMain').hidden=false;
  if(!soft||!document.activeElement||!document.activeElement.closest('#insp'))renderInsp();renderTl();pvDraw();topUi();if(document.body.dataset.page==='review')renderReview()}
function topUi(){const v=$('#verChip'),d=CUT.doc;if(!d){v.hidden=true;return}v.hidden=false;v.className='chip'+(d.status==='approved'?' ok':'');v.textContent='v'+CUT.ver+' · '+({draft:'Draft','for-author':'For the author',approved:'Approved'})[d.status];
  const s=$('#sndChip');s.hidden=false;s.className='chip'+(!SND.buf?' warn':SND.scratch?' est':' ok');s.textContent=!SND.buf?'No sound':SND.scratch?'Scratch: the read':'Mix from Voice Magic'}
