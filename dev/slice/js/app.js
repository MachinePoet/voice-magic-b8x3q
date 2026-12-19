/* ---------- Eye Magic: opening a short, the pages, the keys, the review page ---------- */
function go(p){if(!p)return;document.body.dataset.page=p;$$('#nav [data-page]').forEach(b=>b.classList.toggle('on',b.dataset.page===p));$('#pgTitle').textContent=({cut:'Cut',review:'Review',settings:'Settings'})[p]||p;LS.set('slicePage',p);
  if(p==='review')renderReview();if(p==='cut'&&CUT.doc){requestAnimationFrame(()=>{renderTl();pvDraw()})}document.body.classList.remove('nav-open')}
function askText(title,body,val){return new Promise(res=>{$('#tT').textContent=title;$('#tB').textContent=body||'';const i=$('#tIn');i.value=val||'';$('#tmodal').hidden=false;i.focus();
  const done=v=>{$('#tmodal').hidden=true;$('#tOk').onclick=$('#tNo').onclick=null;i.onkeydown=null;res(v)};$('#tOk').onclick=()=>done(i.value.trim());$('#tNo').onclick=()=>done(null);i.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();done(i.value.trim())}if(e.key==='Escape')done(null)}})} // null: he pressed Cancel. '' is OK with nothing written
async function typeNote(){const t=PL.t,still=onThis();const txt=await askText('A note at '+fmt(t),'For whoever works on the cut next: the Hub, GPT or the Editor.');if(!txt)return;if(!still())return toast('That note was for another title, so it isn\'t pinned here: "'+txt.slice(0,80)+'"',9000);const x=T_()[shotIndexAt(t)];
  cutChange(()=>{(CUT.doc.notes||(CUT.doc.notes=[])).push({id:uid(),shot:x?x.s.id:null,at:r3(t),text:txt.slice(0,800),by:'author',done:false,created:new Date().toISOString()})},true);toast('Note pinned at '+fmt(t)+'.',3000)}

/* opening a short: its board, its read and words, its art, its mix, and its cut if there is one */
/* CUT.opening: from the moment he picks a title until its own cut is in. Nothing is open then, so nothing can be changed or drawn */
function openShort(id,si){SH.asked=id;return openInTurn(()=>openShortNow(id,si))}
async function openShortNow(id,si){
  AB.end();stopPlay();CHAND.done();if(CUT.dirty)saveCut(); // its keeper sees that through, whatever opens next
  const def=SH.list.find(d=>d.id===id)||(SH.cant?null:SH.list[0]);
  CUT.opening=true;document.body.classList.add('opening');CUT.doc=null;CUT.board=null;CUT.told=null;let first=false,had0=false;
  try{
    if(def){
      SH.def=def;SH.scenes=parseScript(def.body);SH.si=clamp(+si||0,0,Math.max(0,SH.scenes.length-1));sceneUi();LS.set('short',def.id);$('#shortSel').value=def.id;$('#pgSub').textContent=def.title;
      PL.t=0;BBOX.clear();VID.clear();PROP.cur=null;showProposal();
      await scanArt(true);VIDLIST=ART.items.filter(i=>isVid(i.path));await scanVids();
      const hasBoard=await loadBoard(),boardLock=BD.lock;BD.lock=null;CUT.board=hasBoard?BD.doc:null;CUT.boardFile=BD.file;CUT.boardVer=BD.ver;
      await retime();
      const had=had0=await loadCut();
      if(!had&&!CUT.lock&&boardLock)CUT.lock=boardLock; // no cut yet, and the board it would start from can't be read
      if(!CUT.lock){
        if(had&&!hasBoard){BD.doc=CUT.doc;await retime()} // no board to go by: the cut has the line places too
        if(!had&&hasBoard){CUT.doc=normCut(newCut(def,CUT.board));first=true}
        BD.doc=CUT.doc;await loadSound();
      }
    }else{SH.def=null;CUT.lock=SH.cant}
  }catch(e){if(e instanceof NewerPick)throw e;console.error(e);CUT.lock={what:'cut',why:'broke',name:e.message||String(e)}}
  CUT.opening=false;document.body.classList.remove('opening');CUT.rev++;
  if(CUT.lock)CUT.doc=BD.doc=null;showLock(CUT.lock);if(CUT.lock||!def){renderCut();cutSavedUi(CUT.lock?'Nothing is being saved.':'');return}
  const told=had0&&toldOf(CUT.told,'cut');if(told&&(!EMBED||CUT.told.gone))toast(told,12000); // in Eye Magic the Board's half says it, unless something here lost its line
  if(first)toast((EMBED?'The finish starts from the board (v':'The cut starts from the board (v')+CUT.boardVer+'): '+CUT.doc.shots.length+' shots. Nothing is saved until you change something.',6000);
  cutSavedUi();runQC();tlFit();renderCut();boardNewer()}
