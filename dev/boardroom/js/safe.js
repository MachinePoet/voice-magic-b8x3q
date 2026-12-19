/* ---------- opening and saving safely: one way, for both halves of Eye Magic ----------
   READING   "There isn't one" and "I can't read it" are different answers. A fresh board or cut is only ever made on the first.
   OPENING   One title at a time. Picking another stops the one that's opening, wherever it had got to, so nothing of it can land in the next.
   SAVING    Each open board or cut has a keeper. It's handed the whole content, writes it only to that title's own files, and holds on to it
             until Drive takes it, also after he has gone on to another title.
   TWO HANDS Someone else may save the same board or cut. Theirs is never saved over, and it's never missed.
   LOCKING   When something can't be read, the page says why in plain words, changes nothing, and keeps trying.
   The tests that hold this: board_cantread, board_newfile, finish_cantread, switching, keeping, two_hands. */

/* ---------- reading ---------- */
async function listFolder(dir){const out=[];for await(const e of dir.entries())out.push(e);return out}
/* A folder: its handle, or null when the folder above it was listed and it isn't there. Throws when there's no telling
   (a drive that's gone answers "not found" to everything, but it can't be listed either). */
async function dirIfAny(root,path){
  let d=root;
  for(const p of path.split('/').filter(Boolean)){
    try{d=await d.getDirectoryHandle(p)}
    catch(e){if(e.name==='NotFoundError'&&!(await listFolder(d)).some(([n])=>sameName(n,p)))return null;throw e}
  }
  return d;
}
/* A file, or null when it isn't there. Throws when there's no telling. */
async function fileIfAny(root,path){
  const parts=path.split('/').filter(Boolean),name=parts.pop(),d=await dirIfAny(root,parts.join('/'));if(!d)return null;
  let h;
  try{h=await d.getFileHandle(name)}
  catch(e){if(e.name==='NotFoundError'&&!(await listFolder(d)).some(([n])=>sameName(n,name)))return null;throw e}
  return h.getFile();
}
const sameName=(a,b)=>a.toLowerCase()===b.toLowerCase(); // Windows doesn't tell capitals apart
const whyNot=(e,otherwise)=>/^(NotAllowed|Security)Error$/.test(e&&e.name)?'permission':otherwise;

/* "<stem>_board_v3.board.json" and its version number */
const versionedName=(stem,kind,v)=>stem+'_'+kind+'_v'+v+'.'+kind+'.json';
const versionedRe=(stem,kind)=>new RegExp('^'+stem.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'_'+kind+'_v(\\d+)\\.'+kind+'\\.json$','i');

/* What a parsed file is. "ours": this app can open it. "newer": a later version of the app made it. "damaged": ours, with its shots missing.
   "other": someone's own file with a name like ours (line places written by hand, say): never opened as a board, never saved over. */
function kindOfFile(o,kind){
  const m=o&&typeof o==='object'&&/^lazarus-(board|cut)\/(\d+)$/.exec(o.format||'');
  if(!m||m[1]!==kind)return'other';
  return m[2]!=='1'?'newer':Array.isArray(o.shots)?'ours':'damaged';
}
/* The newest board or cut in a title's folder. Reads only, touches nothing on the page. One of:
     {state:'open',o,ver,name,mod,txt,dir,above}   here it is (above: a hand-written file with a higher number, {o,name,mod})
     {state:'none',dir,above}                  the folder was listed and there isn't one
     {state:'cant',why,name}                   why: permission, folder, file, damaged, newer */
