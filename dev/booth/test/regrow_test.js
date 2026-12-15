// David, Dec 13: his last line's piece of the straight read had grown back over the whole read. Opening the scene puts it right.
const { chromium } = require('playwright');
const SCRIPT='## Harbor\nMACHINE POET: Rowed out past the breakwater before the fog.\nMACHINE POET: Found a brass bell nobody claimed.\nMACHINE POET: Hangs over my kitchen door and rings at every storm.\nGULL: You rower, it was quiet down there.\nGULL: We had a choir of nine once.\nGULL: I kept the time.\nGULL: You rang me out of it.\nMACHINE POET: Should have left it there.\n';
const D={title:'Harbor',script:SCRIPT,cast:{},scenes:[{exports:0,tracks:[{id:'tMP',name:'MACHINE POET',role:'char'},{id:'tD',name:'GULL',role:'char'}],clips:[
 {id:'l1',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:0,cueEnd:0,start:0,in:3.24,out:7.07,fromRun:'p1',conv:{takeId:'c6',base:0.11,cin:0.11,cout:23.26}},
 {id:'l2',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:1,cueEnd:1,start:20.33,in:8.49,out:11.66,fromRun:'p1',conv:{takeId:'c6',base:0.11,cin:0.11,cout:23.26}},
 {id:'l3',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:2,cueEnd:2,start:24.08,in:13.04,out:17.20,fromRun:'p1',conv:{takeId:'c6',base:0.11,cin:0.11,cout:23.26}},
 {id:'d4',trackId:'tD',takeId:'kd2',takeNo:2,mode:'line',cue:3,start:28.25,in:1.27,out:4.03},
 {id:'l8',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:7,cueEnd:7,start:39.75,in:3.12,out:20.62,carvedFrom:'run6',conv:{takeId:'c6',base:0.11,cin:0.11,cout:23.26}}]}]};
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);
const r=await p.evaluate(D=>{const X=window.__T,S=X.S;if(!X.DATA.stories.some(d=>d.id==='x-rg'))X.DATA.stories.push({id:'x-rg',title:'Harbor',titleId:'rg'});S.stories['x-rg']=D;S.story='x-rg';S.scene=0;S.parsed['x-rg']=X.parseScript(D.script);
  const before=X.healthCheck(0);const c=X.sc().clips.find(c=>c.id==='l8');return {in:c.in,out:c.out,issues:before.issues.filter(i=>i.rule!=='audio').map(i=>i.rule),fixed:before.fixed}},D);
console.log(JSON.stringify(r));
const ok=Math.abs(r.in-17.2)<0.01&&r.out===20.62&&r.fixed>0&&r.issues.length===0;console.log(ok?'PASS':'FAIL');console.log('ERR',errs.join('\n')||'none');await b.close()})();
