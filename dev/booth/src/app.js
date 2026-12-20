<script>
{
const $=s=>document.querySelector(s);
const DATA=JSON.parse(document.getElementById('data').textContent);
const PALETTE=['#2f6fde','#d4572a','#1f9d6b','#8a4fd8','#c2185b','#00838f','#b8860b','#3949ab','#e07b00','#6d8b00','#7b5e57','#5d6b7a'];
const SCRATCH='#8c8c88', RULER=26;let ROW=76;
const uid=()=>(crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)+Math.random().toString(36).slice(2));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const slug=s=>String(s).toLowerCase().replace(/\(.*?\)/g,m=>m.replace(/[()]/g,'')).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(2)};
const fmtLen=t=>{const m=Math.floor(t/60),s=Math.round(t-m*60);return m+':'+(s<10?'0':'')+s};
const dbfs=p=>p>0?20*Math.log10(p):-Infinity;
const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
let toastT;
function toast(msg,ms=4200){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,ms)}
/* Dec 16 2026: one question at a time. They share a window, and a second one took the place of the first: the first never got an answer, so Translate stayed locked until he reloaded,
   and the window could change under his mouse from one question to another, one of which costs money. Now the next one waits until he has answered, and a moment longer */
const ASKQ={on:false,next:[]};
function inTurn(show){return new Promise(res=>{const go=()=>{let once=false;ASKQ.on=true;show(v=>{if(once)return;once=true;res(v);const n=ASKQ.next.shift();if(n)setTimeout(n,350);else ASKQ.on=false})};if(ASKQ.on)ASKQ.next.push(go);else go()})}
function ask(title,body,yes='OK'){return inTurn(res=>{$('#mYes').hidden=false;$('#mNo').textContent='Cancel';$('#mTitle').textContent=title;$('#mBody').textContent=body;$('#mYes').textContent=yes;$('#modal').hidden=false;const done=v=>{$('#modal').hidden=true;$('#mYes').onclick=$('#mNo').onclick=null;res(v)};$('#mYes').onclick=()=>done(true);$('#mNo').onclick=()=>done(false)})}
function askText(title,label){return inTurn(res=>{$('#mYes').hidden=false;$('#mNo').textContent='Cancel';$('#mTitle').textContent=title;$('#mBody').innerHTML='<label class="hint">'+esc(label)+'<br><input type="text" id="mIn" style="width:100%;margin-top:6px"></label>';$('#mYes').textContent='Add';$('#modal').hidden=false;const i=$('#mIn');i.focus();const done=v=>{$('#modal').hidden=true;res(v)};$('#mYes').onclick=()=>done(i.value.trim());$('#mNo').onclick=()=>done('');i.onkeydown=e=>{if(e.key==='Enter')done(i.value.trim())}})}

/* ---------- script ---------- */
function parseScript(text){
  const scenes=[];let cur=null;
  for(const raw of text.split('\n')){
    const l=raw.trim();if(!l)continue;
    if(l.startsWith('## ')){cur={title:l.slice(3).trim(),lines:[]};scenes.push(cur);continue}
    if(!cur){cur={title:'Scene 1',lines:[]};scenes.push(cur)}
    let s=l,inferred=false;if(s[0]==='?'){inferred=true;s=s.slice(1)}
    const m=s.match(/^([A-Z][A-Z0-9 .'()&-]{0,40}?):\s+(.*)$/);
    if(!m){cur.lines.push({speakers:[],text:s,note:true});continue}
    const name=m[1].trim();
    if(name==='SFX'){cur.lines.push({speakers:[],text:m[2],sfx:true});continue}
    cur.lines.push({speakers:name.split(/\s*&\s*/).map(x=>x.trim()).filter(Boolean),text:m[2],inferred});
  }
  if(!scenes.length)scenes.push({title:'Scene 1',lines:[]});
  return scenes;
}
const sceneChars=sc=>{const o=[];for(const l of sc.lines)for(const s of l.speakers)if(!o.includes(s))o.push(s);return o};

/* ---------- state ---------- */
const S={files:{},story:null,scene:0,playhead:0,pps:40,selClip:null,selTrack:null,cue:0,undo:[],redo:[],stories:{},parsed:{},dirty:false};
const T=new Map(); // takeId -> {data,sr,peaks,buf}
function storyDef(id){return DATA.stories.find(s=>s.id===id)}
function st(){return S.stories[S.story]}
function scenes(){return S.parsed[S.story]}
function sc(){return st().scenes[S.scene]}
function castOf(name){const c=st().cast;if(!c[name]){const used=Object.values(c).map(x=>x.color);let i=0;while(used.includes(i)&&i<PALETTE.length*3)i++;c[name]={color:i,voiceName:'',voiceId:'',stability:0.5,similarity:0.8,style:0,denoise:true,convert:true,notes:''}}return c[name]}
const colorOf=tr=>tr.role==='scratch'?SCRATCH:PALETTE[castOf(tr.name).color%PALETTE.length];
function initStory(id){
  const def=storyDef(id);
  if(!S.stories[id])S.stories[id]={script:def.script,cast:{},scenes:[]};
  const s=S.stories[id];
  S.parsed[id]=parseScript(s.script);
  while(s.scenes.length<S.parsed[id].length)s.scenes.push({tracks:null,clips:[],exports:0});
  S.parsed[id].forEach((p,i)=>ensureTracks(s,i,p));
  castFromTroupe(id);
}
function castFromTroupe(id){
  const def=storyDef(id),s=S.stories[id];if(!def||!s)return;const t=(def.title||'').toLowerCase(),names=[];let n=0;
  for(const p of S.parsed[id])for(const ch of sceneChars(p))if(!names.includes(ch))names.push(ch);
  for(const ch of names){const v=DATA.voices.find(x=>x.id&&(x.role||'').toLowerCase()===ch.toLowerCase()&&(x.project||'').toLowerCase()===t);if(!v)continue;
    let c=s.cast[ch];if(c&&(c.voiceName||c.voiceId))continue;
    if(!c){const used=Object.values(s.cast).map(x=>x.color);let i=0;while(used.includes(i)&&i<PALETTE.length*3)i++;c=s.cast[ch]={color:i,voiceName:'',voiceId:'',stability:0.5,similarity:0.8,style:0,denoise:true,convert:true,notes:''}}
    c.voiceName=v.name;c.voiceId=v.id;n++}
  if(n)setTimeout(()=>{try{markDirty()}catch(e){}},1500);
}
function ensureTracks(s,i,p){
  const scn=s.scenes[i];
  if(!scn.tracks)scn.tracks=[{id:'scratch',name:'Scratch',role:'scratch',muted:false,solo:false,vol:0.8,armed:false}];
  for(const ch of sceneChars(p))if(!scn.tracks.some(t=>t.name===ch))scn.tracks.push({id:uid(),name:ch,role:'char',muted:false,solo:false,vol:1,armed:false});
  if(!scn.tracks.some(t=>t.armed)){const f=scn.tracks.find(t=>t.role==='char')||scn.tracks[0];f.armed=true}
}

/* ---------- storage ---------- */
const DB={db:null,ok:false};
function idbOpen(){return new Promise(res=>{try{const r=indexedDB.open('mp-booth',1);r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('takes'))d.createObjectStore('takes');if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta')};r.onsuccess=()=>{DB.db=r.result;DB.ok=true;res(true)};r.onerror=()=>res(false);r.onblocked=()=>res(false)}catch(e){res(false)}})}
function idbReq(store,mode,fn){if(!DB.ok)return Promise.resolve(undefined);return new Promise(res=>{try{const tx=DB.db.transaction(store,mode);const q=fn(tx.objectStore(store));let v;if(q)q.onsuccess=()=>{v=q.result};tx.oncomplete=()=>res(mode==='readwrite'?true:v);tx.onerror=tx.onabort=()=>res(mode==='readwrite'?false:undefined)}catch(e){res(undefined)}})}
const idbPut=(st_,k,v)=>idbReq(st_,'readwrite',o=>o.put(v,k));
const idbGet=(st_,k)=>idbReq(st_,'readonly',o=>o.get(k));
const idbDel=(st_,k)=>idbReq(st_,'readwrite',o=>o.delete(k));
const idbKeys=st_=>idbReq(st_,'readonly',o=>o.getAllKeys());
let saveT=null;
function setSaved(txt,bad){const e=$('#saved');e.textContent=txt;e.classList.toggle('bad',!!bad)}
function markDirty(){S.dirty=true;S.dseq=(S.dseq||0)+1;clearTimeout(saveT);saveT=setTimeout(saveState,700);if(DB.ok)setSaved('Saving…')}
let saveQ=Promise.resolve();
function saveState(){saveQ=saveQ.then(saveStateNow,saveStateNow);return saveQ}
async function saveStateNow(){const seq0=S.dseq||0;
  if(window.__lvmSecond){setSaved('Open in another tab: this one doesn\'t save',true);return}
  if(!DB.ok){setSaved('Not saving: export before you close',true);return}
  const snap=stateSnap();
  const ok=await idbPut('meta','state',JSON.parse(JSON.stringify(snap)));
  if(!ok){stateRetry();if(FS.state==='ok')try{FS.busy++;await fsWriteState({...snap,savedAt:Date.now()})}catch(e){fsFail(e)}finally{FS.busy--}setSaved(FS.state==='ok'?'In your folder. Chrome didn\'t save: trying again…':svN>2?'Save failed: export now. Still trying…':'Chrome didn\'t save. Trying again…',true);return}
  svN=0;{if((S.dseq||0)===seq0)S.dirty=false;const d=new Date(),tm=d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});setSaved('Saved '+tm);if(FS.state==='ok'){try{FS.busy++;await fsWriteState({...snap,savedAt:Date.now()});try{const csv=takesCsv(),def=storyDef(S.story);FS.csv=FS.csv||{};if(csv&&def&&FS.csv[S.story]!==csv){await fsWrite(def.titleId+'/takes.csv',csv);FS.csv[S.story]=csv}}catch(e){}setSaved('Saved '+tm+' · to your folder ✓')}catch(e){fsFail(e)}finally{FS.busy--}}}
}
function stateSnap(){return{v:1,story:S.story,scene:S.scene,pps:S.pps,stories:S.stories,files:S.files,company:S.company||{voices:[]}}}
async function saveTake(id,data,sr){if(!DB.ok)return false;try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}let ok=await idbPut('takes',id,{sr,data});if(!ok){await idbAgain();ok=await idbPut('takes',id,{sr,data})}if(ok){INIDB.add(id);UNSAVED.delete(id)}else{UNSAVED.add(id);setTimeout(unsavedAgain,1500)}return ok}
const INIDB=new Set(); // takes known to be safe in this browser's storage, so they can leave memory
function trimTakes(keep){if(A.recording||A.saving)return 0;let bytes=0;for(const t of T.values())bytes+=t.data.byteLength;if(bytes<320e6)return 0;let n=0;
  for(const [id,t] of T){if(bytes<200e6)break;if(keep.has(id)||!INIDB.has(id))continue;bytes-=t.data.byteLength;T.delete(id);n++}return n}
async function loadTakes(ids){
  for(const id of ids){if(T.has(id))continue;const r=await idbGet('takes',id);if(r&&r.data){addTake(id,r.data instanceof Float32Array?r.data:new Float32Array(r.data),r.sr);INIDB.add(id)}else await takeFromFolder(id)}
}
function addTake(id,data,sr){T.set(id,{data,sr,peaks:makePeaks(data,sr),buf:null})}
function makePeaks(d,sr){const per=Math.max(1,Math.floor(sr/200)),n=Math.ceil(d.length/per),p=new Float32Array(n*2);for(let i=0;i<n;i++){let mn=0,mx=0;const a=i*per,b=Math.min(d.length,a+per);for(let j=a;j<b;j++){const v=d[j];if(v<mn)mn=v;else if(v>mx)mx=v}p[2*i]=mn;p[2*i+1]=mx}return{p,rate:sr/per,n}}
const takeDur=tk=>tk.data.length/tk.sr;

/* ---------- folder ---------- */
const FS={dir:null,state:'none',busy:0};
const fsSupported=!!window.showDirectoryPicker;
const fsName=()=>FS.dir?FS.dir.name:'';
function fsUi(){if(typeof MX!=='undefined'&&MX.need)setTimeout(()=>MX.need(),0);
  const b=$('#bFolder');
  if(!fsSupported)b.hidden=true;else{b.hidden=FS.state==='ok';b.className='fold '+FS.state;b.textContent=FS.state==='ok'?'Folder: '+fsName():FS.state==='need'?'Allow folder: '+fsName():FS.state==='err'?'Folder unavailable':'Save to folder…';b.title=FS.state==='ok'?'Takes and exports save here. Click for details.':FS.state==='need'?'Chrome needs one click to allow the folder again.':'Save takes and exports straight to a folder'}
  $('#fsTxt').textContent=!fsSupported?"This browser can't write to a folder. Use Chrome or Edge.":FS.state==='ok'?'Saving to "'+fsName()+'". '+Object.keys(S.files).length+' takes written there so far.':FS.state==='need'?'"'+fsName()+'" is chosen. Chrome needs one click to allow it again: press Allow folder at the top.':FS.state==='err'?'Can\'t reach "'+fsName()+'" right now. Is Google Drive running? Voice Magic keeps trying by itself. If the folder moved, choose it again.':'No folder yet. Takes live only in this browser until you export.';
  $('#bRestore').disabled=FS.state!=='ok';$('#bUnpick').disabled=FS.state==='none';$('#bPick').disabled=!fsSupported;
  if(!$('#bExport').disabled||$('#bExport').textContent.startsWith('Export'))$('#bExport').textContent=FS.state==='ok'?'Export this scene to the folder':'Export this scene (.zip)';
  $('#bZip').hidden=FS.state!=='ok';
  renderTakes();
}
async function fsDirAt(path){let d=FS.dir;for(const p of path.split('/').filter(Boolean))d=await d.getDirectoryHandle(p,{create:true});return d}
async function fsWrite(path,data){for(let n=0;;n++)try{const parts=path.split('/'),name=parts.pop(),d=await fsDirAt(parts.join('/')),fh=await d.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(data);await w.close();return}catch(e){if(n||!e||e.name==='NotAllowedError'||e.name==='SecurityError')throw e;await wait_(700)}} /* Drive can hold a file for a moment: it's tried twice before the folder counts as gone */
async function fsReadFile(path){let d=FS.dir;const parts=path.split('/'),name=parts.pop();for(const p of parts.filter(Boolean))d=await d.getDirectoryHandle(p);return(await d.getFileHandle(name)).getFile()}
function fsFail(e){if(FS.state!=='ok')return;FS.state=e&&(e.name==='NotAllowedError'||e.name==='SecurityError')?'need':'err';fsUi();toast("Couldn't write to the folder"+(FS.state==='need'?': Chrome wants permission again. Press Allow folder at the top.':'. Your takes are still saved in Chrome, and Voice Magic keeps trying.'),8000);fsAgain()}
function takePath(storyId,si,trackName,label,at){const def=storyDef(storyId),d=new Date(at||Date.now()),p=n=>String(n).padStart(2,'0');return def.titleId+'/takes/'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+def.titleId+'_s'+p(si+1)+'_'+slug(trackName)+'_'+slug(label)+'_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'.wav'}
async function fsWriteTake(storyId,si,clip){
  if(FS.state!=='ok'||S.files[clip.takeId])return true;
  const tr=S.stories[storyId].scenes[si].tracks.find(t=>t.id===clip.trackId);
  /* Dec 13 2026: after the folder reconnected, the booth wrote all 331 takes again. A take already in the folder is only noted, never rewritten. */
  {const pth=takePath(storyId,si,tr?tr.name:'track',clip.imported?'imported-'+clip.name:clip.name,clip.at);try{const f=await fsReadFile(pth);if(f&&f.size>44){S.files[clip.takeId]=pth;FS.skipped=(FS.skipped||0)+1;return 'have'}}catch(e){}}
  const tk=T.get(clip.takeId);if(!tk)return false;
  const path=takePath(storyId,si,tr?tr.name:'track',clip.imported?'imported-'+clip.name:clip.name,clip.at);
  try{FS.busy++;await fsWrite(path,wav24(tk.data,tk.sr));S.files[clip.takeId]=path;return true}catch(e){fsFail(e);return false}finally{FS.busy--}
}
async function fsBackfill(){
  if(FS.state!=='ok'||FS.filling)return;FS.filling=true;try{await fsBackfill_()}finally{FS.filling=false}}
async function fsBackfill_(){
  if(FS.state!=='ok')return;let n=0;const seen=new Set();
  for(const id in S.stories)for(let si=0;si<S.stories[id].scenes.length;si++)for(const c of S.stories[id].scenes[si].clips){
    if(S.files[c.takeId]||seen.has(c.takeId))continue;seen.add(c.takeId);
    if(!T.has(c.takeId))await loadTakes([c.takeId]);
    const r=await fsWriteTake(id,si,c);if(r===true){n++;setSaved('Writing takes to folder… '+n)}else if(!r&&FS.state!=='ok')return;
  }
  if(n)toast('Wrote '+n+' earlier take'+(n>1?'s':'')+' to "'+fsName()+'".');
  fsUi();markDirty();
}
async function fsSaved(){try{return JSON.parse(await(await fsReadFile('booth-state.json')).text())}catch(e){return null}}
async function fsAfterGrant(){
  const saved=await fsSaved();
  const hasClips=Object.values(S.stories).some(s=>s.scenes.some(x=>x.clips.length));
  if(saved&&saved.stories&&!hasClips&&await ask('Restore from "'+fsName()+'"?','This folder holds booth sessions saved '+(saved.savedAt?new Date(saved.savedAt).toLocaleString():'earlier')+', and the booth is empty here. Load them?','Restore'))return fsRestore(saved);
  await fsBackfill();
  {const ids=sc()?sc().clips.flatMap(c=>c.conv?[c.takeId,c.conv.takeId]:[c.takeId]).filter(i=>!T.has(i)):[];if(ids.length){await loadTakes(ids);bgDirty=true;draw();renderTakes()}}
}
async function readWav(f){
  const b=new Uint8Array(await f.arrayBuffer()),v=new DataView(b.buffer),str=(o,n)=>String.fromCharCode(...b.subarray(o,o+n));
  if(str(0,4)==='RIFF'&&str(8,4)==='WAVE'){let o=12,fm=null;while(o+8<=b.length){const id=str(o,4),sz=v.getUint32(o+4,true);if(id==='fmt ')fm={f:v.getUint16(o+8,true),ch:v.getUint16(o+10,true),sr:v.getUint32(o+12,true),bits:v.getUint16(o+22,true)};else if(id==='data'&&fm&&fm.f===1&&fm.bits===24&&fm.ch===1){const n=Math.floor(Math.min(sz,b.length-o-8)/3),d=new Float32Array(n);let p=o+8;for(let i=0;i<n;i++,p+=3){let x=b[p]|(b[p+1]<<8)|(b[p+2]<<16);if(x&0x800000)x-=0x1000000;d[i]=x/8388608}return{data:d,sr:fm.sr}}o+=8+sz+(sz&1)}}
  await ensureCtx();const ab=await A.ctx.decodeAudioData(b.buffer.slice(0)),n=ab.length,d=new Float32Array(n);for(let ch=0;ch<ab.numberOfChannels;ch++){const x=ab.getChannelData(ch);for(let i=0;i<n;i++)d[i]+=x[i]/ab.numberOfChannels}return{data:d,sr:ab.sampleRate};
}
async function fsRestore(saved){
  if(A.recording)return toast('Stop recording first.');stopPlay();
  const files=saved.files||{};let ok=0,miss=0,i=0;
  for(const [id,path] of Object.entries(files)){i++;setSaved('Restoring take '+i+' of '+Object.keys(files).length+'…');if(T.has(id)){ok++;continue}try{const r=await readWav(await fsReadFile(path));addTake(id,r.data,r.sr);await saveTake(id,r.data,r.sr);ok++}catch(e){miss++}}
  S.stories=saved.stories;S.files=files;S.pps=saved.pps||S.pps;if(saved.company)S.company=saved.company;$('#zoom').value=S.pps;
  for(const s of DATA.stories)initStory(s.id);
  const sid=storyDef(saved.story)?saved.story:DATA.stories[0].id;S.story=sid;await openScene(Math.min(saved.scene||0,scenes().length-1));
  fsUi();toast('Restored '+ok+' take'+(ok===1?'':'s')+(miss?'. '+miss+' are missing from the folder.':'.'),7000);
}
async function fsConnect(h,fromPick){
  if(window.__openedEmpty)return toast('This booth is open empty and saves nothing. Refresh the page to open your sessions, then choose the folder.',9000);
  FS.dir=h;let p='prompt';try{p=await h.queryPermission({mode:'readwrite'})}catch(e){}
  if(p!=='granted'&&fromPick)try{p=await h.requestPermission({mode:'readwrite'})}catch(e){}
  FS.state=p==='granted'?'ok':'need';fsUi();if(FS.state==='ok')await fsAfterGrant();
}

/* ---------- audio ---------- */
const A={ctx:null,master:null,stream:null,src:null,node:null,mode:null,bufs:[],first:null,capture:null,endRes:null,sources:[],gains:{},playing:false,recording:false,t0:0,pos0:0,recTrack:null,spOn:false,spStart:0};
const WORKLET=`class MPRec extends AudioWorkletProcessor{constructor(){super();this.on=false;this.start=0;this.first=true;this.buf=new Float32Array(4096);this.n=0;this.pk=0;this.k=0;this.port.onmessage=e=>{const d=e.data;if(d.cmd==='start'){this.on=true;this.start=d.at;this.first=true;this.n=0}else if(d.cmd==='stop'){if(this.n>0){this.port.postMessage({type:'data',buf:this.buf.slice(0,this.n)});this.n=0}this.on=false;this.port.postMessage({type:'end'})}}}
process(inputs){const ch=inputs[0]&&inputs[0][0];if(!ch)return true;let p=this.pk;for(let i=0;i<ch.length;i++){const a=ch[i]<0?-ch[i]:ch[i];if(a>p)p=a}this.pk=p;if(++this.k>=8){this.port.postMessage({type:'meter',peak:this.pk});this.pk=0;this.k=0}
if(this.on){const t0=currentTime;if(t0+ch.length/sampleRate>this.start){let i0=0;if(this.first){i0=Math.max(0,Math.round((this.start-t0)*sampleRate));this.first=false;this.port.postMessage({type:'first',t:t0+i0/sampleRate})}for(let i=i0;i<ch.length;i++){this.buf[this.n++]=ch[i];if(this.n===4096){this.port.postMessage({type:'data',buf:this.buf});this.buf=new Float32Array(4096);this.n=0}}}}return true}}
registerProcessor('mp-rec',MPRec);`;
async function ensureCtx(){
  if(!A.ctx){const C=window.AudioContext||window.webkitAudioContext;A.ctx=new C({sampleRate:48000,latencyHint:'interactive'});A.master=A.ctx.createGain();A.master.connect(A.ctx.destination);showLatency();soundWatch();await applyOut()}
  if(A.ctx.state!=='running')await A.ctx.resume();return A.ctx;
}
function onRecMsg(d){if(d.type==='meter')meterIn(d.peak);else if(d.type==='first')A.first=d.t;else if(d.type==='data'){if(A.capture)A.bufs.push(d.buf)}else if(d.type==='end'){A.endRes&&A.endRes();A.endRes=null}}
function spProcess(e){const ch=e.inputBuffer.getChannelData(0);let p=0;for(let i=0;i<ch.length;i++){const a=Math.abs(ch[i]);if(a>p)p=a}meterIn(p);if(A.spOn){const t0=A.ctx.currentTime-ch.length/A.ctx.sampleRate;if(t0+ch.length/A.ctx.sampleRate>A.spStart){let i0=0;if(A.first===null){i0=Math.max(0,Math.round((A.spStart-t0)*A.ctx.sampleRate));A.first=t0+i0/A.ctx.sampleRate}A.bufs.push(ch.slice(i0))}}}
function capStart(at){A.bufs=[];A.first=null;if(A.mode==='worklet')A.node.port.postMessage({cmd:'start',at});else{A.spOn=true;A.spStart=at}}
function capStop(){return new Promise(res=>{if(A.mode==='worklet'){A.endRes=res;A.node.port.postMessage({cmd:'stop'});setTimeout(()=>{if(A.endRes===res){A.endRes=null;res()}},1500)}else{A.spOn=false;res()}})}
function capJoin(){const n=A.bufs.reduce((a,b)=>a+b.length,0),o=new Float32Array(n);let k=0;for(const b of A.bufs){o.set(b,k);k+=b.length}A.bufs=[];return o}
/* Dec 12 2026: the mic is remembered. His pick (the Sennheiser) is used every time, found by its id or its name;
   with no pick, a Bluetooth / hands-free mic is never chosen while any other mic is plugged in. */
const BT_MIC=/hands-?free|bluetooth|airpods|\bbuds\b|wh-1000|bose|jabra|beats/i;
function isBtDev(l){return BT_MIC.test(l||'')}
function devName(l){return(l||'').replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i,'').replace(/(^|\()\d+- /,'$1').trim()} /* in another USB socket Windows calls it "2- Sennheiser Profile": the same mic */
function bestMic(devs){const real=devs.filter(d=>d.deviceId&&d.deviceId!=='default'&&d.deviceId!=='communications');
  if(prefs.micDev||prefs.micLabel){const a=real.find(d=>d.deviceId===prefs.micDev)||real.find(d=>prefs.micLabel&&devName(d.label)===devName(prefs.micLabel));if(a)return a}
  return real.find(d=>/sennheiser/i.test(d.label)&&!isBtDev(d.label))||real.find(d=>!isBtDev(d.label))||real[0]||null}
async function openMic(id){if(A.stream)A.stream.getTracks().forEach(t=>t.stop());A.stream=null;
  /* just plugged in, Windows can take a second or two before it lets anyone open it */
  for(let k=0;;k++)try{A.stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:id?{exact:id}:undefined,channelCount:{ideal:1},echoCancellation:false,noiseSuppression:false,autoGainControl:false}});return}
   catch(e){if(k<3&&id&&/NotReadable|Abort/.test(e&&e.name||'')&&performance.now()-(A.plugAt||-1e9)<8000){await new Promise(r=>setTimeout(r,500));continue}throw e}}
/* Dec 15 2026: one at a time. Two presses on the mic button while it was waking up crossed over and broke it */
let micP=null;
async function connectMic(){if(micP){try{await micP}catch(e){}if(A.stream&&A.src&&!micMissing())return true;return connectMic()}
  micP=connectMic_();try{return await micP}finally{micP=null}}
async function connectMic_(){
  await ensureCtx();
  let id=prefs.micDev||'';
  try{try{await openMic(id)}catch(e0){if(id&&/NotFound|Overconstrained/.test(e0&&e0.name||'')){id='';await openMic('')}else throw e0}
    try{const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');const best=bestMic(devs);const now=A.stream.getAudioTracks()[0].getSettings().deviceId;
      if(best&&best.deviceId!==now)await openMic(best.deviceId);
      if(best&&!prefs.micLabel&&/sennheiser/i.test(best.label)&&!isBtDev(best.label)){prefs.micDev=best.deviceId;prefs.micLabel=devName(best.label);savePrefs()} /* his mic, though he never picked it in the list: without this nothing told him when it was missing */
      if(best&&prefs.micDev!==best.deviceId&&devName(best.label)===devName(prefs.micLabel)){prefs.micDev=best.deviceId;savePrefs()}}catch(e1){if(!A.stream)throw e1}}
  catch(e){const n=e&&e.name;if(FRAMED){showFramed();return false}
    toast(n==='NotAllowedError'||n==='SecurityError'?'Chrome blocked the mic. Click the mic icon at the right of the address bar, choose Allow, then press Connect mic again. If it still fails: Windows Settings, Privacy, Microphone, and turn on access for desktop apps.':n==='NotFoundError'||n==='OverconstrainedError'?'No microphone found. Plug it in, or pick another one in the mic list (Setup).':n==='NotReadableError'?'The mic is busy or blocked by Windows. Close other apps using it (dictation, Zoom, Teams), or check Windows Settings, Privacy, Microphone.':"Couldn't open the mic ("+(n||'unknown error')+').',11000);return false}
  if(!A.stream)return false;if(A.src)try{A.src.disconnect()}catch(e){}
  A.src=A.ctx.createMediaStreamSource(A.stream);
  if(!A.node){
    try{try{await A.ctx.audioWorklet.addModule('data:application/javascript;base64,'+btoa(WORKLET))}catch(e1){await A.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([WORKLET],{type:'application/javascript'})))}A.node=new AudioWorkletNode(A.ctx,'mp-rec',{numberOfInputs:1,numberOfOutputs:1,channelCount:1,channelCountMode:'explicit',channelInterpretation:'speakers'});A.node.port.onmessage=e=>onRecMsg(e.data);A.mode='worklet'}
    catch(e){A.node=A.ctx.createScriptProcessor(4096,1,1);A.node.onaudioprocess=spProcess;A.mode='sp'}
    const z=A.ctx.createGain();z.gain.value=0;A.node.connect(z);z.connect(A.ctx.destination);
  }
  if(!A.stream||!A.src)return false; /* he turned it off again while it was waking up */
  A.src.connect(A.node);
  const tr=A.stream.getAudioTracks()[0];const set=tr.getSettings?tr.getSettings():{};
  await fillMics(set.deviceId||id);
  const label=tr.label||'Microphone';
  $('#micInfo').textContent=label+' · '+A.ctx.sampleRate/1000+' kHz'+(A.mode==='sp'?' · basic capture':'');
  $('#bMic').textContent='Turn mic off';$('#bMic').classList.remove('primary');L.offNote='';L.lastAct=performance.now();
  const strm=A.stream;tr.onended=()=>{if(A.stream!==strm)return;if(A.recording)stopRec();micOff('Mic off. It disconnected. Plug it back in and it comes on again by itself.');A.micLost=true};
  if(/bluetooth|airpods|buds|hands-free|headset|wh-1000|bose|jabra/i.test(label)&&!latStored())toast('Bluetooth headset connected. It works: measure its delay once (Setup, Clap test) so overdubs line up. It records at phone quality.',8000);
  showLatency();return true;
}
function micOff(note){
  if(A.recording||A.capture)return;A.micLost=false;
  if(A.stream){A.stream.getTracks().forEach(x=>{x.onended=null;x.stop()});A.stream=null}
  if(A.src){try{A.src.disconnect()}catch(e){}A.src=null}
  meterIn(0);L.offNote=note||'';
  $('#micInfo').textContent='Off';$('#bMic').textContent='Turn mic on';$('#bMic').classList.add('primary');
}
/* meter */
let hold=0,holdT=0,clipped=false;
function meterIn(p){
  const d=dbfs(p),pct=x=>Math.max(0,Math.min(100,(x+60)/60*100));
  $('#mbar').style.width=pct(d)+'%';
  $('#mbar').style.background=d>-6?(d>-1?'var(--red)':'var(--warn)'):'var(--ok)';
  const now=performance.now();if(p>hold||now-holdT>1500){hold=p;holdT=now}
  $('#mhold').style.left='calc('+pct(dbfs(hold))+'% - 1px)';
  $('#mdb').textContent=isFinite(dbfs(hold))?dbfs(hold).toFixed(1):'−∞';
  const live_=A.recording||A.capture;$('#mbar2').style.width=(live_?pct(d):0)+'%';$('#mbar3').style.width=(live_?pct(d):0)+'%';$('#mbar2').style.background=$('#mbar3').style.background=$('#mbar').style.background;
  if(p>=0.989&&!clipped){clipped=true;$('#clipLight').classList.add('hot');$('#clipLight2').classList.add('hot')}
}
$('#zone').style.left=((-12+60)/60*100)+'%';$('#zone').style.width=(6/60*100)+'%';
$('#clipLight').onclick=$('#clipLight2').onclick=()=>{clipped=false;$('#clipLight').classList.remove('hot');$('#clipLight2').classList.remove('hot')};
$('#zone3').style.left=$('#zone').style.left;$('#zone3').style.width=$('#zone').style.width;$('#zone2').style.left=$('#zone').style.left;$('#zone2').style.width=$('#zone').style.width;$('#zone2').style.background='color-mix(in srgb,var(--ok) 22%,transparent)';

/* latency */
function latKey(){const tr=A.stream&&A.stream.getAudioTracks()[0];return((tr&&tr.label)||'default')+(prefs.outDev&&prefs.outLabel?' → '+devName(prefs.outLabel):'')} /* the delay is the mic's and the headphones' together */
/* Dec 18 2026: a read follows the card, not a sound, so the headphones' delay has nothing to do with it. Bluetooth ones are a quarter of a second behind, and that much was taken off the front of a take */
function latRead(){const ms=latMs(),tr=A.stream&&A.stream.getAudioTracks()[0];return isBtDev(tr&&tr.label)?ms:Math.min(ms,60)}
function latMap(){try{return JSON.parse(localStorage.getItem('mpbooth.latency2')||'{}')||{}}catch(e){return{}}}
function latStored(){const v=latMap()[latKey()];return v&&isFinite(v.ms)?v:null}
function latMs(){const v=latStored();if(v)return v.ms;if(!A.ctx)return 0;return Math.round(((A.ctx.baseLatency||0)+(A.ctx.outputLatency||0))*1000+10)}
function showLatency(){const v=latStored(),dev=A.stream?' for '+latKey().replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i,''):'';$('#latTxt').textContent=v?(v.ms.toFixed(1)+' ms'+dev+', '+v.how):(A.ctx?latMs()+' ms'+dev+', browser estimate (measure it)':'not measured');$('#latIn').value=v?v.ms:''}
function setLat(ms,how){const m=latMap();m[latKey()]={ms,how,at:Date.now()};try{localStorage.setItem('mpbooth.latency2',JSON.stringify(m))}catch(e){}showLatency()}
$('#latIn').onchange=e=>{const v=parseFloat(e.target.value);if(isFinite(v)&&v>=0&&v<=500)setLat(v,'set by hand');else showLatency()};
async function measureLatency(mode){const clap=mode==='clap';
  if(A.recording)return;
  if(!A.stream&&!await connectMic())return;
  stopPlay();
  const ok=await ask(clap?'Clap test':'Measure headphone delay',clap?'Headphones on. Eight clicks play. Clap, or say "ta", exactly on clicks 3 to 8, right in time with them.':'Turn the headphones up a little, hold one ear cup right against the mic, and stay quiet. Eight clicks play over about four seconds.','Start');
  if(!ok)return;
  const c=A.ctx,sr=c.sampleRate,N=8,gap=clap?0.6:0.4,lead=0.5;
  const ck=c.createBuffer(1,Math.round(sr*0.004),sr),cd=ck.getChannelData(0);for(let i=0;i<cd.length;i++)cd[i]=Math.sin(2*Math.PI*2000*i/sr)*(1-i/cd.length)*0.9;
  const T0=c.currentTime+0.2,times=[];
  for(let i=0;i<N;i++){const s=c.createBufferSource();s.buffer=ck;s.connect(c.destination);const t=T0+lead+i*gap;s.start(t);times.push(t)}
  A.capture='cal';capStart(T0);$('#bLat').disabled=$('#bClap').disabled=true;$('#latTxt').textContent=clap?'clap on 3 to 8…':'listening…';
  await new Promise(r=>setTimeout(r,(lead+N*gap+0.6)*1000+200));
  await capStop();A.capture=null;$('#bLat').disabled=$('#bClap').disabled=false;
  const d=capJoin(),first=A.first??T0;let mx=0;for(let i=0;i<d.length;i++){const a=Math.abs(d[i]);if(a>mx)mx=a}
  if(mx<0.02){showLatency();toast(clap?"Didn't hear any claps. Clap closer to the mic.":"Didn't hear the clicks. Turn the headphones up and press the cup right against the mic. A headset that cancels the clicks needs the Clap test.",8000);return}
  const thr=mx*0.35,offs=[];
  times.forEach((t,k)=>{if(clap&&k<2)return;const x=Math.round((t-first)*sr),a=Math.max(0,x-(clap?Math.round(0.12*sr):0)),b=Math.min(d.length,x+Math.round((clap?0.5:0.35)*sr));for(let i=a;i<b;i++)if(Math.abs(d[i])>thr){offs.push((i-x)/sr);break}});
  const want=clap?6:8;if(offs.length<want/2+1){showLatency();toast('Only caught '+offs.length+' of '+want+(clap?' claps. Try again, right on the clicks.':' clicks. Try again a bit louder, or use the Clap test.'),8000);return}
  offs.sort((x,y)=>x-y);const med=offs[Math.floor(offs.length/2)],spread=offs[Math.floor(offs.length*0.75)]-offs[Math.floor(offs.length*0.25)];
  if(med<0){showLatency();toast('Those claps came early. Try again, right on the clicks.',7000);return}const ms=Math.round(med*10000)/10;setLat(ms,(clap?'clap test ':'measured ')+new Date().toLocaleDateString());
  toast('Delay for this device: '+ms+' ms ('+offs.length+' of '+want+(clap?' claps':' clicks')+(spread>(clap?0.025:0.004)?', readings varied, measure again to be sure':'')+'). Overdubs are shifted by this much.',7000);
}

/* playback */
function audioBuf(tk){if(!tk.buf){tk.buf=A.ctx.createBuffer(1,tk.data.length,tk.sr);tk.buf.copyToChannel(tk.data,0)}return tk.buf}
function stopSources(){for(const s of A.sources){try{s.stop()}catch(e){}try{s.disconnect()}catch(e){}}A.sources=[];for(const k in A.gains)try{A.gains[k].disconnect()}catch(e){}A.gains={}}
function schedule(pos,when,exclude){
  stopSources();const s=sc(),solo=s.tracks.some(t=>t.solo);
  for(const t of s.tracks){
    if(t.id===exclude)continue;if(solo?!t.solo:t.muted)continue;
    const g=A.ctx.createGain();g.gain.value=t.vol;g.connect(A.master);A.gains[t.id]=g;
    for(const c of s.clips){
      if(c.trackId!==t.id||c.muted)continue;const so=srcOf(c,prefs.hear==='conv'),tk=so.tk;if(!tk)continue;const ci=Math.max(0,c.in-so.base);
      const len=c.out-c.in,end=c.start+len;if(end<=pos)continue;
      const src=A.ctx.createBufferSource();src.buffer=audioBuf(tk);src.connect(g);
      if(c.start>=pos)src.start(when+(c.start-pos),ci,len);else src.start(when,ci+(pos-c.start),end-pos);
      A.sources.push(src);
    }
  }
}
const curPos=()=>A.pos0+(A.ctx.currentTime-A.t0);
function sceneEnd(){let e=0;for(const c of sc().clips)e=Math.max(e,c.start+c.out-c.in);return e}
async function play(){
  if(A.recording)return stopRec();
  stopTake();
  if(A.playing)return stopPlay();
  await ensureCtx();
  const end=sceneEnd();if(end===0){toast('Nothing recorded in this scene yet.');return}
  if(S.playhead>=end-0.05)S.playhead=0;
  const T0=A.ctx.currentTime+0.06;schedule(S.playhead,T0,null);A.t0=T0;A.pos0=S.playhead;A.playing=true;ui();
}
function stopPlay(){if(A.playing&&!A.recording)S.playhead=Math.max(0,curPos());stopSources();A.playing=false;ui()}
function seek(t){S.playhead=Math.max(0,t);if(A.playing&&!A.recording){const T0=A.ctx.currentTime+0.04;schedule(S.playhead,T0,null);A.t0=T0;A.pos0=S.playhead}draw()}

