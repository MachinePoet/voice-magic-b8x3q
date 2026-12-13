const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const ctx=await b.newContext({viewport:{width:1600,height:1000},permissions:['microphone'],acceptDownloads:true});const errs=[];
const p=await ctx.newPage();p.on('pageerror',e=>errs.push('booth: '+e.message));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## Boss\nMACHINE POET: The deli guy calls me boss.\nMACHINE POET: Forty years.\nSON: Hey, buddy.\nMACHINE POET: I was the last guy\'s boss.');await p.click('#bScriptApply');await p.waitForTimeout(300);
// my scratch takes for lines 1,2,4
await p.evaluate(()=>{const X=window.__T,s=X.sc(),tr=s.tracks.find(t=>t.name==='MACHINE POET');[0,1,3].forEach((cue,i)=>{const id=X.uid(),d=new Float32Array(48000).map((_,k)=>0.2*Math.sin(k/20));X.addTake(id,d,48000);s.clips.push({id:X.uid(),trackId:tr.id,takeId:id,start:i*1.5,in:0,out:1,muted:false,cue,name:'mine',peak:0.2})});X.markDirty()});
// progress page
await p.click('#nav button[data-page="progress"]');await p.waitForTimeout(300);await p.screenshot({path:'shots/progress.png'});
console.log('progress:',await p.evaluate(()=>document.querySelector('.pg-row').innerText.replace(/\n/g,' | ')));
// make the session
await p.click('#nav button[data-page="export"]');await p.waitForTimeout(300);
await p.evaluate(()=>{document.querySelectorAll('#guffBox .gs-it input').forEach(i=>{if(!i.checked)i.click()});document.getElementById('gsGuide').click()});
const [dl]=await Promise.all([p.waitForEvent('download'),p.click('#gsMake')]);const sp='/home/claude/booth/test/shots/'+dl.suggestedFilename();await dl.saveAs(sp);
const ses=JSON.parse(fs.readFileSync(sp,'utf8'));console.log('session',ses.items.length,'lines,',ses.items.filter(i=>i.guide).length,'with guide; first:',ses.items[0].text,'| before/after:',JSON.stringify(ses.items[1].before),JSON.stringify(ses.items[1].after));
await p.evaluate(()=>document.querySelector('#guffBox').scrollIntoView());await p.screenshot({path:'shots/guff_export.png'});
// Lucky Guff's page
const g=await ctx.newPage();g.on('pageerror',e=>errs.push('guff: '+e.message));g.on('dialog',d=>d.accept());
await g.goto('http://localhost:8765/guff.html');await g.waitForTimeout(400);await g.screenshot({path:'shots/guff_open.png'});
await g.setInputFiles('#fIn',sp);await g.waitForTimeout(500);
await g.mouse.click(5,5);await g.waitForTimeout(500);
for(let i=0;i<3;i++){await g.keyboard.press('r');await g.waitForTimeout(900);await g.keyboard.press('r');await g.waitForTimeout(400);if(i===0){await g.keyboard.press('r');await g.waitForTimeout(700);await g.keyboard.press('r');await g.waitForTimeout(300);await g.keyboard.press('1');await g.keyboard.press('k');await g.waitForTimeout(200)}await g.screenshot({path:'shots/guff_line'+i+'.png'});await g.keyboard.press('Enter');await g.waitForTimeout(300)}
const [z]=await Promise.all([g.waitForEvent('download'),g.click('#bZip')]);const zp='/home/claude/booth/test/shots/'+z.suggestedFilename();await z.saveAs(zp);console.log('zip',fs.statSync(zp).size);
// unzip and import into the booth through a mocked folder picker
const {execSync}=require('child_process');execSync('rm -rf /home/claude/booth/test/ret && mkdir -p /home/claude/booth/test/ret && cd /home/claude/booth/test/ret && unzip -q '+zp);
const ret={};const walk=(d,pre)=>{for(const n of fs.readdirSync(d)){const f=d+'/'+n;if(fs.statSync(f).isDirectory())walk(f,pre+n+'/');else ret[pre+n]=fs.readFileSync(f).toString('base64')}};walk('/home/claude/booth/test/ret','');
console.log('return files',Object.keys(ret).join(' | '));
await p.evaluate(files=>{const bin=b=>Uint8Array.from(atob(b),c=>c.charCodeAt(0));const store={};for(const k in files)store[k]=bin(files[k]);
  const mk=pre=>({kind:'directory',name:'ret',async getDirectoryHandle(n){const q=pre+n+'/';if(!Object.keys(store).some(k=>k.startsWith(q)))throw new Error('nf');return mk(q)},async getFileHandle(n){if(!store[pre+n])throw new Error('nf');return{kind:'file',getFile:async()=>new File([store[pre+n]],n)}},async*entries(){const s=new Set();for(const k of Object.keys(store)){if(!k.startsWith(pre))continue;const r=k.slice(pre.length),n=r.split('/')[0];if(s.has(n))continue;s.add(n);yield [n,r.includes('/')?mk(pre+n+'/'):{kind:'file'}]}}});
  window.showDirectoryPicker=async()=>mk('');},ret);
await p.click('#gsBack');await p.waitForTimeout(1500);
console.log('import toast:',await p.evaluate(()=>document.getElementById('toast').textContent));
console.log('clips:',await p.evaluate(()=>JSON.stringify(window.__T.sc().clips.map(c=>[c.cue,c.muted?'muted':'on',c.fromGuff?'guff':'mine',c.start,c.out]))),'cast:',await p.evaluate(()=>JSON.stringify(window.__T.st().cast['MACHINE POET'])));
await p.click('#nav button[data-page="progress"]');await p.waitForTimeout(300);console.log('progress after:',await p.evaluate(()=>document.querySelector('.pg-row').innerText.replace(/\n/g,' | ')));
console.log('ERR',errs.join('\n')||'none');await b.close()})();