function sceneUi(){const el=$('#sceneSel'),box=$('#sceneBox');if(!el)return;const n=SH.scenes.length;box.hidden=n<2;el.innerHTML=SH.scenes.map((sc,i)=>'<option value="'+i+'"'+(i===SH.si?' selected':'')+'>Scene '+(i+1)+(sc.title?': '+esc(sc.title):'')+'</option>').join('')}
async function scanVids(){const td=await want(titleDir(SH.def));if(!td)return;const out=[],walk=async(dir,pre,depth)=>{for(const [n,h] of await listFolder(dir)){if(n.startsWith('.'))continue;if(h.kind==='directory'){if(depth<4&&!['cut','board','sound'].includes(n))await walk(h,pre+n+'/',depth+1)}else if(isVid(n)){const f=await h.getFile();out.push({path:pre+n,name:n,folder:pre.replace(/\/$/,''),size:f.size,mod:f.lastModified,fh:h,kind:'video'})}}};
  await want(walk(td,'',0).catch(()=>{}));for(const it of out){VIDLIST.push(it);ART.byPath.set(it.path,it)}}
async function startFromPaintings(){const def=SH.def;if(!def||CUT.lock||CUT.opening||!CUT.keep)return;const still=onThis();BD.doc=newDoc(def);await seedShots();if(!still())return;CUT.doc=normCut(newCut(def,BD.doc));CUT.rev++;await saveCut();BD.doc=CUT.doc;await loadSound();CUT.rev++;runQC();tlFit();renderCut();toast('Started a cut with one shot per line. Board it properly in Eye Magic when you can.',6000)}
/* the board moved on since the cut was made from it: bring its shots in, keep everything the cut added */
function boardNewer(){const el=$('#boardBar');if(!el)return;const b=CUT.board,d=CUT.doc,from=d&&d.from&&d.from.board;
  const newer=b&&d&&(!from||CUT.boardVer>from.version||(b.updatedAt&&from.updatedAt&&b.updatedAt>from.updatedAt));el.hidden=!newer;if(newer&&EMBED&&d.status!=='approved'){el.hidden=true;syncBoard();return} // an approved cut stays as it is until he says
  if(newer)el.innerHTML='<span class="grow">The board has moved on: <b>v'+CUT.boardVer+'</b>'+(b.status==='approved'?' (approved)':'')+'. The cut was made from v'+(from?from.version:'?')+'.</span><button id="bbIn" class="primary">Bring it in</button><button id="bbNo">Not now</button>',$('#bbIn').onclick=syncBoard,$('#bbNo').onclick=()=>{el.hidden=true}}
