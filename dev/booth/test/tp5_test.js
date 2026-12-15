require('./judge');
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1500,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{const files={};const fh=(n,d)=>({kind:'file',name:n,async getFile(){return new File([d],n,{lastModified:1})}});
  const dir=pre=>({kind:'directory',async getDirectoryHandle(n){const q=pre?pre+'/'+n:n;if(!Object.keys(files).some(k=>k.startsWith(q+'/')))throw new DOMException('nf','NotFoundError');return dir(q)},
    async*entries(){for(const k of Object.keys(files)){if(!k.startsWith(pre+'/'))continue;const r=k.slice(pre.length+1);if(!r.includes('/'))yield[r,fh(r,files[k])]}}});
  window.__ADDF=(k,t)=>{files[k]=new TextEncoder().encode(t)};window.__LVM_TITLES=dir('')});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa',"## One\nMACHINE POET: She locked up.\nNEW HIRE: Hey, baker.\nMACHINE POET: The oven hums past midnight.\nMACHINE POET: It's not your oven.");await p.click('#bScriptApply');await p.waitForTimeout(500);
const tid=await p.evaluate(()=>window.__T.storyDef(window.__T.S.story).titleId);
await p.evaluate(t=>window.__ADDF(t+'/board/'+t+'_board_v1.board.json',JSON.stringify({place:[{scene:1,line:1,start:11.7,end:13.5,text:'She locked up.'},{scene:1,line:2,start:17.8,end:20,text:'The oven hums past midnight.'},{scene:1,line:3,start:22,end:23.7,text:"It’s not your oven."},{scene:1,line:9,start:16.2,end:17.5,text:'Hey, baker.'}]})),tid);
await p.evaluate(()=>window.__T.tpScan(true));
console.log(JSON.stringify(await p.evaluate(()=>[0,1,2,3].map(i=>{const pl=window.__T.tpPlace(i);return pl&&[pl.start,pl.end]}))));
console.log('ERR',errs.join(' | ')||'none');await b.close()})();
