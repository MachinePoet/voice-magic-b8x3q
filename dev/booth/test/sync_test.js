// Plan sync between the booth and the Hub: the failures of Dec 11-12 on Boss, one by one.
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage({viewport:{width:1500,height:950}});const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|AudioContext|fonts|net::/.test(m.text()))errs.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
await p.evaluate(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMP: The bakery opens before the sun.\nMP: Nine ovens.');await p.click('#bScriptApply');await p.waitForTimeout(400);
await p.evaluate(()=>{const X=window.__T;const store={};window.__store=store;
  const fileOf=k=>new File([store[k].data],k.split('/').pop(),{lastModified:store[k].t});
  const dirAt=pre=>({kind:'directory',async getDirectoryHandle(n){const q=pre+n+'/';if(!Object.keys(store).some(k=>k.startsWith(q)))throw Object.assign(new Error('nf'),{name:'NotFoundError'});return dirAt(q)},
    async getFileHandle(n){const k=pre+n;if(!store[k])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return{kind:'file',getFile:async()=>fileOf(k)}},
    async*entries(){const seen=new Set();for(const k of Object.keys(store)){if(!k.startsWith(pre))continue;const rest=k.slice(pre.length),n=rest.split('/')[0];if(seen.has(n))continue;seen.add(n);yield [n,rest.includes('/')?dirAt(pre+n+'/'):{kind:'file',getFile:async()=>fileOf(pre+n)}]}}});
  X.FS.dir=Object.assign(dirAt(''),{name:'raw'});X.FS.state='ok';
  X.setFS(async(path,data)=>{store[path]={data:typeof data==='string'?data:new TextDecoder().decode(data),t:Date.now()}},async path=>{if(!store[path])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return fileOf(path)})});
await p.evaluate(()=>window.LVM.go('mix'));await p.waitForTimeout(2500);
const path=await p.evaluate(()=>Object.keys(window.__store).find(k=>/\.mix\.json$/.test(k)));
const res={path};
const cues=()=>p.evaluate(()=>window.__T.mixOf().cues.map(c=>c.id));
// the Hub edits the file the way it did on Boss: copy the booth's file, add a cue, sign it, with a file time OLDER than the booth's mix
const hubEdit=async(id,opts={})=>p.evaluate(([path,id,opts])=>{const s=window.__store;const o=JSON.parse(s[path].data);o.cues=o.cues||[];o.cues.push({id,lane:'music',file:'mix/files/'+id+'.wav',name:id,line:null,offset:0,at:1,gain:0,fadeIn:0,fadeOut:0,loop:false,length:null,duck:true});
  o.updatedBy='claude';o.updatedAt=new Date(Date.now()-(opts.old?3600e3:0)).toISOString();s[path]={data:JSON.stringify(o),t:opts.old?Date.now()-3600e3:Date.now()}},[path,id,opts]);
// A: outside edit arrives while he's on another page, with an old file time
await p.evaluate(()=>window.LVM.go('record'));await p.waitForTimeout(300);
await hubEdit('hubA',{old:true});await p.waitForTimeout(5500);res.A_onRecordPage_oldTime=(await cues()).includes('hubA');
// the booth then re-signs the file as its own
res.A_rewrittenByBooth=await p.evaluate(path=>{const o=JSON.parse(window.__store[path].data);return o.updatedBy==='booth'&&o.lastChangeBy==='claude'&&o.cues.some(c=>c.id==='hubA')},path);
// B: the booth's own stale file (signed booth, missing the cue) never wipes what's on screen
await p.evaluate(path=>{const s=window.__store;const o=JSON.parse(s[path].data);o.cues=o.cues.filter(c=>c.id!=='hubA');o.updatedBy='booth';s[path]={data:JSON.stringify(o),t:Date.now()}},path);
await p.waitForTimeout(5500);res.B_screenKeptCue=(await cues()).includes('hubA');
res.B_fileRestored=await p.evaluate(path=>JSON.parse(window.__store[path].data).cues.some(c=>c.id==='hubA'),path);
// C: while the mix plays, nothing changes under him; it lands right after he stops
await p.evaluate(()=>window.LVM.go('mix'));await p.waitForTimeout(500);
await p.evaluate(()=>{window.__T.MX?0:0;const M=window.__MX||null});
await p.evaluate(()=>{const X=window.__T;(X.MX||window.MX||{}).on=true});
const mxOnSet=await p.evaluate(()=>{const X=window.__T;return !!(X.MX&&X.MX.on)});
await hubEdit('hubC');await p.waitForTimeout(5000);res.C_heldWhilePlaying=mxOnSet?!(await cues()).includes('hubC'):'n/a (no MX hook)';
await p.evaluate(()=>{const X=window.__T;if(X.MX){X.MX.on=false;X.MX.pull()}});await p.waitForTimeout(1500);res.C_landsAfterStop=(await cues()).includes('hubC');
// D: after a reload the booth's saved mix carries a NEWER time than the Hub's file (this is what sank the drum fix): the Hub's edit still lands
await p.evaluate(()=>{const m=window.__T.mixOf();m.updatedAt=Date.now()+3600e3;m.by='booth'});
await hubEdit('hubD',{old:true});await p.waitForTimeout(5500);res.D_newerLocalTime=(await cues()).includes('hubD');
// E: his own edit after that is saved and signed by the booth
await p.evaluate(()=>{const X=window.__T;const m=X.mixOf();m.cues=m.cues.filter(c=>c.id!=='hubC');X.MX.dirty()});await p.waitForTimeout(2500);
res.E_hisEditSaved=await p.evaluate(path=>{const o=JSON.parse(window.__store[path].data);return o.updatedBy==='booth'&&!o.cues.some(c=>c.id==='hubC')&&o.cues.some(c=>c.id==='hubD')},path);
// F: the Allow bar shows when the Sounds folder needs a click and the mix uses library sounds
res.F_bar=await p.evaluate(()=>{const X=window.__T;const m=X.mixOf();m.cues.push({id:'s1',lane:'fx',sound:'cup-set-down',line:null,offset:0,at:2,gain:0});X.LIB.root={name:'Shared Sound Effects'};X.LIB.state='need';X.MX.need();const b=document.getElementById('mxNeed');return !!b&&!b.hidden&&/Allow Sounds folder/.test(b.textContent)});
res.F_barGone=await p.evaluate(()=>{const X=window.__T;X.LIB.state='ok';X.MX.need();return document.getElementById('mxNeed').hidden});
console.log(JSON.stringify(res,null,1));
const bad=Object.entries(res).filter(([k,v])=>k!=='path'&&v!==true);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(', '):'PASS');
console.log('ERR',errs.join('\n')||'none');await b.close()})();
