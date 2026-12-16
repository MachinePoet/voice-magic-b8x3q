require('./judge');
const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});const ctx=await b.newContext({viewport:{width:2560,height:1440},permissions:['microphone']});const p=await ctx.newPage();const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|AudioContext|tunnel/i.test(m.text()))errs.push(m.text())});
await p.route('https://api.elevenlabs.io/**',async r=>{const u=r.request().url();
  if(u.includes('/user/subscription'))return r.fulfill({json:{character_limit:100000,character_count:500}});
  if(u.includes('/speech-to-text'))return r.fulfill({json:{text:'x',words:[{text:'The',start:1.05,end:1.2,type:'word'},{text:'bakery',start:1.25,end:1.6,type:'word'},{text:'opens',start:1.7,end:2.2,type:'word'},{text:'Nine',start:3.6,end:4.0,type:'word'},{text:'ovens.',start:4.1,end:4.4,type:'word'},{text:'Flour',start:5.6,end:5.9,type:'word'},{text:'here,',start:6.0,end:6.3,type:'word'}]}});
  return r.fulfill({json:{voices:[]}})});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.evaluate(()=>localStorage.setItem('mpbooth.xi','test-key'));await p.waitForTimeout(400);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## Bakery\nMACHINE POET: The bakery opens before the sun.\nMACHINE POET: Nine ovens.\nMACHINE POET: Flour here, flour there.');await p.click('#bScriptApply');await p.waitForTimeout(300);
await p.evaluate(()=>{const X=window.__T,store={};window.__store=store;
  const fileOf=k=>new File([store[k].data],k.split('/').pop(),{lastModified:store[k].t});
  const dirAt=pre=>({kind:'directory',async getDirectoryHandle(n){const q=pre+n+'/';if(!Object.keys(store).some(k=>k.startsWith(q)))throw Object.assign(new Error('nf'),{name:'NotFoundError'});return dirAt(q)},async getFileHandle(n){const k=pre+n;if(!store[k])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return{kind:'file',getFile:async()=>fileOf(k)}},async*entries(){const seen=new Set();for(const k of Object.keys(store)){if(!k.startsWith(pre))continue;const rest=k.slice(pre.length),n=rest.split('/')[0];if(seen.has(n))continue;seen.add(n);yield [n,rest.includes('/')?dirAt(pre+n+'/'):{kind:'file',getFile:async()=>fileOf(pre+n)}]}}});
  X.FS.dir=Object.assign(dirAt(''),{name:'raw'});X.FS.state='ok';
  X.setFS(async(path,data)=>{store[path]={data:data instanceof Blob?data:(typeof data==='string'?data:new Blob([data])),t:Date.now()}},async path=>{if(!store[path])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return fileOf(path)});
  const s=X.sc(),tr=s.tracks.find(t=>t.name==='MACHINE POET');for(let i=0;i<3;i++){const id=X.uid(),d=new Float32Array(72000).map((_,k)=>0.25*Math.sin(k/18)*Math.sin(k/9000));X.addTake(id,d,48000);s.clips.push({id:X.uid(),trackId:tr.id,takeId:id,start:1+i*2.2,in:0,out:1.5,muted:false,cue:i,name:'Line '+(i+1),peak:0.25})}X.markDirty()});
