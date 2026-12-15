// Saving: what he sees as saved is saved, with Google Drive slow, refusing, or not chosen yet.
const {open,test,ok,known,BOARD,until,files}=require('./common');
test(async()=>{const x=await open('board'),note=(i,t)=>x.ev(([i,t])=>{change(()=>{LZB.BD.doc.shots[i].note=t},true)},[i,t]),says=()=>x.ev(()=>document.getElementById('saved').textContent);
  await note(0,'first');ok('it says Saving… until it is',/Saving/.test(await says()));await until(x,async()=>/^Saved/.test(await says()));ok('then Saved, and the file has it',(await x.json(BOARD)).shots[0].note==='first');
  // a slow save: a second change lands while the first is still being written
  await x.ev(()=>{__SLOW=3000});await note(1,'second');await x.wait(1600);await note(2,'third');await x.wait(7000);await x.ev(()=>{__SLOW=0});
  ok('the change before a slow save is in the file',(await x.json(BOARD)).shots[1].note==='second');
  known('a change made while a slow save is running gets saved too (it says Saved and the file doesn\'t have it)',(await x.json(BOARD)).shots[2].note==='third'||!/^Saved/.test(await says()));
  // Drive says no
  await x.ev(()=>{__DENY=true});await note(3,'fourth');ok('a refused save says so in plain words',await until(x,async()=>/Couldn't save/.test(await says()),6000),await says());
  await x.ev(()=>{__DENY=false});await note(4,'fifth');await until(x,async()=>/^Saved/.test(await says()));ok('and the next save carries everything',(await x.json(BOARD)).shots[3].note==='fourth');
  // switching titles straight after a change
  const y=await open('board',{files:{...files(),[`rec/scripts/lamp.md`]:Buffer.from('---\ntitle: Lamp\nid: lamp\nstatus: working\n---\n## Lamp\nMACHINE POET: One small light.\n').toString('base64')}});
  await y.ev(()=>{change(()=>{LZB.BD.doc.shots[0].note='just now'},true)});await y.p.selectOption('#shortSel','lamp');await y.wait(1500);ok('changing title right after an edit saves the edit first, to its own title',(await y.json(BOARD)).shots[0].note==='just now'&&await y.ev(()=>LZB.SH.def.id)==='lamp');
  known('and writes nothing for the title he just opened (the first title\'s save timer goes off on the second)',!(await y.writes()).some(w=>/lamp/.test(w)))});
