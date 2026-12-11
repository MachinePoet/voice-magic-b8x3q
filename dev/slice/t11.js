const {open}=require('./common');
(async()=>{const {b,p,errs}=await open({});
  await p.evaluate(()=>{const s=LZS.CUT.doc.shots[1];LZS.cutChange(()=>{s.keys=[{cue:{line:1,word:10,offset:0},x:0,y:200,w:1000,ease:'smooth'}]})});
  console.log(await p.evaluate(()=>{const x=LZS.T_()[1],kt=cueTime(LZS.CUT.doc.shots[1].keys[0].cue).t;return JSON.stringify([x.at,kt-0.05,kt,kt+0.05,x.end-0.01].map(t=>{const f=frameAt(x,t);return [r3(t),Math.round(f.x),Math.round(f.y),Math.round(f.w)]}))}));
  await p.evaluate(()=>{LZS.select('shot',LZS.CUT.doc.shots[1].id);LZS.seek(LZS.T_()[1].at+0.1)});await p.waitForTimeout(400);
  console.log('klist',await p.evaluate(()=>document.querySelector('.klist')?document.querySelector('.klist').innerText:'none'));
  console.log('ERR',errs.join('\n')||'none');await b.close()})();
