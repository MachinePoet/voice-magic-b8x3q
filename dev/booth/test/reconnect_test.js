// Dec 13: the folder dropped, he reconnected it, and the booth wrote every take (331) into the folder again.
// A take already in the folder is noted, never rewritten. Choosing the same folder again keeps the record of what's there.
// Automatic changes on opening a scene can be undone and are written down for the Hub.
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1400,height:900}});
await ctx.addInitScript(()=>{window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true})});
const p=await ctx.newPage();const errs=[],R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
p.on('pageerror',e=>errs.push(e.message));const ev=(f,a)=>p.evaluate(f,a),wait=ms=>p.waitForTimeout(ms);
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);
await ev(async()=>{const r=await navigator.storage.getDirectory();for await(const [n] of r.entries())await r.removeEntry(n,{recursive:true})});
await ev(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
const SCRIPT='## One\nMACHINE POET: First line here.\nMACHINE POET: Second line here.\n';
await ev(S=>{const X=window.__T;if(!X.DATA.stories.some(d=>d.id==='x-rc'))X.DATA.stories.push({id:'x-rc',title:'Reconnect',titleId:'rc'});
  const sr=24000,d=new Float32Array(sr*2);for(let i=0;i<d.length;i++)d[i]=0.2*Math.sin(i/9);X.addTake('tk1',d,sr);X.addTake('tk2',d,sr);
  X.S.stories['x-rc']={title:'Reconnect',script:S,cast:{},scenes:[{exports:0,tracks:[{id:'tMP',name:'MACHINE POET',role:'char'}],clips:[
    {id:'c1',trackId:'tMP',takeId:'tk1',takeNo:1,mode:'line',cue:0,start:0,in:0,out:2,at:1797000000000,name:'Line 1 · take 1'},
    {id:'c2',trackId:'tMP',takeId:'tk2',takeNo:1,mode:'line',cue:1,start:3,in:0,out:2,at:1797000060000,name:'Line 2 · take 1'}]}]};
  X.S.story='x-rc';X.S.scene=0;X.S.parsed['x-rc']=X.parseScript(S)},SCRIPT);
await p.click('#bFolder');await wait(2500);
const files=()=>ev(async()=>{const r=await(await navigator.storage.getDirectory()).getDirectoryHandle('raw');let d;try{d=await(await r.getDirectoryHandle('rc')).getDirectoryHandle('takes')}catch(e){return{}}const o={};for await(const [n,h] of d.entries()){const f=await h.getFile();o[n]=f.lastModified}return o});
const f1=await files();log('the takes are written to the folder once',Object.keys(f1).length===2);
await wait(1200);
// the folder drops and he reconnects: the record of what's written is lost, as it was for him
await ev(async()=>{window.__T.S.files={};window.__T.FS.skipped=0});
await ev(()=>document.getElementById('bPick').click());await wait(2500);
const f2=await files();
log('reconnecting writes nothing again',JSON.stringify(f1)===JSON.stringify(f2));
log('the takes already there are noted',await ev(()=>Object.keys(window.__T.S.files).length===2&&window.__T.FS.skipped===2));
// an automatic repair on opening a scene can be undone and is written down
const r=await ev(async()=>{const X=window.__T,s=X.sc();s.clips[1].in=0;s.clips[1].out=2;s.clips.push({id:'c3',trackId:'tMP',takeId:'tk1',takeNo:2,mode:'line',cue:1,start:5,in:1.0,out:2,at:1797000090000,name:'Line 2 · take 2'});
  s.clips[0].out=1.5;s.clips[2].in=0.2;s.clips[2].cue=1;s.clips[1].muted=true; // line 2's take 2 reads the same stretch of take 1 as line 1: a repair trims it
  await X.openScene(0);const fx=X.HEALTH.fixes[0];return{undo:X.S.undo.length,note:fx&&fx.what,moved:fx&&fx.moved}});
console.log(JSON.stringify(r));
log('an automatic repair on open can be undone',r.undo>=1);
log('it is written down for the Hub with what moved',!!r.note&&/Undo puts it back/.test(r.note)&&Array.isArray(r.moved));
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