/* record */
function lineFits(l,tr,mode){if(!l||l.note||!tr)return false;if(mode==='scratch'||tr.role==='scratch')return true;return l.speakers.includes(tr.name)}
function findLine(from,dir,tr,mode){const ls=scenes()[S.scene].lines;for(let i=from;i>=0&&i<ls.length;i+=dir)if(lineFits(ls[i],tr,mode))return i;return null}
function recTrackFor(mode){const s=sc();return mode==='scratch'?s.tracks.find(t=>t.role==='scratch'):s.tracks.find(t=>t.armed)}
function curMode(){return['run','scratch','dub','pic'].includes(prefs.mode)?prefs.mode:'line'}
const isScr=(s,c)=>{const tr=s.tracks.find(x=>x.id===c.trackId);return!!tr&&tr.role==='scratch'};
function scriptPos(s,a,skip){let p=0;for(const c of s.clips){if(c===skip||c.muted||c.cue==null||isScr(s,c))continue;const cb=c.cueEnd!=null?c.cueEnd:c.cue;if(cb<a)p=Math.max(p,c.start+c.out-c.in+GAPV())}return p}
/* Dec 12 2026: put right what earlier versions left wrong, quietly, when a scene opens.
   1. A straight read's marks that point at another character's line are re-pointed, in order, at the reader's own lines.
   2. A line recorded inside another voice's straight read (and so laid on top of it) gets its place between its neighbours:
      the read opens up at that line, the line sits after the line before it, and what follows moves later if it must. */
/* true only when this scene can't have places on the picture: no picture, and the place scan has finished and found none */
function placesSettled(s,si){const m=s&&s.mix;if(m&&m.picture||s&&s._places)return false;if(typeof TP==='undefined')return true;
  const def=S.story&&storyDef(S.story);if(!def||!def.titleId)return true;return TP.key===S.story+':'+si&&!TP.noAccess&&!TP.unsure&&!(TP.places&&TP.places.length)}
/* two pieces of one recording, in use next to each other, don't both play the bit between them. It goes to the line whose voice is in it, and the voices stay where they are in the scene */
function apartTakes(s){let n=0;const by={};for(const c of s.clips){if(c.muted||c.cue==null||c.dub||isScr(s,c))continue;(by[c.takeId+'|'+c.trackId]=by[c.takeId+'|'+c.trackId]||[]).push(c)}
  for(const k in by){const cs=by[k].sort((x,y)=>x.cue-y.cue||x.in-y.in);for(let j=1;j<cs.length;j++){const p=cs[j-1],c=cs[j];if(c.cue<=endCue(p)||!(c.in<p.out-0.05&&c.out>p.out+0.3))continue;
    if(c.in<p.in+0.1){c.in=r3(p.out);n++;continue} /* it had grown back over the lines before it (Dec 13): its place in the scene was right, its window wasn't */
    const on=c.in+voiceOf(c).on;if(on<p.out-0.02&&c.in>p.in+voiceOf(p).on+0.15)p.out=r3(Math.max(p.in+0.1,Math.min(p.out,Math.max(c.in,on-0.15))));const d=r3(p.out-c.in);if(d>0){c.in=r3(c.in+d);c.start=r3(c.start+d)}n++}}return n}
function repairScene(s,si){
  const P=scenes()[si];if(!P||!s||!s.clips)return 0;let fixed=0;const nameOf=c=>(s.tracks.find(t=>t.id===c.trackId)||{}).name;
  const speaks=(i,n)=>{const l=P.lines[i];return !!(l&&l.speakers&&l.speakers.includes(n))};
  /* only for reads from before the marks followed the script (Dec 12 2026). On a newer one, a mark on somebody else's line means the line was given to them after he read it, and re-pointing the marks put every word on the wrong line */
  for(const c of s.clips){if(!c.marks||c.marks.length<2||c.cue==null||isScr(s,c)||c.at>=Date.UTC(2026,11,13,8))continue;const n=nameOf(c);if(!n||c.marks.every(m=>speaks(m.i,n)))continue;
    const own=[];const b=c.cueEnd!=null?c.cueEnd:c.cue;for(let i=c.cue;i<=b;i++)if(speaks(i,n))own.push(i);
    const ms=c.marks.slice().sort((x,y)=>x.t-y.t);if(own.length!==ms.length)continue;c.marks=ms.map((m,k)=>({...m,i:own[k]}));fixed++}
  /* 3. Two lines in use never play the same stretch of the same take (a piece of a straight read that grew back over
        the lines before it): the later line starts where the line before it ends. */
  fixed+=apartTakes(s);
  /* Dec 13 2026: rule 2 shuffles lines into script order, so it must never touch a scene that has places on the picture.
     It used to run the moment a scene opened, before the places had loaded, and pushed David's lines 4 and 8 off their places. */
  if(!placesSettled(s,si))return fixed;
  const lineClips=s.clips.filter(c=>!c.muted&&c.cue!=null&&(c.cueEnd==null||c.cueEnd===c.cue)&&!isScr(s,c));
  for(const L of lineClips){const a=L.cue,Ls=L.start,Le=L.start+L.out-L.in,sig0=JSON.stringify(s.clips.map(c=>[+c.start.toFixed(3),+c.in.toFixed(3),+c.out.toFixed(3),!!c.muted])),n0=s.clips.length;
    /* Dec 15 2026: only for a line that sits inside another voice's uncut straight read. It ran for any two voices that overlapped, so one character
       talking over another was pulled apart a few seconds after he placed it, and again every time the scene opened. */
    const over=s.clips.filter(x=>x!==L&&!x.muted&&x.trackId!==L.trackId&&x.cue!=null&&!isScr(s,x)&&x.marks&&x.cue<a&&(x.cueEnd!=null?x.cueEnd:x.cue)>a&&x.start<Le-0.05&&x.start+x.out-x.in>Ls+0.05);if(!over.length)continue;
    for(const x of over.slice()){const xb=x.cueEnd!=null?x.cueEnd:x.cue;if(x.cue<a&&xb>a&&x.marks)carveRun(s,x,a,a,false)}
    const start=scriptPos(s,a,L),end=start+L.out-L.in;L.start=r3(start);
    const later=s.clips.filter(c=>c!==L&&c.cue!=null&&c.cue>a&&!isScr(s,c)),used=later.filter(c=>!c.muted);
    if(used.length){const need=end+GAPV()-Math.min(...used.map(c=>c.start));if(need>0)for(const c of later)c.start=r3(c.start+need)}
    for(const o of s.clips)if(o!==L&&o.muted&&o.trackId===L.trackId&&o.cue===a)o.start=L.start;
    /* Dec 13 2026: count it only if something actually changed, or the check saves and runs again forever */
    if(s.clips.length!==n0||JSON.stringify(s.clips.map(c=>[+c.start.toFixed(3),+c.in.toFixed(3),+c.out.toFixed(3),!!c.muted]))!==sig0)fixed++}
  if(fixed){try{if(typeof DLGBUF!=='undefined')DLGBUF.clear()}catch(e){}markDirty()}
  return fixed}
/* a take whose line came back: between its neighbours, in a scene that may not be the open one */
function placeInScript2(s,c){if(staysPut(s))return;const p=scriptPos(s,c.cue,c),later=s.clips.filter(x=>x!==c&&!x.muted&&x.cue!=null&&x.cue>endCue(c)&&!isScr(s,x)),need=later.length?p+c.out-c.in+GAPV()-Math.min(...later.map(x=>x.start)):0;c.start=r3(p);if(need>0)tailBy(s,endCue(c),need)}
function placeInScript(s,clip){
  /* v28: on a scene with places on the picture, a take goes to its line's place and nothing else moves */
  if(typeof TP!=='undefined'&&TP.places&&TP.places.length&&TP.key===S.story+':'+S.scene){const pl=tpPlace(clip.cue);if(pl){const pic=picOf(),off=pic?pic.offset||0:0;clip.start=r3(pl.start+off);return}
    const prev=s.clips.filter(c=>c!==clip&&!c.muted&&c.cue!=null&&c.cue<clip.cue&&!isScr(s,c)).sort((x,y)=>(y.start+y.out-y.in)-(x.start+x.out-x.in))[0];clip.start=prev?r3(prev.start+prev.out-prev.in+GAPV()):0;return}
  const a=clip.cue,b=clip.cueEnd!=null?clip.cueEnd:clip.cue,start=scriptPos(s,a,clip),end=start+clip.out-clip.in;
  const later=s.clips.filter(c=>c!==clip&&c.cue!=null&&c.cue>b&&!isScr(s,c));
  const used=later.filter(c=>!c.muted);
  if(used.length&&!staysPut(s)){const need=end+GAPV()-Math.min(...used.map(c=>c.start));if(need>0)for(const c of later)c.start+=need}
  clip.start=start;clip.in=0;
}
/* Dec 15 2026: the pauses are his. A retake, a pick-up or another keeper takes the place of the one in use: it starts where that one's voice started, and what follows
   moves by the difference, so the pause before the line and the pause after it stay exactly as they were. Until then a retake went back to the usual gap on both sides
   (his joins were lost), and a shorter one left a hole. On a scene with places on the picture nothing else moves. */
const onPlaces=()=>typeof TP!=='undefined'&&!!(TP.places&&TP.places.length)&&TP.key===S.story+':'+S.scene;
/* a scene whose lines stay put: it has places on the picture, or a picture whose places haven't been looked for yet */
const staysPut=s=>!!s._places||!!(s.mix&&s.mix.picture&&!s._noPlaces);
const endCue=c=>c.cueEnd!=null?c.cueEnd:c.cue;
function inUse(s,tid,a,b){return s.clips.find(x=>!x.muted&&!x.dub&&!x.imported&&x.trackId===tid&&x.cue===a&&endCue(x)===b&&!isScr(s,x))||null}
function tailBy(s,b,d){d=r3(d);if(Math.abs(d)<0.0005||onPlaces()||staysPut(s))return;
  const later=s.clips.filter(x=>x.cue!=null&&x.cue>b&&!isScr(s,x)),used=later.filter(x=>!x.muted);if(!used.length)return;
  const from=Math.min(...used.map(x=>x.start))-0.0005;for(const x of later)x.start=r3(Math.max(0,x.start+d));for(const q of s.mix&&s.mix.cues||[])if(q.line==null&&q.at>=from)freeBy(s,q,d)}
function takeOver(s,c,was){const v0=voiceOf(was),v1=voiceOf(c),end0=was.start+v0.off;c.start=r3(Math.max(0,was.start+v0.on-v1.on));tailBy(s,endCue(c),c.start+v1.off-end0)}
function clipLabel(c){
  if(c.imported||c.cue==null)return c.name;
  const a=c.cue,b=c.cueEnd!=null?c.cueEnd:c.cue,lines=a===b?'Line '+(a+1):'Lines '+(a+1)+'–'+(b+1);
  return(c.mode==='run'?'Run · ':'')+lines+' · take '+(c.takeNo||1);
}
function clipLines(c,tr){if(c.cue==null)return[];const ls=scenes()[S.scene].lines,b=c.cueEnd!=null?c.cueEnd:c.cue,o=[];for(let i=c.cue;i<=b&&i<ls.length;i++)if(i===c.cue||lineFits(ls[i],tr,c.mode||'line'))o.push(i);return o}
/* every line a take says. A line that was given to somebody else after he read it is still in the read */
function saidLines(c,tr){const o=(clipLines(c,tr)||[]).slice();for(const m of c.marks||[])if(!o.includes(m.i))o.push(m.i);if(!o.length&&c.cue!=null)o.push(c.cue);return o}
function doubled(s,tr){const seen={},dup=new Set();for(const c of s.clips){if(c.trackId!==tr.id||c.muted)continue;for(const i of clipLines(c,tr)){const k=seen[i]||(seen[i]=new Set());k.add(c.takeId);if(k.size>1)dup.add(i)}}return[...dup].sort((x,y)=>x-y)}
function migrateClips(){
  const s=st();if(!s)return;
  for(const x of s.scenes)for(const c of x.clips)if(c.words&&c.words.list&&c.words._in==null)c.words._in=c.in; /* word times now say where they were measured from */
  for(const scn of s.scenes){const legacy=scn.clips.filter(c=>c.cue!=null&&c.mode==null&&!c.imported&&/^Take \d+$/.test(c.name||''));if(!legacy.length)continue;
    legacy.sort((x,y)=>(x.at||0)-(y.at||0));const n={};
    for(const c of legacy){const k=c.trackId+'|'+c.cue;n[k]=(n[k]||0)+1;c.mode='line';c.cueEnd=c.cue;c.takeNo=n[k];c.name=clipLabel(c)}}
}
/* the mic is on, it's his, and the sound is running. A second press while it's getting ready is ignored */
async function micReady(){if(A.arming)return false;A.arming=true;try{if(!A.stream&&!await connectMic())return false;if(micMissing()&&await micHere())await connectMic();if(!A.stream)return false;await ensureCtx();if(micTell())return false;micRemind();return!A.recording&&!A.saving}finally{A.arming=false}}
async function startRec(){
  if(A.recording||A.saving)return;
  const mode=curMode(),tr=recTrackFor(mode);
  if(!tr){toast(mode==='scratch'?'This scene has no Scratch track.':'Pick who you\'re recording at the top first.');return}
  if(mode==='pic')return tpGo(true);
  if(!await micReady())return;
  if(A.playing)stopPlay();
  stopTake();
  const cue=findLine(Math.max(0,S.cue),1,tr,mode);
  let T0=A.ctx.currentTime+0.06;A.playIn=null;stopSources();
  if(prefs.playIn!==false&&(mode==='line'||mode==='run')&&cue!=null){const j=prevSpoken(cue,tr.name),la=j!=null?lineAudio(S.scene,j):null;if(la){const t=A.ctx.currentTime+0.05,src=A.ctx.createBufferSource();src.buffer=audioBuf(la.tk);src.connect(A.master);src.start(t,la.a0,la.len);A.sources.push(src);T0=t+la.len+0.2;A.playIn=j}}
  A.recMode=mode;A.recCue=cue;A.marks=cue!=null?[{i:cue,at:T0}]:[];A.recName=tr.name;if(cue!=null)S.cue=cue;L.msg=null;L.lastAct=performance.now();
  A.recTrack=tr.id;A.recPos=S.playhead;A.recT0=T0;A.capture='take';
  capStart(T0);if(mode==='dub')schedule(S.playhead,T0,tr.id);else if(A.playIn==null)stopSources();
  A.t0=T0;A.pos0=S.playhead;A.playing=true;A.recording=true;ui();renderLines();scrollCue();
  VF.used=false;VF.moved=false;if((mode==='run'||mode==='scratch')&&cue!=null&&vfOn())vfStart(cue,tr,mode);
}
function markAt(i,v){
  if(!A.recording)return;const now=A.ctx.currentTime;
  if(now<A.recT0)A.marks=[{i,at:A.recT0}];else A.marks.push(v?{i,at:now,v:1}:{i,at:now});
  A.recCue=i;S.cue=i;renderLines();scrollCue();if(!v)vfJump(i);
}
/* Dec 18 2026: "I hit do it again, it doesn't move me back to 1." Again went to the line he was on, and at the end of a read that's the last one.
   At the end of a straight read, again means the whole read: back to the first line he read. A line he only clicked through on the way isn't where it began */
function readTop(){
  if(!A.recording||A.recCue==null||!(A.recMode==='run'||A.recMode==='scratch')||TP.run)return null;const tr=sc().tracks.find(t=>t.id===A.recTrack);if(findLine(A.recCue+1,1,tr,A.recMode)!=null)return null;
  const M=A.marks||[],on=M.filter((m,k)=>k+1>=M.length||M[k+1].v||M[k+1].at-m.at>=0.5),top=Math.min(...on.map(m=>m.i));return top<A.recCue?top:null}
/* has he read the last line through? The last word was heard, or he has been on it as long as it takes him to say it: measured on 690 of his lines, he never reads a long one faster than a quarter of a second a word.
   When the booth follows his voice and has heard only a part of it, he's given longer */
function readDone(){
  const M=A.marks||[],m=M[M.length-1];if(!m)return false;const l=scenes()[S.scene].lines[A.recCue],n=Math.max(1,vfToks(l&&l.text).length),t=A.ctx.currentTime-m.at;let part=null;
  if(VF.want&&VF.words.length){const at=VF.words.findIndex(w=>w.line===A.recCue);if(at>=0)part=Math.max(0,VF.cur-at+1)/n}
  return part>=1||t>=Math.max(0.35,n*(part==null?0.25:part>=0.6?0.2:0.35))}
function topRec(){const i=readTop();if(i==null)return againRec();if(A.ctx.currentTime<A.recT0)return;markAt(i);toast('From line '+(i+1)+' again. The booth keeps the read you just did.',2500)}
function stepRec(d){
  if(!A.recording)return;if(A.recMode==='line'||A.recMode==='dub'){toast('One line at a time: press R to stop this take.',3000);return}const tr=sc().tracks.find(t=>t.id===A.recTrack);
  const i=findLine((A.recCue!=null?A.recCue:S.cue)+d,d,tr,A.recMode);
  if(i==null){const top=d>0?readTop():null;toast(d>0?'That was the last line for this take in the scene. Press R to stop'+(top!=null?', or ⌫ to read it again from line '+(top+1):'')+'.':'Already at the first line.');return}
  markAt(i);
}
async function stopRec(){
  if(!A.recording)return;if(A.recMode==='punch')return stopPunch();A.recording=false;A.saving=true;const vfUsed=VF.used&&!VF.moved;vfStop();
  const R_story=S.story,R_si=S.scene,R_s=sc();
  const early=A.ctx.currentTime<A.recT0,rm=A.recMode||'line',mode=rm==='dub'?'line':rm,picRec=!!(TP.run&&TP.run.rec),picS0=picRec&&TP.run.placed?TP.run.s0:null;
  try{
  await capStop();A.capture=null;stopSources();A.playing=false;
  const data=capJoin(),sr=A.ctx.sampleRate;
  if(data.length<sr*0.25){S.playhead=A.recPos;A.saving=false;ui();renderLines();flash(early?'Stopped during the count-in.':'Too short to keep.',early?'Nothing was recorded. Press R, wait for the bar to turn red, then read.':'Under a quarter of a second, so nothing was saved.','warn',8000);return}
  const lat=(rm==='dub'?latMs():latRead())/1000,first=A.first??A.recT0;
  let start=A.recPos+(first-A.recT0)-lat,inPt=0;if(start<0){inPt=-start;start=0}
  let pk=0;for(let i=0;i<data.length;i++){const v=Math.abs(data[i]);if(v>pk)pk=v}
  const onset=onsetOf(data,sr);
  const marks=cutMarks(data,sr,(A.marks||[]).map(m=>({i:m.i,t:m.at-first,v:m.v})),i=>(scenes()[R_si].lines[i]||{}).text);
  /* Dec 16 2026: a line he moved on to and never read isn't in the take. It used to be counted, so the line showed as recorded, and reading the lines before it again left this one in use too */
  if((rm==='run'||rm==='scratch'||rm==='line')&&marks.length>1){const e=readEnd(data,sr);if(e>onset+0.3)while(marks.length>1&&Math.max(marks[marks.length-1].t,markIn(marks[marks.length-1])||0)>=e-0.05)marks.pop()}
  let a=null,b=null;for(const m of marks){if(a==null||m.i<a)a=m.i;if(b==null||m.i>b)b=m.i}
  const id=uid();addTake(id,data,sr);
  const passed=new Set(a==null?[]:(A.marks||[]).map(m=>m.i).filter(i=>i>a&&i<b&&!marks.some(q=>q.i===i))); /* Dec 17 2026: he moved past a line without saying it. One take from the first line to the last would claim that line too, so each line he said is its own */
  const seen0={};for(const m of marks)seen0[m.i]=(seen0[m.i]||0)+1;const waited=mode==='run'&&a!=null&&rm==='run'&&!picRec&&!onPlaces()&&!staysPut(R_s)?waitsIn(marks):[]; /* Dec 17 2026: he waited for the card, or lost his place. A wait isn't a pause of his, so it comes out, and the lines are separate takes */
  const split0=a!=null&&(passed.size>0||waited.length>0||marks.some(m=>seen0[m.i]>1));
  setSaved('Saving take…');const ok=split0?true:await saveTake(id,data,sr);
  const s=R_s,tid=A.recTrack,same=s.clips.filter(c=>c.trackId===tid&&!c.imported&&(c.mode||'line')===mode&&c.cue===a),k=Math.max(0,...same.map(c=>c.takeNo||0))+1;
  const R_lay=S.story===R_story?layPairs(s):{};pushUndo();
  const dur=data.length/sr,base={trackId:tid,takeId:id,muted:false,at:Date.now(),mode,takeNo:k,dub:rm==='dub'||undefined,local:!!ok,...micNote(data,sr)};
  const seen={};for(const m of marks)seen[m.i]=(seen[m.i]||0)+1;
  const split=split0,scriptPlace=a!=null&&rm!=='dub';
  const peakOf=(x,y)=>{let p=0;const i0=Math.max(0,Math.floor(x*sr)),i1=Math.min(data.length,Math.ceil(y*sr));for(let i=i0;i<i1;i++){const v=Math.abs(data[i]);if(v>p)p=v}return p};
  const grpName=a!=null?clipLabel({cue:a,cueEnd:b,mode,takeNo:k}):null;
  let parts;
  if(split){
    const ms=marks.slice().sort((x,y)=>x.t-y.t),cuts=ms.map((m,j)=>j===0?(scriptPlace?Math.min(onset,ms.length>1?Math.max(0,ms[1].t-0.3):onset):inPt):Math.max(0,markIn(m))),ends=ms.map((m,j)=>j+1<ms.length?markOut(ms[j+1]):rm==='dub'?dur:readEnd(data,sr,cuts[j])),lastJ={},tryNo={};ms.forEach((m,j)=>{lastJ[m.i]=j});
    parts=ms.map((m,j)=>{const from=cuts[j],to=Math.max(from+0.05,ends[j]);tryNo[m.i]=(tryNo[m.i]||0)+1;
      const c={...base,id:uid(),grp:id,grpName,_g:j?Math.max(0,from-Math.max(cuts[j-1]+0.05,ends[j-1])):0,start:0,in:from,out:to,cue:m.i,cueEnd:m.i,muted:lastJ[m.i]!==j,peak:peakOf(from,to),tryNo:tryNo[m.i],tries:seen[m.i]};
      {const base0=Math.max(0,...s.clips.filter(x=>x.trackId===tid&&!x.imported&&(x.mode||'line')===mode&&x.cue===m.i).map(x=>x.takeNo||0));c.takeNo=base0+tryNo[m.i];c.name=(mode==='run'?'Run · ':'')+'Line '+(m.i+1)+' · take '+c.takeNo}return c}).filter(c=>!c.muted||c.out-c.in>0.1);
    let pj_=0;for(const c of parts){c.at=(c.at||Date.now())+(pj_++);const from0=c.in,d=sliceTake(data,sr,c.in,c.out),nid=uid();addTake(nid,d,sr);c.local=!!(await saveTake(nid,d,sr));c.takeId=nid;c._o=from0;c.out=d.length/sr;c.in=Math.min(onsetOf(d,sr),Math.max(0,c.out-0.3))}
    T.delete(id);if(rm==='run'&&!picRec){const g=waitsOut(parts.slice(1).map(c=>c._g));parts.slice(1).forEach((c,k)=>{c._g=g[k]})}
  }else{
    const clip={...base,id:uid(),start,in:(scriptPlace||picRec)?Math.min(Math.max(inPt,onset),Math.max(0,dur-0.3)):inPt,out:(picRec||rm==='line'||rm==='dub')&&marks.length<2?Math.min(dur,Math.max(Math.min(Math.max(inPt,onset),Math.max(0,dur-0.3))+0.3,voiceEndOf(data,sr))):(rm==='run'||rm==='scratch')?Math.max(Math.min(dur,Math.max(inPt,onset)+0.3),readEnd(data,sr)):dur,peak:pk,cue:a,cueEnd:b,marks:marks.length>1?marks:undefined};
    if(picRec&&!scriptPlace)clip.start=Math.max(0,r3(start+clip.in-inPt));if(picRec&&picS0!=null&&prefs.tpSnap!==false)clip.start=r3(picS0);if(picRec)clip.toPic=true;
    clip.name=a!=null?clipLabel(clip):'Take '+(s.clips.filter(c=>c.trackId===tid&&!c.imported).length+1);
    parts=[clip];
  }
  let kept=parts.filter(c=>!c.muted).sort((x,y)=>x.cue-y.cue||x.in-y.in),keptLen=kept.reduce((x,c)=>x+c.out-c.in,0);
  /* a line take inside a straight read: the read is cut there, so the take sits between its neighbours
     (same character: that line of the read is set aside; another character: the read opens up for the line) */
  const before0=new Set(s.clips);
  /* Dec 16 2026: the same when part of a straight read is read straight through again: the first read keeps only the lines the new one doesn't have. Both used to stay in use, on top of each other */
  const spans=[];if(a!=null)for(let i=a;i<=b;i++){if(passed.has(i))continue;const z=spans[spans.length-1];if(z&&z[1]===i-1)z[1]=i;else spans.push([i,i])} /* a line he passed over keeps the take it has */
  if((mode==='line'||mode==='run')&&a!=null&&rm!=='dub'&&rm!=='scratch')for(const [a,b] of spans)for(const x of s.clips.slice()){if(parts.includes(x)||x.muted||!x.marks||x.cue==null||isScr(s,x)||(mode==='run'&&x.trackId!==tid))continue;const xb=x.cueEnd!=null?x.cueEnd:x.cue;if(xb<a||x.cue>b)continue;if(carveRun(s,x,a,b,x.trackId===tid)||x.trackId!==tid)continue;
    const L=marksOf(x,R_si).filter(m=>m.t<x.out-0.05).map(m=>m.i);if(L.length&&L.every(i=>i>=a&&i<=b)){x.cue=Math.min(...L);x.cueEnd=Math.max(...L)}} /* every line it really has was read again: it's labelled with those, and set aside below */
  /* what these lines had in use until now: one take, or the first and last of several */
  const fresh=c=>!before0.has(c)&&c.muted,useA=scriptPlace&&rm!=='scratch'&&!onPlaces()?s.clips.find(c=>c.trackId===tid&&!c.dub&&!c.imported&&c.cue===a&&(!c.muted||fresh(c))&&!isScr(s,c)&&endCue(c)<=b):null,useB=useA&&(endCue(useA)===b?useA:s.clips.find(c=>c.trackId===tid&&!c.dub&&!c.imported&&c.cue!=null&&endCue(c)===b&&c.cue>=a&&(!c.muted||fresh(c))&&!isScr(s,c)));
  let dropped=0;const timeRule=rm==='dub'||a==null;
  {const cs0=start,ce0=start+dur-inPt;for(const c of s.clips)if(c.trackId===tid&&!c.muted&&((timeRule&&c.start>=cs0-0.05&&c.start+c.out-c.in<=ce0+0.05)||(a!=null&&c.cue!=null&&c.cue>=a&&(c.cueEnd!=null?c.cueEnd:c.cue)<=b&&!(passed.size&&saidLines(c,s.tracks.find(x=>x.id===tid)).every(i=>passed.has(i)))))){c.muted=true;dropped++}
    if(scriptPlace&&rm!=='scratch'){const tr_=s.tracks.find(x=>x.id===tid),mine=new Set(kept.flatMap(c=>saidLines(c,tr_)));for(const c of s.clips)if(c.trackId===tid&&!c.muted&&!c.dub&&!c.imported&&c.cue!=null&&saidLines(c,tr_).some(i=>mine.has(i))){c.muted=true;dropped++}}} /* and whatever else still has one of these lines: no line is in use twice */
  if(!scriptPlace){if(split)for(const c of parts)c.start=start+((c._o!=null?c._o+c.in:c.in)-inPt)}
  else{let p0;if(rm==='scratch')p0=scriptPos(s,a,null);else if(useA&&useB&&kept.length){const f=kept[0];p0=Math.max(0,useA.start+voiceIn(useA).on-voiceIn(f).on)}else{const tmp={cue:a,cueEnd:b,in:0,out:keptLen};placeInScript(s,tmp);p0=tmp.start}
    if(split){let p=p0;const where={};for(const c of kept){if(c!==kept[0]&&rm!=='line')p+=c._g+c.in;c.start=p;where[c.cue]=p;p+=c.out-c.in}for(const c of parts)if(c.muted)c.start=where[c.cue]!=null?where[c.cue]:p0}else parts[0].start=p0;
    for(const c of parts)c.start=r3(c.start);if(useA&&useB&&kept.length&&rm!=='scratch'){const z=kept[kept.length-1];tailBy(s,b,z.start+voiceIn(z).off-(useB.start+voiceIn(useB).off))}}
  for(const c of parts){delete c._o;delete c._g;stampLine(c,R_si);s.clips.push(c)}
  /* a read that runs over another voice's line opens up for it now, inside this one step. It used to happen a moment later, or the next time the scene was opened, and lines moved by themselves */
  const files=parts.slice(); /* the file in his folder keeps the read's own name */
  if((mode==='run'||mode==='line')&&S.story===R_story&&!isScr(s,parts[0])){let n=0;try{n=layFix(s,R_si,R_lay)}catch(e){console.warn('lay',e)}if(n){const now=c=>s.clips.includes(c)?[c]:s.clips.filter(x=>x.carvedFrom===(c.carvedFrom||c.id)&&x.takeId===c.takeId);kept=kept.flatMap(now);parts=parts.flatMap(now)}}
  if(mode!=='scratch'){const tr_=s.tracks.find(x=>x.id===tid);clearPickupLines(R_si,new Set(kept.flatMap(c=>clipLines(c,tr_))))}
  const lead=kept[0]||parts[0];
  S.selClip=lead.id;S.selTrack=tid;S.lastTake=lead.id;S.playhead=Math.max(...parts.map(c=>c.start+c.out-c.in))+0.5;
  if(b!=null&&picRec){S.cue=a}else if(b!=null){const tr=s.tracks.find(x=>x.id===tid);let nx;if(mode==='line'&&!$('#follow').checked){nx=nextSpoken(b+1);if(nx!=null)armFor(nx)}else nx=findLine(b+1,1,tr,mode);S.cue=nx!=null?nx:mode==='line'?b:a} /* the read reached the end: the next one starts where it did */
  markDirty();saveState();ui();renderLines();scrollCue(); /* a take goes into the saved session at once, not after the usual wait: if Chrome dies now, it's there */
  if(FS.state==='ok'){let w=false;for(const c of files)if(await fsWriteTake(R_story,R_si,c))w=true;if(w)markDirty()}
  const msgs=[],flubs=parts.filter(c=>c.muted);
  const lineTakes=(mode==='line'||mode==='dub')&&a!=null?s.clips.filter(c=>c.trackId===tid&&coversLine(c,a)).length:0;
  if((mode==='line'||mode==='dub')&&lineTakes>0){}
  else if(flubs.length){const ls=[...new Set(flubs.map(c=>c.cue+1))];msgs.push('Kept your last try of line'+(ls.length>1?'s ':' ')+ls.join(', ')+'. The earlier '+(flubs.length>1?'tries are':'try is')+' set aside; Use in Takes brings '+(flubs.length>1?'them':'it')+' back.')}
  if(waited.length)msgs.push('The '+waited.map(w=>Math.round(w.air)+'-second wait after line '+(w.i+1)).join(', the ')+(waited.length>1?' are':' is')+' out. Set the gaps in Line timing, on Mix.');
  if(dropped&&mode!=='line'&&lineTakes<2)msgs.push('Your earlier take'+(dropped>1?'s':'')+' of '+(a===b?'this line':'these lines')+' '+(dropped>1?'are':'is')+' set aside as dropped. Press Use in Takes to bring '+(dropped>1?'them':'it')+' back.');
  if(mode!=='line'&&marks.length<2&&dur>20)msgs.push(vfUsed?'The booth couldn\'t follow your voice this time, so the take is filed under line '+(a+1)+' only. If it happens again, press ↓ as you start each new line.':'You didn\'t press ↓ during the take, so it\'s filed under line '+(a+1)+' only. Next time press ↓ as you start each new line, or turn on Follow my voice.');
  {const tr=s.tracks.find(x=>x.id===tid),mine=new Set(kept.flatMap(c=>clipLines(c,tr))),also=s.clips.filter(c=>!parts.includes(c)&&c.trackId===tid&&!c.muted&&clipLines(c,tr).some(i=>mine.has(i)));if(also.length)msgs.push((mine.size>1?'Some of these lines are':'This line is')+' also in '+also.map(c=>'“'+c.name+'”').join(', ')+', still in use. Drop one before you export, or the line goes in twice.')}
  if(!ok&&DB.ok&&!split0)msgs.push(FS.state==='ok'&&S.files[id]?'Chrome didn\'t save that take, so it\'s in your folder only for now. Voice Magic keeps trying.':"Couldn't save the take in Chrome yet. Voice Magic keeps trying: leave it open, or export this scene now.");
  if(msgs.length)toast(msgs.join(' '),9000);
  if(parts.some(c=>c.phone))phoneWarn(parts[0].mic);
  if(!picRec&&prefs.pickAsk!==false&&(mode==='line'||mode==='dub')&&a!=null&&document.body.classList.contains('read')&&lineTakeList(a).filter(c=>c.trackId===tid).length>1)openPick(a,tid);
  }finally{A.saving=false;L.lastAct=performance.now();renderTakes()}
}
function againKey(){if(readTop()!=null&&readDone())topRec();else againRec()}
function againRec(){if(!A.recording||A.recCue==null||A.ctx.currentTime<A.recT0)return;if(TP.run)return toast('Recording to picture: press R to stop, then R again for another take.',3000);if(A.recMode==='punch')return toast('Recording a pick-up. Press R to stop.',2500);markAt(A.recCue);if(A.recMode==='line'||A.recMode==='dub')toast('Take '+rollNo()+' rolling.',1500);else toast('Say it again. The booth keeps your last read.',2500)}
function rollNo(){const i=A.recCue;if(i==null)return 1;const md=A.recMode==='dub'?'line':A.recMode;return sc().clips.filter(c=>c.trackId===A.recTrack&&!c.imported&&c.cue===i&&(c.mode||'line')===md).length+(A.marks||[]).filter(m=>m.i===i).length}

