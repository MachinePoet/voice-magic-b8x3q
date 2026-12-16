// Dec 15: in his real David plan the last line carried the timing of the whole read: 29 words for a line of 5, running past the end of the picture.
// Word times are kept from the clip's old edge, so trimming or re-cutting a line leaves them pointing at the wrong moments.
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];let bad=0;const ok=(w,c)=>{console.log((c?'ok   ':'FAIL ')+w);if(!c)bad++},known=(w,c)=>console.log((c?'ok   ':'KNOWN ')+w);p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMP: Nine small ovens.\nMP: Flour here.');await p.click('#bScriptApply');await p.waitForTimeout(400);
const r=await p.evaluate(async()=>{const X=window.__T,sr=24000,d=new Float32Array(sr*8),s=X.sc(),tr=s.tracks.find(t=>t.name==='MP');for(let i=0;i<d.length;i++)d[i]=(Math.random()-0.5)*0.0006;const voice=(a,z)=>{for(let i=Math.round(a*sr);i<z*sr;i++)d[i]=0.3*Math.sin(i*2*Math.PI*180/sr)*(0.6+0.4*Math.sin(i/900))};voice(1,2.2);voice(4,4.9);X.addTake('rd',d,sr);
  const W=[['Nine',1.0],['small',1.4],['ovens.',1.8],['Flour',4.0],['here.',4.5]],mk=(id,cue,i,o,st,ws)=>({id,trackId:tr.id,takeId:'rd',cue,start:st,in:i,out:o,mode:'line',name:id,words:{list:ws.map(([w,t])=>({w,s:+(t-i).toFixed(3),e:+(t-i+0.25).toFixed(3)})),src:'mine',at:1}});
  s.clips=[mk('a',0,0.2,3,2,W.slice(0,3)),mk('b',1,0.2,7.5,20,W)];await X.openScene(0); // saved by an earlier version: where the words were measured from is noted as the scene opens
  X.TP.key=X.S.story+':0';X.TP.noAccess=false;X.TP.places=[{line:1,start:2,end:4,text:'Nine small ovens.'},{line:2,start:20,end:22,text:'Flour here.'}];X.TP.sig='keep';X.TP.scanAt=performance.now();
  const at=()=>X.planObj().lines.map(l=>({start:l.start,end:l.end,w:(l.words||[]).map(w=>[w.word,w.at])})),before=at();
  // line 2's clip is cut back to its own words, the way the repairs do it, and every keeper goes on its place, trimmed to the voice
  const b=s.clips.find(c=>c.id==='b');b.in=3.8;b.out=5.2;await X.tpTidy(true);const c=s.clips.find(c=>c.id==='a');return{before,after:at(),a:{in:c.in,start:c.start},b:{in:b.in,start:b.start}}});
ok('before any trimming the words sit on the sound',JSON.stringify(r.before[0].w)===JSON.stringify([['Nine',2.8],['small',3.2],['ovens.',3.6]]));ok('the keepers go to their places, trimmed to the voice',r.a.start===2&&r.a.in>0.5&&r.b.start===20&&r.b.in>=3.8);
ok('after a trim each word still sits on its sound',r.after[0].w.every(([w,t],i)=>Math.abs(t-(r.a.start+[1,1.4,1.8][i]-r.a.in))<0.03));ok('a line cut out of a longer read keeps only its own words',JSON.stringify(r.after[1].w.map(x=>x[0]))===JSON.stringify(['Flour','here.']));
console.log(bad?'FAIL':'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
