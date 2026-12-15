// Cutting on the board: split, merge, remove, ease, notes on approval. Every one can be undone, and an approved version never changes.
const {open,test,ok,same,files,BOARD,until,ID}=require('./common');
test(async()=>{const x=await open('board'),T=()=>x.ev(()=>LZB.timed().map(t=>[t.s.id,t.at,t.end])),key=async k=>{await x.p.keyboard.press(k);await x.wait(350)},doc=()=>x.ev(()=>JSON.stringify({...LZB.BD.doc,updatedAt:0,updatedBy:0}));
  const t0=await T(),d0=await doc();
  await x.ev(()=>{PL.t=LZB.TM.words.find(w=>w.line===3&&w.idx===3).at;});await key('s');let t=await T();
  ok('S splits the shot on the word at the playhead',t.length===9&&same(t.map(a=>a[1]).sort((a,b)=>a-b),[...t0.map(a=>a[1]),await x.ev(()=>LZB.TM.words.find(w=>w.line===3&&w.idx===3).at)].sort((a,b)=>a-b)),t);
  const j=await x.ev(()=>{const t=LZB.timed(),i=t.findIndex(a=>a.s.id==='nf-4');const a=t[i].s.end,b=t[i+1].s.start;return[a,b]});ok('the camera runs straight through the split',same(j[0],j[1]),j);
  await key('Control+z');ok('undo takes the split out, leaving nothing changed',await doc()===d0);await key('Control+Shift+Z');ok('redo puts it back',(await T()).length===9);await key('Control+z');
  await x.ev(()=>LZB.selectShot(2));await key('m');t=await T();ok('M merges with the next shot, which runs to where that one ended',t.length===7&&t[2][0]==='nf-3'&&t[2][2]===t0[3][2],t);await key('Control+z');
  await x.ev(()=>LZB.selectShot(4));await key('Delete');t=await T();ok('Delete removes the shot and the one before runs on',t.length===7&&t[3][0]==='nf-4'&&t[3][2]===t0[4][2],t);await key('Control+z');ok('three undos later the board is what it was',await doc()===d0);
  // typing in a box never cuts
  await x.ev(()=>LZB.go('art'));await x.wait(200);await x.p.click('#artQ');await x.p.keyboard.type('sms');await x.wait(200);ok('typing in the search box cuts nothing',await doc()===d0);
  await x.ev(()=>LZB.go('board'));await x.wait(200);await until(x,async()=>(await x.writes()).includes(BOARD));
  // approved: the next edit starts the next version
  const y=await open('board',{files:files({b:{status:'approved'}})}),was=await y.read(BOARD),V2=BOARD.replace('_v1.','_v2.');
  await y.ev(()=>LZB.selectShot(1));await y.p.keyboard.press('e');await until(y,async()=>(await y.writes()).includes(V2));
  const v2=await y.json(V2);ok('an edit to an approved board saves as version 2, a draft',!!v2&&v2.version===2&&v2.status==='draft'&&v2.shots.find(s=>s.id==='nf-2').ease==='out',v2&&[v2.version,v2.status]);
  ok('the approved file is untouched, byte for byte',await y.read(BOARD)===was)});
