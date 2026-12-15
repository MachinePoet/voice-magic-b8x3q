// Picture leads: moving a line moves its place and nothing else. (Was board_test7.)
const {open,test,ok,same,near,BOARD,until,timing}=require('./common');
test(async()=>{const x=await open('board',{w:1600,h:1000}),at=()=>x.ev(()=>LZB.timed().map(t=>t.at)),place=n=>x.ev(n=>LZB.BD.doc.place.find(p=>p.line===n),n);
  const at0=await at(),p2=await place(2),pps=await x.ev(()=>TL.pps);await x.p.locator('#tlLines').scrollIntoViewIfNeeded();
  const drag=async(sel,dx,dy=0)=>{const b=await x.p.locator(sel).boundingBox(),cx=b.x+b.width/2,cy=b.y+b.height/2;await x.p.mouse.move(cx,cy);await x.p.mouse.down();await x.p.mouse.move(cx+dx,cy+dy,{steps:8});await x.p.mouse.up();await x.wait(500)};
  await drag('#tlLines .ln[data-ln="2"]',pps);const q2=await place(2);
  ok('dragging line 2 a second to the right moves its place a second',near(q2.start-p2.start,1,0.12)&&near(q2.end-q2.start,p2.end-p2.start,0.05),[p2,q2]);
  ok('no shot moves',same(await at(),at0));
  ok('the read stays where he spoke it, and the line shows it missed its place',await x.ev(()=>{const l=LZB.TM.lines.find(l=>l.line===2);return Math.abs(l.off+1)<0.15&&document.querySelectorAll('#tlLines .ln.miss').length===1}));
  await x.p.keyboard.press('Control+z');await x.wait(500);ok('Ctrl+Z puts it back exactly',same(await place(2),p2),await place(2));
  await x.p.locator('#tlLines').scrollIntoViewIfNeeded();const p3=await place(3);await drag('#tlLines .ln[data-ln="3"] .eh.r',pps*0.6);const q3=await place(3);
  ok('dragging an edge gives line 3 more time and leaves its start',q3.start===p3.start&&near(q3.end-p3.end,0.6,0.12),[p3,q3]);
  await until(x,async()=>(await x.writes()).includes(BOARD));const f=await x.json(BOARD);
  ok('the file says the same as the screen',same(f.place.find(p=>p.line===3),q3)&&f.place.length===8&&f.shots.length===8&&f.format==='lazarus-board/1');
  ok('and nothing but the board and its guide is written',(await x.writes()).every(w=>w===BOARD||/BOARD-GUIDE\.md$/.test(w)),await x.writes());
  const y=await open('board',{files:await x.dump()});ok('opened again, every shot and place is where he left it',same(await y.ev(()=>LZB.timed().map(t=>t.at)),at0)&&same(await y.ev(()=>LZB.BD.doc.place.find(p=>p.line===3)),q3));
  await y.p.setViewportSize({width:1920,height:1080});await y.ev(()=>scrollTo(0,0));await y.wait(400);await y.shot('board_1080');const low=()=>y.ev(()=>['#tlLines','#tl'].map(q=>Math.round(document.querySelector(q).getBoundingClientRect().bottom)));
  ok('the shots and the lines are on screen at 1920 by 1080',(await low())[0]<=1080,await low());await y.p.setViewportSize({width:2560,height:1440});await y.wait(500);ok('and on a big monitor',(await low())[0]<=1440,await low())});
