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
await p.selectOption('#armSel',{label:'MP'}).catch(()=>{});await p.waitForTimeout(800);// a line-by-line take on a picture-led scene goes to its place and moves nothing else
await p.evaluate(()=>{const T=window.__T,s=T.sc(),tr=s.tracks.find(x=>x.name==='MP');s.clips.push({id:'k3',trackId:tr.id,takeId:'x3',start:10,in:0,out:1,cue:2,cueEnd:2,mode:'line',muted:false,at:1,name:'l3'})});
await p.selectOption('#modeSel','line');await p.waitForTimeout(2000);await p.evaluate(()=>{window.__T.S.cue=1});
await p.keyboard.press('r');await p.waitForTimeout(2500);await p.keyboard.press('r');
await p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:15000});await p.waitForTimeout(600);
console.log('clips',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,mode:c.mode})))));
console.log('ERR',errs.join(' | ')||'none');await b.close()})();
