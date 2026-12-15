// Progress says where every title stands and who it's waiting on. One title per step, from the bare script to the finished film.
const {open,test,ok,known,same,files,board,b64,pic,fm,ID}=require('./common');
const S=(id,title,o={})=>({[`rec/scripts/${id}.md`]:b64(fm({id,title,...o})+`## ${title}\nMACHINE POET: A line for ${title}.\n`)}),T=(id,o)=>Object.fromEntries(Object.entries(o).map(([k,v])=>[`titles/${id}/${k}`,v])),A=pic('river.png'),bd=(o={})=>b64(JSON.stringify(board(o))),cut=(o={})=>b64(JSON.stringify({format:'lazarus-cut/1',status:'draft',shots:[],fx:[],texts:[],notes:[],renders:[],...o})),order=b64('# Order\n'),art={'from-gpt/a.png':A,'from-gpt/a_plate.png':A},read=id=>({[`rec/${id}/mix/scene-01.read.wav`]:b64('x'),[`rec/${id}/takes/t1.wav`]:b64('x')}),mix=id=>({[`sound/2026-12-11_${id}_s01_mix_v1/m.wav`]:b64('x')});
const W={ // id: [files, who, what]
  'a-script':[{...S('a-script','Only Script'),...T('a-script',{'keep.txt':b64('x')})},'Hub',/Send the order/],
  'b-order':[{...S('b-order','Ordered'),...T('b-order',{'b_order.md':order})},'GPT',/Paint the set/],
  'c-art':[{...S('c-art','Painted'),...T('c-art',{'c_order.md':order,...art})},'Hub',/shot list/],
  'd-prop':[{...S('d-prop','Proposed'),...T('d-prop',{'d_order.md':order,...art,'board/d-prop_board_v1.board.json':bd(),'board/d-prop_board.from-gpt-v1.json':bd()})},'Author',/1 board proposal/],
  'e-board':[{...S('e-board','Boarded'),...T('e-board',{'e_order.md':order,...art,'board/e-board_board_v1.board.json':bd({status:'for-author'})})},'Author',/^Approve the board/],
  'f-read':[{...S('f-read','To Read'),...T('f-read',{'f_order.md':order,...art,'board/f-read_board_v2.board.json':bd({status:'approved'}),'board/f-read_board_v1.board.json':bd()})},'Author',/Record the read/],
  'g-mix':[{...S('g-mix','To Mix'),...read('g-mix'),...T('g-mix',{'g_order.md':order,...art,'board/g-mix_board_v1.board.json':bd({status:'approved'})})},'Author',/Mix and hand off/],
  'h-cut':[{...S('h-cut','To Finish'),...read('h-cut'),...T('h-cut',{'h_order.md':order,...art,'board/h-cut_board_v1.board.json':bd({status:'approved'}),...mix('h-cut')})},'Hub',/Finish it in Eye Magic/],
  'i-ok':[{...S('i-ok','To Approve'),...read('i-ok'),...T('i-ok',{'i_order.md':order,...art,'board/i-ok_board_v1.board.json':bd({status:'approved'}),...mix('i-ok'),'cut/i-ok_cut_v1.cut.json':cut({status:'for-author'})})},'Author',/^Approve the cut/],
  'j-film':[{...S('j-film','To Render'),...read('j-film'),...T('j-film',{'j_order.md':order,...art,'board/j-film_board_v1.board.json':bd({status:'approved'}),...mix('j-film'),'cut/j-film_cut_v1.cut.json':cut({status:'approved'})})},'Hub',/Render the film/],
  'k-done':[{...S('k-done','All Done'),...read('k-done'),...T('k-done',{'k_order.md':order,...art,'board/k-done_board_v1.board.json':bd({status:'approved'}),...mix('k-done'),'cut/k-done_cut_v1.cut.json':cut({status:'approved',renders:[{kind:'publish',file:'k.mp4'}]})})},'',/^Finished/],
  'l-old':[T('l-old',{'old.mp4':b64('x')}),'',/Made outside the Lazarus apps/]};
test(async()=>{const f=Object.assign({},...Object.values(W).map(w=>w[0]));f['rec/scripts/README.md']=b64('# not a story');f['titles/board-tests/zz/zz_board_v1.board.json']=bd();
  const x=await open('progress',{files:f,q:'',w:1920,h:1080}),rows=await x.ev(()=>Object.fromEntries(LZP.PG.rows.map(r=>[r.id,r.wait])));
  for(const [id,[,who,what]] of Object.entries(W))ok(id.slice(2)+': '+(who?'waiting on '+who:'waiting on nobody'),!!rows[id]&&rows[id].who===who&&what.test(rows[id].what),rows[id]);
  ok('the README and the practice folders aren\'t titles',Object.keys(rows).length===Object.keys(W).length,Object.keys(rows));
  const n=await x.ev(()=>document.getElementById('pgMine').textContent),mine=Object.values(W).filter(w=>w[1]==='Author').length;ok('the count at the top is the count below: '+mine+' waiting on him',n===mine+' waiting on you',n);
  const list=async f=>{await x.p.click(`#pgFilter [data-f=${f}]`);await x.wait(200);return x.ev(()=>[...document.querySelectorAll('.pg-r')].map(r=>r.dataset.id))};
  ok('Finished shows only the finished one',same(await list('done'),['k-done']));ok('In the works leaves it out',!(await list('active')).includes('k-done'));ok('Everything shows them all',(await list('all')).length===Object.keys(W).length);await x.shot('progress_all');
  // the newest version of a board is the one that counts
  ok('the newest board version counts, not the first',/^v2 · approved/.test(await x.ev(()=>LZP.PG.rows.find(r=>r.id==='f-read').st.board.text)));
  await x.p.click('[data-open="e-board"]');await x.wait(200);const a=await x.ev(()=>[...document.querySelectorAll('.pg-d a')].map(a=>a.getAttribute('href')));ok('a title opens in each app, on the right page',same(a,['../?short=e-board#mix','../eye/?short=e-board#board','../eye/?short=e-board#finish']),a);
  ok('nothing runs off the side',await x.ev(()=>document.documentElement.scrollWidth<=innerWidth+1));ok('nothing is called outside the folders',x.away.length===0,x.away);
  // two scenes: scene 2's cut is further along in versions
  const g={...W['h-cut'][0],...T('h-cut',{'cut/h-cut_cut_v1.cut.json':cut({status:'approved'}),'cut/h-cut_s02_cut_v3.cut.json':cut({status:'draft'})})},y=await open('progress',{files:g,q:''}),c=await y.ev(()=>LZP.PG.rows[0].st.cut.text);known('a title with two scenes shows both cuts, not whichever has the higher number',/v1/.test(c)&&/v3|scene/i.test(c))});
