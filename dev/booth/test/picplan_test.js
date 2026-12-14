// The Hub hands the booth a picture and the line places through files in the folder; the booth takes both by itself.
const { chromium } = require('playwright');const fs=require('fs');
const VID=fs.readFileSync(__dirname+'/clip.webm');
const SCRIPT=`---\ntitle: Pic Test\nid: pic-test\nvoice: MACHINE POET = Lucy Guff; DAVID = Callum - Husky Trickster\n---\n## Scene\nMACHINE POET: Went fishing.\nDAVID: You clanker.\nMACHINE POET: Should have tossed him back.\n`;
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1500,height:950}});
await ctx.addInitScript(()=>{window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true})});
const p=await ctx.newPage();const errs=[],R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|fonts|net::/.test(m.text()))errs.push(m.text())});
const ev=(f,a)=>p.evaluate(f,a),wait=ms=>p.waitForTimeout(ms);
const put=(path,data,isB64)=>ev(async([path,data,isB64])=>{const r=await navigator.storage.getDirectory();let d=await r.getDirectoryHandle('raw',{create:true});const parts=path.split('/');const n=parts.pop();for(const x of parts)d=await d.getDirectoryHandle(x,{create:true});
  const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(isB64?Uint8Array.from(atob(data),c=>c.charCodeAt(0)):data);await w.close()},[path,data,isB64]);
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);
await ev(async()=>{const r=await navigator.storage.getDirectory();for await(const [n] of r.entries())await r.removeEntry(n,{recursive:true})});
await put('scripts/pic-test.md',SCRIPT);
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await wait(500);
await ev(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
await p.click('#bFolder');await wait(1200);await ev(()=>window.__T.xsScan(true));await wait(600);
await p.selectOption('#storySel',await ev(()=>[...document.querySelectorAll('#storySel option')].find(o=>/Pic Test/.test(o.textContent)).value));await wait(600);
await ev(()=>window.LVM.go('mix'));await wait(1500);
const tid=await ev(()=>window.__T.DATA.stories.find(d=>d.id===window.__T.S.story).titleId);
// the Hub copies the cut in and names it in the plan
await put(tid+'/mix/picture/pic-test-24-clean.webm',VID.toString('base64'),true);
const planPath=tid+'/mix/scene-01.mix.json';
const plan=await ev(async pp=>{let d=window.__T.FS.dir;const parts=pp.split('/');const n=parts.pop();for(const x of parts)d=await d.getDirectoryHandle(x);return JSON.parse(await(await(await d.getFileHandle(n)).getFile()).text())},planPath);
plan.picture={name:'PIC_24_Clean.webm',file:'mix/picture/pic-test-24-clean.webm',startsAt:0,duration:3};plan.updatedBy='claude';plan.updatedAt=new Date().toISOString();
await put(planPath,JSON.stringify(plan,null,2));
await p.waitForFunction(()=>{const m=window.__T.mixOf();return m.picture&&m.picture.path==='mix/picture/pic-test-24-clean.webm'},null,{timeout:15000}).then(()=>log('the picture from the plan is taken',true)).catch(()=>log('the picture from the plan is taken',false));
await wait(1500);
log('the video plays in the booth',await ev(()=>{const v=document.getElementById('mxVideo');return !!v&&!!v.src&&v.readyState>=1&&Math.abs(v.duration-3)<0.2}));
log('he is told',await ev(()=>/and the picture/.test(document.getElementById('toast').textContent)));
// a later plan write from the booth keeps the picture
await ev(()=>window.__T.MX.setPos(1));await wait(5500);
const back=await ev(async pp=>{let d=window.__T.FS.dir;const parts=pp.split('/');const n=parts.pop();for(const x of parts)d=await d.getDirectoryHandle(x);return JSON.parse(await(await(await d.getFileHandle(n)).getFile()).text())},planPath);
log('the plan file still names the picture',back.picture&&back.picture.file==='mix/picture/pic-test-24-clean.webm');
// a picture path outside mix/picture is refused
await put(planPath,JSON.stringify({...back,picture:{file:'../../evil.mp4',duration:3},updatedBy:'claude',updatedAt:new Date().toISOString()},null,2));await wait(6000);
log('a picture path outside mix/picture is ignored',await ev(()=>window.__T.mixOf().picture.path==='mix/picture/pic-test-24-clean.webm'));
// the line places for picture-leads
await put(tid+'/board/'+tid+'_board_v1.board.json',JSON.stringify({place:[{scene:1,line:1,start:0,end:1,text:'Went fishing.'},{scene:1,line:2,start:1.2,end:1.8,text:'You clanker.'},{scene:1,line:3,start:2,end:2.9,text:'Should have tossed him back.'}]}));
await ev(()=>window.__T.tpScan&&window.__T.tpScan(true));await wait(800);
log('the line places are read',await ev(()=>window.__T.TP&&window.__T.TP.places&&window.__T.TP.places.length===3));
// a cut simply dropped into mix/picture is used when a scene has no picture
await ev(()=>{const m=window.__T.mixOf();delete m.picture;window.__T.PIC.autoTried=null;window.__T.PIC.key=null});
await put(tid+'/mix/picture/newer-cut.webm',VID.toString('base64'),true);
await ev(()=>window.__T.picLoad());await wait(2500);
log('a cut dropped into mix/picture is used by itself',await ev(()=>{const m=window.__T.mixOf();return !!m.picture&&m.picture.path==='mix/picture/newer-cut.webm'&&Math.abs(m.picture.dur-3)<0.2}));
// David, Dec 13: the cut was attached but the screen stayed black. The booth now loads it again by itself.
await ev(()=>{const v=document.getElementById('mxVideo');v.removeAttribute('src');v.load()});await wait(5000);
log('a picture that stopped loading comes back by itself',await ev(()=>{const v=document.getElementById('mxVideo');return !!v.src&&v.readyState>=1}));
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
