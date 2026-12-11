const {open}=require('./common');const fs=require('fs');
(async()=>{const {b,p,errs}=await open({});
  console.log('g2v',await p.evaluate(()=>JSON.stringify(['There\'s','raccoon','recycling','who','balls','AutoZone.','five','Told','off.','spending','mouth'].map(w=>[w,g2v(w).join('')]))));
  const L=await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.shots[0].layers[0]));console.log('layer',L);
  await p.evaluate(()=>{const l=LZS.CUT.doc.shots[0].layers[0];LZS.cutChange(()=>{l.talk.on=true})});
  console.log('track 0-3s',await p.evaluate(()=>visemes(null).slice(0,72).join('')));
  console.log('mouth at 1.0',await p.evaluate(()=>{const l=LZS.CUT.doc.shots[0].layers[0];return [0.2,0.7,1.0,1.4,2.2].map(t=>(mouthFor(l,t)||'none').split('-').pop())}));
  // a pose: the raccoon tilts on "accountant." (line 1, last word), eyes shut on "who"
  await p.evaluate(()=>{const l=LZS.CUT.doc.shots[0].layers[0],ws=LZS.TM.lines[0].words.length;LZS.cutChange(()=>{l.keys=[{cue:{line:1,word:ws,offset:0},rot:-12,dx:0,dy:-20,scale:1.05},{cue:{line:1,word:8,offset:0},rot:0,dx:0,dy:0,scale:1,eyes:'shut'}];l.pivot={x:330,y:720}})});
  console.log('pose',await p.evaluate(()=>{const l=LZS.CUT.doc.shots[0].layers[0],ws=LZS.TM.lines[0].words;return [ws[7].at+0.05,ws[ws.length-1].at-0.2,ws[ws.length-1].at+0.1].map(t=>JSON.stringify(poseAt(l,t)))}));
  // camera keys: shot 2 gets a key in the middle, wide
  await p.evaluate(()=>{const s=LZS.CUT.doc.shots[1];LZS.cutChange(()=>{s.keys=[{cue:{line:1,word:10,offset:0},x:0,y:200,w:1000}]})});
  console.log('cam',await p.evaluate(()=>{const x=LZS.T_()[1];return [x.at+0.01,(x.at+x.end)/2,x.end-0.01].map(t=>JSON.stringify(frameAt(x,t),(k,v)=>typeof v==='number'?Math.round(v):v))}));
  // camera edit mode: drag on the preview moves a key
  await p.evaluate(()=>{LZS.select('shot',LZS.CUT.doc.shots[0].id);LZS.seek(LZS.T_()[0].len*0.5);LZS.CUT.camEdit=true});await p.waitForTimeout(300);
  const bx=await p.evaluate(()=>{const r=document.getElementById('pv').getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
  await p.mouse.move(bx.x,bx.y);await p.mouse.down();await p.mouse.move(bx.x+60,bx.y+30,{steps:5});await p.mouse.up();await p.waitForTimeout(300);
  console.log('keys after drag',await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.shots[0].keys)));
  await p.mouse.move(bx.x,bx.y);await p.mouse.wheel(0,200);await p.waitForTimeout(700);console.log('after wheel',await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.shots[0].keys)));
  await p.keyboard.press('Control+z');await p.waitForTimeout(300);console.log('undo',await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.shots[0].keys)));
  await p.screenshot({path:__dirname+'/shots/life.png'});
  // a review render for the frames
  const r=await p.evaluate(()=>LZS.renderFilm('review',m=>window.__m=m));console.log('render',r&&r.frames,await p.evaluate(()=>window.__m));
  const mp=await p.evaluate(()=>Object.keys(__FS).find(k=>k.endsWith('.mp4')));const data=await p.evaluate(k=>{let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},mp);fs.writeFileSync(__dirname+'/shots/life.mp4',Buffer.from(data,'base64'));
  console.log('ERR',errs.join('\n')||'none');await b.close()})().catch(e=>{console.error('FAIL',e);process.exit(1)});