async function readNewest(path,stem,kind){
  if(!F.titles)return{state:'none',dir:null};
  if(!F.titlesOk)return{state:'cant',why:'permission'};
  const found=[],re=versionedRe(stem,kind);let dir,above=null;
  try{
    dir=await dirIfAny(F.titles,path);
    for(const [name,h] of dir?await listFolder(dir):[]){const m=h.kind==='file'&&name.match(re);if(m)found.push({v:+m[1],h,name})}
  }catch(e){return{state:'cant',why:whyNot(e,'folder')}}
  for(const x of found.sort((a,b)=>b.v-a.v)){
    let f,txt,o;
    try{f=await x.h.getFile();txt=await f.text()}catch(e){return{state:'cant',why:whyNot(e,'file'),name:x.name}}
    if(!txt.trim())continue; // a save that never finished left it empty: there's nothing in it to lose
    try{o=JSON.parse(txt)}catch(e){return{state:'cant',why:'damaged',name:x.name}}
    const k=kindOfFile(o,kind);
    if(k==='ours')return{state:'open',o,ver:x.v,name:x.name,mod:f.lastModified,txt,dir,above};
    if(k!=='other')return{state:'cant',why:k,name:x.name};
    above=above||{o,name:x.name,mod:f.lastModified};
  }
  return{state:'none',dir,above};
}

/* ---------- opening ---------- */
class NewerPick extends Error{} // thrown inside an open that's been overtaken. Nobody needs to hear about it
const OPENING={n:0,busy:0,q:Promise.resolve(),stop(){},newer:new Promise(()=>{})};
/* every wait inside an open goes through want(): the moment he picks another title, it stops there */
const want=p=>Promise.race([p,OPENING.newer]);
/* runs an open in its turn. Resolves to false if another was picked before this one finished */
function openInTurn(fn){
  OPENING.stop(new NewerPick('another title was picked'));
  const n=++OPENING.n;OPENING.newer=new Promise((_,no)=>{OPENING.stop=no});OPENING.newer.catch(()=>{});OPENING.busy++;
  const r=OPENING.q.then(async()=>{if(n!==OPENING.n)return false;try{await fn();return true}catch(e){if(e instanceof NewerPick)return false;throw e}});
  OPENING.q=r.catch(()=>{}).then(()=>{OPENING.busy--});
  return r;
}
addEventListener('unhandledrejection',e=>{if(e.reason instanceof NewerPick)e.preventDefault()});

/* ---------- saving ---------- */
const KEEPERS=new Map(); // the keepers that still have something to save, by the file they save to
const keeperKey=(path,stem,kind)=>(path+'/'+stem+'_'+kind).toLowerCase();
/* opened: the file this page opened, {name,mod,txt}, if it's his to save over.
   mine: the files this page opened or saved, as they were then. A file that has changed since is somebody else's now. seen: theirs, as he has already had them */
