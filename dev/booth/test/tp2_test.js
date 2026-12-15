require('./judge');
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1700,height:1100}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMARA: Did you hear that?\nJONAH: It does that.\nMARA: I didn\'t say anything at all tonight.');await p.click('#bScriptApply');await p.waitForTimeout(500);
const tid=await p.evaluate(()=>window.__T.storyDef?window.__T.storyDef(window.__T.S.story).titleId:null);
// no 20 Titles access; the places sit in the booth's own folder (raw\<title>\board)
await p.evaluate(t=>{const files={};files[t+'/board/'+t+'_board_v1.board.json']=new TextEncoder().encode(JSON.stringify({place:[{scene:1,line:1,start:4,end:5.5}]}));
  const fh=(n,d)=>({kind:'file',name:n,async getFile(){return new File([d],n,{lastModified:2})}});
  const dir=pre=>({kind:'directory',async getDirectoryHandle(n){const q=pre?pre+'/'+n:n;if(!Object.keys(files).some(k=>k.startsWith(q+'/')))throw new DOMException('nf','NotFoundError');return dir(q)},
    async*entries(){for(const k of Object.keys(files)){if(!k.startsWith(pre+'/'))continue;const r=k.slice(pre.length+1);if(!r.includes('/'))yield[r,fh(r,files[k])]}}});
  window.__T.FS.dir=dir('');window.__T.FS.state='ok'},tid);
await p.selectOption('#armSel',{label:'MARA'}).catch(async()=>{await p.selectOption('#armSel',{index:1})});
await p.selectOption('#modeSel','pic');await p.waitForTimeout(1800);
console.log('info1',await p.evaluate(()=>document.getElementById('tpInfo').innerText.split('\n')[0]));
await p.evaluate(()=>{window.__T.S.cue=0});await p.keyboard.press('r');await p.waitForFunction(()=>window.__T.TP.run,null,{timeout:15000});
console.log('run1',JSON.stringify(await p.evaluate(()=>{const R=window.__T.TP.run;return R&&{s0:R.s0,s1:R.s1}})));
await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:15000});
// a line with no place: stops on its own
await p.selectOption('#armSel',{label:'MARA'});await p.evaluate(()=>{window.__T.S.cue=2;window.__T.S.playhead=9});await p.waitForTimeout(1700);
console.log('info3',JSON.stringify(await p.evaluate(()=>({info:document.getElementById('tpInfo').innerText,line:document.getElementById('tpLine').innerText,cue:window.__T.S.cue,rec:window.__T.A.recording,sav:window.__T.A.saving,act:document.activeElement&&document.activeElement.tagName}))));
const t0=Date.now();await p.click('#tpRec');await p.waitForFunction(()=>window.__T.TP.run,null,{timeout:15000});
console.log('run3',JSON.stringify(await p.evaluate(()=>{const R=window.__T.TP.run;return R&&{s0:R.s0,s1:+R.s1.toFixed(2)}})));
await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:20000});console.log('stopped by itself after',((Date.now()-t0)/1000).toFixed(1),'s');
console.log('ERR',errs.join(' | ')||'none');await b.close()})();
