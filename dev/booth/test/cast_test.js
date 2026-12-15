require('./judge');
const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|AudioContext/.test(m.text()))errs.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(600);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nNARRATOR: The house was quiet.\nMARA: Did you hear that?\nALEXA: I didn\'t catch that.\nJONAH: It does that.\nMARA: Turn it off.');await p.click('#bScriptApply');await p.waitForTimeout(300);
await p.click('#nav button[data-page="casting"]');await p.waitForTimeout(300);
const card=n=>'.cb-card[data-n="'+n+'"]';
for(const [n,v] of [['MARA','Camilla Montgomery'],['MARA','Shirley Bree'],['ALEXA','Alexa-style home assistant (TNI, temp)'],['JONAH','Miller - Relatable Dad Vibe']]){await p.fill(card(n)+' [data-a=addname]',v);await p.press(card(n)+' [data-a=addname]','Enter');await p.waitForTimeout(100)}
await p.click(card('MARA')+' .cb-row >> nth=0 >> .cb-stars button >> nth=3');
await p.fill(card('MARA')+' .cb-brief','A tired mother in her 40s.');await p.press(card('MARA')+' .cb-brief','Tab');
await p.click(card('MARA')+' .cb-row >> nth=0 >> [data-a=cast]');await p.waitForTimeout(300);
await p.click(card('MARA')+' .cb-row >> nth=1 >> [data-a=out]');await p.waitForTimeout(200);
const st=await p.evaluate(()=>({cast:window.LVM.casting(),voices:window.__T.st().cast.MARA.voiceName}));console.log(JSON.stringify(st));
await p.evaluate(()=>scrollTo(0,0));await p.screenshot({path:'shots/desk_casting.png'});
await p.setViewportSize({width:390,height:844});await p.waitForTimeout(200);await p.screenshot({path:'shots/phone_casting.png'});
console.log('hscroll',await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1));
console.log('ERR',errs.join('\n')||'none');await b.close()})();
