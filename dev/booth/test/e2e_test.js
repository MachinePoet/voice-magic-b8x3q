// End to end: one whole recording session in Voice Magic, the way the author runs it.
// Real folder handles (Chrome's private file system stands in for Drive), a fake mic that "reads",
// and a stand-in ElevenLabs that charges nothing. Every step is checked; the console must stay clean.
const { chromium } = require('playwright');const fs=require('fs');const path=require('path');
const OUT=process.argv[2]||path.join(__dirname,'shots','e2e');fs.mkdirSync(OUT,{recursive:true});
const STAGE=process.argv[3]||'all';
const SCRIPT=`---
title: Bakery E2E
id: bakery-e2e
note: 236
group: Shorts
order: 1
voice: MACHINE POET = Lucky Guff; NEW HIRE = Will - Relaxed Optimist
status: working
---
## Bakery
MACHINE POET: The bakery opens before the sun.
MACHINE POET: Nine ovens.
MACHINE POET: Flour here, flour there.
NEW HIRE: Hey, baker.
MACHINE POET: It's not your oven.
MACHINE POET: It was the last tray's turn.
`;
(async()=>{
const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+path.join(__dirname,'fake_voice.wav'),'--autoplay-policy=no-user-gesture-required']});
const ctx=await b.newContext({viewport:{width:1600,height:1000},permissions:['microphone'],acceptDownloads:true});
const errs=[],R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
const calls=[];
// stand-in ElevenLabs: voices, credits, speech-to-speech echoes the audio back (so lengths line up), no charge
await ctx.route('https://api.elevenlabs.io/**',async r=>{const u=r.request().url();calls.push(r.request().method()+' '+u.replace('https://api.elevenlabs.io',''));
  if(u.includes('/user/subscription'))return r.fulfill({json:{character_limit:100000,character_count:500,tier:'creator'}});
  if(u.includes('/speech-to-speech/')){const buf=r.request().postDataBuffer();const i=buf.indexOf('RIFF');const sz=buf.readUInt32LE(i+4)+8;return r.fulfill({status:200,contentType:'audio/wav',body:buf.subarray(i,i+sz)})}
  if(u.includes('/speech-to-text'))return r.fulfill({json:{text:'',words:[]}});
  if(/\/v1\/voices(\?|$)/.test(u))return r.fulfill({json:{voices:[{voice_id:'WillVoiceId00000001x',name:'Will - Relaxed Optimist',preview_url:'https://example.invalid/p.mp3',category:'premade'},{voice_id:'NarratorVoiceId0001x',name:'Toolkit Narrator',preview_url:'',category:'cloned'}]}});
  if(u.includes('/shared-voices'))return r.fulfill({json:{voices:[]}});
  return r.fulfill({json:{}})});
await ctx.route('https://example.invalid/**',r=>r.fulfill({status:404,body:''}));
// the folder pickers hand back real folder handles from Chrome's private file system
await ctx.addInitScript(()=>{const sub=async n=>{const root=await navigator.storage.getDirectory();return root.getDirectoryHandle(n,{create:true})};
  window.showDirectoryPicker=async(o={})=>sub(({'mp-booth':'raw','mp-sfx':'Shared Sound Effects','mp-titles':'20 Titles','mp-guff':'guff-return'})[o.id]||'raw')});