/* ---------- timeline drawing ---------- */
const cv=$('#cv'),lanes=$('#lanes'),bg=document.createElement('canvas');let bgDirty=true;
function totalDur(){return Math.max(sceneEnd()+30,120,(lanes.clientWidth||600)/S.pps)}
function layout(){const w=lanes.clientWidth,h=RULER+sc().tracks.length*ROW,dpr=devicePixelRatio||1;$('#spacer').style.width=Math.ceil(totalDur()*S.pps)+'px';$('#spacer').style.marginTop=-h+'px';for(const c of [cv,bg]){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}cv.style.width=w+'px';cv.style.height=h+'px';bgDirty=true}
const probe=document.createElement('i');probe.style.display='none';document.body.appendChild(probe);const cssCache={};function css(v){if(cssCache[v])return cssCache[v];probe.style.color='var('+v+')';return cssCache[v]=getComputedStyle(probe).color||'#888'}
function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()}
function overlaps(s){const o=[];const by={};for(const c of s.clips)if(!c.muted)(by[c.trackId]=by[c.trackId]||[]).push(c);for(const k in by){const a=by[k].slice().sort((x,y)=>x.start-y.start);for(let i=1;i<a.length;i++){const p=a[i-1],q=a[i],pe=p.start+p.out-p.in;if(q.start<pe-0.02)o.push({trackId:k,from:q.start,to:Math.min(pe,q.start+q.out-q.in)})}}return o}
function drawBg(){
  const dpr=devicePixelRatio||1,g=bg.getContext('2d'),W=bg.width/dpr,H=bg.height/dpr,x0=lanes.scrollLeft,pps=S.pps,s=sc();
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);
  const cLane=css('--lane'),cLane2=css('--lane2'),cLine=css('--line'),cMute=css('--mute'),cInk=css('--ink'),cBg=css('--bg');
  s.tracks.forEach((t,r)=>{g.fillStyle=r%2?cLane2:cLane;g.fillRect(0,RULER+r*ROW,W,ROW);g.fillStyle=cLine;g.fillRect(0,RULER+(r+1)*ROW-1,W,1)});
  g.fillStyle=css('--panel');g.fillRect(0,0,W,RULER);g.fillStyle=cLine;g.fillRect(0,RULER-1,W,1);
  const steps=[0.5,1,2,5,10,15,30,60,120,300];const step=steps.find(v=>v*pps>=70)||600;
  g.font='11px Archivo,system-ui,sans-serif';g.textBaseline='middle';
  for(let t=Math.floor(x0/pps/step)*step;t*pps-x0<W;t+=step){const x=Math.round(t*pps-x0)+0.5;g.fillStyle=cLine;g.fillRect(x,RULER-8,1,8);g.fillRect(x,RULER,1,H-RULER);g.globalAlpha=1;g.fillStyle=cMute;g.fillText(fmtLen(t),x+4,RULER/2)}
  // background grid lines lighter
  const ov=overlaps(s);
  s.tracks.forEach((t,r)=>{
    const y=RULER+r*ROW,col=colorOf(t);
    for(const c of s.clips){
      if(c.trackId!==t.id)continue;const so=srcOf(c,prefs.hear==='conv'),tk=so.tk;
      const cx=c.start*pps-x0,cw=Math.max(2,(c.out-c.in)*pps);if(cx+cw<0||cx>W)continue;
      const sel=c.id===S.selClip;
      g.save();rr(g,cx,y+4,cw,ROW-9,5);g.clip();
      g.fillStyle=c.muted?cBg:col;g.globalAlpha=c.muted?1:0.16;g.fillRect(cx,y+4,cw,ROW-9);g.globalAlpha=1;
      if(c.muted){g.strokeStyle=cLine;g.lineWidth=1;g.beginPath();for(let k=-ROW;k<cw;k+=9){g.moveTo(cx+k,y+ROW);g.lineTo(cx+k+ROW,y)}g.stroke()}
      if(tk){
        const mid=y+4+(ROW-9)/2+6,amp=(ROW-24)/2,pk=tk.peaks,a=Math.max(0,cx),b=Math.min(W,cx+cw);
        g.strokeStyle=c.muted?cMute:col;g.lineWidth=1;g.beginPath();
        for(let px=Math.floor(a);px<b;px++){const t0=(px+x0)/pps-c.start+c.in-so.base,t1=t0+1/pps;let i0=Math.floor(t0*pk.rate),i1=Math.max(i0+1,Math.ceil(t1*pk.rate));i0=Math.max(0,i0);i1=Math.min(pk.n,i1);let mn=0,mx=0;for(let i=i0;i<i1;i++){if(pk.p[2*i]<mn)mn=pk.p[2*i];if(pk.p[2*i+1]>mx)mx=pk.p[2*i+1]}g.moveTo(px+0.5,mid-mx*amp);g.lineTo(px+0.5,mid-mn*amp+1)}
        g.stroke();
      }
      g.fillStyle=c.muted?cMute:cInk;g.font='700 11px Archivo,system-ui,sans-serif';g.textBaseline='top';
      const lab=(c.muted?'dropped · ':'')+c.name+(so.conv?' · '+c.conv.voiceName.split(/ - |,/)[0]:prefs.hear==='conv'&&t.role==='char'&&!c.muted?' · your voice':'')+(c.peak!=null?'  '+(c.peak>=0.989?'CLIPPED':dbfs(c.peak).toFixed(0)+' dB'):'');
      g.fillText(lab,Math.max(cx,0)+6,y+8);
      g.restore();
      g.lineWidth=sel?2:1;g.strokeStyle=sel?cInk:(c.muted?cLine:col);rr(g,cx+0.5,y+4.5,cw-1,ROW-10,5);g.stroke();
      if(sel){g.fillStyle=cInk;g.fillRect(cx,y+ROW/2-10,3,20);g.fillRect(cx+cw-3,y+ROW/2-10,3,20)}
    }
    for(const o of ov)if(o.trackId===t.id){const ox=o.from*pps-x0,ow=(o.to-o.from)*pps;g.fillStyle='#e4002b';g.globalAlpha=0.85;g.fillRect(ox,y+4,ow,4);g.globalAlpha=1}
  });
  bgDirty=false;
}
function draw(){
  if(!S.story||!st())return;
  if(!lanes.clientWidth||!cv.width||!cv.height)return;
  if(bgDirty)drawBg();
  const dpr=devicePixelRatio||1,g=cv.getContext('2d'),W=cv.width/dpr,H=cv.height/dpr;
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,W,H);g.drawImage(bg,0,0,W,H);
  const x=Math.round(S.playhead*S.pps-lanes.scrollLeft)+0.5;
  if(x>=0&&x<=W){g.fillStyle=A.recording?'#e4002b':css('--ink');g.fillRect(x-0.5,0,2,H);g.beginPath();g.moveTo(x-6,0);g.lineTo(x+7,0);g.lineTo(x+0.5,8);g.fill()}
  if(A.recording){const tr=sc().tracks.findIndex(t=>t.id===A.recTrack);if(tr>=0){const st0=A.recPos*S.pps-lanes.scrollLeft;g.fillStyle='#e4002b';g.globalAlpha=0.12;g.fillRect(Math.max(0,st0),RULER+tr*ROW+4,Math.max(0,x-st0),ROW-9);g.globalAlpha=1}}
}
function tick(){
  light();
  if(PB.id&&A.ctx){const f=Math.min(1,(A.ctx.currentTime-PB.t0)/PB.dur);const bar=document.querySelector('.tk[data-id="'+PB.id+'"] .prog i');if(bar)bar.style.width=(Math.max(0,f)*100)+'%'}
  if(A.playing&&A.ctx){
    const p=curPos();
    if(A.recording){S.playhead=Math.max(A.recPos,p);const cd=A.recT0-A.ctx.currentTime;const tc=$('#tc');if(cd>0){tc.textContent=String(Math.ceil(cd));tc.classList.add('count')}else{tc.textContent=fmt(S.playhead);tc.classList.remove('count')}}
    else{S.playhead=p;$('#tc').textContent=fmt(p);if(p>sceneEnd()+0.25&&!TP.run){stopPlay();S.playhead=sceneEnd();if(SP.on&&!SP.busy){SP.busy=true;setTimeout(async()=>{try{if(SP.on)await storyNext()}finally{SP.busy=false}},1200)}}}
    const x=S.playhead*S.pps-lanes.scrollLeft,W=lanes.clientWidth;
    if(x>W-40){lanes.scrollLeft=S.playhead*S.pps-W*0.25;bgDirty=true}
    if(S.playhead*S.pps>parseFloat($('#spacer').style.width)-200)layout();
    draw();
  }
  requestAnimationFrame(tick);
}

/* ---------- interaction ---------- */
let drag=null;
function hit(e){const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;return{x,y,t:(x+lanes.scrollLeft)/S.pps,row:Math.floor((y-RULER)/ROW)}}
function clipAt(tr,x){const s=sc();const cs=s.clips.filter(c=>c.trackId===tr.id);for(let i=cs.length-1;i>=0;i--){const c=cs[i],cx=c.start*S.pps-lanes.scrollLeft,cw=(c.out-c.in)*S.pps;if(x>=cx-4&&x<=cx+cw+4){const edge=(x<cx+7&&cw>16)?'in':(x>cx+cw-7&&cw>16)?'out':null;return{c,edge}}}return null}
cv.addEventListener('pointerdown',e=>{
  if(A.recording)return;
  const h=hit(e),s=sc();cv.setPointerCapture(e.pointerId);
  if(h.y<RULER){drag={type:'seek'};seek(h.t);return}
  const tr=s.tracks[h.row];if(!tr)return;S.selTrack=tr.id;
  const f=clipAt(tr,h.x);
  if(f){S.selClip=f.c.id;drag={type:f.edge||'move',c:f.c,x0:h.x,start:f.c.start,in:f.c.in,out:f.c.out,snap:snapClips(),moved:false}}
  else{S.selClip=null;drag={type:'seek'};seek(h.t)}
  bgDirty=true;renderHeads();draw();
});
cv.addEventListener('pointermove',e=>{
  const h=hit(e);
  if(!drag){let cur='default';if(h.y<RULER)cur='pointer';else{const tr=sc().tracks[h.row];const f=tr&&clipAt(tr,h.x);if(f)cur=f.edge?'ew-resize':'grab'}cv.style.cursor=cur;return}
  if(drag.type==='seek'){seek(h.t);return}
  const dx=(h.x-drag.x0)/S.pps,c=drag.c;if(Math.abs(h.x-drag.x0)>2)drag.moved=true;if(!drag.moved)return;
  const tk=T.get(c.takeId),dur=tk?takeDur(tk):c.out;
  if(drag.type==='move'){c.start=Math.max(0,drag.start+dx);c.hand=true}
  else if(drag.type==='in'){let d=Math.max(dx,-drag.in,-drag.start);d=Math.min(d,drag.out-drag.in-0.05);c.in=drag.in+d;c.start=drag.start+d}
  else if(drag.type==='out')c.out=Math.min(dur,Math.max(drag.in+0.05,drag.out+dx));
  bgDirty=true;draw();
});
cv.addEventListener('pointerup',()=>{if(drag&&drag.moved&&drag.c){S.undo.push(drag.snap);S.redo=[];markDirty();layout();draw()}drag=null});
lanes.addEventListener('scroll',()=>{bgDirty=true;draw()});
new ResizeObserver(()=>{if(S.story&&st()){layout();draw()}}).observe(lanes);

const snapClips=()=>JSON.stringify({clips:sc().clips,pk:(st()&&st().pickups)||[]});
/* Dec 17 2026: an Undo step holds each line whole, so undoing something done before a conversion took the paid conversion with it. The voice a line has now stays, unless the step is
   the conversion itself (o.cv: the lines that were converted again), or only the earlier one covers the line as it's being put back */
function keepVoices(clips,o){const now=new Map(sc().clips.map(c=>[c.id,c])),own=new Set(o.cv||[]),fits=(v,c)=>c.in>=v.cin-0.02&&c.out<=v.cout+0.02;for(const c of clips){const n=now.get(c.id);if(!n||!n.conv||n.takeId!==c.takeId||own.has(c.id))continue;if(c.conv&&fits(c.conv,c)&&!fits(n.conv,c))continue;c.conv=n.conv}return clips}
function restoreSnap(j){const o=JSON.parse(j);keepVoices(Array.isArray(o)?o:o.clips,o);if(o.ties&&sc().mix)for(const [id,was,now] of o.ties){const q=(sc().mix.cues||[]).find(q=>q.id===id);if(q&&tieSame(tieOf(q),now))tieSet(q,was)}if(o.free&&sc().mix)for(const [id,d] of o.free){const q=(sc().mix.cues||[]).find(q=>q.id===id);if(q)q.at=r3(Math.max(0,q.at-d))}if(Array.isArray(o))sc().clips=o;else{sc().clips=o.clips;const s_=st();if(s_)s_.pickups=(s_.pickups||[]).filter(p=>p.si!==S.scene).concat((o.pk||[]).filter(p=>p.si===S.scene))}
  /* Dec 15 2026: Undo after removing a track brought its takes back without the track, where nothing could see them. The track comes back too */
  const s=sc();for(const c of s.clips)if(!s.tracks.some(t=>t.id===c.trackId)){const t=(S.goneTracks||{})[c.trackId];if(!t)continue;const now=s.tracks.find(x=>x.name===t.name&&x.role===t.role);if(now)c.trackId=now.id;else{t.armed=false;s.tracks.push(t)}}
  try{renderListen()}catch(e){}}
function pushUndo(){S.undo.push(snapClips());if(S.undo.length>150)S.undo.shift();S.redo=[]}
/* the snapshot that brings back what is here now, sounds that moved along with the lines included */
function snapBack(j){const o=JSON.parse(j),n=snapClips();if(!o.free&&!o.ties&&!o.cv)return n;const x=JSON.parse(n);if(o.cv)x.cv=o.cv;if(o.free)x.free=o.free.map(([id,d])=>[id,-d]);if(o.ties)x.ties=o.ties.map(([id,a,b])=>[id,b,a]);return JSON.stringify(x)}
function undo(){if(pickOff())return;if(!S.undo.length)return toast('Nothing to undo.',1800);const j=S.undo.pop();S.redo.push(snapBack(j));restoreSnap(j);after()}
function redo(){if(!S.redo.length)return toast('Nothing to redo.',1800);const j=S.redo.pop();S.undo.push(snapBack(j));restoreSnap(j);after()}
function after(){markDirty();layout();ui();renderLines()}
const selClip=()=>sc().clips.find(c=>c.id===S.selClip);
const within=(c,p)=>p>c.start+0.01&&p<c.start+c.out-c.in-0.01;
function split(){
  const s=sc(),p=S.playhead;let c=selClip();
  if(!c||!within(c,p)){const tid=S.selTrack||(s.tracks.find(t=>t.armed)||{}).id;c=s.clips.find(x=>x.trackId===tid&&!x.muted&&within(x,p))||s.clips.find(x=>x.trackId===tid&&within(x,p))}
  if(!c)return toast('Put the playhead over a clip on the selected track, then split.');
  pushUndo();const cut=c.in+(p-c.start);const b={...c,id:uid(),start:p,in:cut,name:c.name.replace(/ [a-z]$/,'')+' '+String.fromCharCode(97+s.clips.filter(x=>x.takeId===c.takeId).length)};c.out=cut;s.clips.push(b);S.selClip=b.id;after();
}
function toggleUse(){const c=selClip();if(!c)return toast('Select a clip first.');pushUndo();c.muted=!c.muted;after()}
function delClip(){const c=selClip();if(!c)return toast('Select a clip first.');pushUndo();sc().clips=sc().clips.filter(x=>x!==c);S.selClip=null;after()}
function nudge(d){const c=selClip();if(!c)return;pushUndo();c.start=Math.max(0,c.start+d);c.hand=true;after()} /* hand: he put it here, so it doesn't go back to its place on the picture by itself. The button still puts it there */

/* ---------- heads, script, ui ---------- */
function renderArm(){const s=sc(),sel=$('#armSel');sel.innerHTML=s.tracks.map(t=>'<option value="'+esc(t.id)+'"'+(t.armed?' selected':'')+'>'+esc(t.name)+'</option>').join('');sel.disabled=A.recording||curMode()==='scratch';sel.title=curMode()==='scratch'?'Scratch reads go on the Scratch track':''}
function renderHeads(){
  const s=sc();renderArm();
  $('#heads').innerHTML='<div class="rul">'+s.tracks.length+' tracks</div>'+s.tracks.map(t=>'<div class="th'+(t.id===S.selTrack?' sel':'')+'" data-id="'+esc(t.id)+'" style="--c:'+colorOf(t)+'"><div class="nm" title="'+esc(t.name)+'">'+esc(t.name)+'</div><div class="ctl"><button class="arm'+(t.armed?' on':'')+'" data-a="arm" title="Arm for recording">R</button><button class="mut'+(t.muted?' on':'')+'" data-a="mute" title="Mute">M</button><button class="sol'+(t.solo?' on':'')+'" data-a="solo" title="Solo">S</button>'+(t.role==='char'?'<button data-a="del" title="Remove track">×</button>':'')+'</div><input type="range" min="0" max="1.25" step="0.05" value="'+t.vol+'" data-a="vol" aria-label="Monitor volume, '+esc(t.name)+'" title="Monitor volume (not in the export)"></div>').join('');
}
$('#heads').addEventListener('click',async e=>{
  const th=e.target.closest('.th');if(!th)return;const s=sc(),t=s.tracks.find(x=>x.id===th.dataset.id);if(!t)return;
  const a=e.target.dataset.a;
  if(a==='arm'){if(A.recording)return;s.tracks.forEach(x=>x.armed=x.id===t.id);if($('#follow').checked)renderLines()}
  else if(a==='mute')t.muted=!t.muted;
  else if(a==='solo')t.solo=!t.solo;
  else if(a==='del'){const n=s.clips.filter(c=>c.trackId===t.id).length;if(!await ask('Remove '+t.name+'?',n?('Its '+n+' clip'+(n>1?'s':'')+' go too. Undo brings everything back.'):'The track has no clips.','Remove'))return;pushUndo();(S.goneTracks=S.goneTracks||{})[t.id]=t;s.tracks=s.tracks.filter(x=>x!==t);s.clips=s.clips.filter(c=>c.trackId!==t.id);if(!s.tracks.some(x=>x.armed)&&s.tracks[0])s.tracks[0].armed=true}
  else if(a==='vol')return;
  S.selTrack=t.id;if(A.playing&&!A.recording&&(a==='mute'||a==='solo'))seek(curPos());markDirty();layout();ui();
});
$('#heads').addEventListener('input',e=>{if(e.target.dataset.a!=='vol')return;const th=e.target.closest('.th'),t=sc().tracks.find(x=>x.id===th.dataset.id);t.vol=+e.target.value;if(A.gains[t.id])A.gains[t.id].gain.value=t.vol;markDirty()});

function lineColor(name){const c=st().cast[name];return c?PALETTE[c.color%PALETTE.length]:'var(--ink)'}
function fmtText(t){return esc(t).replace(/\[([^\]]+)\]/g,'<span class="dir">[$1]</span>')}
function chips(i){
  const s=sc(),l=scenes()[S.scene].lines[i],newest=(x,y)=>(y.at||0)-(x.at||0);
  const cover=s.clips.filter(c=>{if(c.cue==null)return false;const b=c.cueEnd!=null?c.cueEnd:c.cue;if(i<c.cue||i>b)return false;if(c.cue===i)return true;const tr=s.tracks.find(t=>t.id===c.trackId);return!!tr&&(tr.role==='scratch'||(!!l&&l.speakers.includes(tr.name)))});
  const scr=cover.filter(c=>c.trackId==='scratch'||(s.tracks.find(t=>t.id===c.trackId)||{}).role==='scratch'),cs=cover.filter(c=>!scr.includes(c));
  let h='';
  if(cs.length){const all=cs.slice().sort((x,y)=>(x.at||0)-(y.at||0)||(x.takeNo||0)-(y.takeNo||0)||x.in-y.in);h+='<span class="kp">'+all.map((c,n)=>'<span class="kpair'+(c.muted?'':' on')+(c.id===S.heard?' hear':'')+'"><button class="chip" data-take="'+esc(c.id)+'" data-line="'+i+'" title="Play take '+(n+1)+' ('+esc(c.name)+')">▶ '+(all.length>1?'Take '+(n+1):'Take')+'</button><button class="star" data-keep="'+esc(c.id)+'" aria-pressed="'+!c.muted+'" title="'+(c.muted?'Make this the keeper':'The keeper: this take goes to the export and to ElevenLabs')+'">'+(c.muted?'☆':'★')+'</button></span>').join('')+'</span>'}
  if(scr.length){const pick=scr.slice().sort(newest)[0];h+='<button class="chip scr" data-take="'+esc(pick.id)+'" data-line="'+i+'" title="Play this line from the scratch read">▶ scratch</button>'}
  return h;
}
function renderLines(){
  const p=scenes()[S.scene],armed=(sc().tracks.find(t=>t.armed)||{}).name,f=$('#follow').checked;
  $('#lines').innerHTML=p.lines.map((l,i)=>{const who=l.sfx?'SOUND':l.note?'NOTE':l.speakers.join(' & ');const col=l.speakers.length?lineColor(l.speakers[0]):'var(--mute)';const dim=f&&armed&&!l.speakers.includes(armed);return'<div class="ln'+(i===S.cue?' on':'')+(A.recording&&i===A.recCue?' rec':A.recording&&A.marks&&A.marks.some(m=>m.i===i)?' readin':'')+(dim?' dim':'')+(l.sfx?' sfx':'')+'" data-i="'+i+'" role="listitem"><span class="n">'+(i+1)+'</span><span class="who" style="color:'+col+'">'+esc(who)+(l.inferred?'<span class="tag" title="The story doesn\'t name the speaker here. Check it.">check speaker</span>':'')+(isPickup(S.scene,i)?'<span class="tag pk" title="Flagged for a retake">⚑ retake</span>':'')+'</span><span class="t">'+fmtText(l.text)+chips(i)+'</span></div>'}).join('')||'<p class="hint">This scene has no lines.</p>';
  renderNow();if(typeof tpRender==='function')tpRender(false);
}
function fitNow(){
  const n=$('#now'),t=n&&n.querySelector('.tp-cur .txt');if(!t||!document.body.classList.contains('read'))return;
  const hb=(document.querySelector('.topbox')||{getBoundingClientRect:()=>({bottom:0})}).getBoundingClientRect().bottom;
  const dk=[$('#pTl'),document.querySelector('.keystrip')].find(e=>e&&getComputedStyle(e).display!=='none'&&getComputedStyle(e).position==='fixed'&&e.getBoundingClientRect().height>0),dr0=dk?dk.getBoundingClientRect():null,dr=dr0&&dr0.height>0?dr0:null,limit=Math.min(innerHeight,dr&&dr.top<innerHeight?dr.top:innerHeight)-10-Math.min(130,Math.round(innerHeight*0.18));
  const top0=Math.max(hb,n.getBoundingClientRect().top),fits=()=>top0+n.offsetHeight<=limit;
  t.style.maxHeight='none';t.style.overflow='visible';
  const hi=Math.round(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--fs')))||24,lo=14;let fs=hi;
  t.style.fontSize=fs+'px';while(fs>lo&&!fits()){fs-=1;t.style.fontSize=fs+'px'}
  if(!fits()){const over=top0+n.offsetHeight-limit;t.style.maxHeight=Math.max(80,t.offsetHeight-over)+'px';t.style.overflow='auto'}
}
addEventListener('resize',()=>{clearTimeout(fitNow.t);fitNow.t=setTimeout(fitNow,120)});addEventListener('scroll',()=>{clearTimeout(fitNow.t);fitNow.t=setTimeout(fitNow,180)},{passive:true});
function renderNow(){
  const n=$('#now');if(!n||!S.story||!st())return;const ls=scenes()[S.scene].lines,i=S.cue,l=ls[i];
  if(!l){n.innerHTML='<div class="tp-cur"><div class="who">—</div><div class="txt">Pick a line.</div></div>';return}
  const col=x=>x&&x.speakers&&x.speakers.length?lineColor(x.speakers[0]):'var(--mute)',spoken=x=>x&&!x.note&&!x.sfx&&x.speakers&&x.speakers.length;
  let pj=null;for(let j=i-1;j>=0;j--)if(spoken(ls[j])){pj=j;break}
  let nj=null;for(let j=i+1;j<ls.length;j++)if(spoken(ls[j])){nj=j;break}
  if(curMode()==='run'||(A.recording&&A.recMode==='run')){const tr_=A.recording?sc().tracks.find(t=>t.id===A.recTrack):recTrackFor('run'),k=tr_?findLine(i+1,1,tr_,'run'):null;if(k!=null)nj=k}
  const short=(x,m)=>{let t=x.text.replace(/\[[^\]]*\]\s*/g,'').trim();return t.length>m?t.slice(0,m).replace(/\s+\S*$/,'')+'…':t};
  let prev='';
  if(pj!=null){const x=ls[pj],other=!(l.speakers||[]).some(sp=>x.speakers.includes(sp)),has=other&&!!lineAudio(S.scene,pj),on=prefs.playIn!==false;
    prev='<div class="tp-prev" data-go="'+pj+'" title="Go to line '+(pj+1)+' (↑)"><span class="tp-lab">Before</span><span class="tp-n">'+(pj+1)+'</span><b style="color:'+col(x)+'">'+esc(x.speakers.join(' & '))+'</b><span class="tp-t">'+esc(short(x,120))+'</span>'+(other?'<span class="tp-acts">'+(has?'<button data-tp="hear" title="Play line '+(pj+1)+' now">▶ Hear it</button>':'<span class="hint">not recorded yet</span>')+'<button data-tp="playin" aria-pressed="'+on+'" title="Play line '+(pj+1)+' before you record yours">'+(on?'✓ ':'')+'Play it before mine</button></span>':'')+'<button class="tp-go" data-go="'+pj+'" title="Go to line '+(pj+1)+' (↑)">↑ Previous</button></div>'}
  const who=l.sfx?'SOUND':l.note?'NOTE':l.speakers.join(' & ');
  const cur='<div class="tp-cur" style="--c:'+col(l)+'"><div class="who"><span class="tp-n">'+(i+1)+'</span>'+esc(who)+(isPickup(S.scene,i)?' <span class="tag pk">⚑ flagged</span>':'')+'</div><div class="txt">'+fmtText(l.text)+'</div>'+cardTakes(i)+'</div>';
  const nxt=nj!=null?'<div class="tp-next" data-go="'+nj+'" title="Go to line '+(nj+1)+' (↓)"><span class="tp-lab">Next</span><span class="tp-n">'+(nj+1)+'</span><b style="color:'+col(ls[nj])+'">'+esc(ls[nj].speakers.join(' & '))+'</b><span class="tp-t">'+esc(short(ls[nj],120))+'</span><button class="tp-go next" data-go="'+nj+'" title="Go to line '+(nj+1)+' (↓)">Next line ↓</button></div>':'';
  n.innerHTML=prev+cur+nxt;fitNow();try{renderFocus()}catch(e){}
  if(prefs.tscope==='line'&&!A.recording)renderTakes();
}
$('#lines').addEventListener('click',e=>{const st_=e.target.closest('.star');if(st_){const c=sc().clips.find(x=>x.id===st_.dataset.keep);if(c&&!A.recording)keepFor(c);return}const ch=e.target.closest('.chip');if(ch){playTake(ch.dataset.take,ch.dataset.line!=null?+ch.dataset.line:null);return}const d=e.target.closest('.ln');if(!d)return;if(A.recording){if(A.recMode==='line'||A.recMode==='dub'){toast('Recording line '+((A.recCue??0)+1)+'. Press R to stop before you pick another line.',3500);return}markAt(+d.dataset.i);return}S.cue=+d.dataset.i;if(!A.recording){const s=sc(),l=scenes()[S.scene].lines[S.cue];let tr=s.tracks.find(t=>t.armed);if(l&&l.speakers.length&&!(tr&&l.speakers.includes(tr.name))){const nt=s.tracks.find(t=>t.name===l.speakers[0]);if(nt){s.tracks.forEach(t=>t.armed=t===nt);S.selTrack=nt.id;tr=nt;renderHeads();markDirty()}}const ex=tr&&s.clips.filter(c=>c.cue===S.cue&&c.trackId===tr.id&&!c.muted).sort((a,b)=>(b.at||0)-(a.at||0))[0];if(ex){S.playhead=ex.start;ui()}}renderLines()});
function moveCue(d){const ls=scenes()[S.scene].lines,armed=(sc().tracks.find(t=>t.armed)||{}).name,mode=curMode(),f=$('#follow').checked||mode==='run',lineMode=mode==='line'&&!f,spoken=l=>l&&!l.note&&!l.sfx&&l.speakers&&l.speakers.length;let i=S.cue;for(let k=0;k<ls.length;k++){i+=d;if(i<0||i>=ls.length)return;if(lineMode){if(spoken(ls[i]))break;continue}if(!f||!armed||ls[i].speakers.includes(armed))break}S.cue=i;if(lineMode){const before=(sc().tracks.find(t=>t.armed)||{}).id;armFor(i);if((sc().tracks.find(t=>t.armed)||{}).id!==before)markDirty()}renderLines();scrollCue()}
$('#follow').onchange=renderLines;

const PB={id:null,src:null,t0:0,dur:1};
function stopTake(){const was=PB.id;if(PB.src)try{PB.src.stop()}catch(e){}if(PB.srcs)for(const x of PB.srcs)try{x.stop()}catch(e){}PB.id=null;PB.src=null;PB.srcs=null;PB.grp=null;if(was){const b=document.querySelector('.tk[data-id="'+was+'"] .play');if(b)b.textContent='▶'}}
function markSpan(c,i,si){
  if(i==null||!c.marks||!c.marks.length)return null;const ms=marksOf(c,si).slice().sort((x,y)=>x.t-y.t);let k=-1;for(let j=0;j<ms.length;j++)if(ms[j].i===i)k=j;if(k<0)return null;
  return{from:markIn(ms[k]),to:k+1<ms.length?markOut(ms[k+1]):null};
}
async function playTake(id,line){
  if(A.recording)return;await ensureCtx();
  if(PB.id===id&&(line==null||PB.line===line)){stopTake();renderTakes();return}
  stopTake();if(A.playing)stopPlay();
  const f=findClip(id),c=f&&f.c;if(!c)return;if(!T.has(c.takeId))await loadTakes([c.takeId]);if(c.conv&&!T.has(c.conv.takeId))await loadTakes([c.conv.takeId]);const so=srcOf(c,prefs.hear==='conv'),tk=so.tk;if(!tk)return toast('That take\'s audio is missing from this browser.');
  const sp=markSpan(c,line,f.si);let a0=c.in,a1=c.out;if(sp){a0=Math.max(c.in,sp.from);if(sp.to!=null)a1=Math.min(c.out,sp.to)}
  if(line!=null){const t=tidySpan(c,a0,a1);if(t){a0=t.in;a1=t.out}} /* what he hears on a line is what he gets when he stars it */
  const src=A.ctx.createBufferSource();src.buffer=audioBuf(tk);src.connect(A.master);const t0=A.ctx.currentTime+0.03;src.start(t0,Math.max(0,a0-so.base),Math.max(0.05,a1-a0));
  if(line!=null&&S.heard!==id){S.heard=id;document.querySelectorAll('.kpair.hear').forEach(e=>e.classList.remove('hear'));document.querySelectorAll('.kpair .chip[data-take="'+id+'"]').forEach(b=>b.parentNode.classList.add('hear'))}
  PB.id=id;PB.src=src;PB.t0=t0;PB.dur=Math.max(0.05,a1-a0);PB.line=sp?line:null;PB.a0=a0;
  src.onended=()=>{if(PB.src===src){PB.id=null;PB.src=null;PB.line=null;renderTakes()}};
  renderTakes();
}
async function playGroup(grp){
  if(A.recording)return;await ensureCtx();
  if(PB.grp===grp){stopTake();renderTakes();return}
  const parts=sc().clips.filter(c=>c.grp===grp&&!c.muted).sort((x,y)=>x.cue-y.cue||x.in-y.in);if(!parts.length)return;
  stopTake();if(A.playing)stopPlay();
  await loadTakes([...new Set(parts.map(c=>c.takeId))]);const tk=T.get(parts[0].takeId);if(!tk)return toast('That take\'s audio is missing from this browser.');
  let t1=A.ctx.currentTime+0.03;const t0=t1,srcs=[];
  for(const c of parts){const so=srcOf(c,prefs.hear==='conv');const src=A.ctx.createBufferSource();src.buffer=audioBuf(so.tk||tk);src.connect(A.master);src.start(t1,so.tk?Math.max(0,c.in-so.base):c.in,c.out-c.in);t1+=c.out-c.in;srcs.push(src)}
  PB.id=parts[0].id;PB.grp=grp;PB.srcs=srcs;PB.src=null;PB.t0=t0;PB.dur=Math.max(0.05,t1-t0);PB.line=null;
  srcs[srcs.length-1].onended=()=>{if(PB.srcs===srcs){PB.id=null;PB.srcs=null;PB.grp=null;renderTakes()}};
  renderTakes();
}
function timeOf(at){if(!at)return'';const d=new Date(at),td=new Date();const t=d.toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});return d.toDateString()===td.toDateString()?t:d.toLocaleDateString([], {month:'short',day:'numeric'})+' '+t}
function takeRow(c,s,p){
  const tr=s.tracks.find(x=>x.id===c.trackId)||{name:'?',role:'char'},line=c.cue!=null&&p?p.lines[c.cue]:null,len=c.out-c.in,pk=c.peak;
  const lvl=(pk==null?'':pk>=0.989?'<span class="lv bad">clipped</span>':dbfs(pk)<-16?'<span class="lv warn" title="Peaked under −16 dB. Turn the mic up.">quiet</span>':'<span class="lv ok">level ok</span>')+(c.phone?'<span class="lv warn" title="Nothing above 8 kHz, like a phone call'+(c.mic?'. Recorded on '+esc(c.mic):'')+'">phone quality</span>':'');
  const sv=(c.local===false?'<span class="sv bad">not saved in Chrome</span>':'<span class="sv ok">✓ saved</span>')+(S.files[c.takeId]?'<span class="sv ok" title="'+esc(S.files[c.takeId])+'">✓ in folder</span>':'')+(c.conv?'<span class="sv ok" title="Converted to '+esc(c.conv.voiceName)+'">✓ '+esc(c.conv.voiceName.split(/ - |,/)[0])+'</span>':'');
  const fresh=c.id===S.lastTake?'<div class="fresh-row">Just recorded <button data-a="play">▶ Play it</button><button data-a="redo" title="Records it again. Every take is kept.">'+(c.mode==='run'?'● Record this run again':c.mode==='scratch'?'● Read it again':'● Another take')+'</button></div>':'';
  return'<div class="tk'+(c.muted?' dropped':'')+(c.id===S.lastTake?' fresh':'')+(c.id===S.selClip?' sel':'')+'" data-id="'+esc(c.id)+'" style="--c:'+colorOf(tr)+'">'+fresh+'<button class="play" data-a="play" aria-label="Play '+esc(tr.name+' '+c.name)+'">'+(PB.id===c.id?'■':'▶')+'</button><div><div class="t1"><b>'+esc(tr.name)+'</b> · '+esc(c.name)+(c.muted?' · <i>set aside</i>':'')+'</div><div class="t2">'+(line?esc(line.text):'At '+fmt(c.start)+' in the scene')+'</div>'+(c.marks&&c.marks.length>1?'<div class="tl"><span class="lab">Play a line:</span>'+[...new Set(c.marks.map(m=>m.i))].sort((x,y)=>x-y).map(i=>'<button data-a="pline" data-line="'+i+'" title="Play line '+(i+1)+' from this take">'+(i+1)+'</button>').join('')+'</div>':'')+'<div class="t3row"><div class="t3"><span class="len">'+fmt(len)+'</span>'+lvl+sv+'<span class="when">'+esc(timeOf(c.at))+'</span></div><div class="acts">'+(c.muted?'<button data-a="keep" title="Make this the keeper. The other takes of this line are set aside.">☆ Make keeper</button>':'<button data-a="use" class="keeper" title="The keeper: it goes to the export and to ElevenLabs. Click to set it aside.">★ Keeper</button>')+''+(tr.role==='char'&&!c.muted&&!c.dub&&c.marks&&c.marks.length>1?'<button data-a="cutread" title="Every line becomes its own piece, cut at your breaths. The read stays whole here.">✂ Cut into lines</button>':'')+(tr.role==='scratch'&&c.cue!=null&&!c.muted?'<button data-a="promote" class="promote" title="Cut this scratch read at its line marks and make each line the keeper on its character\'s track, at the moment you read it. The scratch read stays.">⇢ Use as keepers</button>':'')+'<button data-a="dl" title="Download this take as a WAV">⤓</button><button data-a="del" title="Delete this take">×</button></div></div><div class="prog"><i></i></div></div></div>';
}
function renderTakes(){
  if(!S.story||!st())return;
  const story=prefs.tscope==='story',lineSc=prefs.tscope==='line';$('#tsLine').classList.toggle('on',lineSc);$('#tsScene').classList.toggle('on',!story&&!lineSc);$('#tsStory').classList.toggle('on',story);
  const newest=(x,y)=>(y.at||0)-(x.at||0)||(x.cue??0)-(y.cue??0)||x.in-y.in,P=scenes();
  const groups=story?st().scenes.map((s,si)=>({s,si,p:P[si],list:s.clips.slice().sort(newest)})).filter(g=>g.p&&g.list.length):[{s:sc(),si:S.scene,p:P[S.scene],list:(lineSc?sc().clips.filter(c=>coversLine(c,S.cue)):sc().clips.slice()).sort(newest)}];
  const n=groups.reduce((x,g)=>x+g.list.length,0);
  $('#takesCount').textContent=story?'· '+n+' in this story':lineSc?'· '+n+' for line '+((S.cue??0)+1):(n?'· '+n+' in ':'· ')+P[S.scene].title;
  const def=storyDef(S.story);
  $('#takesWhere').innerHTML=FS.state==='ok'?'Every take is saved in Chrome and in your folder <b>'+esc(fsName())+'</b>, under <b>'+esc(def.titleId)+'\\takes</b>.':FS.state==='need'?'Saved in Chrome. Your folder <b>'+esc(fsName())+'</b> needs one click: <button class="linkish" data-a="allow">Allow folder</button>':'Saved in Chrome on this computer. <button class="linkish" data-a="pick">Also save each take as a WAV in a folder</button>';
  if(!n){$('#takes').innerHTML='<p class="hint" style="margin:0">'+(story?'No takes in this story yet.':lineSc?'No takes for this line yet. Press <kbd>R</kbd> and read it.':'No takes in this scene yet. Click the line you\'re about to read and press <kbd>R</kbd>. Each take shows up here, ready to play.')+'</p>';return}
  $('#takes').innerHTML=groups.map(g=>(story?'<button class="tgh'+(g.si===S.scene?' cur':'')+'" data-scene="'+g.si+'" title="Open this scene">'+esc(g.p.title)+' <span>· '+g.list.length+' take'+(g.list.length>1?'s':'')+(g.si===S.scene?' · open now':'')+'</span></button>':'')+g.list.map(c=>takeRow(c,g.s,g.p)).join('')).join('');
}
function scrollCue(){const el=$('#lines').querySelector('.ln.on');if(!el)return;if(!document.body.classList.contains('read')){el.scrollIntoView({block:'center',behavior:'smooth'});return}
  const n=$('#now'),hb=($('#topbox')||{offsetHeight:0}).offsetHeight,ch=n&&!n.hidden?n.offsetHeight:0,y=el.getBoundingClientRect().top+scrollY-(hb+ch+8);scrollTo({top:Math.max(0,y),behavior:'smooth'})}
