/* ---------- the board: shots on paintings, each starting on a word ---------- */
const OUT={w:1080,h:1920,fps:24},AR=9/16;
const EASES=[['smooth','Smooth'],['out','Hard start'],['in','Hard land'],['linear','Even']];
const EASE={smooth:t=>t*t*(3-2*t),in:t=>t*t,out:t=>1-(1-t)*(1-t),linear:t=>t};
const BD={doc:null,dir:null,file:'',sel:0,edit:'end',undo:[],redo:[],dirty:false,savedAt:0,saving:false,ver:1};

function newDoc(def){return{format:'lazarus-board/1',help:'Read BOARD-GUIDE.md in the board folder. Shots start on a word of the read (cue: line, word, offset). Frames are rectangles in the painting\'s own pixels, always 9:16.',
  short:def.title,shortId:def.id,titleId:def.titleId,note:def.note||null,version:1,status:'draft',size:{w:OUT.w,h:OUT.h,fps:OUT.fps},captions:true,read:null,kinds:{},
  updatedAt:new Date().toISOString(),updatedBy:'board',shots:[]}}
const shotsOf=si=>BD.doc?BD.doc.shots.filter(s=>(s.scene||1)===si+1):[];
const curShots=()=>shotsOf(SH.si);

/* frames */
function wideFrame(pw,ph){let w,h;if(pw/ph>AR){h=ph;w=ph*AR}else{w=pw;h=pw/AR}return{x:r3((pw-w)/2),y:r3((ph-h)/2),w:r3(w),h:r3(h)}}
function scaled(f,k,pw,ph){const cx=f.x+f.w/2,cy=f.y+f.h/2,w=f.w*k,h=w/AR;return fitIn({x:cx-w/2,y:cy-h/2,w,h},pw,ph)}
function fitIn(f,pw,ph){const wide=wideFrame(pw,ph);let w=clamp(f.w,Math.min(pw,ph)*0.06,wide.w),h=w/AR;const x=clamp(f.x+(f.w-w)/2,0,pw-w),y=clamp(f.y+(f.h-h)/2,0,ph-h);return{x:r3(x),y:r3(y),w:r3(w),h:r3(h)}}
function lerpFrame(a,b,k){const lw=Math.exp(Math.log(a.w)+(Math.log(b.w)-Math.log(a.w))*k),acx=a.x+a.w/2,acy=a.y+a.h/2,bcx=b.x+b.w/2,bcy=b.y+b.h/2,cx=acx+(bcx-acx)*k,cy=acy+(bcy-acy)*k,h=lw/AR;return{x:cx-lw/2,y:cy-h/2,w:lw,h}}
function sameFrame(a,b){return Math.abs(a.x-b.x)<0.5&&Math.abs(a.y-b.y)<0.5&&Math.abs(a.w-b.w)<0.5}
function moveName(s){
  if(!s.start||!s.end)return'';const a=s.start,b=s.end;if(sameFrame(a,b))return'held';
  const z=b.w/a.w,cx=(b.x+b.w/2-(a.x+a.w/2))/a.w,cy=(b.y+b.h/2-(a.y+a.h/2))/a.h,p=[];
  if(z<0.94)p.push('push in');else if(z>1.06)p.push('pull out');
  if(Math.abs(cx)>0.06)p.push(cx>0?'pan right':'pan left');
  if(Math.abs(cy)>0.06)p.push(cy>0?'tilt down':'tilt up');
  return p.length?p.join(', '):'drift';
}
const shotName=s=>s.autoName===false&&s.name?s.name:moveName(s);

