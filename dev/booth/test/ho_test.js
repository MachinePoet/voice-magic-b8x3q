require('./judge');
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## Bakery\nMACHINE POET: The bakery opens before the sun.\nMACHINE POET: Nine ovens.');await p.click('#bScriptApply');await p.waitForTimeout(300);
await p.evaluate(()=>{const X=window.__T,s=X.sc(),tr=s.tracks.find(t=>t.name==='MACHINE POET');[0,1].forEach((cue,i)=>{const id=X.uid(),d=new Float32Array(48000).map((_,k)=>0.2*Math.sin(k/20));X.addTake(id,d,48000);s.clips.push({id:X.uid(),trackId:tr.id,takeId:id,start:i*1.5,in:0,out:1,muted:false,cue,name:'mine',peak:0.2})});X.markDirty()});
await p.evaluate(()=>{window.__store={};const st=window.__store;
 const mk=(pre,name)=>({kind:'directory',name,async queryPermission(){return'granted'},async requestPermission(){return'granted'},
  async getDirectoryHandle(n,o){const q=pre+n+'/';if(!(o&&o.create)&&!Object.keys(st).some(k=>k.startsWith(q)))throw new Error('nf');if(o&&o.create)st[q]=st[q]||'DIR';return mk(q,n)},
  async getFileHandle(n,o){const k=pre+n;if(!(k in st)&&!(o&&o.create))throw new Error('nf');return{kind:'file',name:n,getFile:async()=>new File([st[k]||''],n),createWritable:async()=>{const parts=[];return{write:async d=>parts.push(d),close:async()=>{st[k]=new Blob(parts).size}}}}},
  async*entries(){const s=new Set();for(const k of Object.keys(st)){if(!k.startsWith(pre))continue;const r=k.slice(pre.length),n=r.split('/')[0];if(!n||s.has(n))continue;s.add(n);yield[n,r.includes('/')?mk(pre+n+'/',n):{kind:'file'}]}}});
 st['20 Titles/they-have-no-interest-in-us/']='DIR';st['20 Titles/bakery/']='DIR';
 window.showDirectoryPicker=async()=>mk('20 Titles/','20 Titles');});
await p.click('#nav button[data-page="mix"]');await p.waitForTimeout(400);
await p.click('#mxHandoff');await p.waitForTimeout(800);
const modal=await p.evaluate(()=>{const m=document.querySelector('.modal:not([hidden]) .pick-list');return m?m.innerText:null});console.log('picker:',modal);
if(modal){await p.click('.modal .pick-list button');}
await p.waitForFunction(()=>/Handed off|didn/.test(document.getElementById('toast').textContent),null,{timeout:60000});
console.log('toast:',await p.evaluate(()=>document.getElementById('toast').textContent));
console.log('files:',await p.evaluate(()=>JSON.stringify(Object.entries(window.__store).filter(([k,v])=>v!=='DIR'),null,0)));
const md=await p.evaluate(async()=>{return null});
await p.click('#nav button[data-page="progress"]');await p.waitForTimeout(300);console.log('progress:',await p.evaluate(()=>document.querySelector('.pg-row').innerText.replace(/\n/g,' | ')));
console.log('ERR',errs.join('\n')||'none');await b.close()})();
