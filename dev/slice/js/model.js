/* ---------- Eye Magic: the cut ----------
   The cut is the board grown up: the same shots on the same words of the read, plus what makes it a film:
   effects, lettering, captions, life on the characters, the sound mix, the finish. One JSON file per version,
   in 20 Titles\<short>\cut\. Agents write proposals beside it; the author keeps them or throws them out. */
const CUT_FX=[
  ['shake','Shake','The camera takes a hit and settles'],
  ['punch','Punch in','A quick bump of zoom on the moment'],
  ['flash','Flash','A burst of light that fades'],
  ['dip','Dip to black','Fades down and back up'],
  ['glow','Glow','Light blooms out of the bright parts'],
  ['rain','Rain','Rain across the frame'],
  ['snow','Snow','Snow drifting down'],
  ['dust','Dust','Motes floating in the light'],
  ['embers','Embers','Sparks rising'],
  ['fog','Fog','Low haze drifting'],
  ['leak','Light leak','Warm light washing across'],
  ['chroma','Split colour','Red and blue pull apart, for a jolt'],
  ['blur','Soft focus','The picture goes soft, then sharp'],
  ['overlay','Overlay','A picture or a video laid over the frame (the signature, a card)']];
const FX_DEF={shake:{dur:0.6,amount:0.6},punch:{dur:0.5,amount:0.5},flash:{dur:0.3,amount:0.85,color:'#ffffff'},dip:{dur:0.5,amount:1,color:'#000000'},
  glow:{dur:null,amount:0.5},rain:{dur:null,amount:0.5},snow:{dur:null,amount:0.5},dust:{dur:null,amount:0.5},embers:{dur:null,amount:0.5},fog:{dur:null,amount:0.4},
  leak:{dur:1.2,amount:0.6},chroma:{dur:0.4,amount:0.6},blur:{dur:0.6,amount:0.6},overlay:{dur:2,amount:1,blend:'screen'}};
const LOUD=[[-14,'Phone apps and YouTube (-14 LUFS)',-1],[-16,'Apple and podcasts (-16 LUFS)',-1],[-23,'European broadcast, EBU R128 (-23 LUFS)',-1],[-24,'US broadcast, ATSC A/85 (-24 LKFS)',-2],[-27,'Netflix (-27 LKFS on dialogue)',-2]];
const loudOf=()=>{const t=(CUT.doc&&CUT.doc.sound&&CUT.doc.sound.target)||-14;return LOUD.find(l=>l[0]===t)||LOUD[0]};
const CAP_STYLES=[['bold','Bold','White, black edge, the word being said in gold'],['pop','Pop','Bold, and the word being said pops up'],['box','Box','White on a dark box'],['plain','Plain','White with a soft shadow']];
const FONTS=[['Archivo','Clean'],['Caveat','Pen'],['Permanent Marker','Marker'],['Patrick Hand','Hand print'],['Special Elite','Typewriter'],['Bangers','Comic']];
const CUT={doc:null,dir:null,ver:1,file:'',undo:[],redo:[],dirty:false,saving:false,savedAt:0,known:0,sel:{k:'shot',id:null},board:null,boardFile:'',rev:0};

function newCut(def,board){
  const shots=(board&&board.shots||[]).filter(s=>(s.scene||1)===SH.si+1).map(s=>{const n=JSON.parse(JSON.stringify(s));delete n.n;delete n.at;delete n.length;delete n.move;delete n.cueText;delete n.flags;n.trans=n.trans||'cut';
    for(const l of n.layers||[])lifeParts(l);return n});
  return{format:'lazarus-cut/1',help:'Read CUT-GUIDE.md in the cut folder. Shots, effects and words start on a word of the read (cue: line, word, offset).',
    short:def.title,shortId:def.id,titleId:def.titleId,version:1,status:'draft',size:{w:OUT.w,h:OUT.h,fps:OUT.fps},
    place:board&&Array.isArray(board.place)?JSON.parse(JSON.stringify(board.place)):undefined,
    from:{board:board?{file:BD.file,version:BD.ver,status:board.status||'draft',updatedAt:board.updatedAt||null}:null},
    sound:null,length:null,shots,fx:[],texts:[],
    captions:{on:true,style:'bold',y:0.70,words:3,size:68,upper:false,skip:[]},
    finish:{exposure:0,contrast:0,saturation:0,warmth:0,grain:0.22,vignette:0.25},
    notes:[],updatedAt:new Date().toISOString(),updatedBy:'slice'}
}
/* a layer's blink and mouth pictures, by the naming rule <layer>-blink.png, <layer>-mouth.png */
function lifeParts(l){if(!l||!l.file)return l;const stem=l.file.replace(/\.(png|webp)$/i,'');
  if(l.blink===undefined){const b=ART.items.find(i=>/^(-|_)blink$/i.test(i.path.replace(/\.(png|webp)$/i,'').slice(stem.length))&&i.path.startsWith(stem));l.blink=b?b.path:null}
  if(l.talk===undefined||(l.talk&&!l.talk.mouths)){const m=ART.items.find(i=>/^(-|_)mouth(-open)?$/i.test(i.path.replace(/\.(png|webp)$/i,'').slice(stem.length))&&i.path.startsWith(stem)),ms=findMouths(stem);if(m||Object.keys(ms).length){l.talk={file:m?m.path:(ms.C||ms.D||Object.values(ms)[0]),on:l.talk?!!l.talk.on:false,mouths:Object.keys(ms).length?ms:null,who:l.talk&&l.talk.who||null}}else if(l.talk===undefined)l.talk=null}
  if(!l.life)l.life='none';return l}
