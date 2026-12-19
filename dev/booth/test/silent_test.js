// Dec 17: "it creates on certain lines empty ones where you just hear the click and then it goes to the next one." He reads the whole script, presses the last line again, clicks line 1 and reads
// it all again in one take. Every press starts a new try of a line, so the presses with nothing said between them were saved as takes. One of them was the last try of line 1, so it went in use.
// The rule: a try with no voice in it isn't a take. What he did say keeps its line, however quietly, and the line's last real try is the one in use.
const { chromium } = require('playwright');
(async()=>{let bad=0;const errs=[],ok=(w,c,x)=>{console.log((c?'ok   ':'FAIL ')+w+(c||x===undefined?'':'  '+JSON.stringify(x).slice(0,900)));if(!c)bad++};
const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({viewport:{width:1500,height:950},permissions:['microphone']}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));await p.addInitScript(()=>localStorage.setItem('mpbooth.help7','1'));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM&&window.__T.S.story);await p.waitForTimeout(400);await p.evaluate(()=>{window.__T.prefs.pickAsk=false});
const LN=['MP: Nine small ovens.','MP: Flour on the floor.','MP: And the bread rose.','MP: Then it sang to us.'];
const fresh=async()=>{await p.evaluate(async t=>{const X=window.__T;X.applyScriptText(X.S.story,t);await X.openScene(0);X.sc().clips=[];X.mixOf().cues=[];X.markDirty()},'## One\n'+LN.join('\n'))};
/* tries: [line, seconds of voice, how loud, clicks]. No voice: a press and the sound of the mouse. The room is never quite silent */
const read=async(tries,mode='run',room=0.0016)=>{const a=tries[0][0];await p.evaluate(m=>{document.querySelector('#nav button[data-page="record"]').click();const s=document.getElementById('modeSel');s.value=m;s.dispatchEvent(new Event('change'))},mode);await p.click('#lines .ln[data-i="'+a+'"]');await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.A.recording&&window.__T.A.ctx.currentTime>window.__T.A.recT0+0.2);
 await p.evaluate(([tries,room])=>{const A=window.__T.A,sr=A.ctx.sampleRate,gap=1.3,len=tries.reduce((n,t)=>n+(t[1]?t[1]+1:gap),1.2),d=new Float32Array(Math.round(sr*len)),M=[];let s=7;const rnd=()=>(s=(s*16807)%2147483647)/2147483647-0.5;for(let k=0;k<d.length;k++)d[k]=rnd()*room;
  const click=(at,g)=>{for(let k=0;k<sr*0.25;k++){const q=Math.round(at*sr)+k;if(q<d.length)d[q]+=rnd()*(k<sr*0.004?g:g*0.12*Math.exp(-k/(sr*0.05)))}};
  let t=0.5;tries.forEach(([i,l,g=0.25],n)=>{M.push({i,at:A.recT0+(n?t-0.45:0)});if(n)click(t-0.45,0.03);if(l){for(let k=Math.round(t*sr);k<(t+l)*sr;k++)d[k]+=g*Math.sin(k/20)*(0.6+0.4*Math.cos(k/1500));t+=l+1}else t+=gap});
  A.capture=null;A.bufs=[d];A.first=A.recT0;A.marks=M;window.__T.S.cue=M[M.length-1].i},[tries,room]);
 await p.keyboard.press('r');await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving);await p.waitForTimeout(250)};
