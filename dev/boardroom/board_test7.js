const {chromium}=require('playwright');const fs=require('fs');const mock=require('./mockfs.js');
const fx=f=>fs.readFileSync(__dirname+'/fx/'+f).toString('base64');
const files={'rec/scripts/the-accountant.md':fx('the-accountant.md'),
 'rec/the-accountant/mix/scene-01.mix.json':fx('scene-01.mix.json'),'rec/the-accountant/mix/scene-01.read.wav':fx('scene-01.read.wav'),
 'titles/the-accountant/from-gpt/raccoon_bin.png':fx('raccoon_bin.png')};
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1600,height:1000}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(mock(files));
await p.goto('http://localhost:8766/?short=the-accountant&scene=1#board');
await p.waitForFunction(()=>window.LZB&&LZB.BD.doc&&LZB.TM.words.length,null,{timeout:15000});await p.waitForTimeout(1500);
const s0=await p.evaluate(()=>({pic:LZB.TM.picture,place:LZB.BD.doc.place.length,cues:LZB.BD.doc.shots.map(s=>s.cue.t),at:LZB.timed().map(x=>x.at),lanes:document.querySelectorAll('#tlLines .ln').length,chip:document.querySelector('#readChip')?.textContent}));
console.log('open',JSON.stringify(s0));
// drag line 2's block right by ~1 s
const pps=await p.evaluate(()=>TL.pps);
await p.locator('#tlLines').scrollIntoViewIfNeeded();const box=await p.locator('#tlLines .ln[data-ln="2"]').boundingBox();
const cx=box.x+box.width/2,cy=box.y+box.height/2;await p.mouse.move(cx,cy);await p.mouse.down();await p.mouse.move(cx+pps*1.0,cy,{steps:8});await p.mouse.up();await p.waitForTimeout(600);
const s1=await p.evaluate(()=>({place2:LZB.BD.doc.place.find(x=>x.line===2),at:LZB.timed().map(x=>x.at),L2:(({start,end,off,over})=>({start,end,off,over}))(LZB.TM.lines.find(l=>l.line===2)),miss:document.querySelectorAll('#tlLines .ln.miss').length}));
console.log('after drag',JSON.stringify(s1));
console.log('shots unmoved',JSON.stringify(s0.at)===JSON.stringify(s1.at));
// undo puts the place back
await p.keyboard.press('Control+z');await p.waitForTimeout(500);
console.log('undo place2',JSON.stringify(await p.evaluate(()=>LZB.BD.doc.place.find(x=>x.line===2))));
// resize line 3 by its right edge
await p.locator('#tlLines').scrollIntoViewIfNeeded();const b3=await p.locator('#tlLines .ln[data-ln="3"] .eh.r').boundingBox();await p.mouse.move(b3.x+4,b3.y+8);await p.mouse.down();await p.mouse.move(b3.x+4+pps*0.6,b3.y+8,{steps:6});await p.mouse.up();await p.waitForTimeout(500);
console.log('resize line3',JSON.stringify(await p.evaluate(()=>LZB.BD.doc.place.find(x=>x.line===3))));
// a proposal shot without t gets one on keep; label is a time
console.log('label',await p.evaluate(()=>document.querySelector('#insp .hint')?.textContent));
// saved file
await p.waitForTimeout(1600);
const bo=await p.evaluate(()=>JSON.parse(new TextDecoder().decode(__FS[Object.keys(__FS).find(k=>/board_v1\.board\.json$/.test(k))].data)));
console.log('file place',bo.place.length,'shot cue',JSON.stringify(bo.shots[1].cue),bo.shots[1].cueText,'line3',JSON.stringify(bo.lines.find(l=>l.line===3)));
await p.screenshot({path:__dirname+'/shots/board7.png'});await p.setViewportSize({width:1920,height:1080});await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(400);await p.screenshot({path:__dirname+'/shots/board7_1080.png'});console.log('tl bottom at 1080',await p.evaluate(()=>document.querySelector('#tl').getBoundingClientRect().bottom));
// reopen: shots keep their times
await p.reload();await p.waitForFunction(()=>window.LZB&&LZB.BD.doc&&LZB.TM.words.length,null,{timeout:15000});await p.waitForTimeout(1200);
console.log('reopen same',JSON.stringify(await p.evaluate(()=>LZB.timed().map(x=>x.at)))===JSON.stringify(s0.at));
console.log('ERR',errs.length?errs.join(' | '):'none');await b.close()})();
