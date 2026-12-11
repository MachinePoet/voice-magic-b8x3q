const {open}=require('./common');
(async()=>{const {b,p,errs}=await open({w:1920,h:1080});
  await p.evaluate(()=>{LZS.seek(1.2);LZS.select('shot',LZS.CUT.doc.shots[0].id);const l=LZS.CUT.doc.shots[0].layers[0];LZS.cutChange(()=>{l.talk.on=true;l.pins=[{id:'a',x:330,y:780},{id:'b',x:300,y:540}];l.warp=[{cue:{line:1,word:4,offset:0},d:{a:[0,0],b:[30,-20]}}]},true)});await p.waitForTimeout(600);
  await p.screenshot({path:__dirname+'/shots/ui_shot.png'});
  await p.evaluate(()=>document.querySelector('#nav [data-page=review]').click());await p.waitForTimeout(400);await p.screenshot({path:__dirname+'/shots/ui_review.png'});
  console.log('ERR',errs.join('\n')||'none');await b.close()})();