function keeper(path,stem,kind,dir,opened){return{key:keeperKey(path,stem,kind),path,stem,kind,dir:dir||null,mine:new Map(opened?[[opened.name.toLowerCase(),{name:opened.name,mod:opened.mod,txt:opened.txt}]]:[]),seen:new Map(),n:0,moved:{},next:null,run:null,err:null}}
/* Takes the content (an object, his to keep) to save as version ver. done is told {ver,name,mod,theirs} once it's in the file (theirs: what somebody else saved in the meantime, that he hasn't seen). */
function keep(k,ver,content,done){k.next={ver,content,done};KEEPERS.set(k.key,k);return keepNow(k)}
function keepNow(k){return k.run||(k.run=keepOn(k).finally(()=>{k.run=null}))}
async function keepOn(k){
  while(k.next){
    const j=k.next;k.next=null;
    try{await keepOne(k,j);k.err=null}
    catch(e){k.err=e;k.next=k.next||j;break} // still his: tried again every few seconds
  }
  if(!k.next)KEEPERS.delete(k.key);
  unsavedBar();
}
async function keepOne(k,j){
  if(!k.dir)k.dir=await dirAt(F.titles,k.path,true);
  const own=v=>(k.mine.get(versionedName(k.stem,k.kind,v).toLowerCase())||{}).name;
  let ver=k.moved[j.ver]||j.ver;
  const {free,theirs}=await freeVersion(k,ver);if(free!==ver)k.moved[j.ver]=ver=free;
  const c=j.content;for(const t of theirs)if(!(c.proposals||{})[keyOf(t)])settle(c,keyOf(t),'waiting');
  const last=Array.isArray(c.history)&&c.history[c.history.length-1];if(last&&last.version===c.version)last.version=ver;c.version=ver;
  const name=own(ver)||versionedName(k.stem,k.kind,ver),fh=await k.dir.getFileHandle(name,{create:true}),w=await fh.createWritable();
  const txt=JSON.stringify(c,null,2);await w.write(txt);await w.close();
  let mod=Date.now();try{mod=(await fh.getFile()).lastModified}catch(e){}
  k.mine.set(name.toLowerCase(),{name,mod,txt});k.n++;
  if(j.done)j.done({ver,name,mod,theirs});
}
/* The number to save as. A file with something in it that this page didn't open or save keeps its number, and his goes above it. */
async function freeVersion(k,ver){
  let top=0;const re=versionedRe(k.stem,k.kind),theirs=[];
  for(const [name,h] of await listFolder(k.dir)){
    const m=h.kind==='file'&&name.match(re);if(!m||+m[1]<ver)continue;const t=await notMine(k,name,h);if(!t)continue;
    top=Math.max(top,+m[1]);if(!hasSeen(k,t))theirs.push(t);
  }
  return{free:top?top+1:ver,theirs:top?theirs.filter(t=>theirDoc(t,k.kind)):[]};
}
/* what's in a file that isn't what this page opened or saved: {name,mod,txt}, or null when it's his, or empty. Drive may put a new time on a file nobody changed */
async function notMine(k,name,h){
  const key=name.toLowerCase(),n=k.n,f=await h.getFile();if(!f.size)return null;
  if((k.mine.get(key)||{}).mod===f.lastModified)return null;
  const txt=await f.text(),e=k.mine.get(key);if(!txt.trim()||k.n!==n)return null; // a save of his own landed while this was being read: look again next time
  if(e&&e.txt===txt){e.mod=f.lastModified;return null}
  k.mine.delete(key);return{name,mod:f.lastModified,txt};
}
const hasSeen=(k,t)=>(k.seen.get(t.name.toLowerCase())||{}).txt===t.txt;
const theirDoc=(t,kind)=>{try{const o=JSON.parse(t.txt);return kindOfFile(o,kind)==='ours'?o:null}catch(e){return null}}; // half a file, or a list of places written by hand: not something to open
const keptAside=(ver,kind)=>'There was already a v'+(ver-1)+' in the folder that this page didn\'t make. It stays as it is, and your '+kind+' is v'+ver+'.';
setInterval(()=>{for(const k of KEEPERS.values())if(!k.run)keepNow(k)},4000);

/* ---------- two hands ----------
   Someone else saves the board or cut that's open here (the Hub, GPT, another window). Looked for every few seconds, and again before every save.
     he hasn't touched it since it opened, or it's approved and theirs is the next version:   theirs comes in, as one Undo step
     he has:   his stays on the page and is the newest file, above theirs. Theirs waits in the bar for him to keep or throw out
   Keep brings in what they changed and leaves what he changed. They may have started from any version of his, so theirs is held against every one
   since he opened the title (whatsTheirs; written in his file as theirs: {key:{real,both,print}}, since those versions are gone once the page closes. print says
   which contents it was worked out from).
   What's waiting is written in his own file (proposals: 'waiting'), so closing the page doesn't lose it, and Undo leaves it.
   Two windows that are both being worked in would each want to be the newest, for ever. So one that finds its own save already waiting in the other's file
   has been seen: it shows the other's in the bar and leaves the files alone (two_windows).
   M is the open board or cut. h: {busy(), read(o) -> the document or null, snap(), shown(), stamp(fn), differ(a,b) -> the names of what's different}. The test that holds this: two_hands. */
