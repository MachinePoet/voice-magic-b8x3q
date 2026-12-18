// Claude or GPT writes a board beside his. He's shown it, and his own board changes only if he keeps it.
const {open,test,ok,known,same,board,BOARD,until,timing}=require('./common');
test(async()=>{const x=await open('board'),P=BOARD.replace('_board_v1.board.json','_board.from-gpt-v1.json'),shots=()=>x.ev(()=>LZB.BD.doc.shots.map(s=>s.id)),was=await x.ev(()=>JSON.stringify(LZB.BD.doc.shots)),place0=await x.ev(()=>JSON.stringify(LZB.BD.doc.place));
  const g=board();g.updatedBy='GPT';g.note='Two shots on the heron.';g.shots=g.shots.slice(0,5).map((s,i)=>({...s,id:'g'+i}));delete g.shots[1].cue.t;g.place=timing().map(l=>({scene:1,line:l.line,start:l.start+1,end:l.end+1,text:l.text}));
  await x.ev(([k,t])=>__OUT(k,t),[P,JSON.stringify(g)]);ok('it shows up by itself',await until(x,()=>x.ev(()=>!document.getElementById('prop').hidden),9000));
  ok('with who it\'s from and what it says',/GPT/.test(await x.ev(()=>document.getElementById('prop').innerText))&&/Two shots on the heron/.test(await x.ev(()=>document.getElementById('prop').innerText)));
  ok('his board hasn\'t changed',await x.ev(()=>JSON.stringify(LZB.BD.doc.shots))===was&&!(await x.writes()).length);
  await x.p.click('#pKeep');await x.wait(900);ok('Keep it puts GPT\'s shots in, every one with a time on the picture',same(await shots(),['g0','g1','g2','g3','g4'])&&await x.ev(()=>LZB.BD.doc.shots.every(s=>s.cue.t!=null)));
  ok('and its places',await x.ev(()=>LZB.BD.doc.place.find(p=>p.line===2).start)===timing()[1].start+1);
  known('a kept proposal\'s places keep the words they carry',await x.ev(()=>LZB.BD.doc.place.every(p=>p.text)));
  await x.p.keyboard.press('Control+z');await x.wait(700);ok('Ctrl+Z puts his shots and his places back',await x.ev(()=>JSON.stringify(LZB.BD.doc.shots))===was&&await x.ev(()=>JSON.stringify(LZB.BD.doc.place))===place0);
  // the next one he throws out; a broken one is left alone
  await x.ev(([k,t])=>__OUT(k,t),[P.replace('v1','v2'),JSON.stringify({...g,note:'Again.'})]);await until(x,()=>x.ev(()=>!document.getElementById('prop').hidden),9000);await x.p.click('#pDrop');await x.wait(400);
  ok('Throw it out changes nothing',await x.ev(()=>JSON.stringify(LZB.BD.doc.shots))===was);await x.wait(4800);ok('and it isn\'t offered again',await x.ev(()=>document.getElementById('prop').hidden));
  ok('the proposal\'s file stays in the folder',!!(await x.read(P.replace('v1','v2'))));
  await x.ev(([k])=>__OUT(k,'{"shots": [ oops'),[P.replace('v1','v3')]);ok('a broken proposal is named and left alone',await until(x,()=>x.ev(()=>/isn't valid JSON/.test(document.getElementById('toast').textContent)),9000)&&await x.ev(()=>JSON.stringify(LZB.BD.doc.shots))===was);
  // layers and plates come along, and a shot it says nothing about them for keeps the ones it has
  const y=await open('board'),h=board();h.updatedBy='Hub';delete h.shots[0].layers;delete h.shots[0].plate;h.shots[3].layers=[{file:'from-gpt/dock_layer-heron.png',depth:3,life:'sway',move:null}];h.shots[3].plate='from-gpt/dock_plate.png';h.shots[3].later='something new';h.shots[1].note='from the Hub';
  await y.ev(()=>{change(()=>{LZB.BD.doc.shots[5].hold=true;LZB.BD.doc.shots[1].ease='in'},true)});await y.wait(1800);await y.ev(([k,t])=>__OUT(k,t),[P.replace('gpt','hub'),JSON.stringify(h)]);await until(y,()=>y.ev(()=>!document.getElementById('prop').hidden),9000);const w=await y.ev(()=>document.getElementById('prop').innerText);
  ok('if he has changed things since it was written, it says so',/changed/.test(w)&&/1 of/.test(w),w);await y.p.click('#pKeep');await y.wait(700);const k=await y.ev(()=>LZB.BD.doc.shots);
  ok('Keep it brings its layers and plates in',k[3].layers&&k[3].layers.length===1&&k[3].layers[0].life==='sway'&&k[3].plate==='from-gpt/dock_plate.png'&&k[3].later==='something new',k[3]);ok('and takes none of his away',k[0].layers.length===1&&k[0].plate==='from-gpt/dock_plate.png',k[0]);
  ok('a shot only he changed since stays his',k[5].hold===true);ok('a shot both changed is the one he said Keep to',k[1].note==='from the Hub'&&k[1].ease==='smooth',k[1])});