/* time: every shot starts on its word; it ends where the next starts */
function cueTime(c){
  if(c&&c.t!=null&&isFinite(+c.t))return{t:Math.max(0,+c.t),miss:false};
  const L=lineOf(c&&c.line);if(!L)return{t:0,miss:true};
  let base=L.start,miss=false;if(c.word){const w=L.words[c.word-1];if(w)base=w.at;else miss=true}
  return{t:Math.max(0,base+(c.offset||0)),miss};
}
function timed(si){
  si=si==null?SH.si:si;const ss=shotsOf(si).map(s=>{const c=cueTime(s.cue);return{s,t:c.t,miss:c.miss}});
  ss.sort((a,b)=>a.t-b.t);
  return ss.map((x,i)=>{const at=i===0?0:x.t,end=i<ss.length-1?ss[i+1].t:TM.end;return{s:x.s,n:i+1,at:r3(at),end:r3(end),len:r3(Math.max(0,end-at)),miss:x.miss}});
}
function flagsOf(x){const f=[],s=x.s;if(!s.painting)f.push('no painting');if(x.miss)f.push('its word is gone from the line');
  const held=s.start&&s.end&&sameFrame(s.start,s.end);if(held&&!s.hold)f.push(x.len>1?'holds still for '+fmtLen(x.len):'doesn\'t move');
  if(x.len<0.4&&x.len>=0)f.push('shorter than half a second');return f}
