/* ---------- Lazarus Progress: every short, where it stands, who it's waiting on ----------
   Read-only: it looks through the Recordings and Titles folders and never moves or changes anything.
   The one thing it writes, when asked, is PROGRESS.md in the Titles folder for the Hub and GPT to read. */
const STAGES=[
  ['script','Script','The Note as a script in Voice Magic'],
  ['order','Order','The order to GPT'],
  ['art','Art','GPT\'s paintings, plates and layers'],
  ['board','Board','Board Room Magic: the camera on the read'],
  ['read','Read','The author\'s read, recorded in Voice Magic'],
  ['mix','Mix','The sound, handed off from Voice Magic'],
  ['cut','Cut','Slice Magic: effects, lettering, life'],
  ['film','Film','Rendered, approved, ready for the Screening Room']];
const PG={rows:[],busy:false,filter:LS.get('pgFilter','active'),open:null,at:0};
const ago=ms=>{if(!ms)return'';const s=(Date.now()-ms)/1000;if(s<90)return'just now';if(s<3600)return Math.round(s/60)+' min ago';if(s<86400)return Math.round(s/3600)+' h ago';const d=Math.round(s/86400);return d===1?'yesterday':d+' days ago'};
async function listDir(root,path){try{const d=await dirAt(root,path),out=[];for await(const [n,h] of d.entries()){if(n==='desktop.ini'||n.startsWith('.'))continue;let mod=0,size=0;if(h.kind==='file'){try{const f=await h.getFile();mod=f.lastModified;size=f.size}catch(e){}}out.push({n,h,dir:h.kind==='directory',mod,size})}return out}catch(e){return null}}
async function readJson(h){try{return JSON.parse(await(await h.getFile()).text())}catch(e){return null}}
async function scanTitle(id,script){
  const r={id,title:script?script.title:id.replace(/-/g,' ').replace(/\b\w/g,c=>c.toUpperCase()),script,st:{},last:0,files:{}},bump=m=>{if(m>r.last)r.last=m},S=(k,state,text,extra)=>{r.st[k]={state,text,...(extra||{})}};
  // script and the read
  if(script){S('script',script.status==='done'?'done':'done','Script in Voice Magic'+(script.status?' · '+script.status:''),{mod:script.mod});bump(script.mod)}else S('script','none','No script in Voice Magic');
  let takes=0,read=null;if(F.recOk){const tk=await listDir(F.rec,id+'/takes');if(tk){takes=tk.filter(f=>/\.wav$/i.test(f.n)).length;tk.forEach(f=>bump(f.mod))}const mx=await listDir(F.rec,id+'/mix');if(mx){read=mx.find(f=>/^scene-01\.read\.wav$/i.test(f.n));if(read)bump(read.mod)}}
  S('read',read?'done':takes?'work':'none',read?'Read recorded'+(takes?' · '+takes+' takes':''):takes?takes+' takes, no read yet':'Not recorded',{mod:read&&read.mod});
  // the title folder
  const top=F.titlesOk?await listDir(F.titles,id):null;r.hasTitle=!!top;
  if(top){top.forEach(f=>bump(f.mod));const order=top.find(f=>/_order\.md$|gpt-brief.*\.md$/i.test(f.n));S('order',order?'done':'none',order?order.n:'No order yet',{mod:order&&order.mod});
    const review=top.find(f=>/_review\.md$/i.test(f.n));if(review){r.review={name:review.n,mod:review.mod};try{const t=await(await review.h.getFile()).text(),m=t.match(/## Hub[^\n]*\n([\s\S]*)$/);r.reviewTail=t.slice(-400)}catch(e){}}
    // art: anything GPT delivered, anywhere but board, cut and sound
    let pics=0,plates=0,layers=0,vids=0,zips=0,amod=0;const walk=async(path,depth)=>{const ls=await listDir(F.titles,path);if(!ls)return;for(const f of ls){if(f.dir){if(depth<3&&!['board','cut','sound','board-tests','cut-tests'].includes(f.n))await walk(path+'/'+f.n,depth+1);continue}
        if(/\.(png|jpe?g|webp)$/i.test(f.n)){if(/_plate/i.test(f.n))plates++;else if(/_layer[-_]/i.test(f.n))layers++;else pics++;amod=Math.max(amod,f.mod)}else if(/\.(mp4|mov|webm)$/i.test(f.n)){vids++;amod=Math.max(amod,f.mod)}else if(/\.zip$/i.test(f.n)){zips++;amod=Math.max(amod,f.mod)}}};
    await walk(id,0);const any=pics+plates+layers+vids+zips;bump(amod);
    S('art',any?(plates||layers?'done':'work'):'none',any?[pics&&pics+' painting'+(pics>1?'s':''),plates&&plates+' plate'+(plates>1?'s':''),layers&&layers+' layer'+(layers>1?'s':''),zips&&zips+' zip'+(zips>1?'s':''),vids&&vids+' video'+(vids>1?'s':'')].filter(Boolean).join(' · ')+(plates||layers?'':' · no plates or layers yet'):'No art yet',{mod:amod});
    // the board
    const bd=await listDir(F.titles,id+'/board');let bv=null,bprop=[];if(bd){for(const f of bd){const m=f.n.match(/_board_v(\d+)\.board\.json$/);if(m&&(!bv||+m[1]>bv.v))bv={v:+m[1],f};if(/_board\.from-[a-z0-9]+-v\d+\.json$/i.test(f.n))bprop.push(f);bump(f.mod)}}
    if(bv){const o=await readJson(bv.f.h)||{},done=o.proposals||{},pend=bprop.filter(f=>!Object.keys(done).some(k=>k.startsWith(f.n+'@'))),open=(o.notes||[]).filter(n=>!n.done).length;
      S('board',o.status==='approved'?'done':'work','v'+bv.v+' · '+({draft:'draft','for-author':'for the author',approved:'approved'})[o.status||'draft']+' · '+(o.shots||[]).length+' shots'+(open?' · '+open+' open note'+(open>1?'s':''):'')+(pend.length?' · '+pend.length+' proposal'+(pend.length>1?'s':'')+' waiting':''),{mod:bv.f.mod,status:o.status,pending:pend.length,open})}
    else if(bprop.length)S('board','work',bprop.length+' proposal'+(bprop.length>1?'s':'')+', not opened in Board Room yet',{pending:bprop.length});else S('board','none','No board yet');
    // the mix
    const sd=await listDir(F.titles,id+'/sound');const mixes=(sd||[]).filter(f=>f.dir&&/_mix_v\d+$/i.test(f.n));if(mixes.length){mixes.sort((a,b)=>b.n.localeCompare(a.n));S('mix','done',mixes[0].n+(mixes.length>1?' · '+mixes.length+' hand-offs':''))}else S('mix','none','No mix handed off');
    // the cut and the film
    const cd=await listDir(F.titles,id+'/cut');let cv=null,cprop=[];if(cd){for(const f of cd){const m=f.n.match(/_cut_v(\d+)\.cut\.json$/);if(m&&(!cv||+m[1]>cv.v))cv={v:+m[1],f};if(/_cut\.from-[a-z0-9]+-v\d+\.json$/i.test(f.n))cprop.push(f);bump(f.mod)}}
    if(cv){const o=await readJson(cv.f.h)||{},done=o.proposals||{},pend=cprop.filter(f=>!Object.keys(done).some(k=>k.startsWith(f.n+'@'))),open=(o.notes||[]).filter(n=>!n.done).length,ren=(o.renders||[]).filter(x=>x.kind==='publish'),qc=o.qc||null;
      S('cut',o.status==='approved'?'done':'work','v'+cv.v+' · '+({draft:'draft','for-author':'for the author',approved:'approved'})[o.status||'draft']+' · '+(o.fx||[]).length+' effects · '+(o.texts||[]).length+' lettering'+(qc&&qc.problems?' · '+qc.problems+' to fix':'')+(open?' · '+open+' open note'+(open>1?'s':''):'')+(pend.length?' · '+pend.length+' proposal'+(pend.length>1?'s':'')+' waiting':''),{mod:cv.f.mod,status:o.status,pending:pend.length,open});
      S('film',o.status==='approved'&&ren.length?'done':ren.length?'work':'none',ren.length?ren.length+' render'+(ren.length>1?'s':'')+' · last '+ren[ren.length-1].file:'Not rendered')}
    else{S('cut','none','No cut yet');S('film',script&&script.status==='done'?'done':'none',script&&script.status==='done'?'Finished (before Slice Magic)':'Not rendered')}}
  else{for(const k of ['order','art','board','mix','cut','film'])S(k,'none','No folder in 20 Titles');if(script&&script.status==='done')S('film','done','Finished')}
  // made before the Lazarus apps: GPT's or the Editor's videos, but no board or cut here
  r.legacy=r.hasTitle&&r.st.board.state==='none'&&r.st.cut.state==='none'&&(vidsOf(r)>0||!script);
  if(r.legacy){for(const k of ['board','read','mix','cut','film'])if(r.st[k].state==='none')r.st[k]={state:'na',text:'Made outside the Lazarus apps'}}
  r.wait=waitingOn(r);return r}
const vidsOf=r=>{const m=(r.st.art&&r.st.art.text||'').match(/(\d+) video/);return m?+m[1]:0};
/* who it's waiting on: the first thing not done, in the studio's order */
function waitingOn(r){const s=k=>r.st[k]&&r.st[k].state,d=k=>s(k)==='done';
  if(d('film'))return{who:'',what:'Finished'};
  if(r.legacy)return{who:'',what:'Made outside the Lazarus apps'+(r.review?': its review file says where it stands ('+ago(r.review.mod)+')':'')};
  if(!d('script'))return{who:'Author',what:'Load the Note into Voice Magic'};
  if(!d('order'))return{who:'Hub',what:'Send the order to GPT'};
  if(s('art')==='none')return{who:'GPT',what:'Paint the set'};
  if(s('board')==='none')return{who:'Hub',what:'Lay GPT\'s shot list into Board Room'};
  if(r.st.board.pending)return{who:'Author',what:'Look at '+r.st.board.pending+' board proposal'+(r.st.board.pending>1?'s':'')};
  if(!d('board'))return{who:'Author',what:r.st.board.status==='for-author'?'Approve the board':'Work the board'+(r.st.board.open?' ('+r.st.board.open+' open notes)':'')};
  if(s('art')!=='done')return{who:'GPT',what:'Plates and layers for the approved paintings'};
  if(!d('read'))return{who:'Author',what:'Record the read'};
  if(!d('mix'))return{who:'Author',what:'Mix and hand off from Voice Magic'};
  if(s('cut')==='none')return{who:'Hub',what:'Build the cut in Slice Magic'};
  if(r.st.cut.pending)return{who:'Author',what:'Look at '+r.st.cut.pending+' cut proposal'+(r.st.cut.pending>1?'s':'')};
  if(!d('cut'))return{who:'Author',what:r.st.cut.status==='for-author'?'Approve the cut':'Work the cut'+(r.st.cut.open?' ('+r.st.cut.open+' open notes)':'')};
  return{who:'Hub',what:'Render the film and send it to the Screening Room'}}
async function scanAll(){if(PG.busy)return;PG.busy=true;$('#pgState').textContent='Looking through the folders…';
  try{const scripts=new Map();if(F.recOk){const ls=await listDir(F.rec,'scripts');for(const f of ls||[]){if(f.dir||!/\.md$/i.test(f.n)||/^readme/i.test(f.n))continue;try{const {fm}=frontMatter(await(await f.h.getFile()).text()),id=(fm.titleId||fm.id||f.n.replace(/\.md$/i,'')).trim();scripts.set(id,{title:fm.title||id,status:(fm.status||'').toLowerCase(),group:fm.group||'',order:+fm.order||999,mod:f.mod,id:fm.id||id})}catch(e){}}}
    const ids=new Set(scripts.keys());if(F.titlesOk){const ls=await listDir(F.titles,'');for(const f of ls||[])if(f.dir&&!/^(board-tests|cut-tests|_)/.test(f.n))ids.add(f.n)}
    const rows=[];for(const id of ids)rows.push(await scanTitle(id,scripts.get(id)));
    rows.sort((a,b)=>(b.last||0)-(a.last||0));PG.rows=rows;PG.at=Date.now()}finally{PG.busy=false}
  render()}
function isActive(r){if(r.wait.what==='Finished')return false;const days=(Date.now()-(r.last||0))/86400000;return r.script||days<21}
function render(){const el=$('#pgGrid');if(!el)return;const rows=PG.rows.filter(r=>PG.filter==='all'?true:PG.filter==='done'?r.wait.what==='Finished':isActive(r));
  $('#pgState').textContent=PG.at?PG.rows.length+' titles · looked '+ago(PG.at):'';
  $$('#pgFilter button').forEach(b=>b.classList.toggle('on',b.dataset.f===PG.filter));
  const mine=rows.filter(r=>r.wait.who==='Author').length;$('#pgMine').textContent=mine?mine+' waiting on you':'Nothing waiting on you';
  el.innerHTML='<div class="pg-h"><span>Title</span>'+STAGES.map(s=>'<span title="'+esc(s[2])+'">'+s[1]+'</span>').join('')+'<span>Waiting on</span></div>'+
    rows.map(r=>'<div class="pg-r'+(PG.open===r.id?' open':'')+'" data-id="'+esc(r.id)+'"><button class="pg-t" data-open="'+esc(r.id)+'"><b>'+esc(r.title)+'</b><small>'+esc(r.script&&r.script.group||'')+(r.last?' · '+ago(r.last):'')+'</small></button>'+
      STAGES.map(([k])=>{const s=r.st[k]||{state:'none',text:''};return'<span class="pg-c '+s.state+'" title="'+esc(s.text)+'"><i></i></span>'}).join('')+
      '<span class="pg-w">'+(r.wait.who?'<b class="who '+esc(r.wait.who.toLowerCase())+'">'+esc(r.wait.who)+'</b> ':'')+esc(r.wait.what)+'</span>'+
      (PG.open===r.id?'<div class="pg-d">'+STAGES.map(([k,t])=>{const s=r.st[k];return'<div><b>'+t+'</b><span class="'+(s?s.state:'none')+'">'+esc(s?s.text:'')+(s&&s.mod?' · '+ago(s.mod):'')+'</span></div>'}).join('')+
        '<div class="row" style="margin-top:12px"><a class="btn" href="'+appUrl('voice',r)+'">Voice Magic</a><a class="btn" href="'+appUrl('board',r)+'">Board Room</a><a class="btn" href="'+appUrl('slice',r)+'">Slice Magic</a></div></div>':'')+'</div>').join('');
  el.querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{PG.open=PG.open===b.dataset.open?null:b.dataset.open;render()})}
function appUrl(app,r){const id=r.script&&r.script.id||r.id,q='?short='+encodeURIComponent(id);return app==='voice'?'../'+q+'#mix':app==='board'?'../board/'+q:'../slice/'+q}
/* PROGRESS.md: the board as text, for the Hub's sweep and for GPT */
function progressMd(){const L=['# Progress','','Written '+new Date().toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+' by Lazarus Progress. It reads the Recordings and Titles folders; it changes nothing.','','| Title | '+STAGES.map(s=>s[1]).join(' | ')+' | Waiting on |','|---|'+STAGES.map(()=>'---').join('|')+'|---|'];
  const mark={done:'✓',work:'…',none:'·',na:'—'};for(const r of PG.rows)L.push('| '+r.title+' | '+STAGES.map(([k])=>mark[(r.st[k]||{}).state||'none']).join(' | ')+' | '+(r.wait.who?r.wait.who+': ':'')+r.wait.what+' |');
  L.push('','## Detail','');for(const r of PG.rows.filter(isActive)){L.push('### '+r.title,'');for(const [k,t] of STAGES){const s=r.st[k];if(s)L.push('- '+t+': '+s.text)}L.push('')}return L.join('\n')}
async function saveMd(){if(!F.titlesOk)return toast('Choose the Titles folder first.');try{await writeAt(F.titles,'PROGRESS.md',progressMd());toast('Saved PROGRESS.md in the Titles folder.',4000)}catch(e){toast('Couldn\'t save: '+(e.message||e),6000)}}
function go(p){if(p==='settings'){$('#pgSet').hidden=false;$('#pgSet').scrollIntoView()}}
function switcherInit(){const b=$('#lzSw'),m=$('#lzMenu');b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden};document.addEventListener('click',e=>{if(!m.hidden&&!e.target.closest('#brand'))m.hidden=true});
  m.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();const app=a.dataset.app;if(app==='progress'){m.hidden=true;return}location.href=app==='voice'?'../':app==='board'?'../board/':'../slice/'})}
async function boot(){applyTheme();await idbOpen();$('#bTheme').onclick=()=>{cycleTheme()};switcherInit();
  $$('#pgFilter button').forEach(b=>b.onclick=()=>{PG.filter=b.dataset.f;LS.set('pgFilter',PG.filter);render()});$('#pgAgain').onclick=scanAll;$('#pgMd').onclick=saveMd;
  await foldersLoad();await boot2();setInterval(()=>{if(!document.hidden)scanAll()},60000)}
async function boot2(){if(!F.recOk&&!F.titlesOk){$('#pgSet').hidden=false;$('#pgState').textContent='Choose the folders to begin.';return}await scanAll()}
const ED={draw(){}},CAM={draw(){}};function renderArt(){}
window.LZP={PG,scanAll,progressMd};
boot();
