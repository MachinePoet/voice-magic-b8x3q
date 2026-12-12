// The company: a casting pool that belongs to no title (the author, Dec 12 2026).
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:950}});const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|AudioContext|fonts|net::/.test(m.text()))errs.push(m.text())});
const boot=async()=>{await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
  await p.evaluate(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()})};
const fakeFS=()=>p.evaluate(()=>{const X=window.__T;const store=window.__store||{};window.__store=store;
  const fileOf=k=>new File([store[k].data],k.split('/').pop(),{lastModified:store[k].t});
  const dirAt=pre=>({kind:'directory',async getDirectoryHandle(n){const q=pre+n+'/';if(!Object.keys(store).some(k=>k.startsWith(q)))throw Object.assign(new Error('nf'),{name:'NotFoundError'});return dirAt(q)},
    async getFileHandle(n){const k=pre+n;if(!store[k])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return{kind:'file',getFile:async()=>fileOf(k)}},
    async*entries(){const seen=new Set();for(const k of Object.keys(store)){if(!k.startsWith(pre))continue;const rest=k.slice(pre.length),n=rest.split('/')[0];if(seen.has(n))continue;seen.add(n);yield [n,rest.includes('/')?dirAt(pre+n+'/'):{kind:'file',getFile:async()=>fileOf(pre+n)}]}}});
  X.FS.dir=Object.assign(dirAt(''),{name:'raw'});X.FS.state='ok';
  X.setFS(async(path,data)=>{store[path]={data:typeof data==='string'?data:new TextDecoder().decode(data),t:Date.now()}},async path=>{if(!store[path])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return fileOf(path)})});