/* picture leads: the lines' places on the picture, frozen from the timing as it stands */
function freezePlace(){if(!BD.doc||!TM.lines.length)return false;const sc=SH.si+1;for(const s of shotsOf(SH.si))if(s.cue&&s.cue.t==null)s.cue.t=r3(cueTime(s.cue).t);BD.doc.place=(BD.doc.place||[]).filter(p=>(p.scene||1)!==sc).concat(TM.lines.map(l=>({scene:sc,line:l.line,start:r3(l.start),end:r3(Math.max(l.end,l.start))})));return true}
const placesHere=()=>BD.doc&&Array.isArray(BD.doc.place)?BD.doc.place.filter(p=>(p.scene||1)===SH.si+1):[];
function placeOf(n){return placesHere().find(p=>p.line===n)}
function anchorAt(t,free){
  const ws=TM.words;
  if(TM.picture){let best=null;for(const w of ws)if(!best||Math.abs(w.at-t)<Math.abs(best.at-t))best=w;
    const tt=!free&&best&&Math.abs(best.at-t)<0.35?best.at:Math.round(t*24)/24;let w=null;for(const x of ws)if(x.at<=tt+0.0005)w=x;
    return{t:r3(Math.max(0,tt)),line:w?w.line:(TM.lines[0]||{line:1}).line,word:w?w.idx:1,offset:0}}if(!ws.length){const L=TM.lines.find(l=>!l.sfx&&!l.note);return{line:L?L.line:1,word:null,offset:r3(t-(L?L.start:0))}}
  if(!free){let best=ws[0];for(const w of ws)if(Math.abs(w.at-t)<Math.abs(best.at-t))best=w;return{line:best.line,word:best.idx,offset:0}}
  let w=ws[0];for(const x of ws)if(x.at<=t+0.0005)w=x;return{line:w.line,word:w.idx,offset:r3(t-w.at)};
}
const cueLabel=c=>{if(c&&c.t!=null){let w=null;for(const x of TM.words)if(x.at<=+c.t+0.0005)w=x;const on=w&&Math.abs(w.at-c.t)<0.02;return fmt(+c.t)+(w?(on?' on "':' after "')+w.word.replace(/[^\w']/g,'')+'"':'')}const L=lineOf(c.line);if(!L)return'line '+c.line;const w=c.word&&L.words[c.word-1];return'line '+c.line+(w?', "'+w.word.replace(/[^\w']/g,'')+'"':'')+(c.offset?(c.offset>0?' +':' ')+c.offset.toFixed(2)+' s':'')};

/* the first board: one shot per spoken line, on the newest painting, a gentle push in */
async function seedShots(){
  const paint=ART.items.find(i=>i.kind==='painting');let pw=1080,ph=1920;
  if(paint){const b=await picBitmap(paint.path);if(b){pw=b.width;ph=b.height}}
  const spoken=TM.lines.filter(l=>!l.sfx&&!l.note);
  BD.doc.shots=(spoken.length?spoken:[{line:1}]).map(L=>{const w=wideFrame(pw,ph),s={id:uid(),scene:SH.si+1,painting:paint?paint.path:null,start:w,end:scaled(w,0.88,pw,ph),ease:'smooth',cue:TM.picture?{t:r3(L.start),line:L.line,word:1,offset:0}:{line:L.line,word:1,offset:0},autoName:true,name:'',hold:false,note:''};if(paint)applyParts(s,true);return s});
}

/* undo, saving */
function snap(){return JSON.stringify(BD.doc)}
function change(fn,soft){if(!BD.doc)return;BD.undo.push(snap());if(BD.undo.length>120)BD.undo.shift();BD.redo=[];bumpIfApproved();fn();touched(soft)}
function touched(soft){BD.doc.updatedAt=new Date().toISOString();BD.doc.updatedBy='board';BD.dirty=true;savedUi();verChip();clearTimeout(BD.wt);BD.wt=setTimeout(saveBoard,1200);if(!soft)renderAll();else{ED.draw();CAM.draw();renderInsp(true);renderStrip();renderTlShots();if(!LV.drag&&!document.activeElement.closest('#layers'))renderLayers()}}
const placeSig=()=>JSON.stringify(BD.doc&&BD.doc.place||null);
function afterRestore(pl){touched();if(placeSig()!==pl)loadTiming().then(()=>renderAll())}
function undo(){if(!BD.undo.length)return toast('Nothing to undo.');const pl=placeSig();BD.redo.push(snap());BD.doc=JSON.parse(BD.undo.pop());afterRestore(pl);toast('Undone.',1500)}
function redo(){if(!BD.redo.length)return;const pl=placeSig();BD.undo.push(snap());BD.doc=JSON.parse(BD.redo.pop());afterRestore(pl);toast('Redone.',1500)}
function lineMiss(L){if(!L||!L.slot||L.off==null)return'';const a=[];if(Math.abs(L.off)>0.35)a.push('the read starts '+Math.abs(L.off).toFixed(1)+' s '+(L.off>0?'late':'early'));if(L.over>0.35)a.push('runs '+L.over.toFixed(1)+' s past its place');return a.join(' and ')}
function fileObj(){
  const d=JSON.parse(snap());
  for(let si=0;si<(SH.scenes||[]).length;si++){const T=si===SH.si?timed(si):null;for(const x of T||[]){const s=d.shots.find(z=>z.id===x.s.id);if(s){s.n=x.n;s.at=x.at;s.length=x.len;s.move=moveName(x.s);s.cueText=cueLabel(x.s.cue);const f=flagsOf(x);if(f.length)s.flags=f;else delete s.flags}}}
  d.shots.sort((a,b)=>(a.scene||1)-(b.scene||1)||(a.at||0)-(b.at||0));
  d.lines=TM.lines.filter(l=>!l.note).map(l=>({line:l.line,who:l.who||undefined,text:l.text,start:r3(l.start),end:r3(l.end),place:l.slot?{start:r3(l.slot.start),end:r3(l.slot.end)}:undefined,misses:lineMiss(l)||undefined,estimated:l.est||undefined}));
  d.timing={source:TM.src==='booth'?'Voice Magic read ('+readPath(SH.si)+')':TM.src==='file'?'picked read ('+TM.readName+')':'estimated from the script',sceneLength:TM.end};
  return d;
}
async function saveBoard(){
  if(!BD.doc||BD.saving)return;const def=SH.def;
  if(!F.titlesOk){try{await idbPut('meta','board:'+def.id,snap())}catch(e){}BD.dirty=false;savedUi('Saved in this browser. Choose the Titles folder to save it to Drive.');return}
  BD.saving=true;
  try{if(!BD.dir)BD.dir=await dirAt(F.titles,boardDirPath(def),true);
    const name=def.titleId+'_board_v'+BD.ver+'.board.json';
    const fh=await BD.dir.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(JSON.stringify(fileObj(),null,2));await w.close();
    BD.file=name;BD.known=(await fh.getFile()).lastModified;BD.dirty=false;BD.savedAt=Date.now();savedUi();await writeGuide();
  }catch(e){savedUi('Couldn\'t save: '+(e.message||e));}
  finally{BD.saving=false}
}
function savedUi(msg){const s=$('#saved');if(msg){s.textContent=msg;s.className='saved grow bad';return}
  s.className='saved grow';s.textContent=!BD.doc?'':BD.dirty?'Saving…':BD.savedAt?'Saved '+new Date(BD.savedAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'Saved'}
async function loadBoard(){
  const def=SH.def;BD.doc=null;BD.dir=null;BD.file='';BD.ver=1;BD.undo=[];BD.redo=[];BD.sel=0;BD.known=0;
  if(F.titlesOk){try{BD.dir=await dirAt(F.titles,boardDirPath(def));let best=null;const re=new RegExp('^'+def.titleId.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'_board_v(\\d+)\\.board\\.json$');
      for await(const [name,h] of BD.dir.entries()){const m=h.kind==='file'&&name.match(re);if(m&&(!best||+m[1]>best.v))best={v:+m[1],h,name}}
      if(best){const f=await best.h.getFile();BD.doc=JSON.parse(await f.text());BD.ver=best.v;BD.file=best.name;BD.known=f.lastModified}}catch(e){BD.dir=null}}
  if(!BD.doc){const saved=await idbGet('meta','board:'+def.id);if(saved){try{BD.doc=JSON.parse(saved)}catch(e){}}}
  if(BD.doc&&BD.doc.format!=='lazarus-board/1')BD.doc=null;
  return!!BD.doc;
}
async function writeGuide(){if(!BD.dir||BD.guided===BD.dir)return;try{const fh=await BD.dir.getFileHandle('BOARD-GUIDE.md',{create:true}),w=await fh.createWritable();await w.write(BOARD_GUIDE);await w.close();BD.guided=BD.dir}catch(e){}}

/* editing operations */
const selShot=()=>{const T=timed();return T[clamp(BD.sel,0,T.length-1)]||null};
function selectShot(i,seek){const T=timed();if(!T.length)return;BD.sel=clamp(i,0,T.length-1);if(seek!==false&&!PL.on)PL.t=T[BD.sel].at+0.001;renderAll(true)}
function splitAt(t){
  const T=timed(),x=T.find(y=>t>=y.at&&t<y.end)||T[T.length-1];if(!x)return;const s=x.s;
  const cue=anchorAt(t,false),ct=cueTime(cue).t;if(ct<=x.at+0.05||ct>=x.end-0.05)return toast('Pick a word inside the shot to split it there.');
  const k=(ct-x.at)/Math.max(0.01,x.len),e=EASE[s.ease||'smooth'](k),mid=s.start&&s.end?lerpFrame(s.start,s.end,e):null;
  change(()=>{const n=JSON.parse(JSON.stringify(s));n.id=uid();n.cue=cue;n.note='';if(mid){n.start={x:r3(mid.x),y:r3(mid.y),w:r3(mid.w),h:r3(mid.h)};s.end={...n.start}}const i=BD.doc.shots.indexOf(s);BD.doc.shots.splice(i+1,0,n)});
  const T2=timed();BD.sel=T2.findIndex(y=>y.s.cue===cue);if(BD.sel<0)BD.sel=0;renderAll(true);toast('Split at '+cueLabel(cue)+'.',1800);
}
function mergeNext(){const T=timed(),x=T[BD.sel],y=T[BD.sel+1];if(!x||!y)return toast('No shot after this one to merge.');
  change(()=>{if(x.s.painting===y.s.painting&&y.s.end)x.s.end={...y.s.end};BD.doc.shots.splice(BD.doc.shots.indexOf(y.s),1)});toast('Merged shots '+x.n+' and '+y.n+'.',1800)}
function removeShot(){const T=timed(),x=T[BD.sel];if(!x)return;if(T.length<2)return toast('A board needs at least one shot.');
  change(()=>{BD.doc.shots.splice(BD.doc.shots.indexOf(x.s),1)});BD.sel=Math.max(0,BD.sel-1);renderAll(true);toast('Shot removed. The one before it runs on. Ctrl+Z brings it back.',3500)}
function setCue(s,cue){change(()=>{s.cue=cue},true)}
async function setPainting(s,path){
  const b=await picBitmap(path);const pw=b?b.width:1080,ph=b?b.height:1920;
  change(()=>{const keep=s.painting===path;s.painting=path;if(!keep||!s.start){const w=wideFrame(pw,ph);s.start=w;s.end=scaled(w,0.88,pw,ph)}else{s.start=fitIn(s.start,pw,ph);s.end=fitIn(s.end,pw,ph)}
    if(!keep){s.layers=[];s.plate=null;applyParts(s)}});
}
function cycleEase(){const x=selShot();if(!x)return;const i=EASES.findIndex(e=>e[0]===(x.s.ease||'smooth'));change(()=>{x.s.ease=EASES[(i+1)%EASES.length][0]},true);toast('Ease: '+EASES[(i+1)%EASES.length][1],1400)}

const BOARD_GUIDE=`# The board (Eye Magic): guide for Claude, GPT and the Editor

Eye Magic is one app with two halves: the Board pages (Art, Board, Shots, Board review), written by Board Room Magic's code, and the Finish pages (Finish, Film), written by Slice Magic's code. This file is the Board's.

This folder holds the board for one short: every shot, where the camera starts and ends on its painting, and the word of the read it starts on. Board Room Magic writes it; the Editor builds the cut from it.

## The file

\`<short>_board_vN.board.json\` (format \`lazarus-board/1\`). Each shot:

- **painting**: a path inside the short's folder in 20 Titles. A path through a zip reads as \`folder/file.zip/inner/name.png\`.
- **start**, **end**: the camera's frame at the start and end of the shot, in the painting's own pixels: x, y (top left), w, h. Always 9:16. The output is 1080 by 1920 at 24 frames a second.
- **ease**: smooth (eases in and out), out (hard start, soft landing), in (soft start, hard landing), linear (even).
- **cue**: where the shot starts. On a board where picture leads, t (seconds on the picture). Otherwise line (the script's line number), word (1 is the line's first word), offset (seconds after that word starts). A shot ends where the next one starts; the last ends at the end of the scene.
- **at**, **length**, **move**, **cueText**, **flags**: written by the app so you can read the board at a glance. They are ignored when the file is read back: cue decides the timing.
- **hold**: true when a still frame is on purpose.
- **plate** (optional): the painting's clean plate, drawn behind the layers instead of the painting.
- **layers** (optional): cutouts stacked on the plate, back to front by depth. Each: **file** (path, registered to the painting at the same size), **depth** (0 the plate, 10 at the lens), **life** (none, breath or sway), **move** (null, or dx and dy in painting pixels and scale, reached by the end of the shot with the shot's ease).
- **note**: a note on the shot.

**status** is draft, for-author or approved; **approved** records when, and the author's words. An approved version never changes: the next edit saves as the next version. **notes** are the author's notes, each pinned to a shot (**shot** id) and a moment (**at**), with **text**, an **audio** file under notes/, **done**, and **reply**/**replyBy** for whoever answers it. To answer a note, put the same note (same id) with your reply and done in a proposal.

**place** is where each line is meant to sit on the picture: [{scene, line, start, end}] in seconds. Picture leads: the author records his read while watching the picture in Voice Magic, with these places shown, so a read never moves the board. A shot whose **cue** has **t** starts at that picture time, whatever the read does; line and word beside it are only a label. To move a line, change its place; to move a shot, change its t.

**lines** lists the lines: place is the slot on the picture, start and end are where the read actually is (or the estimate, before a read). **timing** says where the read came from: the Voice Magic read, a picked read, or none yet.

## The camera

The move between start and end runs over the shot's length with its ease. The zoom is even to the eye: the width changes on a log scale while the centre moves in a straight line. To build a frame at time t: k = ease((t - at) / length); width = exp(lerp(ln start.w, ln end.w, k)); centre = lerp(start centre, end centre, k).

## Depth

A layer at depth d sees the camera's move multiplied by p = 1 + 0.08 × d, measured from the shot's start frame: centre = start centre + (centre now − start centre) × p; width = start width × (width now ÷ start width)^p. At the start of the shot every layer lines up with the painting; only the move shows the depth. Breath scales a layer 1.2% about the bottom of its cutout every 3.6 s; sway rocks it 0.6° every 4.2 s.

## Changing a board

Don't edit the board file while Board Room Magic has it open. Write a proposal beside it, \`<short>_board.from-<you>-vN.json\`, in the same format. Board Room Magic sees it within a few seconds and offers it to the author, who keeps it or throws it out. A proposal holds the whole board for its scene: every shot, not only the ones you changed. Add \`"updatedBy": "GPT"\` and a one-line \`"note"\` saying what you changed.

## Camera in other notation

If you think in centre and zoom on a 1024 × 1536 painting (as in the BOSS proposal: an 864 × 1536 window at 1.00×), convert: w = 864 / zoom, h = 1536 / zoom, x = cx − w/2, y = cy − h/2.
`;