const whoSaved=o=>{const by=String(o.updatedBy||'').trim();return !by?'someone else':/^(board|slice)$/i.test(by)?'another Eye Magic window':/^(the )?(production )?hub$/i.test(by)?'the Hub':by.slice(0,40)};
const keyOf=t=>t.name+'@'+t.mod;
/* something half typed, not in his work yet. A cursor resting in a box isn't */
const typing=()=>{const e=document.activeElement;return!!e&&(e.isContentEditable||(e.tagName==='TEXTAREA'||(e.tagName==='INPUT'&&!/^(checkbox|radio|range|button|color)$/.test(e.type)))&&e.value!==e.defaultValue)};
async function othersSaved(M,kind,h){
  const k=M.keep,off=()=>M.keep!==k||!M.doc||M.dirty||M.opening||!!(k.run||k.next)||h.busy();if(!k||off())return;
  const seq=M.seq,n=k.n,re=versionedRe(k.stem,k.kind),found=[];
  try{
    const dir=k.dir||await want(dirIfAny(F.titles,k.path));if(!dir)return;k.dir=dir;
    for(const [name,f] of await want(listFolder(dir))){
      const m=f.kind==='file'&&name.match(re);if(!m||(+m[1]<M.ver&&!k.seen.has(name.toLowerCase())))continue;
      const t=await want(notMine(k,name,f));if(t&&!hasSeen(k,t)){const o=theirDoc(t,kind);if(o)found.push({...t,o,ver:+m[1]})}
    }
  }catch(e){return} // can't look right now: what's on the page stays
  if(!found.length||off()||M.seq!==seq||k.n!==n)return;
  const t=found.sort((a,b)=>b.ver-a.ver)[0],doc=t.ver>=M.ver&&h.read(t.o),comesIn=doc&&(M.seq===0||(M.doc.status==='approved'&&t.ver>M.ver));
  if(comesIn&&typing())return; // in a moment, when he's done
  for(const x of found)k.seen.set(x.name.toLowerCase(),x);
  if(comesIn){
    M.undo.push(h.snap());M.redo=[];M.doc=doc;M.ver=t.ver;M.file=t.name;M.known=t.mod;M.savedAt=t.mod;h.shown();
    return toast(cap1(whoSaved(t.o))+' saved '+(kind==='board'?'this board':'this cut')+', and that\'s what you\'re looking at now (v'+t.ver+'). Ctrl+Z puts back what you had.',9000);
  }
  const was=M.file&&M.file+'@',sawMine=was&&t.ver>M.ver&&Object.keys(t.o.proposals||{}).some(k=>k.startsWith(was));
  if(waits(M,h,found)&&!sawMine)h.stamp(()=>{});
}
const cap1=s=>s[0].toUpperCase()+s.slice(1);
function waits(M,h,list){
  const d=M.doc,add=list.filter(t=>!(d.proposals||{})[keyOf(t)]);for(const t of list)M.keep.seen.set(t.name.toLowerCase(),t);
  for(const t of add){settle(d,keyOf(t),'waiting');const o=h.read(theirDoc(t,M.keep.kind));if(!o)continue;const{real,both}=whatsTheirs(M,h,()=>o);(d.theirs||(d.theirs={}))[keyOf(t)]={real,both,print:print32(t.txt)}}
  return add.length}
/* Which of his versions did they start from? The one theirs is nearest to; of two as near, the later. Then:
   real: what they changed. his: what he has changed since. both: what's in the two lists. make(a): theirs, to hold against his version a */
function whatsTheirs(M,h,make){const had=[...new Set([...M.undo,h.snap()])].map(s=>todays(JSON.parse(s))),now=had[had.length-1];let from=now,real=null;
  for(const a of had){const k=h.differ(a,make(a));if(!real||k.length<=real.length){real=k;from=a}}
  const his=h.differ(from,now);return{real,his,both:real.filter(x=>his.includes(x))}}
