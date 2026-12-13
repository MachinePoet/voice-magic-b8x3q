// His real David layout from tonight: David's line sat at 0:00 on top of the read. Open the scene: it must be put right.
const { chromium } = require('playwright');const fs=require('fs');
// A stand-in for the saved session (no real data): a straight read of 4 lines whose marks still use the old numbers,
// after a DAVID line was added as line 4, and David's recorded line laid at 0:00 on top of the read.
const SCRIPT='## David\nMACHINE POET: Went fishing at the retention pond behind Walmart.\nMACHINE POET: Caught a shopping cart named David.\nMACHINE POET: Lives in my garage now and curses like a sailor.\nDAVID: You clanker, I was happy down there.\nMACHINE POET: Should have tossed him back.\n';
const D={title:'David',script:SCRIPT,cast:{'MACHINE POET':{voiceName:'Lucy Guff',convert:true},'DAVID':{voiceName:'Callum - Husky Trickster',convert:true}},
  scenes:[{exports:0,tracks:[{id:'tMP',name:'MACHINE POET',role:'char'},{id:'tD',name:'DAVID',role:'char'}],clips:[
   {id:'run6',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:0,cueEnd:4,start:0,in:0.11,out:23.26,lineText:'Went fishing at the retention pond behind Walmart.',lineEndText:'Should have tossed him back.',marks:[{i:0,t:0},{i:1,t:6.88},{i:2,t:11.44},{i:3,t:17.2}],conv:{takeId:'c6',base:0.11,cin:0.11,cout:23.26,sig:'x'}},
   {id:'run5',trackId:'tMP',takeId:'k5',takeNo:5,mode:'run',cue:0,cueEnd:4,start:0,in:1.69,out:18.17,muted:true,marks:[{i:0,t:0},{i:1,t:5.18},{i:2,t:8.25},{i:3,t:13.32}]},
   {id:'d1',trackId:'tD',takeId:'kd1',takeNo:1,mode:'line',cue:3,start:0,in:0,out:0.23,muted:true,lineText:'You clanker, I was happy down there.'},
   {id:'d2',trackId:'tD',takeId:'kd2',takeNo:2,mode:'line',cue:3,start:0,in:1.27,out:5.15,lineText:'You clanker, I was happy down there.',conv:{takeId:'cd2',base:1.27,cin:1.27,cout:5.15,sig:'y'}}]}]};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:950}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
const r=await p.evaluate(D=>{const X=window.__T,S=X.S;S.stories['x-david']=D;S.story='x-david';S.scene=0;S.parsed['x-david']=X.parseScript(D.script);
  const P=X.scenes()[0];const s=X.sc();const n=X.repairScene(s,0);
  const tr=id=>s.tracks.find(t=>t.id===id).name;
  const use=s.clips.filter(c=>!c.muted).map(c=>({who:tr(c.trackId),lines:(c.cue+1)+'-'+((c.cueEnd!=null?c.cueEnd:c.cue)+1),s:+c.start.toFixed(2),e:+(c.start+c.out-c.in).toFixed(2),marks:(c.marks||[]).map(m=>m.i+1).join(',')})).sort((a,b)=>a.s-b.s);
  const items=X.dlgItems().filter(x=>!x.c.muted).map(x=>x.tr.name.split(' ')[0]+' '+x.line+(x.lineEnd!==x.line?'-'+x.lineEnd:'')+' '+x.start.toFixed(2)+'-'+x.end.toFixed(2));
  const again=X.repairScene(s,0);const trs=X.trState?X.trState():null;
  const t=X.trState();return {translated:t.conv+'/'+t.keep,fixed:n,again,use,items,lines:P.lines.map(l=>l.speakers[0]+': '+l.text.slice(0,20))}},D);
console.log(JSON.stringify(r,null,1));
const order=r.use.map(u=>u.who+' '+u.lines);
const ok=JSON.stringify(order)===JSON.stringify(['MACHINE POET 1-3','DAVID 4-4','MACHINE POET 5-5'])&&r.use.every((u,i)=>i===0||u.s>=r.use[i-1].e)&&r.again===0&&r.translated==='5/5';
console.log(ok?'PASS':'FAIL');console.log('ERR',errs.join('\n')||'none');await b.close()})();