/* the script may have changed along with the board: the cut goes to today's lines first, then the board's shots come in on the same lines */
async function syncBoard(){const raw=CUT.board,here=onThis();if(!raw||!CUT.doc)return;BD.doc=CUT.doc;try{await retime()}catch(e){if(e instanceof NewerPick)return;throw e}if(!here()||CUT.board!==raw||!CUT.doc||CUT.opening)return;CUT.rev++;const b=todays(JSON.parse(JSON.stringify(raw)));cutChange(()=>{const d=CUT.doc,old=new Map(d.shots.map(s=>[s.id,s]));if(Array.isArray(b.place))d.place=JSON.parse(JSON.stringify(b.place));
  // the board owns the picture (painting, frames, ease, timing, plate, which layers); the cut keeps what it added on top
  const BOARD_OWNS=['id','scene','painting','start','end','ease','cue','plate','hold','name','autoName','note'];
  d.shots=b.shots.filter(s=>(s.scene||1)===SH.si+1).map(s=>{const bs=JSON.parse(JSON.stringify(s));for(const k of ['n','at','length','move','cueText','flags'])delete bs[k];const o=old.get(s.id);
    const n=o?JSON.parse(JSON.stringify(o)):{trans:'cut'};for(const k of BOARD_OWNS)if(k in bs)n[k]=bs[k];else delete n[k];if(!n.trans)n.trans='cut';
    n.layers=(bs.layers||[]).filter(l=>!isLifePart(l.file)).map(l=>{const ol=o&&(o.layers||[]).find(z=>z.file===l.file);if(ol){const m=JSON.parse(JSON.stringify(ol));for(const k of ['file','depth','move'])if(k in l)m[k]=l[k];if(!('life' in ol)&&'life' in l)m.life=l.life;return lifeParts(m)}return lifeParts(l)});return n});
  const ids=new Set(d.shots.map(s=>s.id));d.texts=d.texts.filter(x=>x.place!=='painting'||ids.has(x.shot));d.fx.forEach(f=>{if(f.shot&&!ids.has(f.shot))f.shot=null});
  d.from={board:{file:CUT.boardFile,version:CUT.boardVer,status:b.status||'draft',updatedAt:b.updatedAt}}});$('#boardBar').hidden=true;retime().then(()=>{CUT.rev++;runQC();renderCut()});toast(EMBED?'The board\'s latest is in. Everything added here stayed.':'Brought in board v'+CUT.boardVer+'. Effects, lettering, keys and life stayed.',EMBED?2500:5000)}