const isLifePart=p=>/[-_](blink|mouth(-open)?|mouth[-_][A-HX])\.(png|webp)$/i.test(p);

/* time */
function cutEnd(){const d=CUT.doc;if(!d)return TM.end;if(d.length)return d.length;const s=SND.buf?SND.buf.duration+(d.sound?d.sound.startsAt||0:0):0;return r3(Math.max(TM.end,s))}
let TCACHE={rev:-1,T:null};
function T_(){if(TCACHE.rev===CUT.rev&&TCACHE.T)return TCACHE.T;BD.doc=CUT.doc;TM.end=cutEnd();const T=CUT.doc?timed(SH.si):[];TCACHE={rev:CUT.rev,T};return T}
function shotIndexAt(t){const T=T_();for(let i=0;i<T.length;i++)if(t>=T[i].at&&t<T[i].end)return i;return T.length?T.length-1:-1}
function fxTime(fx){const T=T_();let at=0,shot=null;if(fx.shot)shot=T.find(x=>x.s.id===fx.shot);
  if(fx.cue)at=cueTime(fx.cue).t;else if(shot)at=shot.at+(fx.at||0);else at=fx.at||0;
  let dur=fx.dur;if(dur==null)dur=shot?Math.max(0.1,shot.end-at):(FX_DEF[fx.type]||{}).dur||1;
  if(fx.until){const u=cueTime(fx.until).t;if(u>at)dur=u-at}
  return{at,end:at+dur,dur}}
function textTime(x){return fxTime(x)}

/* undo and saving */
function cutSnap(){return JSON.stringify(CUT.doc)}
const CHAND=gesture(CUT,()=>cutSnap(),()=>cutBumpIfApproved(),soft=>cutTouched(soft));
/* nothing changes the cut while a film of it is being made, or while a proposal is playing in its place */
CUT.held=()=>{if(AB.mine){toast('That\'s theirs playing, not your cut. Yours is back in a moment, or press Space.',4000);return true}if(!REND.on)return false;toast('The film is rendering, so the cut holds still. Press Stop on the Review page to change it now.',4000);return true};
function cutChange(fn,soft){CHAND.done();if(!CUT.doc||CUT.opening||CUT.held())return;CUT.undo.push(cutSnap());if(CUT.undo.length>150)CUT.undo.shift();CUT.redo=[];cutBumpIfApproved();fn();cutTouched(soft)}
function cutTouched(soft){if(!CUT.doc||CUT.opening)return;CUT.rev++;CUT.seq++;CUT.doc.updatedAt=new Date().toISOString();CUT.doc.updatedBy='slice';CUT.dirty=true;cutSavedUi();clearTimeout(CUT.wt);CUT.wt=setTimeout(saveCut,1200);qcSoon();renderCut(soft)}
/* someone else saves this cut while it's open (safe.js) */
const CUT_HANDS={busy:()=>PL.on||REND.on||!!AB.mine,read:o=>{try{const d=ownCut(o);return d&&d.shots.length?d:null}catch(e){return null}},snap:()=>cutSnap(),stamp(fn){CHAND.done();if(!CUT.doc||CUT.opening)return;fn();cutTouched(true)},
  differ:(a,b)=>diffCut(normCut(a)||a,normCut(b)||b).map(c=>c.key),
  shown(){BD.doc=CUT.doc;CUT.dirty=false;CUT.rev++;if(CUT.sel.k!=='shot')CUT.sel={k:'shot',id:null};retime().then(()=>{CUT.rev++;renderCut()});soundFollows();topUi();cutSavedUi();renderCut();runQC()}};