async function dlTake(c,si){if(si==null)si=S.scene;if(!T.has(c.takeId))await loadTakes([c.takeId]);const tk=T.get(c.takeId);if(!tk)return toast('That take\'s audio is missing from this browser.');const a0=Math.round(c.in*tk.sr),a1=Math.round(c.out*tk.sr),tr=st().scenes[si].tracks.find(t=>t.id===c.trackId)||{name:'track'},def=storyDef(S.story);const blob=new Blob([wav24(tk.data.subarray(a0,a1),tk.sr)],{type:'audio/wav'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=today()+'_'+def.titleId+'_s'+String(si+1).padStart(2,'0')+'_'+slug(tr.name)+'_'+slug(c.name)+'.wav';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
$('#pTakes').addEventListener('click',async e=>{
  const b=e.target.closest('[data-a],[data-scene]'),a=b&&b.dataset.a,row=e.target.closest('.tk');
  if(b&&b.dataset.scene!=null){if(!A.recording)openScene(+b.dataset.scene);return}
  if(a==='pick'){$('#bPick').click();return}
  if(a==='allow'){$('#bFolder').click();return}
  if(!row)return;const f=findClip(row.dataset.id);if(!f)return;const c=f.c;
  if(a==='play'){playTake(c.id);return}
  if(a==='pline'){playTake(c.id,+b.dataset.line);return}
  if(a==='dl'){dlTake(c,f.si);return}
  if(A.recording)return;
  if(f.si!==S.scene)await openScene(f.si);
  const s=sc();
  if(a==='use'){pushUndo();c.muted=!c.muted;after();return}
  if(a==='keep'){keepFor(c);return}
  if(a==='promote'){promoteScratch(c);return}
  if(a==='cutread'){cutReads(c);return}
  if(a==='del'){ask('Remove this take from the booth?','“'+c.name+'” leaves the list. Its WAV file stays in your folder, and Ctrl+Z brings it back.','Remove').then(ok=>{if(!ok)return;if(PB.id===c.id)stopTake();pushUndo();s.clips=s.clips.filter(x=>x!==c);if(S.lastTake===c.id)S.lastTake=null;S.selClip=null;after();toast('Take removed. Ctrl+Z brings it back.')});return}
  if(a==='redo'){redoTake(c);return}
  S.selClip=c.id;S.selTrack=c.trackId;S.playhead=c.start;if(c.cue!=null){S.cue=c.cue;renderLines();scrollCue()}ui();
});
function redoTake(c){if(A.recording)return;if(PB.id)stopTake();const s=sc();if(c.mode){prefs.mode=c.mode;savePrefs();$('#modeSel').value=c.mode}if(c.mode!=='scratch')s.tracks.forEach(t=>t.armed=t.id===c.trackId);S.selTrack=c.trackId;S.playhead=c.start;if(c.cue!=null)S.cue=c.cue;renderHeads();renderLines();scrollCue();startRec()}
function renderPickers(){
  $('#storySel').innerHTML=DATA.stories.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===S.story?' selected':'')+'>'+esc(s.title)+'</option>').join('');
  $('#sceneSel').innerHTML=scenes().map((p,i)=>{const s=st().scenes[i],n=s.clips.length;return'<option value="'+i+'"'+(i===S.scene?' selected':'')+'>'+esc(p.title)+(n?' · '+n+' clip'+(n>1?'s':''):'')+'</option>'}).join('');
}
function ui(){
  $('#bPlay').textContent=A.playing&&!A.recording?'Pause':'Play';
  const r=$('#bRec');r.classList.toggle('on',A.recording);r.textContent=A.recording?'■ Stop':(L.recLab||'● Record');
  $('#bPlay').disabled=A.recording;
  if(!A.playing){$('#tc').textContent=fmt(S.playhead);$('#tc').classList.remove('count')}
  $('#tlTitle').textContent=(scenes()[S.scene]||{}).title||'';
  renderHeads();renderPickers();bgDirty=true;draw();renderExport();renderTakes();updateBanner();
}
async function openScene(i){
  if(jobWait())return;if(A.recording)return toast('Stop recording first.');if(A.saving)return toast('One moment: the take is still saving.');
  S.scene=Math.max(0,Math.min(scenes().length-1,i));S.cue=0;stopPlay();S.playhead=0;S.selClip=null;S.lastTake=null;S.cue=0;S.undo=[];S.redo=[];stopTake();
  migrateClips();{const before=snapClips();let n=0;try{n=repairScene(sc(),S.scene)}catch(e){console.warn('repair',e)}if(n){S.undo.push(before);if(typeof healthNote==='function')healthNote('Opening the scene put right '+n+' thing'+(n>1?'s':'')+' left by an earlier version. Undo puts it back.',before)}}const s=sc();S.selTrack=(s.tracks.find(t=>t.armed)||s.tracks[0]).id;
  {const ids=s.clips.flatMap(c=>c.conv?[c.takeId,c.conv.takeId]:[c.takeId]);trimTakes(new Set(ids));await loadTakes(ids)}lanes.scrollLeft=0;layout();renderLines();ui();renderCast();markDirty();
}
async function openStory(id){if(jobWait())return;if(A.recording)return toast('Stop recording first.');if(A.saving)return toast('One moment: the take is still saving.');S.story=id;S.scene=0;S.cue=0;initStory(id);stopPlay();await openScene(0)}
$('#storySel').onchange=e=>openStory(e.target.value);
$('#sceneSel').onchange=e=>openScene(+e.target.value);
$('#scPrev').onclick=()=>openScene(S.scene-1);$('#scNext').onclick=()=>openScene(S.scene+1);

/* script editing */
$('#bEditScript').onclick=()=>{$('#scriptTa').value=st().script;{const f=XS.newer&&XS.newer[S.story],bf=$('#bScriptFolder');if(bf){bf.hidden=!(f&&f!==st().script);bf.onclick=()=>{$('#scriptTa').value=f;toast('The folder\'s version is in the box. Apply keeps your takes on their lines.',6000)}}}$('#lines').hidden=true;$('#now').hidden=true;$('#editBox').hidden=false;$('#bEditScript').disabled=true};
$('#bScriptCancel').onclick=closeEdit;
function closeEdit(){$('#lines').hidden=false;$('#now').hidden=false;$('#editBox').hidden=true;$('#bEditScript').disabled=false}
/* Dec 15 2026: which new line each old line became, worked out over the whole scene at once. Until then each take looked for the nearest line with its words,
   so with two lines that say the same thing ("Yes.") a line added above sent the second one's take to the first. Lines whose words changed are paired by where they sit. */
/* exact: only lines whose words are the same. out, in_: lines that went to another page, and lines that came from one: they aren't a rewording of anything here */
function lineMap(O,N,exact,out,in_){const n=O.length,m=N.length,to=Array(n).fill(null),same=Array(n).fill(false),used=new Set(in_||[]),who=l=>(l.speakers||[]).join('&'),w0=(a,b)=>a.text!==b.text?0:who(a)===who(b)?1:0.9,w=(i,j)=>out&&out.has(i)||in_&&in_.has(j)?0:w0(O[i],N[j]);
  const D=Array.from({length:n+1},()=>new Float64Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){const x=w(i,j);D[i][j]=Math.max(D[i+1][j],D[i][j+1],x?x+D[i+1][j+1]:0)}
  for(let i=0,j=0;i<n&&j<m;){const x=w(i,j);if(x&&D[i][j]===x+D[i+1][j+1]){to[i]=j;same[i]=true;used.add(j);i++;j++}else if(D[i+1][j]>=D[i][j+1])i++;else j++}
  for(let i=0;i<n;i++)if(to[i]==null&&!(out&&out.has(i))){let b=-1;for(let j=0;j<m;j++)if(!used.has(j)&&N[j].text===O[i].text&&(b<0||Math.abs(j-i)<Math.abs(b-i)))b=j;if(b>=0){to[i]=b;same[i]=true;used.add(b)}}
  if(!exact)for(let i=0;i<n;i++)if(to[i]==null){let k=i;while(k<n&&to[k]==null)k++;const a=i?to[i-1]:-1,z=k<n?to[k]:m,free=[],mine=[];for(let j=a+1;j<z;j++)if(!used.has(j))free.push(j);for(let q=i;q<k;q++)if(!(out&&out.has(q)))mine.push(q);if(free.length===mine.length)mine.forEach((q,x)=>{to[q]=free[x];used.add(to[q])});i=k}
  return{to,same}}
/* Dec 12 2026: one routine applies a new script to any story, from the editor or from the folder.
   Takes follow their words to the new line; takes on words that changed stay put and are reported. */
function applyScriptText(id,txt){
  const prev=S.story;S.story=id;let moved=0,lostT=0,aside=0,at_=i=>i;const p=parseScript(txt);
  try{const s=st();
  let was=S.parsed[id]||parseScript(s.script||'');s.scenes.forEach((sc_,i)=>{const P=was[i];if(P)for(const c of sc_.clips){if(c.cue!=null&&P.lines[c.cue])c.lineText=P.lines[c.cue].text; /* Dec 13 2026: always from the script the line numbers belong to. A piece cut from a straight read kept the read's first line, so David's last line turned into line 1 when a line was cut. */if(c.cueEnd!=null&&c.cueEnd!==c.cue&&P.lines[c.cueEnd])c.lineEndText=P.lines[c.cueEnd].text}});
  const lays=new Map();s.scenes.forEach(x=>{for(const [k,v] of Object.entries(layPairs(x)))if(k[0]!=='L')lays.set(k,v)});
  const R=rescene(s,was,p);was=S.parsed[id]=R.was;const cur=prev===id?R.to[S.scene]:null;if(prev===id&&cur!=null&&cur!==S.scene){if(typeof TP!=='undefined'&&TP.key===id+':'+S.scene)TP.key=id+':'+cur;S.scene=cur}
  /* a take none of whose lines survive in the new script is set aside (still in the take list), so the mix never plays words that are gone */
  /* Dec 12 2026: a straight read's line marks follow their words too (they were left on old line numbers, so a line added
     before them put another voice's line on top of the read) */
  const maps=s.scenes.map((x,i)=>was[i]&&p[i]?R.maps[i]||lineMap(was[i].lines,p[i].lines):null);
  s.scenes.forEach((x,i)=>{const M=maps[i];if(M)M.to.forEach((j,k)=>{if(j==null||M.same[k])return;const a=tpNorm(was[i].lines[k].text),b=tpNorm(p[i].lines[j].text);if(a&&b&&a!==b){const t=x._said||(x._said={});t[b]=t[a]||a}})}); /* what a reworded line used to say, so its place on the picture still finds it */
  const sounds=s.scenes.map((x,i)=>{if(!maps[i]||!x.mix||!(x.mix.cues||[]).length)return null;const its=dlgItems(i);return x.mix.cues.filter(c=>c.line!=null).map(c=>({c,t:cueAt(c,its)}))}); /* where every sound is before anything moves */
  /* Dec 15 2026: a line that's gone from the script leaves a straight read too. It stayed in the read's sound, on the end of the line before it */
  const gone=s.scenes.map(()=>[]);s.scenes.forEach((x,i)=>{const M=maps[i];if(!M)return;M.to.forEach((j,k)=>{if(j!=null)return;for(const c of x.clips.slice())if(!c.muted&&c.marks&&c.marks.some(m=>m.i===k)&&c.marks.some(m=>m.i!==k))carveRun(x,c,k,k,true,i);
    for(const c of x.clips)if(c.cue===k&&endCue(c)===k&&!c.dub&&!c.imported&&!isScr(x,c)&&(!c.muted||c.carvedFrom&&!gone[i].includes(c)&&!x.clips.some(y=>!y.muted&&y.cue===k&&endCue(y)===k&&!y.dub&&!y.imported&&!isScr(x,y))&&x.clips.some(y=>!y.muted&&y.carvedFrom===c.carvedFrom)))gone[i].push(c)})}); /* one hole for each line: the take in use, or the piece of the read that stood there. Counting both closed it twice, and the next lines ran into each other */
  p.forEach((q,i)=>{const sc_=s.scenes[i],P=was[i],M=maps[i];if(!sc_||!P)return;for(const c of sc_.clips){if(!c.marks||!c.marks.length)continue;
    const out=[];for(const m of c.marks){if(!P.lines[m.i])out.push(m);else if(M.same[m.i])out.push(M.to[m.i]===m.i?m:{...m,i:M.to[m.i]})}
    c.marks=out.length?out.sort((x,y)=>x.t-y.t):undefined}});
  p.forEach((q,i)=>{const sc_=s.scenes[i],P=was[i];if(!sc_||!P)return;const now=new Set(q.lines.map(l=>l.text));for(const c of sc_.clips){if(c.cue==null||c.muted)continue;const b=c.cueEnd!=null?c.cueEnd:c.cue;let any=false;for(let k=c.cue;k<=b;k++){const l=P.lines[k];if(!l||!l.speakers.length||now.has(l.text)){any=true;break}}if(!any){c.muted=true;c._used=1;aside++}}});
  p.forEach((q,i)=>{const sc_=s.scenes[i],M=maps[i];if(!sc_)return;for(const c of sc_.clips){if(c.cue==null||!c.lineText)continue;
      if(M&&M.to[c.cue]!=null){const a=c.cue,b=c.cueEnd,j=M.to[a];if(j!==a){c.cue=j;if(b!=null)c.cueEnd=b+j-a;delete c.lineId}if(b!=null&&b!==a&&M.same[b]&&M.to[b]>=j)c.cueEnd=M.to[b];if(!M.same[a]){if(!c.muted)lostT++}else if(j!==a)moved++;continue}
      if(M&&c.cueEnd!=null&&c.cueEnd>c.cue){let k=c.cue;while(k<=c.cueEnd&&M.to[k]==null)k++;if(k<=c.cueEnd){const b=c.cueEnd;c.cue=M.to[k];c.lineText=q.lines[c.cue].text;let z=b;while(z>k&&M.to[z]==null)z--;c.cueEnd=Math.max(c.cue,M.to[z]);c.lineEndText=q.lines[c.cueEnd].text;delete c.lineId;moved++;continue}} /* its first line is gone: it belongs to the first one that's left */
      /* Dec 15 2026: none of its lines are in the script any more. Its line number is let go and its words are kept, so it comes back if they do. It used to keep the number, and became a take of whatever line came next */
      if(M&&c.cue<M.to.length&&!c.imported){const was_=c.name;c.lost={text:c.lineText,end:c.cueEnd!=null&&c.cueEnd!==c.cue?c.lineEndText:undefined,cue:c.cue,name:was_,used:!c.muted||c._used?1:undefined};delete c._used;c.cue=null;c.cueEnd=null;c.marks=undefined;delete c.lineId;c.muted=true;c.name=was_+' · its line isn\'t in the script';continue}
      if(q.lines[c.cue]&&q.lines[c.cue].text===c.lineText)continue;
      let best=-1;q.lines.forEach((l,j)=>{if(l.text===c.lineText&&(best<0||Math.abs(j-c.cue)<Math.abs(best-c.cue)))best=j});
      if(best>=0){const d=best-c.cue;c.cue=best;if(c.cueEnd!=null)c.cueEnd+=d;delete c.lineId;moved++}else if(!c.muted)lostT++}});
  p.forEach((q,i)=>{const sc_=s.scenes[i];if(!sc_)return;for(const c of sc_.clips){if(!c.lost||c.cue!=null)continue;const who=(sc_.tracks||[]).find(t=>t.id===c.trackId);let best=-1;q.lines.forEach((l,j)=>{if(l.text===c.lost.text&&(!who||who.role!=='char'||(l.speakers||[]).includes(who.name))&&(best<0||Math.abs(j-c.lost.cue)<Math.abs(best-c.lost.cue)))best=j});if(best<0)continue;
      c.cue=best;c.cueEnd=best;if(c.lost.end){const z=q.lines.findIndex((l,j)=>j>best&&l.text===c.lost.end);if(z>0)c.cueEnd=z}c.lineText=c.lost.text;c.name=c.lost.name;if(c.lost.used&&!sc_.clips.some(y=>y!==c&&!y.muted&&y.trackId===c.trackId&&y.cue!=null&&y.cue<=c.cueEnd&&endCue(y)>=c.cue)){c.muted=false;placeInScript2(sc_,c)}delete c.lost;delete c.lineId}});
  /* v28: a take over several lines (a straight read) keeps its last line too, so a line added in the middle falls inside it */
  p.forEach((q,i)=>{const sc_=s.scenes[i];if(!sc_)return;for(const c of sc_.clips){if(c.cueEnd==null||!c.lineEndText)continue;if(q.lines[c.cueEnd]&&q.lines[c.cueEnd].text===c.lineEndText&&c.cueEnd>=c.cue)continue;
      let best=-1;q.lines.forEach((l,j)=>{if(j>=c.cue&&l.text===c.lineEndText&&(best<0||Math.abs(j-c.cueEnd)<Math.abs(best-c.cueEnd)))best=j});if(best>=0)c.cueEnd=best;else c.cueEnd=Math.min(c.cueEnd,(p[i]?p[i].lines.length:1)-1)}});
  if(s.script!==txt)s.scriptWas=s.script;s.script=txt;S.parsed[id]=p;p.forEach((q,i)=>{const sc_=s.scenes[i];if(sc_)for(const c of sc_.clips)if(c.cue!=null&&!c.lineId&&c.lineText)stampLine(c,i)});
  /* a sound stays with its line, and stays at its moment: if its line is gone, it's tied to whatever is playing there now */
  sounds.forEach((list,i)=>{if(!list)return;const its=dlgItems(i);for(const {c,t} of list){const j=maps[i].to[c.line-1];if(j!=null)c.line=j+1;if(Math.abs(cueAt(c,its)-t)>0.02)anchor(c,t,its)}});
  /* and the hole it would leave is closed: the next line starts where the one that's gone did. A scene with places on the picture stays put */
  gone.forEach((list,i)=>{const x=s.scenes[i];if(!list.length&&!(R.holes[i]||[]).length||staysPut(x)||(S.scene===i&&prev===id&&onPlaces()))return;for(const g of list.filter(c=>c.muted).map(g=>({at:g.start+voiceIn(g).on,mid:g.start+(g.out-g.in)*0.5})).concat(R.holes[i]||[]).sort((a,b)=>b.at-a.at)){const at=g.at,nx=x.clips.filter(c=>!c.muted&&c.cue!=null&&!isScr(x,c)&&c.start>=g.mid).sort((a,b)=>a.start-b.start)[0];if(!nx)continue;
    const d=nx.start+voiceIn(nx).on-at;if(d>0.01)tailBy(x,nx.cue-1,-d)}});
  while(s.scenes.length<p.length)s.scenes.push({tracks:null,clips:[],exports:0});p.forEach((q,i)=>ensureTracks(s,i,q));
  R.incoming.forEach((list,i)=>{if(list.length){comeIn(s,i,list);for(const b of list){moved+=b.clips.filter(c=>!c.muted).length;for(const c of b.clips)stampLine(c,i)}}});
  p.forEach((q,i)=>layFix(s.scenes[i]&&s.scenes[i],i,Object.fromEntries(lays),false));
  /* every plan file in the folder is named by the page's number, so each page that has a new number writes its own */
  if(R.moved)p.forEach((q,i)=>PLANS_DUE.add(id+'|'+i)),clearTimeout(MX.wt),MX.wt=setTimeout(plansOut,900);
  at_=i=>R.to[i]!=null?R.to[i]:Math.min(i,p.length-1);
  }finally{S.story=prev}
  try{markDirty()}catch(e){}
  return {moved,lostT,aside,scenes:p.length,at:at_}}
function scriptToast(title,r,fromFolder){const bits=[];if(fromFolder)bits.push(title+': the new script from the folder is in.');if(r.moved)bits.push(r.moved+' take'+(r.moved>1?'s':'')+' followed '+(r.moved>1?'their lines':'its line')+' to the new place.');if(r.aside)bits.push(r.aside+' take'+(r.aside>1?'s':'')+' of words that are gone '+(r.aside>1?'were':'was')+' set aside.');if(r.lostT>0)bits.push(r.lostT+' take'+(r.lostT>1?'s are':' is')+' on lines whose words changed: check Tracks.');if(bits.length)setTimeout(()=>toast(bits.join(' '),10000),300)}
$('#bScriptApply').onclick=async()=>{
  if(A.recording||A.saving)return toast('Stop recording first.');
  const txt=$('#scriptTa').value;const p=parseScript(txt);const s=st();
  const out=scenesLeaving(s,scenes(),p);
  if(out.length&&!await ask(out.length>1?out.length+' scenes with recordings aren\'t in the new script':'A scene with recordings isn\'t in the new script',out.slice(0,6).map(P=>P.title).join(', ')+'. '+(out.length>1?'They\'re':'It\'s')+' put away whole, and '+(out.length>1?'come':'comes')+' back if you put '+(out.length>1?'them':'it')+' back in the script.','Apply'))return;
  const r=applyScriptText(S.story,txt);S.scene=Math.max(0,Math.min(S.scene,p.length-1));S.cue=0;scriptToast('',r,false);
  closeEdit();openScene(Math.min(S.scene,p.length-1));
};

/* tracks */
$('#bAddTrack').onclick=async()=>{const n=(await askText('Add a character track','Character name, as it appears in the script')).toUpperCase();if(!n)return;const s=sc();if(s.tracks.some(t=>t.name===n))return toast(n+' already has a track.');s.tracks.push({id:uid(),name:n,role:'char',muted:false,solo:false,vol:1,armed:false});castOf(n);markDirty();layout();ui();renderCast()};
$('#bImport').onclick=()=>{if(!S.selTrack)return toast('Select a track first.');$('#fileIn').click()};
$('#fileIn').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;await ensureCtx();try{const ab=await A.ctx.decodeAudioData(await f.arrayBuffer());const n=ab.length,d=new Float32Array(n);for(let ch=0;ch<ab.numberOfChannels;ch++){const x=ab.getChannelData(ch);for(let i=0;i<n;i++)d[i]+=x[i]/ab.numberOfChannels}const id=uid();addTake(id,d,ab.sampleRate);await saveTake(id,d,ab.sampleRate);let pk=0;for(let i=0;i<n;i++){const a=Math.abs(d[i]);if(a>pk)pk=a}pushUndo();sc().clips.push({id:uid(),trackId:S.selTrack,takeId:id,start:S.playhead,in:0,out:n/ab.sampleRate,muted:false,name:f.name.replace(/\.[^.]+$/,''),peak:pk,imported:true,at:Date.now()});after();toast('Imported '+f.name+'.');const ic=sc().clips[sc().clips.length-1];if(FS.state==='ok'&&await fsWriteTake(S.story,S.scene,ic))markDirty()}catch(err){toast("Couldn't read that file as audio.")}};
$('#bClearScene').onclick=async()=>{const s=sc();if(!s.clips.length)return toast('This scene is already empty.');if(!await ask('Clear '+scenes()[S.scene].title+'?','Removes all '+s.clips.length+' clips from this scene. Undo can bring them back until you change scenes.','Clear'))return;pushUndo();s.clips=[];S.selClip=null;after()};