/* review: approve, render, notes, versions */
const RV={msg:'',bad:false};
function renderReview(){const el=$('#rvBox');if(!el)return;const d=CUT.doc;if(!d){el.innerHTML='<div class="panel"><p class="lede">Open a short with a board first.</p></div>';return}
  const q=QC.last||runQC(),fix=q?q.items.filter(i=>i.level==='fix').length:0,look=q?q.items.length-fix:0,notes=d.notes||[],open=notes.filter(n=>!n.done).length;
  el.innerHTML='<div class="panel"><h2>'+esc(d.short)+' · cut v'+CUT.ver+'</h2><p class="lede">'+fmt(cutEnd())+' · '+T_().length+' shots · '+d.fx.length+' effects · '+d.texts.length+' lettering · captions '+(d.captions.on?'on':'off')+' · '+(SND.buf?(SND.scratch?'scratch sound (the read)':esc(SND.name)):'no sound')+'</p>'+
    '<div class="row"><span class="chip '+(fix?'warn':look?'est':'ok')+'">'+(fix?fix+' to fix':look?look+' to look at':'Passes the house check')+'</span><span class="chip'+(open?' warn':'')+'">'+(notes.length?open+' open note'+(open===1?'':'s')+' of '+notes.length:'No notes')+'</span><span class="chip'+(d.status==='approved'?' ok':'')+'">'+({draft:'Draft','for-author':'For the author',approved:'Approved'})[d.status]+(d.approved&&d.approved.at?' · '+new Date(d.approved.at).toLocaleDateString():'')+'</span></div></div>'+
    '<div class="panel"><h2>Render</h2><p class="lede">The film, drawn frame by frame at full size and encoded in Chrome. Keep this tab in front while it works.</p>'+
    '<div class="row"><button id="rvPub" class="primary">Render the film (1080 × 1920)</button><button id="rvRev">Quick review copy (half size)</button><button id="rvStill">Still of this frame</button><button id="rvStop" hidden>Stop</button></div>'+
    '<div class="row" style="margin-top:10px"><button id="rvSq" title="1080 × 1080, the middle of the picture, for feeds">Square version</button><button id="rvWide" title="1920 × 1080, the picture in the middle with itself blurred behind, for YouTube">Wide version</button><button id="rvCap" title="SRT and WebVTT for the platforms, LRC for the lyrics">Caption files</button>'+(SH.scenes.length>1?'<button id="rvReel" title="Every scene\'s cut, one after another, as one film">The whole short ('+SH.scenes.length+' scenes)</button>':'')+'<button id="rvLong" title="Each shot rendered with handles, plus timelines for DaVinci Resolve (FCPXML, OTIO, EDL)">Hand off to Resolve</button></div><p id="rvOut" class="hint'+(RV.bad?' lbad':'')+'" style="margin-top:12px">'+esc(RV.msg)+'</p>'+
    ((d.renders||[]).length?'<table class="rt"><tr><th>File</th><th>Length</th><th>Size</th><th>When</th><th>Check</th></tr>'+d.renders.slice().reverse().map(r=>'<tr><td>'+esc(r.file)+'</td><td>'+fmt(r.seconds)+'</td><td>'+(r.bytes/1048576).toFixed(1)+' MB</td><td>'+new Date(r.at).toLocaleString([],{dateStyle:'short',timeStyle:'short'})+'</td><td>'+(r.qcFix?r.qcFix+' to fix':'clean')+(r.dark&&r.dark.length?' · '+r.dark.length+' dark':'')+'</td></tr>').join('')+'</table>':'')+'</div>'+
    '<div class="panel"><h2>Notes</h2>'+(notes.length?'<ul class="nl">'+notes.map((n,i)=>'<li class="'+(n.done?'done':'')+'"><label><input type="checkbox" data-nd="'+i+'"'+(n.done?' checked':'')+'> <button class="linkish" data-nt="'+i+'">'+fmt(n.at)+'</button> '+esc(n.text||'voice note')+'</label>'+(n.reply?'<div class="reply">'+esc(n.replyBy||'')+': '+esc(n.reply)+'</div>':'')+'</li>').join('')+'</ul>':'<p class="hint">No notes yet. N on the Cut page pins one at the playhead.</p>')+'</div>'+
    '<div class="panel"><h2>Approval</h2><p class="lede">Approving locks this version: the next change starts the next one. Nothing goes to the Screening Room that isn\'t finished.</p><div class="row">'+
    (d.status!=='approved'?'<button id="rvFor">Mark for the author</button><button id="rvOk" class="primary">Approve v'+CUT.ver+'</button>':'<span class="ok">Approved'+(d.approved&&d.approved.words?': "'+esc(d.approved.words)+'"':'')+'</span>')+'</div></div>';
  $('#rvPub').onclick=()=>doRender('publish');$('#rvRev').onclick=()=>doRender('review');$('#rvSq').onclick=()=>doRender('square');$('#rvWide').onclick=()=>doRender('wide');$('#rvCap').onclick=()=>saveCaptionFiles();$('#rvLong').onclick=()=>doRender('handoff');{const rr=$('#rvReel');if(rr)rr.onclick=()=>doRender('reel')}$('#rvStill').onclick=()=>saveStill(PL.t);$('#rvStop').onclick=()=>{REND.stop=true};
  el.querySelectorAll('[data-nd]').forEach(b=>b.onchange=()=>cutChange(()=>{d.notes[+b.dataset.nd].done=b.checked},true));
  el.querySelectorAll('[data-nt]').forEach(b=>b.onclick=()=>{go('cut');seek(d.notes[+b.dataset.nt].at+0.001)});
  const f=$('#rvFor');if(f)f.onclick=()=>cutChange(()=>{d.status='for-author'},true);
  const ok=$('#rvOk');if(ok)ok.onclick=async()=>{const still=onThis(),w=await askText('Approve cut v'+CUT.ver,'Your words go in the file with the date. Leave it blank to approve without words.');if(w===null||!still())return;cutChange(()=>{const d=CUT.doc;d.status='approved';d.approved={at:new Date().toISOString(),words:w||''}});saveCut()}}