const print32=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return(h>>>0).toString(36)};
/* one answer per file: the newest one */
function settle(d,key,how){const p=d.proposals||(d.proposals={}),f=key.slice(0,key.lastIndexOf('@')+1);for(const k of Object.keys(p))if(p[k]==='waiting'&&k.startsWith(f))delete p[k];p[key]=how;if(d.theirs){for(const k of Object.keys(d.theirs))if(k!==key&&p[k]!=='waiting'||k===key&&how!=='waiting')delete d.theirs[k];if(!Object.keys(d.theirs).length)delete d.theirs}}
/* Undo goes back to how the document was. What's waiting for his answer still is */
function stillWaiting(o,doc){for(const [k,v] of Object.entries(doc&&doc.proposals||{}))if(v==='waiting'&&!(o.proposals||{})[k]){(o.proposals||(o.proposals={}))[k]=v;if((doc.theirs||{})[k])(o.theirs||(o.theirs={}))[k]=doc.theirs[k]}return o}
/* the newest of theirs that waits for him: {name,key,ver,o,what}, or null. what: which of it is their change, if that's known */
async function waitingFor(M,dir,kind){
  const names=new Set(Object.entries(M.doc.proposals||{}).filter(([,v])=>v==='waiting').map(([k])=>k.slice(0,k.lastIndexOf('@')).toLowerCase()));if(!names.size)return null;let best=null;
  for(const [name,h] of await listFolder(dir)){if(h.kind!=='file'||!names.has(name.toLowerCase()))continue;const f=await h.getFile();if(!best||f.lastModified>best.f.lastModified)best={name,f}}
  if(!best)return null;const t={name:best.name,mod:best.f.lastModified,txt:await best.f.text()},o=theirDoc(t,kind);if(!o)return null;
  if(M.keep)M.keep.seen.set(t.name.toLowerCase(),t);return{name:t.name,key:keyOf(t),ver:+(t.name.match(/_v(\d+)\.\w+\.json$/i)||[0,0])[1],o,
    what:Object.entries(M.doc.theirs||{}).filter(([k,w])=>k.startsWith(t.name+'@')&&w.print===print32(t.txt)).map(([,w])=>w)[0]||null};
}

/* what he sees while something of his isn't in the folder yet. Not shown for the moment a normal save takes */
function unsavedBar(){
  const bad=[...KEEPERS.values()].filter(k=>k.err);let el=$('#unsaved');if(!bad.length){if(el)el.hidden=true;return}
  if(!el){el=document.createElement('div');el.id='unsaved';el.className='prop';el.setAttribute('role','alert');document.querySelector('main').prepend(el)}
  const perm=bad.some(k=>whyNot(k.err,'')==='permission'),names=bad.map(k=>{const d=SH.list.find(d=>d.titleId.toLowerCase()===k.stem.replace(/_s\d\d$/,'').toLowerCase());return(d?d.title:k.stem)+'\'s '+k.kind}).join(' and ');
  const txt='<span class="grow"><b>Not saved yet: '+esc(names)+'.</b> '+(perm?'Chrome needs a click to use the Titles folder again.':'Google Drive isn\'t taking it ('+esc(bad[0].err.message||bad[0].err.name)+').')+' Your change is kept here and saves by itself as soon as it can. Keep this page open until this goes away.</span><button>'+(perm?'Allow the folder':'Try now')+'</button>';
  el.hidden=false;if(el.dataset.t===txt)return;el.dataset.t=txt;el.innerHTML=txt;
  el.querySelector('button').onclick=async()=>{F.titlesOk=await permOk(F.titles,true);foldersUi();for(const k of KEEPERS.values())keepNow(k)};
}

/* ---------- things that take a while ----------
   A window waiting for his answer, a spoken note, a sheet, a film: by the time it's done he may be on another title.
   const still=onThis(); … await …; if(!still())return;   Nothing that was started on one title may touch the next. The test that holds this: moved_on. */
function onThis(){const n=OPENING.n;return()=>n===OPENING.n}
const MOVED='Stopped: you opened another title.';

/* ---------- one gesture, one Undo step ----------
   A drag, a roll of the wheel or a slider changes his work many times before he lets go. Every one of those changes goes through live().
   The first takes the Undo step and, on an approved version, starts the next version, before anything moves. done() ends it: one save, one step.
   Anything else he does (another change, Undo, another title) ends it first. Nothing takes an Undo step any other way.
   M is the open board or cut; opt.on is what he took hold of (the document as it was then): if Undo or another title has replaced it, nothing moves.
   The test that holds this: pairs. */
function gesture(M,snap,bump,touched){
  let was=null,before=null,soft=true,timer=0;
  const g={
    live(fn,opt={}){
      if(!M.doc||M.opening||(opt.on&&opt.on!==M.doc)||(M.held&&M.held()))return false;
      if(was===null){was=snap();before={redo:M.redo,dirty:M.dirty,savedAt:M.savedAt};soft=true;M.undo.push(was);if(M.undo.length>150)M.undo.shift();M.redo=[];bump()}
      fn();M.dirty=true;M.seq++;if(opt.full)soft=false;
      clearTimeout(timer);if(opt.rest)timer=setTimeout(g.done,opt.rest);return true},
    done(){
      if(was===null)return;const w=was;was=null;clearTimeout(timer);
      if(snap()===w){M.undo.pop();M.redo=before.redo;if(!before.dirty&&M.savedAt===before.savedAt){M.dirty=false;return}} // it's back where it was: nothing to undo, nothing to save
      touched(soft)}};
  return g;
}

