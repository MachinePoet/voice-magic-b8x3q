const {chromium}=require('playwright');const mock=require('./mockfs.js');const {files}=require('./common');const fs=require('fs');
(async()=>{const f=files();const b64=s=>Buffer.from(s).toString('base64');
  // a two-scene short: scene 2 has its own board shots and read
  const md=fs.readFileSync(__dirname+'/fx/the-accountant.md','utf8');const two=md+'\n\n## Scene 2\n\nMACHINE POET: And the raccoon kept the books.\n';f['rec/scripts/the-accountant.md']=b64(two);
  const board=JSON.parse(Buffer.from(f['titles/the-accountant/board/the-accountant_board_v1.board.json'],'base64').toString());board.shots.push({id:'sc2a',scene:2,painting:'from-gpt/porch_client.png',start:{x:80,y:0,w:864,h:1536},end:{x:200,y:200,w:700,h:1244.444},cue:{line:1,word:1}});
  f['titles/the-accountant/board/the-accountant_board_v1.board.json']=b64(JSON.stringify(board));
  const br=await chromium.launch();const p=await br.newPage({viewport:{width:1700,height:1100}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(mock(f));await p.addInitScript(()=>{window.__MB_URL='http://localhost:8767/node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'});
  await p.goto('http://localhost:8767/out/index.html?short=the-accountant');await p.waitForFunction(()=>window.LZS&&LZS.CUT.doc,null,{timeout:30000});await p.waitForTimeout(1200);
  console.log('scene1',await p.evaluate(()=>JSON.stringify({scenes:document.querySelectorAll('#sceneSel option').length,box:!document.getElementById('sceneBox').hidden,shots:LZS.T_().length})));
  await p.evaluate(()=>{LZS.cutChange(()=>{LZS.CUT.doc.fx.push({id:'z',type:'flash',cue:{line:1,word:1,offset:0},dur:0.3,amount:0.8})})});await p.waitForTimeout(1800);
  await p.selectOption('#sceneSel','1');await p.waitForTimeout(2000);
  console.log('scene2',await p.evaluate(()=>JSON.stringify({si:SH.si,shots:LZS.T_().map(x=>x.s.id),lines:LZS.TM.lines.map(l=>l.text),fx:LZS.CUT.doc.fx.length})));
  await p.evaluate(()=>{LZS.cutChange(()=>{LZS.CUT.doc.fx.push({id:'y',type:'shake',cue:{line:1,word:1,offset:0},dur:0.3,amount:0.8})})});await p.waitForTimeout(1800);
  console.log('files',await p.evaluate(()=>Object.keys(__FS).filter(k=>k.endsWith('.cut.json'))));
  await p.selectOption('#sceneSel','0');await p.waitForTimeout(1500);console.log('back to 1',await p.evaluate(()=>JSON.stringify({si:SH.si,fx:LZS.CUT.doc.fx.map(f=>f.type)})));
  const r=await p.evaluate(()=>{return new Promise(res=>{renderReel(m=>{window.__m=m;if(/^Saved|didn|Stopped/.test(m))res(m)})})});console.log('reel',r);console.log('scene now',await p.evaluate(()=>SH.si));const mp=await p.evaluate(()=>Object.keys(__FS).find(k=>k.endsWith('_reel.mp4')));const data=await p.evaluate(k=>{let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},mp);fs.writeFileSync(__dirname+'/shots/reel.mp4',Buffer.from(data,'base64'));console.log('ERR',errs.join('\n')||'none');await br.close()})();