/* ---------- export ---------- */
function stemPlan(){
  const s=sc(),lead=$('#lead').checked?0.4:0,end=sceneEnd(),ov=overlaps(s);
  const rows=s.tracks.filter(t=>s.clips.some(c=>c.trackId===t.id&&!c.muted)).map(t=>{const cs=s.clips.filter(c=>c.trackId===t.id&&!c.muted);return{t,cs,dur:end+lead,ov:ov.filter(o=>o.trackId===t.id).length}});
  return{rows,lead,end};
}
function renderStem(cs,sr,n,lead,conv){const o=new Float32Array(n);for(const c of cs){const so=srcOf(c,!!conv),tk=so.tk;if(!tk)continue;const ratio=tk.sr/sr,i0=Math.round((c.start+lead)*sr),len=Math.round((c.out-c.in)*sr),a=Math.max(0,c.in-so.base)*tk.sr;for(let j=0;j<len&&i0+j<n;j++){const k=Math.floor(a+j*ratio);if(k>=tk.data.length)break;o[i0+j]+=tk.data[k]}}return o}
function wav24(f,sr){const n=f.length,b=new Uint8Array(44+n*3),v=new DataView(b.buffer),w=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};w(0,'RIFF');v.setUint32(4,36+n*3,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*3,true);v.setUint16(32,3,true);v.setUint16(34,24,true);w(36,'data');v.setUint32(40,n*3,true);let o=44;for(let i=0;i<n;i++){let x=f[i];x=x>1?1:x<-1?-1:x;let q=Math.round(x<0?x*8388608:x*8388607);if(q<0)q+=16777216;b[o]=q&255;b[o+1]=(q>>8)&255;b[o+2]=(q>>16)&255;o+=3}return b}
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xFFFFFFFF;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return(c^0xFFFFFFFF)>>>0}
function zip(files){const parts=[],cen=[],enc=new TextEncoder(),d=new Date(),dt=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),dd=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();let off=0;for(const f of files){const nm=enc.encode(f.name),crc=crc32(f.data),h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(8,0,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);h.setUint32(14,crc,true);h.setUint32(18,f.data.length,true);h.setUint32(22,f.data.length,true);h.setUint16(26,nm.length,true);h.setUint16(28,0,true);parts.push(h.buffer,nm,f.data);const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(10,0,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);c.setUint32(16,crc,true);c.setUint32(20,f.data.length,true);c.setUint32(24,f.data.length,true);c.setUint16(28,nm.length,true);c.setUint32(38,0,true);c.setUint32(42,off,true);cen.push(c.buffer,nm);off+=30+nm.length+f.data.length}const cs=cen.reduce((a,b)=>a+b.byteLength,0),e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,files.length,true);e.setUint16(10,files.length,true);e.setUint32(12,cs,true);e.setUint32(16,off,true);return new Blob([...parts,...cen,e.buffer],{type:'application/zip'})}
function names(){const def=storyDef(S.story),s=sc(),v='v'+((s.exports||0)+1),base=today()+'_'+def.titleId+'_s'+String(S.scene+1).padStart(2,'0');return{base,v,stem:t=>base+'_'+slug(t.name)+(useConvExport()&&s.clips.some(c=>c.trackId===t.id&&!c.muted&&c.conv)?'_converted_':'_dry_')+v+'.wav'}}
function renderExport(){
  const{rows,lead,end}=stemPlan(),nm=names(),warn=[];
  if(!rows.length){$('#expTable').innerHTML='<p class="hint">Nothing to export yet. Record a take and it shows up here.</p>';$('#expWarn').innerHTML='';$('#bExport').disabled=true;return}
  $('#bExport').disabled=false;
  $('#expTable').innerHTML='<table><thead><tr><th>Track</th><th>File</th><th>Clips used</th><th>Length</th></tr></thead><tbody>'+rows.map(r=>'<tr><td><span class="dot" style="--c:'+colorOf(r.t)+'"></span>'+esc(r.t.name)+'</td><td style="font-size:12px;overflow-wrap:anywhere">'+esc(nm.stem(r.t))+'</td><td>'+r.cs.length+'</td><td style="white-space:nowrap">'+fmtLen(r.dur)+'</td></tr>').join('')+'</tbody></table>';
  if(end+lead>300)warn.push('Stems run '+fmtLen(end+lead)+'. ElevenLabs takes up to 5:00 per upload, so split this scene or convert it in parts.');
  for(const r of rows){if(r.ov)warn.push(r.t.name+': '+r.ov+' place'+(r.ov>1?'s':'')+' where two used takes overlap (red marks). Drop or trim one.');if(r.cs.some(c=>c.peak>=0.989))warn.push(r.t.name+': a used take clipped.')}
  for(const r of rows){const d=doubled(sc(),r.t);if(d.length)warn.push(r.t.name+': line'+(d.length>1?'s ':' ')+d.map(i=>i+1).join(', ')+(d.length>1?' are':' is')+' in more than one used take, so '+(d.length>1?'they\'d':'it\'d')+' be in the stem twice. Drop one take in Takes.')}
  for(const t of sc().tracks)if(t.role==='char'&&!sc().clips.some(c=>c.trackId===t.id&&!c.muted)&&scenes()[S.scene].lines.some(l=>l.speakers.includes(t.name)))warn.push(t.name+' has lines in this scene and nothing recorded yet.');
  $('#expWarn').innerHTML=warn.map(w=>'<li>'+esc(w)+'</li>').join('');
}
const pct=x=>x!=null?Math.round(x*100)+'%':'—';
function castRow(n){const c=castOf(n);return'| '+n+' | '+(c.voiceName||'—')+' | '+(c.voiceId||'—')+' | '+pct(c.accent>0?c.accent:null)+' | '+pct(c.melody)+' | '+(ownVoice(c)?'own | own | own':c.stability+' | '+c.similarity+' | '+c.style)+' | '+(c.clean?'on':'off')+' | '+(c.convert?'yes':'no, used as recorded')+' |'}
function sheet(rows,nm,lead,files){
  const def=storyDef(S.story),p=scenes()[S.scene],lat=latStored();
  const L=['# '+def.title+': '+p.title,'','Exported '+today()+' '+new Date().toLocaleTimeString()+' from the Lazarus Voice Magic.','',useConvExport()?'- Audio: mono, 48 kHz, 24-bit PCM WAV. Takes that went through ElevenLabs Voice Changer are in their converted voice; everything else is dry.':'- Audio: mono, 48 kHz, 24-bit PCM WAV, dry (no processing).','- Every stem starts at 0:00'+(lead?' with 0.40 s of silence at the head':'')+'. Drop them in at the same point and they line up.','- Headphone delay offset applied to overdubs: '+(lat?lat.ms+' ms ('+lat.how+')':latMs()+' ms (browser estimate, not measured)')+'.','- Every ElevenLabs conversion of these stems gets a row in the AI Log at the moment of spend.','','## Files',''];
  for(const f of files)L.push('- '+f);
  L.push('','## Cast (ElevenLabs Voice Changer)','','| Character | Voice | Voice ID | Accent | Melody | Stability | Similarity | Style | Remove noise | Convert |','|---|---|---|---|---|---|---|---|---|---|');
  for(const r of rows)if(r.t.role==='char')L.push(castRow(r.t.name));
  L.push('','## Takes used','','| Track | Clip | Starts | Length | Peak |','|---|---|---|---|---|');
  for(const r of rows)for(const c of r.cs.slice().sort((a,b)=>a.start-b.start))L.push('| '+r.t.name+' | '+c.name+' | '+fmt(c.start+lead)+' | '+fmt(c.out-c.in)+' | '+(c.peak!=null?dbfs(c.peak).toFixed(1)+' dB':'—')+' |');
  const w=[...$('#expWarn').querySelectorAll('li')].map(x=>x.textContent);if(w.length){L.push('','## Warnings','');for(const x of w)L.push('- '+x)}
  L.push('','## Script','');for(const l of p.lines)L.push((l.sfx?'SFX':l.note?'NOTE':l.speakers.join(' & '))+': '+l.text);
  return L.join('\n')+'\n';
}
function voiceCast(){const def=storyDef(S.story),L=['# voice-cast.md: '+def.title,'','Updated '+today()+' from the Lazarus Voice Magic. Convert every line for one character in one batch, with these settings.','','| Character | Voice | Voice ID | Accent | Melody | Stability | Similarity | Style | Remove noise | Convert | Notes |','|---|---|---|---|---|---|---|---|---|---|---|'];for(const n of Object.keys(st().cast)){const c=st().cast[n];L.push(castRow(n).replace(/ \|$/,' | '+(c.notes||'').replace(/\|/g,'/')+' |'))}return L.join('\n')+'\n'}
async function exportScene(asZip){
  if(A.recording)return toast('Stop recording first.');
  const{rows,lead,end}=stemPlan();if(!rows.length)return;
  $('#bExport').disabled=true;$('#bExport').textContent='Building…';await new Promise(r=>setTimeout(r,30));
  try{
    const sr=48000,n=Math.ceil((end+lead)*sr),nm=names(),files=[],list=[];
    for(const r of rows){const f=renderStem(r.cs,sr,n,lead,useConvExport());let pk=0;for(let i=0;i<n;i++){const a=Math.abs(f[i]);if(a>pk)pk=a}const name=nm.stem(r.t);files.push({name,data:wav24(f,sr)});list.push(name+' (peak '+(pk>0?dbfs(pk).toFixed(1):'−∞')+' dB'+(r.t.role==='scratch'?', reference only':'')+')')}
    const chars=rows.filter(r=>r.t.role==='char');
    if(chars.length>1){const mix=renderStem(chars.flatMap(r=>r.cs),sr,n,lead,useConvExport());const name=nm.base+'_timing-mix_'+nm.v+'.wav';files.push({name,data:wav24(mix,sr)});list.push(name+' (all characters together, timing reference)')}
    const sname=nm.base+'_session-sheet_'+nm.v+'.md';list.push(sname,'voice-cast.md');
    files.push({name:sname,data:new TextEncoder().encode(sheet(rows,nm,lead,list))});
    files.push({name:'voice-cast.md',data:new TextEncoder().encode(voiceCast())});
    if(FS.state==='ok'&&asZip!==true){
      const def=storyDef(S.story),dir=def.titleId+'/exports/'+nm.base+'_'+nm.v+'/';
      try{FS.busy++;for(const f of files)await fsWrite(dir+f.name,f.data);await fsWrite(def.titleId+'/voice-cast.md',files[files.length-1].data);sc().exports=(sc().exports||0)+1;markDirty();toast('Saved '+files.length+' files to '+fsName()+'\\'+dir.replace(/\//g,'\\').replace(/\\$/,'')+'.',8000)}
      catch(e){fsFail(e)}finally{FS.busy--}
    }else{
    const blob=zip(files),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=nm.base+'_stems_'+nm.v+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
    sc().exports=(sc().exports||0)+1;markDirty();toast('Exported '+a.download+' ('+(blob.size/1048576).toFixed(1)+' MB). Save it to Downloads\\MP Inbox.',7000);
    }
  }catch(e){toast('Export failed: '+(e&&e.message||e),7000)}
  fsUi();renderExport();
}
$('#bExport').onclick=()=>exportScene(false);$('#bZip').onclick=()=>exportScene(true);$('#lead').onchange=renderExport;

/* cast */
function acctVoices(){try{return JSON.parse(localStorage.getItem('mpbooth.acctVoices')||'[]')||[]}catch(e){return[]}}
function allVoices(){const out=[],seen=new Set();const add=v=>{if(!v||!v.name)return;const k=(v.id||v.name).toLowerCase();if(seen.has(k))return;seen.add(k);out.push(v)};
  for(const v of ((S.company||{}).voices||[]))add({name:v.name,id:v.voiceId||'',role:'',project:'The company',live:v.live});
  DATA.voices.forEach(add);
  for(const sid in (S.stories||{})){const c=(S.stories[sid]||{}).cast||{};for(const ch in c){const x=c[ch];if(x&&x.voiceName&&x.voiceId)add({name:x.voiceName,id:x.voiceId,role:ch,project:(storyDef(sid)||{}).title||''})}}
  acctVoices().forEach(add);return out}
function renderVoiceList(){const el=$('#voiceList');if(el)el.innerHTML=allVoices().map(v=>'<option value="'+esc(v.name)+'">'+esc(v.role?(v.role+' · '+v.project):(v.project||'Your ElevenLabs voices'))+'</option>').join('')}
async function loadAcctVoices(){if(!xiKey())return;try{const j=await(await xi('/v1/voices')).json();const list=(j.voices||[]).map(v=>({name:v.name,id:v.voice_id,role:'',project:'Your ElevenLabs voices'}));try{localStorage.setItem('mpbooth.acctVoices',JSON.stringify(list))}catch(e){}renderVoiceList()}catch(e){}}
renderVoiceList();setTimeout(loadAcctVoices,1500);
function renderCast(){
  renderVoiceList();
  const names_=[];for(const p of scenes())for(const n of sceneChars(p))if(!names_.includes(n))names_.push(n);for(const n of Object.keys(st().cast))if(!names_.includes(n))names_.push(n);
  $('#castTable').innerHTML='<thead><tr><th>Character</th><th>Voice</th><th>Voice ID</th><th></th><th title="How much of the voice\'s own accent comes through, 0 to 100%">Accent %</th><th title="How much of the voice\'s own tune comes through, 0 to 100%">Melody %</th><th title="Empty: the voice\'s own settings, the same as on ElevenLabs\' site">Stability</th><th title="Empty: the voice\'s own settings, the same as on ElevenLabs\' site">Similarity</th><th title="Empty: the voice\'s own settings, the same as on ElevenLabs\' site">Style</th><th title="Cleans your read before it\'s converted. It thins the voice, so it\'s off unless you tick it">Noise</th><th>Convert</th><th>Notes</th></tr></thead><tbody>'+names_.map(n=>{const c=castOf(n);return'<tr data-n="'+esc(n)+'"><td style="white-space:nowrap"><span class="dot" style="--c:'+PALETTE[c.color%PALETTE.length]+'"></span><b>'+esc(n)+'</b></td><td><input type="text" data-k="voiceName" list="voiceList" value="'+esc(c.voiceName)+'" placeholder="pick or type"></td><td><input type="text" data-k="voiceId" value="'+esc(c.voiceId)+'" placeholder="found when you convert"></td><td><button data-hear title="Hear a sample of this voice">▶</button></td>'+['accent','melody'].map(k=>'<td><input type="number" data-pct data-k="'+k+'" min="0" max="100" step="5" placeholder="—" aria-label="'+(k==='accent'?'Accent':'Melody')+', percent" value="'+(c[k]!=null&&(k==='melody'||c[k]>0)?Math.round(c[k]*100):'')+'"></td>').join('')+['stability','similarity','style'].map(k=>'<td><input type="number" data-set data-k="'+k+'" min="0" max="1" step="0.01" placeholder="own" aria-label="'+k[0].toUpperCase()+k.slice(1)+', empty for the voice\'s own" value="'+(ownVoice(c)?'':c[k])+'"></td>').join('')+'<td><input type="checkbox" data-k="clean"'+(c.clean?' checked':'')+' aria-label="Remove background noise" title="Off, the way ElevenLabs does it directly"></td><td><input type="checkbox" data-k="convert"'+(c.convert?' checked':'')+' aria-label="Convert with ElevenLabs"></td><td><input type="text" data-k="notes" value="'+esc(c.notes)+'"></td></tr>'}).join('')+'</tbody>';
}
$('#castTable').addEventListener('change',e=>{const tr=e.target.closest('tr');if(!tr||!e.target.dataset.k)return;const c=castOf(tr.dataset.n),k=e.target.dataset.k;
  if(e.target.type==='checkbox')c[k]=e.target.checked;else if(e.target.dataset.pct!=null){const v=parseFloat(e.target.value);if(isFinite(v)&&(v>0||k!=='accent')){c[k]=Math.round(Math.max(0,Math.min(100,v)))/100;e.target.value=Math.round(c[k]*100)}else{delete c[k];e.target.value=''}}else if(e.target.type==='number'){const v=parseFloat(e.target.value);if(isFinite(v)){c[k]=Math.max(0,Math.min(1,v));c.tuned=true}else{delete c.tuned;Object.assign(c,{stability:0.5,similarity:0.8,style:0})}for(const x of tr.querySelectorAll('input[data-set]'))x.value=ownVoice(c)?'':c[x.dataset.k]} /* ElevenLabs takes the three together: set one and all three are yours, empty one and all three are the voice's own */else c[k]=e.target.value.trim();
  if(k==='voiceName'){const v=allVoices().find(x=>x.name.toLowerCase()===c.voiceName.toLowerCase());if(v){c.voiceId=v.id;tr.querySelector('[data-k=voiceId]').value=v.id;const cb=tr.querySelector('[data-k=convert]');c.convert=!v.live;if(cb)cb.checked=c.convert}}
  markDirty();
});

/* storage tab */
async function renderStore(){let t='Saving in this browser: '+(DB.ok?'yes':'no, export before you close')+'. ';try{const e=await navigator.storage.estimate();t+='Using '+(e.usage/1048576).toFixed(0)+' MB of about '+(e.quota/1073741824).toFixed(0)+' GB available.'}catch(e){}const k=await idbKeys('takes');if(k)t+=' '+k.length+' takes stored.';$('#storeTxt').textContent=t}
$('#bClean').onclick=async()=>{const used=new Set();const useClip=c=>{if(!c)return;used.add(c.takeId);if(c.conv&&c.conv.takeId)used.add(c.conv.takeId)};for(const id in S.stories){const st_=S.stories[id];if(st_.roomTone&&st_.roomTone.takeId)used.add(st_.roomTone.takeId);for(const s of st_.scenes)for(const c of s.clips)useClip(c)}for(const u of S.undo.concat(S.redo)){let o;try{o=JSON.parse(u)}catch(e){continue}for(const c of(Array.isArray(o)?o:(o&&o.clips)||[]))useClip(c)}const keys=(await idbKeys('takes'))||[];const gone=keys.filter(k=>!used.has(k));if(!gone.length)return toast('Every stored take is in use.');if(!await ask('Remove '+gone.length+' unused take'+(gone.length>1?'s':'')+'?','These takes aren\'t on any track in any scene, aren\'t converted voices or room tone, and undo can\'t bring them back. Any copies in your folder stay. This can\'t be undone.','Remove'))return;for(const k of gone){await idbDel('takes',k);T.delete(k)}renderStore();toast('Removed '+gone.length+'.')};
const TABS=[['#tabExp','#pExp'],['#tabCast','#pCast'],['#tabListen','#pListen'],['#tabStore','#pStore']];
for(const [b,p] of TABS)$(b).onclick=()=>{fsUi();for(const [b2,p2] of TABS){$(b2).classList.toggle('on',b2===b);$(p2).hidden=p2!==p}if(p==='#pStore')renderStore();if(p==='#pCast'){renderCast();renderXi(true);renderConvLog()}if(p==='#pListen')renderListen()};

/* buttons & keys */
$('#bPlay').onclick=play;
$('#bRec').onclick=()=>A.recording?stopRec():startRec();
$('#bHome').onclick=()=>{if(!A.recording){seek(0);lanes.scrollLeft=0;ui()}};
$('#bMic').onclick=()=>A.stream?micOff():connectMic();
async function fillMics(cur){try{const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'&&d.deviceId!=='default'&&d.deviceId!=='communications');const sel=$('#micSel');if(!sel||!devs.length)return;
  sel.innerHTML=devs.map((d,i)=>'<option value="'+esc(d.deviceId)+'">'+esc(devName(d.label)||('Microphone '+(i+1)))+(isBtDev(d.label)?' (Bluetooth, phone quality)':'')+(d.deviceId===prefs.micDev?' ★':'')+'</option>').join('');
  const c=cur&&devs.some(d=>d.deviceId===cur)?cur:(prefs.micDev&&devs.some(d=>d.deviceId===prefs.micDev)?prefs.micDev:'');if(c)sel.value=c}catch(e){}}
$('#micSel').onchange=async e=>{const o=e.target.selectedOptions[0];prefs.micDev=e.target.value;prefs.micLabel=o?o.textContent.replace(/ \(Bluetooth, phone quality\)| ★/g,''):'';savePrefs();
  toast('Voice Magic will always use '+(prefs.micLabel||'this mic')+(isBtDev(prefs.micLabel)?'. It\'s Bluetooth, so it records at phone quality.':'. A Bluetooth mic is ignored even when it\'s connected.'),6000);
  if(A.stream&&!A.recording)await connectMic();else fillMics(prefs.micDev)};
/* a device comes or goes (Bluetooth connects): stay on his mic; if his mic just came back, move to it */
try{navigator.mediaDevices.addEventListener('devicechange',async()=>{A.plugAt=performance.now();if(!A.stream){fillMics();micSeek();return}
  try{const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput');const best=bestMic(devs),now=A.stream?A.stream.getAudioTracks()[0].getSettings().deviceId:'';
    if(best&&best.deviceId!==now&&!A.recording&&!A.saving&&!A.arming){await connectMic();if(!micTell())toast('Back on '+devName(best.label)+'.',4000)}else fillMics(now)}catch(e){}})}catch(e){}
$('#bLat').onclick=()=>measureLatency('loop');$('#bClap').onclick=()=>measureLatency('clap');
$('#bSplit').onclick=split;$('#bUse').onclick=toggleUse;$('#bDel').onclick=delClip;$('#bUndo').onclick=undo;$('#bRedo').onclick=redo;
$('#zoom').oninput=e=>{const mid=(lanes.scrollLeft+lanes.clientWidth/2)/S.pps;S.pps=+e.target.value;layout();lanes.scrollLeft=mid*S.pps-lanes.clientWidth/2;draw()};
$('#zoom').onchange=markDirty;
function zoomBy(f){const z=$('#zoom');z.value=Math.max(8,Math.min(400,Math.round(S.pps*f)));z.oninput({target:z})}
addEventListener('keydown',e=>{
  if(!$('#help').hidden){if(e.key==='Escape'||e.key==='Enter'){e.preventDefault();closeHelp()}return}
  if(!$('#modal').hidden){if(e.key==='Escape')$('#mNo').click();return}
  if(PK.open){if(e.key!=='Escape')pickKey(e);return}
  if(LN.open){if(e.key!=='Escape')linesKey(e);return}
  const ae=document.activeElement||{},tag=ae.tagName;if((tag==='INPUT'&&!/^(range|checkbox)$/.test(ae.type))||tag==='TEXTAREA'||tag==='SELECT'){if(e.key==='Escape')ae.blur();return}if(tag==='INPUT'||tag==='BUTTON')ae.blur();
  const k=e.key,mod=e.ctrlKey||e.metaKey;
  if(mod&&(k==='z'||k==='Z')){e.preventDefault();e.shiftKey?redo():undo();return}
  if(mod&&(k==='y'||k==='Y')){e.preventDefault();redo();return}
  if(mod||e.altKey)return;
  if(k===' '){e.preventDefault();spaceKey()}
  else if(k==='r'||k==='R'){e.preventDefault();if(e.repeat)return;A.recording?stopRec():startRec()}
  else if(k==='s'||k==='S'){e.preventDefault();if(!A.recording)split()}
  else if(k==='m'||k==='M'){if(!A.recording)toggleUse()}
  else if(k==='Delete'||k==='Backspace'){e.preventDefault();if(A.recording)againKey();else if(document.body.classList.contains('read'))toast('Nothing removed. ⌫ only works while you record: it starts the line again, or at the end, the whole read.',3500);else delClip()}
  else if((k==='ArrowLeft'||k==='ArrowRight')&&document.body.classList.contains('read')&&!A.recording){e.preventDefault();takeStep(k==='ArrowLeft'?-1:1)}
  else if(k==='ArrowLeft'||k==='ArrowRight'){e.preventDefault();if(A.recording)return;const d=(k==='ArrowLeft'?-1:1)*(e.shiftKey?0.1:0.01);if(selClip())nudge(d);else seek(S.playhead+d*100)}
  else if(k==='ArrowUp'||k==='ArrowDown'){e.preventDefault();if(A.recording)stepRec(k==='ArrowUp'?-1:1);else moveCue(k==='ArrowUp'?-1:1)}
  else if((k==='Enter'||k==='n'||k==='N')&&A.recording){e.preventDefault();if(A.recMode==='punch')toast('Recording a pick-up. Press R to stop.',2500);else if(A.recMode==='line'||A.recMode==='dub'){if(k==='Enter')againRec();else toast('Line by line: Enter for another take, R to stop.',2500)}else stepRec(1)}
  else if((k==='p'||k==='P')&&!A.recording){e.preventDefault();if(document.body.classList.contains('read'))pickupKey();else toast('Pick-ups are on the Record screen. F flags a line for a retake.',3000)}
  else if((k==='f'||k==='F')&&!A.recording){e.preventDefault();if(document.body.classList.contains('read'))toggleFlag(S.cue);else markPickup()}
  else if((k==='n'||k==='N')&&!A.recording){e.preventDefault();nextNeeded()}
  else if(/^[1-9]$/.test(k)&&!A.recording&&document.body.classList.contains('read')){e.preventDefault();playTakeNo(+k)}
  else if(k==='v'||k==='V'){e.preventDefault();toggleFocus()}
  else if((k==='l'||k==='L')&&!A.recording){e.preventDefault();openLines()}
  else if((k==='k'||k==='K')&&!A.recording){e.preventDefault();const h=S.heard&&sc().clips.find(x=>x.id===S.heard&&coversLine(x,S.cue));const c=h||sc().clips.find(x=>x.id===S.lastTake);if(c)keepFor(c);else toast('No take yet.')}
  else if(k==='?'&&!A.recording){e.preventDefault();openHelp()}
  else if(k==='Home'){e.preventDefault();$('#bHome').click()}
  else if(k==='End'){e.preventDefault();if(!A.recording)seek(sceneEnd())}
  else if(k==='+'||k==='='){zoomBy(1.4)}
  else if(k==='-'||k==='_'){zoomBy(1/1.4)}
  else if(k==='Escape'){S.selClip=null;bgDirty=true;draw()}
});
document.addEventListener('click',e=>{const b=e.target.closest('button,input[type=range],input[type=checkbox]');if(b&&e.detail>0&&!b.closest('.modal'))b.blur()});
addEventListener('beforeunload',e=>{if(A.recording||A.saving||UNSAVED.size||(!window.__refreshing&&(S.dirty||FS.busy>0))){e.preventDefault();e.returnValue=''}});
matchMedia('(prefers-color-scheme: dark)').addEventListener('change',()=>{for(const k in cssCache)delete cssCache[k];bgDirty=true;draw()});
new MutationObserver(()=>{for(const k in cssCache)delete cssCache[k];bgDirty=true;draw()}).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

$('#bPick').onclick=async()=>{try{const h=await window.showDirectoryPicker({id:'mp-booth',mode:'readwrite',startIn:'documents'});let same=false;try{same=!!(FS.dir&&await FS.dir.isSameEntry(h))}catch(e){}await idbPut('meta','dir',h);if(!same)S.files={};await fsConnect(h,true);markDirty()}catch(e){if(e&&e.name!=='AbortError')toast("Couldn't use that folder. Try one inside Documents or your Google Drive.",7000)}};
$('#bFolder').onclick=async()=>{if(FS.state==='need'){let p='denied';try{p=await FS.dir.requestPermission({mode:'readwrite'})}catch(e){}if(p==='granted'){FS.state='ok';fsUi();await fsAfterGrant()}else toast('Chrome didn\'t allow the folder. Takes still save in this browser.')}else if(FS.state==='ok')$('#tabStore').click();else $('#bPick').click()};
$('#bUnpick').onclick=async()=>{if(!await ask('Stop saving to "'+fsName()+'"?','Files already there stay. New takes live only in this browser until you export.','Stop'))return;await idbDel('meta','dir');FS.dir=null;FS.state='none';fsUi()};
$('#bRestore').onclick=async()=>{const saved=await fsSaved();if(!saved||!saved.stories)return toast('No booth-state.json in this folder yet.');if(!await ask('Restore from "'+fsName()+'"?','Replaces every session in the booth with the folder\'s copy, saved '+(saved.savedAt?new Date(saved.savedAt).toLocaleString():'earlier')+'.','Restore'))return;fsRestore(saved)};

/* ---------- views ---------- */
const prefs=(()=>{try{return JSON.parse(localStorage.getItem('mpbooth.view')||'{}')||{}}catch(e){return{}}})();
function savePrefs(){try{localStorage.setItem('mpbooth.view',JSON.stringify(prefs))}catch(e){}}
function dockVar(){document.documentElement.style.setProperty('--dock',(document.body.classList.contains('read')?$('#pTl').offsetHeight:0)+'px')}
function setView(v){prefs.view=v;savePrefs();const r=v==='read';document.body.classList.toggle('read',r);$('#vRead').classList.toggle('on',r);$('#vEdit').classList.toggle('on',!r);ROW=r?44:76;const dh=prefs.dockHide!==false;document.body.classList.toggle('dockhide',r&&dh);$('#bDock').textContent=dh?'Show tracks':'Hide tracks';if(S.story&&st()){layout();renderHeads();draw()}dockVar();const el=$('#lines .ln.on');if(el&&r)el.scrollIntoView({block:'center'})}
function setFs(px){prefs.fs=Math.max(16,Math.min(44,px));savePrefs();document.documentElement.style.setProperty('--fs',prefs.fs+'px');try{fitNow()}catch(_){}}
$('#vRead').onclick=()=>setView('read');$('#vEdit').onclick=()=>setView('edit');
$('#fsDown').onclick=()=>setFs((prefs.fs||24)-2);$('#fsUp').onclick=()=>setFs((prefs.fs||24)+2);
$('#bDock').onclick=()=>{prefs.dockHide=!(prefs.dockHide!==false);savePrefs();setView('read')};
new ResizeObserver(()=>document.documentElement.style.setProperty('--hh',$('#topbox').offsetHeight+'px')).observe($('#topbox'));
$('#modeSel').value=curMode();
$('#modeSel').onchange=e=>{if(A.recording){e.target.value=A.recMode;return}prefs.mode=e.target.value;savePrefs();e.target.blur();if(S.story&&st()){renderArm();renderLines()}};
$('#tsScene').onclick=()=>{prefs.tscope='scene';savePrefs();renderTakes()};$('#tsStory').onclick=()=>{prefs.tscope='story';savePrefs();renderTakes()};
$('#armSel').onchange=e=>{if(A.recording)return;const s=sc();s.tracks.forEach(t=>t.armed=t.id===e.target.value);S.selTrack=e.target.value;markDirty();renderHeads();
  const tr=s.tracks.find(t=>t.id===e.target.value),mode=curMode();if(tr&&tr.role==='char'&&(mode==='line'||mode==='run')){let j=findLine(Math.max(0,S.cue),1,tr,mode);if(j==null)j=findLine(Math.max(0,S.cue),-1,tr,mode);if(j!=null&&j!==S.cue){S.cue=j;renderLines();scrollCue()}else if($('#follow').checked)renderLines()}else if($('#follow').checked)renderLines();
  try{light()}catch(_){}e.target.blur()};
$('#bMic2').onclick=connectMic;
new ResizeObserver(dockVar).observe($('#pTl'));
setFs(prefs.fs||24);setView(prefs.view||'read');

const FRAMED=(()=>{try{return window.self!==window.top}catch(e){return true}})();
function showFramed(){const b=$('#banner');b.innerHTML='This is a preview, and previews can\'t use the microphone. Open the file from your computer in Chrome instead: <code>G:\\My Drive\\Machine Poet\\00 Studio\\Tools</code>, right-click the booth file, Open with, Google Chrome.';b.hidden=false}
if(FRAMED||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)showFramed();

/* ---------- the light: one bar that always says what's happening ---------- */
const L={key:'',msg:null,msgUntil:0,lastAct:performance.now(),hiddenAt:0,icon:'',title:'',offNote:''};
const IDLE_MIN=5,HIDDEN_MIN=2;


function lineBit(i,n){const l=scenes()[S.scene].lines[i];if(!l)return'';let x=l.text.replace(/\[[^\]]*\]\s*/g,'').trim();if(x.length>n)x=x.slice(0,n).replace(/\s+\S*$/,'')+'…';return'“'+esc(x)+'”'}
function findClip(id){const s=st();if(!s||!id)return null;for(let si=0;si<s.scenes.length;si++){const c=s.scenes[si].clips.find(x=>x.id===id);if(c)return{c,si,s:s.scenes[si]}}return null}
function flash(l1,l2,cls,ms){L.msg={l1:esc(l1),l2:esc(l2||''),cls:cls||'warn'};L.msgUntil=performance.now()+(ms||6000)}
function savedWhere(c){
  if(c.local===false)return S.files[c.takeId]?'✓ Saved in your folder. <b class="lbad">Not in Chrome yet: still trying.</b>':'<b class="lbad">Not saved in Chrome yet. Still trying: leave this open, or export this scene now.</b>';
  const p=S.files[c.takeId];
  if(p)return'✓ Saved in Chrome and in your folder <b>'+esc(fsName())+'</b>:<span class="lpath" title="'+esc(p)+'">'+esc(p.replace(/\//g,'\\'))+'</span>';
  if(FS.state==='ok')return'✓ Saved in Chrome. Writing it to your folder…';
  if(FS.state==='need')return'✓ Saved in Chrome. Your folder <b>'+esc(fsName())+'</b> needs one click: <button class="linkish" data-l="allow">Allow folder</button>';
  return'✓ Saved in Chrome on this computer. <button class="linkish" data-l="pick">Also save each take as a WAV in a folder</button>';
}
const durTxt=x=>x<60?x.toFixed(1)+' s':fmt(x).replace(/\.\d+$/,'');
function lightState(){
  const now=performance.now(),on=!!A.stream;
  if(A.recording&&A.ctx){
    const cd=A.recT0-A.ctx.currentTime,who=esc(A.recName||''),ln=A.recCue,md=A.recMode||'line',nl=A.marks?new Set(A.marks.map(m=>m.i)).size:0;
    const what=md==='run'?'Run · '+who:md==='scratch'?'Scratch read':md==='dub'?(TP.run&&TP.run.rec?'To picture · ':'Overdub · ')+who:who;
    const top=readTop(),nextB=top!=null?'':(md==='run'||md==='scratch'?'<button data-l="nextline">Next line <kbd>↓</kbd></button>':'');const againB=(md==='line'||md==='dub')?'<button data-l="again" title="Read the line again without stopping. Every take is kept.">↺ Another take <kbd>Enter</kbd></button>':top!=null?'<button data-l="top" title="Read it all again without stopping. Every read is kept.">↺ Again from line '+(top+1)+' <kbd class="kTop">⌫</kbd></button><button data-l="again" title="Flubbed it? Read this line again without stopping.">↺ This line <kbd class="kLine">⌫</kbd></button>':'<button data-l="again" title="Flubbed it? Read the line again without stopping.">↺ Again <kbd>⌫</kbd></button>';const tries=A.marks&&ln!=null?A.marks.filter(m=>m.i===ln).length:0;
    if(md==='punch'){if(cd>0)return{cls:'count',l1:'Pick-up: listen… <span class="lbig">'+Math.ceil(cd)+'</span>',l2:'Come in when the light turns red, right where it stops. '+(ln!=null?lineBit(ln,90):''),acts:'<button data-l="stop">Cancel</button>',meter:1,title:'Listen · Voice Magic',icon:'count'};return{cls:'rec',l1:'RECORDING&nbsp; Pick-up · '+who+(ln!=null?' · line '+(ln+1):'')+'<span class="ltime" id="lTime"></span>',l2:'Read on to the end of the line, then press R.',acts:'<button data-l="stop" class="stopbtn">■ Stop <kbd>R</kbd></button>',meter:1,title:'● REC pick-up · Voice Magic',icon:'rec',timer:1}}
    if(cd>0&&A.playIn!=null){const pl=scenes()[S.scene].lines[A.playIn];return{cls:'count',l1:'Listen: line '+(A.playIn+1)+' · '+esc(pl?pl.speakers.join(' & '):'')+' <span class="lbig">'+Math.ceil(cd)+'</span>',l2:'Then you: '+who+(ln!=null?' · line '+(ln+1):'')+'. Start when the light turns red. '+(ln!=null?lineBit(ln,90):''),acts:'<button data-l="stop">Cancel</button>',meter:1,title:'Listen · Voice Magic',icon:'count'}}
    if(cd>0&&TP.run&&TP.run.rec){const n=Math.ceil(Math.max(0,TP.run.Ts-A.ctx.currentTime));return{cls:'count',l1:'Watch the picture… <span class="lbig">'+n+'</span>',l2:(prefs.tpBeeps!==false?'Three beeps, then read ':'Read ')+who+(ln!=null?' · line '+(ln+1):'')+(prefs.tpBeeps!==false?' where the fourth would be. ':' when the streamer reaches the edge. ')+(ln!=null?lineBit(ln,90):''),acts:'<button data-l="stop">Cancel</button>',meter:1,title:'Watch the picture · Voice Magic',icon:'count'}}
    if(cd>0)return{cls:'count',l1:'Get ready… <span class="lbig">'+Math.ceil(cd)+'</span>',l2:(md==='run'?'Running '+who+' from line '+(ln+1):md==='scratch'?'Scratch read from line '+(ln+1):'Recording '+who+(ln!=null?' · line '+(ln+1):''))+'. It starts at zero. '+(ln!=null?lineBit(ln,90):''),acts:'<button data-l="stop">Cancel</button>',meter:1,title:'Get ready · Voice Magic',icon:'count'};
    return{cls:'rec',l1:'RECORDING&nbsp; '+what+(ln!=null?' · line '+(ln+1):'')+((md==='run'||md==='scratch')&&nl>1?' · '+nl+' lines so far':'')+((md==='line'||md==='dub')&&ln!=null?' · take '+rollNo():(tries>1?' · try '+tries:''))+'<span class="ltime" id="lTime"></span>',l2:(ln!=null?lineBit(ln,170):'No line picked: reading freely.')+' <span style="opacity:.8">· '+(md==='run'||md==='scratch'?(VF.rec?'<b>following your voice</b> · '+(top!=null?'':'↓ moves it yourself · '):top!=null?'':'↓ next line · '):'')+((md==='line'||md==='dub')?'Slipped? Press Enter and read it again. The booth keeps rolling.':top!=null?'at the end, Backspace goes back to line '+(top+1):'flubbed it? Backspace and read it again')+'</span>',acts:againB+nextB+'<button data-l="stop" class="stopbtn">■ Stop <kbd>R</kbd></button>',meter:1,title:'● REC '+(A.recName||'')+' · Voice Magic',icon:'rec',timer:1};
  }
  if(A.saving)return{cls:'busy',l1:'Saving the take…',l2:'One moment.',acts:'',meter:0,title:'Saving · Voice Magic',icon:'busy'};
  if(L.msg&&now<L.msgUntil)return{cls:L.msg.cls,l1:L.msg.l1,l2:L.msg.l2,acts:on?'<button data-l="micoff">Turn mic off</button>':'',meter:on,title:on?'Mic on, not recording · Voice Magic':'Lazarus Voice Magic',icon:on?'on':'off'};
  const stopB='<button data-l="stopplay">■ Stop</button>';
  if(PB.id){const f=findClip(PB.id),tr=f&&f.s.tracks.find(x=>x.id===f.c.trackId),p=f&&scenes()[f.si],li=PB.line!=null?PB.line:f&&f.c.cue,ln=li!=null&&p?p.lines[li]:null;
    return{cls:'play',l1:'▶ Playing '+esc(tr?tr.name:'')+' · '+esc(f?(PB.grp&&f.c.grpName?f.c.grpName:f.c.name):'')+(PB.line!=null?' · just line '+(PB.line+1):''),l2:document.body.classList.contains('read')&&f&&f.c.cue!=null&&!PB.grp?'Heard a slip? Click <b>↺ Pick up here</b> (or press P) just before it.':ln?'Line '+(li+1)+': “'+esc(ln.text.length>160?ln.text.slice(0,160)+'…':ln.text)+'”':'',acts:stopB,meter:0,title:'▶ Playing · Voice Magic',icon:'play'}}
  if(A.playing)return{cls:'play',l1:'▶ Playing the scene',l2:'Every track that isn\'t muted. Space stops it.',acts:stopB,meter:0,title:'▶ Playing · Voice Magic',icon:'play'};
  const mode=curMode(),tr=recTrackFor(mode),nc=tr?findLine(Math.max(0,S.cue),1,tr,mode):null;
  let next,how,recLab;
  if(!tr){next=mode==='scratch'?'This scene has no Scratch track.':'Pick who you\'re recording at the top.';how='';recLab='● Record'}
  else if(nc==null){next='No more '+(mode==='scratch'?'':esc(tr.name)+' ')+'lines from here in this scene. Click any line to pick it.';how='';recLab='● Record'}
  else if(mode==='run'){next='Run <b>'+esc(tr.name)+'</b> from <b>line '+(nc+1)+'</b> '+lineBit(nc,70);how=vfOn()?'Press R and read straight through. The booth follows your voice and moves to the next '+esc(tr.name)+' line as you finish each one. ↓ moves it yourself. R stops.':'Press R and read straight through. Press ↓ as you start each new '+esc(tr.name)+' line, so the booth knows which line is which. R stops.';recLab='● Run from line '+(nc+1)}
  else if(mode==='scratch'){next='Scratch read from <b>line '+(nc+1)+'</b>: every character, onto the Scratch track. '+lineBit(nc,60);how=vfOn()?'Press R and read the whole scene. The booth follows your voice from line to line. ↓ moves it yourself. R stops.':'Press R and read the whole scene. Press ↓ at each new line. R stops.';recLab='● Scratch read from line '+(nc+1)}
  else if(mode==='pic'){const pl=tpPlace(nc);next='To picture: <b>'+esc(tr.name)+' · line '+(nc+1)+'</b> '+lineBit(nc,60);how=pl?'Its place: '+fmt(pl.start)+' to '+fmt(pl.end)+'. Press R: the picture rolls, the beeps count you in, and you read the line. It lands on its place.':'The board has no place for this line, so it records at the playhead.';recLab='● Line '+(nc+1)+' to picture'}
  else if(mode==='dub'){next='Overdub <b>'+esc(tr.name)+' · line '+(nc+1)+'</b> at '+fmt(S.playhead)+' on the timeline. '+lineBit(nc,60);how='The other tracks play while you record, and the take lands at the playhead. For timing work in Mix.';recLab='● Overdub line '+(nc+1)}
  else{next='Next: <b>'+esc(tr.name)+' · line '+(nc+1)+'</b> '+lineBit(nc,80);how='One line at a time: press R, read the line, press R.';recLab='● Record line '+(nc+1)}
  if(tr&&nc!=null&&(mode==='line'||mode==='run')){const pj=prevSpoken(nc,tr.name);if(pj!=null&&prefs.playIn!==false&&!lineAudio(S.scene,pj))how='Line '+(pj+1)+' isn\'t recorded yet, so nothing plays before yours. '+how}
  L.recLab=recLab;
  
  const base={meter:on,title:on?'Mic on, not recording · Voice Magic':'Lazarus Voice Magic',icon:on?'on':'off'};
  const last=S.lastTake&&sc().clips.find(c=>c.id===S.lastTake);
  if(last){
    const ltr=sc().tracks.find(x=>x.id===last.trackId)||{name:'?'},grp=last.grp?sc().clips.filter(c=>c.grp===last.grp):null,gk=grp?grp.filter(c=>!c.muted):null,pk=gk?Math.max(0,...gk.map(c=>c.peak||0)):last.peak,dlen=gk?gk.reduce((x,c)=>x+c.out-c.in,0):last.out-last.in,lab=grp&&last.grpName?last.grpName:last.name;
    const lvl=pk==null?'':pk>=0.989?' · <b class="lbad" title="The mic input hit the top. Turn the gain down on your mic or interface, then redo it.">clipped, redo it</b>':dbfs(pk)<-16?' · <b class="lwarn" title="Your loudest moment peaked under −16 dB, so the room noise comes up with your voice. Turn the mic up until your loudest lines reach −12 to −6.">quiet, turn the mic up</b>':' · level good';
    const redoLab=last.mode==='run'?'● Record this run again':last.mode==='scratch'?'● Read it again':'● Another take'+(last.cue!=null?' of line '+(last.cue+1):'');
    return{...base,cls:(on?'on':'off')+' done',l1:(()=>{if(last.cue!=null&&(last.mode||'line')==='line'){const lt=lineTakeList(last.cue).filter(c=>c.trackId===last.trackId),pos=c=>(lt.indexOf(c)+1)||c.takeNo||1,kp=lt.find(c=>!c.muted);if(last.muted&&kp)return'✓ Line '+(last.cue+1)+' · ★ take '+pos(kp)+' is the keeper';return'✓ Line '+(last.cue+1)+' · take '+pos(last)+' saved'+(last.muted?'':' and starred')+' · '+durTxt(dlen)+lvl}return'✓ Saved · '+esc(ltr.name)+' · '+esc(lab)+' · '+durTxt(dlen)+lvl})(),l2:(()=>{const n_=last.cue!=null?lineTakeList(last.cue).filter(c=>c.trackId===last.trackId).length:0;return(n_>1?'All '+n_+' takes are kept. ':'')})()+savedWhere(last),l3:(on?'Mic on, not recording. ':esc(L.offNote||'Mic off.')+' ')+next,acts:'<button data-l="playlast" class="playbtn">'+(PB.id===last.id?'■ Stop':'▶ Play it')+'</button><button data-l="redo" title="Records it again. Every take is kept; the newest gets the star.">'+redoLab+'</button>'+(last.mode==='scratch'&&last.cue!=null&&ltr&&ltr.role==='scratch'?'<button data-l="promote" title="Make the lines of this scratch read the keepers, at the times you read them.">⇢ Use as keepers</button>':'')+(mode==='run'||mode==='scratch'?vfBtn():'')};
  }
  const runy=mode==='run'||mode==='scratch';
  return{...base,cls:on?'on':'off',l1:on?'Mic on. Not recording.':esc(L.offNote||'Mic off.'),l2:runy&&tr&&nc!=null?how:next,l3:(on?'':'The mic turns on by itself when you press R. ')+(runy?next:how),acts:runy?vfBtn():''};
}
function setIcon(kind){
  if(L.icon===kind)return;L.icon=kind;
  const col={off:'#8d8d88',on:'#17a34a',count:'#e08a00',rec:'#e4002b',play:'#2563eb',busy:'#2563eb'}[kind]||'#8d8d88';
  let ln=document.querySelector('link[rel=icon]');if(!ln){ln=document.createElement('link');ln.rel='icon';document.head.appendChild(ln)}
  ln.href='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#111"/><circle cx="16" cy="16" r="9" fill="'+col+'"/></svg>');
}
function light(){
  if(!S.story||!st())return;
  const s=lightState(),key=s.cls+'\u0001'+s.l1+'\u0001'+(s.l2||'')+'\u0001'+(s.l3||'')+'\u0001'+s.acts;
  if(key!==L.key){L.key=key;$('#light').className='light '+s.cls;$('#lCap').textContent=s.cls==='rec'?'REC':s.cls==='count'?(s.title==='Listen · Voice Magic'?'LISTEN':'READY'):s.cls==='busy'?'SAVING':s.cls==='play'?'PLAYING':A.stream?'MIC ON':'MIC OFF';$('#l1').innerHTML=s.l1;$('#l2').innerHTML=s.l2||'';$('#l2').hidden=!s.l2;$('#l3').innerHTML=s.l3||'';$('#l3').hidden=!s.l3;$('#lActs').innerHTML=s.acts;v10Chrome(s)}
  if(A.recording)$('#light').classList.toggle('rdone',readDone()); /* which of the two buttons the key is for. Not redrawn: he may be pressing one */
  $('#lMeter').hidden=!(s.meter&&(A.recording||A.capture));
  if(s.timer){const x=$('#lTime');if(x)x.textContent=fmt(Math.max(0,S.playhead-A.recPos))}
  if(s.title!==L.title){L.title=s.title;document.title=s.title}
  setIcon(s.icon);
}
$('#light').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b)return;const a=b.dataset.l;
  if(a==='stop')stopRec();else if(a==='stopplay'){stopTake();stopPlay();renderTakes()}else if(a==='rec')startRec();else if(a==='nextline')stepRec(1);else if(a==='vf'){prefs.voiceFollow=!vfOn();savePrefs();const cb=$('#vfCb');if(cb)cb.checked=prefs.voiceFollow;ui()}else if(a==='micon')connectMic();else if(a==='micoff')micOff();
  else if(a==='playlast'){const c=sc().clips.find(x=>x.id===S.lastTake);if(c&&c.grp)playGroup(c.grp);else if(c)playTake(c.id)}else if(a==='again')againRec();else if(a==='top')topRec();else if(a==='redo'){const c=sc().clips.find(x=>x.id===S.lastTake);if(c)redoTake(c)}else if(a==='promote'){const c=sc().clips.find(x=>x.id===S.lastTake);if(c)promoteScratch(c)}
  else if(a==='pick')$('#bPick').click();else if(a==='allow')$('#bFolder').click();
  else if(a==='playin'){prefs.playIn=prefs.playIn===false;savePrefs();$('#playIn').checked=prefs.playIn;L.key='';light()}
  else if(a==='hearprev')hearPrev();
});
['pointerdown','keydown','wheel'].forEach(ev=>addEventListener(ev,()=>{L.lastAct=performance.now()},{capture:true,passive:true}));
document.addEventListener('visibilitychange',()=>{L.hiddenAt=document.hidden?performance.now():0;if(!document.hidden)L.lastAct=performance.now()});
setInterval(()=>{
  if(!A.stream||A.recording||A.capture||A.saving)return;const now=performance.now();
  if(L.hiddenAt&&now-L.hiddenAt>HIDDEN_MIN*60000){micOff('Mic off. It closed itself while you were away from this tab.');return}
  if(!A.playing&&!PB.id&&now-L.lastAct>IDLE_MIN*60000)micOff('Mic off. It closed itself after '+IDLE_MIN+' minutes without a take.');
},5000);
function openHelp(){$('#help').hidden=false;$('#hClose').focus({preventScroll:true});$('#help .box').scrollTop=0}
function closeHelp(){$('#help').hidden=true;try{localStorage.setItem('mpbooth.help7','1')}catch(e){}}
$('#bHelp').onclick=openHelp;$('#hClose').onclick=closeHelp;$('#help').addEventListener('click',e=>{if(e.target.id==='help')closeHelp()});

/* ---------- v7: shared helpers ---------- */
const GAPV=()=>{const g=+prefs.gap;return isFinite(g)&&g>=0&&g<=3?g:0.4};
/* a converted take still counts when only part of it is used (a straight read cut into lines) */
function convDone(c){return!!(c&&c.conv&&c.in>=c.conv.cin-0.02&&c.out<=c.conv.cout+0.02)}
function srcOf(c,useConv){if(useConv&&c.conv&&T.has(c.conv.takeId))return{tk:T.get(c.conv.takeId),base:c.conv.base,conv:true};return{tk:T.get(c.takeId),base:0,conv:false}}
function useConvExport(){const e=$('#expConv');return!!(e&&e.checked)}
function askHtml(title,html,yes){return inTurn(res=>{$('#mTitle').textContent=title;$('#mBody').innerHTML=html;$('#mYes').textContent=yes||'OK';$('#mYes').hidden=!yes;$('#mNo').textContent=yes?'Cancel':'Close';$('#modal').hidden=false;const done=v=>{$('#modal').hidden=true;$('#mYes').hidden=false;$('#mNo').textContent='Cancel';$('#mYes').onclick=$('#mNo').onclick=null;res(v)};$('#mYes').onclick=()=>done(true);$('#mNo').onclick=()=>done(false)})}
function updateBanner(){
  if(typeof FRAMED!=='undefined'&&FRAMED)return;const b=$('#banner');if(!b)return;
  const any=Object.values(S.stories).some(x=>x.scenes&&x.scenes.some(y=>y.clips&&y.clips.length));
  if(fsSupported&&FS.state!=='ok'&&any){
    b.innerHTML=FS.state==='need'?'Your takes are only in Chrome right now. Press <b>Allow folder</b> at the top so they save to your computer too.':'Your takes are only in Chrome right now. Press <b>Save to folder…</b> at the top and pick a folder (one inside your Google Drive is best) so every take is also a file on your computer.';
    b.hidden=false;b.dataset.fs='1';
  }else if(b.dataset.fs){b.hidden=true;delete b.dataset.fs}
}

/* ---------- v7: sound check ---------- */
const V7={checked:false,reminded:false};
function rmsDb(d,a,b){let s=0;for(let i=a;i<b;i++)s+=d[i]*d[i];return 10*Math.log10(s/Math.max(1,b-a)+1e-12)}
function frameDbs(d,sr,win){const n=Math.max(1,Math.floor(sr*win)),o=[];for(let i=0;i+n<=d.length;i+=n)o.push(rmsDb(d,i,i+n));return o}
function pctl(a,p){if(!a.length)return-120;const s=a.slice().sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(p*s.length))]}
async function grab(sec,lab){await ensureCtx();A.capture='check';capStart(A.ctx.currentTime+0.1);
  const el=$('#checkTxt'),t0=performance.now(),tick=()=>{if(!el||!lab)return;const left=Math.max(0,Math.ceil(sec-(performance.now()-t0)/1000));el.innerHTML='<b class="ckrun">● '+esc(lab)+'</b> <span class="cknum">'+left+'</span>'};tick();const iv=setInterval(tick,200);
  await new Promise(r=>setTimeout(r,(sec+0.15)*1000));clearInterval(iv);await capStop();const d=capJoin();A.capture=null;return d}
async function soundCheck(){
  if(A.recording||A.capture)return;const bc=$('#bCheck');if(bc.disabled)return;bc.disabled=true;clearTimeout(toastT);$('#toast').hidden=true;
  try{await soundCheckRun()}finally{bc.disabled=false;if(!(st()&&st().soundCheck&&Date.now()-st().soundCheck.at<5000))renderCheck(false)}
}
async function soundCheckRun(){
  if(!A.stream&&!await connectMic())return;
  if(A.playing)stopPlay();stopTake();
  if(!await ask('Sound check, part 1 of 2: the room','Press Start, then stay still and quiet for 8 seconds while the booth listens to your room. Leave on whatever is normally on while you record.','Start'))return;
  flash('Listening to the room…','Stay quiet for 8 seconds.','busy',9500);L.lastAct=performance.now();
  const sr=A.ctx.sampleRate,room=await grab(8,'Listening to the room. Stay quiet.');
  const fr=frameDbs(room,sr,0.1),floor=pctl(fr,0.5),worst=pctl(fr,0.95);
  if(!await ask('Sound check, part 2 of 2: your loudest line','Press Start, then read your loudest, biggest line the way you\'ll really play it. 8 seconds.','Start'))return;
  flash('Read your loudest line…','8 seconds.','busy',9500);L.lastAct=performance.now();
  const voice=await grab(8,'Read your loudest line now.');let pk=0;for(let i=0;i<voice.length;i++){const a=Math.abs(voice[i]);if(a>pk)pk=a}
  const speech=pctl(frameDbs(voice,sr,0.1),0.9);
  const r={at:Date.now(),floor:+floor.toFixed(1),worst:+worst.toFixed(1),peak:+Math.max(-120,dbfs(pk)).toFixed(1),speech:+speech.toFixed(1)};
  const id='room-'+uid();addTake(id,room,sr);await saveTake(id,room,sr);
  st().roomTone={takeId:id,at:r.at,db:r.floor};st().soundCheck=r;V7.checked=true;
  if(FS.state==='ok'){const def=storyDef(S.story),p=n=>String(n).padStart(2,'0'),d=new Date(),path=def.titleId+'/room-tone/'+today()+'_'+def.titleId+'_room-tone_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'.wav';try{FS.busy++;await fsWrite(path,wav24(room,sr));S.files[id]=path}catch(e){fsFail(e)}finally{FS.busy--}}
  markDirty();L.lastAct=performance.now();renderCheck(true);
}
function checkVerdict(r){
  const room=r.floor<=-95?['warn','The booth heard dead silence, not a room. Is the mic muted, or is the wrong mic picked in the Mic panel?']:r.floor<=-60?['ok','Quiet room. Good.']:r.floor<=-50?['warn','A little room noise. Voice Changer carries it into the voice, so turn off fans or the AC if you can.']:['warn','Too much room noise. Something is running: a fan, the fridge, the AC or the computer. Voice Changer converts that noise along with you. Quiet the room and check again.'];
  const lvl=r.peak>=-1?['warn','Too hot: your loudest line clipped. Turn the gain down on your mic or interface until it peaks near −6.']:r.peak>-3?['warn','A bit hot. Turn the gain down a notch.']:r.peak>=-14?['ok','The level is good.']:r.peak>=-20?['warn','A bit quiet. Turn the gain up a notch, or move a little closer.']:['warn','Too quiet. Turn the gain up or move closer.'];
  return{room,lvl};
}
function renderCheck(show){
  const el=$('#checkTxt');if(!el||!st())return;const r=st().soundCheck;
  if(!r){el.textContent='No sound check yet. Run one at the start of each session.';return}
  const v=checkVerdict(r),when=new Date(r.at),same=new Date().toDateString()===when.toDateString();
  el.innerHTML='<span class="lv '+v.room[0]+'">room '+r.floor.toFixed(0)+' dB</span> <span class="lv '+v.lvl[0]+'">loudest '+r.peak.toFixed(0)+' dB</span> '+(same?'today ':esc(when.toLocaleDateString())+' ')+esc(when.toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}));
  if(show)ask('Sound check',v.room[1]+' '+v.lvl[1]+'','OK');
}

