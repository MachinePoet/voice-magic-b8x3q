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
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMARA: Did you hear that?\nJONAH: It does that.\nMARA: I didn\'t say anything.');await p.click('#bScriptApply');await p.waitForTimeout(500);
const tid=await p.evaluate(()=>window.__T.storyDef(window.__T.S.story).titleId);
await p.evaluate(t=>{window.__ADDF(t+'/board/'+t+'_board_v1_animatic.mp4');window.__ADDF(t+'/board/'+t+'_board_v1.board.json',JSON.stringify({format:'lazarus-board/1',place:[{scene:1,line:1,start:4,end:5.5},{scene:1,line:3,start:7,end:8.2}],shots:[]}))},tid);
const arm=await p.evaluate(()=>[...document.querySelectorAll('#armSel option')].map(o=>o.value+':'+o.textContent));console.log('arm',arm.join(', '));
await p.selectOption('#armSel',{label:'MARA'}).catch(async()=>{await p.selectOption('#armSel',{index:1})});
await p.selectOption('#modeSel','pic');await p.waitForTimeout(1500);
// the board's animatic for the picture
console.log('panel',await p.evaluate(()=>({shown:!document.getElementById('tpPanel').hidden,none:document.getElementById('tpNone').innerText,info:document.getElementById('tpInfo').innerText})));
await p.click('#nav button[data-page="mix"]');await p.waitForTimeout(900);await p.click('#mxBoardAnim');await p.waitForTimeout(1500);
await p.click('#nav button[data-page="record"]');await p.waitForTimeout(400);await p.selectOption('#modeSel','line');await p.selectOption('#modeSel','pic');await p.waitForTimeout(1200);
console.log('panel2',JSON.stringify(await p.evaluate(()=>({none:document.getElementById('tpNone').hidden,src:!!document.getElementById('tpVideo').src,line:document.getElementById('tpLine').innerText,info:document.getElementById('tpInfo').innerText,light:document.getElementById('l1').innerText}))));
await p.evaluate(()=>{window.__T.S.cue=0});
await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.TP.run,null,{timeout:15000});
console.log('run',JSON.stringify(await p.evaluate(()=>{const R=window.__T.TP.run;return R&&{rec:R.rec,s0:R.s0,s1:R.s1,playStart:R.playStart,hasV:R.hasV}})));
await p.waitForFunction(()=>document.getElementById('tpStreamer').style.display==='block',null,{timeout:15000});await p.screenshot({path:'shots/tp_countin.png'}); /* it crosses in the last 2 s before the place */
console.log('count light',await p.evaluate(()=>document.getElementById('l1').innerText),'streamer',await p.evaluate(()=>document.getElementById('tpStreamer').style.display+' '+document.getElementById('tpStreamer').style.left));
await p.waitForFunction(()=>/^RECORDING/.test(document.getElementById('l1').innerText),null,{timeout:15000});await p.waitForTimeout(500);await p.screenshot({path:'shots/tp_rec.png'});console.log('rec light',await p.evaluate(()=>document.getElementById('l1').innerText.slice(0,60)),'video t',await p.evaluate(()=>document.getElementById('tpVideo').currentTime.toFixed(2)));
await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:15000});await p.waitForTimeout(600);
console.log('take',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>c.toPic).map(c=>({cue:c.cue,start:c.start,in:+c.in.toFixed(3),out:+c.out.toFixed(2),muted:c.muted,dub:c.dub})))),'run after',await p.evaluate(()=>window.__T.TP.run));
// another take replaces the first
await p.selectOption('#armSel',{label:'MARA'});await p.evaluate(()=>{window.__T.S.cue=0});await p.keyboard.press('r');await p.waitForTimeout(3600);await p.keyboard.press('r');
await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:15000});await p.waitForTimeout(500);
await p.keyboard.press('Escape');await p.waitForTimeout(300);console.log('two takes',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>c.toPic).map(c=>({start:c.start,muted:c.muted,name:c.name})))));
// watch the place of line 3 (MARA again) without recording
await p.selectOption('#armSel',{label:'MARA'});await p.evaluate(()=>{window.__T.S.cue=2});await p.waitForTimeout(1700);
console.log('line3 info',await p.evaluate(()=>document.getElementById('tpInfo').innerText.split('\n')[0]));
await p.click('#tpWatch');await p.waitForFunction(()=>window.__T.TP.run,null,{timeout:8000}).catch(()=>{});await p.waitForTimeout(150);console.log('watch',JSON.stringify(await p.evaluate(()=>{const R=window.__T.TP.run;return R&&{rec:R.rec,s0:R.s0,rec_:window.__T.A.recording}})));
await p.waitForFunction(()=>!window.__T.TP.run,null,{timeout:15000});console.log('watch ended, clips',await p.evaluate(()=>window.__T.sc().clips.filter(c=>c.toPic).length));
// a line with no place records at the playhead
await p.evaluate(t=>window.__ADDF(t+'/board/'+t+'_board_v2.board.json',JSON.stringify({format:'lazarus-board/1',place:[{scene:1,line:1,start:4,end:5.5}],shots:[]})),tid);
await p.evaluate(()=>window.__T.tpScan(true));await p.waitForTimeout(400);
console.log('no place',await p.evaluate(()=>document.getElementById('tpInfo').innerText.split('\n')[0]));
await p.setViewportSize({width:1920,height:1080});await p.evaluate(()=>{window.__T.S.cue=0;scrollTo(0,0)});await p.click('#lines .ln');await p.waitForTimeout(1700);await p.screenshot({path:'shots/tp_idle.png'});await p.evaluate(()=>scrollTo(0,600));await p.waitForTimeout(300);await p.screenshot({path:'shots/tp_scrolled.png'});
console.log('ERR',errs.join('\n')||'none');await b.close()})();