await p.click('#nav button[data-page="mix"]');await p.waitForTimeout(500);
await p.setInputFiles('#mxPicFile','made-up/cuts-3-shots.webm');
await p.waitForFunction(()=>{const x=window.__T.picOf();return x&&x.shots},null,{timeout:60000});
console.log('shots',JSON.stringify(await p.evaluate(()=>window.__T.picOf().shots)));
console.log('files',await p.evaluate(()=>Object.keys(window.__store).filter(k=>k.includes('shots')).join(' | ')));
// words
await p.evaluate(()=>window.__T.findWords());await p.waitForTimeout(1500);console.log('wtoast',await p.evaluate(()=>document.getElementById('toast').textContent));
console.log('words',await p.evaluate(()=>JSON.stringify(window.__T.planObj().lines.map(l=>(l.words||[]).map(w=>w.word+'@'+w.at).join(' ')))));
// typed note via API (askText needs modal): use the modal
await p.keyboard.press('Shift+N');await p.waitForTimeout(200);await p.fill('#mBody input','The beep should hit on "bakery".');await p.click('#mYes');await p.waitForTimeout(200);
// voice note with fake mic
await p.evaluate(()=>window.__T.MX.setPos(4));await p.keyboard.press('n');await p.waitForTimeout(1200);await p.keyboard.press('n');await p.waitForTimeout(800);
console.log('notes',await p.evaluate(()=>JSON.stringify(window.__T.notesOf().map(n=>[n.at,n.text,n.audio,n.dur]))));
// add a loud music cue to trigger the check warnings
await p.evaluate(()=>{const X=window.__T,L=X.LIB,sr=48000,bf=new OfflineAudioContext(2,1,sr).createBuffer(2,sr*8,sr);for(let c=0;c<2;c++){const d=bf.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=0.5*Math.sin(i/30)}L.set([{id:'loud-music',cat:'Music',path:'x/Music - loud-music.flac',ext:'flac'}]);L.state='ok';L.root={name:'Shared Sound Effects'};L.bufs.set('loud-music',bf);X.MX.add({sound:'loud-music',lane:'mus'},0);const q=X.mixOf().cues[0];q.gain=0;q.duck=false;X.CK.last=null;X.MX.dirty()});
await p.waitForFunction(()=>window.__T.CK.last,null,{timeout:30000});
console.log('check',await p.evaluate(()=>JSON.stringify({lufs:window.__T.CK.last.lufs,peak:window.__T.CK.last.peakDb,w:window.__T.CK.last.warnings.map(w=>w.text).slice(0,3),file:Object.keys(window.__store).find(k=>k.endsWith('.check.json'))})));
await p.waitForFunction(()=>{const k=Object.keys(window.__store).find(k=>k.endsWith('scene-01.mix.json'));try{return JSON.parse(window.__store[k].data).check.lufs===window.__T.CK.last.lufs}catch(e){return false}},null,{timeout:12000}).catch(()=>{}); // the plan has to end up with this loudness, however slow the machine
const plan=await p.evaluate(()=>{const k=Object.keys(window.__store).find(k=>k.endsWith('scene-01.mix.json'));return k?window.__store[k].data:null});
const pj=typeof plan==='string'?JSON.parse(plan):null;console.log('plan has', pj?Object.keys(pj).join(','):'none', pj&&pj.picture&&pj.picture.shots?pj.picture.shots.length+' shots':'', pj?pj.notes.length+' notes':'');
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(300);await p.screenshot({path:'shots/ex_mix_top.png'});
await p.evaluate(()=>document.querySelector('[aria-label=Notes]').scrollIntoView({block:'center'}));await p.waitForTimeout(300);await p.screenshot({path:'shots/ex_mix_notes.png'});
// Dec 16: finding the shots takes a while; he opens another title meanwhile. The frames go to the title the picture is in
const other=await p.evaluate(async()=>{const X=window.__T,sel=document.getElementById('storySel'),was=X.S.story,tid=X.storyDef(was).titleId;for(const k of Object.keys(window.__store))if(k.includes('/shots/'))delete window.__store[k];const job=X.findShots();await new Promise(r=>setTimeout(r,150));const o=[...sel.options].map(x=>x.value).find(v=>v&&v!==was&&X.storyDef(v));sel.value=o;sel.dispatchEvent(new Event('change'));await job;const ks=Object.keys(window.__store).filter(k=>k.includes('/shots/'));return{moved:X.S.story!==was,n:ks.length,right:ks.every(k=>k.startsWith(tid+'/'))}});
console.log('away',JSON.stringify(other));
console.log('ERR',errs.join('\n')||'none');await b.close()})();
