const {open}=require('./common');
(async()=>{const {b,p,errs}=await open({w:2560,h:1440});
  // a proposal from GPT: changes shot 2's transition, adds a shake and lettering, removes nothing; plus one bad field
  const prop=await p.evaluate(()=>{const d=JSON.parse(JSON.stringify(LZS.CUT.doc));d.updatedBy='GPT';d.note='Shake on AutoZone, flash into his face, the note lettered.';
    d.shots[1].trans='whip';d.shots[1].why='Whip into the close-up so the move lands with "who".';
    d.fx.push({id:'g1',type:'shake',cue:{line:5,word:9},dur:0.5,amount:0.7,why:'The store name lands like a bill.'});
    d.fx.push({id:'g2',type:'sparkle',cue:{line:1,word:1}});
    d.texts.push({id:'g3',text:"you're spending too much at AutoZone.",place:'painting',shot:d.shots[4].id,cue:{line:5,word:4},reveal:'read',box:{x:360,y:150,w:430,h:420},font:'Caveat',color:'#1d1a16',why:'GPT paints no words.'});
    d.captions.skip=[5];return d});
  await p.evaluate(o=>{__FS['titles/the-accountant/cut/the-accountant_cut.from-gpt-v1.json']={data:new TextEncoder().encode(JSON.stringify(o)),mod:Date.now()};__DIRS.add('titles/the-accountant/cut')},prop);
  await p.waitForTimeout(5000);
  console.log('banner:',await p.evaluate(()=>document.getElementById('prop').hidden?'hidden':document.getElementById('prop').innerText.replace(/\n+/g,' | ')));
  console.log('errors file:',await p.evaluate(()=>{const k=Object.keys(__FS).find(k=>k.endsWith('.errors.json'));return k?new TextDecoder().decode(__FS[k].data):null}));
  await p.screenshot({path:__dirname+'/shots/prop.png'});
  // untick the whip, keep the rest
  await p.evaluate(()=>{const cb=[...document.querySelectorAll('#prop [data-k]')].find(c=>c.dataset.k.startsWith('shot:'));cb.click()});
  await p.click('#pKeep');await p.waitForTimeout(600);
  console.log('after keep:',JSON.stringify(await p.evaluate(()=>({trans:LZS.CUT.doc.shots[1].trans,fx:LZS.CUT.doc.fx.map(f=>f.type),texts:LZS.CUT.doc.texts.length,skip:LZS.CUT.doc.captions.skip}))));
  console.log('receipt:',await p.evaluate(()=>{const k=Object.keys(__FS).find(k=>k.endsWith('.receipt.json'));return k?new TextDecoder().decode(__FS[k].data):null}));
  await p.keyboard.press('Control+z');await p.waitForTimeout(300);console.log('undo fx count',await p.evaluate(()=>LZS.CUT.doc.fx.length));
  await p.keyboard.press('Control+Shift+z');await p.waitForTimeout(300);console.log('redo fx count',await p.evaluate(()=>LZS.CUT.doc.fx.length));
  // timeline: drag the shake block right by 60 px; drag shot 3's left edge
  const box=await p.evaluate(()=>{const e=document.querySelector('.blk.fx');const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2}});
  const before=await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.fx[0].cue));
  await p.mouse.move(box.x,box.y);await p.mouse.down();await p.mouse.move(box.x+30,box.y,{steps:4});await p.mouse.move(box.x+60,box.y,{steps:4});await p.mouse.up();await p.waitForTimeout(400);
  console.log('fx cue',before,'->',await p.evaluate(()=>JSON.stringify(LZS.CUT.doc.fx[0].cue)));
  const ed=await p.evaluate(()=>{const e=document.querySelectorAll('.blk.shot')[2].querySelector('.edge');const r=e.getBoundingClientRect();return{x:r.x+3,y:r.y+r.height/2}});
  await p.mouse.move(ed.x,ed.y);await p.mouse.down();await p.mouse.move(ed.x-40,ed.y,{steps:5});await p.mouse.up();await p.waitForTimeout(400);
  console.log('shot 3 now starts',await p.evaluate(()=>LZS.T_()[2].at+' on '+JSON.stringify(LZS.T_()[2].s.cue)));
  // select the lettering and drag it on the preview
  await p.evaluate(()=>{LZS.seek(13);LZS.select('text','g3')});await p.waitForTimeout(400);
  const tb=await p.evaluate(()=>{const cv=document.getElementById('pv'),r=cv.getBoundingClientRect(),x=LZS.CUT.doc.texts.find(t=>t.id==='g3');return{r:{x:r.x,y:r.y,w:r.width,h:r.height},cw:cv.width,box:x.box}});
  console.log('text box before',JSON.stringify(tb.box));
  await p.screenshot({path:__dirname+'/shots/big.png'});
  console.log('qc',JSON.stringify(await p.evaluate(()=>LZS.runQC().items.map(i=>i.level+': '+i.text))));
  // the add tab, an effect, keys
  await p.keyboard.press('e');await p.waitForTimeout(200);await p.click('[data-fx="rain"]');await p.waitForTimeout(300);console.log('added',await p.evaluate(()=>LZS.CUT.sel.k+' '+LZS.CUT.doc.fx[LZS.CUT.doc.fx.length-1].type));
  await p.keyboard.press('Delete');await p.waitForTimeout(200);console.log('after delete fx',await p.evaluate(()=>LZS.CUT.doc.fx.map(f=>f.type).join(',')));
  await p.keyboard.press('?');await p.waitForTimeout(200);console.log('keys open',await p.evaluate(()=>!document.getElementById('keys').hidden));await p.keyboard.press('Escape');
  await p.evaluate(()=>document.querySelector('[data-tab=look]').click());await p.waitForTimeout(300);await p.screenshot({path:__dirname+'/shots/look.png'});
  await p.evaluate(()=>document.querySelector('[data-tab=check]').click());await p.waitForTimeout(300);
  await p.evaluate(()=>document.querySelector('#nav [data-page=review]').click());await p.waitForTimeout(400);await p.screenshot({path:__dirname+'/shots/review_page.png'});
  console.log('ERR',errs.join('\n')||'none');await b.close()})().catch(e=>{console.error('FAIL',e);process.exit(1)});