const p=await ctx.newPage();
const watch=pg=>{pg.on('pageerror',e=>errs.push(e.message));pg.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|fonts|net::|example\.invalid|404/.test(m.text()))errs.push(m.text())})};watch(p);
const shot=n=>p.screenshot({path:path.join(OUT,n+'.png')});
const toastTxt=()=>p.evaluate(()=>(document.getElementById('toast')||{}).textContent||'');
const go=pg=>p.click('#nav button[data-page="'+pg+'"]').then(()=>p.waitForTimeout(350));
const wait=ms=>p.waitForTimeout(ms);
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);
// put a script and a Sounds library into the private file system, as they sit in Drive
await p.evaluate(async script=>{const root=await navigator.storage.getDirectory();
  for await(const [n] of root.entries())await root.removeEntry(n,{recursive:true});
  const raw=await root.getDirectoryHandle('raw',{create:true}),sd=await raw.getDirectoryHandle('scripts',{create:true});
  const put=async(d,n,data)=>{const w=await(await d.getFileHandle(n,{create:true})).createWritable();await w.write(data);await w.close()};
  await put(sd,'bakery-e2e.md',script);
  const sfx=await root.getDirectoryHandle('Shared Sound Effects',{create:true}),ready=await sfx.getDirectoryHandle('01 Ready to reuse',{create:true});
  const wav=(secs,f,amp,noise)=>{const sr=48000,n=Math.round(sr*secs),b=new ArrayBuffer(44+n*2),v=new DataView(b);const s=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
    s(0,'RIFF');v.setUint32(4,36+n*2,true);s(8,'WAVE');s(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,sr,true);v.setUint32(28,sr*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);s(36,'data');v.setUint32(40,n*2,true);
    for(let i=0;i<n;i++){const t=i/sr,e=Math.exp(-t*(noise?18:1.5));const x=(noise?(Math.random()*2-1):Math.sin(2*Math.PI*f*t))*amp*e;v.setInt16(44+i*2,Math.max(-32767,Math.min(32767,x*32767)),true)}return b};
  await put(ready,'Foley - cup-set-down.wav',wav(0.6,0,0.8,true));
  await put(ready,'Foley - register-ding.wav',wav(1.2,1320,0.6,false));
  await put(ready,'Music - machine-poet-exit-tag.wav',wav(1.9,440,0.5,false));
  await root.getDirectoryHandle('20 Titles',{create:true});
},SCRIPT);
await p.reload();await p.waitForFunction(()=>window.__T&&window.LVM);await wait(600);

// 1. First open
log('1 help opens on first visit',await p.evaluate(()=>!document.getElementById('help').hidden));
await p.click('#hClose');await wait(200);
log('1 no folder yet, Save to folder is offered',await p.evaluate(()=>/Save to folder/.test(document.getElementById('bFolder').textContent)));
await shot('01_first_open');

// 2. Save to folder: the recordings folder; the script in scripts\ shows up in the picker
await p.click('#bFolder');await wait(1500);
log('2 folder connected',await p.evaluate(()=>window.__T.FS.state==='ok'));
await p.evaluate(()=>window.__T.xsScan&&window.__T.xsScan());await wait(800);
log('2 script appears in the story picker',await p.evaluate(()=>[...document.querySelectorAll('#storySel option')].some(o=>/Bakery E2E/.test(o.textContent))));
await p.selectOption('#storySel',{label:await p.evaluate(()=>[...document.querySelectorAll('#storySel option')].find(o=>/Bakery E2E/.test(o.textContent)).textContent)});await wait(800);
log('2 story opened',await p.evaluate(()=>window.LVM.story().title==='Bakery E2E'&&window.LVM.story().scenes[0].lines===6));
log('2 cast filled from the script (NEW HIRE = Will)',await p.evaluate(()=>(window.__T.st().cast['NEW HIRE']||{}).voiceName||null));
log('2 BOOTH-GUIDE written to the folder',await p.evaluate(async()=>{try{await window.__T.FS.dir.getFileHandle('BOOTH-GUIDE.md');return true}catch(e){return false}}));
await shot('02_story_open');
if(STAGE==='probe'){
  await go('record');await shot('03_record_probe');
  console.log(await p.evaluate(()=>document.querySelector('section.page[data-page="record"]').innerText.slice(0,1500)));
  console.log(await p.evaluate(()=>[...document.querySelectorAll('section.page[data-page="record"] button,section.page[data-page="record"] select')].filter(e=>e.offsetParent).map(e=>(e.id||e.className)+':'+e.textContent.trim().slice(0,30)).join(' | ')));
  console.log('ERR',errs.join('\n')||'none');await b.close();return}
// (stages that follow are added below)
require('./e2e_steps.js')({STOP:process.argv[4]||'',p,ctx,b,R,log,errs,calls,shot,toastTxt,go,wait,OUT,SCRIPT}).then(async()=>{
  const bad=Object.entries(R).filter(([k,v])=>v===false);
  console.log('\n'+(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS')+'\nERR '+(errs.join('\n')||'none'));
  fs.writeFileSync(path.join(OUT,'results.json'),JSON.stringify({results:R,errors:errs,elevenlabs:calls},null,1));await b.close()});
})();
