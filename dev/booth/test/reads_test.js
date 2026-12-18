// Dec 15: "It's not capturing it at that recording time. So it's not slicing it in the right way yet." With Follow my voice on, 42 of 115 cuts in one
// afternoon's straight reads fell in the pause before, or inside, the line he'd just read. And the mouse and keys stayed on the ends of takes.
// Made-up lines and made-up sound here: noise shaped like speech, with breaths between lines, stops inside lines, and clicks in the air, two of them right beside a word.
// He really reads to a card: the booth is recording, a stand-in for Chrome's speech recognition hears each word a moment after it's said.
const { chromium } = require('playwright');
const LINES=['Nine small ovens woke before the street.','Flour. Water. Salt.','The baker hummed.','And the bread rose, and the bread rose.','Slow.','She opened the door.'];
// what is said when (seconds): [line, start, end] per stretch; a stop inside a line is a short breath
const SAID=[[0,0.9,2.9],[1,3.95,4.25],[1,4.75,5.05],[1,5.5,5.8],[2,6.95,7.85],[3,8.8,9.6],[3,10.0,10.85],[4,11.7,12.1],[5,13.1,14.1]],CLICKS=[0.35,3.4,6.0,8.65,14.75],LEN=15;
const from=i=>Math.min(...SAID.filter(x=>x[0]===i).map(x=>x[1])),to=i=>Math.max(...SAID.filter(x=>x[0]===i).map(x=>x[2]));
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:1500,height:1000},permissions:['microphone']}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));let bad=0;const ok=(w,c,x)=>{console.log((c?'ok   ':'FAIL ')+w+(c||x===undefined?'':'  '+JSON.stringify(x)));if(!c)bad++};
await p.addInitScript(()=>{window.SpeechRecognition=window.webkitSpeechRecognition=class{start(){window.__SR=this}stop(){}abort(){}}});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\n'+LINES.map(l=>'MP: '+l).join('\n'));await p.click('#bScriptApply');await p.waitForTimeout(400);
await p.evaluate(()=>{window.__sound=(said,clicks,len,sr)=>{const d=new Float32Array(Math.round(len*sr));let s=5;const r=()=>(s=(s*16807)%2147483647)/1073741823.5-1;for(let i=0;i<d.length;i++)d[i]=r()*0.0004;
  for(const [,a,z] of said)for(let i=Math.round(a*sr);i<z*sr;i++){const t=i/sr-a;d[i]+=0.3*(0.55+0.45*Math.cos(2*Math.PI*t/0.19))*(0.7*Math.sin(2*Math.PI*140*t)+0.3*r())}
  for(const c of clicks)for(let i=0;i<0.02*sr;i++)d[Math.round(c*sr)+i]+=r()*0.12*Math.exp(-i/(0.004*sr));return d};
  // what he actually read replaces the fake microphone's beeps, and the take is stopped as usual
  window.__read=(said,clicks,len)=>{const A=window.__T.A;A.capture=null;A.bufs=[window.__sound(said,clicks,len,A.ctx.sampleRate)];A.first=A.recT0}});
const blur=()=>p.evaluate(()=>document.activeElement&&document.activeElement.blur()),clips=()=>p.evaluate(()=>JSON.parse(JSON.stringify(window.__T.sc().clips)));
const line=async i=>{await p.click('#lines .ln[data-i="'+i+'"]');await p.waitForTimeout(150);await blur()};
await p.evaluate(()=>{window.__T.prefs.pickAsk=false});
const startRun=async mode=>{await p.selectOption('#modeSel',mode);await line(0);await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.A.recording&&window.__T.A.ctx.currentTime>window.__T.A.recT0,null,{timeout:15000})};
const stop=async()=>{await p.keyboard.press('r');await p.waitForFunction(()=>!window.__T.A.saving&&!window.__T.A.recording);await p.waitForTimeout(300);await p.evaluate(()=>{const d=document.getElementById('pick');if(d&&!d.hidden)d.querySelector('[data-pk=later]').click()})};
await p.evaluate(()=>window.LVM.go&&window.LVM.go('record'));await p.evaluate(()=>window.__T.go&&window.__T.go('record'));