async function doRender(kind){const out=v=>{RV.msg=v;const o=$('#rvOut');if(o)o.textContent=v},bad=(v,b)=>{RV.bad=!!b;out(v);const o=$('#rvOut');if(o)o.classList.toggle('lbad',!!b)};
  const still=onThis();runQC();const fix=QC.last.items.filter(i=>i.level==='fix');if(fix.length&&kind!=='review'&&!await ask('The check has '+fix.length+' thing'+(fix.length>1?'s':'')+' to fix','First: '+fix[0].text+' Render anyway?','Render anyway'))return;if(!still())return;
  $('#rvStop').hidden=false;RV.bad=false;if(kind==='handoff')await handOffLong(bad);else if(kind==='reel')await renderReel(bad);else await renderFilm(kind,bad);const s=$('#rvStop');if(s)s.hidden=true;renderReview()}

/* keys */
const KEYS=[['Playing',[['Space','Play / stop'],['K','Stop'],['J  L','Back / ahead a second'],['← →','A frame'],['Shift ← →','A second'],['Home End','Start / end'],['F','Full screen']]],
  ['Cutting',[['S','Split the shot at the word under the playhead'],['[ ]','The shot before / after'],['Delete','Remove what\'s selected'],['Ctrl+Z','Undo'],['Ctrl+Shift+Z','Redo'],['Alt-drag','Place freely, off the words']]],
  ['Adding',[['T','Words on the screen'],['Shift+T','Lettering on the painting'],['E','Effects'],['N','A note at the playhead']]],
  ['Looking',[['G','Safe area'],['+ − 0','Timeline zoom / fit'],['?','This sheet']]]];
function keysSheet(){$('#ksCols').innerHTML=KEYS.map(([h,rows])=>'<div class="ks-g"><h4>'+h+'</h4>'+rows.map(([k,t])=>'<div><span>'+esc(t)+'</span><span>'+k.split('  ').map(x=>'<kbd>'+esc(x)+'</kbd>').join(' ')+'</span></div>').join('')+'</div>').join('');$('#keys').hidden=false}
function onKey(e){if(e.target.closest('input,textarea,select')&&e.key!=='Escape')return;if([...$$('.modal')].some(m=>!m.hidden)){if(e.key==='Escape'){$('#keys').hidden=true}return}
  if(REND.on)return;if(AB.mine&&e.key!==' '&&e.key!=='k'&&e.key!=='K')return;const k=e.key,c=e.ctrlKey||e.metaKey;if((!CUT.doc||CUT.opening)&&k!=='?')return; // nothing open, nothing to change
  if(c&&(k==='z'||k==='Z')){e.preventDefault();e.shiftKey?cutRedo():cutUndo();return}if(c&&k==='y'){e.preventDefault();cutRedo();return}if(c)return;
  if(document.body.dataset.page!=='cut'&&k!=='?')return;
  const T=T_(),i=shotIndexAt(PL.t);
  const map={' ':()=>play(),k:()=>stopPlay(),j:()=>seek(PL.t-1),l:()=>seek(PL.t+1),ArrowLeft:()=>e.shiftKey?seek(PL.t-1):step(-1),ArrowRight:()=>e.shiftKey?seek(PL.t+1):step(1),Home:()=>seek(0),End:()=>seek(cutEnd()),
    s:()=>splitCut(PL.t),'[':()=>{if(T[i-1]){seek(T[i-1].at+0.001);select('shot',T[i-1].s.id)}},']':()=>{if(T[i+1]){seek(T[i+1].at+0.001);select('shot',T[i+1].s.id)}},Delete:()=>removeSel(),Backspace:()=>removeSel(),
    t:()=>addText('screen'),T:()=>addText('painting'),e:()=>{CUT.tab='add';renderInsp()},n:()=>typeNote(),g:()=>{PL.safe=!PL.safe;pvDraw()},f:()=>full(),'+':()=>zoomTl(1.4),'=':()=>zoomTl(1.4),'-':()=>zoomTl(1/1.4),'0':()=>tlFit(),'?':()=>keysSheet()};
  const fn=map[k]||map[k.toLowerCase&&k.length===1&&!e.shiftKey?k.toLowerCase():k];if(fn){e.preventDefault();fn()}}
