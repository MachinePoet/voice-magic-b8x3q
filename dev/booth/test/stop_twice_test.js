// Dec 15: stop a take, record again and stop again inside a second and a half, and the booth could wait for ever on "Saving take…": the first stop's
// safety timer went off during the second one and swallowed its "recording ended". Nothing could be recorded after that until the page was reloaded.
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch({args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream','--autoplay-policy=no-user-gesture-required']});const ctx=await b.newContext({permissions:['microphone']}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));let bad=0;const ok=(w,c,x)=>{console.log((c?'ok   ':'FAIL ')+w+(c?'':'  '+JSON.stringify(x)));if(!c)bad++};
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(400);await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click();window.__T.prefs.pickAsk=false;window.__T.prefs.playIn=false});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMP: Nine small ovens.\nMP: Flour here.');await p.click('#bScriptApply');await p.waitForTimeout(300);
await p.selectOption('#modeSel','line');await p.click('#lines .ln[data-i="0"]');await p.evaluate(()=>document.activeElement&&document.activeElement.blur());
const key=()=>p.keyboard.press('r'),on=()=>p.waitForFunction(()=>window.__T.A.recording&&window.__T.A.ctx.currentTime>window.__T.A.recT0+0.4,null,{timeout:15000}),off=ms=>p.waitForFunction(()=>!window.__T.A.recording&&!window.__T.A.saving,null,{timeout:ms}).then(()=>true,()=>false);
await key();await on();
// the sound engine answers a stop 0.3 s late, as it can on a busy computer
await p.evaluate(()=>{const A=window.__T.A,port=A.node.port,o=port.postMessage.bind(port);port.postMessage=m=>{if(m&&m.cmd==='stop'){window.__stops=(window.__stops||[]).concat(performance.now());setTimeout(()=>o(m),300)}else o(m)}});
await key();ok('the first take stops',await off(6000));
await p.evaluate(()=>{window.__T.S.cue=0});await key();await p.waitForFunction(()=>window.__T.A.recording,null,{timeout:5000});
await p.waitForFunction(()=>performance.now()-window.__stops[0]>1330);await key();
ok('a second take, stopped a second and a half after the first, is saved too',await off(6000),await p.evaluate(()=>({saving:window.__T.A.saving,apart:window.__stops})));
const apart=await p.evaluate(()=>window.__stops[1]-window.__stops[0]);ok('(the two stops were close enough to show it)',apart>1200&&apart<1500,apart);
await p.waitForTimeout(300);await key();ok('and he can record again',await p.waitForFunction(()=>window.__T.A.recording,null,{timeout:5000}).then(()=>true,()=>false));await p.waitForTimeout(900);await key();await off(6000);
ok('no errors on the page',!errs.length,errs);console.log('ERR',errs.join(' | ')||'none');console.log(bad?'FAIL':'PASS');await b.close()})();
