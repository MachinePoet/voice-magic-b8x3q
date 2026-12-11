const {chromium}=require('playwright');const mock=require('./mockfs.js');const {files}=require('./common');const fs=require('fs');
(async()=>{const f=files();const b64=s=>Buffer.from(s).toString('base64');
  // a music video: no script, a board on one painting, lyrics from Suno, the song as its mix
  const words=[];let t=1.0;for(const line of ['Titanium frame and a rusted heart','I keep the gears turning in the dark','Steel on steel']){const ws=line.split(' ');ws.forEach((w,i)=>{words.push({word:(i===ws.length-1?w+'\n':w),start_s:t,end_s:t+0.35,success:true});t+=0.5});t+=1}
  f['titles/titanium-frame/titanium-frame_lyrics.json']=b64(JSON.stringify(words));
  const board={format:'lazarus-board/1',version:1,status:'approved',shots:[{id:'m1',scene:1,painting:'p.png',start:{x:80,y:0,w:864,h:1536},end:{x:200,y:300,w:600,h:1066.667},cue:{line:1,word:1}},{id:'m2',scene:1,painting:'p.png',start:{x:300,y:400,w:500,h:888.889},end:{x:100,y:100,w:800,h:1422.222},cue:{line:2,word:1}}]};
  f['titles/titanium-frame/board/titanium-frame_board_v1.board.json']=b64(JSON.stringify(board));f['titles/titanium-frame/p.png']=f['titles/the-accountant/from-gpt/porch_client.png'];
  f['titles/titanium-frame/sound/2026-12-11_titanium-frame_s01_mix_v1/2026-12-11_titanium-frame_s01_mix_v1.wav']=f['titles/the-accountant/sound/2026-12-11_the-accountant_s01_mix_v1/2026-12-11_the-accountant_s01_mix_v1.wav'];
  const br=await chromium.launch();const p=await br.newPage({viewport:{width:1800,height:1100}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.addInitScript(mock(f));await p.goto('http://localhost:8767/out/index.html?short=titanium-frame');await p.waitForFunction(()=>window.LZS&&LZS.CUT.doc,null,{timeout:30000});await p.waitForTimeout(1500);
  console.log(JSON.stringify(await p.evaluate(()=>({list:[...document.querySelectorAll('#shortSel option')].map(o=>o.textContent),src:LZS.TM.src,lines:LZS.TM.lines.map(l=>l.text),shots:LZS.T_().map(x=>[x.at,x.len]),chip:document.getElementById('readChip').textContent}))));
  await p.evaluate(()=>LZS.seek(5.2));await p.waitForTimeout(500);await p.screenshot({path:__dirname+'/shots/mv.png'});
  console.log('ERR',errs.join('\n')||'none');await br.close()})();
