const {open}=require('./common');const fs=require('fs');
(async()=>{const {b,p,errs}=await open({});
  await p.evaluate(()=>{LZS.seek(1.5);LZS.select('shot',LZS.CUT.doc.shots[0].id)});await p.waitForTimeout(300);
  // pin mode: click body and head
  await p.evaluate(()=>{document.querySelector('[id^=iPin]').click()});await p.waitForTimeout(200);
  const pt=await p.evaluate(()=>{const x=LZS.T_()[0],l=x.s.layers[0],sp=layerSpace(x,l),cv=document.getElementById('pv'),r=cv.getBoundingClientRect(),k=r.width/cv.width;return [[330,780],[300,540]].map(([a,b2])=>{const [X,Y]=sp.to(a,b2);return{x:r.x+X*k,y:r.y+Y*k}})});
  for(const q of pt){await p.mouse.click(q.x,q.y);await p.waitForTimeout(150)}
  await p.evaluate(()=>{document.querySelector('[id^=iPin]').click()});await p.waitForTimeout(200);
  console.log('pins',await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.shots[0].layers[0].pins)));
  // drag the head pin right and up, at 2.4 s
  await p.evaluate(()=>LZS.seek(2.4));await p.waitForTimeout(300);
  const hp=await p.evaluate(()=>{const q=pinsOnScreen()[1],cv=document.getElementById('pv'),r=cv.getBoundingClientRect(),k=r.width/cv.width;return{x:r.x+q.X*k,y:r.y+q.Y*k}});
  await p.mouse.move(hp.x,hp.y);await p.mouse.down();await p.mouse.move(hp.x+25,hp.y-15,{steps:6});await p.mouse.up();await p.waitForTimeout(400);
  console.log('warp',await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.shots[0].layers[0].warp)));
  await p.screenshot({path:__dirname+'/shots/pins.png'});
  const t0=Date.now();const n=await p.evaluate(()=>{const cv=new OffscreenCanvas(540,960),g=cv.getContext('2d');const t1=performance.now();for(let i=0;i<24;i++)drawFrame(g,540,960,2.4+i/24);return performance.now()-t1});console.log('24 warped frames at 540:',Math.round(n),'ms');
  const shot=async(t,f)=>{const d=await p.evaluate(t=>{const cv=new OffscreenCanvas(1080,1920),g=cv.getContext('2d');drawFrame(g,1080,1920,t);return cv.convertToBlob().then(b=>b.arrayBuffer()).then(a=>{let s='';const u=new Uint8Array(a);for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)})},t);fs.writeFileSync(__dirname+'/shots/'+f,Buffer.from(d,'base64'))};
  await shot(1.2,'warp_a.png');await shot(2.6,'warp_b.png');
  console.log('ERR',errs.join('\n')||'none');await b.close()})().catch(e=>{console.error('FAIL',e);process.exit(1)});
