const {open}=require('./common');const fs=require('fs');
const grab=async(p,k)=>Buffer.from(await p.evaluate(k=>{let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},k),'base64');
(async()=>{const {b,p,errs}=await open({});
  await p.evaluate(()=>{const d=LZS.CUT.doc,T=LZS.T_();LZS.cutChange(()=>{d.texts.push({id:'k1',text:"you're spending too much at AutoZone.",place:'screen',shot:null,cue:{line:5,word:4,offset:0},until:null,at:0,dur:3,box:{x:90,y:500,w:900,h:300,rot:0},font:'Archivo',size:null,color:'#ffffff',align:'center',reveal:'pop',depth:0,edge:true});d.notes.push({id:'n1',at:3.2,text:'Hold longer on the receipt',done:false})})});
  await p.evaluate(()=>{document.querySelector('#nav [data-page=review]').click()});await p.waitForTimeout(400);
  const t0=Date.now();await p.evaluate(()=>LZS.renderFilm('square',m=>window.__m=m));console.log('square',(Date.now()-t0)/1000,'s',await p.evaluate(()=>window.__m));
  const t1=Date.now();await p.evaluate(()=>LZS.renderFilm('wide',m=>window.__m=m));console.log('wide',(Date.now()-t1)/1000,'s',await p.evaluate(()=>window.__m));
  await p.evaluate(()=>saveCaptionFiles());await p.waitForTimeout(500);
  const t2=Date.now();await p.evaluate(()=>handOffLong(m=>window.__m=m));console.log('handoff',(Date.now()-t2)/1000,'s',await p.evaluate(()=>window.__m));
  const keys=await p.evaluate(()=>Object.keys(__FS).filter(k=>k.includes('/cut/')&&!k.endsWith('.json')));console.log(keys.join('\n'));
  fs.mkdirSync(__dirname+'/shots/ho/shots',{recursive:true});
  for(const k of keys){const rel=k.split('/cut/')[1];if(rel.startsWith('handoff_v1/')){fs.writeFileSync(__dirname+'/shots/ho/'+rel.slice('handoff_v1/'.length),await grab(p,k))}else if(/\.(srt|vtt|lrc)$/.test(k)||/_(square|wide)\.mp4$/.test(k))fs.writeFileSync(__dirname+'/shots/'+rel.split('/').pop(),await grab(p,k))}
  console.log('ERR',errs.join('\n')||'none');await b.close()})().catch(e=>{console.error('FAIL',e);process.exit(1)});
