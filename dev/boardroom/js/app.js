/* ---------- settings: the read ---------- */
const AUD=/\.(wav|mp3|m4a|aac|ogg|flac)$/i;
async function audioFiles(){const root=await titleDir(SH.def);const out=[];if(!root)return out;
  const walk=async(d,pre,depth)=>{for await(const [n,h] of d.entries()){if(n.startsWith('.'))continue;if(h.kind==='directory'){if(depth<4&&n!=='board')await walk(h,pre+n+'/',depth+1)}else if(AUD.test(n)){const f=await h.getFile();out.push({path:pre+n,size:f.size,mod:f.lastModified})}}};
  try{await walk(root,'',0)}catch(e){}out.sort((a,b)=>b.mod-a.mod);return out}
async function renderSettings(){
  foldersUi();$('#optCap').checked=!!(BD.doc&&BD.doc.captions);
  const box=$('#readBox');if(!SH.def){box.innerHTML='<p class="hint">Pick a short first.</p>';return}
  const ext=BD.doc&&BD.doc.read;
  if(TM.src==='booth'){const n=TM.lines.filter(l=>!l.sfx&&!l.note).length,w=TM.lines.filter(l=>!l.sfx&&!l.note&&!l.wordsEst&&!l.est).length;
    box.innerHTML='<p>This short\'s read comes from <b>Voice Magic</b> (scene '+(SH.si+1)+'): '+n+' lines, word timing on '+w+'. When the read changes there, the board re-times itself within a few seconds.</p>'+(w<n?'<p class="hint">For word timing on every line, open the short in Voice Magic and use Find word timing on the Mix page.</p>':'');return}
  box.innerHTML='<p class="hint">Looking for audio in 20 Titles\\'+esc(SH.def.titleId)+'…</p>';
  const files=await audioFiles();
  box.innerHTML=(TM.src==='none'?'<p>There\'s no read from Voice Magic for this short yet'+(files.length?'. You can use an audio file from the short\'s folder instead.':', and no audio in its folder. Until there is one, the timing is estimated from the script.')+'</p>':'<p>Using <b>'+esc(ext.file)+'</b> as the read. '+(ext.lines&&ext.lines.length?'Word timing found '+new Date(ext.sttAt||0).toLocaleDateString()+'.':'Its word timing is estimated until you find it.')+'</p>')+
    (files.length?'<div class="row"><select id="rdFile" style="max-width:520px">'+files.map(f=>'<option value="'+esc(f.path)+'"'+(ext&&ext.file===f.path?' selected':'')+'>'+esc(f.path)+'</option>').join('')+'</select><button id="rdUse">Use this read</button>'+(ext?'<button id="rdClear">Stop using it</button>':'')+'</div>':'')+
    (ext?'<div class="row" style="margin-top:14px"><button id="rdStt" class="primary">Find word timing</button><span class="hint">Uses ElevenLabs Speech to Text with the key saved in Voice Magic. It costs a few credits per minute of audio; the board says how many it used afterwards.</span></div>':'')+
    '<p class="hint" style="margin-top:14px">A read from Voice Magic always wins over a picked file.</p>';
  const u=$('#rdUse');if(u)u.onclick=()=>{const v=$('#rdFile').value;change(()=>{BD.doc.read={file:v,lines:null,sttAt:0}});loadTiming().then(()=>{renderAll();toast('Using '+v.split('/').pop()+' as the read. The words are placed by estimate until you find the word timing.',6000)})};
  const c=$('#rdClear');if(c)c.onclick=()=>{change(()=>{BD.doc.read=null});loadTiming().then(()=>renderAll())};
  const s=$('#rdStt');if(s)s.onclick=findWordTiming;
}
function xiKey(){try{return localStorage.getItem('mpbooth.xi')||''}catch(e){return''}}
async function xi(path,opt){const k=xiKey();if(!k)throw new Error('No ElevenLabs key yet. Paste it on the Voices page in Voice Magic.');const r=await fetch('https://api.elevenlabs.io'+path,{...(opt||{}),headers:{'xi-api-key':k}});if(!r.ok){let d=null;try{d=await r.json()}catch(e){}const det=d&&d.detail;throw Object.assign(new Error(typeof det==='string'?det:(det&&det.message)||'ElevenLabs answered '+r.status),{status:r.status})}return r}
async function credits(){try{const j=await(await xi('/v1/user/subscription')).json();return j.character_limit-j.character_count}catch(e){return null}}
const norm=w=>String(w).toLowerCase().replace(/[’']/g,'').replace(/[^a-z0-9]/g,'');
async function findWordTiming(){
  const ext=BD.doc.read;if(!ext||!ext.file)return;if(!xiKey())return toast('Paste your ElevenLabs key in Voice Magic first (Voices page).',6000);
  const root=await titleDir(SH.def),f=root&&await tryFile(root,ext.file);if(!f)return toast('Couldn\'t open '+ext.file+'.');
  const len=TM.buf?TM.buf.duration:0;
  if(!await ask('Find the word timing?','ElevenLabs Speech to Text listens to '+ext.file.split('/').pop()+(len?' ('+fmt(len)+')':'')+' and returns when each word is said. It uses a few credits from your ElevenLabs account. The board then lines every word up with the script.','Find it'))return;
  const b=$('#rdStt');b.disabled=true;b.textContent='Listening…';
  try{const before=await credits();let j=null,model='';
    for(const mid of ['scribe_v2','scribe_v1']){const fd=new FormData();fd.append('file',f,f.name);fd.append('model_id',mid);fd.append('timestamps_granularity','word');fd.append('tag_audio_events','false');fd.append('language_code','en');
      try{j=await(await xi('/v1/speech-to-text',{method:'POST',body:fd})).json();model=mid;break}catch(e){if((e.status===400||e.status===422)&&/model/i.test(e.message)&&mid==='scribe_v2')continue;throw e}}
    const heard=(j.words||[]).filter(w=>(w.type==='word'||w.type==null)&&norm(w.text)).map(w=>({n:norm(w.text),at:w.start,end:w.end}));
    const lines=alignToScript(heard),after=await credits(),used=before!=null&&after!=null&&before>=after?before-after:null;
    change(()=>{BD.doc.read={file:ext.file,lines,sttAt:Date.now(),model,credits:used}});
    await aiRow(model,ext.file,len,used);await loadTiming();renderAll();
    const got=lines.filter(l=>l.start!=null).length;toast('Word timing found for '+got+' of '+lines.length+' lines'+(used!=null?', '+used.toLocaleString()+' credits':'')+'. The shots moved onto their words.',8000);
  }catch(e){const perm=e.status===401||e.status===403;toast(perm?'Your ElevenLabs key isn\'t allowed to transcribe. In ElevenLabs: Developers, API keys, edit the key and turn on Speech to Text.':'Word timing didn\'t work: '+(e.message||e),10000)}
  b.disabled=false;b.textContent='Find word timing';
}
function alignToScript(heard){ // line the heard words up with the script's words (edit-distance alignment)
  const sc=[];for(const L of TM.lines){if(L.sfx||L.note)continue;splitWords(L.text).forEach((w,i)=>sc.push({line:L.line,i,word:w,n:norm(w)}))}
  const n=sc.length,m=heard.length,W=m+1,D=new Float32Array((n+1)*W),B=new Uint8Array((n+1)*W);
  for(let i=1;i<=n;i++){D[i*W]=-i;B[i*W]=1}for(let k=1;k<=m;k++){D[k]=-k*0.5;B[k]=2}
  for(let i=1;i<=n;i++)for(let k=1;k<=m;k++){const a=sc[i-1].n,b=heard[k-1].n,s=a===b?2:(a&&b&&(a.startsWith(b)||b.startsWith(a)))?1:-1;
    const d=D[(i-1)*W+k-1]+s,u=D[(i-1)*W+k]-1,l=D[i*W+k-1]-0.5;if(d>=u&&d>=l){D[i*W+k]=d;B[i*W+k]=0}else if(u>=l){D[i*W+k]=u;B[i*W+k]=1}else{D[i*W+k]=l;B[i*W+k]=2}}
  let i=n,k=m;const at=new Array(n).fill(null);
  while(i>0&&k>0){const b=B[i*W+k];if(b===0){if(sc[i-1].n===heard[k-1].n||sc[i-1].n.startsWith(heard[k-1].n)||heard[k-1].n.startsWith(sc[i-1].n))at[i-1]=heard[k-1];i--;k--}else if(b===1)i--;else k--}
  // words not heard take the time between their neighbours
  for(let q=0;q<n;q++)if(!at[q]){let p=q-1;while(p>=0&&!at[p])p--;let r=q+1;while(r<n&&!at[r])r++;const t0=p>=0?at[p].end:(r<n?Math.max(0,at[r].at-0.3*(r-q)):0),t1=r<n?at[r].at:t0+0.3*(q-p);const gap=r-p,k2=q-p;const a=t0+(t1-t0)*(k2-0.5)/gap;sc[q].fill={at:r3(Math.max(0,a-0.12)),end:r3(a+0.12)}}
  const out=[];for(const L of TM.lines){if(L.sfx||L.note)continue;const ws=sc.filter(x=>x.line===L.line).map(x=>{const h=at[sc.indexOf(x)];return h?{word:x.word,at:r3(h.at),end:r3(h.end)}:{word:x.word,at:x.fill.at,end:x.fill.end,guess:true}});
    out.push({line:L.line,start:ws.length?ws[0].at:null,end:ws.length?ws[ws.length-1].end:null,words:ws})}
  return out;
}
async function aiRow(model,file,secs,used){
  if(!F.titlesOk)return;try{const dir=await dirAt(F.titles,boardDirPath(SH.def),true);BD.dir=BD.dir||dir;let old='';try{old=await(await(await dir.getFileHandle('ai-log-rows.csv')).getFile()).text()}catch(e){}
    const d=new Date(),ds=d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate()),cell=v=>'"'+String(v).replace(/"/g,'""')+'"';
    const head=old?'':['Date','Tool','What went in','What came out','Saved where','Used in','Notes'].map(cell).join(',')+'\r\n';
    const row=[ds,'ElevenLabs Speech to Text ('+model+')','The read '+file+' ('+fmt(secs)+')','Word timing for the board',boardDirPath(SH.def).replace(/\//g,'\\')+'\\'+SH.def.titleId+'_board_v'+BD.ver+'.board.json',SH.def.title+' board',(used!=null?used.toLocaleString()+' credits (account before and after)':'credits not read')+'. Board Room Magic.'].map(cell).join(',')+'\r\n';
    const fh=await dir.getFileHandle('ai-log-rows.csv',{create:true}),w=await fh.createWritable();await w.write(old+head+row);await w.close()}catch(e){}
}

/* ---------- keys ---------- */
const KEYS=[['Play',[['Space','Play the animatic from the playhead, or stop'],['Enter','Play from the start of the selected shot'],['O','Loop the selected shot, on or off'],['J  L','Back and forward one shot'],['Home','To the start'],['F','The camera full screen'],['Esc','Close full screen']]],
  ['Shots',[['S','Split the shot on the word at the playhead'],['M','Merge with the next shot'],['Delete','Remove the shot'],['E','Next ease: smooth, hard start, hard land, even']]],
  ['Frames',[['1  2','Edit the start frame, edit the end frame'],['W','Frame the whole painting (wide)'],['Arrows','Nudge the frame (Shift: more)'],['+  −','Bigger or smaller frame (closer or wider)'],['Double-click','Frame the whole painting'],['Wheel','Size the frame over the painting']]],
  ['Everywhere',[['N','Speak a note on the shot on screen (again to pin it)'],['Shift+N','Type a note on the shot'],['C','Captions on the camera, on or off'],['K','Keep a board proposal from Claude or GPT'],['Ctrl+Z','Undo (Ctrl+Shift+Z: redo)'],['?','This sheet']]]];
function keysSheet(){if(!$('#keys').hidden){$('#keys').hidden=true;return}$('#ksCols').innerHTML=KEYS.map(([g,ks])=>'<div class="ks-g"><h4>'+g+'</h4>'+ks.map(([k,d])=>'<div><span>'+esc(d)+'</span><span>'+k.split('  ').map(x=>'<kbd>'+esc(x)+'</kbd>').join(' ')+'</span></div>').join('')+'</div>').join('');$('#keys').hidden=false}
function onKey(e){
  if(!$('#modal').hidden||document.querySelector('.modal:not(#modal):not(#keys)'))return;if(!$('#keys').hidden){if(e.key==='Escape'||e.key==='?'){$('#keys').hidden=true;e.preventDefault()}return}
  const ae=document.activeElement,tag=ae&&ae.tagName;if((tag==='INPUT'&&!/^(checkbox|range)$/.test(ae.type))||tag==='TEXTAREA'||tag==='SELECT')return;
  const k=e.key,ctrl=e.ctrlKey||e.metaKey;
  if(k==='?'){e.preventDefault();return keysSheet()}
  if(ctrl&&(k==='z'||k==='Z')){e.preventDefault();return e.shiftKey?redo():undo()}
  if(ctrl&&(k==='y'||k==='Y')){e.preventDefault();return redo()}
  if(ctrl||e.altKey)return;
  if(k==='Escape'){if(FSV.on)FSV.close();return}
  if(!BD.doc)return;
  const board=curPage()==='board';
  if(k===' '){e.preventDefault();if(tag==='BUTTON')ae.blur();PL.play();return}
  if(k==='f'||k==='F'){e.preventDefault();FSV.open();return}
  if(k==='c'||k==='C'){change(()=>{BD.doc.captions=!BD.doc.captions},true);toast('Captions '+(BD.doc.captions?'on':'off')+'.',1300);return}
  if(k==='Home'){e.preventDefault();PL.seek(0);return}
  if(k==='o'||k==='O'){toggleLoop();return}
  if(k==='n'||k==='N'){e.preventDefault();if(e.shiftKey)typeNote();else voiceNote();return}
  if(k==='Enter'){e.preventDefault();playFromShot();return}
  if((k==='k'||k==='K')&&PROP.cur){keepProposal();return}
  if(k==='j'||k==='J'){selectShot(BD.sel-1);return}
  if(k==='l'||k==='L'){selectShot(BD.sel+1);return}
  if(!board)return;
  if(k==='s'||k==='S'){e.preventDefault();splitAt(PL.t);return}
  if(k==='m'||k==='M'){mergeNext();return}
  if(k==='Delete'||k==='Backspace'){e.preventDefault();removeShot();return}
  if(k==='e'||k==='E'){cycleEase();return}
  if(k==='w'||k==='W'){shotSize(1);return}
  if(k==='1'){BD.edit='start';renderInsp();ED.draw();return}
  if(k==='2'){BD.edit='end';renderInsp();ED.draw();return}
  const m=e.shiftKey?6:1;
  if(k==='ArrowLeft'){e.preventDefault();ED.nudge(-m,0);return}if(k==='ArrowRight'){e.preventDefault();ED.nudge(m,0);return}
  if(k==='ArrowUp'){e.preventDefault();ED.nudge(0,-m);return}if(k==='ArrowDown'){e.preventDefault();ED.nudge(0,m);return}
  if(k==='+'||k==='='){ED.nudge(0,0,0.95);return}if(k==='-'||k==='_'){ED.nudge(0,0,1/0.95);return}
}

function toggleLoop(){PL.loopShot=!PL.loopShot;$('#bLoop').classList.toggle('on',PL.loopShot);$('#bLoop').textContent=PL.loopShot?'Looping this shot':'Loop this shot';if(PL.loopShot){const x=selShot();if(x){if(PL.on)PL.stop();PL.t=x.at;PL.play()}}else CAM.draw()}
function playFromShot(){const x=selShot();if(!x)return;if(PL.on)PL.stop();PL.t=x.at;PL.play()}

/* ---------- proposals: Claude or GPT writes <short>_board.from-<who>-vN.json beside the board ---------- */
const PROP={cur:null,seen:{}};
async function checkProposals(){
  if(!BD.dir||!BD.doc)return;const pre=SH.def.titleId+'_board.from-';let best=null;
  try{for await(const [name,h] of BD.dir.entries()){if(h.kind!=='file'||!name.startsWith(pre)||!/\.json$/i.test(name))continue;const f=await h.getFile();if(!best||f.lastModified>best.f.lastModified)best={name,f}}}catch(e){return}
  if(!best)return;const key=best.name+'@'+best.f.lastModified;const done=BD.doc.proposals||{};if(done[key]||PROP.seen[key])return;
  let o;try{o=JSON.parse(await best.f.text())}catch(e){PROP.seen[key]=1;toast(best.name+' isn\'t valid JSON, so the board left it alone.',7000);return}
  const shots=normShots(o.shots);if(!shots.length){PROP.seen[key]=1;return}
  PROP.cur={key,name:best.name,o,shots,who:o.updatedBy||best.name.slice(pre.length).replace(/-v\d+\.json$/i,'').replace(/\.json$/i,'')};showProposal();
}
function normShots(arr){if(!Array.isArray(arr))return[];const num=v=>isFinite(+v)?+v:null,fr=f=>f&&num(f.x)!=null&&num(f.y)!=null&&num(f.w)>0?{x:r3(+f.x),y:r3(+f.y),w:r3(+f.w),h:r3(+f.w/AR)}:null;
  return arr.filter(s=>s&&typeof s==='object').map(s=>{const st=fr(s.start),en=fr(s.end)||st;const c=s.cue||{};return{id:typeof s.id==='string'&&s.id?s.id.slice(0,40):uid(),scene:+s.scene||SH.si+1,painting:typeof s.painting==='string'?s.painting.replace(/\\/g,'/'):null,start:st,end:en,ease:['smooth','in','out','linear'].includes(s.ease)?s.ease:'smooth',cue:Object.assign({line:Math.max(1,Math.round(+c.line||1)),word:+c.word>0?Math.round(+c.word):1,offset:num(c.offset)||0},c.t!=null&&isFinite(+c.t)&&+c.t>=0?{t:r3(+c.t)}:{}),autoName:!(typeof s.name==='string'&&s.name&&s.autoName===false),name:typeof s.name==='string'?s.name.slice(0,60):'',hold:!!s.hold,note:typeof s.note==='string'?s.note.slice(0,600):''}}).filter(s=>s.start)}
function showProposal(){const p=PROP.cur,el=$('#prop');if(!p){el.hidden=true;return}el.hidden=false;
  el.innerHTML='<span><b>A board from '+esc(p.who)+'</b> · '+esc(p.name)+' · '+p.shots.length+' shots'+(p.o.note?' · '+esc(String(p.o.note).slice(0,160)):'')+'</span><span class="grow"></span><button id="pKeep" class="primary" title="Use it (K). Ctrl+Z puts yours back.">Keep it</button><button id="pDrop">Throw it out</button>';
  $('#pKeep').onclick=keepProposal;$('#pDrop').onclick=dropProposal}
function keepProposal(){const p=PROP.cur;if(!p)return;change(()=>{BD.doc.shots=BD.doc.shots.filter(s=>(s.scene||1)!==SH.si+1).concat(p.shots);if(TM.picture)for(const s of p.shots)if(s.cue.t==null)s.cue.t=r3(cueTime(s.cue).t);
    if(Array.isArray(p.o.notes))for(const x of p.o.notes){const n=(BD.doc.notes||[]).find(m=>m&&x&&m.id===x.id);if(n){if(typeof x.reply==='string')n.reply=x.reply.slice(0,800),n.replyBy=typeof x.replyBy==='string'?x.replyBy.slice(0,40):p.who;if(typeof x.done==='boolean')n.done=x.done}}if(p.o.kinds&&typeof p.o.kinds==='object')BD.doc.kinds={...(BD.doc.kinds||{}),...p.o.kinds};
    {const pl=Array.isArray(p.o.place)?p.o.place.filter(x=>x&&isFinite(+x.line)&&isFinite(+x.start)&&isFinite(+x.end)&&(+x.scene||1)===SH.si+1).map(x=>({scene:SH.si+1,line:+x.line,start:r3(+x.start),end:r3(Math.max(+x.start,+x.end))})):[];if(pl.length)BD.doc.place=(BD.doc.place||[]).filter(x=>(x.scene||1)!==SH.si+1).concat(pl)}(BD.doc.proposals||(BD.doc.proposals={}))[p.key]='kept'});BD.sel=0;PROP.cur=null;showProposal();renderAll();loadTiming().then(()=>renderAll());toast('Kept the board from '+p.who+'. Ctrl+Z puts yours back.',6000)}
function dropProposal(){const p=PROP.cur;if(!p)return;change(()=>{(BD.doc.proposals||(BD.doc.proposals={}))[p.key]='thrown out'},true);PROP.cur=null;showProposal();toast('Threw out '+p.name+'. The file stays in the folder.',4000)}

/* ---------- the Lazarus switcher ---------- */
function appUrl(app){const id=SH.def?SH.def.id:'',q=id?'?short='+encodeURIComponent(id)+'&scene='+(SH.si+1):'';return app==='voice'?'../'+q+'#mix':app==='progress'?'../progress/':app==='eye'?'../eye/'+q+'#board':app==='slice'?'../slice/'+(id?'?short='+encodeURIComponent(id):''):'./'+q+'#board'}
function switcherInit(){const b=$('#lzSw'),m=$('#lzMenu');b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden))};
  document.addEventListener('click',e=>{if(!m.hidden&&!e.target.closest('#brand')){m.hidden=true;b.setAttribute('aria-expanded','false')}});
  m.querySelectorAll('a').forEach(a=>a.onclick=async e=>{e.preventDefault();if(a.dataset.app==='board'){m.hidden=true;return}if(BD.dirty)await saveBoard();location.href=appUrl(a.dataset.app)})}

/* ---------- opening a short ---------- */
async function openShort(id,scene){
  if(PL.on)PL.stop();if(BD.dirty)await saveBoard();
  const def=SH.list.find(d=>d.id===id)||SH.list[0];if(!def){SH.def=null;renderAll();return}
  SH.def=def;SH.scenes=parseScript(def.body);SH.si=clamp((scene||1)-1,0,SH.scenes.length-1);LS.set('short',def.id);$('#shortSel').value=def.id;
  ED.path='';ED.bmp=null;PL.t=0;
  const had=await loadBoard();
  await Promise.all([scanArt(true),loadTiming()]);
  if(!had){BD.doc=newDoc(def);await seedShots();BD.dirty=false}
  else if(BD.doc.shots.length&&BD.doc.shots.every(s=>!s.painting)&&ART.items.some(i=>i.kind==='painting')){ // the art has landed since the first board
    const paint=ART.items.find(i=>i.kind==='painting'),bm=await picBitmap(paint.path),pw=bm?bm.width:1080,ph=bm?bm.height:1920;
    change(()=>{for(const s of BD.doc.shots){const w=wideFrame(pw,ph);s.painting=paint.path;s.start=w;s.end=scaled(w,0.88,pw,ph)}},true);
    setTimeout(()=>toast('The art is here: every shot is on '+paint.name+' for now. Pick a painting per shot above, or on the Art page.',8000),400)}
  // picture leads: a board that has no line places yet takes the timing it has now, and keeps it
  if(BD.doc&&!placesHere().length&&freezePlace()){await loadTiming();if(had){touched()}}
  const ss=$('#sceneSel');ss.hidden=SH.scenes.length<2;ss.innerHTML=SH.scenes.map((p,i)=>'<option value="'+(i+1)+'"'+(i===SH.si?' selected':'')+'>'+esc(p.title)+'</option>').join('');
  PROP.cur=null;showProposal();checkProposals();
  TL.fit=true;try{history.replaceState(null,'',location.pathname+'?short='+encodeURIComponent(def.id)+'&scene='+(SH.si+1)+'#'+curPage())}catch(e){}
  renderAll();
  if(!had)toast(ART.items.length?'A first board: one shot per line on the newest painting, each a gentle push in. Change anything; it saves as you go.':'A first board, one shot per line. There\'s no art for '+def.title+' in 20 Titles yet: the shots get paintings when GPT\'s land.',8000);
}
async function boot2(){
  await loadShorts();shortsSelect();
  const q=new URLSearchParams(location.search),want=q.get('short')||LS.get('short',null),sc=+q.get('scene')||1;
  const first=SH.list.find(d=>d.status==='working')||SH.list[0];
  await openShort(SH.list.some(d=>d.id===want)?want:first&&first.id,sc);
}
async function poll(){
  if(document.hidden||!SH.def||PL.on)return;checkProposals();if(!F.recOk)return;
  const pf=await tryFile(F.rec,planPath(SH.si)),rf=await tryFile(F.rec,readPath(SH.si));
  const pm=pf?pf.lastModified:0,rm=rf?rf.lastModified:0;
  if(pm!==TM.planMod||rm!==TM.readMod){const before=TM.src;await loadTiming();renderAll(curPage()!=='board');if(TM.src==='booth')toast(TM.picture?(before==='booth'?'The read changed in Voice Magic. The shots stay on the picture. A line in red missed its place.':'The read from Voice Magic is here. The shots stay on the picture; a line in red missed its place.'):(before==='booth'?'The read changed in Voice Magic. Every shot stayed on its word.':'The read from Voice Magic is here. The shots moved onto its words.'),6000)}
}
async function boot(){
  applyTheme();switcherInit();ED.init();TL.init();
  $('#nav').addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)go(b.dataset.page)});
  $('#bKeys').onclick=keysSheet;$('#keysX').onclick=()=>$('#keys').hidden=true;
  $('#bMenu').onclick=()=>document.body.classList.toggle('navopen');
  $('#bTheme').onclick=cycleTheme;$('#bPlay').onclick=()=>PL.play();$('#bFull').onclick=()=>FSV.open();$('#bPrint').onclick=()=>print();
  $('#shortSel').onchange=e=>openShort(e.target.value,1);$('#sceneSel').onchange=e=>openShort(SH.def.id,+e.target.value);
  $('#bLoop').onclick=toggleLoop;$('#bNote').onclick=e=>e.shiftKey?typeNote():voiceNote();$('#bFromShot').onclick=playFromShot;
  $('#optCap').onchange=e=>{if(BD.doc)change(()=>{BD.doc.captions=e.target.checked},true)};
  $('#artQ').oninput=e=>{AV.q=e.target.value;AV.n=60;renderArt()};
  $('#artKind').onclick=e=>{const b=e.target.closest('button[data-k]');if(!b)return;AV.kind=b.dataset.k;$$('#artKind button').forEach(x=>x.classList.toggle('on',x===b));renderArt()};
  $('#artMore').onclick=()=>{AV.n+=60;renderArt()};$('#bRescan').onclick=async()=>{await scanArt(true);renderAll()};
  addEventListener('keydown',onKey);
  addEventListener('beforeunload',e=>{if(BD.dirty){saveBoard();e.preventDefault();e.returnValue=''}});
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&FSV.on)FSV.close()});
  const h=location.hash.slice(1);document.body.dataset.page=PAGES[h]?h:LS.get('page','board');go(curPage());
  await idbOpen();await foldersLoad();
  if(!F.rec||!F.titles){go('settings');$('#saved').textContent='Choose the folders to start.'}
  await boot2();
  setInterval(poll,4000);
  window.LZB={PROP,checkProposals,keepProposal,SH,BD,TM,ART,PL,timed,cueTime,anchorAt,openShort,saveBoard,fileObj,go,selectShot,splitAt,mergeNext,F};
}
boot();
