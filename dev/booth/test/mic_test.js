// The mic is remembered and a Bluetooth mic is never picked on its own.
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});const ctx=await b.newContext({permissions:['microphone'],viewport:{width:1500,height:950}});const p=await ctx.newPage();
const errs=[],R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|fonts|net::/.test(m.text()))errs.push(m.text())});
const ev=(f,a)=>p.evaluate(f,a);
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);
await ev(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
// the choice rule, on his real setup
const D=(id,label)=>({deviceId:id,label,kind:'audioinput'});
const home=[D('default','Default - Headset (WH-1000XM4 Hands-Free AG Audio)'),D('communications','Communications - Headset (WH-1000XM4 Hands-Free AG Audio)'),D('bt1','Headset (WH-1000XM4 Hands-Free AG Audio)'),D('sen1','Microphone (Sennheiser Profile USB-C) (1377:6001)'),D('cam1','Microphone (HD Webcam)')];
log('no pick yet: Sennheiser, not the Bluetooth default',await ev(d=>{const T=window.__T;delete T.prefs.micDev;delete T.prefs.micLabel;return T.bestMic(d).deviceId},home)==='sen1');
log('no Sennheiser, no pick: still not Bluetooth',await ev(d=>window.__T.bestMic(d.filter(x=>x.deviceId!=='sen1')).deviceId,home)==='cam1');
log('only Bluetooth plugged in: uses it',await ev(d=>window.__T.bestMic(d.filter(x=>/WH-1000/.test(x.label))).deviceId,home)==='bt1');
log('his pick wins (webcam picked)',await ev(d=>{const T=window.__T;T.prefs.micDev='cam1';T.prefs.micLabel='Microphone (HD Webcam)';return T.bestMic(d).deviceId},home)==='cam1');
log('his pick found by name after Windows changes its id',await ev(d=>{const T=window.__T;T.prefs.micDev='old-id';T.prefs.micLabel='Microphone (Sennheiser Profile USB-C)';return T.bestMic(d).deviceId},home)==='sen1');
log('a wired headset mic is not mistaken for Bluetooth',await ev(()=>!window.__T.isBtDev('Headset Microphone (Sennheiser PC 8 USB)')));
await ev(()=>{const T=window.__T;delete T.prefs.micDev;delete T.prefs.micLabel});
// in the app: pick a mic, it's remembered across a reload
await ev(()=>window.LVM.go('settings'));await p.click('#bMic');await p.waitForTimeout(1200);
const opts=await ev(()=>[...document.querySelectorAll('#micSel option')].map(o=>o.value+'|'+o.textContent));log('mics listed',opts);
log('no Windows default / communications entries',opts.every(o=>!/^(default|communications)\|/.test(o)));
const pick=await ev(()=>{const s=document.getElementById('micSel');const o=[...s.options].pop();return o.value});const pickName=await ev(v=>[...document.querySelectorAll('#micSel option')].find(o=>o.value===v).textContent,pick);
await p.selectOption('#micSel',pick);await p.waitForTimeout(1500);
log('picked mic is in use',await ev(v=>window.__T.A.stream.getAudioTracks()[0].getSettings().deviceId===v,pick));
log('he is told',await ev(()=>/will always use/.test(document.getElementById('toast').textContent)));
await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
await ev(()=>window.LVM.go('settings'));await p.click('#bMic');await p.waitForTimeout(1500);
log('after a reload, the same mic, with no picking',await ev(n=>window.__T.A.stream.getAudioTracks()[0].label===n&&document.getElementById('micSel').selectedOptions[0].textContent.replace(' ★','')===n,pickName));
log('it is starred in the list',await ev(()=>/★/.test(document.getElementById('micSel').selectedOptions[0].textContent)));
await p.screenshot({path:process.argv[2]||'mic.png'});
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