/* ---------- v7: hear the line before mine ---------- */
function prevSpoken(i,name){const ls=scenes()[S.scene].lines;for(let j=i-1;j>=0&&j>=i-8;j--){const l=ls[j];if(!l||l.note||l.sfx||!l.speakers||!l.speakers.length)continue;if(l.speakers.includes(name))return null;return j}return null}
function lineAudio(si,i){
  const scn=st().scenes[si],useConv=prefs.hear==='conv',cands=[];
  for(const c of scn.clips){
    if(c.muted||c.cue==null)continue;const tr=scn.tracks.find(t=>t.id===c.trackId);if(!tr)continue;
    const b=c.cueEnd!=null?c.cueEnd:c.cue;if(i<c.cue||i>b)continue;
    let from=c.in,to=c.out;const sp=markSpan(c,i,si);
    if(sp){from=Math.max(c.in,sp.from);to=sp.to!=null?Math.min(c.out,sp.to):c.out}else if(c.cue!==b)continue;
    if(to-from<0.15)continue;cands.push({c,from,to,scr:tr.role==='scratch'?1:0});
  }
  cands.sort((x,y)=>(x.scr-y.scr)||((y.c.at||0)-(x.c.at||0)));
  for(const k of cands){const so=srcOf(k.c,useConv);if(!so.tk)continue;return{tk:so.tk,a0:Math.max(0,k.from-so.base),len:Math.min(20,k.to-k.from)}}
  return null;
}

/* ---------- v7: pickups ---------- */
function pickups(){const s=st();return s.pickups||(s.pickups=[])}
function isPickup(si,i){const s=st();return!!(s&&s.pickups&&s.pickups.some(p=>p.si===si&&p.i===i))}
function lineAt(t){
  const s=sc();let best=null;
  for(const c of s.clips){
    if(c.muted||c.cue==null)continue;const tr=s.tracks.find(x=>x.id===c.trackId);if(!tr||tr.role!=='char')continue;
    const len=c.out-c.in;if(t<c.start-0.05||t>c.start+len+0.3)continue;
    let i=c.cue;if(c.marks&&c.marks.length){const x=t-c.start+c.in;for(const m of marksOf(c).slice().sort((a,b)=>a.t-b.t))if(m.t<=x+0.05)i=m.i}
    if(!best||c.start>best.start)best={i,start:c.start};
  }
  return best?best.i:null;
}
function markPickup(){
  const t=A.playing&&!A.recording?curPos():S.playhead;let i=lineAt(t);if(i==null)i=S.cue;if(i==null)return;
  const l=scenes()[S.scene].lines[i];if(!l||l.note||l.sfx)return toast('No spoken line there.');
  if(isPickup(S.scene,i))return toast('Line '+(i+1)+' is already flagged for a retake.');
  pushUndo();pickups().push({si:S.scene,i,at:Date.now()});markDirty();renderLines();renderListen();
  toast('⚑ Flagged for a retake: line '+(i+1)+', '+l.speakers.join(' & ')+'.',2500);
}
function clearPickupLines(si,set){const s=st();if(!s.pickups||!set||!set.size)return;const n=s.pickups.length;s.pickups=s.pickups.filter(p=>!(p.si===si&&set.has(p.i)));if(s.pickups.length!==n)renderListen()}

