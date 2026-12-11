const {chromium}=require('playwright');const mock=require('./mockfs_shared.js');const {files}=require('/home/claude/slice/test/common.js');const fs=require('fs');
(async()=>{const f=files();const b64=s=>Buffer.from(s).toString('base64');
  f['rec/scripts/boss.md']=b64(fs.readFileSync('/home/claude/booth/scripts/boss.md','utf8'));
  const br=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await br.newPage({viewport:{width:1920,height:1080}});const errs=[];
  p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|fonts|404|AudioContext/.test(m.text()))errs.push('CE '+m.text())});
  await p.addInitScript(mock(f));await p.addInitScript(()=>{window.__MB_URL='http://localhost:8769/node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'});
  await p.goto('http://localhost:8769/eye/?short=the-accountant#board');
  const bf=()=>p.frames().find(x=>/\/board\//.test(x.url())),sf=()=>p.frames().find(x=>/\/slice\//.test(x.url()));
  await p.waitForFunction(()=>window.EYEM&&EYEM.EYE.ready.board&&EYEM.EYE.shortOf.board,null,{timeout:20000});
  await bf().waitForFunction(()=>window.LZB&&LZB.BD.doc&&LZB.TM.words.length,null,{timeout:20000});await p.waitForTimeout(800);
  console.log('shell',JSON.stringify(await p.evaluate(()=>({short:EYEM.EYE.short,opts:[...document.querySelectorAll('#shortSel option')].map(o=>o.textContent).slice(0,4),title:document.title,frames:Object.keys(EYEM.EYE.frames)}))));
  console.log('board embed',JSON.stringify(await bf().evaluate(()=>({embed:document.documentElement.classList.contains('embed'),side:getComputedStyle(document.querySelector('.side')).display,page:document.body.dataset.page,shots:LZB.timed().length}))));
  await p.screenshot({path:__dirname+'/eye_board.png'});
  // the Art page from the shell
  await p.click('#nav button[data-page="art"]');await p.waitForTimeout(500);console.log('art page',await bf().evaluate(()=>document.body.dataset.page));
  // Finish: the slice frame
  await p.click('#nav button[data-page="finish"]');
  await p.waitForFunction(()=>EYEM.EYE.ready.slice,null,{timeout:20000});
  await sf().waitForFunction(()=>window.LZS&&LZS.CUT.doc&&LZS.T_().length,null,{timeout:30000});await p.waitForTimeout(1200);
  console.log('finish',JSON.stringify(await sf().evaluate(()=>({embed:document.documentElement.classList.contains('embed'),page:document.body.dataset.page,title:document.getElementById('pgTitle').textContent,short:LZS.CUT.doc.shortId,shots:LZS.T_().length}))),'visible',await p.evaluate(()=>document.querySelector('.eye-frame.on').dataset.app));
  // something the finish adds: a camera key and a breath size on shot 1, an effect
  await sf().evaluate(()=>{LZS.cutChange(()=>{const s=LZS.CUT.doc.shots[0];s.keys=[{cue:{line:1,word:3,offset:0},x:s.start.x+10,y:s.start.y,w:s.start.w}];s.trans='flash';LZS.CUT.doc.fx.push({id:'fx1',type:'flash',cue:{line:1,word:1,offset:0},dur:0.3,amount:0.8})})});
  await sf().evaluate(()=>LZS.saveCut());await p.waitForTimeout(600);
  await p.screenshot({path:__dirname+'/eye_finish.png'});
  // back on the board: move shot 1's end frame and save
  await p.click('#nav button[data-page="board"]');await p.waitForTimeout(400);
  const before=await bf().evaluate(()=>{const s=LZB.BD.doc.shots[0];return s.end.x});
  await bf().evaluate(()=>{const s=LZB.BD.doc.shots[0];change(()=>{s.end.x=s.end.x+30},true)});await bf().evaluate(()=>LZB.saveBoard());await p.waitForTimeout(500);
  // finish picks it up by itself
  await p.click('#nav button[data-page="finish"]');await p.waitForTimeout(5500);
  console.log('after sync',JSON.stringify(await sf().evaluate(()=>{const s=LZS.CUT.doc.shots[0];return{endx:s.end.x,keys:(s.keys||[]).length,trans:s.trans,fx:LZS.CUT.doc.fx.length,bar:!document.getElementById('boardBar')||document.getElementById('boardBar').hidden}})),'board end was',before,'+30');
  // Film page, settings
  await p.click('#nav button[data-page="film"]');await p.waitForTimeout(500);console.log('film page',await sf().evaluate(()=>document.body.dataset.page+' / '+document.getElementById('pgTitle').textContent),'url',await p.evaluate(()=>location.hash));
  // switch short from the shell: both follow
  const other=await p.evaluate(()=>EYEM.EYE.list.find(d=>d.id!==EYEM.EYE.short));
  if(other){await p.selectOption('#shortSel',other.id);await p.waitForTimeout(3500);
    console.log('switched to',other.id,'board',await bf().evaluate(()=>LZB.SH.def&&LZB.SH.def.id),'slice',await sf().evaluate(()=>window.LZS&&LZS.CUT.doc?LZS.CUT.doc.shortId:'(no cut)'))}
  // reload keeps the page
  await p.reload();await p.waitForFunction(()=>window.EYEM&&EYEM.EYE.ready.slice,null,{timeout:30000});console.log('after reload page',await p.evaluate(()=>EYEM.EYE.page+' '+document.querySelector('.eye-frame.on').dataset.app));
  console.log('ERR',errs.length?errs.join(' | '):'none');await br.close()})();
