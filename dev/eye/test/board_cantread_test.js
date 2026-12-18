// "I can't read it" is never "there isn't one". Whatever stops a board from being read, nothing he has may be saved over.
const {open,test,ok,same,note,files,board,BOARD,b64,until,ID,timing,script,fm}=require('./common');const V=n=>BOARD.replace('_v1.','_v'+n+'.');
const edit=x=>x.ev(()=>{try{const s=LZB.BD.doc&&LZB.BD.doc.shots[0];change(()=>{if(s)s.note='one small change'},true)}catch(e){}}),toast=x=>x.ev(()=>document.getElementById('toast').textContent);
const locked=x=>x.ev(()=>{const e=document.getElementById('lock');return!!e&&!e.hidden&&e.getBoundingClientRect().height>100?e.innerText:''}),boards=async x=>(await x.writes()).filter(w=>/board\.json$/.test(w));
const R={ready:'window.LZB&&(LZB.BD.doc||LZB.BD.lock)',settle:1800},his=(o={})=>{const b=board(o);b.shots[2].note='weeks of work';return b};
const keys=async x=>{for(const k of['s','m','Delete','Backspace','ArrowLeft','ArrowRight','Enter',' ','k','n','t','e','1','+','Control+z','Control+y'])await x.p.keyboard.press(k);await edit(x);await x.wait(2500)};
test(async()=>{let x,t,was;
  // Drive is offline as he opens the title
  x=await open('board',{files:files({boardDoc:his()}),init:"window.__UNREAD='_board_v1'",...R});was=await x.read(BOARD);t=await locked(x);
  ok('a board that can\'t be read isn\'t replaced by a fresh one: the page says so and names the title',/can't read/i.test(t)&&/Night Ferry/.test(t)&&!/first board/i.test(await toast(x)),t);ok('and the board isn\'t there to edit',await x.ev(()=>!LZB.BD.doc&&!document.querySelector('.page[data-page=board]').offsetHeight));
  await x.ev(()=>go('settings'));ok('Settings still opens, for the folders only: it says nothing about a read it hasn\'t looked for',await x.ev(()=>document.getElementById('fsRows').offsetHeight>0&&!/no read from Voice Magic/i.test(document.querySelector('main').innerText)));await x.ev(()=>go('board'));
  await keys(x);ok('no key and no click writes anything while it can\'t be read',same(await x.writes(),[])&&await x.read(BOARD)===was,await x.writes());await x.shot('board_lock');
  await x.ev(()=>{__UNREAD=''});ok('it comes back by itself when Drive does, with his work in it',await until(x,()=>x.ev(()=>!!LZB.BD.doc&&LZB.BD.doc.shots[2].note==='weeks of work'&&document.getElementById('lock').hidden),9000));ok('opening it that way writes nothing',same(await x.writes(),[]));
  await edit(x);await until(x,async()=>(await boards(x)).length>0);await x.wait(300);const f=await x.json(BOARD);ok('then a change saves to the same file, on top of his work',same(await boards(x),[BOARD])&&f.shots[0].note==='one small change'&&f.shots[2].note==='weeks of work');
  // the newest version is damaged (half of it arrived)
  const half=s=>s.slice(0,Math.round(s.length*0.6)),v1=JSON.stringify(his(),null,2),v2=half(JSON.stringify(his({v:2}),null,2));
  x=await open('board',{files:files({boardDoc:undefined,add:{[BOARD]:b64(v1),[V(2)]:b64(v2)}}),...R});t=await locked(x);ok('a damaged newest version stops the page and names the file',/_board_v2/.test(t),t);await keys(x);ok('and neither version is touched',await x.read(BOARD)===v1&&await x.read(V(2))===v2&&same(await x.writes(),[]));
  await x.ev(([k,d])=>__OUT(k,d),[V(2),JSON.stringify(his({v:2}))]);ok('once the whole file is there, that version opens',await until(x,()=>x.ev(()=>LZB.BD.ver===2&&!!LZB.BD.doc),9000));
  // the drive itself is gone (Google Drive isn't running): everything says "not found"
  x=await open('board',{files:files({boardDoc:his()}),init:"window.__LZB_LATE=setInterval(()=>{},1e9)",...R});await x.ev(()=>{__GONE=true;LZB.openShort('night-ferry',1)});await x.wait(1500);t=await locked(x);ok('a drive that isn\'t there isn\'t "no board yet" either',/can't/i.test(t),t);await keys(x);await x.ev(()=>{__GONE=false});
  ok('and it comes back when the drive does, untouched',await until(x,()=>x.ev(()=>!!LZB.BD.doc&&LZB.BD.doc.shots[2].note==='weeks of work'),9000)&&same(await boards(x),[]));
  // Chrome wants a click before it opens the folder again
  x=await open('board',{files:files({boardDoc:his()}),init:"window.__PERM={titles:'prompt'}",...R});t=await locked(x);ok('a Titles folder waiting for Chrome\'s permission stops the page too, with the button to allow it',/Reconnect/i.test(t),t);await keys(x);ok('with nothing written',same(await x.writes(),[]));
  await x.p.click('#lock button');ok('one click and his board is there',await until(x,()=>x.ev(()=>!!LZB.BD.doc&&LZB.BD.doc.shots[2].note==='weeks of work'),9000));
  // a board from a newer Eye Magic (after going back a version)
  const nw={...his({v:2}),format:'lazarus-board/2'};x=await open('board',{files:files({add:{[V(2)]:b64(JSON.stringify(nw))}}),...R});t=await locked(x);ok('a board made by a newer Eye Magic is left alone, and says why',/newer/i.test(t),t);await keys(x);ok('and stays as it was',await x.read(V(2))===JSON.stringify(nw)&&same(await x.writes(),[]))});
