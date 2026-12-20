/* ---------- steady (Dec 15 2026) ----------
   When something around Voice Magic stops for a moment (Google Drive, Chrome's storage, the mic, the computer's sound), it says so, keeps what he recorded, and carries on by itself when it's back.
   Until Dec 15 one hiccup from Drive switched the folder off until he picked it again, and one refusal from Chrome left the session unsaved until his next change. */
const wait_=ms=>new Promise(r=>setTimeout(r,ms));
/* the folder: after a failed write it looks again every few seconds, and when it answers everything that was missed goes in */
let fsAT=null,fsAN=0;const PLANS_DUE=new Set();
function fsAgain(now){
  if(FS.state!=='err'||!FS.dir)return;if(fsAT){if(!now)return;clearTimeout(fsAT)}
  fsAT=setTimeout(async()=>{fsAT=null;if(FS.state!=='err'||!FS.dir)return;if(A.recording||A.saving)return fsAgain();
    try{const p=await FS.dir.queryPermission({mode:'readwrite'});if(p!=='granted'){FS.state='need';fsUi();return}
      FS.looked=null;await fsWriteState({...stateSnap(),savedAt:Date.now()})}
    catch(e){fsAN++;return fsAgain()}
    fsAN=0;FS.state='ok';fsUi();await fsBackfill();await plansOut();
    if(FS.state==='ok')toast('Your folder is back, and everything is caught up.',5000)},now?50:[4000,8000,15000,30000][Math.min(3,fsAN)])}
addEventListener('focus',()=>fsAgain(true));document.addEventListener('visibilitychange',()=>{if(!document.hidden)fsAgain(true)});
/* Chrome's storage: a session or a recording it refused is tried again until it's in */
let svN=0;const UNSAVED=new Set();
async function idbAgain(){try{if(DB.db)DB.db.close()}catch(e){}if(!await idbOpen())DB.ok=!!DB.db}
function stateRetry(){svN++;clearTimeout(saveT);saveT=setTimeout(async()=>{await idbAgain();saveState()},[1500,4000,10000,20000][Math.min(3,svN-1)])}
async function unsavedAgain(){
  for(const id of [...UNSAVED]){const tk=T.get(id);if(!tk){UNSAVED.delete(id);continue}if(!await idbPut('takes',id,{sr:tk.sr,data:tk.data}))return;
    UNSAVED.delete(id);INIDB.add(id);let hit=false;for(const k in S.stories)for(const x of S.stories[k].scenes)for(const c of x.clips)if(c.takeId===id&&c.local===false){c.local=true;hit=true}if(hit){markDirty();renderTakes()}}}
setInterval(()=>{if(UNSAVED.size&&!A.recording&&!A.saving)unsavedAgain()},5000);
/* a recording that isn't in Chrome but is in his folder comes from there */
async function takeFromFolder(id){const p=S.files[id];if(!p||FS.state!=='ok')return false;try{const r=await readWav(await fsReadFile(p));addTake(id,r.data,r.sr);await saveTake(id,r.data,r.sr);return true}catch(e){return false}}
/* his mic: if the one he picked isn't there, nothing is recorded on another one until he's been told, once */
function micMissing(){const want=devName(prefs.micLabel||'');if(!want||!A.stream)return null;const t=A.stream.getAudioTracks()[0],now=devName(t.label||''),id=(t.getSettings?t.getSettings():{}).deviceId;
  if(now===want||(prefs.micDev&&id===prefs.micDev)){A.micTold=null;return null}return{want,now:now||'another mic'}}
/* is his own mic plugged in? */
async function micHere(){try{const devs=(await navigator.mediaDevices.enumerateDevices()).filter(d=>d.kind==='audioinput'),b=bestMic(devs);return!!b&&devName(b.label)===devName(prefs.micLabel||'')}catch(e){return false}}
/* Dec 18 2026: "sometimes when I put the thing back in, Voice Magic doesn't recognize the Sennheiser." Windows says once that a mic is back. If he was reading just then, or it wasn't ready yet, that was the only chance, and he stayed on the computer's mic.
   So while his mic is missing it's looked for every second, between takes */
let seeking=false,seekN=0; /* five tries: if another program is holding the mic, it doesn't nag */
async function micSeek(){if(seeking||A.recording||A.saving||A.arming||A.capture||!(A.micLost||micMissing())||(seekN>=5&&A.plugAt===A.seekAt))return;if(A.plugAt!==A.seekAt){A.seekAt=A.plugAt;seekN=0}seeking=true;
  try{if(await micHere()&&!A.recording&&!A.arming){seekN++;if(await connectMic()&&!micMissing()){seekN=0;A.micLost=false;toast('Back on '+devName(prefs.micLabel)+'.',4000);ui()}}}catch(e){}finally{seeking=false}}