/* ---------- v7: the whole story ---------- */
const SP={on:false,busy:false};
async function playStory(){
  if(A.recording)return toast('Stop recording first.');
  if(SP.on){SP.on=false;stopPlay();renderListen();return}
  const s=st(),i=s.scenes.findIndex((x,k)=>k<scenes().length&&x.clips.some(c=>!c.muted));
  if(i<0)return toast('Nothing recorded in this story yet.');
  SP.on=true;renderListen();await openScene(i);S.playhead=0;await play();
}
async function storyNext(){
  const s=st();let i=S.scene+1;while(i<scenes().length&&!s.scenes[i].clips.some(c=>!c.muted))i++;
  if(i>=scenes().length){SP.on=false;renderListen();toast('That\'s the end of the story.');return}
  await openScene(i);S.playhead=0;await play();
}
function respace(si){
  const scn=st().scenes[si],g=GAPV();
  const cs=scn.clips.filter(c=>c.cue!=null&&!c.dub&&!c.imported&&!isScr(scn,c));
  const used=cs.filter(c=>!c.muted).sort((x,y)=>x.cue-y.cue||x.start-y.start);let p=0;const where={};
  for(let k=0;k<used.length;){const c=used[k];
    if(c.fromScratch){let e=k;while(e+1<used.length&&used[e+1].fromScratch===c.fromScratch)e++;const grp=used.slice(k,e+1),d=p-Math.min(...grp.map(x=>x.start));let end=p;
      for(const x of grp){x.start=+(x.start+d).toFixed(3);if(where[x.cue]==null)where[x.cue]=x.start;end=Math.max(end,x.start+x.out-x.in)}p=end+g;k=e+1;continue}
    c.start=+p.toFixed(3);if(where[c.cue]==null)where[c.cue]=c.start;p+=c.out-c.in+g;k++}
  for(const c of cs)if(c.muted&&where[c.cue]!=null)c.start=where[c.cue];
}
function renderListen(){
  const s=st();if(!$('#pkList')||!s)return;
  $('#bStory').textContent=SP.on?'■ Stop the story':'▶ Play the whole story';$('#gapSel').value=String(GAPV());
  const pk=(s.pickups||[]).slice().sort((a,b)=>a.si-b.si||a.i-b.i);$('#pkCount').textContent=pk.length?'('+pk.length+')':'';
  $('#pkList').innerHTML=pk.length?pk.map(p=>{const ps=S.parsed[S.story][p.si],l=ps&&ps.lines[p.i];if(!l)return'';const tx=l.text.length>90?l.text.slice(0,90)+'…':l.text;
    return'<div class="pk" data-si="'+p.si+'" data-i="'+p.i+'"><span class="hint">'+esc(ps.title)+' · line '+(p.i+1)+'</span><b style="color:'+lineColor(l.speakers[0])+'">'+esc(l.speakers.join(' & '))+'</b><span>'+esc(tx)+'</span><button data-a="go">Go to it</button><button data-a="x" title="Clear this flag">×</button></div>'}).join(''):'<p class="hint">No lines flagged for a retake.</p>';
}
function levelGain(d,a,b){
  const sr=48000,n=Math.max(1,Math.floor(sr*0.05));const fr=[];for(let i=a;i+n<=b;i+=n)fr.push(rmsDb(d,i,i+n));if(!fr.length)return 1;
  const top=Math.max(...fr),act=fr.filter(x=>x>top-20);let e=0;for(const x of act)e+=Math.pow(10,x/10);const rms=10*Math.log10(e/act.length);
  const g=Math.max(-12,Math.min(12,-20-rms));return Math.pow(10,g/20);
}
function wav16(f,sr){const n=f.length,b=new Uint8Array(44+n*2),v=new DataView(b.buffer),w=(o,x)=>{for(let i=0;i<x.length;i++)b[o+i]=x.charCodeAt(i)};w(0,'RIFF');v.setUint32(4,36+n*2,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);w(36,'data');v.setUint32(40,n*2,true);for(let i=0;i<n;i++){const x=Math.max(-1,Math.min(1,f[i]));v.setInt16(44+i*2,x<0?x*32768:x*32767,true)}return b}
async function exportStory(){
  if(A.recording)return toast('Stop recording first.');
  const s=st(),def=storyDef(S.story),sr=48000,conv=$('#lsConv').checked,lead=0.4,gapS=2;
  const plan=[];let tot=lead;
  for(let si=0;si<scenes().length;si++){const scn=s.scenes[si],cs=scn.clips.filter(c=>{if(c.muted)return false;const tr=scn.tracks.find(t=>t.id===c.trackId);return tr&&tr.role==='char'});if(!cs.length)continue;
    await loadTakes(cs.flatMap(c=>c.conv?[c.takeId,c.conv.takeId]:[c.takeId]));let end=0;for(const c of cs)end=Math.max(end,c.start+c.out-c.in);plan.push({si,scn,cs,off:tot,end});tot+=end+gapS}
  if(!plan.length)return toast('Nothing recorded in this story yet.');
  $('#bMix').disabled=true;$('#bMix').textContent='Building…';await new Promise(r=>setTimeout(r,30));
  try{
    const n=Math.ceil((tot-gapS+0.6)*sr),mix=new Float32Array(n);
    for(const p of plan)for(const c of p.cs){const so=srcOf(c,conv),tk=so.tk;if(!tk)continue;const tr=p.scn.tracks.find(t=>t.id===c.trackId),ratio=tk.sr/sr,a=Math.max(0,c.in-so.base)*tk.sr,len=Math.round((c.out-c.in)*sr),i0=Math.round((p.off+c.start)*sr);
      const seg=new Float32Array(len);for(let j=0;j<len;j++){const k=Math.floor(a+j*ratio);if(k>=tk.data.length)break;seg[j]=tk.data[k]}
      const g=levelGain(seg,0,len)*(tr?tr.vol:1);for(let j=0;j<len&&i0+j<n;j++)mix[i0+j]+=seg[j]*g}
    let pk=0;for(let i=0;i<n;i++){const x=Math.abs(mix[i]);if(x>pk)pk=x}if(pk>0.89){const k=0.89/pk;for(let i=0;i<n;i++)mix[i]*=k}
    const v='v'+((s.mixes||0)+1),base=today()+'_'+def.titleId,name=base+'_listening-mix'+(conv?'':'_my-voice')+'_'+v+'.wav';
    const sheetL=['# '+def.title+': listening mix','','Exported '+today()+' '+new Date().toLocaleTimeString()+' from the Lazarus Voice Magic.','','- '+name+': mono, 48 kHz, 16-bit WAV, '+fmtLen(n/sr)+'.','- '+(conv?'Converted voices where a take has been through ElevenLabs; the rest is the author\'s read.':'The author\'s own reads, nothing converted.'),'- Every line is levelled to an even volume, and the whole file peaks at or under −1 dB. For mixing, use each scene\'s stems from Export.','','## Scenes','','| Scene | Starts |','|---|---|'];
    for(const p of plan)sheetL.push('| '+S.parsed[S.story][p.si].title+' | '+fmt(p.off)+' |');
    const files=[{name,data:wav16(mix,sr)},{name:base+'_listening-mix_'+v+'.md',data:new TextEncoder().encode(sheetL.join('\n')+'\n')}];
    if(FS.state==='ok'){const dir=def.titleId+'/exports/';try{FS.busy++;for(const f of files)await fsWrite(dir+f.name,f.data);toast('Saved '+name+' to '+fsName()+'\\'+dir.replace(/\//g,'\\').replace(/\\$/,'')+'.',8000)}catch(e){fsFail(e)}finally{FS.busy--}}
    else{const blob=zip(files),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=base+'_listening-mix_'+v+'.zip';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);toast('Exported '+a.download+'. Save it to Downloads\\MP Inbox.',7000)}
    s.mixes=(s.mixes||0)+1;markDirty();
  }catch(e){toast('Export failed: '+(e&&e.message||e),7000)}
  $('#bMix').disabled=false;$('#bMix').textContent='Export the whole story as one file';
}

/* ---------- v7: ElevenLabs ---------- */
const XI={base:'https://api.elevenlabs.io',credits:null,credErr:''};
function xiKey(){try{return localStorage.getItem('mpbooth.xi')||''}catch(e){return''}}
function xiSetKey(k){try{if(k)localStorage.setItem('mpbooth.xi',k);else localStorage.removeItem('mpbooth.xi')}catch(e){}}
async function xi(path,opt){
  opt=opt||{};const k=xiKey();if(!k)throw Object.assign(new Error('No ElevenLabs key yet. Paste it in Cast & voices.'),{code:'nokey'});
  let r;try{r=await fetch(XI.base+path,{...opt,headers:{...(opt.headers||{}),'xi-api-key':k}})}catch(e){throw Object.assign(new Error('Couldn\'t reach ElevenLabs. Check the internet connection.'),{code:'net'})}
  if(!r.ok){let d=null;try{d=await r.json()}catch(e){}const det=d&&d.detail,msg=typeof det==='string'?det:(det&&det.message)||('ElevenLabs answered '+r.status);throw Object.assign(new Error(msg),{status:r.status,code:(det&&det.status)||''})}
  return r;
}
async function xiCredits(){XI.credErr='';try{const j=await(await xi('/v1/user/subscription')).json();XI.credits=j.character_limit-j.character_count;return XI.credits}catch(e){XI.credits=null;if(e.code!=='nokey')XI.credErr=e.message;return null}}
function troupeFind(name){const n=(name||'').trim().toLowerCase();if(!n)return null;const first=x=>x.split(/ - |,| \(/)[0].trim();const L=allVoices();return L.find(v=>v.name.toLowerCase()===n)||L.find(v=>first(v.name.toLowerCase())===first(n))||null}
function voiceCache(){try{return JSON.parse(localStorage.getItem('mpbooth.voices')||'{}')||{}}catch(e){return{}}}
function voiceCacheSet(o){try{localStorage.setItem('mpbooth.voices',JSON.stringify(o))}catch(e){}}
async function resolveVoice(name,id){
  const cache=voiceCache(),key=(name||id||'').toLowerCase();if(cache[key]&&cache[key].voice_id&&(!id||cache[key].voice_id===id))return cache[key];
  const nm=(name||'').toLowerCase(),first=nm.split(/ - |,/)[0].trim();let hit=null;
  const j=await(await xi('/v1/voices')).json(),own=j.voices||[];
  let v=own.find(x=>id&&x.voice_id===id)||own.find(x=>x.name.toLowerCase()===nm);
  if(v)hit={voice_id:v.voice_id,preview:v.preview_url||'',inAccount:true,name:v.name};
  if(!hit&&first){
    const q=await(await xi('/v1/shared-voices?page_size=100&search='+encodeURIComponent(first))).json(),vs=q.voices||[];
    v=vs.find(x=>id&&x.voice_id===id)||vs.find(x=>x.name.toLowerCase()===nm)||vs.find(x=>x.name.toLowerCase().split(/ - |,/)[0].trim()===first&&nm===first);
    if(v)hit={voice_id:v.voice_id,owner:v.public_owner_id,preview:v.preview_url||'',inAccount:false,name:v.name};
  }
  if(!hit&&id)hit={voice_id:id,preview:'',inAccount:false,name:name||id};
  if(hit){cache[key]=hit;voiceCacheSet(cache)}
  return hit;
}
async function hearVoice(name,id){
  if(!name&&!id)return toast('Pick a voice first.');
  const tv=troupeFind(name);if(tv&&tv.live)return toast('Lucky Guff\'s lines use his real recordings, so there\'s no sample here.',5000);
  try{const v=await resolveVoice(name,id);if(!v||!v.preview)return toast('ElevenLabs has no sample for '+(name||id)+'.',5000);stopTake();const a=XI.audio||(XI.audio=new Audio());try{if(a.setSinkId)await a.setSinkId(prefs.outDev||'')}catch(e){}a.src=v.preview;await a.play()}
  catch(e){toast(e.code==='nokey'?'Paste your ElevenLabs key in Cast & voices to hear the voices.':'Couldn\'t get the sample: '+e.message,7000)}
}
async function renderXi(refresh){
  if(!$('#xiState'))return;const k=xiKey();
  $('#xiState').textContent=k?'Key saved in this Chrome (ends …'+k.slice(-4)+').':'No key yet.';
  $('#xiKeyIn').hidden=!!k;$('#xiSave').hidden=!!k;$('#xiForget').hidden=!k;$('#xiHelp').hidden=!!k;
  $('#bConvScene').disabled=$('#bConvStory').disabled=!k;
  if(!k){$('#xiCred').textContent='';return}
  if(refresh){const c=await xiCredits();$('#xiCred').textContent=c!=null?c.toLocaleString()+' credits left':XI.credErr?(/user_read/i.test(XI.credErr)?'Key works. Credits aren\'t shown because this key can\'t read your account (ElevenLabs: User → Read). Converting still works.':'Credits unknown: '+XI.credErr):''}
}
/* Dec 15 2026: ElevenLabs' second voice model can bring the voice's own accent and tune with it. A role goes to it once he sets Accent or Melody; any other role
   stays on the model it was translated with, and its settings read the same as before, so nothing already translated is asked for again. */
const withAccent=c=>c.accent>0||c.melody!=null; /* Accent 0 is ElevenLabs' own default, the same as empty. Until Dec 17 a 0 sent the role to the newer model, which brings less of the voice */
const stsModel=c=>withAccent(c)?'eleven_voice_changer_v2':'eleven_multilingual_sts_v2';
/* Dec 17 2026: a role he hasn't tuned is sent the way ElevenLabs' own site does it: no settings, no noise removal, no seed, so the voice's own saved settings count. The booth used to send
   stability 0.5, similarity 0.8, style 0 and noise removal for every role, and the same voice came back less like itself. Those numbers are in every role he has, so on their own they
   mean "not set". tuned: he typed a number. clean: he ticked Noise */
const ownVoice=c=>!c.tuned&&c.stability===0.5&&c.similarity===0.8&&!c.style;
const castSig=c=>[(c.voiceName||'').toLowerCase(),...(ownVoice(c)?['own']:[c.stability,c.similarity,c.style]),c.clean?1:0].join('|')+(withAccent(c)?'|v2|'+(c.accent>0?c.accent:'')+'|'+(c.melody!=null?c.melody:''):'');
/* what a conversion made before that is marked with. It still counts as done: it's made again only when he ticks it */
const oldSigs=c=>{const b=[(c.voiceName||'').toLowerCase(),c.stability,c.similarity,c.style,c.denoise?1:0].join('|');return withAccent(c)?[b+'|v2|'+(c.accent!=null?c.accent:'')+'|'+(c.melody!=null?c.melody:'')]:[b,b+'|v2|0|']}; /* an Accent of 0 then, and an empty one now, are the same wish */
const sigNow=(sig,cast)=>sig===castSig(cast)||(!cast.tuned&&!cast.clean&&oldSigs(cast).includes(sig));
/* translated, and with the accent he asked for */
function convNow(c,cast){return convDone(c)&&!(cast&&(withAccent(cast)||/\|v2\|/.test(c.conv.sig||''))&&!sigNow(c.conv.sig,cast))}
function convPlan(scope){
  const s=st(),out={},sis=scope==='scene'?[S.scene]:scenes().map((_,i)=>i); /* only pages that are in the script: a page that was put away isn't paid for */
  for(const si of sis){const scn=s.scenes[si];for(const c of scn.clips){
    if(c.muted)continue;const tr=scn.tracks.find(t=>t.id===c.trackId);if(!tr||tr.role!=='char')continue;
    const cast=castOf(tr.name),tv=troupeFind(cast.voiceName);
    const o=out[tr.name]||(out[tr.name]={name:tr.name,cast,clips:[],old:[],secs:0,done:0,clipped:0});
    if(tv&&tv.live){o.live=true;continue}
    if(!cast.convert){o.skip=true;continue}
    if(!cast.voiceName&&!cast.voiceId){o.noVoice=true;continue}
    if(c.conv&&convDone(c)&&sigNow(c.conv.sig,cast)){o.done++;if(c.conv.sig!==castSig(cast))o.old.push({si,c,tr});continue}
    o.clips.push({si,c,tr});o.secs+=c.out-c.in;if(c.peak>=0.989)o.clipped++;
  }}
  return Object.values(out);
}
const credEst=secs=>Math.ceil(secs*1000/60);
const CV={GAP:0.5,PAD:0.2,MAX:240};
function speechSpan(c){
  const tk=T.get(c.takeId);if(!tk)return{s0:c.in,s1:c.out};const sr=tk.sr,hop=Math.round(sr*0.01),a=Math.round(c.in*sr),b=Math.min(tk.data.length,Math.round(c.out*sr)),fr=[];
  for(let i=a;i+hop<=b;i+=hop)fr.push(rmsDb(tk.data,i,i+hop));if(!fr.length)return{s0:c.in,s1:c.out};
  const thr=Math.max(-50,Math.max(...fr)-40);let f0=fr.findIndex(x=>x>thr),f1=fr.length-1;while(f1>0&&fr[f1]<=thr)f1--;if(f0<0)return{s0:c.in,s1:c.out};
  return{s0:Math.max(c.in,c.in+f0*0.01-0.15),s1:Math.min(c.out,c.in+(f1+1)*0.01+0.25)};
}
function sendSecs(clips){let t=CV.GAP,len=0;for(const it of clips){const sp=speechSpan(it.c),d=sp.s1-sp.s0;if(len&&len+d>CV.MAX){t+=CV.GAP;len=0}t+=d+CV.GAP;len+=d+CV.GAP}return t}
async function convertFlow(scope){
  if(A.recording)return toast('Stop recording first.');
  if(!xiKey())return toast('Paste your ElevenLabs key first, in Cast & voices.',6000);
  if(XI.job)return toast('Voice Magic is still translating '+XI.job+'. One at a time, so nothing is paid for twice.',6000);
  const story0=S.story,si0=S.scene;XI.did=0;XI.job=(storyDef(story0)||{}).title||'another title';try{
  {const s=st(),ids=[];for(const [si,scn] of s.scenes.entries())if(scope==='story'&&si<scenes().length||si===S.scene)for(const c of scn.clips)if(!c.muted)ids.push(c.takeId);await loadTakes(ids)}
  if(S.story!==story0||S.scene!==si0)return;
  const plan=convPlan(scope),todo=plan.filter(p=>p.clips.length);const redo=plan.filter(p=>p.old.length);for(const p of todo)p.send=sendSecs(p.clips);await xiCredits();
  if(XI.credErr&&!/missing the permission user_read/i.test(XI.credErr)&&/key id|invalid|unauthori|401|only valid api keys/i.test(XI.credErr)){await askHtml('ElevenLabs won\'t take the saved key','<p>Nothing was sent. ElevenLabs answered: <i>'+esc(XI.credErr)+'</i></p><p>The key saved here isn\'t a working API key. In ElevenLabs, open <b>API Keys</b>, create a key (it starts with <b>sk_</b>) and copy it. Then on the <b>Voices</b> page press <b>Forget key</b> and paste the new one.</p>','');return}
  const secsOf=a=>a.reduce((n,it)=>n+it.c.out-it.c.in,0);
  const rows=plan.map(p=>{let note='';
    if(p.live)note='Lucky Guff live: used as recorded';else if(p.skip)note='set to use as recorded';else if(p.noVoice)note='<b class="lbad">no voice picked</b>';else if(!p.clips.length)note=p.done?'all converted':'nothing new';
    if(p.clipped)note='<b class="lbad">'+p.clipped+' clipped take'+(p.clipped>1?'s':'')+'</b> '+note;if(p.done&&p.clips.length)note+=(note?' · ':'')+p.done+' already converted';
    return'<tr><td>'+(p.clips.length?'<input type="checkbox" data-n="'+esc(p.name)+'" data-s="'+p.send+'" data-l="'+p.secs+'" checked aria-label="Convert '+esc(p.name)+'">':'')+'</td><td><b>'+esc(p.name)+'</b></td><td>'+esc(p.cast.voiceName||'—')+'</td><td>'+(p.clips.length||'')+'</td><td>'+(p.clips.length?fmtLen(p.secs):'')+'</td><td>'+(p.clips.length?'~'+credEst(p.send).toLocaleString():'')+'</td><td>'+note+'</td></tr>'+(p.old.length?'<tr class="again"><td><input type="checkbox" data-again="'+esc(p.name)+'" data-s="'+sendSecs(p.old)+'" data-l="'+secsOf(p.old)+'" aria-label="Convert '+esc(p.name)+' again"></td><td colspan="2">Convert again <span class="hint">the way ElevenLabs does it directly</span></td><td>'+p.old.length+'</td><td>'+fmtLen(secsOf(p.old))+'</td><td>~'+credEst(sendSecs(p.old)).toLocaleString()+'</td><td></td></tr>':'')}).join('');
  const bill=(tot,send)=>{const est=credEst(send);return(tot?'About <b>'+est.toLocaleString()+' credits</b> for '+fmtLen(tot)+' of takes. Voice Changer runs about 1,000 credits a minute. The booth trims the silence at each end of a take before it sends it.':todo.length?'Nothing ticked.':'Nothing new to convert.')+(XI.credits!=null?' You have '+XI.credits.toLocaleString()+' left.':'')+(XI.credits!=null&&est>XI.credits?' <b class="lbad">That\'s more than you have left.</b>':'')};
  const tot=todo.reduce((a,p)=>a+p.secs,0),send0=todo.reduce((a,p)=>a+p.send,0);
  const html='<p class="hint" style="margin:0 0 8px">'+(scope==='scene'?esc(scenes()[S.scene].title):'The whole story')+'. Only used takes on character tracks go, each character in one batch, the way ElevenLabs does it directly. Anything you set in the cast table goes with it.</p><div class="scroll"><table class="pf"><thead><tr><th></th><th>Character</th><th>Voice</th><th>Takes</th><th>Length</th><th>Credits</th><th>Check</th></tr></thead><tbody>'+(rows||'<tr><td colspan="7">No character takes yet.</td></tr>')+'</tbody></table></div><p id="cvBill" style="margin:10px 0 0">'+bill(tot,send0)+'</p>';
  if(!todo.length&&!redo.length){await askHtml('Convert with ElevenLabs',html,'');return}
  const count=()=>{const e=$('#cvBill');if(!e)return;let a=0,b=0;for(const x of $('#mBody').querySelectorAll('input[data-s]'))if(x.checked){a+=+x.dataset.l;b+=+x.dataset.s}e.innerHTML=bill(a,b)}; /* the bill is for what's ticked */
  $('#mBody').addEventListener('change',count);let yes;try{yes=await askHtml('Convert with ElevenLabs',html,'Convert')}finally{$('#mBody').removeEventListener('change',count)}if(!yes)return;
  const picked=new Set([...$('#mBody').querySelectorAll('input[data-n]')].filter(x=>x.checked).map(x=>x.dataset.n));
  const again=new Set([...$('#mBody').querySelectorAll('input[data-again]')].filter(x=>x.checked).map(x=>x.dataset.again));for(const p of plan){if(!picked.has(p.name))p.clips=[];if(again.has(p.name))p.clips=p.clips.concat(p.old)}
  let any=false;for(const p of plan)if(p.clips.length){const ok=await convertChar(p,scope,story0);any=any||ok;if(ok===null)break}
  if(any&&prefs.hear!=='conv'){prefs.hear='conv';savePrefs();renderHear()}
  renderConvLog();renderXi(true);ui();
  }finally{XI.job=null}
}
function env(d,hop){const n=Math.floor(d.length/hop),e=new Float32Array(n);for(let i=0;i<n;i++){let s=0;for(let j=i*hop,b=j+hop;j<b;j++)s+=d[j]*d[j];e[i]=Math.sqrt(s/hop)}return e}
function alignLag(a,b,sr){const hop=Math.round(sr*0.01),ea=env(a,hop),eb=env(b,hop),M=40,N=ea.length;let best=0,bv=-Infinity;for(let L=-M;L<=M;L++){let s=0;for(let i=0;i<N;i++){const j=i+L;if(j>=0&&j<eb.length)s+=ea[i]*eb[j]}if(s>bv){bv=s;best=L}}return best*hop/sr}
async function stsRun(v,cast,src,sr,fmt_){
  const fd=new FormData();fd.append('audio',new Blob([wav16(src,sr)],{type:'audio/wav'}),'booth.wav');fd.append('model_id',stsModel(cast));
  if(cast.accent>0)fd.append('accent_strength',String(cast.accent));if(cast.melody!=null)fd.append('melody_strength',String(cast.melody)); /* his own timing stays: cadence isn't sent */
  if(!ownVoice(cast))fd.append('voice_settings',JSON.stringify({stability:cast.stability,similarity_boost:cast.similarity,style:cast.style,use_speaker_boost:true}));
  if(cast.clean)fd.append('remove_background_noise','true');
  let r;try{r=await xi('/v1/speech-to-speech/'+encodeURIComponent(v.voice_id)+'?output_format='+(fmt_||'mp3_44100_192'),{method:'POST',body:fd})}
  catch(e){if(!fmt_&&/output.?format|tier|subscription/i.test(e.message+' '+e.code))return stsRun(v,cast,src,sr,'mp3_44100_128');throw e}
  const ab=await r.arrayBuffer();await ensureCtx();const buf=await A.ctx.decodeAudioData(ab),o=new Float32Array(buf.length);
  for(let ch=0;ch<buf.numberOfChannels;ch++){const x=buf.getChannelData(ch);for(let i=0;i<buf.length;i++)o[i]+=x[i]/buf.numberOfChannels}return o;
}
async function convertChar(p,scope,story0=S.story){
  /* Dec 15 2026: it can take a minute, and he may be in another title or have pressed Undo by the time it's back. Everything goes to the take it was made from, in the title it came from */
  const mine=it=>{const x=S.stories[story0]&&S.stories[story0].scenes[it.si];return x&&x.clips.find(c=>c.id===it.c.id)||it.c};for(const it of p.clips)it.c0={...it.c};
  const cast=p.cast,short=(cast.voiceName||cast.voiceId).split(/ - |,/)[0].trim();let v;
  try{v=await resolveVoice(cast.voiceName,cast.voiceId)}catch(e){flash('Couldn\'t reach ElevenLabs',e.message,'warn',10000);return null}
  if(!v){flash('Couldn\'t find '+short+' in ElevenLabs','Check the voice name in Cast & voices.','warn',10000);return false}
  if(!cast.voiceId){cast.voiceId=v.voice_id;markDirty()}
  await ensureCtx();const sr=A.ctx.sampleRate,GAP=CV.GAP,PAD=CV.PAD,MAX=CV.MAX;
  await loadTakes(p.clips.map(x=>x.c.takeId));for(const it of p.clips)it.sp=speechSpan(it.c);
  /* converting a line again is a step of its own: Undo brings the voice it had, Redo the new one. One step for the role, only in the scene he's in (changing scene clears Undo anyway) */
  const again=new Set(p.clips.filter(it=>it.si===S.scene&&S.story===story0&&it.c.conv&&convDone(it.c)).map(it=>it.c.id));let step=false,si1=S.scene;
  const land=(it,v)=>{if(again.size&&!step&&S.story===story0&&S.scene===si1&&again.has(it.c.id)){step=true;const w=JSON.stringify({...JSON.parse(snapClips()),cv:[...again]});S.undo.push(w);S.redo=[];MX.undo.push(JSON.stringify({...JSON.parse(MX.snap(false)),whole:w}));MX.redo=[]}mine(it).conv=v};
  const chunks=[];let cur=[],len=0;for(const it of p.clips){const d=it.sp.s1-it.sp.s0;if(cur.length&&len+d>MAX){chunks.push(cur);cur=[];len=0}cur.push(it);len+=d+GAP}if(cur.length)chunks.push(cur);
  const before=await xiCredits();let done=0,secs=0,sent=0,stopped=false;const scenesHit=new Set();
  for(let k=0;k<chunks.length&&!stopped;k++){
    const ch=chunks[k];flash('Converting '+p.name+' to '+short+'…','Batch '+(k+1)+' of '+chunks.length+'. Keep the booth open.','busy',180000);L.lastAct=performance.now();
    let n=Math.round(GAP*sr);const offs=[];for(const it of ch){offs.push(n/sr);n+=Math.round((it.sp.s1-it.sp.s0)*sr)+Math.round(GAP*sr)}
    const src=new Float32Array(n);sent+=n/sr;
    ch.forEach((it,j)=>{const tk=T.get(it.c.takeId);if(!tk)return;const r=tk.sr/sr,i0=Math.round(offs[j]*sr),Ln=Math.round((it.sp.s1-it.sp.s0)*sr),a=it.sp.s0*tk.sr;for(let q=0;q<Ln;q++){const kk=Math.floor(a+q*r);if(kk>=tk.data.length)break;src[i0+q]=tk.data[kk]}});
    let out=null;
    try{out=await stsRun(v,cast,src,sr)}catch(e){
      if((e.status===404||e.status===400||e.code==='voice_not_found')&&v.owner&&!v.inAccount){
        if(await ask('Add '+short+' to your ElevenLabs voices?','ElevenLabs wants this library voice in your account before the booth can use it. It takes one of your voice slots.','Add it')){
          try{await xi('/v1/voices/add/'+encodeURIComponent(v.owner)+'/'+encodeURIComponent(v.voice_id),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({new_name:cast.voiceName||short})});v.inAccount=true;const cc=voiceCache();for(const kk in cc)if(cc[kk].voice_id===v.voice_id)cc[kk].inAccount=true;voiceCacheSet(cc);out=await stsRun(v,cast,src,sr)}
          catch(e2){flash('ElevenLabs said no',e2.message,'warn',14000);stopped=true}
        }else stopped=true;
      }else{flash('ElevenLabs said no',e.message+(e.status===401?' Check the key in Cast & voices.':''),'warn',14000);stopped=true}
    }
    if(!out)break;
    const lag=alignLag(src,out,sr);
    for(let j=0;j<ch.length;j++){
      const it=ch[j],c=it.c0,o0=offs[j]+lag,base=c.in-PAD,segLen=Math.round((c.out-c.in+2*PAD)*sr),seg=new Float32Array(segLen);
      const xa=Math.max(base,it.sp.s0-GAP/2),xb=Math.min(c.out+PAD,it.sp.s1+GAP/2);
      for(let q=Math.round((xa-base)*sr),qe=Math.min(segLen,Math.round((xb-base)*sr));q<qe;q++){const oi=Math.round((o0+(base+q/sr-it.sp.s0))*sr);if(oi>=0&&oi<out.length)seg[q]=out[oi]}
      const id='cv-'+uid();addTake(id,seg,sr);const okLocal=await saveTake(id,seg,sr);
      land(it,{takeId:id,base,voiceName:cast.voiceName||short,voiceId:v.voice_id,sig:castSig(cast),cin:c.in,cout:c.out,at:Date.now(),local:!!okLocal});
      if(FS.state==='ok'){const path=takePath(story0,it.si,p.name,c.name+'-'+short,Date.now()).replace('/takes/','/converted/');try{FS.busy++;await fsWrite(path,wav24(seg,sr));S.files[id]=path}catch(e){fsFail(e)}finally{FS.busy--}}
      done++;secs+=c.out-c.in;scenesHit.add(it.si);
    }
    markDirty();
  }
  XI.did=(XI.did||0)+done;if(!done)return stopped?null:false;
  const after=await xiCredits(),used=before!=null&&after!=null&&before>=after?before-after:null;
  const s=S.stories[story0];(s.convLog||(s.convLog=[])).push({at:Date.now(),char:p.name,voice:cast.voiceName||short,voiceId:v.voice_id,takes:done,secs:+secs.toFixed(2),est:credEst(sent),used,model:stsModel(cast),accent:cast.accent>0?cast.accent:undefined,melody:cast.melody,own:ownVoice(cast),clean:!!cast.clean,scenes:[...scenesHit].sort((a,b)=>a-b).map(i=>S.parsed[story0][i].title).join(', ')});
  markDirty();await writeAiRows(story0);
  flash('Converted '+done+' take'+(done>1?'s':'')+' of '+p.name+' to '+short,step?'If you liked the earlier ones better, press Undo (Ctrl+Z).':'Above the tracks, Converted plays them. My voice plays your reads.','on done',9000);L.lastAct=performance.now();
  return true;
}
const csvCell=x=>{x=String(x==null?'':x);return/[",\r\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x};
async function writeAiRows(){
  if(FS.state!=='ok')return;const def=storyDef(S.story),rows=[['Date','Tool','What went in','What came out','Saved where','Used in','Notes']];
  for(const r of st().convLog||[]){const d=new Date(r.at),ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    rows.push([ds,'ElevenLabs Voice Changer ('+(r.model||'eleven_multilingual_sts_v2')+')','The author\'s performance of '+r.char+': '+r.takes+' take'+(r.takes>1?'s':'')+', '+fmtLen(r.secs),r.char+' in '+r.voice+' (voice ID '+r.voiceId+')',fsName()+'\\'+def.titleId+'\\converted',def.title+(r.scenes?': '+r.scenes:''),(r.used!=null?r.used.toLocaleString()+' credits (account before and after)':'about '+r.est.toLocaleString()+' credits (booth estimate)')+(r.model&&(r.accent!=null||r.melody!=null)?'. Accent '+pct(r.accent)+', melody '+pct(r.melody):'')+(r.own?'. The voice\'s own settings, as on ElevenLabs\' site':'')+'. Converted in Lazarus Voice Magic.'])}
  try{FS.busy++;await fsWrite(def.titleId+'/ai-log-rows.csv',rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n')}catch(e){fsFail(e)}finally{FS.busy--}
}
function renderConvLog(){
  const el=$('#convLog');if(!el||!st())return;const lg=(st().convLog||[]).slice(-10).reverse();
  el.innerHTML=lg.length?'<h3 class="sub" style="margin-top:12px">Conversions</h3><div class="scroll"><table class="pf"><thead><tr><th>When</th><th>Character</th><th>Voice</th><th>Takes</th><th>Length</th><th>Credits</th></tr></thead><tbody>'+lg.map(r=>'<tr><td>'+esc(timeOf(r.at))+'</td><td>'+esc(r.char)+'</td><td>'+esc(r.voice)+'</td><td>'+r.takes+'</td><td>'+fmtLen(r.secs)+'</td><td>'+(r.used!=null?r.used.toLocaleString():'~'+r.est.toLocaleString())+'</td></tr>').join('')+'</tbody></table></div><p class="hint" style="margin:6px 0 0">'+(FS.state==='ok'?'Each row is also in ai-log-rows.csv in your folder, ready for the AI Log.':'Link a folder (Storage) and these rows also go to ai-log-rows.csv for the AI Log.')+'</p>':'';
}
function renderHear(){const c=prefs.hear==='conv';$('#hMine').classList.toggle('on',!c);$('#hConv').classList.toggle('on',c)}

/* ---------- v10: Lazarus Voice Magic layout ---------- */
function coversLine(c,i){if(c.cue==null||i==null)return false;const b=c.cueEnd!=null?c.cueEnd:c.cue;if(i<c.cue||i>b)return false;if(c.cue===i)return true;const s=sc(),tr=s.tracks.find(t=>t.id===c.trackId),l=scenes()[S.scene].lines[i];return!!tr&&(tr.role==='scratch'||(!!l&&l.speakers.includes(tr.name)))}
function playLineKeeper(){const i=S.cue;if(i==null)return false;const s=sc(),l=scenes()[S.scene].lines[i];if(!l)return false;const cs=s.clips.filter(c=>!c.muted&&coversLine(c,i)),isScr=c=>(s.tracks.find(t=>t.id===c.trackId)||{}).role==='scratch';cs.sort((x,y)=>(isScr(x)-isScr(y))||((y.at||0)-(x.at||0)));if(!cs.length){toast('Line '+(i+1)+' has no take yet.');return true}playTake(cs[0].id,i);return true}
function spaceKey(){if(A.recording){play();return}if(PB.id){stopTake();renderTakes();return}if(document.body.classList.contains('read')&&!A.playing){playLineKeeper();return}play()}
function tpHear(){const ls=scenes()[S.scene].lines;let pj=null;for(let j=S.cue-1;j>=0;j--){const x=ls[j];if(x&&!x.note&&!x.sfx&&x.speakers&&x.speakers.length){pj=j;break}}if(pj==null)return;const la=lineAudio(S.scene,pj);if(!la)return toast('That line isn\'t recorded yet.');ensureCtx().then(()=>{stopTake();stopSources();const src=A.ctx.createBufferSource();src.buffer=audioBuf(la.tk);src.connect(A.master);src.start(A.ctx.currentTime+0.03,la.a0,la.len);A.sources.push(src);flash('▶ Line '+(pj+1)+' · '+ls[pj].speakers.join(' & '),'The line before yours.','play',la.len*1000+300)})}
function v10Chrome(s){
  const chip=$('#stChip');if(chip){chip.textContent=$('#lCap').textContent;const c=s.cls;chip.className='stchip '+(c.includes('rec')?'rec':c.includes('count')?'count':c.includes('play')?'play':c.includes('busy')?'busy':A.stream?'on':'off')}
  const rb=$('#bRec');if(rb){rb.textContent=A.recording?'■ Stop':(L.recLab||'● Record');rb.classList.toggle('on',!!A.recording)}
  document.body.classList.toggle('recording',!!A.recording&&!(A.ctx&&A.ctx.currentTime<A.recT0));
  document.body.classList.toggle('listening',!!A.recording&&(A.playIn!=null||A.recMode==='punch')&&!!A.ctx&&A.ctx.currentTime<A.recT0);
  if(L.pbId!==PB.id){L.pbId=PB.id;try{updateCard()}catch(e){}}
  try{renderFocus()}catch(e){}
}
function applyTheme(){const t=prefs.theme||'dark';if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;const b=$('#bTheme');if(b)b.textContent=t==='dark'?'☀':t==='light'?'☾':'A';if(b)b.title=t==='dark'?'Dark (click for light)':t==='light'?'Light (click to follow Windows)':'Follows Windows (click for dark)'}
function pillCheck(){const p=$('#checkPill');if(!p)return;const r=st()&&st().soundCheck;if(!r){p.className='pill';p.textContent='Sound check';return}const v=checkVerdict(r),worst=[v.room[0],v.lvl[0]].includes('bad')?'bad':[v.room[0],v.lvl[0]].includes('warn')?'warn':'ok';p.className='pill '+worst;p.textContent='room '+r.floor.toFixed(0)+' · loudest '+r.peak.toFixed(0)+(worst==='ok'?' ✓':'')}
function setup(open){document.body.classList.toggle('setup',open);if(open)setTimeout(()=>{const b=$('#bSetupClose');b&&b.focus()},50)}
function v10Init(){
  if(!prefs.v10){prefs.v10=1;prefs.tscope='line';if(!prefs.theme)prefs.theme='dark';savePrefs()}
  applyTheme();document.body.appendChild($('#pMic'));
  $('#bTheme').onclick=()=>{prefs.theme=(prefs.theme||'dark')==='dark'?'light':prefs.theme==='light'?'auto':'dark';savePrefs();applyTheme();bgDirty=true;draw()};
  $('#bLinePrev').onclick=()=>{if(!A.recording)moveCue(-1)};$('#bLineNext').onclick=()=>{if(!A.recording)moveCue(1)};
  $('#stChip').onclick=()=>{if(A.recording)stopRec();else if(A.stream)micOff();else connectMic()};
  $('#checkPill').onclick=()=>setup(true);$('#bSetup').onclick=()=>setup(!document.body.classList.contains('setup'));$('#bSetupClose').onclick=()=>setup(false);
  document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('#modal').hidden){$('#mNo').click();return}if(PK.open){closePick();return}if(LN.open){closeLines();return}if(FX.open){toggleFocus(false);return}if(document.body.classList.contains('setup'))setup(false)});
  document.addEventListener('mousedown',e=>{if(document.body.classList.contains('setup')&&!e.target.closest('#pMic')&&!e.target.closest('#bSetup')&&!e.target.closest('#checkPill')&&!e.target.closest('#modal'))setup(false)});
  $('#tsLine').onclick=()=>{prefs.tscope='line';savePrefs();renderTakes()};
  $('#now').addEventListener('click',e=>{const st_=e.target.closest('.star');if(st_){const c=sc().clips.find(x=>x.id===st_.dataset.keep);if(c&&!A.recording)keepFor(c);return}const ch=e.target.closest('.chip');if(ch){playTake(ch.dataset.take,ch.dataset.line!=null?+ch.dataset.line:null);return}const b=e.target.closest('[data-tp]');if(!b)return;if(b.dataset.tp==='playin'){prefs.playIn=prefs.playIn===false;savePrefs();$('#playIn').checked=prefs.playIn;renderNow();L.key='';light()}else if(b.dataset.tp==='hear')tpHear()});
  const _rc=renderCheck;renderCheck=function(show){_rc(show);pillCheck()};pillCheck();
  renderNow();renderTakes();
}
/* ---------- v13: line IDs, one file per take, the takes list ---------- */
function hash8(x){let h=0x811c9dc5;for(let i=0;i<x.length;i++){h^=x.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return h.toString(16).padStart(8,'0')}
function lineIdOf(si,i){const p=scenes()[si],l=p&&p.lines[i];if(!l)return null;return's'+(si+1)+'-'+hash8((l.speakers||[]).join('&')+'|'+l.text)}
function stampLine(c,si){if(c.cue==null||c.lineId)return c;const p=scenes()[si],l=p&&p.lines[c.cue];if(l){c.lineId=lineIdOf(si,c.cue);c.lineText=l.text}return c}
function sliceTake(d,sr,from,to){const a=Math.max(0,Math.floor(from*sr)),b=Math.min(d.length,Math.ceil(to*sr));return d.slice(a,b)}
function voiceFrames(d,sr){const hop=Math.round(sr*0.01),fr=[];let mx=-200;for(let i=0;i+hop<=d.length;i+=hop){let q=0;for(let j=i;j<i+hop;j++)q+=d[j]*d[j];const db=10*Math.log10(q/hop+1e-12);fr.push(db);if(db>mx)mx=db}const thr=Math.max(-50,mx-35),on=fr.map(x=>x>thr);
  /* v26: a voice is sound that lasts; a click or a beep (under ~150 ms) isn't */
  const sus=i=>{let n=0;for(let j=i;j<Math.min(on.length,i+20);j++)if(on[j])n++;return n>=15};return{on,sus}}
function onsetOf(d,sr){const {on,sus}=voiceFrames(d,sr);let k=-1;for(let i=0;i<on.length;i++)if(on[i]&&sus(i)){k=i;break}if(k<0)k=on.findIndex(x=>x);return k<0?0:clearOf(d,sr,Math.max(0,k*0.01-0.25),k*0.01)}
function voiceEndOf(d,sr){const {on,sus}=voiceFrames(d,sr),dur=d.length/sr;let k=-1;for(let i=on.length-1;i>=0;i--)if(on[i]&&sus(Math.max(0,i-19))){k=i;break}return k<0?dur:clearOf(d,sr,(k+1)*0.01,Math.min(dur,(k+1)*0.01+0.3),true)}
function takesCsv(){
  const s=st();if(!s)return'';const P=scenes(),rows=[['scene','scene_title','line','character','take','keeper','flagged','file','length_s','recorded','line_id','line_text','pickup_at_s','converted']];
  s.scenes.forEach((scn,si)=>{const p=P[si];if(!p)return;
    const cs=scn.clips.filter(c=>c.cue!=null&&!c.imported).sort((x,y)=>x.cue-y.cue||(x.at||0)-(y.at||0)||x.in-y.in);
    for(const c of cs){const tr=scn.tracks.find(t=>t.id===c.trackId);if(!tr||tr.role==='scratch')continue;const l=p.lines[c.cue];
      rows.push([si+1,p.title||'',c.cue+1,tr.name,c.takeNo||'',c.muted?'no':'yes',(s.pickups||[]).some(q=>q.si===si&&q.i===c.cue)?'yes':'no',(S.files[c.takeId]||'').split('/').pop(),(c.out-c.in).toFixed(2),c.at?new Date(c.at).toISOString():'',c.lineId||'',c.lineText||(l?l.text:''),c.pickupAt!=null?c.pickupAt:'',c.conv?'yes':'no'])}});
  return rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n'}

/* ---------- v13: where you are: status, flags, next needed, take keys ---------- */
function lineStatus(i){const p=scenes()[S.scene],l=p&&p.lines[i];if(!l||l.note||l.sfx||!l.speakers||!l.speakers.length)return null;if(isPickup(S.scene,i))return'flag';const list=lineTakeList(i);if(!list.length)return scratchFor(i)?'scratch':'none';return list.some(c=>!c.muted)?'keep':'aside'}
function progressInfo(){const ls=scenes()[S.scene].lines;let tot=0,keep=0,flag=0,scr=0;for(let i=0;i<ls.length;i++){const x=lineStatus(i);if(!x)continue;tot++;if(x==='flag')flag++;if(x==='scratch')scr++;if(x==='keep'||(x==='flag'&&lineTakeList(i).some(c=>!c.muted)))keep++}return{tot,keep,flag,scr}}
function decorateLines(){const box=$('#lines');if(!box)return;box.querySelectorAll('.ln[data-i]').forEach(el=>{const x=lineStatus(+el.dataset.i);if(x)el.dataset.st=x;else delete el.dataset.st});renderProg()}
function renderProg(){const el=$('#prog');if(!el||!S.story||!st())return;const p=progressInfo();if(!p.tot){el.innerHTML='';return}
  el.innerHTML='<button data-prog="lines" title="See every line and jump to one (L)">☰ All lines</button><span class="pg-meter" aria-hidden="true"><i style="width:'+Math.round(100*p.keep/p.tot)+'%"></i></span><span class="pg-txt">'+p.keep+' of '+p.tot+' lines have a keeper'+(p.scr?' · <b class="pg-scr"><i class="scrdot"></i>'+p.scr+' in the scratch read</b>':'')+(p.flag?' · '+p.flag+' flagged':'')+'</span><span class="grow"></span>'+(p.scr?'<button data-prog="promote" class="promote" title="Make the scratch read the keepers for this scene. You choose the lines first. Ctrl+Z puts it back.">⇢ Use as keepers</button>':'')+(p.keep<p.tot||p.flag?'<button data-prog="next" title="Next line that needs work (N)">Next line that needs work →</button>':'<span class="pg-done">★ Every line has a keeper</span>')}
function toggleFlag(i){const p=scenes()[S.scene],l=p&&p.lines[i];if(!l||l.note||l.sfx||!l.speakers||!l.speakers.length)return toast('Pick a spoken line first.',2000);const s_=st();pushUndo();
  if(isPickup(S.scene,i)){s_.pickups=s_.pickups.filter(q=>!(q.si===S.scene&&q.i===i));toast('Flag cleared from line '+(i+1)+'.',1800)}else{pickups().push({si:S.scene,i,at:Date.now()});toast('⚑ Line '+(i+1)+' flagged for a retake. N finds it later.',2200)}
  markDirty();renderLines();try{renderListen()}catch(e){}}
function nextNeeded(){const ls=scenes()[S.scene].lines,n=ls.length,mode=curMode(),f=$('#follow').checked||mode==='run',armed=(sc().tracks.find(t=>t.armed)||{}).name;if(!n)return;
  for(let k=1;k<=n;k++){const j=((S.cue<0?-1:S.cue)+k+n)%n,x=lineStatus(j);if(!x||x==='keep')continue;if(f&&armed&&!ls[j].speakers.includes(armed))continue;
    S.cue=j;if(mode==='line'&&!f){const b=(sc().tracks.find(t=>t.armed)||{}).id;armFor(j);if((sc().tracks.find(t=>t.armed)||{}).id!==b)markDirty()}renderLines();scrollCue();
    toast('Line '+(j+1)+' · '+ls[j].speakers.join(' & ')+(x==='flag'?' · flagged for a retake':x==='aside'?' · no take starred':x==='scratch'?' · in the scratch read, no keeper yet':' · not recorded yet'),2200);return}
  toast(f&&armed?'Every '+armed+' line in this scene has a keeper.':'Every line in this scene has a keeper. ★',2500)}
function playTakeNo(n){const i=S.cue,list=lineTakeList(i);if(!list.length)return toast('Line '+(i+1)+' has no takes yet.',2000);if(n>list.length)return toast('Line '+(i+1)+' has '+list.length+' take'+(list.length>1?'s':'')+'.',2000);const c=list[n-1];if(PB.id===c.id)stopTake();playTake(c.id,i)}
function cardTakes(i){const p=scenes()[S.scene],l=p&&p.lines[i];if(!l||l.note||l.sfx)return'';const list=lineTakeList(i),rec=!!A.recording,dis=rec?' disabled':'';
  const pills=list.map((c,n)=>'<span class="tkp'+(c.muted?'':' k')+(c.id===S.heard?' h':'')+(PB.id===c.id?' play':'')+'"><button class="tkplay" data-ptake="'+esc(c.id)+'" title="Play take '+(n+1)+(c.pickupAt!=null?', a pick-up':'')+' · '+durTxt(c.out-c.in)+'"'+dis+'>'+(PB.id===c.id?'❚❚ ':'▶ ')+(n+1)+(c.pickupAt!=null?'<sup>↺</sup>':'')+'</button><button class="tkstar" data-pkeep="'+esc(c.id)+'" title="'+(c.muted?'Make take '+(n+1)+' the keeper':'Take '+(n+1)+' is the keeper')+'"'+dis+'>'+(c.muted?'☆':'★')+'</button></span>').join('');
  const heard=S.heard&&list.find(c=>c.id===S.heard),playing=!rec&&PB.id&&PB.src&&list.find(c=>c.id===PB.id),flag=isPickup(S.scene,i);
  const sx=!list.length&&scratchFor(i),spill=sx?'<span class="tkp scr'+(PB.id===sx.c.id?' play':'')+'"><button class="tkplay" data-pscr="'+esc(sx.c.id)+'" title="Play this line from the scratch read · '+durTxt(sx.g.to-sx.g.from)+'"'+dis+'>'+(PB.id===sx.c.id?'❚❚ ':'▶ ')+'Scratch read</button></span><span class="hint">Saved. Not a keeper yet.</span><button data-card="promote" class="promote" title="Make this line\'s scratch read its keeper, on the character\'s track, at the time you read it. Ctrl+Z puts it back."'+dis+'>⇢ Use as keeper</button>':'';
  return'<div class="tk-strip"><span class="tk-lab">Takes</span>'+(pills||spill||'<span class="hint">None yet. Press R to record this line.</span>')+'<span class="grow"></span>'+
   '<button data-card="keep"'+(rec||!heard||!heard.muted?' disabled':'')+' title="Star the take you last heard (K)">★ Keep this one</button>'+
   '<button data-card="pickup" class="'+(playing?'hot':'')+'"'+(rec||!list.length?' disabled':'')+' title="Fix a slip without redoing the line (P)">'+(playing?'↺ Pick up here':'↺ Pick up…')+'</button>'+
   '<button data-card="flag" class="'+(flag?'flagged':'')+'"'+dis+' title="Flag this line for a retake (F)">'+(flag?'⚑ Flagged':'⚑ Flag')+'</button></div>'}
function updateCard(){const n=$('#now');if(!n)return;const old=n.querySelector('.tk-strip');if(!old)return;const h=document.createElement('div');h.innerHTML=cardTakes(S.cue);const nw=h.firstElementChild;if(nw)old.replaceWith(nw)}

/* ---------- v13: Focus view ---------- */
const FX={open:false,key:''};
function buildFocus(){if($('#focus'))return;const d=document.createElement('div');d.id='focus';d.hidden=true;
  d.innerHTML='<div class="fx-top"><span id="fxLight" class="fx-light">STANDBY</span><span id="fxWho" class="fx-who"></span><span id="fxTake" class="fx-take"></span><span class="grow"></span><button data-fx="prev" title="Previous line (↑)">↑ Previous</button><button data-fx="rec" id="fxRec" class="fx-rec">● Record</button><button data-fx="next" title="Next line (↓)">Next ↓</button><button data-fx="exit">Exit focus <kbd>Esc</kbd></button></div><div id="fxPrev" class="fx-prev" data-fx="prev" title="Previous line (↑)"></div><div id="fxLine" class="fx-line"></div><div id="fxNext" class="fx-next" data-fx="next" title="Next line (↓)"></div><div class="fx-keys"><span><b>R</b> record / stop</span><span><b>Enter</b> another take, while recording</span><span><b>P</b> pick up</span><span><b>↑ ↓</b> lines</span><span><b>Esc</b> leave focus</span></div>';
  document.body.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('[data-fx]');if(!b)return;b.blur();const a=b.dataset.fx;if(a==='exit')toggleFocus(false);else if(a==='rec'){A.recording?stopRec():startRec()}else if(a==='prev'){if(!A.recording)moveCue(-1)}else if(a==='next'){if(!A.recording)moveCue(1)}})}
function toggleFocus(on){buildFocus();const d=$('#focus');on=on==null?d.hidden:!!on;if(on&&!document.body.classList.contains('read')){const v=$('#vRead');v&&v.click()}d.hidden=!on;FX.open=on;document.body.classList.toggle('focusing',on);FX.key='';if(on)renderFocus()}
function renderFocus(){if(!FX.open)return;const d=$('#focus');if(!d||!S.story||!st())return;const ls=scenes()[S.scene].lines,i=A.recording&&A.recCue!=null?A.recCue:S.cue,l=ls[i];
  const rec=A.recording&&A.ctx&&A.ctx.currentTime>=A.recT0,listen=A.recording&&!rec,play=!A.recording&&(!!PB.id||A.playing);
  const lt=$('#fxLight'),lc='fx-light'+(rec?' rec':listen?' listen':play?' play':''),lx=rec?'● RECORDING':listen?(A.recMode==='punch'?'PICK-UP · LISTEN':'LISTEN'):play?'▶ PLAYING':'STANDBY';if(lt.className!==lc)lt.className=lc;if(lt.textContent!==lx)lt.textContent=lx;
  d.classList.toggle('rec',!!rec);
  const r=$('#fxRec'),rx=A.recording?'■ Stop':'● Record';if(r.textContent!==rx)r.textContent=rx;r.classList.toggle('stop',!!A.recording);
  if(!l){$('#fxWho').textContent='';$('#fxTake').textContent='';$('#fxLine').textContent='Pick a line.';return}
  const who=l.sfx?'SOUND':l.note?'NOTE':l.speakers.join(' & '),w=$('#fxWho');if(w.textContent!==who){w.textContent=who;w.style.color=l.speakers&&l.speakers.length?lineColor(l.speakers[0]):''}
  const list=lineTakeList(i),ki=list.findIndex(c=>!c.muted);
  const tx='line '+(i+1)+' · '+(A.recording&&(A.recMode==='line'||A.recMode==='dub')?'take '+rollNo():A.recording&&A.recMode==='punch'?'pick-up':list.length?list.length+' take'+(list.length>1?'s':'')+(ki>=0?' · ★ take '+(ki+1):''):'no takes yet')+(isPickup(S.scene,i)?' · ⚑ flagged':'');
  const tk=$('#fxTake');if(tk.textContent!==tx)tk.textContent=tx;
  const key=S.story+'|'+S.scene+'|'+i+'|'+innerWidth+'x'+innerHeight+'|'+l.text.length;
  if(key!==FX.key){FX.key=key;const spoken=x=>x&&!x.note&&!x.sfx&&x.speakers&&x.speakers.length,short=(x,m)=>{let t=x.text.replace(/\[[^\]]*\]\s*/g,'').trim();return t.length>m?t.slice(0,m).replace(/\s+\S*$/,'')+'…':t};
    let pj=null;for(let j=i-1;j>=0;j--)if(spoken(ls[j])){pj=j;break}let nj=null;for(let j=i+1;j<ls.length;j++)if(spoken(ls[j])){nj=j;break}
    $('#fxPrev').textContent=pj!=null?(pj+1)+' · '+ls[pj].speakers.join(' & ')+' · '+short(ls[pj],140):'';$('#fxNext').textContent=nj!=null?(nj+1)+' · '+ls[nj].speakers.join(' & ')+' · '+short(ls[nj],140):'';
    const t=$('#fxLine');t.innerHTML='<div class="fx-txt">'+fmtText(l.text)+'</div>';const x=t.firstElementChild;let fs=64;x.style.fontSize=fs+'px';while(fs>18&&x.offsetHeight>t.clientHeight){fs-=2;x.style.fontSize=fs+'px'}}
}
addEventListener('resize',()=>{if(FX.open){clearTimeout(FX.t);FX.t=setTimeout(()=>{FX.key='';renderFocus()},150)}});

/* ---------- v13: punch and roll ---------- */
const mmss=x=>{x=Math.max(0,x);return Math.floor(x/60)+':'+String(Math.floor(x%60)).padStart(2,'0')};
function quietBefore(d,sr,t,minT){const win=Math.round(sr*0.03),hop=Math.round(sr*0.01);let pk=0;const a=Math.max(0,Math.round((t-8)*sr)),b=Math.min(d.length,Math.round(t*sr));for(let i=a;i<b;i++){const v=Math.abs(d[i]);if(v>pk)pk=v}const thr=Math.max(pk*0.03,1e-4),lo=Math.max(0,Math.round((Math.max(minT+0.1,t-1.5))*sr));
  for(let e=Math.round((t-0.05)*sr);e-win>=lo;e-=hop){let q=0;for(let i=e-win;i<e;i++)q+=d[i]*d[i];if(Math.sqrt(q/win)<thr)return(e-win/2)/sr}
  return Math.max(minT+0.05,t-0.25)}
async function resampleTo(d,sr0,sr){const len=Math.max(1,Math.round(d.length*sr/sr0)),oc=new OfflineAudioContext(1,len,sr),b=oc.createBuffer(1,d.length,sr0);b.copyToChannel(d,0);const x=oc.createBufferSource();x.buffer=b;x.connect(oc.destination);x.start();return(await oc.startRendering()).getChannelData(0)}
function pickupKey(){
  if(A.recording||A.saving)return;
  if(PB.id&&PB.src&&A.ctx){const f=findClip(PB.id),c=f&&f.c;if(c&&f.si===S.scene&&c.cue!=null){if(c.dub||c.imported)return toast('Pick-ups work on line takes.',2500);const pos=Math.min(c.out,(PB.a0!=null?PB.a0:c.in)+(A.ctx.currentTime-PB.t0));return punchAt(c,pos)}}
  const list=lineTakeList(S.cue),c=list.find(x=>!x.muted)||list[list.length-1];if(!c)return toast('Line '+(S.cue+1)+' has no take yet. Press R to record it first.',3000);
  playTake(c.id,S.cue);toast('Listen, and click ↺ Pick up here (or press P) just before the slip.',4000)}
async function punchAt(c,pos){
  if(A.recording||A.saving)return;if(!T.has(c.takeId))await loadTakes([c.takeId]);const tk0=T.get(c.takeId);if(!tk0)return toast('That take\'s audio is missing from this browser.');
  if(!await micReady())return;stopTake();if(A.playing)stopPlay();stopSources();
  const P=Math.max(c.in+0.05,Math.min(c.out-0.02,quietBefore(tk0.data,tk0.sr,pos,c.in))),pre=Math.min(+(prefs.preroll||4),P-c.in);
  const t=A.ctx.currentTime+0.08;if(pre>0.05){const src=A.ctx.createBufferSource();src.buffer=audioBuf(tk0);src.connect(A.master);src.start(t,P-pre,pre);A.sources.push(src)}
  const T0=t+Math.max(0,pre),tr=sc().tracks.find(x=>x.id===c.trackId),cue=c.cue!=null?c.cue:S.cue;
  A.punch={clipId:c.id,P};A.recMode='punch';A.recCue=cue;A.marks=[{i:cue,at:T0}];A.recName=tr?tr.name:'';A.recTrack=c.trackId;A.recPos=S.playhead;A.recT0=T0;A.capture='take';A.playIn=null;
  capStart(T0);A.t0=T0;A.pos0=S.playhead;A.playing=true;A.recording=true;L.msg=null;L.lastAct=performance.now();ui();renderLines();
}
async function stopPunch(){
  A.recording=false;A.saving=true;const early=A.ctx.currentTime<A.recT0,pu=A.punch;A.punch=null;
  try{
    await capStop();A.capture=null;stopSources();A.playing=false;
    const rec=capJoin(),sr=A.ctx.sampleRate,f=pu&&findClip(pu.clipId),c=f&&f.c;
    if(early||!c){ui();renderLines();toast(early?'Pick-up cancelled. Nothing changed.':'That take is gone. Nothing changed.',3000);return}
    const lat=latMs()/1000,first=A.first??A.recT0,off=Math.max(0,Math.round((A.recT0-first+lat)*sr));
    if(rec.length-off<sr*0.3){ui();renderLines();toast('Too short to keep. Nothing changed.',3000);return}
    if(!T.has(c.takeId))await loadTakes([c.takeId]);const tk0=T.get(c.takeId);if(!tk0){toast('That take\'s audio is missing from this browser. Nothing changed.',4000);return}
    let orig=tk0.data;if(tk0.sr!==sr)orig=await resampleTo(orig,tk0.sr,sr);
    const a=Math.round(c.in*sr),pi=Math.min(orig.length,Math.round(pu.P*sr)),head=Math.max(0,pi-a),xf=Math.min(Math.round(0.02*sr),head,off),tail=rec.length-off,out=new Float32Array(head+tail);
    out.set(orig.subarray(a,pi),0);
    for(let k=0;k<xf;k++){const w=(k+1)/(xf+1),j=head-xf+k;out[j]=orig[a+j]*Math.cos(w*Math.PI/2)+rec[off-xf+k]*Math.sin(w*Math.PI/2)}
    out.set(rec.subarray(off),head);
    const id=uid();addTake(id,out,sr);setSaved('Saving the pick-up…');const ok=await saveTake(id,out,sr);
    const s_=sc();pushUndo();
    const no=Math.max(0,...s_.clips.filter(x=>x.trackId===c.trackId&&!x.imported&&(x.mode||'line')===(c.mode||'line')&&x.cue===c.cue).map(x=>x.takeNo||0))+1;
    let pk=0;for(let i=0;i<out.length;i++){const v=Math.abs(out[i]);if(v>pk)pk=v}
    const at_=+(pu.P-c.in).toFixed(2);
    const nc={trackId:c.trackId,takeId:id,muted:false,at:Date.now(),mode:c.mode||'line',takeNo:no,local:!!ok,id:uid(),start:c.start,in:0,out:out.length/sr,peak:pk,cue:c.cue,cueEnd:c.cueEnd,pickupAt:at_,from:c.id,...micNote(rec,sr)};
    nc.name='Line '+(c.cue+1)+' · take '+no+' · pick-up at '+mmss(at_);stampLine(nc,S.scene);
    const was_=onPlaces()||nc.cue==null?null:inUse(s_,nc.trackId,nc.cue,endCue(nc));
    for(const x of s_.clips)if(x.trackId===nc.trackId&&!x.muted&&!x.dub&&coversLine(x,nc.cue))x.muted=true;
    if(was_)takeOver(s_,nc,was_);else placeInScript(s_,nc);s_.clips.push(nc);clearPickupLines(S.scene,new Set([nc.cue]));
    S.lastTake=nc.id;S.selClip=nc.id;S.heard=null;
    markDirty();ui();renderLines();
    if(FS.state==='ok'&&await fsWriteTake(S.story,S.scene,nc))markDirty();
    if(nc.phone)phoneWarn(nc.mic);else toast('Pick-up joined at '+mmss(at_)+'. Take '+((lineTakeList(nc.cue).indexOf(nc)+1)||no)+' is the keeper; the original is kept.',4000);
  }finally{A.saving=false;L.lastAct=performance.now();renderTakes()}
}

/* ---------- v13.2: full runs follow your voice ---------- */
const VF={rec:null,want:false,words:[],cur:-1,hAt:-1,heard:[],base:0,interim:[],finN:0,used:false,moved:false,fails:0,clone:null,warned:false};
const VF_NUM={'0':'zero','1':'one','2':'two','3':'three','4':'four','5':'five','6':'six','7':'seven','8':'eight','9':'nine','10':'ten','11':'eleven','12':'twelve','13':'thirteen','14':'fourteen','15':'fifteen','16':'sixteen','17':'seventeen','18':'eighteen','19':'nineteen','20':'twenty','30':'thirty','40':'forty','50':'fifty','60':'sixty','70':'seventy','80':'eighty','90':'ninety','100':'hundred'};
function vfSR(){return window.SpeechRecognition||window.webkitSpeechRecognition||null}
function vfAvail(){return !!vfSR()}
function vfOn(){return prefs.voiceFollow!==false&&vfAvail()}
function vfBtn(){if(!vfAvail())return'';const on=vfOn();return'<button data-l="vf" aria-pressed="'+on+'" title="The booth listens and moves to the next line as you finish each one">'+(on?'✓ ':'')+'Follow my voice</button>'}
function vfToks(t){return String(t||'').replace(/\[[^\]]*\]|\([^)]*\)/g,' ').toLowerCase().replace(/[’']/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,' ').trim().split(/\s+/).filter(Boolean).map(w=>VF_NUM[w]||w)}
function vfEq(a,b){if(a===b)return true;if(a.length<4||b.length<4)return false;if(a.length>=6&&b.length>=6&&a.slice(0,5)===b.slice(0,5))return true;if(Math.abs(a.length-b.length)>1)return false;let i=0,j=0,d=0;while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue}if(++d>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++}}return d+(a.length-i)+(b.length-j)<=1}
/* Dec 17 2026: a line of one word wasn't recognised, twice running, and the card stayed there while he waited. What a word sounds like: its consonants, the way they're said */
function vfSnd(w){const v=/^[aeiou]/.test(w)?'a':'';return v+w.replace(/^kn/,'n').replace(/^wr/,'r').replace(/ph/g,'f').replace(/gh/g,'').replace(/tch|ch|sh/g,'j').replace(/c(?=[eiy])/g,'s').replace(/ck|c|q/g,'k').replace(/x/g,'ks').replace(/z/g,'s').replace(/[aeiouyhw]/g,'').replace(/(.)\1+/g,'$1')}
function vfSounds(a,b){const x=vfSnd(a),y=vfSnd(b);return b.length>=4&&y.length>=3&&(x===y||x===y+'s'||x+'s'===y)}
function vfBuild(from,tr,mode){const ls=scenes()[S.scene].lines,w=[];for(let i=from;i!=null&&i<ls.length;i=findLine(i+1,1,tr,mode)){const l=ls[i];if(l.sfx)continue;const t=vfToks(l.text);t.forEach((x,k)=>w.push({w:x,line:i,first:k===0,last:k===t.length-1,k}))}return w}
function vfScore(T,W,e){const lo=Math.max(0,e-11),S_=W.slice(lo,e),m=T.length,n=S_.length;const dp=[];for(let i=0;i<=m;i++){dp.push(new Array(n+1).fill(0))}
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)dp[i][j]=vfEq(T[i-1].w,S_[j-1].w)?dp[i-1][j-1]+1:Math.max(dp[i-1][j],dp[i][j-1]);
  let best=null;for(let k=Math.max(0,m-4);k<m;k++)if(vfEq(T[k].w,W[e].w)){const sc_=dp[k][n]+1;if(!best||sc_>=best.s)best={s:sc_,g:T[k].g}}return best}
function vfTrack(){if(!VF.want||!A.recording||A.ctx.currentTime<A.recT0)return;const W=VF.words;if(!W.length||VF.cur>=W.length-1)return;
  const G=VF.heard.map((w,k)=>({w,g:VF.base+k})).concat(VF.interim.map((w,k)=>({w,g:VF.base+VF.heard.length+k})));
  /* Chrome changes its mind about what it heard, and a word fewer moves every word after it up: the last word it counted is found again, or the next one would look like one it already had */
  if(VF.hW!=null){const at=g=>G.find(x=>x.g===g),x=at(VF.hAt);if(!x||!vfEq(x.w,VF.hW))for(let d=1;d<=3;d++){const y=at(VF.hAt-d);if(y&&vfEq(y.w,VF.hW)){VF.hAt-=d;break}}}
  const T=G.slice(-8);if(!T.length||T[T.length-1].g<=VF.hAt)return;
  let best=-1,bs=null;const hi=Math.min(W.length-1,VF.cur+30);
  for(let e=VF.cur+1;e<=hi;e++){const r=vfScore(T,W,e);if(r&&r.g>VF.hAt&&(!bs||r.s>bs.s)){bs=r;best=e}}
  const jump=best-VF.cur;
  if(best<0||!(bs.s>=4||(bs.s>=3&&jump<=12)||(bs.s>=2&&jump<=4)||(bs.s>=1&&jump<=2))){
    /* not the word itself. On the last word of a line the card would stay put, so there it's enough that it sounds like it (in one word or two), or, after the rest of a longer line, that he said something */
    const n=W[VF.cur+1],N=T.filter(x=>x.g>VF.hAt);if(!n.last)return;let g=null;
    for(let k=0;k<N.length&&g==null;k++){if(vfSounds(N[k].w,n.w))g=N[k].g;else if(N[k+1]&&vfSounds(N[k].w+N[k+1].w,n.w))g=N[k+1].g}
    if(g==null&&n.k>=2&&VF.hW!=null&&vfEq(VF.hW,W[VF.cur].w))g=N[0].g;
    if(g==null)return;best=VF.cur+1;bs={g}}
  VF.cur=best;VF.hAt=bs.g;VF.hW=(T.find(x=>x.g===bs.g)||{}).w;vfMove()}
function vfMove(){const W=VF.words,c=VF.cur,done=c>=W.length-1,target=done?W[c].line:W[c+1].line;
  if(A.recCue==null||target<=A.recCue){if(done&&W[c].last&&!VF.warned){VF.warned=true;const top=readTop();toast('That\'s the last line of this run. Press R to stop'+(top!=null?', or ⌫ to read it again from line '+(top+1):'')+'.',4000)}return}
  const lines=[...new Set(W.filter(x=>x.line>A.recCue&&x.line<=target).map(x=>x.line))];VF.moved=true;for(const i of lines)markAt(i,true)}
function vfJump(i){if(!VF.want)return;let k=VF.words.findIndex(x=>x.line===i);if(k<0&&VF.words.length&&i<VF.words[0].line){VF.words=vfBuild(i,sc().tracks.find(t=>t.id===A.recTrack),A.recMode);k=VF.words.findIndex(x=>x.line===i)} /* a line above the one he began on: the booth listens for it too */
  if(k<0)return;VF.cur=k-1;VF.hAt=VF.base+VF.heard.length+VF.interim.length-1;VF.hW=null;VF.warned=false}
function vfStart(cue,tr,mode){vfStop();const SR=vfSR();if(!SR)return;VF.words=vfBuild(cue,tr,mode);VF.cur=-1;VF.hAt=-1;VF.hW=null;VF.heard=[];VF.base=0;VF.interim=[];VF.fails=0;VF.warned=false;if(!VF.words.length)return;VF.want=true;VF.used=true;
  vfOpen();
  setTimeout(()=>{if(VF.want)VF.hAt=Math.max(VF.hAt,VF.base+VF.heard.length+VF.interim.length-1)},Math.max(0,(A.recT0-A.ctx.currentTime)*1000))}
function vfOpen(){const SR=vfSR();if(!SR||!VF.want)return;let r;try{r=new SR()}catch(e){VF.want=false;return}
  r.lang='en-US';r.continuous=true;r.interimResults=true;r.maxAlternatives=5; /* its other guesses too: the one with his words in it wins */
  const pick=res=>{const n=res.length||1;if(n<2)return res[0].transcript;const E=VF.words.slice(Math.max(0,VF.cur-11),VF.cur+9).map(x=>x.w);let t=res[0].transcript,s=-1;for(let k=0;k<n;k++){const q=vfToks(res[k].transcript).filter(w=>E.some(e=>vfEq(w,e))).length;if(q>s){s=q;t=res[k].transcript}}return t};
  VF.finN=0;
  r.onresult=e=>{if(VF.rec!==r)return;for(let k=VF.finN;k<e.results.length;k++){if(!e.results[k].isFinal)break;VF.heard.push(...vfToks(pick(e.results[k])));VF.finN=k+1}
    const it=[];for(let k=VF.finN;k<e.results.length;k++)if(!e.results[k].isFinal)it.push(...vfToks(pick(e.results[k])));VF.interim=it;
    if(VF.heard.length>300){VF.base+=150;VF.heard=VF.heard.slice(150)}VF.fails=0;vfTrack()};
  r.onerror=e=>{if(VF.rec!==r)return;const er=e.error||'';if(er==='not-allowed'||er==='service-not-allowed'||er==='language-not-supported'||er==='audio-capture'){VF.want=false;toast('The booth can\'t follow your voice here (Chrome said: '+er+'). Keep reading and press ↓ as you start each line.',8000);ui()}
    else if(er==='network'){if(++VF.fails>2){VF.want=false;toast('Following your voice needs the internet on this computer, and it dropped. Press ↓ as you start each line.',8000);ui()}}};
  r.onend=()=>{if(VF.rec!==r)return;VF.rec=null;VF.heard.push(...VF.interim);VF.interim=[];if(VF.clone){VF.clone.stop();VF.clone=null}if(VF.want&&A.recording)setTimeout(()=>{if(VF.want&&A.recording&&!VF.rec)vfOpen()},150);ui()};
  VF.rec=r;let tk=null;try{const t0=A.stream&&A.stream.getAudioTracks()[0];tk=t0&&t0.clone?t0.clone():null}catch(e){tk=null}
  try{if(tk){VF.clone=tk;r.start(tk)}else r.start()}catch(e){if(VF.clone){VF.clone.stop();VF.clone=null}try{r.start()}catch(e2){VF.rec=null;VF.want=false}}
  ui()}
function vfStop(){VF.want=false;const r=VF.rec;VF.rec=null;if(r)try{r.abort()}catch(e){}if(VF.clone){try{VF.clone.stop()}catch(e){}VF.clone=null}}

/* ---------- v13.2: which take? ---------- */
const PK={open:false,line:null,track:null,sel:0,list:[],seq:0};
function buildPick(){if($('#pick'))return;const d=document.createElement('div');d.id='pick';d.hidden=true;d.className='ovl';
  d.innerHTML='<div class="ovl-box pick-box" role="dialog" aria-modal="true" aria-labelledby="pkTitle"><div class="ovl-head"><h3 id="pkTitle"></h3><button class="ovl-x" data-pk="later" title="Decide later (Esc)" aria-label="Decide later">✕</button></div><div class="pk-line" id="pkLine"></div><div class="pk-rows" id="pkRows"></div><div class="pk-foot"><button data-pk="all">▶ Play them in a row</button><button data-pk="again">● Another take</button><span class="grow"></span><button data-pk="later">Decide later</button><button data-pk="use" class="pk-use" id="pkUse"></button></div><div class="ovl-keys"><span><b>1</b>–<b>9</b> hear a take</span><span><b>Space</b> play / stop</span><span><b>Enter</b> use it and go on</span><span><b>R</b> another take</span><span><b>Esc</b> decide later</span></div></div>';
  document.body.appendChild(d);
  d.addEventListener('click',e=>{const b=e.target.closest('[data-pk]');if(b){b.blur();const a=b.dataset.pk,n=+b.dataset.n;if(a==='play')pickPlay(n);else if(a==='pick')pickUse(n);else if(a==='use')pickUse(PK.sel);else if(a==='all')pickPlayAll();else if(a==='again')pickAgain();else if(a==='later')closePick();return}
    const row=e.target.closest('.pk-row');if(row)pickPlay(+row.dataset.n);else if(e.target===d)closePick()})}
function openPick(line,trackId){buildPick();PK.list=lineTakeList(line).filter(c=>c.trackId===trackId);if(PK.list.length<2)return;PK.line=line;PK.track=trackId;const k=PK.list.findIndex(c=>!c.muted);PK.sel=k<0?PK.list.length-1:k;PK.open=true;$('#pick').hidden=false;document.body.classList.add('overlaid');renderPick()}
function renderPick(){if(!PK.open)return;const l=scenes()[S.scene].lines[PK.line],tr=sc().tracks.find(t=>t.id===PK.track);
  $('#pkTitle').textContent='Line '+(PK.line+1)+' · '+(tr?tr.name:'')+': which take?';$('#pkLine').innerHTML=l?fmtText(l.text):'';
  $('#pkRows').innerHTML=PK.list.map((c,n)=>'<div class="pk-row'+(n===PK.sel?' sel':'')+(PB.id===c.id?' play':'')+'" data-n="'+n+'"><button class="pk-play" data-pk="play" data-n="'+n+'" title="Hear take '+(n+1)+' ('+(n+1)+')">'+(PB.id===c.id?'❚❚':'▶')+' Take '+(n+1)+'</button><span class="pk-len">'+durTxt(c.out-c.in)+'</span>'+(c.peak!=null&&c.peak>=0.989?'<b class="lbad">clipped</b>':c.peak!=null&&dbfs(c.peak)<-16?'<b class="lwarn">quiet</b>':'')+(c.phone?'<b class="lwarn">phone quality</b>':'')+(c.pickupAt!=null?'<span class="pk-tag">pick-up</span>':'')+'<span class="grow"></span>'+(c.muted?'':'<span class="pk-star">★ keeper now</span>')+'<button class="pk-pick" data-pk="pick" data-n="'+n+'">Use this one</button></div>').join('');
  $('#pkUse').textContent='Use take '+(PK.sel+1)+' and go on ↓'}
function pickPlay(n){const c=PK.list[n];if(!c)return;PK.seq++;PK.sel=n;if(PB.id===c.id){stopTake();renderTakes();renderPick()}else playTake(c.id,PK.line).then(renderPick)}
async function pickPlayAll(){const my=++PK.seq;for(let n=0;n<PK.list.length;n++){if(!PK.open||PK.seq!==my)return;PK.sel=n;if(PB.id)stopTake();await playTake(PK.list[n].id,PK.line);renderPick();
  await new Promise(r=>{const iv=setInterval(()=>{if(!PB.id||PK.seq!==my||!PK.open){clearInterval(iv);r()}},80)});if(PK.seq!==my||!PK.open)return;renderPick();await new Promise(r=>setTimeout(r,300))}}
function closePick(){if(!PK.open)return;PK.open=false;PK.seq++;const d=$('#pick');if(d)d.hidden=true;if(!LN.open)document.body.classList.remove('overlaid');if(PB.id){stopTake();renderTakes()}}
function pickUse(n){const c=PK.list[n];if(!c)return;closePick();if(c.muted)keepFor(c);else toast('★ Take '+(n+1)+' stays the keeper.',1800);scrollCue()}
function pickAgain(){const line=PK.line,tid=PK.track;closePick();const s_=sc();s_.tracks.forEach(t=>t.armed=t.id===tid);S.selTrack=tid;S.cue=line;renderHeads();renderLines();scrollCue();startRec()}
function pickKey(e){const k=e.key;e.preventDefault();
  if(/^[1-9]$/.test(k)){if(+k<=PK.list.length)pickPlay(+k-1)}
  else if(k===' '){if(PB.id){PK.seq++;stopTake();renderTakes();renderPick()}else pickPlay(PK.sel)}
  else if(k==='Enter')pickUse(PK.sel);
  else if(k==='ArrowDown'||k==='ArrowRight'){pickPlay(Math.min(PK.list.length-1,PK.sel+1))}
  else if(k==='ArrowUp'||k==='ArrowLeft'){pickPlay(Math.max(0,PK.sel-1))}
  else if(k==='r'||k==='R')pickAgain()}

/* ---------- v13.2: all lines ---------- */
const LN={open:false,sel:0,typed:'',tt:0};
function buildLines(){if($('#lnav'))return;const d=document.createElement('div');d.id='lnav';d.hidden=true;d.className='ovl';
  d.innerHTML='<div class="ovl-box lnav-box" role="dialog" aria-modal="true" aria-labelledby="lnTitle"><div class="ovl-head"><h3 id="lnTitle"></h3><span class="ln-typed" id="lnTyped"></span><button class="ovl-x" data-ln="close" title="Close (Esc)" aria-label="Close">✕</button></div><div class="ln-list" id="lnList"></div><div class="ovl-keys"><span>Click a line to go there</span><span><b>↑ ↓</b> move</span><span><b>Enter</b> go</span><span>type a <b>number</b> to jump</span><span><b>Esc</b> close</span></div></div>';
  document.body.appendChild(d);
  d.addEventListener('click',e=>{const x=e.target.closest('[data-ln]');if(x){closeLines();return}const r=e.target.closest('.lnr');if(r){linesGo(+r.dataset.i);return}if(e.target===d)closeLines()})}
function openLines(){buildLines();LN.open=true;LN.sel=Math.max(0,S.cue);LN.typed='';$('#lnav').hidden=false;document.body.classList.add('overlaid');renderLinesNav(true)}
function closeLines(){if(!LN.open)return;LN.open=false;const d=$('#lnav');if(d)d.hidden=true;if(!PK.open)document.body.classList.remove('overlaid')}
function renderLinesNav(center){const p=scenes()[S.scene],mark={keep:'★',none:'○',aside:'☆',flag:'⚑',scratch:'<i class="scrdot"></i>'};
  $('#lnTitle').textContent=p.title+' · '+p.lines.length+' lines';$('#lnTyped').textContent=LN.typed?'Go to line '+LN.typed+' · Enter':'';
  $('#lnList').innerHTML=p.lines.map((l,i)=>{const st_=lineStatus(i),who=l.sfx?'SOUND':l.note?'NOTE':l.speakers.join(' & ');return'<div class="lnr'+(i===S.cue?' cur':'')+(i===LN.sel?' sel':'')+(l.sfx||l.note?' quiet':'')+'" data-i="'+i+'"><span class="n">'+(i+1)+'</span><span class="m '+(st_||'')+'">'+(st_?mark[st_]:'')+'</span><span class="w" style="color:'+(l.speakers.length?lineColor(l.speakers[0]):'var(--mute)')+'">'+esc(who)+'</span><span class="t">'+esc(l.text)+'</span></div>'}).join('');
  const el=$('#lnList').querySelector('.lnr.sel');if(el)el.scrollIntoView({block:center?'center':'nearest'})}
function linesGo(i){const p=scenes()[S.scene];if(!p.lines[i])return;closeLines();const el=$('#lines').querySelector('.ln[data-i="'+i+'"]');if(el)el.click();else{S.cue=i;renderLines()}scrollCue()}
function linesKey(e){const k=e.key,n=scenes()[S.scene].lines.length;e.preventDefault();
  if(/^[0-9]$/.test(k)){clearTimeout(LN.tt);LN.typed=(LN.typed+k).replace(/^0+/,'').slice(0,4);const t=+LN.typed;if(t>=1&&t<=n)LN.sel=t-1;renderLinesNav(true);LN.tt=setTimeout(()=>{LN.typed='';renderLinesNav(false)},2500)}
  else if(k==='Backspace'){LN.typed=LN.typed.slice(0,-1);renderLinesNav(false)}
  else if(k==='ArrowDown'){LN.sel=Math.min(n-1,LN.sel+1);LN.typed='';renderLinesNav(false)}
  else if(k==='ArrowUp'){LN.sel=Math.max(0,LN.sel-1);LN.typed='';renderLinesNav(false)}
  else if(k==='Enter')linesGo(LN.sel);
  else if(k==='l'||k==='L')closeLines()}

/* ---------- v13.2: the card's line buttons ---------- */
$('#now').addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(!g||A.recording)return;const btn=e.target.closest('button');if(btn&&!btn.classList.contains('tp-go'))return;const i=+g.dataset.go,el=$('#lines').querySelector('.ln[data-i="'+i+'"]');if(el)el.click();else{S.cue=i;renderLines()}scrollCue()});

