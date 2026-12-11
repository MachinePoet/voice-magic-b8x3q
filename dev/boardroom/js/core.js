'use strict';
/* ---------- basics ---------- */
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r3=x=>Math.round(x*1000)/1000;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const uid=()=>Math.random().toString(36).slice(2,10);
const pad2=n=>String(n).padStart(2,'0');
function fmt(t){t=Math.max(0,t||0);const m=Math.floor(t/60),s=t-m*60;return m+':'+(s<10?'0':'')+s.toFixed(1)}
function fmtLen(t){return (Math.round((t||0)*10)/10).toFixed(1)+' s'}
const LS={get(k,d){try{const v=localStorage.getItem('lzb.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('lzb.'+k,JSON.stringify(v))}catch(e){}}};
let toastT=0;
function toast(msg,ms){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,ms||4200)}
function ask(title,body,ok,cancel){return new Promise(res=>{$('#mT').textContent=title;$('#mB').textContent=body;$('#mOk').textContent=ok||'OK';$('#mNo').textContent=cancel||'Cancel';$('#modal').hidden=false;$('#mOk').focus();
  const done=v=>{$('#modal').hidden=true;$('#mOk').onclick=$('#mNo').onclick=null;res(v)};$('#mOk').onclick=()=>done(true);$('#mNo').onclick=()=>done(false)})}

/* ---------- theme, shared with Voice Magic ---------- */
function boothPrefs(){try{return JSON.parse(localStorage.getItem('mpbooth.view')||'{}')||{}}catch(e){return{}}}
function applyTheme(){const t=boothPrefs().theme||'dark';if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;const b=$('#bTheme');if(b){b.textContent=t==='dark'?'☀':t==='light'?'☾':'A';b.title=t==='dark'?'Dark (click for light)':t==='light'?'Light (click to follow Windows)':'Follows Windows (click for dark)'}}
function cycleTheme(){const p=boothPrefs();p.theme=(p.theme||'dark')==='dark'?'light':p.theme==='light'?'auto':'dark';try{localStorage.setItem('mpbooth.view',JSON.stringify(p))}catch(e){}applyTheme();ED.draw();CAM.draw()}
const CSSC={};function css(v){const th=document.documentElement.dataset.theme||'auto';if(CSSC[th+v])return CSSC[th+v];let pr=document.getElementById('cssProbe');if(!pr){pr=document.createElement('i');pr.id='cssProbe';pr.style.cssText='position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';document.body.appendChild(pr)}pr.style.color='var('+v+')';const c=getComputedStyle(pr).color;return CSSC[th+v]=c}

/* ---------- the booth's database: folder handles live here, shared by both apps ---------- */
const DB={db:null};
function idbOpen(){return new Promise(res=>{try{const r=indexedDB.open('mp-booth');r.onupgradeneeded=()=>{const d=r.result;if(!d.objectStoreNames.contains('takes'))d.createObjectStore('takes');if(!d.objectStoreNames.contains('meta'))d.createObjectStore('meta')};r.onsuccess=()=>{DB.db=r.result;DB.db.onversionchange=()=>{DB.db.close();DB.db=null};res(true)};r.onerror=()=>res(false);r.onblocked=()=>res(false)}catch(e){res(false)}})}
function idbGet(store,key){return new Promise(res=>{if(!DB.db)return res(null);try{const r=DB.db.transaction(store).objectStore(store).get(key);r.onsuccess=()=>res(r.result==null?null:r.result);r.onerror=()=>res(null)}catch(e){res(null)}})}
function idbPut(store,key,val){return new Promise(res=>{if(!DB.db)return res(false);try{const tx=DB.db.transaction(store,'readwrite');tx.objectStore(store).put(val,key);tx.oncomplete=()=>res(true);tx.onerror=()=>res(false)}catch(e){res(false)}})}

/* ---------- folders ---------- */
const F={rec:null,titles:null,recOk:false,titlesOk:false};
async function permOk(h,ask_){if(!h)return false;try{if(await h.queryPermission({mode:'readwrite'})==='granted')return true;if(!ask_)return false;return(await h.requestPermission({mode:'readwrite'}))==='granted'}catch(e){return false}}
async function foldersLoad(){if(window.__LZB_TEST){F.rec=window.__LZB_TEST.rec;F.titles=window.__LZB_TEST.titles}else{F.rec=await idbGet('meta','dir');F.titles=await idbGet('meta','titlesdir')}F.recOk=await permOk(F.rec);F.titlesOk=await permOk(F.titles);foldersUi()}
async function foldersReconnect(){F.recOk=await permOk(F.rec,true);F.titlesOk=await permOk(F.titles,true);foldersUi();if(F.recOk||F.titlesOk)await boot2()}
async function pickFolder(which){
  if(!window.showDirectoryPicker)return toast("This browser can't open folders. Use Chrome or Edge.",6000);
  const o=which==='rec'?{id:'mp-booth',hint:'Choose Machine Poet\\10 Library\\Recordings\\raw, the folder Voice Magic records into.'}:{id:'mp-titles',hint:'Choose Machine Poet\\20 Titles, the folder that holds a folder for each short.'};
  toast(o.hint,7000);
  try{const h=await showDirectoryPicker({id:o.id,mode:'readwrite'});if(which==='rec'){F.rec=h;F.recOk=true;await idbPut('meta','dir',h)}else{F.titles=h;F.titlesOk=true;await idbPut('meta','titlesdir',h)}foldersUi();await boot2()}catch(e){if(e&&e.name!=='AbortError')toast("Couldn't use that folder: "+(e.message||e),6000)}
}
function foldersUi(){
  const b=$('#bFolders'),need=(F.rec&&!F.recOk)||(F.titles&&!F.titlesOk),none=!F.rec||!F.titles;
  b.hidden=!(need||none);b.className='fold '+(need||none?'need':'ok');b.textContent=need?'Reconnect the folders':'Choose the folders';
  b.onclick=()=>need?foldersReconnect():go('settings');
  const rows=$('#fsRows');if(!rows)return;
  const row=(lab,h,ok,which,what)=>'<div class="fs-row"><b>'+lab+'</b><div class="v">'+(h?esc(h.name)+(ok?' <span class="ok">· connected</span>':' <span class="chip warn">needs a click to reconnect</span>'):'<span class="chip warn">not chosen</span>')+'<small>'+what+'</small></div><div class="row">'+(h&&!ok?'<button data-re="1">Reconnect</button>':'')+'<button data-pick="'+which+'">'+(h?'Change…':'Choose…')+'</button></div></div>';
  rows.innerHTML=row('Recordings',F.rec,F.recOk,'rec','Machine Poet\\10 Library\\Recordings\\raw. The scripts, and each short\'s read and word timing from Voice Magic.')+row('Titles',F.titles,F.titlesOk,'titles','Machine Poet\\20 Titles. Each short\'s art, and where its board is saved.');
  rows.querySelectorAll('[data-pick]').forEach(x=>x.onclick=()=>pickFolder(x.dataset.pick));rows.querySelectorAll('[data-re]').forEach(x=>x.onclick=foldersReconnect);
}
async function dirAt(root,path,create){let d=root;for(const p of path.split('/').filter(Boolean))d=await d.getDirectoryHandle(p,create?{create:true}:undefined);return d}
async function fileAt(root,path){const parts=path.split('/').filter(Boolean),name=parts.pop(),d=await dirAt(root,parts.join('/'));return(await d.getFileHandle(name)).getFile()}
async function writeAt(root,path,data){const parts=path.split('/').filter(Boolean),name=parts.pop(),d=await dirAt(root,parts.join('/'),true),fh=await d.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(data);await w.close()}
async function tryFile(root,path){try{return await fileAt(root,path)}catch(e){return null}}

/* ---------- zips: list and read single files without unpacking ---------- */
const ZIPS=new Map();
async function zipList(file){
  const size=file.size,tail=Math.min(size,65557),tb=new DataView(await file.slice(size-tail).arrayBuffer());
  let e=-1;for(let i=tail-22;i>=0;i--)if(tb.getUint32(i,true)===0x06054b50){e=i;break}
  if(e<0)throw new Error('not a zip');
  let n=tb.getUint16(e+10,true),cdSize=tb.getUint32(e+12,true),cdOff=tb.getUint32(e+16,true);
  if(cdOff===0xffffffff||n===0xffff){ // zip64
    const L=e-20;if(L>=0&&tb.getUint32(L,true)===0x07064b50){const off=Number(tb.getBigUint64(L+8,true)),z=new DataView(await file.slice(off,off+56).arrayBuffer());n=Number(z.getBigUint64(32,true));cdSize=Number(z.getBigUint64(40,true));cdOff=Number(z.getBigUint64(48,true))}}
  const cd=new DataView(await file.slice(cdOff,cdOff+cdSize).arrayBuffer()),td=new TextDecoder(),out=[];let p=0;
  for(let k=0;k<n&&p+46<=cd.byteLength;k++){
    if(cd.getUint32(p,true)!==0x02014b50)break;
    const method=cd.getUint16(p+10,true);let csize=cd.getUint32(p+20,true),usize=cd.getUint32(p+24,true);const nl=cd.getUint16(p+28,true),el=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true);let lho=cd.getUint32(p+42,true);
    const name=td.decode(new Uint8Array(cd.buffer,p+46,nl));
    if(csize===0xffffffff||usize===0xffffffff||lho===0xffffffff){let q=p+46+nl;const end=q+el;while(q+4<=end){const id=cd.getUint16(q,true),len=cd.getUint16(q+2,true);if(id===1){let r=q+4;if(usize===0xffffffff){usize=Number(cd.getBigUint64(r,true));r+=8}if(csize===0xffffffff){csize=Number(cd.getBigUint64(r,true));r+=8}if(lho===0xffffffff){lho=Number(cd.getBigUint64(r,true))}}q+=4+len}}
    if(!name.endsWith('/'))out.push({name,method,csize,usize,lho});
    p+=46+nl+el+cl;
  }
  return out;
}
async function zipRead(file,en){
  const h=new DataView(await file.slice(en.lho,en.lho+30).arrayBuffer()),start=en.lho+30+h.getUint16(26,true)+h.getUint16(28,true),raw=file.slice(start,start+en.csize);
  if(en.method===0)return raw;
  if(en.method!==8)throw new Error('This zip uses a compression the browser can\'t read.');
  return await new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
}