// 1. the straight read, following his voice. Each word is heard 0.12 s after it's said, so the card moves while he's still in the pause
await startRun('run');
await p.evaluate(async({LINES,SAID})=>{const A=window.__T.A,T0=A.recT0,heard=[];const ev=[];LINES.forEach((l,i)=>{const w=l.toLowerCase().replace(/[^a-z ]/g,'').split(' '),seg=SAID.filter(x=>x[0]===i);const tot=seg.reduce((a,x)=>a+x[2]-x[1],0);let k=0;for(const [,a,z] of seg){const n=seg.indexOf(seg.find(x=>x[1]===a))===seg.length-1?w.length-k:Math.max(1,Math.round(w.length*(z-a)/tot));for(let q=0;q<n&&k<w.length;q++,k++)ev.push([a+(z-a)*(q+1)/n+0.12,w[k]])}});
  for(const [t,w] of ev){await new Promise(r=>setTimeout(r,Math.max(0,(T0+t-A.ctx.currentTime)*1000)));heard.push(w);const res=[{isFinal:false,0:{transcript:heard.join(' ')},length:1}];window.__SR.onresult&&window.__SR.onresult({results:res,resultIndex:0})}},{LINES,SAID});
const card=await p.evaluate(()=>window.__T.S.cue);ok('the card reached the last line by itself',card===5,card);
await p.evaluate(a=>window.__read(...a),[SAID,CLICKS,LEN]);await stop();
let c=(await clips()).find(c=>c.mode==='run');ok('the read is one take over the six lines',c&&c.cue===0&&c.cueEnd===5&&c.marks.length===6,c&&[c.cue,c.cueEnd,c.marks]);
const right=ms=>ms.slice(1).map(m=>m.i).filter(i=>{const m=ms.find(x=>x.i===i);return!(m.t>to(i-1)&&m.t<=from(i)+0.01)}).map(i=>i+1);
ok('every line starts where he started it',right(c.marks).length===0,{wrong:right(c.marks),marks:c.marks.map(m=>(m.i+1)+'@'+m.t)});
ok('the moment the card moved is kept as it was, and that it moved by itself',c.marks.slice(1).every(m=>m.v===1&&m.h>to(m.i-1)-0.1&&m.h<to(m.i-1)+0.6),c.marks);
ok('the click before he speaks isn\'t on the read',c.in>CLICKS[0]+0.02&&c.in<=SAID[0][1],c.in);ok('nor is the click that stops it, and his last word is whole',c.out<CLICKS[4]&&c.out>=14.1,c.out);

// 2. one line on its own: all of it, none of its neighbours
const alone=await p.evaluate(()=>[0,1,2,3,4,5].map(i=>{const a=window.__T.lineAudio&&window.__T.lineAudio(0,i);return a&&[+a.a0.toFixed(2),+(a.a0+a.len).toFixed(2)]}));
const whole=(i,a,z)=>a<=from(i)+0.02&&z>=to(i)-0.02&&(i===0||a>=to(i-1)-0.01)&&(i===5||z<=from(i+1)+0.01)&&!CLICKS.some(k=>k+0.02>a&&k<z);
ok('each line plays whole, without its neighbours or a click',alone.every((x,i)=>x&&whole(i,x[0],x[1])),alone);

// 3. the Mix page: the read becomes lines, where he said them
await p.evaluate(()=>{const m=window.__T.mixOf();m.cues.push({id:'bell',sound:'x',lane:'fx',line:1,offset:9.4,at:9.4,gain:0})});
const before=await clips(),bell=await p.evaluate(()=>window.__T.cueAt(window.__T.mixOf().cues[0],window.__T.dlgItems()));
await p.evaluate(()=>window.__T.go('mix'));await p.waitForTimeout(500);
ok('the Mix page offers to cut it',await p.isVisible('#mxCutReads').catch(()=>false));
if(await p.isVisible('#mxCutReads').catch(()=>false)){await p.click('#mxCutReads');await p.waitForTimeout(700);
 const all=await clips(),L=all.filter(x=>!x.muted).sort((x,y)=>x.start-y.start),run=all.find(x=>x.id===c.id);
 ok('six lines, in order',L.length===6&&L.every((x,i)=>x.cue===i&&x.cueEnd===i),L.map(x=>[x.cue,x.cueEnd]));
 ok('each has its own words and nothing else, no clicks',L.every((x,i)=>whole(i,x.in,x.out)),L.map(x=>[x.in,x.out]));
 ok('each sits where he said it',L.every(x=>Math.abs((x.start-x.in)-(c.start-c.in))<0.002),L.map(x=>x.start));
 ok('the read itself is kept whole, set aside',run&&run.muted===true&&JSON.stringify({...run,muted:false})===JSON.stringify(c));
 ok('a sound placed on the read stays at its moment',Math.abs(bell-await p.evaluate(()=>window.__T.cueAt(window.__T.mixOf().cues[0],window.__T.dlgItems())))<0.005);
 ok('the offer is gone',!await p.isVisible('#mxCutReads').catch(()=>false));
 await p.click('#mxUndo');await p.waitForTimeout(400);ok('Undo puts everything back exactly',JSON.stringify(await clips())===JSON.stringify(before));
 await p.click('#mxRedo');await p.waitForTimeout(400);ok('Redo cuts it again',(await clips()).filter(x=>!x.muted).length===6);await p.click('#mxUndo');await p.waitForTimeout(300)}