function full(){const b=$('#pvBox');if(document.fullscreenElement){document.exitFullscreen();return}b.requestFullscreen&&b.requestFullscreen().catch(()=>{})}
document.addEventListener('fullscreenchange',()=>{const cv=pvCanvas(),fs=!!document.fullscreenElement;cv.width=fs?1080:PVW||540;cv.height=fs?1920:(PVW||540)*16/9;pvDraw()});

/* the Lazarus switcher */
function appUrl(app){const id=SH.def?SH.def.id:'',q=id?'?short='+encodeURIComponent(id)+(SH.si?'&scene='+(SH.si+1):''):'';return app==='voice'?'../'+q+'#mix':app==='eye'?'../eye/'+q+'#finish':app==='board'?'../board/'+q:app==='progress'?'../progress/':'./'+q}
function switcherInit(){const b=$('#lzSw'),m=$('#lzMenu');b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden))};
  document.addEventListener('click',e=>{if(!m.hidden&&!e.target.closest('#brand')){m.hidden=true;b.setAttribute('aria-expanded','false')}});
  m.querySelectorAll('a').forEach(a=>a.onclick=async e=>{e.preventDefault();if(a.dataset.app==='slice'){m.hidden=true;return}if(CUT.dirty)await saveCut();location.href=appUrl(a.dataset.app)})}

/* watching the folders: proposals, a cut changed elsewhere, a newer board, a new mix */
async function poll(){if(REND.on||PL.on||OPENING.busy)return;if(LOCK.now)return lockRetry();if(!SH.def)return;const at=OPENING.n,gone=()=>at!==OPENING.n;try{
  await othersSaved(CUT,'cut',CUT_HANDS);if(gone())return;await checkProposals();if(gone())return;
  if(ART.cant&&!(await want(findArt(SH.def))).cant){await scanArt(true);VIDLIST=ART.items.filter(i=>isVid(i.path));await scanVids();CUT.rev++;renderCut(true)}
  // a newer board: looked at on the side, so the page never loses what it's showing while Drive answers
  if(F.titlesOk){const r=await readBoard(SH.def);if(gone()||PL.on||REND.on||AB.mine)return;if(r.state==='open'&&(r.ver!==CUT.boardVer||r.o.updatedAt!==(CUT.board&&CUT.board.updatedAt))){CUT.board=r.o;CUT.boardFile=r.name;CUT.boardVer=r.ver;boardNewer()}}
  const before=SND.mixes[0]&&SND.mixes[0].path;await findMixes();const now=SND.mixes[0]&&SND.mixes[0].path;if(now&&now!==before&&now!==SND.file){toast('A new mix came in from Voice Magic: '+SND.mixes[0].name+'. Pick it in Look & sound.',7000)}
}catch(e){}}

