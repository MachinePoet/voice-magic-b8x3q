/* ---------- shorts and scripts (the same files Voice Magic reads) ---------- */
function parseScript(text){ // identical to the booth's, so line numbers match the mix plans
  const scenes=[];let cur=null;
  for(const raw of text.split('\n')){
    const l=raw.trim();if(!l)continue;
    if(l.startsWith('## ')){cur={title:l.slice(3).trim(),lines:[]};scenes.push(cur);continue}
    if(!cur){cur={title:'Scene 1',lines:[]};scenes.push(cur)}
    let s=l;if(s[0]==='?')s=s.slice(1);
    const m=s.match(/^([A-Z][A-Z0-9 .'()&-]{0,40}?):\s+(.*)$/);
    if(!m){cur.lines.push({speakers:[],text:s,note:true});continue}
    const name=m[1].trim();
    if(name==='SFX'){cur.lines.push({speakers:[],text:m[2],sfx:true});continue}
    cur.lines.push({speakers:name.split(/\s*&\s*/).map(x=>x.trim()).filter(Boolean),text:m[2]});
  }
  if(!scenes.length)scenes.push({title:'Scene 1',lines:[]});
  return scenes;
}
function frontMatter(txt){const m=txt.replace(/\r/g,'').match(/^---\n([\s\S]*?)\n---\n?/);const fm={};if(m)for(const l of m[1].split('\n')){const i=l.indexOf(':');if(i>0)fm[l.slice(0,i).trim()]=l.slice(i+1).trim()}return{fm,body:m?txt.replace(/\r/g,'').slice(m[0].length):txt.replace(/\r/g,'')}}
const SH={cant:null,skipped:[],asked:null,list:[],def:null,scenes:null,si:0};
/* SH.cant: why the list can't be read (a lock), or null. SH.skipped: scripts that are there but won't open. SH.asked: the title he asked for last */
async function loadShorts(){
  SH.list=[];SH.cant=null;SH.skipped=[];if(!F.rec)return;
  if(!F.recOk){SH.cant={what:'titles',why:'permission'};return}
  let all;try{const d=await dirIfAny(F.rec,'scripts');all=d?await listFolder(d):[]}catch(e){SH.cant={what:'titles',why:whyNot(e,'folder')};return}
  for(const [name,h] of all){
    if(h.kind!=='file'||!/\.md$/i.test(name)||/^readme\.md$/i.test(name))continue;
    try{const txt=await(await h.getFile()).text(),{fm,body}=frontMatter(txt),id=(fm.id||name.replace(/\.md$/i,'')).trim();
      SH.list.push({id,titleId:(fm.titleId||id).trim(),title:fm.title||id,note:fm.note||'',group:fm.group||'',order:+fm.order||999,status:(fm.status||'').toLowerCase(),body})}catch(e){SH.skipped.push(name)}
  }
  const rank=d=>d.status==='working'?0:d.status==='done'?2:1;
  SH.list.sort((a,b)=>rank(a)-rank(b)||a.order-b.order||a.title.localeCompare(b.title));
}
function shortsSelect(){
  const sel=$('#shortSel'),g={0:'In the works',1:'Coming up',2:'Done'};let h='',last=-1;
  if(!SH.list.length){sel.innerHTML='<option>'+(SH.cant?'Can\'t read the list':F.recOk?'No scripts yet':'Choose the folders first')+'</option>';sel.disabled=true;return}
  sel.disabled=false;
  for(const d of SH.list){const r=d.status==='working'?0:d.status==='done'?2:1;if(r!==last){if(last>=0)h+='</optgroup>';h+='<optgroup label="'+g[r]+'">';last=r}h+='<option value="'+esc(d.id)+'">'+esc(d.title)+'</option>'}
  sel.innerHTML=h+'</optgroup>';if(SH.def)sel.value=SH.def.id;
}

/* ---------- where a short's things live ---------- */
const isTest=def=>def&&def.status==='done'; // finished shorts are only practised on: their boards go to a test folder
function boardDirPath(def){return isTest(def)?'board-tests/'+def.titleId:def.titleId+'/board'}
async function titleDir(def,create){if(!F.titlesOk)return null;try{return await dirAt(F.titles,def.titleId,create)}catch(e){return null}}
const planPath=si=>SH.def.titleId+'/mix/scene-'+pad2(si+1)+'.mix.json';
const readPath=si=>SH.def.titleId+'/mix/scene-'+pad2(si+1)+'.read.wav';

/* ---------- the read and its timing ---------- */
const TM={lines:[],words:[],end:8,est:true,src:'none',plan:null,planMod:0,readMod:0,buf:null,peaks:null,readName:'',sttAt:0};
let ACTX=null;const actx=()=>ACTX||(ACTX=new (window.AudioContext||window.webkitAudioContext)());
async function decodeFile(f){const ab=await f.arrayBuffer();return await actx().decodeAudioData(ab)}
function splitWords(text){return String(text).split(/\s+/).filter(w=>/[\w']/.test(w))}
async function loadTiming(quiet){
  const def=SH.def,si=SH.si,P=SH.scenes[si];if(!def||!P)return;
  let plan=null,planF=null,readF=null,later=false;
  // TM.cant: a file the times come from is there but can't be read, so the times below are a guess, and nothing may keep them.
  // later: it was Drive that couldn't hand it over, so the next look tries again. (A damaged file is looked at again when it changes.)
  let cant='';const miss=(n,e)=>{cant=cant||n;if(!(e instanceof SyntaxError)&&e.name!=='EncodingError')later=true},has=f=>f&&f.size?f:null; // an empty file is one that was never finished: not there yet
  const look=async(root,path)=>{try{return has(await fileIfAny(root,path))}catch(e){miss(path,e);return null}};
  if(F.recOk){planF=await want(look(F.rec,planPath(si)));readF=await want(look(F.rec,readPath(si)))}
  if(planF)try{plan=JSON.parse(await want(planF.text()))}catch(e){if(e instanceof NewerPick)throw e;miss(planPath(si),e)}
  const ext=BD.doc&&BD.doc.read&&BD.doc.read.file?BD.doc.read:null;
  // the audio: the booth's read first; else a file picked for this short
  let buf=null,src='none',name='';const sound=async(f,n)=>{try{return await want(decodeFile(f))}catch(e){if(e instanceof NewerPick)throw e;miss(n,e);return null}};
  if(readF){buf=readF.lastModified===TM.readMod&&TM.buf&&TM.src==='booth'&&TM.of===def.id+'|'+si?TM.buf:await sound(readF,readPath(si));if(buf){src='booth';name='Voice Magic read'}}
  if(!buf&&ext){const td=await want(titleDir(def)),f=td?await want(look(td,ext.file)):null;if(f){buf=TM.src==='file'&&TM.readName===ext.file&&TM.buf&&TM.of===def.id+'|'+si?TM.buf:await sound(f,ext.file);if(buf){src='file';name=ext.file}}}
  TM.cant=cant;TM.of=def.id+'|'+si;TM.planMod=later?-1:planF?planF.lastModified:0;TM.readMod=later?-1:readF?readF.lastModified:0;TM.plan=plan;
  if(buf!==TM.buf){TM.buf=buf;TM.peaks=null}
  TM.src=src;TM.readName=name;
  // the lines: the plan's when the booth has one (same numbering), else the script's
  const src_lines=plan&&Array.isArray(plan.lines)&&plan.lines.length?plan.lines:P.lines.map((l,i)=>({line:i+1,who:l.speakers.join(' & '),text:l.text,sfx:!!l.sfx,note:!!l.note,start:null,end:null}));
  TM.told={};if(BD.doc)todays(BD.doc,src_lines,TM.told); // the board's numbers mean these lines from here on (words.js)
  const sttLines=src!=='booth'&&ext&&Array.isArray(ext.lines)?ext.lines:null;
  const out=[];let t=0.5,anyEst=false;
  for(const l0 of src_lines){
    const L={line:l0.line,who:l0.who||'',text:l0.text||'',sfx:!!l0.sfx,note:!!l0.note,start:null,end:null,words:[],est:false};
    const st=sttLines&&sttLines.find(x=>x.line===L.line);
    if(src==='booth'&&l0.start!=null){L.start=l0.start;L.end=l0.end;if(Array.isArray(l0.words)&&l0.words.length)L.words=l0.words.map(w=>({word:w.word,at:w.at,end:w.end}))}
    else if(st&&st.start!=null){L.start=st.start;L.end=st.end;L.words=(st.words||[]).map(w=>({word:w.word,at:w.at,end:w.end}))}
    if(L.sfx||L.note){L.start=L.start==null?t:L.start;L.end=L.start;out.push(L);continue}
    if(L.start==null){const n=splitWords(L.text).length;L.start=t+(out.length?0.35:0);L.end=L.start+Math.max(0.8,n*60/150);L.est=true;anyEst=true}
    if(!L.words.length){const ws=splitWords(L.text),tot=ws.reduce((a,w)=>a+w.length+1,0)||1;let x=L.start;for(const w of ws){const d=(L.end-L.start)*(w.length+1)/tot;L.words.push({word:w,at:r3(x),end:r3(x+d),est:true});x+=d}if(!L.est)L.wordsEst=true}
    t=Math.max(t,L.end);out.push(L);
  }
  TM.lines=out;TM.est=anyEst||src==='none';
  TM.words=[];for(const L of out){if(L.sfx||L.note)continue;L.words.forEach((w,i)=>TM.words.push({line:L.line,idx:i+1,word:w.word,at:w.at,end:w.end,est:!!(w.est||L.est)}))}
  TM.words.sort((a,b)=>a.at-b.at);
  TM.end=r3(Math.max(t,buf?buf.duration:0)+1.5);
  // the read as it was spoken (or estimated), kept beside the plan
  TM.read={src,words:TM.words.map(w=>({...w}))};
  // picture leads: the board places each line on the picture (its slot). Shots sit at fixed picture times, so a read never
  // moves them. A line with no read fills its slot by estimate; a real read stays where it was spoken, and a miss is flagged.
  const PL_=BD.doc&&Array.isArray(BD.doc.place)&&BD.doc.place.some(p=>(p.scene||1)===si+1)?BD.doc.place.filter(p=>(p.scene||1)===si+1):null;TM.picture=!!PL_;
  if(PL_){let e=0;for(let i=0;i<out.length;i++){const L=out[i],p=PL_.find(x=>x.line===L.line);
      if(!p){ // a line with no place yet, and no read: it waits in the gap after the line before it
        if(L.est&&!L.sfx&&!L.note){const nx=out.slice(i+1).map(z=>PL_.find(x=>x.line===z.line)).find(Boolean),os=L.start,len=(L.end-L.start)||1,st=e?e+0.05:0,to=nx?Math.min(st+len,Math.max(st+0.2,nx.start-0.05)):st+len,k=(to-st)/len;L.start=r3(st);L.end=r3(to);e=Math.max(e,L.end);
          for(const w of L.words){w.at=r3(st+(w.at-os)*k);w.end=r3(st+((w.end!=null?w.end:w.at)-os)*k)}}continue}
      L.slot={start:p.start,end:Math.max(p.start,p.end)};L.placed=true;e=Math.max(e,L.slot.end);
      if(L.est||src==='none'){const os=L.start,len=(L.end-L.start)||1,k=(L.slot.end-L.slot.start)/len;L.start=L.slot.start;L.end=L.slot.end;
        for(const w of L.words){w.at=r3(L.slot.start+(w.at-os)*k);w.end=r3(L.slot.start+((w.end!=null?w.end:w.at)-os)*k)}}
      else if(!L.sfx&&!L.note){L.off=r3(L.start-L.slot.start);L.over=r3(L.end-L.slot.end);e=Math.max(e,L.end)}}
    TM.words=[];for(const L of out){if(L.sfx||L.note)continue;L.words.forEach((w,i)=>TM.words.push({line:L.line,idx:i+1,word:w.word,at:w.at,end:w.end,est:!!(w.est||L.est)}))}
    TM.words.sort((a,b)=>a.at-b.at);TM.end=r3(Math.max(e,buf?buf.duration:0)+1.5)}
  readChip();
}
function readChip(){
  const c=$('#readChip');if(!SH.def){c.hidden=true;return}c.hidden=false;
  const wEst=TM.words.some(w=>w.est);
  if(TM.picture){c.className='chip ok';c.textContent='Picture leads'+(TM.cant?' · can\'t read the read right now':TM.src==='none'?' · no read yet':TM.src==='booth'?' · read from Voice Magic':' · read: '+TM.readName.split('/').pop());c.title='The lines sit where the board places them on the picture. A new read never moves the shots. Drag a green line to move its place; a read that misses its place turns the line red.';return}
  if(TM.cant){c.className='chip warn est';c.textContent='Can\'t read Voice Magic\'s timing right now: estimated';c.title=TM.cant+' is there but won\'t open. Shots stay on their words, and the real times come in by themselves when it does.';return}
  if(TM.src==='none'){c.className='chip warn est';c.textContent='No read yet: timing estimated';c.title='Record the short in Voice Magic, or pick a read in Settings. Shots stay on their words when the read arrives.'}
  else{c.className='chip'+(TM.est||wEst?' est':' ok');c.textContent=(TM.src==='booth'?'Read from Voice Magic':'Read: '+TM.readName.split('/').pop())+(TM.est?' · some lines estimated':wEst?' · words estimated':'');c.title=wEst?'Word timing comes from Voice Magic (Find word timing on the Mix page) or from Settings here.':''}
}
function lineOf(n){return TM.lines.find(l=>l.line===n)}

/* ---------- art: every picture in the short's folder, zips included ---------- */
const ART={cant:false,items:[],byPath:new Map(),scanned:'',busy:false,thumbs:new Map(),bmp:new Map(),ready:new Map()};
const IMG=/\.(png|jpe?g|webp)$/i;
function kindOf(path){const n=path.split('/').pop().toLowerCase();if(/_plate(\b|[._-])/.test(n)||/(^|[_-])plate(s)?[._-]/.test(n))return'plate';if(/_layer-/.test(n)||/(^|[_-])layer[._-]/.test(n))return'layer';return'painting'}
async function scanArt(force){
  const def=SH.def;if(!def)return;const key=def.titleId;if(ART.scanned===key&&!force)return;
  ART.busy=true;renderArt();
  const {items,cant}=await want(findArt(def)).finally(()=>{ART.busy=false});
  // another title's painting can have the same name, and a repainted one keeps its name: every picture is read again
  for(const m of[ART.byPath,ART.bmp,ART.ready,ART.thumbs])m.clear();if(ART.changed)ART.changed();
  for(const it of items){it.kind=(BD.doc&&BD.doc.kinds&&BD.doc.kinds[it.path])||kindOf(it.path);ART.byPath.set(it.path,it)}
  ART.items=items.sort((a,b)=>b.mod-a.mod||a.path.localeCompare(b.path));ART.cant=cant;
  ART.scanned=key;$('#artCount').textContent=ART.items.length||'';renderArt();
}
/* Every picture in a title's folder. Touches nothing on the page. One that can't be opened right now is still in the list; cant says there was one */
async function findArt(def){
  const items=[];let cant=false;if(!F.titlesOk)return{items,cant};
  const walk=async(dir,pre,depth)=>{
    for(const [name,h] of await listFolder(dir)){
      if(name.startsWith('.')||name==='desktop.ini')continue;
      if(h.kind==='directory'){if(depth<5&&name!=='board')await walk(h,pre+name+'/',depth+1);continue}
      const zip=/\.zip$/i.test(name);if(!zip&&!IMG.test(name))continue;
      let f;try{f=await h.getFile()}catch(e){cant=true;if(!zip)items.push({path:pre+name,name,folder:pre.replace(/\/$/,''),size:0,mod:0,fh:h});continue}
      if(!zip){items.push({path:pre+name,name,folder:pre.replace(/\/$/,''),size:f.size,mod:f.lastModified,fh:h});continue}
      try{for(const en of await zipList(f)){if(!IMG.test(en.name)||/(^|\/)__MACOSX\//.test(en.name))continue;items.push({path:pre+name+'/'+en.name,name:en.name.split('/').pop(),folder:pre+name,size:en.usize,mod:f.lastModified,fh:h,en})}}catch(e){}
    }
  };
  try{const root=await dirIfAny(F.titles,def.titleId);if(root)await walk(root,'',0)}catch(e){cant=true}
  return{items,cant};
}
async function artBlob(it){const f=await it.fh.getFile();return it.en?await zipRead(f,it.en):f}
async function picBitmap(path){
  if(!path)return null;if(ART.bmp.has(path))return ART.bmp.get(path);
  const it=ART.byPath.get(path);if(!it)return null;
  const p=(async()=>{try{return await createImageBitmap(await artBlob(it))}catch(e){return null}})();
  ART.bmp.set(path,p);if(ART.bmp.size>12&&!ART.hold){const k=ART.bmp.keys().next().value;ART.bmp.delete(k);ART.ready.delete(k)}
  const b=await p;if(b){it.w=b.width;it.h=b.height;if(ART.bmp.has(path))ART.ready.set(path,b)}return b;
}
async function thumbUrl(it){
  if(ART.thumbs.has(it.path))return ART.thumbs.get(it.path);
  const p=(async()=>{try{const b=await createImageBitmap(await artBlob(it),{resizeWidth:320,resizeQuality:'medium'});const c=new OffscreenCanvas(b.width,b.height),cg=c.getContext('2d');cg.drawImage(b,0,0);it.ratio=b.height/b.width;
    if(/\.png$/i.test(it.name)&&it.kind==='painting'&&!(BD.doc&&BD.doc.kinds&&BD.doc.kinds[it.path])){const d=cg.getImageData(0,0,b.width,b.height).data;let n=0,tot=0;for(let i=3;i<d.length;i+=4*7){tot++;if(d[i]<200)n++}if(n/tot>0.03){it.kind='layer';const card=document.querySelector('.ac[data-p="'+CSS.escape(it.path)+'"] .kb');if(card)card.textContent='layer'}}const bl=await c.convertToBlob({type:'image/jpeg',quality:.82});return URL.createObjectURL(bl)}catch(e){return''}})();
  ART.thumbs.set(it.path,p);return p;
}