/* ---------- v13: wiring ---------- */
{const _rl=renderLines;renderLines=function(){_rl.apply(this,arguments);try{decorateLines()}catch(e){}}}
{const _rt=renderTakes;renderTakes=function(){const r=_rt.apply(this,arguments);try{updateCard()}catch(e){}return r}}
$('#now').addEventListener('click',e=>{const b=e.target.closest('[data-ptake],[data-pkeep],[data-pscr],[data-card]');if(!b||b.disabled)return;
  if(b.dataset.pscr){if(PB.id===b.dataset.pscr){stopTake();renderTakes()}else playTake(b.dataset.pscr,S.cue);return}
  if(b.dataset.ptake){if(PB.id===b.dataset.ptake){stopTake();renderTakes()}else playTake(b.dataset.ptake,S.cue);return}
  if(b.dataset.pkeep){const c=sc().clips.find(x=>x.id===b.dataset.pkeep);if(c&&!A.recording&&c.muted)keepFor(c);return}
  const a=b.dataset.card;if(a==='keep'){const c=S.heard&&sc().clips.find(x=>x.id===S.heard);if(c&&c.muted)keepFor(c)}else if(a==='pickup')pickupKey();else if(a==='flag')toggleFlag(S.cue);else if(a==='promote'){const x=scratchFor(S.cue);if(x)promoteScratch(x.c,false,S.cue)}});
$('#prog').addEventListener('click',e=>{const b=e.target.closest('[data-prog]');if(!b)return;b.blur();if(b.dataset.prog==='lines')openLines();else if(b.dataset.prog==='promote')promoteScratch(null,true);else nextNeeded()});
$('#bFocus').addEventListener('click',e=>{e.currentTarget.blur();toggleFocus(true)});
{const pm=$('#pMic');if(pm){const row=document.createElement('div');row.className='row v13set';row.innerHTML='<label class="hint">Pick-up lead-in <select id="prerollSel" aria-label="Pick-up lead-in">'+[2,3,4,5,6,8].map(n=>'<option value="'+n+'">'+n+' seconds</option>').join('')+'</select></label><span class="grow"></span><label class="hint"><input type="checkbox" id="pickAskCb"> Ask which take after a line has more than one</label><label class="hint"><input type="checkbox" id="vfCb"> Full runs follow my voice</label><span class="hint" title="Chrome sends the sound to Google\'s speech service to turn it into words, so it needs the internet. The booth keeps none of it.">(uses Chrome\'s speech service)</span><span class="hint">Light or dark</span>';pm.appendChild(row);row.appendChild($('#bTheme'));const vc=$('#vfCb');vc.checked=vfOn();vc.disabled=!vfAvail();vc.onchange=()=>{prefs.voiceFollow=vc.checked;savePrefs();ui()};const pa=$('#pickAskCb');pa.checked=prefs.pickAsk!==false;pa.onchange=()=>{prefs.pickAsk=pa.checked;savePrefs()};const ps=$('#prerollSel');ps.value=String(prefs.preroll||4);ps.onchange=()=>{prefs.preroll=+ps.value;savePrefs()}}}

/* ---------- v12: hear the takes of a line ---------- */
function scratchFor(i){const s=sc(),scr=s&&s.tracks.find(t=>t.role==='scratch');if(!scr)return null;let best=null;
  for(const c of s.clips){if(c.trackId!==scr.id||c.muted||c.cue==null)continue;const b=c.cueEnd!=null?c.cueEnd:c.cue;if(i<c.cue||i>b)continue;
    const g=scratchSegs(c).find(x=>x.i===i);if(g&&(!best||(c.at||0)>(best.c.at||0)))best={c,g}}
  return best}
function lineTakeList(i){const s=sc(),l=scenes()[S.scene].lines[i];return s.clips.filter(c=>{const tr=s.tracks.find(t=>t.id===c.trackId);return tr&&tr.role!=='scratch'&&coversLine(c,i)&&(c.cue===i||(l&&l.speakers.includes(tr.name)))}).sort((x,y)=>(x.at||0)-(y.at||0)||(x.takeNo||0)-(y.takeNo||0)||x.in-y.in)}
function takeStep(d){
  const i=S.cue,list=lineTakeList(i);if(!list.length)return toast('Line '+(i+1)+' has no takes yet. Press R to record one.',2500);
  let k=list.findIndex(c=>c.id===S.heard);if(k<0){k=list.findIndex(c=>!c.muted);if(k<0)k=list.length-1}else k=Math.max(0,Math.min(list.length-1,k+d));
  const c=list[k];if(PB.id===c.id)stopTake();playTake(c.id,i);
  toast('Take '+(k+1)+' of '+list.length+(c.muted?'':' · ★ keeper')+'. ← → for the others, K to star this one.',2200);
}
/* ---------- v9: the keeper ---------- */
/* ---------- v13.3: a scratch read becomes the keepers ---------- */
function scratchSegs(c){
  if(c.cue==null)return[];
  if(!c.marks||!c.marks.length)return(c.cueEnd==null||c.cueEnd===c.cue)?[{i:c.cue,from:c.in,to:c.out}]:[];
  const ms=marksOf(c).slice().sort((x,y)=>x.t-y.t),o=[];
  for(let j=0;j<ms.length;j++){const from=j===0?c.in:Math.max(c.in,markIn(ms[j])),to=Math.min(c.out,j+1<ms.length?Math.max(from+0.05,markOut(ms[j+1])):c.out);if(to-from>=0.15)o.push({i:ms[j].i,from,to})}
  return o;
}
function askPromote(lo,hi,info){return inTurn(res=>{$('#mYes').hidden=false;$('#mNo').textContent='Cancel';
  $('#mTitle').textContent='Use this scratch read as the keepers?';
  $('#mBody').innerHTML='<p>Each line goes onto its character\'s track at the moment you read it, and becomes that line\'s keeper. The scratch read stays as it is.</p>'
    +'<p class="pr-row"><label>From line <input type="number" id="prFrom" min="'+(lo+1)+'" max="'+(hi+1)+'" value="'+(lo+1)+'"></label> <label>to line <input type="number" id="prTo" min="'+(lo+1)+'" max="'+(hi+1)+'" value="'+(hi+1)+'"></label></p>'
    +'<p class="pr-row rad"><label><input type="radio" name="prMode" value="fill" checked> Only lines that don\'t have a keeper yet</label><label><input type="radio" name="prMode" value="replace"> Every line in that range. The keepers you have now are set aside, not deleted.</label></p>'
    +'<p class="hint">'+info+'</p>';
  $('#mYes').textContent='Use as keepers';$('#modal').hidden=false;
  const done=v=>{$('#modal').hidden=true;$('#mYes').onclick=$('#mNo').onclick=null;res(v)};
  $('#mYes').onclick=()=>{let a=Math.round(+$('#prFrom').value)-1,b=Math.round(+$('#prTo').value)-1;if(!(a>=lo&&a<=hi))a=lo;if(!(b>=lo&&b<=hi))b=hi;if(a>b){const t=a;a=b;b=t}
    const m=document.querySelector('input[name=prMode]:checked');done({from:a,to:b,mode:m?m.value:'fill'})};
  $('#mNo').onclick=()=>done(null);
})}
async function promoteScratch(c,all,only){
  if(A.recording)return;const s=sc(),scr=all?s.tracks.find(t=>t.role==='scratch'):s.tracks.find(t=>t.id===c.trackId);if(!scr||scr.role!=='scratch'||(!all&&c.cue==null))return;
  const srcs=all?s.clips.filter(x=>x.trackId===scr.id&&!x.muted&&x.cue!=null):c.grp?s.clips.filter(x=>x.grp===c.grp&&!x.muted&&x.trackId===c.trackId):[c];
  if(!srcs.length)return toast('This scene has no scratch read yet.',3000);
  await held('the scratch read is opening',()=>loadTakes(srcs.map(x=>x.takeId)));if(sc()!==s||A.recording)return;if(srcs.some(x=>!T.get(x.takeId)))return toast('That take\'s audio is missing from this browser.');
  const ls=scenes()[S.scene].lines,segs0=srcs.flatMap(x=>scratchSegs(x).map(g=>({...g,src:x}))).filter(g=>ls[g.i]&&!ls[g.i].note&&ls[g.i].speakers&&ls[g.i].speakers.length),byLine={};
  for(const g of segs0){const o=byLine[g.i];if(!o||(g.src.at||0)>(o.src.at||0))byLine[g.i]=g}
  const segs=Object.values(byLine).sort((x,y)=>x.i-y.i);
  if(!segs.length)return toast('This scratch read has no line marks to cut at. Read it again with ↓ or voice follow on.',5000);
  const lo=Math.min(...segs.map(g=>g.i)),hi=Math.max(...segs.map(g=>g.i));
  const trOf=g=>s.tracks.find(t=>t.role==='char'&&t.name===ls[g.i].speakers[0]);
  const hasKeeper=g=>{const ct=trOf(g);return!!ct&&s.clips.some(x=>x.trackId===ct.id&&!x.muted&&!x.dub&&clipLines(x,ct).includes(g.i))};
  const who=[...new Set(segs.map(g=>ls[g.i].speakers[0]))],nk=segs.filter(hasKeeper).length;
  const info='Lines '+(lo+1)+(hi>lo?'–'+(hi+1):'')+' · '+esc(who.join(', '))+'. '+(nk===1?'1 of these lines has a keeper already.':nk?nk+' of these lines have keepers already.':'None of these lines has a keeper yet.')+(all?' To hear a line first, use ▶ Scratch read on its card.':' To hear a line first, click its number under Play a line on this take.')+' Ctrl+Z puts everything back.';
  const r=only!=null?{from:only,to:only,mode:'fill'}:await askPromote(lo,hi,info);if(!r)return;
  if(sc()!==s)return; /* he went to another scene while it asked */
  return held('the scratch read is being cut',async()=>{
  const plan=[],missing=new Set();let skipped=0;
  for(const g of segs){if(g.i<r.from||g.i>r.to)continue;const ct=trOf(g);if(!ct){missing.add(ls[g.i].speakers[0]);continue}if(r.mode==='fill'&&hasKeeper(g)){skipped++;continue}plan.push({g,ct})}
  if(!plan.length)return toast(skipped?'Every line in that range already has a keeper. Choose Every line to replace them.':'No lines in that range to use.',5000);
  const made=[];let n=0;if(plan.length>8)toast('Cutting '+plan.length+' lines…',20000);
  for(const {g,ct} of plan){
    const tk=T.get(g.src.takeId),d=sliceTake(tk.data,tk.sr,g.from,g.to),nid=uid();addTake(nid,d,tk.sr);const local=!!(await saveTake(nid,d,tk.sr));
    let pk=0;for(let q=0;q<d.length;q++){const v=Math.abs(d[q]);if(v>pk)pk=v}
    made.push({ct,g,clip:{id:uid(),trackId:ct.id,takeId:nid,muted:false,at:Date.now()+(n++),mode:'line',start:+(g.src.start+(g.from-g.src.in)).toFixed(3),in:0,out:d.length/tk.sr,peak:pk,cue:g.i,cueEnd:g.i,local,fromScratch:g.src.grp||g.src.id}});
  }
  pushUndo();let replaced=0;
  for(const {ct,g,clip} of made){
    for(const x of s.clips)if(x.trackId===ct.id&&!x.muted&&!x.dub&&clipLines(x,ct).includes(g.i)){x.muted=true;replaced++}
    clip.takeNo=Math.max(0,...s.clips.filter(x=>x.trackId===ct.id&&!x.imported&&x.cue===g.i).map(x=>x.takeNo||0))+1;
    clip.name='Line '+(g.i+1)+' · from the scratch read';
    stampLine(clip,S.scene);s.clips.push(clip);
  }
  try{clearPickupLines(S.scene,new Set(made.map(m=>m.g.i)))}catch(e){}
  S.selClip=made[0].clip.id;S.selTrack=made[0].ct.id;
  after();renderTakes();
  if(FS.state==='ok'){let w=false;for(const m of made)if(await fsWriteTake(S.story,S.scene,m.clip))w=true;if(w)markDirty()}
  const ids=made.map(m=>m.g.i+1),chars=[...new Set(made.map(m=>m.ct.name))];
  let msg=(ids.length===1?'Line '+ids[0]+' is':'Lines '+ids[0]+'–'+ids[ids.length-1]+' are')+' now the keeper'+(ids.length>1?'s':'')+' for '+chars.join(', ')+', at the times you read '+(ids.length>1?'them':'it')+'. The scratch read stays.';
  if(replaced)msg+=' '+replaced+' earlier take'+(replaced>1?'s are':' is')+' set aside.';
  if(skipped)msg+=' '+skipped+' line'+(skipped>1?'s':'')+' kept the keeper'+(skipped>1?'s':'')+' you had.';
  if(missing.size)msg+=' No track for '+[...missing].join(', ')+'.';
  toast(msg+' Ctrl+Z puts it back.',7000);
  });
}
/* Dec 12 2026: a retake of one line inside a straight read replaces only that line.
   The read is cut at its line marks into pieces; the pieces for the retaken lines are set aside
   (they stay in the take list to choose back), and the rest of the read stays in use. */
function carveRun(s,x,lo,hi,cut=true,si=S.scene){
  if(!x.marks||x.marks.length<2)return null;
  const ms=marksOf(x,si).slice().sort((p,q)=>p.t-q.t).filter(m=>m.t<x.out-0.05);if(!ms.length)return null;
  const key=i=>i<lo?0:i>hi?2:1,segs=ms.map((m,j)=>({i:m.i,k:key(m.i),m,from:j===0?x.in:Math.max(x.in,markIn(m)),to:j+1<ms.length?Math.max(x.in,markOut(ms[j+1])):x.out}));
  if(!cut&&segs.some(g=>g.k===1))return null;
  const groups=[];for(const g of segs){const last=groups[groups.length-1];if(last&&last.k===g.k)last.segs.push(g);else groups.push({k:g.k,segs:[g]})}
  /* a line he skipped in the read has no sound in it, so there's nothing to cut out: the read just stops counting as having that line */
  if(groups.length<2&&!(cut&&groups[0].k!==1&&x.cue<=hi&&endCue(x)>=lo))return null;const k=s.clips.indexOf(x);if(k<0)return null;const out=[];
  for(const gr of groups){const f=gr.segs[0].from,t=gr.segs[gr.segs.length-1].to;if(t-f<0.05)continue;const ls=gr.segs.map(g=>g.i);
    const c={...x,id:uid(),in:f,out:t,start:r3(x.start+(f-x.in)),cue:Math.min(...ls),cueEnd:Math.max(...ls),marks:gr.segs.length>1?gr.segs.map(g=>({...g.m})):undefined,muted:gr.k===1?true:!!x.muted,carvedFrom:x.carvedFrom||x.id};
    delete c.words;delete c.lineId;delete c.lineText;delete c.lineEndText;c.name=clipLabel(c);stampLine(c,si);out.push(c)} /* a piece carries its own line's words, not the read's first line's */
  if(!out.length)return null;s.clips.splice(k,1,...out);return out}
function keepClip(c){
  if(c.lost)return toast('Those words aren\'t in the script now, so there\'s no line to put it on. Put the line back in the script and the take comes back with it.',7000);
  const s=sc(),tr=s.tracks.find(t=>t.id===c.trackId);const set=new Set(c.cue!=null?saidLines(c,tr):[]);
  const lay0=layPairs(s);pushUndo();const lost_=tidyTake(c); /* dead air and clicks around the voice go as he chooses it. Undo brings them back */
  const tk_=c.muted&&!c.dub&&!isScr(s,c)&&c.cue!=null&&!onPlaces(),had=new Set(s.clips);let was=tk_?inUse(s,c.trackId,c.cue,endCue(c)):null;
  c.muted=false;
  if(set.size)for(const x of s.clips.slice()){if(x!==c&&x.trackId===c.trackId&&!x.muted&&!x.dub&&x.marks){const xl=saidLines(x,tr);if(xl.some(i=>set.has(i))&&xl.some(i=>!set.has(i)))carveRun(s,x,Math.min(...set),Math.max(...set))}}
  if(tk_&&!was)was=s.clips.find(x=>!had.has(x)&&x.muted&&x.trackId===c.trackId&&x.cue===c.cue&&endCue(x)===endCue(c))||null; /* the piece of a straight read it stands in for */
  if(was){const hole=holeAfter(s,was);takeOver(s,c,was);if(hole)tailBy(s,endCue(c),-hole)}
  else if(tk_&&s.clips.some(x=>x!==c&&!x.muted&&x.cue!=null&&!isScr(s,x)&&(x.cue>endCue(c)?x.start<c.start+c.out-c.in-0.05:endCue(x)<c.cue&&x.start+x.out-x.in>c.start+0.05))){const i0=c.in;placeInScript(s,c);c.in=i0} /* the line had no take in use and its old spot is taken: it goes between its neighbours */
  for(const x of s.clips){if(x===c||x.trackId!==c.trackId||x.muted||x.dub)continue;const xl=x.cue!=null?saidLines(x,tr):[];if(xl.some(i=>set.has(i)))x.muted=true}
  try{layFix(s,S.scene,lay0)}catch(e){console.warn('lay',e)} /* a read that runs over another voice's line opens up for it now. It used to wait for the next time the scene was opened, and then lines moved by themselves */
  markDirty();bgDirty=true;ui();renderLines();renderTakes();
  toast('★ '+(tr?tr.name+' · ':'')+c.name+' is the keeper.'+(lost_>0.3?' '+lost_.toFixed(1)+' s of dead air trimmed off.':''),2800);
}
/* ---------- v8: next line, hear the line before, play through ---------- */
function nextSpoken(i){const ls=scenes()[S.scene].lines,s=sc();for(let j=i;j<ls.length;j++){const l=ls[j];if(!l||l.note||l.sfx||!l.speakers||!l.speakers.length)continue;if(s.tracks.some(t=>t.role==='char'&&l.speakers.includes(t.name)))return j}return null}
function armFor(i){const s=sc(),l=scenes()[S.scene].lines[i];if(!l)return;const cur=s.tracks.find(t=>t.armed);if(cur&&l.speakers.includes(cur.name))return;const nt=s.tracks.find(t=>t.role==='char'&&l.speakers.includes(t.name));if(nt){s.tracks.forEach(t=>t.armed=t===nt);S.selTrack=nt.id;renderHeads()}}
async function hearPrev(){
  if(A.recording)return;const mode=curMode(),tr=recTrackFor(mode),nc=tr?findLine(Math.max(0,S.cue),1,tr,mode):null;if(nc==null)return;
  const pj=prevSpoken(nc,tr.name),la=pj!=null?lineAudio(S.scene,pj):null;if(!la)return toast('That line isn\'t recorded yet.');
  await ensureCtx();stopTake();stopSources();const src=A.ctx.createBufferSource();src.buffer=audioBuf(la.tk);src.connect(A.master);src.start(A.ctx.currentTime+0.03,la.a0,la.len);A.sources.push(src);
  const pl=scenes()[S.scene].lines[pj];flash('▶ Line '+(pj+1)+' · '+pl.speakers.join(' & '),'This is the line before yours.','play',la.len*1000+300);
}
async function fillOutputs(){
  const sel=$('#outSel');if(!sel)return;
  if(!(window.AudioContext&&AudioContext.prototype.setSinkId)){sel.closest('label').hidden=true;return}
  try{const ds=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audiooutput'&&d.deviceId!=='default'&&d.deviceId!=='communications');
    sel.innerHTML='<option value="">Windows default</option>'+ds.map((d,i)=>'<option value="'+esc(d.deviceId)+'">'+esc(d.label||('Output '+(i+1)))+'</option>').join('');
    {const byId=ds.find(d=>d.deviceId===prefs.outDev),byName=!byId&&prefs.outLabel?ds.find(d=>devName(d.label)===devName(prefs.outLabel)):null,here=byId||byName;
     if(byName&&byName.deviceId!==prefs.outDev){prefs.outDev=byName.deviceId;savePrefs()}
     sel.value=here?prefs.outDev:'';
     if(prefs.outDev||prefs.outLabel){if(here){if(A.ctx&&A.ctx.sinkId!==prefs.outDev)await applyOut()}else if(A.ctx&&A.ctx.sinkId){await sinkTo('');toast(shortDev(prefs.outLabel)+' is off, so the sound goes where Windows sends it. It comes back when they do.',6000)}}}
    hearCheck(ds,await navigator.mediaDevices.enumerateDevices())}catch(e){}
}
async function applyOut(){
  return sinkTo(prefs.outDev||'');
}
async function sinkTo(id){
  /* Dec 15 2026: choosing the speakers that are already chosen, while the sound engine starts, can leave Chrome's engine paused for good: the first Play of a session was silent, with the playhead stuck.
     So: leave them alone if they're right, and wake the engine after a change. */
  try{if(A.ctx&&A.ctx.setSinkId&&A.ctx.sinkId!==id){A.turning=true;try{await A.ctx.setSinkId(id);if(A.ctx.state!=='running')await A.ctx.resume()}finally{A.turning=false}}}catch(e){const sel=$('#outSel');if(sel)sel.value='';try{if(A.ctx.sinkId)await A.ctx.setSinkId('')}catch(e2){}toast((prefs.outLabel?shortDev(prefs.outLabel)+' isn\'t there':'Couldn\'t switch to that output')+'. Playing through the Windows default.',6000)} /* what he chose is kept: they're only switched off */
  try{if(XI.audio&&XI.audio.setSinkId)await XI.audio.setSinkId(id)}catch(e){}
}
/* ---------- v7: wiring ---------- */
function v7Init(){
  $('#playIn').checked=prefs.playIn!==false;$('#playIn').onchange=e=>{prefs.playIn=e.target.checked;savePrefs()};
  $('#bCheck').onclick=soundCheck;renderCheck(false);
  renderHear();
  $('#hMine').onclick=$('#hConv').onclick=e=>{prefs.hear=e.currentTarget.id==='hConv'?'conv':'mine';savePrefs();renderHear();if(A.playing&&!A.recording)seek(curPos());bgDirty=true;draw();renderTakes()};
  $('#bPickup').onclick=markPickup;
  $('#bStory').onclick=playStory;$('#bMix').onclick=exportStory;
  $('#gapSel').onchange=e=>{prefs.gap=+e.target.value;savePrefs()};
  $('#bRespace').onclick=()=>{if(A.recording)return;pushUndo();respace(S.scene);markDirty();layout();ui();toast('Timing replaced: lines re-spaced '+GAPV()+' s apart in this scene. Ctrl+Z puts it back.',4000)};
  $('#bRespaceAll').onclick=async()=>{if(A.recording)return;if(!await ask('Replace the timing in every scene?','Lays out the used takes in every scene of this story again, '+GAPV()+' s apart, in script order. Lines kept from a scratch read keep their own timing, and overdubs stay where they are. Ctrl+Z only works on the scene you have open, so this can\'t be undone.','Replace the timing'))return;st().scenes.forEach((_,i)=>respace(i));markDirty();layout();ui();toast('Every scene re-spaced.',3000)};
  $('#pkList').onclick=async e=>{const b=e.target.closest('button');if(!b)return;const row=b.closest('.pk'),si=+row.dataset.si,i=+row.dataset.i;
    if(b.dataset.a==='x'){if(si===S.scene)pushUndo();st().pickups=pickups().filter(p=>!(p.si===si&&p.i===i));markDirty();renderListen();renderLines();return}
    if(si!==S.scene)await openScene(si);const l=scenes()[S.scene].lines[i];S.cue=i;if(l&&l.speakers.length){const t=sc().tracks.find(x=>x.name===l.speakers[0]);if(t)sc().tracks.forEach(x=>x.armed=x===t)}ui();renderLines();scrollCue()};
  $('#xiSave').onclick=async()=>{const v=$('#xiKeyIn').value.trim();if(!v)return toast('Paste the key into the box first.');xiSetKey(v);$('#xiKeyIn').value='';
    try{await xi('/v1/voices');loadAcctVoices();toast('ElevenLabs accepted the key. It\'s saved in this Chrome only.',5000)}catch(e){if(e.code==='invalid_api_key'||(e.status===401&&!/permission/i.test(e.message))){xiSetKey('');toast('ElevenLabs didn\'t accept that key. Copy it again from ElevenLabs and paste it.',8000)}else toast('Key saved. ElevenLabs said: '+e.message,9000)}
    renderXi(true)};
  $('#xiKeyIn').onkeydown=e=>{if(e.key==='Enter')$('#xiSave').click()};
  $('#xiForget').onclick=async()=>{if(!await ask('Forget the ElevenLabs key?','The booth removes it from this Chrome. Converted takes stay. You can paste a key again any time.','Forget it'))return;xiSetKey('');renderXi()};
  $('#bConvScene').onclick=()=>convertFlow('scene');$('#bConvStory').onclick=()=>convertFlow('story');
  $('#castTable').addEventListener('click',e=>{const b=e.target.closest('[data-hear]');if(!b)return;const c=castOf(b.closest('tr').dataset.n);hearVoice(c.voiceName,c.voiceId)});
  const _cm=connectMic;connectMic=async function(...a){const ok=await _cm.apply(this,a);if(A.stream&&!V7.checked&&!V7.reminded){const r=st()&&st().soundCheck;if(!r||new Date(r.at).toDateString()!==new Date().toDateString()){V7.reminded=true;toast('New session? Run a sound check first: press Sound check, bottom left. It takes 20 seconds.',7000)}}return ok};
  renderXi(false);renderConvLog();renderListen();updateBanner();
  fillOutputs();$('#outSel').onchange=async e=>{prefs.outDev=e.target.value;prefs.outLabel=e.target.value?e.target.selectedOptions[0].textContent:'';savePrefs();await applyOut();toast(e.target.value?'Playing through '+e.target.selectedOptions[0].textContent+'.':'Playing through the Windows default.',3000)};
  try{navigator.mediaDevices.addEventListener('devicechange',fillOutputs)}catch(e){}
  {const _cm2=connectMic;connectMic=async function(...a){const ok=await _cm2.apply(this,a);fillOutputs();return ok}}
}

/* ---------- boot ---------- */
(async()=>{
  const B=await bootRead(),C=B.why?await bootAsk(B):B;if(C.empty){window.__openedEmpty=true;try{if(DB.db)DB.db.close()}catch(e){}DB.db=null;DB.ok=false}
  const ok=DB.ok;
  let saved=C.saved||null;
  if(saved&&saved.stories){S.stories=saved.stories;S.pps=saved.pps||40;S.files=saved.files||{}}if(saved&&saved.company)S.company=saved.company;
  if(ok&&fsSupported){const h=await idbGet('meta','dir');if(h){FS.dir=h;let p='prompt';try{p=await h.queryPermission({mode:'readwrite'})}catch(e){}FS.state=p==='granted'?'ok':'need'}}
  fsUi();
  $('#zoom').value=S.pps;
  const sid=saved&&storyDef(saved.story)?saved.story:DATA.stories[0].id;
  S.story=sid;for(const s of DATA.stories)initStory(s.id);S.story=sid;
  await openScene(saved&&saved.story===sid?Math.min(saved.scene||0,scenes().length-1):0);
  if(!ok)setSaved('Not saving: export before you close',true);else setSaved('Ready');
  showLatency();requestAnimationFrame(tick);v7Init();v10Init();
  let seen=false;try{seen=!!localStorage.getItem('mpbooth.help7')}catch(e){}if(!seen&&!FRAMED)openHelp();
  if(C.fromFolder){const n=FS.state==='ok'?await fsFillTakes(S.files):0;await openScene(S.scene);toast('Your sessions are back, from the copy in your folder'+(C.saved.savedAt?', saved '+new Date(C.saved.savedAt).toLocaleString([], {month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'')+'.'+(n?' '+n+' recording'+(n>1?'s':'')+' came back with them.':''),12000)}
  if(FS.state==='ok')fsBackfill();liveOffer().catch(e=>console.warn('live',e));
  if(location.protocol!=='file:'&&!window.isSecureContext)toast('Open this file straight from your computer in Chrome so the mic works.',8000);
})();
}
</script>