setInterval(micSeek,1000);
const shortDev=l=>{const m=/\(([^()]+)\)/.exec(devName(l||''));return(m&&!/^bluetooth$/i.test(m[1])?m[1]:devName(l||'')).trim()};
/* he chose to go on with another mic: each take says so, so it can't go unnoticed for eighteen of them */
function micRemind(){const m=micMissing();if(m)toast('This is on “'+m.now+'”, not your '+shortDev(m.want)+'.',5000)}
/* the Sennheiser has a headphone socket of its own, so plugging it in takes the sound away from his Bluetooth headphones, and he had to pull the mic out to hear anything. Offered once */
function hearCheck(outs,all){let bar=$('#hearBar');const def=(all.find(d=>d.kind==='audiooutput'&&d.deviceId==='default')||{}).label||'',tr=A.stream&&A.stream.getAudioTracks()[0],mic=shortDev((tr&&tr.label)||prefs.micLabel||''),
    bt=outs.find(d=>/bluetooth/i.test(d.label)&&!/hands-free/i.test(d.label)),on=!prefs.outDev&&!prefs.outLabel&&!prefs.outNo&&tr&&mic&&bt&&shortDev(bt.label)!==mic&&shortDev(def.replace(/^Default - /i,''))===mic;
  if(!on||A.recording){if(bar)bar.hidden=true;return}
  if(!bar){bar=document.createElement('div');bar.id='hearBar';bar.setAttribute('role','status');document.body.appendChild(bar)}
  bar.innerHTML='<span>The sound is going to the '+esc(mic)+'’s own headphone socket. Hear it in <b>'+esc(shortDev(bt.label))+'</b> instead?</span><button data-a="yes" class="primary">Yes, always</button><button data-a="no">No</button>';bar.hidden=false;
  bar.onclick=async e=>{const b=e.target.closest('button');if(!b)return;bar.hidden=true;if(b.dataset.a==='no'){prefs.outNo=true;savePrefs();return}
    prefs.outDev=bt.deviceId;prefs.outLabel=bt.label;savePrefs();await applyOut();fillOutputs();toast('Voice Magic plays through '+shortDev(bt.label)+' from now on. The '+mic+' can stay plugged in.',6000)}}
function micTell(){const m=micMissing();if(!m)return false;const k=m.want+'|'+m.now;if(A.micTold===k)return false;A.micTold=k;
  flash('⚠ Your mic isn\'t connected','“'+m.want+'” isn\'t connected. Plug it in and press R, or press R now to record with “'+m.now+'”.','warn',60000);toast('“'+m.want+'” isn\'t connected. Voice Magic is hearing “'+m.now+'” instead.',9000);return true}
/* Dec 15 2026: a job that builds something from the scene for a few seconds (an export, a hand-off, cutting a read) used to carry on in whatever scene he'd moved to.
   Now the scene waits for it. Never for more than two minutes, so nothing can lock him out */
let JOB=null;const jobOn=()=>JOB&&Date.now()-JOB.at<120000?JOB:null;
async function held(what,f){if(jobOn())return f();const j=JOB={what,at:Date.now()};try{return await f()}finally{if(JOB===j)JOB=null}}
function jobWait(){const j=jobOn();if(!j)return false;toast('One moment: '+j.what+'.',3000);try{renderPickers()}catch(e){}return true}
{const a=exportScene,b=exportStory,c=exportMix,d=handOff,e=makeSession,f=importGuff,g=tpTidy,h=cutReads,i=picAdd;
  exportScene=(...x)=>held('the scene is still exporting',()=>a(...x));exportStory=(...x)=>held('the story is still exporting',()=>b(...x));exportMix=(...x)=>held('the mix is still exporting',()=>c(...x));handOff=(...x)=>held('the hand-off is still being made',()=>d(...x));
  makeSession=(...x)=>held('the session file is still being made',()=>e(...x));importGuff=(...x)=>held('Lucky Guff\'s takes are still coming in',()=>f(...x));tpTidy=(...x)=>held('the lines are going to their places',()=>g(...x));cutReads=(...x)=>held('the read is being cut',()=>h(...x));picAdd=(...x)=>held('the picture is still copying',()=>i(...x))}
/* something worked out for a scene that may not be the one on screen any more */
const inScene=(story,si,f)=>{const a=S.story,b=S.scene;S.story=story;S.scene=si;try{return f()}finally{S.story=a;S.scene=b}};
/* the computer's sound pauses while he's reading (it went to sleep, or Windows took the device): what he'd read is kept, and he's told */
function soundWatch(){const c=A.ctx;c.addEventListener('statechange',async()=>{if(c.state==='running'||!A.recording||A.turning)return;await stopRec();
  flash('⚠ The computer paused the sound, so the recording stopped','What you read before that is saved. Press R to carry on.','warn',60000);try{await c.resume()}catch(e){}})}
