const {open}=require('./common');const fs=require('fs');
(async()=>{const {b,p,errs}=await open();
  const st=await p.evaluate(()=>({shots:LZS.T_().map(x=>[x.n,x.at,x.len,x.s.painting.split('/').pop()]),end:LZS.cutEnd(),snd:LZS.SND.name,startsAt:LZS.SND.startsAt,lufs:LZS.SND.lufs,layers:LZS.CUT.doc.shots[0].layers,qc:LZS.runQC().items.map(i=>i.level+': '+i.text)}));
  console.log(JSON.stringify(st,null,1));
  await p.screenshot({path:__dirname+'/shots/cut1.png'});
  // add a shake on "AutoZone" (line 5 word 9), lettering on shot 5's note, a glow on shot 1
  await p.evaluate(()=>{const d=LZS.CUT.doc,T=LZS.T_();LZS.cutChange(()=>{d.fx.push({id:'fx1',type:'shake',cue:{line:5,word:9,offset:0},until:null,shot:null,at:0,dur:0.6,amount:0.7});d.fx.push({id:'fx2',type:'dust',cue:null,until:null,shot:T[0].s.id,at:0,dur:null,amount:0.6});d.fx.push({id:'fx3',type:'flash',cue:{line:6,word:1,offset:0},until:null,shot:null,at:0,dur:0.25,amount:0.8,color:'#ffffff'});
    d.texts.push({id:'tx1',text:"you're spending too much at AutoZone.",place:'painting',shot:T[4].s.id,cue:{line:5,word:4,offset:0},until:null,at:0,dur:null,box:{x:560,y:110,w:300,h:300,rot:-2},font:'Caveat',size:null,color:'#1d1a16',align:'center',reveal:'read',depth:0,edge:false})})});
  await p.waitForTimeout(800);
  for(const t of [1,5,8,12.6,14.9,19]){await p.evaluate(t=>LZS.seek(t),t);await p.waitForTimeout(700);await p.screenshot({path:__dirname+'/shots/cut_t'+t+'.png'})}
  console.log('qc after',JSON.stringify(await p.evaluate(()=>LZS.runQC().items.map(i=>i.level+': '+i.text))));
  // render a review copy
  await p.evaluate(()=>{document.querySelector('#nav [data-page=review]').click()});await p.waitForTimeout(300);
  const t0=Date.now();const r=await p.evaluate(()=>LZS.renderFilm('review',m=>window.__last=m));console.log('render',JSON.stringify(r),'took',(Date.now()-t0)/1000,'s',await p.evaluate(()=>window.__last));
  const files=await p.evaluate(()=>Object.keys(__FS).filter(k=>k.includes('/cut/')));console.log(files);
  const mp=files.find(f=>f.endsWith('.mp4'));if(mp){const data=await p.evaluate(k=>{let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},mp);fs.writeFileSync(__dirname+'/shots/review.mp4',Buffer.from(data,'base64'))}
  const cj=files.find(f=>f.endsWith('.cut.json'));if(cj){const j=await p.evaluate(k=>new TextDecoder().decode(__FS[k].data),cj);fs.writeFileSync(__dirname+'/shots/cut.json',j)}
  await p.screenshot({path:__dirname+'/shots/review.png'});
  console.log('ERR',errs.join('\n')||'none');await b.close()})().catch(e=>{console.error('FAIL',e);process.exit(1)});
