// Where a line sits on the picture, and which line it is. The booth finds a place by its line's words, so a place has to carry them.
const {open,test,ok,known,same,files,script,ID,BOARD,until,b64,board}=require('./common');
test(async()=>{const x=await open('board');await x.ev(()=>{change(()=>{LZB.BD.doc.place.find(p=>p.line===2).start+=0.1},true)});await until(x,async()=>(await x.writes()).includes(BOARD));
  known('a board saved by Eye Magic carries each line\'s words with its place, so Voice Magic can follow them',(await x.json(BOARD)).place.every(p=>p.text));
  // places that came with words (the Hub writes them) keep them through his edits
  const y=await open('board',{files:files({b:{words:true}})});await y.ev(()=>{change(()=>{LZB.BD.doc.shots[0].note='x'},true)});await until(y,async()=>(await y.writes()).includes(BOARD));ok('places that came with words keep them when he saves',(await y.json(BOARD)).place.every(p=>p.text));
  // a line is added to the script after the board was made
  const more=script().replace('MACHINE POET: A heron takes','HERON: Tickets.\nMACHINE POET: A heron takes'),f=files({b:{words:true}});f[`rec/scripts/${ID}.md`]=b64(more);delete f[`rec/${ID}/mix/scene-01.mix.json`];delete f[`rec/${ID}/mix/scene-01.read.wav`];
  const z=await open('board',{files:f});known('after a line is added to the script, every place stays with its own words on the board',await z.ev(()=>LZB.TM.lines.filter(l=>l.slot).every(l=>{const p=LZB.BD.doc.place.find(p=>p.start===l.slot.start);return p&&p.text===l.text})))});