/* the films made from a version are a record, not a change: they don't start a new version, and Undo leaves them */
function cutStamp(r){CHAND.done();if(!CUT.doc||CUT.opening)return;(CUT.doc.renders||(CUT.doc.renders=[])).push(r);cutTouched(true)}
function cutStamped(s){const o=JSON.parse(s);if(CUT.doc&&CUT.doc.renders)o.renders=CUT.doc.renders;return stillWaiting(todays(o),CUT.doc)}
function cutUndo(){CHAND.done();if(CUT.opening||CUT.held())return;if(!CUT.undo.length)return toast('Nothing to undo.');CUT.redo.push(cutSnap());CUT.doc=cutStamped(CUT.undo.pop());cutTouched();soundFollows();toast('Undone.',1500)}
function cutRedo(){CHAND.done();if(CUT.opening||CUT.held()||!CUT.redo.length)return;CUT.undo.push(cutSnap());CUT.doc=cutStamped(CUT.redo.pop());cutTouched();soundFollows();toast('Redone.',1500)}
function cutBumpIfApproved(){if(CUT.doc&&CUT.doc.status==='approved'){CUT.ver++;CUT.doc.version=CUT.ver;CUT.doc.status='draft';CUT.doc.approved=null;CUT.file='';toast('The approved cut stays as it was. This edit starts v'+CUT.ver+'.',5000)}}
/* a short's scenes each get their own cut: scene 1 is <short>_cut_vN, scene 2 is <short>_s02_cut_vN */
const cutStem=()=>SH.def.titleId+(SH.si>0?'_s'+pad2(SH.si+1):'');
const cutDirPath=def=>isTest(def)?'cut-tests/'+def.titleId:def.titleId+'/cut';
function cutFileObj(){
  const d=JSON.parse(cutSnap()),T=T_();
  for(const x of T){const s=d.shots.find(z=>z.id===x.s.id);if(s){s.n=x.n;s.at=x.at;s.length=x.len;s.move=moveName(x.s);s.cueText=cueLabel(x.s.cue)}}
  d.shots.sort((a,b)=>(a.at||0)-(b.at||0));
  for(const f of d.fx){const t=fxTime(f);f.from=r3(t.at);f.to=r3(t.end)}
  for(const f of d.texts){const t=textTime(f);f.from=r3(t.at);f.to=r3(t.end)}
  d.lines=TM.lines.filter(l=>!l.note).map(l=>({scene:(SH.scenes||[]).length>1?SH.si+1:undefined,line:l.line,who:l.who||undefined,text:l.text,start:r3(l.start),end:r3(l.end),words:l.words.map((w,i)=>({n:i+1,word:w.word,at:r3(w.at)})),estimated:l.est||undefined}));
  d.timing={source:TM.src==='booth'?'Voice Magic read':TM.src==='file'?'picked read':'estimated from the script',length:cutEnd()};
  if(QC.last)d.qc={at:QC.last.at,problems:QC.last.items.filter(i=>i.level==='fix').length,warnings:QC.last.items.filter(i=>i.level==='look').length};
  return d}
