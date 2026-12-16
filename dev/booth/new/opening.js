/* ---------- opening his sessions (Dec 15 2026) ----------
   "Chrome couldn't read it" is not "there's nothing there". Until Dec 15 the booth couldn't tell the two apart: one failed read at start-up and it opened empty,
   then saved the empty set over the sessions in Chrome and over the copy in his folder, within a second, with no click.
   Now it reads first and starts second. If it can't read, or the file that holds the sessions is gone while recordings or a folder are still here, it stops and asks,
   before anything that can save is running. */
function idbRead(store,fn){return new Promise(res=>{try{const tx=DB.db.transaction(store,'readonly'),q=fn(tx.objectStore(store));tx.oncomplete=()=>res({ok:true,v:q.result});tx.onerror=tx.onabort=()=>res({ok:false})}catch(e){res({ok:false})}})}
async function bootRead(){
  for(let n=0;n<4;n++){
    if(n){await new Promise(r=>setTimeout(r,300*n));try{if(DB.db)DB.db.close()}catch(e){}DB.db=null;DB.ok=false}
    if(!await idbOpen())continue;
    const s=await idbRead('meta',o=>o.get('state'));if(!s.ok)continue;if(s.v&&s.v.stories)return{saved:s.v};
    const k=await idbRead('takes',o=>o.count()),d=await idbRead('meta',o=>o.get('dir'));if(!k.ok||!d.ok)continue;
    return k.v||d.v?{why:'gone',takes:k.v,dir:d.v}:{}}
  return{why:'unread'}}
/* resolves with {saved} (the folder's copy), {fresh:true} (he chose to start again) or {empty:true} (nothing is saved at all) */
function bootAsk(B){return new Promise(res=>{
  const o=document.createElement('div'),dir=B.dir,gone=B.why==='gone';o.id='bootHold';o.className='modal';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');
  o.innerHTML='<div class="box"><h3 style="margin:0 0 10px">'+(gone?'Your saved sessions aren\'t in Chrome':'Voice Magic hasn\'t opened your sessions')+'</h3>'
    +'<p>'+(gone?'The file that puts your takes in order is gone from Chrome.'+(B.takes?' '+(B.takes===1?'One recording is':B.takes.toLocaleString()+' recordings are')+' still here.':'')+(dir?' Your folder “'+esc(dir.name)+'” keeps a copy of your sessions.':'')
      :'Chrome couldn\'t hand them back just now. Press Try again. If it keeps happening, close every Chrome window and open Voice Magic once more.')+'</p><p>Nothing has been changed, and nothing is saved until you choose.</p><p class="lbad" id="bootErr" hidden></p>'
    +'<div class="row" style="margin-top:16px;gap:10px;flex-wrap:wrap">'+(gone&&dir?'<button class="primary" data-b="folder">Open the copy in my folder</button>':'')+'<button data-b="again"'+(gone&&dir?'':' class="primary"')+'>Try again</button>'
    +(gone?'<button data-b="fresh">Start with no sessions</button>':'<button data-b="empty" title="For looking around. Nothing you do is saved.">Open it empty, saving nothing</button>')+'</div></div>';
  document.body.appendChild(o);const say=t=>{const e=o.querySelector('#bootErr');e.textContent=t;e.hidden=false};
  o.addEventListener('click',async e=>{const b=e.target.closest('[data-b]');if(!b)return;const a=b.dataset.b,done=v=>{o.remove();res(v)};
    if(a==='again'){window.__refreshing=true;location.reload();return}
    if(a==='empty')return done({empty:true});if(a==='fresh')return done({fresh:true});
    b.disabled=true;try{let p=await dir.queryPermission({mode:'readwrite'});if(p!=='granted')p=await dir.requestPermission({mode:'readwrite'});if(p!=='granted')throw new Error('Chrome didn\'t allow the folder.');
      const s=JSON.parse(await(await(await dir.getFileHandle('booth-state.json')).getFile()).text());if(!s||!s.stories)throw new Error('There are no sessions in it.');done({saved:s,fromFolder:true})}
    catch(x){b.disabled=false;say('Couldn\'t open the copy in the folder. '+(x&&x.name==='NotFoundError'?'booth-state.json isn\'t there, or Google Drive isn\'t running.':x&&x.message||'')+' Nothing has been changed.')}})})}
/* recordings the folder has and Chrome doesn't, brought back one by one */
async function fsFillTakes(files){const k=await idbRead('takes',o=>o.getAllKeys());if(!k.ok)return 0;const have=new Set(k.v);let n=0;
  for(const [id,path] of Object.entries(files||{})){if(have.has(id)||T.has(id))continue;try{const r=await readWav(await fsReadFile(path));addTake(id,r.data,r.sr);await saveTake(id,r.data,r.sr);n++}catch(e){}}
  return n}
/* the copy in the folder: if what's there holds far more than what's about to be written, it's kept under its own name first. One it can't read isn't written over */
const clipCount=s=>Object.values(s&&s.stories||{}).reduce((n,x)=>n+(x.scenes||[]).reduce((m,y)=>m+(y.clips||[]).length,0),0);
async function fsWriteState(snap){
  if(FS.looked!==FS.dir){let txt=null;try{txt=await(await fsReadFile('booth-state.json')).text()}catch(e){if(!e||e.name!=='NotFoundError')throw e}
    if(txt){let was=-1;try{was=clipCount(JSON.parse(txt))}catch(e){}
      if(was<0||(was>=3&&clipCount(snap)<was/2)){const d=new Date(),p=n=>String(n).padStart(2,'0'),nm='booth-state_kept_'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'.json';
        await fsWrite(nm,txt);toast('The folder held fuller sessions than the ones open here, so that copy is kept beside them as '+nm+'.',12000)}}
    FS.looked=FS.dir}
  await fsWrite('booth-state.json',JSON.stringify(snap))}
