require('./judge');
const { chromium } = require('playwright');const fs=require('fs');
const vid=fs.readFileSync(__dirname+'/made-up/cut-12s.webm').toString('base64');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1700,height:1100}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(v=>{const u=Uint8Array.from(atob(v),c=>c.charCodeAt(0));const files={};
  const fh=(n,d)=>({kind:'file',name:n,async getFile(){return new File([d],n,{type:/json$/.test(n)?'application/json':'video/mp4',lastModified:1})}});
  const dir=(pre)=>({kind:'directory',async getDirectoryHandle(n){const q=pre?pre+'/'+n:n;if(!Object.keys(files).some(k=>k.startsWith(q+'/')))throw new DOMException('nf','NotFoundError');return dir(q)},
    async*entries(){for(const k of Object.keys(files)){if(!k.startsWith(pre+'/'))continue;const r=k.slice(pre.length+1);if(!r.includes('/'))yield[r,fh(r,files[k])]}}});
  window.__ADDF=(k,txt)=>{files[k]=txt!=null?new TextEncoder().encode(txt):u};window.__LVM_TITLES=dir('')},vid);
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMP: The bakery opens before the sun.\nMP: Nine ovens.\nMP: Flour here, flour there.');await p.click('#bScriptApply');await p.waitForTimeout(500);
const tid=await p.evaluate(()=>window.__T.storyDef(window.__T.S.story).titleId);
await p.evaluate(t=>{window.__ADDF(t+'/board/'+t+'_board_v1_animatic.mp4');window.__ADDF(t+'/board/'+t+'_board_v1.board.json',JSON.stringify({place:[{scene:1,line:1,start:4,end:5.5},{scene:1,line:2,start:7,end:8}]}))},tid);
await p.click('#nav button[data-page="mix"]');await p.waitForTimeout(900);await p.click('#mxBoardAnim');await p.waitForTimeout(1500);
await p.click('#nav button[data-page="record"]');await p.waitForTimeout(400);await p.selectOption('#modeSel','pic');await p.waitForTimeout(1500);
await p.selectOption('#armSel',{label:'MP'}).catch(()=>{});await p.waitForTimeout(800);console.log('snap box',await p.evaluate(()=>document.getElementById('tpSnap').checked),'pre',await p.evaluate(()=>document.getElementById('tpPre').value));
for(const k of [1,2,3]){await p.evaluate(()=>{});await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.TP.run,null,{timeout:15000});
  const run=await p.evaluate(()=>{const R=window.__T.TP.run;return R&&{s0:R.s0,playStart:R.playStart,hasV:R.hasV,line:R.line}});
  await p.waitForTimeout(1800);const vt=await p.evaluate(()=>document.getElementById('tpVideo').currentTime.toFixed(2));
  await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:20000});await p.waitForTimeout(500);
  console.log('take',k,JSON.stringify(run),'video at',vt,'cue after',await p.evaluate(()=>window.__T.S.cue),'mode',await p.evaluate(()=>document.getElementById('modeSel').value),'modal',await p.evaluate(()=>!!document.querySelector('.modal:not([hidden]),dialog[open]')));}
console.log('clips',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>c.toPic).map(c=>({cue:c.cue,start:c.start,muted:c.muted,name:c.name})))));
await p.keyboard.press('ArrowDown');await p.waitForTimeout(800);console.log('after down cue',await p.evaluate(()=>window.__T.S.cue),await p.evaluate(()=>document.getElementById('tpInfo').innerText.split('\n')[0]));
// voice edges ignore a click and a beep
console.log('edges',JSON.stringify(await p.evaluate(()=>{const sr=48000,d=new Float32Array(sr*3);for(let i=0;i<240;i++)d[Math.round(0.1*sr)+i]=0.8*(i%2?1:-1);/* click */for(let i=0;i<0.12*sr;i++)d[Math.round(0.3*sr)+i]=0.3*Math.sin(i/sr*2*Math.PI*1000);/* beep */
 for(let i=0;i<1.0*sr;i++)d[Math.round(0.9*sr)+i]=0.25*Math.sin(i/sr*2*Math.PI*180)*(0.6+0.4*Math.sin(i/sr*2*Math.PI*3));/* voice 0.9-1.9 */for(let i=0;i<240;i++)d[Math.round(2.4*sr)+i]=0.8*(i%2?1:-1);/* stop click */
 return{on:+window.__T.onsetOf(d,sr).toFixed(2),end:+window.__T.voiceEndOf(d,sr).toFixed(2)}})));
// put every keeper on its place: move the keeper off, then line it up again
await p.evaluate(()=>{const c=window.__T.sc().clips.find(c=>c.toPic&&!c.muted);c.start=10});
await p.click('#tpTidy');await p.waitForTimeout(1200);
console.log('after tidy',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>c.toPic&&!c.muted).map(c=>({start:c.start,in:c.in,out:c.out})))));
console.log('ERR',errs.join(' | ')||'none');await b.close()})();