// 4. a read from before today: its saved cuts are in the wrong pauses. Looking changes nothing; using it gets the right ones
await p.evaluate(()=>{const x=window.__T.sc().clips.find(c=>c.mode==='run');x.in=0.65;x.out=15;x.marks=[{i:0,t:0},{i:1,t:3.87},{i:2,t:5.42},{i:3,t:6.87},{i:4,t:9.92},{i:5,t:11.62}]});
const old=JSON.stringify(await clips()),span=await p.evaluate(()=>{const a=window.__T.lineAudio(0,3);return[a.a0,a.a0+a.len]});
ok('line 4 of the old read plays as line 4',whole(3,span[0],span[1]),span);ok('and nothing saved has changed',JSON.stringify(await clips())===old);
await p.evaluate(()=>window.__T.go('record'));await p.selectOption('#modeSel','line');await line(3);await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.A.recording&&window.__T.A.ctx.currentTime>window.__T.A.recT0+0.05,null,{timeout:15000});
await p.evaluate(()=>window.__read([[3,0.8,2.3]],[2.75],3.2));await stop();
{const all=await clips(),use=all.filter(x=>!x.muted).sort((x,y)=>x.cue-y.cue||x.in-y.in),a=use.find(x=>x.cue===0),n=use.find(x=>x.cue===3),z=use.find(x=>x.cue===4);
 ok('a new take of line 4 opens the old read in the right places',use.length===3&&a&&a.cueEnd===2&&a.out>=to(2)-0.02&&a.out<=from(3)&&z&&z.in<=from(4)+0.02&&z.in>=to(3)-0.01,use.map(x=>[x.cue,x.cueEnd,x.in,x.out]));
 ok('the new take has no click on its end',n&&n.out<2.75&&n.out>=2.3,n&&n.out)}

// 5. said again without stopping: he presses, says it again, presses, says it again
await p.evaluate(()=>{window.__T.sc().clips.length=0});await line(2);await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.A.recording&&window.__T.A.ctx.currentTime>window.__T.A.recT0+0.05,null,{timeout:15000});
await p.evaluate(()=>{const A=window.__T.A,i=A.recCue;A.marks=[{i,at:A.recT0},{i,at:A.recT0+2.4},{i,at:A.recT0+5.2}];window.__read([[2,0.7,1.9],[2,3.1,4.3],[2,5.8,7.0]],[2.4,5.2,7.6],8)});await stop();
{const all=(await clips()).sort((x,y)=>x.takeNo-y.takeNo),len=all.map(x=>+(x.out-x.in).toFixed(2));ok('three tries, three takes, the last is the keeper',all.length===3&&all[2].muted===false&&all[0].muted&&all[1].muted,all.map(x=>x.muted));
 ok('each try is the line alone, with no click or dead air on it',len.every(x=>x>=1.2&&x<=1.2+0.26+0.36),len)}

// 5b. in a straight read he trips on line 3 and says it again: the slip is set aside, and his pauses stay his
await p.evaluate(()=>{window.__T.sc().clips.length=0});await startRun('run');
await p.evaluate(()=>{const A=window.__T.A,T0=A.recT0;A.marks=[[0,0],[1,3.4],[2,6.4],[2,8.6],[3,11.2]].map(([i,t],k)=>({i,at:T0+t}));window.__read([[0,0.9,2.9],[1,3.95,4.25],[1,4.75,5.05],[1,5.5,5.8],[2,6.95,7.5],[2,9.1,10.0],[3,11.6,12.4],[3,12.8,13.6]],[8.6,14.2],14.6)});await stop();
{const all=await clips(),use=all.filter(x=>!x.muted).sort((x,y)=>x.cue-y.cue),air=use.slice(1).map((x,k)=>{const a=use[k];return +(x.start-(a.start+a.out-a.in)).toFixed(2)});
 ok('the second try of line 3 is the one in use',use.length===4&&all.filter(x=>x.muted&&x.cue===2).length===1,use.map(x=>x.cue));
 // from the end of one line's words to the start of the next one's: 1.05 s, then 1.6 s (from the slip), then 1.6 s, less the air each piece carries
 ok('his pauses between lines are kept',air.length===3&&Math.abs(air[0]-(1.05-0.45))<0.15&&Math.abs(air[1]-(1.6-0.45))<0.15&&Math.abs(air[2]-(1.6-0.45))<0.15,air)}

