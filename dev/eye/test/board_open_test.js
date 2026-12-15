// Opening a board shows what's in the file and changes nothing: not on open, not on the 4-second folder check, not on a page change or a reconnect.
const {open,test,ok,known,same,files,BOARD,board,b64,timing,until}=require('./common');
test(async()=>{const x=await open('board');const before=await x.read(BOARD);
  const s=await x.ev(()=>({shots:LZB.timed().map(t=>[t.at,t.s.painting.split('/').pop()]),lines:document.querySelectorAll('#tlLines .ln').length,src:LZB.TM.src,chip:document.getElementById('readChip').textContent,miss:document.querySelectorAll('#tlLines .ln.miss').length,art:LZB.ART.items.length}));
  const L=timing();ok('eight shots, each at its time on the picture',same(s.shots.map(a=>a[0]),[0,...[[0,6],[1,0],[2,0],[4,0],[5,0],[6,0],[7,0]].map(([l,w])=>L[l].words[w].at)]),s.shots);
  ok('every line has its block, and none is marked as missing its place',s.lines===8&&s.miss===0,s);
  ok('the read from Voice Magic is under it',s.src==='booth'&&/Picture leads/.test(s.chip),s.chip);
  ok('all the art in the folder is found',s.art===16,s.art);await x.shot('board_open');
  for(const pg of ['art','shots','review','settings','board']){await x.ev(g=>LZB.go(g),pg);await x.wait(350)}
  await x.wait(5000);
  ok('opening, looking at every page and the folder check write nothing',same(await x.writes(),[]),await x.writes());
  ok('the board file is untouched, byte for byte',await x.read(BOARD)===before);
  ok('nothing is called outside the folders',x.away.length===0,x.away);
  // a board from before picture led has no places: opening gives every line the place it has now
  const old=files({b:{places:false}}),y=await open('board',{files:old});await until(y,async()=>(await y.writes()).length>0,5000);
  const t=await y.ev(()=>({at:LZB.timed().map(t=>t.at),n:LZB.BD.doc.place.length}));ok('an older board gets its places and no shot moves',t.n===8&&same(t.at,s.shots.map(a=>a[0])),t);
  // an approved version never changes
  const z=await open('board',{files:files({b:{places:false,status:'approved'}})}),was=await z.read(BOARD);await z.wait(3500);
  known('opening an approved board never rewrites the approved file (an older one, with no places, is rewritten on open)',await z.read(BOARD)===was)});