await boot();await fakeFS();
const res={};
await p.evaluate(()=>window.LVM.go('casting'));await p.waitForTimeout(400);
// the panel is there with every voice already on a project, before any new story exists
res.panelShows=await p.evaluate(()=>{const el=document.getElementById('pCompany');return !!el&&el.offsetParent!==null});
res.seeded=await p.evaluate(()=>window.__T.company().voices.length);
// add a brand-new voice with no role and no title
await p.fill('#coAddName','Toolkit Narrator Test');await p.click('#coAdd');await p.waitForTimeout(300);
res.inList=await p.evaluate(()=>[...document.querySelectorAll('#coList .co-row b')].some(b=>b.textContent==='Toolkit Narrator Test'));
res.notOnAProject=await p.evaluate(()=>{const r=[...document.querySelectorAll('#coList .co-row')].find(x=>x.querySelector('b').textContent==='Toolkit Narrator Test');return /Not on a project yet/.test(r.textContent)});
res.inDatalist=await p.evaluate(()=>[...document.querySelectorAll('#voiceList option')].some(o=>o.value==='Toolkit Narrator Test'&&/company/i.test(o.textContent)));
// a duplicate doesn't double up
await p.fill('#coAddName','toolkit narrator test');await p.click('#coAdd');await p.waitForTimeout(200);
res.noDuplicate=await p.evaluate(()=>window.__T.company().voices.filter(v=>v.name.toLowerCase()==='toolkit narrator test').length===1);
// a pasted voice ID is kept as an ID
await p.fill('#coAddName','AbCdEfGhIjKlMnOpQrSt');await p.click('#coAdd');await p.waitForTimeout(200);
res.voiceIdKept=await p.evaluate(()=>window.__T.company().voices.some(v=>v.voiceId==='AbCdEfGhIjKlMnOpQrSt'));
// notes save
await p.evaluate(()=>{const r=[...document.querySelectorAll('#coList .co-row')].find(x=>x.querySelector('b').textContent==='Toolkit Narrator Test');const i=r.querySelector('.co-notes');i.value='warm, dry, mid-forties';i.dispatchEvent(new Event('change',{bubbles:true}))});
res.notesSaved=await p.evaluate(()=>window.__T.coFind('Toolkit Narrator Test').notes==='warm, dry, mid-forties');
// company.json is written for Claude and GPT
await p.waitForTimeout(1800);
res.fileWritten=await p.evaluate(()=>{const f=window.__store['company.json'];if(!f)return false;const o=JSON.parse(f.data);return o.format==='lazarus-company/1'&&o.updatedBy==='booth'&&o.voices.some(v=>v.name==='Toolkit Narrator Test'&&v.notes==='warm, dry, mid-forties')});
// credits: cast the new voice on a role in the open story; the company shows where they work
res.credits=await p.evaluate(()=>{const X=window.__T;const c=X.S.stories[X.S.story].cast;const ch=Object.keys(c)[0]||'MP';c[ch]=c[ch]||{};c[ch].voiceName='Toolkit Narrator Test';X.coRender();const cr=X.coCredits(X.coFind('Toolkit Narrator Test'));c[ch].voiceName='';X.coRender();return cr.length===1&&cr[0].startsWith(ch+' in ')});
// a proposal from Claude lands, and deletes nothing
await p.evaluate(()=>{window.__store['company.from-claude.json']={data:JSON.stringify({updatedBy:'claude',voices:[{name:'Proposed Voice Test',voiceId:'ZyXwVuTsRqPoNmLkJiHg',notes:'for the toolkit'}]}),t:Date.now()}});
await p.evaluate(()=>window.__T.coPull());await p.waitForTimeout(300);
res.proposalAdded=await p.evaluate(()=>{const v=window.__T.coFind('Proposed Voice Test');return !!v&&v.voiceId==='ZyXwVuTsRqPoNmLkJiHg'&&v.notes==='for the toolkit'});
res.proposalKeptOthers=await p.evaluate(()=>!!window.__T.coFind('Toolkit Narrator Test'));
await p.evaluate(()=>window.__T.coPull());res.proposalOnce=await p.evaluate(()=>window.__T.company().voices.filter(v=>v.name==='Proposed Voice Test').length===1);
// taking someone out asks first; Cancel keeps them
const rowBtn=name=>p.evaluate(n=>{const r=[...document.querySelectorAll('#coList .co-row')].find(x=>x.querySelector('b').textContent===n);r.querySelector('[data-a="codel"]').click()},name);
await rowBtn('Proposed Voice Test');await p.waitForTimeout(200);
res.asksFirst=await p.evaluate(()=>!document.getElementById('modal').hidden&&/Take Proposed Voice Test out/.test(document.getElementById('mTitle').textContent));
await p.click('#mNo');await p.waitForTimeout(200);res.cancelKeeps=await p.evaluate(()=>!!window.__T.coFind('Proposed Voice Test'));
await rowBtn('Proposed Voice Test');await p.waitForTimeout(200);await p.click('#mYes');await p.waitForTimeout(200);res.removed=await p.evaluate(()=>!window.__T.coFind('Proposed Voice Test'));
// it survives a reload
await p.waitForTimeout(1500);await boot();
res.persists=await p.evaluate(()=>{const v=window.__T.coFind('Toolkit Narrator Test');return !!v&&v.notes==='warm, dry, mid-forties'&&!window.__T.coFind('Proposed Voice Test')});
// and the role pickers on every project offer it
res.pickerOffers=await p.evaluate(()=>window.__T.allVoices().some(v=>v.name==='Toolkit Narrator Test'));
// the library search has a To the company button
res.libButton=await p.evaluate(()=>document.documentElement.innerHTML.includes('data-a=\\"rco\\"')||document.documentElement.innerHTML.includes('data-a="rco"'));
// phone width: no sideways scroll on the Casting page
await p.setViewportSize({width:390,height:844});await p.evaluate(()=>window.LVM.go('casting'));await p.waitForTimeout(300);
res.phoneNoSideScroll=await p.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1);
await p.setViewportSize({width:1500,height:950});await p.waitForTimeout(200);
await p.screenshot({path:process.argv[2]||'company.png'});
console.log(JSON.stringify(res,null,1));
const bad=Object.entries(res).filter(([k,v])=>k!=='seeded'&&v!==true);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(', '):'PASS');
console.log('ERR',errs.join('\n')||'none');await b.close()})();