/* hands the cut as it is now to its keeper (safe.js). He can go on to another title at once: the keeper sees it into the folder */
async function saveCut(){
  clearTimeout(CUT.wt);if(!CUT.doc||CUT.opening)return;if(AB.mine){CUT.wt=setTimeout(saveCut,600);return}const def=SH.def;
  if(!F.titles){try{await idbPut('meta','cut:'+def.id+(SH.si?':'+SH.si:''),cutSnap())}catch(e){}CUT.dirty=false;cutSavedUi('Saved in this browser. Choose the Titles folder to save it to Drive.');return}
  const k=CUT.keep,seq=CUT.seq,ver=CUT.ver;
  await keep(k,ver,cutFileObj(),r=>{
    if(CUT.keep!==k)return; // he's on another title by now
    if(r.ver!==ver&&CUT.ver===ver){CUT.ver=CUT.doc.version=r.ver;topUi();toast(keptAside(r.ver,'cut'),8000)}
    CUT.dir=k.dir;CUT.file=r.name;CUT.known=r.mod;CUT.savedAt=Date.now();if(CUT.seq===seq)CUT.dirty=false;cutSavedUi();writeCutGuide();if(r.theirs.length&&waits(CUT,CUT_HANDS,r.theirs))CUT_HANDS.stamp(()=>{})});
  if(CUT.keep===k&&k.err)cutSavedUi('Couldn\'t save: '+(k.err.message||k.err.name));
}
function cutSavedUi(msg){const s=$('#saved');if(!s)return;if(msg){s.textContent=msg;s.className='saved grow bad';return}
  s.className='saved grow';s.textContent=!CUT.doc?'':CUT.dirty?'Saving…':CUT.savedAt?'Saved '+new Date(CUT.savedAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'Saved'}
async function loadCut(){
  const def=SH.def,path=cutDirPath(def),stem=cutStem(),unsaved=KEEPERS.get(keeperKey(path,stem,'cut')),lock=(why,name)=>{CUT.doc=null;CUT.lock={what:'cut',why,name};return false};clearTimeout(CUT.wt);
  Object.assign(CUT,{doc:null,dir:null,file:'',ver:1,undo:[],redo:[],known:0,dirty:false,savedAt:0,seq:0,keep:null,lock:null});CUT.rev++;
  if(unsaved){await want(keepNow(unsaved));if(unsaved.next)return lock('unsaved')} // his last change goes in before it's read back
  const r=await want(readNewest(path,stem,'cut'));
  if(r.state==='cant')return lock(r.why,r.name);
  CUT.dir=r.dir||null;CUT.keep=keeper(path,stem,'cut',r.dir,r.state==='open'&&!r.above?r:null);
  if(r.state==='open'){CUT.told={};try{todays(r.o,null,CUT.told);CUT.doc=ownCut(r.o)}catch(e){}if(!CUT.doc)return lock('damaged',r.name);CUT.ver=r.ver;CUT.file=r.name;CUT.known=r.mod;return true}
  const saved=await want(idbGet('meta','cut:'+def.id+(SH.si?':'+SH.si:'')));if(saved){try{CUT.doc=ownCut(JSON.parse(saved))}catch(e){}}
  return!!CUT.doc}
/* his own cut, from his file: what this version doesn't know stays in it, so a later version, the Hub or GPT doesn't lose its work when he saves.
   What the page works out for the file each time (DERIVED) isn't kept. */
const DERIVED=['lines','timing','qc','n','at','length','move','cueText','flags','from','to'];
function keepUnknown(o,d){if(o&&d&&typeof o==='object'&&typeof d==='object')for(const k of Object.keys(o))if(!(k in d)&&!DERIVED.includes(k))d[k]=o[k]}
function ownCut(o){const d=normCut(o);if(!d)return d;keepUnknown(o,d);keepUnknown(o.finish,d.finish);keepUnknown(o.captions,d.captions);
  for(const a of['shots','fx','texts']){const was=new Map((Array.isArray(o[a])?o[a]:[]).filter(x=>x&&typeof x.id==='string').map(x=>[x.id.slice(0,40),x]));for(const x of d[a])keepUnknown(was.get(x.id),x)}return d}
/* reading a cut from anyone (an agent's proposal included): unknown fields go, bad values fall back, and every problem is reported */
function normCut(o,errs){errs=errs||[];todays(o);if(!o||o.format!=='lazarus-cut/1'){errs.push({path:'format',code:'bad_format',msg:'format must be "lazarus-cut/1"'});return null}
  const num=(v,d)=>isFinite(+v)&&v!==null&&v!==''?+v:d,cue=(c,p)=>{if(!c)return null;if(typeof c!=='object'){errs.push({path:p,code:'bad_cue',msg:'cue must be {line, word, offset}'});return null}const L=lineOf(+c.line);if(!L)errs.push({path:p+'.line',code:'no_line',msg:'there is no line '+c.line+' in the read'});else if(c.word&&!L.words[c.word-1])errs.push({path:p+'.word',code:'no_word',msg:'line '+c.line+' has '+L.words.length+' words, not '+c.word});const o={line:Math.max(1,Math.round(+c.line||1)),word:+c.word>0?Math.round(+c.word):1,offset:num(c.offset,0)};if(c.t!=null&&isFinite(+c.t)&&+c.t>=0)o.t=r3(+c.t);if(c.gone&&typeof c.gone.text==='string')o.gone=c.gone;return o};
  const fr=(f,p)=>f&&num(f.x,null)!=null&&num(f.y,null)!=null&&num(f.w,0)>0?{x:r3(+f.x),y:r3(+f.y),w:r3(+f.w),h:r3(+f.w/AR)}:(errs.push({path:p,code:'bad_frame',msg:'a frame needs x, y and w (h follows from 9:16)'}),null);
  const d={format:'lazarus-cut/1',help:o.help||'',short:o.short||(SH.def&&SH.def.title)||'',shortId:o.shortId||(SH.def&&SH.def.id)||'',titleId:o.titleId||(SH.def&&SH.def.titleId)||'',version:num(o.version,1),status:['draft','for-author','approved'].includes(o.status)?o.status:'draft',approved:o.approved||null,
    size:{w:OUT.w,h:OUT.h,fps:OUT.fps},from:o.from||{},sound:o.sound&&typeof o.sound==='object'&&o.sound.file?{file:String(o.sound.file),startsAt:num(o.sound.startsAt,0),gain:num(o.sound.gain,0),target:LOUD.some(l=>l[0]===+o.sound.target)?+o.sound.target:-14}:null,length:num(o.length,null)>0?num(o.length):null,
    shots:[],fx:[],texts:[],captions:{on:true,style:'bold',y:0.70,words:3,size:68,upper:false,skip:[]},finish:{exposure:0,contrast:0,saturation:0,warmth:0,grain:0.22,vignette:0.25},notes:Array.isArray(o.notes)?o.notes.filter(n=>n&&typeof n==='object'):[],
    renders:Array.isArray(o.renders)?o.renders.slice(-20):[],proposals:o.proposals&&typeof o.proposals==='object'?o.proposals:{},beats:o.beats&&Array.isArray(o.beats.beats)?normBeats(o.beats,o.beats.src||'file'):null,place:Array.isArray(o.place)?o.place.filter(p=>p&&isFinite(+p.line)&&isFinite(+p.start)&&isFinite(+p.end)).map(p=>({scene:+p.scene||1,line:+p.line,start:r3(+p.start),end:r3(+p.end),text:typeof p.text==='string'?p.text:undefined})):undefined,
    lines:Array.isArray(o.lines)?o.lines.map(l=>({scene:l.scene,line:l.line,who:l.who,text:l.text})):undefined,updatedAt:o.updatedAt||new Date().toISOString(),updatedBy:o.updatedBy||'slice'};
  (Array.isArray(o.shots)?o.shots:[]).forEach((s,i)=>{const p='shots['+i+']';if(!s||typeof s!=='object')return;const st=fr(s.start,p+'.start');if(!st)return;const en=s.end?fr(s.end,p+'.end')||st:st;
    if(s.painting&&ART.items.length&&!ART.byPath.has(String(s.painting).replace(/\\/g,'/')))errs.push({path:p+'.painting',code:'no_file',msg:'no picture at '+s.painting+' in the short\'s folder'});
    d.shots.push({id:typeof s.id==='string'&&s.id?s.id.slice(0,40):uid(),scene:+s.scene||1,painting:typeof s.painting==='string'?s.painting.replace(/\\/g,'/'):null,start:st,end:en,ease:EASE[s.ease]?s.ease:'smooth',cue:cue(s.cue||{line:1,word:1},p+'.cue')||{line:1,word:1,offset:0},
      plate:typeof s.plate==='string'?s.plate:null,layers:(Array.isArray(s.layers)?s.layers:[]).filter(l=>l&&l.file).map(l=>({file:String(l.file),depth:clamp(num(l.depth,4),0,10),life:['none','breath','sway','idle'].includes(l.life)?l.life:'none',move:l.move&&typeof l.move==='object'?{dx:num(l.move.dx,0),dy:num(l.move.dy,0),scale:num(l.move.scale,1)}:null,blink:typeof l.blink==='string'?l.blink:null,talk:l.talk&&(l.talk.file||l.talk.mouths)?{file:l.talk.file?String(l.talk.file):null,on:!!l.talk.on,mouths:l.talk.mouths&&typeof l.talk.mouths==='object'?Object.fromEntries(Object.entries(l.talk.mouths).filter(([k,v])=>MOUTHS.includes(k)&&typeof v==='string')):null,who:typeof l.talk.who==='string'?l.talk.who:null}:null,
        keys:Array.isArray(l.keys)?l.keys.filter(k=>k&&k.cue).map((k,j)=>({cue:cue(k.cue,p+'.layers.keys['+j+'].cue')||{line:1,word:1,offset:0},rot:clamp(num(k.rot,0),-180,180),dx:num(k.dx,0),dy:num(k.dy,0),scale:clamp(num(k.scale,1),0.2,5),eyes:k.eyes==='shut'?'shut':undefined})):[],pivot:l.pivot&&isFinite(+l.pivot.x)&&isFinite(+l.pivot.y)?{x:+l.pivot.x,y:+l.pivot.y}:null,
        amt:l.amt==null?1:clamp(num(l.amt,1),0,3),pins:Array.isArray(l.pins)?l.pins.filter(q=>q&&isFinite(+q.x)&&isFinite(+q.y)).slice(0,24).map(q=>({id:typeof q.id==='string'&&q.id?q.id.slice(0,20):uid(),x:r3(+q.x),y:r3(+q.y)})):[],
        warp:Array.isArray(l.warp)?l.warp.filter(k=>k&&k.cue&&k.d&&typeof k.d==='object').map((k,j)=>({cue:cue(k.cue,p+'.layers.warp['+j+'].cue')||{line:1,word:1,offset:0},d:Object.fromEntries(Object.entries(k.d).filter(([a,v])=>Array.isArray(v)&&v.length===2).map(([a,v])=>[a,[r3(+v[0]||0),r3(+v[1]||0)]]))})):[]})),
      name:typeof s.name==='string'?s.name.slice(0,60):'',autoName:s.autoName!==false,hold:!!s.hold,note:typeof s.note==='string'?s.note.slice(0,600):'',trans:['cut','flash','dip','whip'].includes(s.trans)?s.trans:'cut',keys:Array.isArray(s.keys)?s.keys.filter(k=>k&&(k.cue||isFinite(+k.at))&&num(k.w,0)>0).map((k,j)=>({cue:k.cue?cue(k.cue,p+'.keys['+j+'].cue'):null,at:num(k.at,0),x:r3(num(k.x,0)),y:r3(num(k.y,0)),w:r3(num(k.w,100)),ease:EASE[k.ease]?k.ease:undefined})):[],vin:num(s.vin,0),why:typeof s.why==='string'?s.why.slice(0,300):undefined})});
  if(!d.shots.length)errs.push({path:'shots',code:'no_shots',msg:'a cut needs at least one shot'});
  (Array.isArray(o.fx)?o.fx:[]).forEach((f,i)=>{const p='fx['+i+']';if(!f||!FX_DEF[f.type]){errs.push({path:p+'.type',code:'bad_type',msg:'type must be one of '+Object.keys(FX_DEF).join(', ')});return}
    d.fx.push({id:typeof f.id==='string'&&f.id?f.id.slice(0,40):uid(),type:f.type,cue:cue(f.cue,p+'.cue'),until:cue(f.until,p+'.until'),shot:typeof f.shot==='string'?f.shot:null,at:num(f.at,0),dur:f.dur==null?null:Math.max(0.04,num(f.dur,FX_DEF[f.type].dur||1)),amount:clamp(num(f.amount,FX_DEF[f.type].amount),0,1),color:typeof f.color==='string'?f.color:undefined,file:typeof f.file==='string'?f.file:undefined,blend:['screen','multiply','normal','lighter'].includes(f.blend)?f.blend:undefined,reveal:f.reveal==='wipe'?'wipe':undefined,box:f.box&&typeof f.box==='object'?{x:num(f.box.x,0),y:num(f.box.y,0),w:num(f.box.w,1080)}:undefined,why:typeof f.why==='string'?f.why.slice(0,300):undefined})});
  (Array.isArray(o.texts)?o.texts:[]).forEach((x,i)=>{const p='texts['+i+']';if(!x||typeof x.text!=='string'||!x.text.trim()){errs.push({path:p+'.text',code:'no_text',msg:'a text needs words'});return}
    const place=x.place==='painting'?'painting':'screen';if(place==='painting'&&!x.shot)errs.push({path:p+'.shot',code:'no_shot',msg:'lettering on the painting needs the id of its shot'});
    d.texts.push({id:typeof x.id==='string'&&x.id?x.id.slice(0,40):uid(),text:x.text.slice(0,400),place,shot:typeof x.shot==='string'?x.shot:null,cue:cue(x.cue,p+'.cue'),until:cue(x.until,p+'.until'),at:num(x.at,0),dur:x.dur==null?null:Math.max(0.1,num(x.dur,2)),
      box:x.box&&typeof x.box==='object'?{x:num(x.box.x,0),y:num(x.box.y,0),w:Math.max(10,num(x.box.w,400)),h:Math.max(10,num(x.box.h,200)),rot:num(x.box.rot,0)}:(place==='painting'?{x:300,y:400,w:400,h:300,rot:0}:{x:90,y:300,w:900,h:300,rot:0}),
      font:FONTS.some(f=>f[0]===x.font)?x.font:(place==='painting'?'Caveat':'Archivo'),size:num(x.size,null),color:typeof x.color==='string'?x.color:(place==='painting'?'#1d1a16':'#ffffff'),align:['left','center','right'].includes(x.align)?x.align:'center',
      reveal:['cut','fade','type','read','pop'].includes(x.reveal)?x.reveal:'fade',depth:clamp(num(x.depth,0),0,10),edge:x.edge!=null?!!x.edge:place==='screen',why:typeof x.why==='string'?x.why.slice(0,300):undefined})});
  if(o.captions&&typeof o.captions==='object'){const c=o.captions;d.captions={on:c.on!==false,style:CAP_STYLES.some(s=>s[0]===c.style)?c.style:'bold',y:clamp(num(c.y,0.7),0.1,0.9),words:clamp(Math.round(num(c.words,3)),1,8),size:clamp(num(c.size,68),24,160),upper:!!c.upper,skip:Array.isArray(c.skip)?c.skip.map(Number).filter(n=>n>0):[]}}
  if(o.finish&&typeof o.finish==='object'){const f=o.finish;d.finish={exposure:clamp(num(f.exposure,0),-1,1),contrast:clamp(num(f.contrast,0),-1,1),saturation:clamp(num(f.saturation,0),-1,1),warmth:clamp(num(f.warmth,0),-1,1),grain:clamp(num(f.grain,0.22),0,1),vignette:clamp(num(f.vignette,0.25),0,1),...(f.mblur===false?{mblur:false}:{})}}
  normCut.errs=errs;return d}

/* the guide agents read before they write a proposal */
async function writeCutGuide(){if(!CUT.dir||CUT.guided===CUT.dir)return;try{const fh=await CUT.dir.getFileHandle('CUT-GUIDE.md',{create:true}),w=await fh.createWritable();await w.write(CUT_GUIDE);await w.close();CUT.guided=CUT.dir}catch(e){}}
const CUT_GUIDE=`# The finish (Eye Magic): guide for Claude, GPT and anyone writing a cut

Eye Magic is one app with two halves: the Board pages and the Finish pages. The Finish pages write this cut. When the board changes, the Finish brings it in by itself: the board owns each shot's painting, frames, ease, timing, plate and layers; the cut keeps everything it adds (camera keys, transitions, life, poses, pins, effects, lettering, captions, sound).

This folder holds the cut of one short: the board's shots plus effects, lettering, captions, life on the characters, the sound mix and the finish. Eye Magic writes it and renders the film from it.

## The file

\`<short>_cut_vN.cut.json\`, format \`lazarus-cut/1\`. An approved version never changes; the next edit saves as the next version.

Everything that happens at a moment of the read is anchored to a word: **cue** is {line, word, offset}: the script's line number, the word in that line (1 is the first), and seconds after that word starts. Never write absolute seconds where a cue will do: when the read is re-recorded, cues follow the words. When the board says picture leads (it has **place**: where each line sits on the picture), a cue may carry **t**, seconds on the picture: then t decides and a new read never moves it. **lines** says what every line number in this file means: when the script changes, Eye Magic matches it to the new script by its words and moves every number along. Keep **lines** as you found it in a proposal, and use its numbers. A cue with **gone** sat on a line that has left the script.

- **shots**: the board's shots (same fields as the board: painting, start and end frames in painting pixels, 9:16, ease, cue, plate, layers). A shot runs until the next one starts.
  - **trans**: how the shot comes in: cut, flash (a white flash on the cut), dip (through black) or whip (a fast blur pan).
  - Each layer may have **life**: none, breath, sway or idle (breath and sway at uneven rates, so it never visibly repeats), with **amt** its size (1 as painted, 0.5 subtle, 2 big); **blink**: a picture of the same layer with its eyes shut (\`<layer>-blink.png\`), shown for 3 frames every 2 to 6 seconds; **talk**: {on, mouths, file, who}: the painted mouths (\`<layer>-mouth-A.png\` to \`-mouth-H.png\` and \`-mouth-X.png\`, the Rhubarb set: A closed M B P, B teeth together, C open, D wide, E round, F puckered OO W, G F V, H L, X rest), timed to the words of the read; with only \`<layer>-mouth.png\` the mouth just opens on the loud frames. **who** limits it to one speaker's lines.
  - **keys**: poses keyed on words: [{cue, rot (degrees), dx, dy (painting pixels), scale, eyes: 'shut'}], eased from one to the next, turning about **pivot** {x, y} (painting pixels; the layer's bottom centre if left out).
  - **pins** [{id, x, y}] on the layer at rest and **warp** [{cue, d: {pinId: [dx, dy]}}]: puppet pins. On each warp key the named pins move by [dx, dy] painting pixels and the picture bends to follow; pins left out hold still. Pin the parts that stay (a body, a shoulder) and move the one that gestures (a paw, a tail).
  - A shot's **keys**: camera frames between start and end, [{cue, x, y, w, ease}] in painting pixels; the camera passes through each. Give a key an **ease** (smooth, out, in, linear) and each stretch becomes its own move into that key: smooth settles on it.
- **fx**: effects. Each: **type** (${CUT_FX.map(f=>f[0]).join(', ')}), **cue** (when it starts) or **shot** + **at** (seconds into that shot), **dur** in seconds (leave it out to run to the end of the shot), **until** (a cue where it ends), **amount** 0 to 1, **color** for flash and dip, **file**, **blend** (screen, multiply, normal), **box** {x, y, w} in output pixels and **reveal** (wipe: it writes on from the left, for a signature) for overlay. A file starting with / is read from the Titles folder itself, for pictures shared across shorts.
- **texts**: every word on screen. GPT paints no words, so all lettering is here.
  - **place**: screen (in output pixels, 1080 by 1920) or painting (in the painting's pixels, on the shot named in **shot**, moving with the camera at **depth**).
  - **box** {x, y, w, h, rot}: where it sits. The words are fitted to the box unless **size** is set.
  - **font**: ${FONTS.map(f=>f[0]).join(', ')}. **color**, **align**, **edge** (a dark outline).
  - **reveal**: cut, fade, type (letters appear), read (each word appears as it's said; write the words as they're spoken) or pop (the same, each word landing big and settling: kinetic type).
  - **cue** and **until** (or **dur**) say when it shows.
- **captions**: the read, captioned word by word: on, style (${CAP_STYLES.map(s=>s[0]).join(', ')}), y (0 top to 1 bottom; keep 0.62 to 0.74 for the phone apps' buttons), words (most words at once), size, upper, skip (line numbers not to caption, for lines already lettered on the painting).
- **beats**: the music's beat, for cutting a music video: {bpm, beats (seconds on the cut), down (which of the first four beats is the bar's first), sections [{label, start, end}]}. Eye Magic reads \`<short>_beats.json\` from the short's folder (Suno's analysis, written by the Hub) or finds the beat in the sound. Shots and effects snap to beats as well as words.
- **lyrics**: for a music video with no read, \`<short>_lyrics.json\` in the short's folder (Suno's lyric alignment, or {lines:[{words:[{word, at, end}]}]}) gives the timeline its words: cues, captions and snapping then run on the song.
- **sound**: the mix from Voice Magic: file (inside the short's folder), startsAt (seconds on the cut where the file's first sample plays), gain in dB, target loudness (-14 phone apps and YouTube, -16, -23 EBU, -24 ATSC, -27 Netflix).
- **finish**: exposure, contrast, saturation, warmth (each -1 to 1, 0 untouched), grain and vignette (0 to 1), mblur (motion blur on fast moves in the render; on unless false).
- **notes**: the author's notes, pinned to a moment (**at**). Answer one by putting the same note (same id) with **reply** and **done** in a proposal.

Add **why** (one line) to any shot, effect or text you add or change: the author reads it beside the change.

## Writing a proposal

Don't edit the cut file. Write \`<short>_cut.from-<you>-vN.json\` beside it: the whole cut, every shot and effect, not only what you changed. Add "updatedBy" and a one-line "note". Eye Magic shows the author what changed, one line per change, and he keeps it or throws it out. If something in your file is wrong, Eye Magic writes \`<your file>.errors.json\` beside it: each problem with its path, a code and what was expected. Fix those and write the next version.

## The house rules the checks enforce

Every shot moves: nothing holds still for more than a second unless it's marked hold. Captions stay inside the safe area. The mix sits near -14 LUFS with peaks under -1 dB. No shot is shorter than half a second unless it's a flash cut.
`;