const look=()=>p.evaluate(()=>{const X=window.__T;return X.sc().clips.map(c=>{const tk=X.T.get(c.takeId),i0=Math.floor(c.in*tk.sr),i1=Math.floor(c.out*tk.sr);let pk=0,v=0,n=0;for(let k=0;k<tk.data.length;k++)pk=Math.max(pk,Math.abs(tk.data[k]));for(let k=i0;k+480<=i1;k+=480){let q=0;for(let j=k;j<k+480;j++)q+=tk.data[j]*tk.data[j];if(Math.sqrt(q/480)>0.004)v+=480/tk.sr}return{l:c.cue,e:c.cueEnd,marks:(c.marks||[]).map(m=>m.i),use:!c.muted,voice:+v.toFixed(2),len:+(c.out-c.in).toFixed(2),name:c.name,start:+c.start.toFixed(2),tries:c.tries,no:c.takeNo}})});
const per=(r,l)=>r.filter(c=>c.l<=l&&(c.e??c.l)>=l),inUse=(r,l)=>per(r,l).filter(c=>c.use);
// 1. what he does: the last line pressed again, then line 1, and round once more
await fresh();await read([[0,1.1],[1,1.2],[2,1.3],[3,1.4],[3,0],[0,1.15],[1,1.25],[2,1.35],[3,1.45],[3,0],[0,1.2],[1,1.3],[2,1.4],[3,1.5]]);let r=await look();
ok('three times round the script: three takes of every line',[0,1,2,3].every(l=>per(r,l).length===3),r.map(c=>[c.name,c.voice]));
ok('and every one of them has his voice',r.every(c=>c.voice>0.8),r.filter(c=>c.voice<=0.8));
ok('numbered 1 to 3, no number missing',[0,1,2,3].every(l=>per(r,l).map(c=>c.no).sort().join()==='1,2,3'&&per(r,l).every(c=>c.tries===3)),r.map(c=>[c.name,c.no,c.tries]));
ok('his last try of each is in use',[0,1,2,3].every(l=>inUse(r,l).length===1&&Math.abs(inUse(r,l)[0].voice-[1.2,1.3,1.4,1.5][l])<0.12),r.filter(c=>c.use));
ok('the last line doesn\'t keep the silence and the click that came after it',per(r,3).every(c=>c.len<c.voice+0.75),per(r,3));
// 2. the empty one was the last try of the line
await fresh();await read([[0,1.1],[1,1.2],[2,1.3],[3,1.4],[0,0],[1,1.25],[2,1.35],[3,1.45]]);r=await look();
ok('line 1 pressed and left without a word: his real take of it stays in use',inUse(r,0).length===1&&inUse(r,0)[0].voice>0.9&&per(r,0).length===1,per(r,0));
ok('and the others have the new ones',[1,2,3].every(l=>inUse(r,l).length===1&&per(r,l).length===2),r.map(c=>[c.name,c.use,c.voice]));
// 3. two presses in a row with nothing said, and a press before the first word
await fresh();await read([[0,0],[0,0],[0,1.1],[1,1.2],[1,0],[1,0],[1,1.25],[2,1.3]]);r=await look();
ok('several empty presses in a row leave nothing behind',per(r,0).length===1&&per(r,1).length===2&&per(r,2).length===1&&r.every(c=>c.voice>0.8),r.map(c=>[c.name,c.voice]));
// 3b. Dec 18: R started on the last line, so he clicked line 1 and read from there. When line 1 is short, what he said was saved under the line he'd left
for(const [w,v] of [['a short line',0.45],['one word',0.3],['a longer one',1.1]]){await fresh();await read([[3,0],[0,v],[1,1.2],[2,1.3]]);r=await look();ok('begun on the wrong line, then moved to line 1, '+w+': nothing is saved under the line he left',per(r,3).length===0&&[0,1,2].every(l=>inUse(r,l).length===1),r);
 await fresh();await read([[0,0],[2,v],[3,1.4],[2,v],[3,1.5]]);r=await look();ok('the same further down, read twice, '+w,per(r,0).length===0&&per(r,1).length===0&&per(r,2).length===2&&per(r,3).length===2,r.map(c=>[c.name,c.voice]))}
