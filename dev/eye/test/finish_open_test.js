// The Finish opens on the board's shots and writes nothing until he changes something.
const {open,test,ok,same,near,files,BOARD,CUTDIR,ID,until,timing}=require('./common');const CUT=CUTDIR+ID+'_cut_v1.cut.json';
test(async()=>{const x=await open('slice'),s=await x.ev(()=>({shots:LZS.T_().map(t=>[t.at,t.s.id]),end:LZS.cutEnd(),snd:LZS.SND.name,starts:LZS.SND.startsAt,scratch:LZS.SND.scratch,lufs:LZS.SND.lufs,layer:LZS.CUT.doc.shots[0].layers[0],fix:LZS.runQC().items.filter(i=>i.level==='fix').map(i=>i.text),pic:LZS.TM.picture}));
  const L=timing();ok('it starts from the board: eight shots at the board\'s times',s.shots.length===8&&s.shots[0][0]===0&&s.shots[4][0]===L[4].start,s.shots);
  ok('it runs to the end of the mix',near(s.end,Math.max(L[7].end+0.5+1.5,s.end),0.01)&&s.end>L[7].end,s.end);
  ok('Voice Magic\'s mix is under it, half a second early because it had no picture',/_mix_v1\.wav$/.test(s.snd)&&s.starts===-0.5&&!s.scratch);
  ok('the heron has its blink and its nine mouths, found by name',/heron-blink\.png$/.test(s.layer.blink)&&Object.keys(s.layer.talk.mouths).length===9&&s.layer.talk.on===false);
  ok('the house check finds nothing to fix',s.fix.length===0,s.fix);await x.shot('finish_open');
  await x.p.setViewportSize({width:1920,height:1080});for(const g of ['review','cut']){await x.p.click(`#nav [data-page=${g}]`);await x.wait(300);ok('nothing runs off the side of the '+(g==='cut'?'Finish':'Film')+' page at 1920 by 1080',await x.ev(()=>document.documentElement.scrollWidth<=innerWidth+1))}
  for(const g of ['review','settings','cut']){await x.p.click(`#nav [data-page=${g}]`);await x.wait(300)}await x.ev(()=>{LZS.seek(5);LZS.seek(0)});await x.wait(5000);
  ok('opening, looking around and the folder check write nothing',same(await x.writes(),[]),await x.writes());ok('and nothing is called outside the folders',x.away.length===0,x.away);
  await x.ev(()=>LZS.cutChange(()=>{LZS.CUT.doc.notes.push({id:'n1',at:3,text:'hold',done:false})}));await until(x,async()=>(await x.writes()).includes(CUT));
  ok('his first change saves version 1 of the cut, and the board is left alone',!!(await x.json(CUT))&&!(await x.writes()).includes(BOARD));
  const was=await x.read(CUT),y=await open('slice',{files:await x.dump()});await y.wait(5000);ok('opening a saved cut writes nothing and loses nothing',same(await y.writes(),[])&&await y.read(CUT)===was&&await y.ev(()=>LZS.CUT.doc.notes.length)===1,await y.writes());
  // no read yet
  const z=await open('slice',{files:files({read:false,mix:false})});const q=await z.ev(()=>({n:LZS.T_().length,look:LZS.runQC().items.map(i=>i.text).join(' ')}));ok('with no read and no mix it still opens, and says what\'s missing',q.n===8&&/No read yet/.test(q.look)&&/No sound/.test(q.look),q)});