/* ---------- locking ----------
   lock: {what:'board'|'cut'|'titles',why,name}, or null to show the page. LOCK.reopen opens the title again, LOCK.boot reads the list of titles first. */
const LOCK={now:null,trying:false,reopen:null,boot:null};
function lockWords(l){
  const t=SH.def&&l.what!=='titles'?SH.def.title:'',what=l.what==='titles'?'your list of titles':'the '+l.what+(t?' for '+t:''),file=l.name?' ('+l.name+')':'';
  const safe='Nothing in your folders has been changed, and nothing is saved while this page is up.';
  switch(l.why){
    case'permission':return['Chrome needs a click to open your folders again','Everything is safe in them. '+safe,'Reconnect the folders'];
    case'unsaved':return['The last change to '+t+' isn\'t in the folder yet','Google Drive isn\'t taking it. The change is kept on this page, and '+t+' opens with it as soon as it\'s saved. Keep this page open until then.','Try again'];
    case'newer':return['Made by a newer Eye Magic','This version can\'t read '+what+file+'. Refresh the page to get the newest Eye Magic. '+safe+' If this stays, tell the Tech Builder.','Try again'];
    case'damaged':return['Eye Magic can\'t read '+what,'The file is cut short or damaged'+file+'. If it\'s still arriving, it opens by itself when it has. '+safe+' If this stays for more than a few minutes, tell the Tech Builder.','Try again'];
    case'folder':return['Eye Magic can\'t reach your folders','Check that Google Drive is running on this PC. '+(t||'Everything')+' opens by itself when the folders are back. '+safe,'Try again'];
    case'noscript':return['No script for this title','Voice Magic has no script called "'+l.name+'", so there\'s nothing to show here. Pick another title, or add its script in Voice Magic and look again.','Look again'];
    case'broke':return['Eye Magic couldn\'t open '+(t||'this title'),'Something went wrong on the way'+file+'. '+safe+' Tell the Tech Builder what it says here.','Try again'];
  }
  return['Eye Magic can\'t read '+what,'The file is there, but it won\'t open right now'+file+'. Google Drive may be offline. It opens by itself when it can be read. '+safe,'Try again'];
}
function showLock(lock){
  LOCK.now=lock||null;document.body.classList.toggle('locked',!!lock);
  let el=$('#lock');if(!el){el=document.createElement('section');el.id='lock';el.className='panel';el.setAttribute('role','status');document.querySelector('main').prepend(el)}
  el.hidden=!lock;if(!lock)return;
  const w=lockWords(lock),key=w.join('|');if(el.dataset.t===key)return;el.dataset.t=key;
  el.innerHTML='<h2>'+esc(w[0])+'</h2><p class="lede">'+esc(w[1])+'</p><div class="row"><button class="primary">'+w[2]+'</button></div>';
  el.querySelector('button').onclick=()=>lockRetry(true);
}
/* try again: by itself every few seconds, or on his click (Chrome only gives a folder back on a click) */
async function lockRetry(click){
  if(!LOCK.now||LOCK.trying||(!click&&(OPENING.busy||LOCK.now.why==='noscript')))return;LOCK.trying=true;
  try{
    const ready=()=>(!F.rec||F.recOk)&&(!F.titles||F.titlesOk),had=ready();if(F.rec)F.recOk=await permOk(F.rec,!!click);if(F.titles)F.titlesOk=await permOk(F.titles,!!click);foldersUi();
    const wait=!ready();if(wait&&!click){if(LOCK.now.why!=='permission')showLock({...LOCK.now,why:'permission'});return}
    await(had&&!wait&&SH.def&&LOCK.now.what!=='titles'?LOCK.reopen():LOCK.boot());
  }finally{LOCK.trying=false}
}
