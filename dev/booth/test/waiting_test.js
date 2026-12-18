// Bugs found by going looking on Dec 15, fixed since: plans merge, sounds follow their line, a change just before changing title is saved, unreadable sessions are left alone.
const { chromium } = require('playwright');let bad=0;
const ok=(w,c)=>{console.log((c?'ok   ':'FAIL ')+w);if(!c)bad++};
const W=['The bakery opens before the sun.','Nine ovens and one cat.','Flour here, flour there.','The cat keeps the books.'];
(async()=>{const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1500,height:950}}),errs=[];
await ctx.addInitScript(()=>{window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true})});
const open=async init=>{const p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));if(init)await p.addInitScript(init);await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.evaluate(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});return p};
let p=await open();const ev=(f,a)=>p.evaluate(f,a),wait=ms=>p.waitForTimeout(ms);
for(const id of['x-one','x-two'])await ev(([id,W])=>{const X=window.__T;X.DATA.stories.push({id,title:id,titleId:id});const sr=24000;W.forEach((w,i)=>{const d=new Float32Array(sr*2);for(let k=2000;k<d.length-2000;k++)d[k]=0.2*Math.sin(k/9);X.addTake(id+'tk'+i,d,sr)});const S='## One\n'+W.map(w=>'MACHINE POET: '+w).join('\n')+'\n';
  X.S.stories[id]={title:id,script:S,cast:{},scenes:[{exports:0,tracks:[{id:'tMP',name:'MACHINE POET',role:'char'}],clips:W.map((w,i)=>({id:id+'c'+i,trackId:'tMP',takeId:id+'tk'+i,takeNo:1,mode:'line',cue:i,start:i*3,in:0,out:2,at:1797000000000+i*60000,name:'Line '+(i+1)+' · take 1',lineText:w}))}]};X.S.parsed[id]=X.parseScript(S)},[id,W]);
await ev(()=>{const X=window.__T;X.S.story='x-one';X.S.scene=0});await p.click('#bFolder');await wait(2500);await ev(()=>window.__T.openScene(0));await ev(()=>window.__T.go('mix'));await wait(1500);
const at=id=>[id,'mix','scene-01.mix.json'];
const rd=id=>ev(async q=>{try{let d=await(await navigator.storage.getDirectory()).getDirectoryHandle('raw');for(const n of q.slice(0,-1))d=await d.getDirectoryHandle(n);return await(await(await d.getFileHandle(q[q.length-1])).getFile()).text()}catch(e){return null}},at(id)).then(t=>{try{return JSON.parse(t)}catch(e){return t}});
const wr=(id,o)=>ev(async([q,o])=>{let d=await(await navigator.storage.getDirectory()).getDirectoryHandle('raw');for(const n of q.slice(0,-1))d=await d.getDirectoryHandle(n);const w=await(await d.getFileHandle(q[q.length-1],{create:true})).createWritable();await w.write(typeof o==='string'?o:JSON.stringify(o));await w.close()},[at(id),o]);
const starts=()=>ev(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>c.start)),cues=()=>ev(()=>window.__T.mixOf().cues.map(c=>c.name));
// Claude reads the plan, he changes the mix, Claude saves his copy with a sound added
await ev(()=>window.__T.writePlan(0,true));await wait(600);const read=await rd('x-one');
await ev(()=>{const X=window.__T;X.MX.push();X.sc().clips[2].start=7.5;X.mixOf().cues.push({id:'his-door',lane:'fx',file:'his-door.wav',name:'His door',line:2,offset:0,gain:0});X.MX.dirty()});await wait(2600);
read.cues.push({id:'cl-bell',lane:'effects',file:'bell.wav',name:'Bell',line:1,offset:0,gain:0});read.updatedBy='claude';read.updatedAt=new Date().toISOString();await wr('x-one',read);await wait(6500);
ok('a plan Claude saves comes in',(await cues()).includes('Bell'));ok('and doesn\'t move a line he moved since Claude read it',(await starts())[2]===7.5);ok('or take out a sound he added since',(await cues()).includes('His door'));
await p.click('#mxUndo');await wait(600);ok('undo puts his back',(await starts())[2]===7.5&&(await cues()).includes('His door'));
// a damaged plan from someone else, then he changes something
await wr('x-one','{"format":"lazarus-booth-mix/1","updatedBy":"gpt","cues":[{"id":"gpt-rain"');await wait(5500);await ev(()=>{const X=window.__T;X.mixOf().cues[0].gain=-3;X.MX.dirty()});await wait(2600);
ok('a plan file it can\'t read isn\'t saved over',typeof await rd('x-one')==='string');
// a sound tied to a line, and a line added above it
await ev(()=>{const X=window.__T;X.mixOf().cues=[{id:'q1',lane:'fx',file:'cat.wav',name:'Cat',line:4,offset:0,gain:0}];X.MX.dirty()});await ev(W=>{window.__T.applyScriptText('x-one','## One\nMACHINE POET: A brand new opening line.\n'+W.map(w=>'MACHINE POET: '+w).join('\n')+'\n')},W);
ok('a sound stays with its line when a line is added to the script',await ev(()=>{const X=window.__T,q=X.mixOf().cues[0];return/cat keeps/.test(X.S.parsed['x-one'][0].lines[q.line-1].text)}));
// a change, then straight to another title
await ev(()=>window.__T.openScene(0));await wait(1500);await ev(()=>window.__T.writePlan(0,true));await wait(800);await ev(()=>{const X=window.__T;X.mixOf().cues[0].gain=-9;X.MX.dirty();X.S.story='x-two';X.S.scene=0;X.openScene(0)});await wait(3500);
ok('a mix change just before changing title reaches the plan file',((await rd('x-one'))||{}).cues[0].gain===-9);
// the browser can't hand over his saved sessions when the app opens
await ev(()=>window.__T.markDirty());await wait(1500);const raw=q=>q.evaluate(()=>new Promise(r=>{const o=indexedDB.open('mp-booth');o.onsuccess=()=>{const g=(window.__get||IDBObjectStore.prototype.get).call(o.result.transaction('meta').objectStore('meta'),'state');g.onsuccess=()=>r(g.result&&g.result.stories&&Object.keys(g.result.stories))}}));
ok('his sessions are saved in the browser',(await raw(p)||[]).includes('x-one'));await p.close();
p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.addInitScript("window.__get=IDBObjectStore.prototype.get;IDBObjectStore.prototype.get=function(k){const q=window.__get.call(this,k);if(k==='state')this.transaction.abort();return q}");await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});
const told=await p.waitForFunction(()=>/hasn't opened your sessions/.test(document.body.innerText),null,{timeout:30000}).then(()=>true,()=>false);ok('if his saved sessions can\'t be read when the app opens, it stops and says so',told);await p.waitForTimeout(3000);
ok('if his saved sessions can\'t be read when the app opens, an empty set isn\'t saved over them',(await raw(p)||[]).includes('x-one'));
console.log('ERR '+(errs.join(' | ')||'none'));await b.close();process.exit(bad||errs.length?1:0)})();
