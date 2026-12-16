// Dec 16 (found in the self-check of his real session): he read nine lines straight through, then read again and stopped after three. Both reads stayed in use and played on top of each other.
// The rule: whatever is read again replaces those lines, and only those lines. No line is ever in use twice after a recording or a choice of take.
const { chromium } = require('playwright');
(async()=>{let bad=0;const errs=[],ok=(w,c,x)=>{console.log((c?'ok   ':'FAIL ')+w+(c||x===undefined?'':'  '+JSON.stringify(x).slice(0,700)));if(!c)bad++};
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1500,height:950},permissions:['microphone']}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>localStorage.setItem('mpbooth.help7','1'));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM&&window.__T.S.story);await p.waitForTimeout(400);await p.evaluate(()=>{window.__T.prefs.pickAsk=false});
const LN=['MP: Nine small ovens.','MP: Flour on the floor.','MP: And the bread rose.','MP: Then it sang to us.','MP: Nobody slept.'];
const fresh=async()=>{await p.evaluate(async t=>{const X=window.__T;X.applyScriptText(X.S.story,t);await X.openScene(0);X.sc().clips=[];X.mixOf().cues=[];X.markDirty()},'## One\n'+LN.join('\n'))};
// a straight read from line a, n lines, each l seconds with a pause of 1 s between them
const read=async(a,n,l,more=0)=>{await p.evaluate(()=>{document.querySelector('#nav button[data-page="record"]').click();const s=document.getElementById('modeSel');s.value='run';s.dispatchEvent(new Event('change'))});await p.click('#lines .ln[data-i="'+a+'"]');await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.A.recording&&window.__T.A.ctx.currentTime>window.__T.A.recT0+0.2);
 await p.evaluate(([a,n,l,more])=>{const A=window.__T.A,sr=A.ctx.sampleRate,d=new Float32Array(Math.round(sr*(0.5+n*(l+1)+0.5)));for(let i=0;i<n;i++){const f=0.5+i*(l+1);for(let k=Math.round(f*sr);k<(f+l)*sr;k++)d[k]=0.25*Math.sin(k/20)*(0.6+0.4*Math.cos(k/1500))}A.capture=null;A.bufs=[d];A.first=A.recT0;A.marks=Array.from({length:n+more},(_,i)=>({i:a+i,at:A.recT0+(i?0.5+i*(l+1)-0.15:0)}));window.__T.S.cue=a+n-1},[a,n,l,more]);
 await p.keyboard.press('r');await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving);await p.waitForTimeout(250)};
const look=()=>p.evaluate(()=>{const X=window.__T,u=X.sc().clips.filter(c=>!c.muted).sort((a,b)=>a.start-b.start),n=X.scenes()[0].lines.map(()=>0);for(const c of u)for(let i=c.cue;i<=(c.cueEnd??c.cue);i++)n[i]++;return{times:n,use:u.map(c=>[c.cue,c.cueEnd,c.takeNo,+c.start.toFixed(1),+(c.start+c.out-c.in).toFixed(1)]),over:u.some((c,i)=>i&&c.start<u[i-1].start+u[i-1].out-u[i-1].in-0.05)}});
const once=r=>r.times.every(n=>n===1)&&!r.over;
await fresh();await read(0,5,1.2);let r=await look();ok('a straight read of all five lines: each line once',once(r),r);
await read(0,2,1.6);r=await look();ok('read again and stopped after two: the new read has those two, the first read keeps the rest, nothing on top of anything',once(r),r);
await read(2,3,1.4);r=await look();ok('then the other three: each line once',once(r)&&r.use.length===2,r);
await fresh();await read(0,5,1.2);await read(3,2,1.3);r=await look();ok('only the end read again',once(r),r);
await fresh();await read(0,5,1.2);await read(1,3,1.3);r=await look();ok('only the middle read again',once(r),r);
await read(0,5,1.1);r=await look();ok('and the whole thing again replaces it all',once(r)&&r.use.length===1,r);
// he moves on to the next line and stops before reading it
await fresh();await read(0,3,1.2,1);r=await look();ok('he moved on to line 4 and stopped before reading it: line 4 isn\'t counted as recorded',r.use.length===1&&r.use[0][1]===2&&r.times.join()==='1,1,1,0,0',r);
await read(0,3,1.3);r=await look();ok('and the same three read again: each once',r.times.join()==='1,1,1,0,0'&&!r.over,r);
// the same read, saved by the version before this one, with line 4 counted
await fresh();await read(0,3,1.2);await p.evaluate(()=>{const c=window.__T.sc().clips[0];c.cueEnd=3;c.marks.push({i:3,t:c.out+0.02})});await read(0,3,1.4);r=await look();ok('a read saved earlier that counts a line it doesn\'t have: rereading its real lines sets it aside',r.times.join()==='1,1,1,0,0'&&r.use.length===1,r);
await fresh();await read(0,3,1.2);await p.evaluate(()=>{const c=window.__T.sc().clips[0];delete c.marks});await read(1,3,1.2);r=await look();ok('an old read that can\'t be cut into lines: the new one wins its lines, nothing doubles',r.times.every(n=>n<=1)&&!r.over,r);
await fresh();await read(0,5,1.2);await read(1,3,1.3);await read(0,5,1.1);
// choosing between them
const id=await p.evaluate(()=>window.__T.sc().clips.filter(c=>c.muted&&c.cue===1&&c.cueEnd===3)[0].id);await p.evaluate(id=>window.__T.keepClip(window.__T.sc().clips.find(c=>c.id===id)),id);await p.waitForTimeout(200);r=await look();ok('choosing the shorter read: it takes its three lines, the rest stay',once(r),r);
ok('no errors on the page',!errs.length,errs);console.log('ERR',errs.join(' | ')||'none');console.log(bad?'FAIL':'PASS');await b.close()})();
