// Someone else writes a board file while his is open, or left one the app can't read. Nobody's work may be lost.
const {open,test,ok,known,same,files,board,BOARD,b64,until,ID,timing,script}=require('./common');
test(async()=>{
  const edit=x=>x.ev(()=>{const s=LZB.BD.doc.shots[2];change(()=>{s.note='his note'},true)});
  // 1. the Hub saves over the same version while he has it open, then he makes a change
  const x=await open('board');const h=board();h.shots[0].note='the Hub was here';h.updatedBy='Hub';h.updatedAt=new Date().toISOString();await x.ev(([k,t])=>__OUT(k,t),[BOARD,JSON.stringify(h)]);await x.wait(5000);await edit(x);await until(x,async()=>(await x.writes()).length>0);await x.wait(400);
  let f=await x.json(BOARD);ok('his change is saved',f.shots[2].note==='his note');
  known('a board changed outside while his is open isn\'t overwritten by his next save',f.shots[0].note==='the Hub was here'||Object.keys(await x.dump()).some(k=>/_board_v\d+\.board\.json$/.test(k)&&k!==BOARD));
  // 2. a newer version lands while he has the old one open
  const y=await open('board'),V2=BOARD.replace('_v1.','_v2.');await y.ev(([k,t])=>__OUT(k,t),[V2,JSON.stringify(board({v:2}))]);await y.wait(6000);
  known('a newer version landing in the folder is noticed while the old one is open',await y.ev(()=>LZB.BD.ver===2||/newer|v2/i.test(document.getElementById('toast').textContent+document.getElementById('prop').innerText)));
  // 3. a file of line places only, written by hand for the booth (the way Boss's was), sits where Eye Magic keeps that title's board
  const only=JSON.stringify({note:'Line places only: not an Eye Magic board.',title:ID,place:timing().map(l=>({scene:1,line:l.line,start:l.start,end:l.end,text:l.text}))},null,1),K=`titles/board-tests/${ID}/${ID}_board_v2.board.json`;
  const z=await open('board',{files:files({board:false,script:{status:'done'},add:{[K]:b64(only)}})});await z.wait(2500);
  ok('opening a title whose places were written by hand leaves the file alone',await z.read(K)===only);await edit(z);await until(z,async()=>(await z.writes()).some(w=>/board\.json$/.test(w)));
  known('and so does his first change there (it\'s saved over the hand-written places)',await z.read(K)===only)});
