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
await p.evaluate(t=>{window.__ADDF(t+'/board/'+t+'_board_v1.board.json',JSON.stringify({place:[{scene:1,line:1,start:4,end:5.5},{scene:1,line:2,start:7,end:8},{scene:1,line:3,start:10,end:11.5}]}))},tid);
// a straight read: click, line 1 (0.8-2.2), air, line 2 (2.9-3.6), air, line 3 (4.4-5.9), stop click
await p.evaluate(()=>{const T=window.__T,sr=48000,d=new Float32Array(sr*7);const tone=(a,b)=>{for(let i=Math.round(a*sr);i<Math.round(b*sr);i++)d[i]=0.25*Math.sin(i/sr*2*Math.PI*180)*(0.6+0.4*Math.sin(i/sr*2*Math.PI*3))};
  for(let i=0;i<d.length;i++)d[i]=0.003*(Math.random()*2-1);const click=a=>{for(let i=0;i<240;i++)d[Math.round(a*sr)+i]=0.8*(i%2?1:-1)};click(0.2);tone(0.8,2.2);tone(2.9,3.6);tone(4.4,5.9);click(6.6);
  T.addTake('run1',d,sr);const s=T.sc(),tr=s.tracks.find(x=>x.name==='MP');s.clips.push({id:'c1',trackId:tr.id,takeId:'run1',start:0,in:0,out:7,cue:0,cueEnd:2,mode:'run',takeNo:1,muted:false,at:Date.now(),name:'Run · take 1',lineText:'The bakery opens before the sun.',lineEndText:'Flour here, flour there.'})});
await p.selectOption('#armSel',{label:'MP'}).catch(()=>{});await p.selectOption('#modeSel','pic');await p.waitForTimeout(1500);
await p.click('#tpTidy');await p.waitForTimeout(1500);
const before=await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,in:c.in,out:c.out})));
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMP: The bakery opens before the sun.\nNEW HIRE: Hey, baker.\nMP: Nine ovens.\nMP: Flour here, flour there.');await p.click('#bScriptApply');await p.waitForTimeout(800);
const after=await p.evaluate(()=>({run:window.__T.sc().clips.filter(c=>c.muted&&c.mode==='run').map(c=>[c.cue,c.cueEnd]),pieces:window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,in:c.in,out:c.out}))}));
await p.selectOption('#modeSel','pic').catch(()=>{});await p.waitForTimeout(800);await p.click('#tpTidy');await p.waitForTimeout(1200);
const again=await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,in:c.in,out:c.out})));
console.log('before',JSON.stringify(before));console.log('after script',JSON.stringify(after));console.log('tidy again',JSON.stringify(again));
console.log('ERR',errs.join(' | ')||'none');await b.close()})();
