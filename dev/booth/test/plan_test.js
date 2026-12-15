require('./judge');
const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.LVM);await p.waitForTimeout(400);
const plan=fs.readFileSync('made-up/bakery.scene-01.from-claude-v1.json','utf8');
const r=await p.evaluate(pl=>{const r=window.LVM.applyPlan(pl,'claude');const o=window.LVM.plan();return {r,cues:o.cues.map(c=>c.sound+'@'+c.at+(c.length?'/'+c.length:'')),notes:o.notes.map(n=>n.at+' '+n.by+': '+n.text.slice(0,40))}},plan);
console.log(JSON.stringify(r,null,1));console.log('ERR',errs.join('\n')||'none');await b.close()})();