// 4. line by line, with Enter for another take
await fresh();await read([[1,1.2],[1,0],[1,1.3],[1,0]],'line');r=await look();
ok('line by line: an empty try isn\'t a take either',per(r,1).length===2&&r.every(c=>c.voice>0.8)&&inUse(r,1).length===1&&inUse(r,1)[0].voice>1.1,r.map(c=>[c.name,c.use,c.voice]));
// 5. whatever he says is kept, however quietly or quickly he says it
await fresh();await read([[0,1.1],[1,1.2,0.012],[2,0.25],[3,1.4],[0,1.15],[1,1.25,0.012],[2,0.25],[3,1.45]]);r=await look();
ok('a whispered line is a take',per(r,1).length===2,r.map(c=>[c.name,c.voice]));ok('and so is one short word',per(r,2).length===2,r.map(c=>[c.name,c.voice]));
// 5b. a microphone that sends pure silence between words, and a loud room: not one of his lines goes
for(const [w,room] of [['a microphone that sends pure silence between words',0],['a loud room',0.09],['a very loud room',0.2]]){await fresh();await read([[0,1.1],[1,1.2,0.1],[2,0.3],[3,1.4],[0,1.15],[1,1.25,0.1],[2,0.3],[3,1.45]],'run',room);r=await look();ok(w+': all eight are kept',[0,1,2,3].every(l=>per(r,l).length===2),r.map(c=>c.name))}
await fresh();await read([[0,1.1],[1,1.2],[1,0],[0,1.15],[1,1.25]],'run',0);r=await look();ok('pure silence between words: the empty try still goes',per(r,0).length===2&&per(r,1).length===2,r.map(c=>c.name));
// 6. once through, with a line he passed over
const shown=()=>p.evaluate(()=>[0,1,2,3].map(i=>!!document.querySelector('#lines .ln[data-i="'+i+'"] .chip')).join());
const order=r=>{const u=r.filter(c=>c.use).sort((x,y)=>x.start-y.start);return u.every((c,i)=>!i||(c.l>u[i-1].l&&c.start>=u[i-1].start+u[i-1].len-0.35))}; /* a take ends with 0.3 s of room: that may run under the next line, the voice may not */
await fresh();await read([[0,1.1],[1,0],[2,1.3],[3,1.4]]);r=await look();
ok('once through, passing over line 2: the three he said are kept',[0,2,3].every(l=>inUse(r,l).length===1&&inUse(r,l)[0].voice>0.8)&&order(r),r);
ok('and line 2 isn\'t counted as recorded',per(r,1).length===0&&await shown()==='true,false,true,true',[per(r,1),await shown()]);
await fresh();await read([[0,1.1],[1,1.2],[2,1.3],[3,1.4]]);await read([[0,1.15],[1,0],[2,1.35],[3,1.45]]);r=await look();
ok('he had a take of line 2 already: it stays in use, between the new ones',[0,1,2,3].every(l=>inUse(r,l).length===1)&&inUse(r,1)[0].voice>1&&order(r),r.filter(c=>c.use));
await fresh();await read([[1,1.2]],'line');await read([[0,1.15],[1,0],[2,1.35],[3,1.45]]);r=await look();
ok('the same when that take was a single one',[0,1,2,3].every(l=>inUse(r,l).length===1)&&inUse(r,1)[0].voice>1&&order(r),r.filter(c=>c.use));
// 7. one step of Undo, and nothing said at all
await fresh();await read([[0,1.1],[1,1.2]]);const was=JSON.stringify(await look());await read([[0,1.15],[1,0],[0,1.2],[1,1.25]]);await p.evaluate(()=>document.activeElement.blur());await p.keyboard.press('Control+z');await p.waitForTimeout(250);ok('one Undo takes the whole read back out',JSON.stringify(await look())===was);
await fresh();await read([[0,1.1],[1,1.2],[0,0],[1,0]]);r=await look();ok('back to the top, and then he stopped without a word: both real takes stay in use',r.length<=2&&[0,1].every(l=>inUse(r,l).length===1),r);
ok('no errors on the page',!errs.length,errs);console.log('ERR',errs.join(' | ')||'none');console.log(bad?'FAIL':'PASS');await b.close()})();