/* boot */
async function boot(){
  applyTheme();await idbOpen();$('#bTheme').onclick=()=>{cycleTheme();drawWave();pvDraw()};switcherInit();
  $$('#nav [data-page]').forEach(b=>b.onclick=()=>go(b.dataset.page));$('#bKeys').onclick=keysSheet;$('#keysX').onclick=()=>$('#keys').hidden=true;$('#bMenu').onclick=()=>document.body.classList.toggle('nav-open');
  $('#bPlay').onclick=()=>play();$('#bStart').onclick=()=>seek(0);$('#bBack').onclick=()=>step(-1);$('#bFwd').onclick=()=>step(1);$('#bSafe').onclick=()=>{PL.safe=!PL.safe;$('#bSafe').classList.toggle('on',PL.safe);pvDraw()};$('#bFull').onclick=full;$('#bStill').onclick=()=>saveStill(PL.t);
  $('#bFromPaint').onclick=startFromPaintings;$('#shortSel').onchange=e=>openShort(e.target.value);$('#sceneSel').onchange=e=>openShort(SH.def.id,+e.target.value);
  {const dr=$('#driveRoot');dr.value=driveRoot();dr.onchange=()=>{LS.set('driveRoot',dr.value.trim());toast('Saved.',1200)}}
  const pv=$('#pvSize');pv.value=LS.get('pvw',540);pv.onchange=()=>{LS.set('pvw',+pv.value);PVW=+pv.value;const cv=pvCanvas();cv.width=PVW;cv.height=PVW*16/9;pvDraw()};PVW=+pv.value;{const cv=pvCanvas();cv.width=PVW;cv.height=PVW*16/9}
  pvInit();tlInit();document.addEventListener('keydown',onKey);addEventListener('resize',()=>{if(CUT.doc)renderTl()});
  addEventListener('beforeunload',e=>{AB.end();CHAND.done();if(CUT.dirty)saveCut();if(REND.on||KEEPERS.size){e.preventDefault();e.returnValue=''}});
  LOCK.reopen=()=>openShort(SH.asked||SH.def.id,SH.si);LOCK.boot=boot2;
  await foldersLoad();go(LS.get('slicePage','cut')==='settings'?'settings':LS.get('slicePage','cut'));await boot2();setInterval(poll,4000)}
/* titles with no script in Voice Magic (a music video, say) still open if they have a board, a cut or lyrics */
async function moreTitles(){if(!F.titlesOk)return;try{for await(const [n,h] of F.titles.entries()){if(h.kind!=='directory'||/^(board-tests|cut-tests|_|\.)/.test(n)||SH.list.some(d=>d.titleId===n||d.id===n))continue;
    let ok=false;for await(const [m,x] of h.entries()){if((x.kind==='directory'&&(m==='board'||m==='cut'))||(x.kind==='file'&&/_lyrics\.json$/i.test(m))){ok=true;break}}
    if(ok)SH.list.push({id:n,titleId:n,title:n.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),note:'',group:'',order:999,status:'',body:''})}}catch(e){}}
async function boot2(){await loadShorts();await moreTitles();shortsSelect();const q=new URLSearchParams(location.search),ask=SH.asked||q.get('short')||LS.get('short',null),si=SH.def&&SH.def.id===ask?SH.si:(+q.get('scene')||1)-1,has=SH.list.some(d=>d.id===ask);
  if(!has&&ask&&SH.skipped.length&&!SH.cant)SH.cant={what:'titles',why:'file',name:SH.skipped[0]}; // the one he wants may be the one that won't open
  // a title with no script is only in the list once the Titles folder can be read: wait for that rather than open another
  if(!has&&ask&&!SH.cant&&F.titles&&!F.titlesOk)SH.cant={what:'titles',why:'permission'};
  if(!has&&ask&&EMBED&&!SH.cant&&SH.list.length)SH.cant={what:'titles',why:'noscript',name:ask};
  const opened=openShort(has||SH.cant||!SH.list.length?ask:SH.list[0].id,si);SH.asked=ask||SH.asked;await opened}
window.LZS={CUT,SH,textRect:pvTextRect,SND,PL,QC,PROP,T_,drawFrame,renderFilm,runQC,fxTime,cutEnd,openShort,select,addFx,addText,seek,play,stopPlay,cutChange,keepProposal,checkProposals,normCut,syncBoard,saveCut,TM,ART};
boot();
