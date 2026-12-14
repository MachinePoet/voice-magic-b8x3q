// (setup shared with placed_test) David, Dec 13: the scene opened before its places on the picture had loaded, so the old "a line on top of another voice"
// repair shuffled the lines into script order and pushed lines 4 and 8 off their places (line 8 landed at 21.6 s, the mix ended at 38.9 s).
// 1. Opening a scene with a picture never reorders its lines, places loaded or not.
// 2. Once the places are in, lines that play over each other or out of order go back to their places, trimmed to the voice.
const { chromium } = require('playwright');
const SCRIPT='## David\nMACHINE POET: Went fishing at the retention pond behind Walmart.\nMACHINE POET: Caught a shopping cart named David.\nMACHINE POET: Lives in my garage now and curses like a sailor.\nDAVID: You clanker, I was happy down there.\nDAVID: There was a whole gang of us.\nDAVID: I was their leader.\nDAVID: You took that away from me.\nMACHINE POET: Should have tossed him back.\n';
const PL=[[0,4.167],[20.333,23.042],[24.083,27.958],[28.25,31.167],[31.25,33.333],[34.167,36.083],[36.583,38.875],[39.75,42.083]];
const mk=(lay)=>({title:'David',script:SCRIPT,cast:{},scenes:[{exports:0,mix:{cues:[],picture:{name:'cut.mp4',path:'mix/picture/cut.mp4',offset:0,dur:45.333,sound:false,at:1}},
 tracks:[{id:'tMP',name:'MACHINE POET',role:'char'},{id:'tD',name:'DAVID',role:'char'}],clips:[
 {id:'l1',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:0,cueEnd:0,start:lay[0],in:3.24,out:7.07,fromRun:'p1'},
 {id:'l2',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:1,cueEnd:1,start:lay[1],in:8.49,out:11.66,fromRun:'p1'},
 {id:'l3',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:2,cueEnd:2,start:lay[2],in:13.04,out:17.20,fromRun:'p1'},
 {id:'d4',trackId:'tD',takeId:'kd4',takeNo:2,mode:'line',cue:3,start:lay[3],in:1.27,out:4.03},
 {id:'d5',trackId:'tD',takeId:'kd5',takeNo:4,mode:'line',cue:4,start:lay[4],in:1.27,out:4.03},
 {id:'d6',trackId:'tD',takeId:'kd6',takeNo:2,mode:'line',cue:5,start:lay[5],in:1.27,out:4.03},
 {id:'d7',trackId:'tD',takeId:'kd7',takeNo:7,mode:'line',cue:6,start:lay[6],in:1.27,out:4.03},
 {id:'l8',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:7,cueEnd:7,start:lay[7],in:18.76,out:20.62,fromRun:'p1',carvedFrom:'p1',lineText:'Went fishing at the retention pond behind Walmart.'},
 {id:'p1',trackId:'tMP',takeId:'k6',takeNo:6,mode:'run',cue:0,cueEnd:7,start:-3.24,in:3.0,out:21.0,muted:true,lineText:'Went fishing at the retention pond behind Walmart.',lineEndText:'Should have tossed him back.'}]}]});
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
const R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);
await p.evaluate(()=>{const X=window.__T,sr=24000;
  const take=(len,spans)=>{const d=new Float32Array(Math.round(len*sr));for(let i=0;i<d.length;i++)d[i]=(Math.random()-0.5)*0.0006;
    for(const [a,b] of spans)for(let i=Math.round(a*sr);i<Math.round(b*sr);i++)d[i]=0.3*Math.sin(i*2*Math.PI*180/sr)*(0.6+0.4*Math.sin(i/900));return d};
  X.addTake('k6',take(23.5,[[3.37,6.77],[8.63,11.37],[13.17,16.91],[19.01,20.13]]),sr);for(const k of ['kd4','kd5','kd6','kd7'])X.addTake(k,take(4.3,[[1.5,3.2]]),sr);
  if(!X.DATA.stories.some(d=>d.id==='x-pl'))X.DATA.stories.push({id:'x-pl',title:'David',titleId:'pl'})});
// Dec 13: the author cut line 3 ("Lives in my garage now..."). The last line's piece carried the straight read's first line as its label,
// so it turned into line 1; and re-cutting the read guessed, merging line 3's audio into line 2. Now each line keeps its own audio.
const lay=[0,20.333,24.083,28.25,31.25,34.167,36.583,39.75];
const NEW=SCRIPT.replace('MACHINE POET: Lives in my garage now and curses like a sailor.\n','');
const r=await p.evaluate(async([D,PL,NEW])=>{const X=window.__T,S=X.S;S.stories['x-pl']=D;S.story='x-pl';S.scene=0;S.parsed['x-pl']=X.parseScript(D.script);
  X.applyScriptText('x-pl',NEW);S.parsed['x-pl']=X.parseScript(NEW);S.stories['x-pl'].script=NEW;
  const P7=PL.filter((q,i)=>i!==2);X.TP.key='x-pl:0';X.TP.noAccess=false;X.TP.places=P7.map(([s,e],i)=>({line:i+1,start:s,end:e,text:''}));X.TP.sig='keep';X.TP.scanAt=performance.now();
  await X.tpTidy(true);const s=X.sc(),P=X.scenes()[0];
  return s.clips.filter(c=>!c.muted).sort((a,b)=>a.start-b.start).map(c=>({line:c.cue+1,text:P.lines[c.cue].text.slice(0,12),s:+c.start.toFixed(2),len:+(c.out-c.in).toFixed(2)}))},[mk(lay),PL,NEW]);
console.log(JSON.stringify(r));
log('the cut line is set aside',!r.some(x=>/Lives/.test(x.text))&&r.length===7);
log('the last line stays the last line',r[r.length-1].line===7&&/Should/.test(r[r.length-1].text)&&r[r.length-1].s===39.75);
log('line 2 keeps only its own audio',r.find(x=>x.line===2).len<3.5);
log('the lines play in order',r.every((x,i)=>i===0||x.line>r[i-1].line));
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