// 5c. he presses ↓ himself: once in the middle of unbroken talking, and twice in one breath to skip line 5
await p.evaluate(()=>{window.__T.sc().clips.length=0});await startRun('run');
await p.evaluate(()=>{const A=window.__T.A,T0=A.recT0;A.marks=[[0,0],[1,3.4],[2,6.3],[3,8.2],[4,11.2],[5,11.35]].map(([i,t])=>({i,at:T0+t}));window.__read([[0,0.9,2.9],[1,3.95,4.25],[1,4.75,5.05],[1,5.5,5.8],[2,6.8,8.2],[3,8.2,10.4],[5,11.9,13.1]],[],13.6)});await stop();
{const x=(await clips()).filter(y=>y.mode==='run'),L=i=>x.find(y=>y.cue===i),len=i=>L(i)?L(i).out-L(i).in:-1;
 ok('a press in the middle of talking cuts there',Math.abs(len(2)-1.4)<0.45&&Math.abs(len(3)-2.2-0.3)<0.45,[len(2),len(3)]);
 /* Dec 17: a skipped line used to stay in the read as an empty stretch, and counted as recorded */
 ok('a line he skipped has no take, and each line he said has its own',x.map(y=>y.cue).join()==='0,1,2,3,5'&&x.every(y=>(y.cueEnd??y.cue)===y.cue&&!y.muted),x.map(y=>[y.cue,y.cueEnd,y.muted]));
 ok('and the next one starts where he started it',len(5)>=1.2&&len(5)<1.76,len(5))}

// 6. two lines with no breath between them stay together
await p.evaluate(()=>{const X=window.__T,s=X.sc(),tr=s.tracks.find(t=>t.name==='MP');s.clips.length=0;const d=window.__sound([[0,0.5,2.4],[1,3.6,3.9],[1,4.3,4.6],[1,4.95,5.25],[2,6.2,6.9],[3,6.9,8.6]],[],10,48000);X.addTake('nb',d,48000);s.clips.push({id:'nb1',trackId:tr.id,takeId:'nb',cue:0,cueEnd:3,in:0.3,out:9,start:0,mode:'run',takeNo:1,name:'x',at:1,marks:[{i:0,t:0},{i:1,t:3.5,z:2.7,a:3.4,h:3.3},{i:2,t:6.1,z:5.5,a:6.0,h:5.9},{i:3,t:6.8,z:6.9,a:6.9,h:6.95}]})});
await p.evaluate(()=>window.__T.cutReads());await p.waitForTimeout(500);
{const L=(await clips()).filter(x=>!x.muted).sort((x,y)=>x.start-y.start);ok('lines 3 and 4 stay one piece',L.length===3&&L[2].cue===2&&L[2].cueEnd===3&&L[2].out>=8.6,L.map(x=>[x.cue,x.cueEnd,x.in,x.out]))}
// 7. he stops after line 5, when the card has already moved to line 6
await p.evaluate(()=>{window.__T.sc().clips.length=0});await startRun('run');
await p.evaluate(({SAID})=>{const A=window.__T.A,T0=A.recT0;A.marks=[[0,0],[1,3.1],[2,5.9],[3,8.0],[4,11.0],[5,12.25]].map(([i,t],k)=>k?{i,at:T0+t,v:1}:{i,at:T0});window.__read(SAID.filter(x=>x[0]<5),[13.2],13.5)},{SAID});await stop();
{const x=(await clips()).find(y=>y.mode==='run');ok('a line he never read isn\'t in the take, and the rest are right',x&&x.cueEnd===4&&x.marks.length===5&&right(x.marks).length===0&&x.out<13.2,x&&[x.cueEnd,x.out,x.marks])}
ok('no errors on the page',errs.length===0,errs);console.log('ERR',errs.join(' | ')||'none');console.log(bad?'FAIL':'PASS');await b.close()})();
