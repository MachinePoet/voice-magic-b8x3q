// picture leads: a board with place and shots at picture times; the cut keeps them, and lines sit in their places
const {chromium}=require('playwright');const mock=require('./mockfs.js');const {files}=require('./common');
(async()=>{const f=files();const b64=s=>Buffer.from(s).toString('base64');const K='titles/the-accountant/board/the-accountant_board_v1.board.json';
  const board=JSON.parse(Buffer.from(f[K],'base64').toString());board.shots.forEach((s,i)=>s.cue={...s.cue,t:1+i*2.5});board.place=[{scene:1,line:1,start:0.5,end:3},{scene:1,line:2,start:4,end:6.5}];f[K]=b64(JSON.stringify(board));
  const br=await chromium.launch();const p=await br.newPage({viewport:{width:1700,height:1100}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(mock(f));await p.addInitScript(()=>{window.__MB_URL='http://localhost:8767/node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'});
  await p.goto('http://localhost:8767/out/index.html?short=the-accountant');await p.waitForFunction(()=>window.LZS&&LZS.CUT.doc&&LZS.TM.words.length,null,{timeout:30000});await p.waitForTimeout(1200);
  const r=await p.evaluate(()=>({pic:LZS.TM.picture,at:LZS.T_().map(x=>x.at),place:(LZS.CUT.doc.place||[]).length,cue0:LZS.CUT.doc.shots[1].cue,norm:LZS.normCut(JSON.parse(JSON.stringify(LZS.CUT.doc))).shots[1].cue}));
  console.log(JSON.stringify(r));console.log('ERR',errs.length?errs.join(' | '):'none');await br.close()})();
