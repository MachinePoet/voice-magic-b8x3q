// The health check finds broken layouts, puts right what is safe, and writes booth-health.json.
const { chromium } = require('playwright');
const SCRIPT='## David\nMACHINE POET: Went fishing at the retention pond behind Walmart.\nMACHINE POET: Caught a shopping cart named David.\nMACHINE POET: Lives in my garage now and curses like a sailor.\nDAVID: You clanker, I was happy down there.\nMACHINE POET: Should have tossed him back.\n';
const mk=()=>({title:'David',script:SCRIPT,cast:{'MACHINE POET':{voiceName:'Lucy Guff',convert:true},'DAVID':{voiceName:'Callum - Husky Trickster',convert:true}},
  scenes:[{exports:0,tracks:[{id:'tMP',name:'MACHINE POET',role:'char'},{id:'tD',name:'DAVID',role:'char'}],clips:[
   {id:'run6',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:0,cueEnd:4,start:0,in:0.11,out:23.26,marks:[{i:0,t:0},{i:1,t:6.88},{i:2,t:11.44},{i:3,t:17.2}]},
   {id:'d2',trackId:'tD',takeId:'kd2',takeNo:2,mode:'line',cue:3,start:0,in:1.27,out:5.15}]}]});
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900}});
await ctx.addInitScript(()=>{window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true})});
const p=await ctx.newPage();const errs=[],R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
await p.evaluate(async()=>{const r=await navigator.storage.getDirectory();for await(const [n] of r.entries())await r.removeEntry(n,{recursive:true})});
await p.evaluate(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
await p.click('#bFolder');await p.waitForTimeout(1200);
const load=D=>p.evaluate(D=>{const X=window.__T,S=X.S;if(!X.DATA.stories.some(d=>d.id==='x-hc'))X.DATA.stories.push({id:'x-hc',title:'David',titleId:'hc',group:'Shorts'});S.stories['x-hc']=D;S.story='x-hc';S.scene=0;S.parsed['x-hc']=X.parseScript(D.script);return X.tpScan(true)},D); /* the booth scans for line places when a scene opens; the old-layout repair waits for that */
// 1. David's Dec 12 layout: stale marks and his line on top of the read. Health puts it right and reports nothing left.
await load(mk());
let r=await p.evaluate(()=>window.__T.healthCheck(0));
log('broken David layout: put right',r.fixed>0&&r.issues.filter(i=>i.rule!=='audio').length===0);
// 2. Problems it must not hide
const D2=mk();const c=D2.scenes[0].clips;
c[0].marks=[{i:0,t:0},{i:1,t:6.88},{i:2,t:11.44},{i:4,t:17.2}];c[1].start=24;
c.push({id:'dup',trackId:'tMP',takeId:'k7',takeNo:7,mode:'line',cue:1,start:40,in:0,out:3});            // line 2 in use twice
c.push({id:'gone',trackId:'tD',takeId:'k8',takeNo:8,mode:'line',cue:9,start:50,in:0,out:2});           // a line not in the script
c[1].conv={takeId:'cv',base:1.27,cin:2.0,cout:4.0,sig:'x'};                                             // translation no longer covers the take
await load(D2);r=await p.evaluate(()=>window.__T.healthCheck(0));
const rules=r.issues.map(i=>i.rule).sort();log('issues found',r.issues.map(i=>i.what));
log('finds a line in use twice',rules.includes('twice'));
log('finds a take on a line that is gone',rules.includes('gone'));
log('finds a translation that no longer covers its take',rules.includes('translation'));
log('finds takes with no audio',rules.includes('audio'));
// 3. The file for the Hub
await p.waitForTimeout(600);
const f=await p.evaluate(async()=>{const r=await navigator.storage.getDirectory();const d=await r.getDirectoryHandle('raw');return JSON.parse(await(await(await d.getFileHandle('booth-health.json')).getFile()).text())});
log('booth-health.json written',f.format==='lazarus-health/1'&&f.open>=4&&f.scenes[0].story==='David'&&f.fixed.length>=1);
// 4. It runs by itself after a change, without anyone calling it
await load(mk());await p.evaluate(()=>{window.__T.HEALTH.map={};window.__T.markDirty()});await p.waitForTimeout(3500);
log('runs by itself after a change',await p.evaluate(()=>{const m=window.__T.HEALTH.map['x-hc:0'];const s=window.__T.sc();const d=s.clips.find(c=>c.id==='d2');return !!m&&d.start>15}));
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
