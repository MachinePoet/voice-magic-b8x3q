/* ====================================================================
   v20: the shell (sidebar pages), the sound library, the Mix page,
   the mix plan files and the agent guide.
   ==================================================================== */
const PAGES={record:'Record',tracks:'Tracks',mix:'Mix',listen:'Listen',casting:'Casting',voices:'Voices',progress:'Progress',sounds:'Sounds',export:'Export',settings:'Settings'};
const curPage=()=>document.body.dataset.page||'record';
function go(p,quiet){
  if(!PAGES[p])p='record';
  if(A.recording&&p!=='record'&&p!=='tracks'){toast('Stop recording first.');return}
  const prev=curPage();if(prev==='mix'&&p!=='mix')MX.stop();if(prev==='sounds'||prev==='mix')LIB.stopPrev();
  document.body.dataset.page=p;document.body.classList.remove('navopen');
  document.querySelectorAll('#nav button[data-page]').forEach(b=>{const on=b.dataset.page===p;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});
  $('#pgTitle').textContent=PAGES[p];document.title=PAGES[p]+' · Lazarus Voice Magic';
  prefs.page=p;if(p==='record'||p==='tracks'||p==='mix')prefs.lastMake=p;savePrefs();
  try{history.replaceState(null,'','#'+p)}catch(e){}
  setView(p==='record'?'read':'edit');
  const tab={voices:'#tabCast',listen:'#tabListen',export:'#tabExp',settings:'#tabStore'}[p];if(tab)$(tab).click();
  for(const id of ['#pExp','#pCast','#pListen','#pStore'])$(id).hidden=false;
  if(p==='export')renderExport();
  if(p==='settings')LIB.status();
  if(p==='sounds')LIB.render($('#libPage'),'page');
  if(p==='casting'){renderCasting();try{coRender()}catch(e){}}
  if(p==='mix')MX.open();
  if(p==='tracks')requestAnimationFrame(()=>{layout();renderHeads();bgDirty=true;draw()});
  if(p==='record')requestAnimationFrame(()=>{const el=$('#lines .ln.on');if(el)el.scrollIntoView({block:'center'})});
  if(!quiet)scrollTo(0,0);
}
function shellKey(e){
  const p=curPage();if(p==='record'||p==='tracks')return;
  if(!$('#help').hidden||!$('#modal').hidden||($('#keys')&&!$('#keys').hidden))return;
  const ae=document.activeElement||{},tag=ae.tagName;
  /* Dec 13 2026: Space and K always play or pause on the Mix page, even right after picking from a list or typing a number
     (the story list kept the focus, so Space did nothing and he had to watch the whole cut through) */
  if(p==='mix'&&(e.key===' '||e.key==='k'||e.key==='K')&&!e.ctrlKey&&!e.metaKey&&(tag==='SELECT'||(tag==='INPUT'&&/^(number|range|checkbox)$/.test(ae.type)))){try{ae.blur()}catch(x){}}
  else if((tag==='INPUT'&&!/^(range|checkbox)$/.test(ae.type))||tag==='TEXTAREA'||tag==='SELECT')return;
  if(e.key==='?')return;
  if(tag==='INPUT'&&ae.type==='range'&&/^(Arrow|Home|End|Page)/.test(e.key)){e.stopImmediatePropagation();return}
  if(p==='listen'&&(e.key==='f'||e.key==='F'))return; // flag a retake while the story plays
  if(p==='mix'&&MX.key(e)){e.preventDefault();e.stopImmediatePropagation();return}
  if(e.key==='Escape'){LIB.stopPrev();return}
  if(p==='sounds'&&e.key==='/'){e.preventDefault();const q=$('#libPage .lib-q');q&&q.focus();e.stopImmediatePropagation();return}
  e.stopImmediatePropagation(); // R, S, Delete and the rest only act on Record and Tracks
}
function shellInit(){
  const split=$('.page[data-page=settings] .split');if($('#pMic').parentNode!==split)split.prepend($('#pMic'));
  document.body.classList.remove('setup');
  $('#nav').addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)go(b.dataset.page)});
  $('#bMenu').onclick=()=>document.body.classList.toggle('navopen');
  document.addEventListener('mousedown',e=>{if(document.body.classList.contains('navopen')&&!e.target.closest('#side')&&!e.target.closest('#bMenu'))document.body.classList.remove('navopen')});
  $('#vRead').onclick=()=>go('record');$('#vEdit').onclick=()=>go('tracks');
  $('#checkPill').onclick=()=>{go('settings');const r=st()&&st().soundCheck;if(!r||new Date(r.at).toDateString()!==new Date().toDateString())setTimeout(soundCheck,250)};$('#bSetup').onclick=()=>go('settings');$('#bSetupClose').onclick=()=>go(prefs.lastMake||'record');
  prefs.dockHide=true;savePrefs();
  addEventListener('keydown',shellKey,true);
  addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(PAGES[h]&&h!==curPage())go(h)});
  const _os=openScene;openScene=async function(i){await _os(i);MX.onScene()};
  const _ui=ui;ui=function(){_ui();MX.soft()};
  const _fu=fsUi;fsUi=function(){_fu();if(FS.state==='ok')writeGuide();try{MX.planTxt()}catch(e){}};
  LIB.init();MX.init();castingInit();coInit();refreshInit();healthInit();
  const h=location.hash.slice(1);
  go(PAGES[h]?h:(prefs.page||(prefs.view==='edit'?'tracks':'record')),true);
  if(FS.state==='ok')writeGuide();
  window.LVM=API;
}

/* ---------- shared bits ---------- */
const dbl=d=>Math.pow(10,d/20);
const r3=x=>Math.round(x*1000)/1000;
const LANES=[['fx','Effects','var(--blue)'],['amb','Ambience','var(--ok)'],['mus','Music','var(--gold)']];
const LANE_JSON={fx:'effects',amb:'ambience',mus:'music'};
const laneFromJson=v=>({effects:'fx',effect:'fx',fx:'fx',sfx:'fx',ambience:'amb',ambient:'amb',amb:'amb',music:'mus',mus:'mus',score:'mus'})[String(v||'').toLowerCase()]||null;
const DCTX=(()=>{try{return new OfflineAudioContext(1,1,48000)}catch(e){return null}})();
function decode(ab){return new Promise((res,rej)=>{const p=(DCTX||new OfflineAudioContext(1,1,48000)).decodeAudioData(ab,res,rej);if(p&&p.catch)p.catch(rej)})}
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}

/* ---------- sound library ---------- */
const LIB_SKIP=/^(\.|_|~|03 originals|99 cut|90 provenance|desktop\.ini)/i;
const AUDIO_EXT=/\.(flac|wav|mp3|ogg|m4a|aac|aif|aiff)$/i;
const LIB={root:null,state:'none',items:[],byId:new Map(),bufs:new Map(),q:'',cat:'',prev:null,scanning:false,at:0};
LIB.base=()=>prefs.libBase||'G:\\My Drive\\Machine Poet\\10 Library\\Music and sound\\';
LIB.full=it=>LIB.base().replace(/\\?$/,'\\')+(LIB.root?LIB.root.name:'Shared Sound Effects')+'\\'+it.path.replace(/\//g,'\\');
LIB.laneFor=it=>{const c=((it&&it.cat)||'')+' '+((it&&it.path)||'');return/music|score|sting|theme/i.test(c)?'mus':/ambien|atmos|weather|nature|room ?tone|crowd|traffic|loop/i.test(c)?'amb':'fx'};
LIB.nice=id=>{const it=LIB.byId.get(id);return it?it.id:id};
LIB.set=function(items){this.items=items.sort((a,b)=>a.cat.localeCompare(b.cat)||a.id.localeCompare(b.id));this.byId=new Map(items.map(i=>[i.id,i]));const c=$('#libCount');if(c)c.textContent=items.length||''};
LIB.init=async function(){
  const ix=await idbGet('meta','sfxindex');if(ix&&ix.items)this.set(ix.items),this.at=ix.at||0;
  const h=await idbGet('meta','sfxdir');
  if(h){this.root=h;let p='prompt';try{p=await h.queryPermission({mode:'read'})}catch(e){}this.state=p==='granted'?'ok':'need';if(this.state==='ok'&&(!this.items.length||Date.now()-this.at>10*60*1000))this.scan(true)}
  $('#bLibPick').onclick=()=>this.pick();
  $('#bLibScan').onclick=()=>this.state==='need'?this.allow():this.scan();
  this.status();
};
LIB.pick=async function(){
  if(!window.showDirectoryPicker)return toast("This browser can't read a folder. Use Chrome or Edge.");
  try{const h=await showDirectoryPicker({id:'mp-sfx',mode:'read',startIn:'documents'});this.root=h;this.state='ok';await idbPut('meta','sfxdir',h);await this.scan()}catch(e){if(e&&e.name!=='AbortError')toast("Couldn't read that folder.")}
};
LIB.allow=async function(){if(!this.root)return this.pick();let p='denied';try{p=await this.root.requestPermission({mode:'read'})}catch(e){}if(p==='granted'){this.state='ok';await this.scan()}else toast("Chrome didn't allow the Sounds folder.");this.status()};
LIB.scan=async function(quiet){
  if(!this.root||this.state!=='ok'||this.scanning)return;this.scanning=true;this.status();
  const found=new Map(),score=(path,ext)=>(/\.(flac|wav|aif|aiff)$/i.test(ext)?3:1)+(/01 ready/i.test(path)?2:0)-(/00 inbox/i.test(path)?1:0);
  const walk=async(d,path,depth)=>{for await(const [name,h] of d.entries()){if(LIB_SKIP.test(name))continue;const p=path?path+'/'+name:name;
    if(h.kind==='directory'){if(depth<5)await walk(h,p,depth+1);continue}
    if(!AUDIO_EXT.test(name))continue;const ext=name.match(AUDIO_EXT)[0].toLowerCase(),base=name.slice(0,-ext.length);let m=base.match(/^(.+?) - (.+)$/),cat,id;
    if(m){cat=m[1].trim();id=m[2].trim()}else{cat=(path.split('/')[0]||'Sounds').replace(/^\d+\s+/,'');id=slug(base)||base}
    const it={id,cat,name:base,path:p,ext:ext.slice(1),inbox:/00 inbox/i.test(p)},old=found.get(id);if(!old||score(p,ext)>score(old.path,'.'+old.ext))found.set(id,it)}};
  try{await walk(this.root,'',0);this.at=Date.now();this.set([...found.values()]);await idbPut('meta','sfxindex',{at:this.at,root:this.root.name,items:this.items});
    if(!quiet)toast('Sounds: '+this.items.length+' in "'+this.root.name+'".');writeSoundsIndex()}
  catch(e){if(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))this.state='need';else toast("Couldn't read the Sounds folder: "+(e&&e.message||e),6000)}
  this.scanning=false;this.status();this.refresh();
};
LIB.status=function(){
  if(typeof MX!=='undefined'&&MX.need)MX.need();
  const t=$('#libTxt');if(!t)return;const n=this.items.length;
  t.textContent=!window.showDirectoryPicker?"This browser can't read a folder. Use Chrome or Edge.":this.scanning?'Reading "'+this.root.name+'"…':this.state==='ok'?'Reading "'+this.root.name+'": '+n+' sounds'+(this.at?', checked '+new Date(this.at).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}):'')+'. Copy path uses '+LIB.base()+this.root.name+'.':this.state==='need'?'"'+this.root.name+'" is chosen. Chrome needs one click to allow it again.':'Choose 10 Library\\Music and sound\\Shared Sound Effects in your Drive. The booth only reads it.';
  $('#bLibScan').textContent=this.state==='need'?'Allow Sounds folder':'Scan again';$('#bLibScan').disabled=this.state==='none'||this.scanning;
  $('#bLibPick').textContent=this.root?'Choose a different folder…':'Choose Sounds folder…';
  let e=$('#bLibBase');if(!e){e=document.createElement('button');e.id='bLibBase';e.textContent='Set its path on this PC…';e.onclick=async()=>{const v=await askText('Where the Sounds folder sits on this PC','The folder that holds "'+(this.root?this.root.name:'Shared Sound Effects')+'", for Copy path');if(v){prefs.libBase=v.replace(/\\?$/,'\\');savePrefs();this.status()}};$('#bLibScan').after(e)}
};
LIB.file=async function(it){let d=this.root;const parts=it.path.split('/'),name=parts.pop();for(const p of parts)d=await d.getDirectoryHandle(p);return(await d.getFileHandle(name)).getFile()};
LIB.buf=async function(id){
  if(this.bufs.has(id))return this.bufs.get(id);const it=this.byId.get(id);if(!it||this.state!=='ok')return null;
  try{const b=await decode(await(await this.file(it)).arrayBuffer());this.bufs.set(id,b);it.dur=b.duration;return b}catch(e){return null}
};
LIB.stopPrev=function(){if(this.prev){try{this.prev.src.stop()}catch(e){}this.prev=null}document.querySelectorAll('.lib-it .pl.on').forEach(b=>{b.classList.remove('on');b.textContent='▶'})};
LIB.play=async function(id,btn){
  const was=this.prev&&this.prev.id;this.stopPrev();if(was===id)return;
  if(this.state!=='ok')return toast(this.state==='need'?'Allow the Sounds folder first: Settings, Sounds folder.':'Choose the Sounds folder in Settings first.');
  MX.stop();await ensureCtx();const b=await this.buf(id);if(!b)return toast("Couldn't play "+id+'.');
  const s=A.ctx.createBufferSource();s.buffer=b;s.connect(A.master);s.start();this.prev={id,src:s};
  if(btn){btn.classList.add('on');btn.textContent='■'}s.onended=()=>{if(this.prev&&this.prev.src===s){this.prev=null;if(btn){btn.classList.remove('on');btn.textContent='▶'}}};
};
LIB.match=function(){const q=this.q.trim().toLowerCase().split(/\s+/).filter(Boolean);return this.items.filter(it=>(!this.cat||it.cat===this.cat)&&q.every(w=>(it.id+' '+it.cat+' '+it.path).toLowerCase().includes(w)))};
LIB.views=new Set();
LIB.refresh=function(){for(const v of this.views)if(v.el.isConnected&&v.el.offsetParent!==null)this.render(v.el,v.mode)};
LIB.render=function(el,mode){
  if(!el)return;this.views.add([...this.views].find(v=>v.el===el)||{el,mode});
  if(!this.items.length){el.innerHTML='<div class="lib-none">'+(this.state==='none'?'<b>No Sounds folder yet.</b> Choose 10 Library\\Music and sound\\Shared Sound Effects and every effect in it shows up here.<div class="row" style="margin-top:12px"><button class="primary" data-lib="pick">Choose Sounds folder…</button></div>':this.state==='need'?'<b>"'+esc(this.root.name)+'" needs one click.</b> Chrome asks again after a restart.<div class="row" style="margin-top:12px"><button class="primary" data-lib="allow">Allow Sounds folder</button></div>':this.scanning?'Reading the folder…':'No sounds found in "'+esc(this.root.name)+'".')+'</div>';this.wire(el,mode);return}
  const cats=[...new Set(this.items.map(i=>i.cat))].sort(),list=this.match(),cap=mode==='page'?600:250;
  const keep=el.querySelector('.lib-q'),hadFocus=keep&&document.activeElement===keep;
  el.innerHTML='<div class="lib">'+(this.state==='need'?'<div class="lib-none"><b>Allow the Sounds folder</b> to hear these. <button data-lib="allow">Allow</button></div>':'')+
    '<input class="lib-q" type="search" placeholder="Search '+this.items.length+' sounds" aria-label="Search sounds" value="'+esc(this.q)+'">'+
    '<div class="lib-cats" role="group" aria-label="Category"><button data-cat=""'+(this.cat?'':' class="on"')+'>All</button>'+cats.map(c=>'<button data-cat="'+esc(c)+'"'+(c===this.cat?' class="on"':'')+'>'+esc(c)+'</button>').join('')+'</div>'+
    '<div class="lib-list" role="list">'+(list.length?list.slice(0,cap).map(it=>'<div class="lib-it" role="listitem" draggable="true" data-id="'+esc(it.id)+'" title="'+esc(it.path+(it.tags&&it.tags.length?'\nTags: '+it.tags.join(', '):'')+(it.lufs!=null?'\n'+it.lufs+' LUFS, peak '+it.peakDb+' dB':''))+'"><button class="pl'+(this.prev&&this.prev.id===it.id?' on':'')+'" data-lib="play" aria-label="Play '+esc(it.id)+'">'+(this.prev&&this.prev.id===it.id?'■':'▶')+'</button><div style="min-width:0"><div class="nm">'+esc(it.id)+'</div><div class="mt">'+(it.desc?esc(it.desc)+' · ':'')+esc(it.cat)+' · '+esc(it.ext)+(it.inbox?' · in the Inbox':'')+(it.dur?' · '+it.dur.toFixed(1)+' s':'')+'</div></div><div class="ad">'+(mode==='page'?'<button data-lib="copy" title="Copy the file path">Copy path</button>':'')+'<button data-lib="add" title="Add to this scene\'s mix at the playhead">'+(mode==='page'?'+ Mix':'+')+'</button></div></div>').join('')+(list.length>cap?'<p class="hint">'+(list.length-cap)+' more. Search to narrow it down.</p>':''):'<p class="hint">Nothing matches.</p>')+'</div></div>';
  if(hadFocus){const q=el.querySelector('.lib-q');q.focus();q.setSelectionRange(q.value.length,q.value.length)}
  this.wire(el,mode);
};
LIB.wire=function(el,mode){
  if(el._wired)return;el._wired=true;
  el.addEventListener('input',e=>{if(e.target.classList.contains('lib-q')){this.q=e.target.value;clearTimeout(this._qt);this._qt=setTimeout(()=>this.refreshAll(),120)}});
  el.addEventListener('click',async e=>{const c=e.target.closest('[data-cat]');if(c){this.cat=c.dataset.cat;this.refreshAll();return}
    const b=e.target.closest('[data-lib]');if(!b)return;const a=b.dataset.lib,row=b.closest('.lib-it'),id=row&&row.dataset.id;
    if(a==='pick')this.pick();else if(a==='allow')this.allow();
    else if(a==='play')this.play(id,b);
    else if(a==='copy'){const p=this.full(this.byId.get(id));try{await navigator.clipboard.writeText(p);toast('Copied: '+p,5000)}catch(_){toast(p,9000)}}
    else if(a==='add'){const q=MX.add({sound:id});if(q&&curPage()!=='mix')toast('Added '+id+' to '+scenes()[S.scene].title+' at '+fmt(MX.at(q))+'. It\'s on the Mix page.',5000)}});
  el.addEventListener('dragstart',e=>{const row=e.target.closest('.lib-it');if(!row)return;const it=this.byId.get(row.dataset.id);e.dataTransfer.setData('text/mp-sound',it.id);e.dataTransfer.setData('text/plain',this.full(it));e.dataTransfer.effectAllowed='copy'});
};
LIB.refreshAll=function(){for(const v of this.views)if(v.el.isConnected)this.render(v.el,v.mode)};

/* ---------- the mix: model ---------- */
function mixOf(s){s=s||sc();if(!s.mix)s.mix={cues:[],duck:{mus:-14,amb:-8},level:true,updatedAt:0,by:'booth',exports:0};const m=s.mix;if(!Array.isArray(m.cues))m.cues=[];if(!m.duck)m.duck={mus:-14,amb:-8};if(m.level==null)m.level=true;if(m.room==null)m.room=true;return m}
function sceneOf(si){return st().scenes[si==null?S.scene:si]}
function lineText(si,n){const p=scenes()[si==null?S.scene:si],l=p&&p.lines[n-1];return l?l.text:''}
function dlgItems(si){
  si=si==null?S.scene:si;const s=sceneOf(si),solo=s.tracks.some(t=>t.solo&&t.role==='char'),out=[];
  for(const c of s.clips){if(c.muted)continue;const tr=s.tracks.find(t=>t.id===c.trackId);if(!tr||tr.role!=='char')continue;
    const line=c.cue!=null?c.cue+1:null;out.push({c,tr,si,start:c.start,end:c.start+c.out-c.in,line,lineEnd:c.cueEnd!=null?c.cueEnd+1:line,off:!!(tr.muted||(solo&&!tr.solo))})}
  return out.sort((a,b)=>a.start-b.start||(a.line||0)-(b.line||0));
}
function dlgEnd(items){let e=0;for(const it of items)e=Math.max(e,it.end);return e}
/* Dec 15 2026: word times are measured from where the clip began when they were found (words._in). Until then a trim left every word pointing at the wrong sound.
   Words trimmed away don't show; n is the word's number in the line, and stays the same */
function wordsOf(c,all){const w=c&&c.words;if(!w||!w.list||!w.list.length)return null;const d=(w._in!=null?w._in:c.in)-c.in,len=c.out-c.in,o=w.list.map((x,i)=>({...x,n:i+1,s:r3(x.s+d),e:r3(x.e+d)}));return all?o:o.filter(x=>x.e>0.03&&x.s<len-0.03).map(x=>({...x,s:Math.max(0,x.s),e:Math.min(len,x.e)}))}
/* Dec 16 2026: where each line starts inside a straight read that's still in one piece. A sound on line 4 of a page read straight through played at the start of the read */
function lineStarts(it){const c=it.c;if(it.line===it.lineEnd||!c.marks||c.marks.length<2)return[[it.line,it.start]];const o=new Map();for(const m of marksOf(c,it.si).slice().sort((a,b)=>a.t-b.t))o.set(m.i+1,c.start+Math.max(0,(o.size?markIn(m):c.in)-c.in));if(!o.has(it.line))o.set(it.line,it.start);return[...o].sort((a,b)=>a[1]-b[1])}
function startOf(it,line){if(it.line===it.lineEnd)return it.start;const L=lineStarts(it).filter(x=>x[0]<=line).sort((a,b)=>b[0]-a[0])[0];return L?L[1]:it.start}
function cueAt(q,items){
  if(q._drag!=null)return q._drag;
  if(q.line!=null){const its=items.filter(x=>x.line!=null);const it=its.find(x=>q.line>=x.line&&q.line<=x.lineEnd);if(it){const W=q.word&&wordsOf(it.c,true),w=W&&W[q.word-1];return Math.max(-0.5,(w?it.start+Math.max(0,Math.min(it.end-it.start,w.s)):startOf(it,q.line))+(q.offset||0))}
    const prev=its.filter(x=>x.lineEnd<q.line).pop();if(prev)return Math.max(-0.5,prev.end+0.25+(q.offset||0));const next=its.find(x=>x.line>q.line);if(next)return Math.max(-0.5,next.start-0.25+(q.offset||0))}
  return q.at||0;
}
function cueLen(q,items){
  if(q.length>0)return q.length;
  if(q.loop)return Math.max(1,dlgEnd(items)+1.5-cueAt(q,items));
  const d=q.sound?(LIB.byId.get(q.sound)||{}).dur||(LIB.bufs.get(q.sound)||{}).duration:(FILEBUF.get(q.file)||{}).duration;
  return d||q.dur||2;
}
function anchor(q,t,items){
  t=r3(Math.max(-0.5,t));q.at=t;const its=items.filter(x=>x.line!=null);
  let it=null;for(const x of its)if(x.start<=t+0.0005)it=x;if(!it)it=its[0];
  delete q.word;
  if(it){let at=it.start;q.line=it.line;for(const [n,st] of lineStarts(it))if(st<=t+0.0005){q.line=n;at=st}q.offset=r3(t-at);const W=wordsOf(it.c);if(W&&it.line===it.lineEnd){let k=-1;for(let i=0;i<W.length;i++)if(it.start+W[i].s<=t+0.02)k=i;if(k>=0&&t-(it.start+W[k].s)<=0.6){q.word=W[k].n;q.offset=r3(t-(it.start+W[k].s))}}}else{q.line=null;q.offset=0}
}

function speech(items){const iv=items.filter(x=>!x.off).map(x=>[x.start,x.end]).sort((a,b)=>a[0]-b[0]),out=[];for(const v of iv){const l=out[out.length-1];if(l&&v[0]-l[1]<1.3)l[1]=Math.max(l[1],v[1]);else out.push(v.slice())}return out}
function duckPts(sp,d){const p=[];for(const [a,b] of sp)p.push([a-0.5,1],[a-0.1,d],[b+0.2,d],[b+0.6,1]);return p}
function valAt(pts,x,def){if(!pts.length)return def;if(x<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(x<=pts[i][0]){const [a,va]=pts[i-1],[b,vb]=pts[i];return b===a?vb:va+(vb-va)*(x-a)/(b-a)}return pts[pts.length-1][1]}
function automate(param,pts,o,def){param.setValueAtTime(valAt(pts,o.from,def),o.when);for(const [t,v] of pts)if(t>o.from&&t<o.until+1)param.linearRampToValueAtTime(v,o.when+(t-o.from))}
function mixEnd(si){const items=dlgItems(si),m=mixOf(sceneOf(si));let e=dlgEnd(items);for(const q of m.cues)e=Math.max(e,cueAt(q,items)+cueLen(q,items));return e}

/* ---------- the mix: audio ---------- */
const FILEBUF=new Map(),DLGBUF=new Map();
async function fileBuf(path){
  if(FILEBUF.has(path))return FILEBUF.get(path);
  try{let ab;if(path.startsWith('idb:')){const r=await idbGet('meta','mixfile:'+path.slice(4));if(!r)return null;ab=r.data}
    else{if(FS.state!=='ok'||/(^|\/)\.\.(\/|$)/.test(path))return null;ab=await(await fsReadFile(storyDef(S.story).titleId+'/'+path.replace(/^\/+/,''))).arrayBuffer()}
    const b=await decode(ab.slice?ab.slice(0):ab);FILEBUF.set(path,b);return b}catch(e){return null}
}
function cueBufNow(q){return q.sound?LIB.bufs.get(q.sound):FILEBUF.get(q.file)}
async function cueBuf(q){return q.sound?LIB.buf(q.sound):q.file?fileBuf(q.file):null}
function dlgBuf(c,conv){
  const so=srcOf(c,conv),tk=so.tk;if(!tk)return null;const key=c.id+'|'+(so.conv?c.conv.takeId:c.takeId)+'|'+c.in+'|'+c.out;if(DLGBUF.has(key))return DLGBUF.get(key);
  const a=Math.max(0,Math.round((c.in-so.base)*tk.sr)),len=Math.max(1,Math.min(tk.data.length-a,Math.round((c.out-c.in)*tk.sr)));if(len<2)return null;
  const seg=tk.data.subarray(a,a+len),buf=DCTX.createBuffer(1,len,tk.sr);buf.copyToChannel(seg,0);
  const r={buf,lg:levelGain(seg,0,len)};if(DLGBUF.size>400)DLGBUF.clear();DLGBUF.set(key,r);return r;
}
/* Room tone is off for good (the author, Dec 11 2026: "I never want to hear that effect again"). */
const ROOM_TONE=false;
/* v27: room tone. The quietest stretch of the scene's own reads, looped under the dialogue, so the gaps between lines aren't dead air */
const ROOMBUF=new Map();
function roomBuf(si,conv){const s=sceneOf(si),items=dlgItems(si).filter(it=>!it.off);if(!items.length)return null;
  const ids=[...new Set(items.map(it=>{const so=srcOf(it.c,conv);return so&&so.tk?(so.conv?it.c.conv.takeId:it.c.takeId):null}).filter(Boolean))];
  const key=ids.join(',');if(ROOMBUF.has(key))return ROOMBUF.get(key);let best=null;
  /* every quiet stretch (the air between lines), joined end to end with short crossfades, up to 3 s */
  const seen=new Set(),runs=[];let sr0=48000,floor=1e9;
  for(const it of items){const so=srcOf(it.c,conv),tk=so&&so.tk;if(!tk)continue;const id=so.conv?it.c.conv.takeId:it.c.takeId;if(seen.has(id))continue;seen.add(id);
    const d=tk.data,sr=tk.sr,hop=Math.round(sr*0.02),fr=[];sr0=sr;for(let i=0;i+hop<=d.length;i+=hop){let q=0;for(let j=i;j<i+hop;j++)q+=d[j]*d[j];q/=hop;fr.push(q>1e-11?10*Math.log10(q):-999)}
    const ok=fr.filter(x=>x>-999);if(!ok.length)continue;const mn=Math.min(...ok);floor=Math.min(floor,mn);runs.push({d,sr,hop,fr})}
  let r=null;if(runs.length){const thr=floor+8,parts=[];let tot=0;
    for(const R of runs){let k0=-1;for(let k=0;k<=R.fr.length;k++){const q=k<R.fr.length&&R.fr[k]>-999&&R.fr[k]<thr;if(q&&k0<0)k0=k;if(!q&&k0>=0){const a=(k0+3)*R.hop,b=(k-3)*R.hop;if(b-a>=R.sr*0.1){parts.push(R.d.subarray(a,b));tot+=b-a}k0=-1}}}
    if(parts.length){const sr=sr0,want=Math.round(sr*3),xf=Math.round(sr*0.01),out=new Float32Array(Math.min(want,tot+xf));let w=0,pi=0;
      while(w<out.length&&parts.length){const pt=parts[pi%parts.length];pi++;const st=w>0?Math.max(0,w-xf):0;for(let j=0;j<pt.length&&st+j<out.length;j++){const g=w>0&&j<xf?j/xf:1;out[st+j]=out[st+j]*(1-g)+pt[j]*g}w=Math.min(out.length,st+pt.length);if(pi>200)break}
      const f=Math.min(Math.round(sr*0.08),Math.floor(out.length/4));for(let j=0;j<f;j++){const g=j/f;out[j]=out[j]*g+out[out.length-f+j]*(1-g)}
      const buf=DCTX.createBuffer(1,out.length,sr);buf.copyToChannel(out,0);r={buf}}}
  ROOMBUF.set(key,r);return r}
async function prepareMix(conv,si){
  const s=sceneOf(si),m=mixOf(s),miss=[];
  await loadTakes(s.clips.filter(c=>!c.muted).flatMap(c=>c.conv?[c.takeId,c.conv.takeId]:[c.takeId]));
  for(const q of m.cues){const b=await cueBuf(q);if(b){q.dur=r3(b.duration);delete q._miss}else{q._miss=true;miss.push(q.name||q.sound||q.file)}}
  return miss;
}
function buildMix(ctx,o,si){
  const s=sceneOf(si),m=mixOf(s),items=dlgItems(si),sp=speech(items),mk=m.level?dbl(4):1,nodes=[],srcs=[];
  const mkGain=v=>{const g=ctx.createGain();g.gain.value=v;nodes.push(g);return g};
  const bus={};for(const k of ['dlg','fx','amb','mus']){const g=mkGain(mk);g.channelCount=2;g.channelCountMode='explicit';g.channelInterpretation='speakers';bus[k]=g}
  const duck={};for(const k of ['amb','mus']){const d=mkGain(1);d.connect(bus[k]);automate(d.gain,duckPts(sp,dbl(m.duck[k])),o,1);duck[k]=d}
  const startSrc=(src,t0,len,loop)=>{const F=o.from,U=o.until;if(t0+len<=F||t0>=U)return false;const off=Math.max(0,F-t0),begin=Math.max(t0,F),dur=Math.min(len-off,U-begin);if(dur<=0.005)return false;
    if(loop){src.loop=true;src.start(o.when+(begin-F),off%src.buffer.duration);src.stop(o.when+(begin-F)+dur)}else{if(off>=src.buffer.duration)return false;src.start(o.when+(begin-F),off,dur)}srcs.push(src);return true};
  let lg0=null;const lgs=items.filter(it=>!it.off).map(it=>{const d=dlgBuf(it.c,o.conv);return d?20*Math.log10(d.lg):null}).filter(x=>x!=null).sort((x,y)=>x-y),med=lgs.length?lgs[Math.floor(lgs.length/2)]:0;
  /* v27: lines are levelled gently: the scene is brought to level as a whole, each line moves only a third of the way toward even (at most 4 dB), so a quiet line stays a quiet line */
  const soft=lg=>{const g=20*Math.log10(lg),dev=Math.max(-4,Math.min(4,0.33*(g-med)));return Math.pow(10,(med+dev)/20)};
  for(const it of items){if(it.off)continue;const d=dlgBuf(it.c,o.conv);if(!d)continue;const src=ctx.createBufferSource();src.buffer=d.buf;const gv=(m.level?soft(d.lg):1)*(it.tr.vol==null?1:it.tr.vol);if(lg0==null)lg0=gv;const g=mkGain(gv);
    const len=it.end-it.start,fi=Math.min(0.02,len/4),fo=Math.min(0.08,len/4);automate(g.gain,[[it.start,0],[it.start+fi,gv],[it.end-fo,gv],[it.end,0]],o,gv);
    src.connect(g).connect(bus.dlg);startSrc(src,it.start,len,false)}
  if(ROOM_TONE&&m.room!==false&&lg0!=null){const rb=roomBuf(si,o.conv);if(rb){const on=items.filter(it=>!it.off),t0=Math.max(0,Math.min(...on.map(it=>it.start))-0.4),pic=typeof picOf==='function'?picOf(si):null,t1=Math.max(...on.map(it=>it.end))+0.8,end=pic&&pic.dur?Math.max(t1,(pic.offset||0)+pic.dur):t1,
    src=ctx.createBufferSource();src.buffer=rb.buf;const v=lg0,g=mkGain(0),pts=[[t0,0],[t0+0.3,v]];
    /* the bed steps aside under each line (the line carries its own room) and comes back in the gap */
    for(const it of on.slice().sort((a,b)=>a.start-b.start)){pts.push([it.start+0.01,v],[it.start+0.09,0],[it.end-0.09,0],[it.end-0.01,v])}
    pts.push([end-0.3,v],[end,0]);pts.sort((a,b)=>a[0]-b[0]);automate(g.gain,pts,o,0);src.connect(g).connect(bus.dlg);startSrc(src,t0,end-t0,true)}}
  for(const q of m.cues){const b=cueBufNow(q);if(!b||q.mute)continue;const t0=cueAt(q,items),len=cueLen(q,items),src=ctx.createBufferSource();src.buffer=b;
    const g=mkGain(1),gv=dbl(q.gain||0),fi=Math.min(q.fadeIn||0,len/2),fo=Math.min(q.fadeOut||0,len/2),pts=[];pts.push(fi>0?[t0,0]:[t0,gv]);if(fi>0)pts.push([t0+fi,gv]);if(fo>0)pts.push([t0+len-fo,gv],[t0+len,0]);else pts.push([t0+len,gv]);
    automate(g.gain,pts,o,gv);src.connect(g).connect(q.lane==='fx'||q.duck===false?bus[q.lane]||bus.fx:duck[q.lane]);startSrc(src,t0,len,!!q.loop)}
  return{bus,nodes,srcs};
}

/* ---------- the mix: export ---------- */
function limitStereo(L,R,ceil,sr){
  const n=L.length,la=Math.max(1,Math.round(sr*0.005)),rel=Math.exp(-1/(sr*0.08)),atk=1-Math.exp(-3/la),need=new Float32Array(n);let hits=0;
  for(let i=0;i<n;i++){const p=Math.max(Math.abs(L[i]),Math.abs(R[i]));need[i]=p>ceil?ceil/p:1}
  const dq=new Int32Array(n);let h=0,t=0,j=0,e=1;
  for(let i=0;i<n;i++){while(j<n&&j<=i+la){while(t>h&&need[dq[t-1]]>=need[j])t--;dq[t++]=j;j++}while(dq[h]<i)h++;const x=need[dq[h]];e=x<e?e+(x-e)*atk:x+(e-x)*rel;if(e<0.999)hits++;
    let l=L[i]*e,r=R[i]*e;L[i]=l>ceil?ceil:l<-ceil?-ceil:l;R[i]=r>ceil?ceil:r<-ceil?-ceil:r}
  return hits/sr;
}
function wav24s(L,R,sr){const n=L.length,b=new Uint8Array(44+n*6),v=new DataView(b.buffer),w=(o,s)=>{for(let i=0;i<s.length;i++)b[o+i]=s.charCodeAt(i)};w(0,'RIFF');v.setUint32(4,36+n*6,true);w(8,'WAVE');w(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);v.setUint32(28,sr*6,true);v.setUint16(32,6,true);v.setUint16(34,24,true);w(36,'data');v.setUint32(40,n*6,true);let o=44;
  for(let i=0;i<n;i++){for(const x0 of [L[i],R[i]]){const x=x0>1?1:x0<-1?-1:x0;let q=Math.round(x<0?x*8388608:x*8388607);if(q<0)q+=16777216;b[o]=q&255;b[o+1]=(q>>8)&255;b[o+2]=(q>>16)&255;o+=3}}return b}
function activeRms(L,R,sr){const n=Math.floor(sr*0.05),fr=[];for(let i=0;i+n<=L.length;i+=n){let s=0;for(let j=i;j<i+n;j++){const x=(L[j]+R[j])/2;s+=x*x}fr.push(10*Math.log10(s/n+1e-12))}if(!fr.length)return-99;const top=Math.max(...fr),act=fr.filter(x=>x>top-30);let e=0;for(const x of act)e+=Math.pow(10,x/10);return 10*Math.log10(e/act.length)}
async function exportMix(opts){const collect=!!(opts&&opts.collect===true);
  if(A.recording)return toast('Stop recording first.');
  const si=S.scene,s=sc(),m=mixOf(s),def=storyDef(S.story),items=dlgItems(si),P=scenes()[si];
  if(!items.length&&!m.cues.length)return toast('Nothing to mix yet. Record a line or add a sound.');
  const btn=$('#mxExport');btn.disabled=true;btn.textContent='Mixing…';MX.stop();
  try{
    const conv=$('#mxConv').checked,miss=await prepareMix(conv,si);
    if(miss.length&&!await ask('Some sounds are missing',miss.length+' sound'+(miss.length>1?'s':'')+' won\'t be in the mix: '+miss.slice(0,6).join(', ')+(miss.length>6?'…':'')+'. Allow or choose the Sounds folder in Settings to bring them in.','Mix without them')){return}
    const pic=picOf(si),sr=48000,lead=pic?-(pic.offset||0):0.5,end=mixEnd(si),tail=pic?0:1.5,n=pic?Math.ceil(pic.dur*sr):Math.ceil((end+lead+tail)*sr);
    const oc=new OfflineAudioContext({numberOfChannels:8,length:n,sampleRate:sr});
    const g=buildMix(oc,{from:-lead,when:0,until:-lead+n/sr,conv},si),mg=oc.createChannelMerger(8);
    ['dlg','fx','amb','mus'].forEach((k,i)=>{const sp=oc.createChannelSplitter(2);g.bus[k].connect(sp);sp.connect(mg,0,i*2);sp.connect(mg,1,i*2+1)});
    oc.destination.channelCount=8;oc.destination.channelCountMode='explicit';oc.destination.channelInterpretation='discrete';mg.connect(oc.destination);
    const r=await oc.startRendering(),ch=k=>r.getChannelData(k);
    const L=new Float32Array(n),R=new Float32Array(n);for(let k=0;k<4;k++){const a=ch(k*2),b=ch(k*2+1);for(let i=0;i<n;i++){L[i]+=a[i];R[i]+=b[i]}}
    const ceil=dbl(-1),limS=limitStereo(L,R,ceil,sr),rms=activeRms(L,R,sr);let pk=0;for(let i=0;i<n;i++)pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));
    const v='v'+((m.exports||0)+1),base=today()+'_'+def.titleId+'_s'+String(si+1).padStart(2,'0'),folder=base+'_mix_'+v,files=[{name:base+'_mix_'+v+'.wav',data:wav24s(L,R,sr)}];
    const used={dlg:items.length>0,fx:m.cues.some(q=>q.lane==='fx'),amb:m.cues.some(q=>q.lane==='amb'),mus:m.cues.some(q=>q.lane==='mus')},nm={dlg:'dialogue',fx:'effects',amb:'ambience',mus:'music'};
    ['dlg','fx','amb','mus'].forEach((k,i)=>{if(used[k])files.push({name:base+'_stem-'+nm[k]+'_'+v+'.wav',data:wav24s(ch(i*2),ch(i*2+1),sr)})});
    files.push({name:base+'_mix_'+v+'.md',data:new TextEncoder().encode(mixSheet({def,P,si,m,items,files,lead,n,sr,rms,pk,limS,conv,miss}))});
    files.push({name:base+'_mix_'+v+'.mix.json',data:new TextEncoder().encode(JSON.stringify(planObj(si),null,2))});
    if(FS.state==='ok'){const dir=def.titleId+'/mixes/'+folder+'/';try{FS.busy++;for(const f of files)await fsWrite(dir+f.name,f.data);toast('Saved the mix to '+fsName()+'\\'+dir.replace(/\//g,'\\').replace(/\\$/,'')+'.',9000)}catch(e){fsFail(e);return}finally{FS.busy--}}
    else if(!collect){dl(zip(files),folder+'.zip');toast('Exported '+folder+'.zip. Save it to Downloads\\MP Inbox.',8000)}
    m.exports=(m.exports||0)+1;m.lastExport={at:Date.now(),name:folder};markDirty();MX.planTxt();if(collect)return{files,folder};
  }catch(e){toast('The mix failed: '+(e&&e.message||e),8000)}
  finally{btn.disabled=false;btn.textContent='Export the mix'}
}
function mixSheet(x){
  const{def,P,si,m,items,files,lead,n,sr,rms,pk,limS,conv,miss}=x,L=[],pic=picOf(si);
  L.push('# '+def.title+': '+P.title+' mix','','Exported '+today()+' '+new Date().toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+' from the Lazarus Voice Magic.','');
  L.push('## Files','');for(const f of files)L.push('- '+f.name);L.push('','Mix and stems: stereo, 48 kHz, 24-bit WAV, '+fmtLen(n/sr)+' long. '+(pic?'They line up with the picture '+pic.name+': 0:00 is its first frame, and they run exactly as long as it does.':'Every file starts at 0:00 with '+lead+' s of lead-in, so they line up.')+' Stems are the same levels as the mix, before the limiter.','');
  L.push('## Levels','','- Dialogue: '+(m.level?'every line levelled to an even volume, then 4 dB of make-up':'as recorded')+'; '+(conv?'converted voices where a take has one':'the author\'s own reads')+'.','- Music ducks '+m.duck.mus+' dB and ambience '+m.duck.amb+' dB under speech.','- Mix: '+rms.toFixed(1)+' dBFS RMS while sound plays, peak '+(20*Math.log10(pk+1e-9)).toFixed(1)+' dBFS, ceiling −1 dB'+(limS>0.05?'; the limiter worked for '+limS.toFixed(1)+' s.':'; the limiter barely touched it.'),'');
  if(miss.length)L.push('Missing from this mix: '+miss.join(', ')+'.','');
  L.push('## Cues','','| Time | Lane | Sound | Anchored to | Gain | Fades | Length |','|---|---|---|---|---|---|---|');
  for(const q of m.cues.slice().sort((a,b)=>cueAt(a,items)-cueAt(b,items)))L.push('| '+fmt(cueAt(q,items))+' | '+LANE_JSON[q.lane]+' | '+(q.sound||q.file)+' | '+(q.line!=null?'line '+q.line+(q.offset?(q.offset>0?' +':' ')+q.offset.toFixed(2)+' s':''):'—')+' | '+(q.gain||0)+' dB | '+(q.fadeIn||0)+' / '+(q.fadeOut||0)+' s | '+(q.loop?'loop, ':'')+cueLen(q,items).toFixed(2)+' s'+(q.lane!=='fx'&&q.duck===false?', no duck':'')+' |');
  if(!m.cues.length)L.push('| — | — | no cues | — | — | — | — |');
  L.push('','## Lines','','| Line | Who | Starts | Ends |','|---|---|---|---|');for(const it of items)L.push('| '+(it.line||'—')+' | '+it.tr.name+' | '+fmt(it.start)+' | '+fmt(it.end)+' |');
  return L.join('\n')+'\n';
}

/* ---------- the mix plan file (for Claude and GPT) ---------- */
const planPath=si=>storyDef(S.story).titleId+'/mix/scene-'+String((si==null?S.scene:si)+1).padStart(2,'0')+'.mix.json';
function planObj(si){
  si=si==null?S.scene:si;const s=sceneOf(si),m=mixOf(s),def=storyDef(S.story),P=scenes()[si],items=dlgItems(si);
  const lines=P.lines.map((l,i)=>{const it=items.find(x=>x.line===i+1);const o={line:i+1};if(l.sfx)o.sfx=true;if(l.note)o.note=true;if(l.speakers&&l.speakers.length)o.who=l.speakers.join(' & ');o.text=l.text;o.start=it?r3(it.start):null;o.end=it?r3(it.end):null;return o});
  return{format:'lazarus-booth-mix/1',help:'Read BOOTH-GUIDE.md in the folder root. Change cues and settings, then save. The booth picks it up within seconds.',
    story:def.title,storyId:S.story,titleId:def.titleId,scene:si+1,sceneTitle:P.title,updatedAt:new Date(m.updatedAt||Date.now()).toISOString(),updatedBy:'booth',lastChangeBy:m.by||'booth',
    picture:m.picture&&m.picture.dur?{name:m.picture.name,file:m.picture.path||null,startsAt:m.picture.offset||0,duration:r3(m.picture.dur)}:null,
    voice:m.translated?{translated:new Date(m.translated.at).toISOString(),voices:m.translated.voices||[]}:null,
    settings:{levelDialogue:!!m.level,duckMusicDb:m.duck.mus,duckAmbienceDb:m.duck.amb},
    lines,
    cues:m.cues.map(q=>{const o={id:q.id,lane:LANE_JSON[q.lane]};if(q.sound)o.sound=q.sound;else o.file=q.file;o.name=q.name||q.sound||q.file;o.line=q.line==null?null:q.line;if(q.word){const it=items.find(x=>x.line===q.line),W=it&&wordsOf(it.c),k=W?W.findIndex(x=>x.n===q.word):-1;if(k>=0)o.word=k+1}o.offset=r3(q.offset||0);o.at=r3(cueAt(q,items));o.gain=q.gain||0;o.fadeIn=q.fadeIn||0;o.fadeOut=q.fadeOut||0;o.loop=!!q.loop;o.length=q.length>0?q.length:null;if(q.lane!=='fx')o.duck=q.duck!==false;if(q.note)o.note=q.note;return o})};
}
function normCue(c){
  if(!c||typeof c!=='object')return null;const lane=laneFromJson(c.lane)||(c.sound&&LIB.byId.has(c.sound)?LIB.laneFor(LIB.byId.get(c.sound)):'fx');
  const q={id:typeof c.id==='string'&&c.id?c.id.slice(0,64):uid(),lane};
  if(typeof c.sound==='string'&&c.sound)q.sound=c.sound.trim();else if(typeof c.file==='string'&&c.file)q.file=c.file.trim().replace(/\\/g,'/');else return null;
  const num=(v,a,b,d)=>{v=+v;return isFinite(v)?Math.max(a,Math.min(b,v)):d};
  q.name=typeof c.name==='string'?c.name.slice(0,80):(q.sound||q.file.split('/').pop());
  q.word=c.word>0?Math.round(c.word):undefined;if(q.word==null)delete q.word;q.line=c.line==null||c.line===''?null:Math.round(num(c.line,1,9999,1));q.offset=r3(num(c.offset,-60,600,0));q.at=r3(num(c.at,-0.5,3600,0));
  q.gain=Math.round(num(c.gain,-60,12,0)*10)/10;q.fadeIn=r3(num(c.fadeIn,0,30,0));q.fadeOut=r3(num(c.fadeOut,0,30,0));q.loop=!!c.loop;q.length=c.length==null||c.length===''?null:r3(num(c.length,0.05,3600,null));
  if(lane!=='fx')q.duck=c.duck!==false;if(typeof c.note==='string')q.note=c.note.slice(0,300);if(c.mute)q.mute=true;return q;
}
function planKey(o){return JSON.stringify({s:o.settings,c:(o.cues||[]).map(c=>[c.id,c.lane,c.sound||c.file,c.line,c.offset,c.line==null?c.at:0,c.gain,c.fadeIn,c.fadeOut,c.loop,c.length,c.duck,c.name]),l:(o.lines||[]).map(l=>[l.line,l.start]),p:o.picture&&o.picture.file?[o.picture.file,+o.picture.startsAt||0]:null,n:(o.notes||[]).map(n=>[n.id,n.reply||null,!!n.done])})}
function applyPlan(o,si,by){
  si=si==null?S.scene:si;const s=sceneOf(si),m=mixOf(s),moved=[];
  if(!o||!Array.isArray(o.cues))throw new Error('No cues list');
  if(si===S.scene)MX.push();
  if(o.settings){const t=o.settings;if(t.levelDialogue!=null)m.level=!!t.levelDialogue;if(isFinite(+t.duckMusicDb))m.duck.mus=Math.max(-40,Math.min(0,+t.duckMusicDb));if(isFinite(+t.duckAmbienceDb))m.duck.amb=Math.max(-40,Math.min(0,+t.duckAmbienceDb))}
  m.cues=o.cues.map(normCue).filter(Boolean);
  {const its=dlgItems(si);for(const q of m.cues)if(q.word){const it=its.find(x=>x.line===q.line),W=it&&wordsOf(it.c);if(W&&W[q.word-1])q.word=W[q.word-1].n}} /* the plan counts the words it lists; inside, a word keeps its own number */
  /* Dec 13 2026: the Hub can hand the booth a picture: a video already in <title>\mix\picture, named in the plan */
  let picChanged=false;if(o.picture&&typeof o.picture.file==='string'&&/^mix\/picture\/[^\/]+\.(mp4|mov|webm|m4v)$/i.test(o.picture.file)&&isFinite(+o.picture.duration)&&+o.picture.duration>0){const was=m.picture;
    if(!was||was.path!==o.picture.file||Math.abs((was.offset||0)-(+o.picture.startsAt||0))>0.001){m.picture={name:String(o.picture.name||o.picture.file.split('/').pop()).slice(0,120),path:o.picture.file,offset:+o.picture.startsAt||0,dur:r3(+o.picture.duration),sound:false,at:Date.now()};picChanged=true}}
  if(Array.isArray(o.lines)){const items=dlgItems(si);for(const l of o.lines){if(!l||l.start==null||!isFinite(+l.start))continue;const it=items.find(x=>x.line===+l.line);if(!it)continue;const d=r3(Math.max(0,+l.start)-it.start);if(Math.abs(d)<0.004)continue;
    for(const c of s.clips)if(c.cue===it.line-1||c===it.c)c.start=r3(Math.max(0,c.start+d));moved.push(it.line)}}
  m.updatedAt=Date.parse(o.updatedAt)||Date.now();m.by=typeof by==='string'?by.slice(0,40):(typeof o.updatedBy==='string'?o.updatedBy.slice(0,40):'folder');
  DLGBUF.clear();markDirty();if(si===S.scene){bgDirty=true;MX.render();if(picChanged&&typeof picLoad==='function'){PIC.key=null;picLoad().then(()=>{try{MX.renderTl()}catch(e){}})}}
  return{cues:m.cues.length,moved,picture:picChanged};
}

/* ---------- the Mix page ---------- */
const MX={on:false,live:null,pos:0,sel:null,seam:0,undo:[],redo:[],known:{},bad:{},wt:null,poll:null,pullBusy:false,raf:0};
MX.at=q=>cueAt(q,dlgItems());
MX.init=function(){
  if(!this.poll)this.poll=setInterval(()=>{if(!this.on&&!this.dragging&&!document.hidden)this.pull()},4000); // the folder is checked on every page

  const el=$('#pMix');
  el.innerHTML=
  '<div id="mxNeed" class="mx-need" hidden></div>'+
  '<div class="mx-head">'+
    '<button class="mx-play primary" id="mxPlay" aria-label="Play or pause the mix (Space)">▶ Play</button>'+
    '<button id="mxHome" class="ic" title="Back to the start (Home)" aria-label="Back to the start">⏮</button>'+
    /* Dec 13 2026: inching on screen. He needed to find exact frames and the keys weren't enough to find. Hold a button to keep going. */
    '<button class="ic mx-inch" data-d="-1" title="Back 1 second (Shift+,)" aria-label="Back 1 second">−1s</button>'+
    '<button class="ic mx-inch" data-d="-0.0416667" title="Back 1 frame (,)" aria-label="Back 1 frame">◀ 1f</button>'+
    '<span class="tc" id="mxTc">0:00.00</span>'+
    '<button class="ic mx-inch" data-d="0.0416667" title="Forward 1 frame (.)" aria-label="Forward 1 frame">1f ▶</button>'+
    '<button class="ic mx-inch" data-d="1" title="Forward 1 second (Shift+.)" aria-label="Forward 1 second">+1s</button>'+
    '<span class="hint" id="mxLen"></span>'+
    '<span class="grow"></span>'+
    '<label class="hint" title="Hear and export the converted voices where takes have them"><input type="checkbox" id="mxConv"> Converted voices</label>'+
    '<button id="mxExport" class="primary" title="A stereo mix, a stem per lane and a mix sheet">Export the mix</button>'+
  '</div>'+
  '<div class="mx-grid"><div>'+
    '<section class="panel" aria-label="Mix timeline">'+
      '<div class="mx-reads" id="mxReads" hidden></div>'+
      '<div class="mx-tl"><div class="mx-heads" id="mxHeads"><div class="mx-rh">Time</div><div>Dialogue<span id="mxDlgN"></span></div>'+LANES.map(l=>'<div>'+l[1]+'<span id="mxN-'+l[0]+'"></span></div>').join('')+'</div>'+
      '<div class="mx-lanes" id="mxLanes"><div class="mx-inner" id="mxInner"><div class="mx-ruler" id="mxRuler" aria-label="Timeline: click to move the playhead"></div>'+
        '<div class="mx-lane" data-lane="dlg" aria-label="Dialogue lane"></div>'+LANES.map(l=>'<div class="mx-lane" data-lane="'+l[0]+'" aria-label="'+l[1]+' lane"></div>').join('')+
      '<div class="mx-ph" id="mxPh"></div></div></div></div>'+
      '<div class="mx-tools"><label>Zoom <input type="range" id="mxZoom" min="6" max="160" aria-label="Zoom"></label><button id="mxAddFile" title="Put a music or sound file from this PC on the timeline">Add a file…</button><input type="file" id="mxFile" accept="audio/*" hidden><button id="mxUndo" title="Undo (Ctrl+Z)">Undo</button><button id="mxRedo" title="Redo (Ctrl+Shift+Z)">Redo</button><span class="grow"></span><span id="mxPlan" class="hint"></span></div>'+
    '</section>'+
    '<section class="panel mx-insp" id="mxInsp" aria-label="Selected sound"></section>'+
    '<section class="panel" aria-label="Line timing"><details class="fold-sec" id="mxSeamBox" open><summary><h2>Line timing</h2><span class="hint">The space between each line and the next</span></summary>'+
      '<p class="hint" style="margin:14px 0 12px"><kbd>J</kbd> hear the join · <kbd>←</kbd><kbd>→</kbd> 0.1 s (<kbd>Shift</kbd> 0.02 s) · <kbd>↑</kbd><kbd>↓</kbd> next join · <kbd>Space</kbd> or <kbd>K</kbd> play or pause · <kbd>,</kbd><kbd>.</kbd> one frame · click the picture to pause · <kbd>Esc</kbd> stop. Moving a join moves every line after it, and the sounds tied to them. When the lines have places on the picture, it moves only the line after the join, so the rest stay on the picture.</p>'+
      '<div class="seams" id="mxSeams"></div></details></section>'+
    '<section class="panel" aria-label="Mix settings"><details class="fold-sec" id="mxSetBox"><summary><h2>Mix settings</h2><span class="hint" id="mxSetSum"></span></summary><div class="mx-insp" style="margin-top:0"><div class="grid" id="mxSet"></div></div></details></section>'+
  '</div>'+
  '<aside class="panel" aria-label="Sounds"><h2>Sounds</h2><p class="hint" style="margin:0 0 14px">Drag a sound onto a lane, or press + to drop it at the playhead.</p><div id="mxLib"></div></aside>'+
  '</div>';
  $('#mxZoom').value=prefs.mxpps||40;
  $('#mxConv').checked=prefs.mxConv!=null?!!prefs.mxConv:true;
  $('#mxConv').onchange=e=>{prefs.mxConv=e.target.checked;savePrefs();if(this.on)this.play(this.pos)};
  $('#mxPlay').onclick=()=>this.on?this.stop():this.play(this.pos);
  $('#mxHome').onclick=()=>{this.stop();this.setPos(0);$('#mxLanes').scrollLeft=0};
  MX.inch=d=>{if(MX.on)MX.stop();MX.pos=Math.max(0,Math.min(mixEnd(),r3(Math.round((MX.pos+d)*24)/24)));MX.ph();if(typeof picSeek==='function')picSeek(MX.pos);const ln=$('#mxLanes'),x=MX.pos*MX.pps();if(ln&&(x>ln.scrollLeft+ln.clientWidth-40||x<ln.scrollLeft))ln.scrollLeft=x-ln.clientWidth*0.3};
  document.querySelectorAll('.mx-inch').forEach(b=>{let tm=null,iv=null;const d=+b.dataset.d,stop=()=>{clearTimeout(tm);clearInterval(iv);tm=iv=null};
    b.addEventListener('pointerdown',e=>{e.preventDefault();MX.inch(d);tm=setTimeout(()=>{iv=setInterval(()=>MX.inch(d),Math.abs(d)>=1?250:60)},350)});
    b.addEventListener('pointerup',stop);b.addEventListener('pointerleave',stop);b.addEventListener('pointercancel',stop)});
  $('#mxExport').onclick=exportMix;
  $('#mxZoom').oninput=e=>{const ln=$('#mxLanes'),mid=(ln.scrollLeft+ln.clientWidth/2)/this.pps();prefs.mxpps=+e.target.value;savePrefs();this.renderTl();ln.scrollLeft=mid*this.pps()-ln.clientWidth/2};
  $('#mxUndo').onclick=()=>this.doUndo();$('#mxRedo').onclick=()=>this.doRedo();
  $('#mxAddFile').onclick=()=>$('#mxFile').click();
  $('#mxFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)this.addFile(f,'mus',this.pos)};
  $('#mxRuler').addEventListener('pointerdown',e=>{const t=this.xToT(e.clientX);this.setPos(t);if(this.on)this.play(t)});
  const inner=$('#mxInner');
  inner.addEventListener('pointerdown',e=>this.down(e));
  inner.addEventListener('dblclick',e=>{const b=e.target.closest('.mx-blk');if(!b)return;if(b.dataset.it!=null){const it=dlgItems()[+b.dataset.it];if(it)this.play(it.start,it.end+0.05)}else{const q=this.cue(b.dataset.q);if(q){const items=dlgItems(),t=cueAt(q,items);this.play(Math.max(0,t-0.5),t+cueLen(q,items)+0.5)}}});
  inner.addEventListener('dragover',e=>{const ln=e.target.closest('.mx-lane');if(!ln)return;e.preventDefault();e.dataTransfer.dropEffect='copy';inner.querySelectorAll('.mx-lane.drop').forEach(x=>x!==ln&&x.classList.remove('drop'));ln.classList.add('drop')});
  inner.addEventListener('dragleave',e=>{const ln=e.target.closest('.mx-lane');if(ln&&!ln.contains(e.relatedTarget))ln.classList.remove('drop')});
  inner.addEventListener('drop',e=>{const ln=e.target.closest('.mx-lane');inner.querySelectorAll('.mx-lane.drop').forEach(x=>x.classList.remove('drop'));if(!ln)return;e.preventDefault();
    const t=this.xToT(e.clientX),lane=ln.dataset.lane==='dlg'?null:ln.dataset.lane,id=e.dataTransfer.getData('text/mp-sound');
    if(id)this.add({sound:id,lane},t);else if(e.dataTransfer.files&&e.dataTransfer.files[0])this.addFile(e.dataTransfer.files[0],lane||'mus',t)});
  $('#mxSeams').addEventListener('click',e=>{const sm=e.target.closest('.seam'),b=e.target.closest('button[data-a]');if(sm){this.seam=+sm.dataset.i;this.markSeam()}
    if(!b)return;const a=b.dataset.a,i=+b.dataset.i;if(a==='j')this.join(i);else if(a==='pl'){const it=dlgItems()[i];if(it)this.play(it.start,it.end+0.05)}else if(a[0]==='g')this.adj(i,parseFloat(a.slice(1)))});
  $('#mxInsp').addEventListener('input',e=>this.inspInput(e));$('#mxInsp').addEventListener('change',e=>this.inspInput(e,true));
  $('#mxInsp').addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b)return;const q=this.cue(this.sel);if(!q)return;const a=b.dataset.a,items=dlgItems();
    if(a==='hear'){const t=cueAt(q,items);this.play(Math.max(0,t-0.5),t+cueLen(q,items)+0.5)}
    else if(a==='solo'){LIB.stopPrev();if(q.sound)LIB.play(q.sound)}
    else if(a==='dup'){this.push();const c=JSON.parse(JSON.stringify(q));c.id=uid();anchor(c,cueAt(q,items)+cueLen(q,items)+0.2,items);mixOf().cues.push(c);this.sel=c.id;this.dirty();this.render()}
    else if(a==='del')this.delSel();
    else if(a==='natural'){this.push();q.length=null;this.dirty();this.render()}});
  $('#mxSet').addEventListener('input',e=>this.setInput(e));$('#mxSet').addEventListener('change',e=>this.setInput(e,true));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.pull()});
  LIB.render($('#mxLib'),'mix');
};

/* A loud bar on the Mix page when a folder needs Chrome's one click, so sounds and music never go silent without saying why */
MX.need=function(){const b=$('#mxNeed');if(!b)return;const m=S.story&&st()?mixOf():null,cues=m?m.cues:[];
  const wantLib=cues.some(q=>q.sound),wantFs=cues.some(q=>q.file)||true;const parts=[];
  if(fsSupported&&FS.state==='need')parts.push('Your recordings folder needs one click from you before your takes, music and changes from Claude reach this page. <button class="primary" data-n="fs">Allow recordings folder</button>');
  if(wantLib&&LIB.state==='need')parts.push('The Sounds folder needs one click before the sound effects play. <button class="primary" data-n="lib">Allow Sounds folder</button>');
  else if(wantLib&&LIB.state!=='ok')parts.push('No Sounds folder is chosen, so the sound effects are silent. <button class="primary" data-n="libpick">Choose Sounds folder…</button> (10 Library\\Music and sound\\Shared Sound Effects)');
  b.hidden=!parts.length;b.innerHTML=parts.map(t=>'<div>'+t+'</div>').join('');
  b.onclick=async e=>{const a=e.target.dataset&&e.target.dataset.n;if(!a)return;if(a==='fs')$('#bFolder').click();else if(a==='lib')await LIB.allow();else if(a==='libpick')await LIB.pick();setTimeout(()=>{MX.need();prepareMix($('#mxConv').checked).then(()=>{if(curPage()==='mix'){MX.renderTl();MX.renderInsp()}})},400)}};
MX.pps=()=>+(prefs.mxpps||40);
MX.xToT=function(cx){const r=$('#mxInner').getBoundingClientRect();return Math.max(0,(cx-r.left)/this.pps())};
MX.cue=id=>mixOf().cues.find(q=>q.id===id);
MX.open=function(){
  this.render();LIB.render($('#mxLib'),'mix');
  if(!this.poll)this.poll=setInterval(()=>{if(!this.on&&!this.dragging&&!document.hidden)this.pull()},4000);
  this.pull(true);this.need();
  if(!this.wroteAll){this.wroteAll=true;writeMissingPlans()}
  prepareMix($('#mxConv').checked).then(miss=>{this.renderTl();this.renderInsp()});
};
MX.onScene=function(){this.stop();this.pos=0;this.sel=null;this.seam=0;this.undo=[];this.redo=[];DLGBUF.clear();if(curPage()==='mix')this.open()};
MX.soft=function(){if(curPage()!=='mix'||this.dragging||this._sq)return;this._sq=requestAnimationFrame(()=>{this._sq=0;this.renderTl();this.renderSeams()})};
MX.render=function(){if(!S.story||!st())return;this.renderTl();this.renderSeams();this.renderInsp();this.renderSet();this.planTxt()};
MX.renderTl=function(){
  const pps=this.pps(),items=dlgItems(),m=mixOf(),end=mixEnd(),W=Math.max(($('#mxLanes').clientWidth||800),Math.ceil((end+8)*pps));
  const inner=$('#mxInner');inner.style.width=W+'px';
  const step=pps>=80?1:pps>=30?2:pps>=14?5:10;let rh='';for(let t=0;t*pps<W;t+=step)rh+='<i style="left:'+(t*pps)+'px">'+fmtLen(t)+'</i>';$('#mxRuler').innerHTML=rh;
  const lane=k=>inner.querySelector('.mx-lane[data-lane="'+k+'"]');
  lane('dlg').innerHTML=items.map((it,i)=>{const w=Math.max(4,(it.end-it.start)*pps);return'<div class="mx-blk dl" data-it="'+i+'" style="left:'+(it.start*pps)+'px;width:'+w+'px;--c:'+colorOf(it.tr)+(it.off?';opacity:.35':'')+'" title="'+esc((it.line?'Line '+it.line+' · ':'')+it.tr.name+': '+lineText(null,it.line||0))+'">'+esc(it.tr.name)+'<small>'+esc(it.line?lineText(null,it.line):it.c.name||'')+'</small></div>'}).join('');
  const sp=speech(items);
  for(const [k,,col] of LANES){const qs=m.cues.filter(q=>q.lane===k);
    lane(k).innerHTML=(k!=='fx'&&qs.some(q=>q.duck!==false)?'<div class="mx-duck">'+sp.map(([a,b])=>'<b style="left:'+(Math.max(0,a-0.1)*pps)+'px;width:'+((b-a+0.3)*pps)+'px"></b>').join('')+'</div>':'')+
      qs.map(q=>{const t=cueAt(q,items),len=cueLen(q,items);return'<div class="mx-blk'+(q.loop?' loop':'')+(q.id===this.sel?' sel':'')+'" data-q="'+esc(q.id)+'" style="left:'+(t*pps)+'px;width:'+Math.max(10,len*pps)+'px;--c:'+col+(q.mute?';opacity:.4':'')+'" title="'+esc((q.name||q.sound||q.file)+' · '+fmt(t)+(q.line?' · tied to line '+q.line:''))+'">'+(q._miss?'⚠ ':'')+esc(q.name||q.sound||q.file)+'<small>'+(q.gain?q.gain+' dB · ':'')+(q.line?'line '+q.line:fmt(t))+'</small>'+(len*pps>=28?'<span class="rz" aria-hidden="true"></span>':'')+'</div>'}).join('');
    const n=$('#mxN-'+k);if(n)n.textContent=qs.length?qs.length+' sound'+(qs.length>1?'s':''):'Drop sounds here'}
  $('#mxDlgN').textContent=items.length?items.length+' line'+(items.length>1?'s':''):'Nothing recorded';
  $('#mxLen').textContent=fmtLen(end);
  this.ph();
};
MX.ph=function(){const p=$('#mxPh');if(p)p.style.left=(this.pos*this.pps())+'px';const t=$('#mxTc');if(t)t.textContent=fmt(this.pos)};
MX.setPos=function(t){this.pos=Math.max(0,t);this.ph()};
MX.renderSeams=function(){
  readBar();
  const items=dlgItems(),P=scenes()[S.scene],box=$('#mxSeams');if(!box)return;
  if(!items.length){box.innerHTML='<p class="mx-empty">Record some lines and their timing shows up here.</p>';return}
  this.seam=Math.max(0,Math.min(items.length-2,this.seam));
  const lastLine=it=>it.lineEnd||it.line||0;let h='';
  items.forEach((it,i)=>{
    if(i>0){const sfx=P.lines.map((l,k)=>({l,n:k+1})).filter(x=>x.l.sfx&&x.n>lastLine(items[i-1])&&x.n<(it.line||0));for(const x of sfx)h+='<div class="sm-ln" style="opacity:.7"><span class="n">'+x.n+'</span><span class="w">SFX</span><span class="t"><i>'+esc(x.l.text)+'</i></span><span></span></div>'}
    const txt=it.line?(it.lineEnd>it.line?lineText(null,it.line)+' … (to line '+it.lineEnd+')':lineText(null,it.line)):(it.c.name||'');
    h+='<div class="sm-ln" id="mxl'+i+'"><span class="n">'+(it.line||'')+'</span><span class="w" style="color:'+colorOf(it.tr)+'">'+esc(it.tr.name)+'</span><span class="t">'+esc(txt)+'</span><button data-a="pl" data-i="'+i+'" aria-label="Play line '+(it.line||'')+'">▶</button></div>';
    if(i<items.length-1){const g=airAfter(it,items[i+1]);h+='<div class="seam'+(i===this.seam?' sel':'')+'" data-i="'+i+'"><span class="val">'+(g<0?'overlap ':'gap ')+(g>=0?'+':'−')+Math.abs(g).toFixed(2)+' s</span><button data-a="j" data-i="'+i+'">▶ Join</button><button data-a="g-0.1" data-i="'+i+'">− 0.1</button><button data-a="g-0.02" data-i="'+i+'">− 0.02</button><button data-a="g0.02" data-i="'+i+'">+ 0.02</button><button data-a="g0.1" data-i="'+i+'">+ 0.1</button></div>'}});
  box.innerHTML=h;
};
MX.markSeam=function(scroll){document.querySelectorAll('#mxSeams .seam').forEach(s=>s.classList.toggle('sel',+s.dataset.i===this.seam));if(scroll){const e=document.querySelector('#mxSeams .seam.sel');if(e)e.scrollIntoView({block:'center',behavior:'smooth'})}};
/* Dec 13 2026: the joins measure the air between the words, not between the clip edges. A clip carries a little silence at each end,
   so tightening stopped at the edge of the silence and the buttons seemed to do nothing. */
const VB=new Map();
function voiceIn(c){const tk=typeof T!=='undefined'&&T.get(c.takeId);const len=c.out-c.in;if(!tk)return{on:0,off:len};
  const key=c.takeId+'|'+c.in+'|'+c.out;if(VB.has(key))return VB.get(key);
  const d=tk.data,sr=tk.sr,i0=Math.max(0,Math.floor(c.in*sr)),i1=Math.min(d.length,Math.floor(c.out*sr)),hop=Math.round(sr*0.01),fr=[];
  for(let i=i0;i+hop<=i1;i+=hop){let q=0;for(let j=i;j<i+hop;j++)q+=d[j]*d[j];fr.push(10*Math.log10(q/hop+1e-12))}
  const mx=Math.max(...fr,-120),thr=Math.max(mx-35,-62);let a=fr.findIndex(x=>x>thr),b=-1;for(let k=fr.length-1;k>=0;k--)if(fr[k]>thr){b=k;break}
  const r=a<0?{on:0,off:len}:{on:Math.max(0,a*0.01),off:Math.min(len,(b+1)*0.01)};if(VB.size>500)VB.clear();VB.set(key,r);return r}
function airAfter(a,b){return (b.start+voiceIn(b.c).on)-(a.start+voiceIn(a.c).off)}
MX.adj=function(i,d){
  const items=dlgItems(),a=items[i],b=items[i+1];if(!a||!b)return;
  const picLed=typeof TP!=='undefined'&&TP.places&&TP.places.length;
  if(picLed){
    /* v29: widen moves the line after the join later, and nudges the next lines along only if it would run into them; tighten never goes past the end of the line before */
    if(d<0)d=Math.max(d,Math.min(0,0.05-airAfter(a,b)));if(Math.abs(d)<0.0005)return; /* tighten until the words are 0.05 s apart */
    this.push();pushUndo();b.c.start=r3(Math.max(0,b.c.start+d));b.c.spaced=true;
    if(d>0){let prevEnd=b.c.start+b.c.out-b.c.in;for(let k=i+2;k<items.length;k++){const it=items[k],need=prevEnd+0.05-it.c.start;if(need<=0.0005)break;it.c.start=r3(it.c.start+need);it.c.spaced=true;prevEnd=it.c.start+it.c.out-it.c.in}}
    this.seam=i;this.dirty();bgDirty=true;this.renderTl();this.renderSeams();this.join(i);return}
  d=Math.max(d,a.start-b.start);if(Math.abs(d)<0.0005)return;
  this.push();pushUndo();const s=sc(),from=b.start-0.0005;
  for(const c of s.clips)if(c!==a.c&&c.start>=from)c.start=r3(Math.max(0,c.start+d));
  for(const q of mixOf().cues)if(q.line==null&&q.at>=from)q.at=r3(q.at+d);
  this.seam=i;this.dirty();bgDirty=true;this.renderTl();this.renderSeams();this.join(i);
};
MX.join=function(i){const items=dlgItems(),a=items[i],b=items[i+1];if(!a||!b)return;this.seam=i;this.markSeam();this.play(Math.max(a.start,a.end-2.5),Math.min(b.end,b.start+2.5)+0.05,true)};
MX.key=function(e){
  const k=e.key,mod=e.ctrlKey||e.metaKey;
  if(mod&&(k==='z'||k==='Z')){e.shiftKey?this.doRedo():this.doUndo();return true}
  if(mod&&(k==='y'||k==='Y')){this.doRedo();return true}
  if(mod||e.altKey)return false;
  const q=this.cue(this.sel),items=dlgItems();
  if(k===' '||k==='k'||k==='K'){if(this.on)this.stop();else this.play(this.pos);return true}
  /* a frame at a time while paused: , back and . forward (24 fps), Home to the top */
  if(k===','||k==='.'||k==='<'||k==='>'){const back=k===','||k==='<';this.inch((back?-1:1)*(e.shiftKey||k==='<'||k==='>'?1:1/24));return true}
  if(k==='Home'){if(this.on)this.stop();this.pos=0;this.ph();if(typeof picSeek==='function')picSeek(0);return true}
  if(k==='j'||k==='J'){this.join(this.seam);return true}
  if(k==='ArrowLeft'||k==='ArrowRight'){const d=(k==='ArrowLeft'?-1:1)*(e.shiftKey?0.02:0.1);if(q){this.push();anchor(q,cueAt(q,items)+d,items);this.dirty();this.renderTl();this.renderInsp()}else this.adj(this.seam,d);return true}
  if(k==='ArrowUp'||k==='ArrowDown'){this.seam=Math.max(0,Math.min(items.length-2,this.seam+(k==='ArrowUp'?-1:1)));this.markSeam(true);return true}
  if((k==='Delete'||k==='Backspace')&&q){this.delSel();return true}
  if(k==='Escape'){if(this.on)this.stop();else if(this.sel){this.sel=null;this.renderTl();this.renderInsp()}else LIB.stopPrev();return true}
  if(k==='Home'){this.stop();this.setPos(0);$('#mxLanes').scrollLeft=0;return true}
  if(k==='End'){this.setPos(mixEnd());return true}
  if(k==='+'||k==='='||k==='-'||k==='_'){const z=$('#mxZoom');z.value=Math.max(6,Math.min(160,Math.round(this.pps()*(k==='-'||k==='_'?1/1.4:1.4))));z.oninput({target:z});return true}
  return false;
};

/* drag and resize */
MX.down=function(e){
  if(e.button!==0)return;const b=e.target.closest('.mx-blk');
  if(!b){if(e.target.closest('.mx-lane')){this.setPos(this.xToT(e.clientX));if(this.sel){this.sel=null;this.renderTl();this.renderInsp()}}return}
  if(b.dataset.it!=null){const i=+b.dataset.it,it=dlgItems()[i];if(it){this.setPos(it.start);this.seam=Math.max(0,i-1);this.markSeam(true)}return}
  const q=this.cue(b.dataset.q);if(!q)return;e.preventDefault();
  if(this.sel!==q.id){this.sel=q.id;inner_sel(q.id);this.renderInsp()}
  const items=dlgItems(),pps=this.pps(),x0=e.clientX,t0=cueAt(q,items),len0=cueLen(q,items),rz=!!e.target.closest('.rz');
  const snaps=[];for(const it of items){snaps.push(it.start,it.end);const W=wordsOf(it.c);if(W)for(const w of W)snaps.push(it.start+w.s)}
  let moved=false;this.dragging=true;b.setPointerCapture(e.pointerId);
  const move=ev=>{const dx=ev.clientX-x0;if(!moved&&Math.abs(dx)<3)return;if(!moved){moved=true;this.push()}
    if(rz){let L=Math.max(0.1,len0+dx/pps);if(!q.loop){const nat=q.dur||(cueBufNow(q)||{}).duration;if(nat)L=Math.min(L,nat)}q.length=r3(L);b.style.width=Math.max(10,L*pps)+'px'}
    else{let t=Math.max(-0.5,t0+dx/pps);if(!ev.altKey){for(const s of snaps)if(Math.abs((s-t)*pps)<8){t=s;break}}q._drag=r3(t);b.style.left=(t*pps)+'px';const sm=b.querySelector('small');if(sm)sm.textContent=fmt(t)}};
  const up=ev=>{b.removeEventListener('pointermove',move);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',up);this.dragging=false;
    if(moved){if(!rz){const t=q._drag;delete q._drag;anchor(q,t,dlgItems());const tgt=document.elementFromPoint(ev.clientX,ev.clientY),ln=tgt&&tgt.closest('.mx-lane');if(ln&&ln.dataset.lane!=='dlg'&&ln.dataset.lane!==q.lane){q.lane=ln.dataset.lane;if(q.lane==='fx')delete q.duck;else if(q.duck==null)q.duck=true}}this.dirty()}
    this.renderTl();this.renderInsp()};
  b.addEventListener('pointermove',move);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);
};
function inner_sel(id){document.querySelectorAll('#mxInner .mx-blk.sel').forEach(x=>x.classList.remove('sel'));const b=document.querySelector('#mxInner .mx-blk[data-q="'+CSS.escape(id)+'"]');if(b)b.classList.add('sel')}

/* adding and removing */
MX.add=function(src,t){
  if(!S.story||!st())return null;const items=dlgItems(),it=src.sound?LIB.byId.get(src.sound):null;
  const lane=src.lane||(it?LIB.laneFor(it):'mus');
  const q={id:uid(),lane,name:src.name||src.sound||(src.file||'').split('/').pop(),gain:lane==='mus'?-8:lane==='amb'?-6:0,fadeIn:lane==='fx'?0:1,fadeOut:lane==='fx'?0:1.5,loop:lane==='amb',length:null};
  if(src.sound)q.sound=src.sound;else q.file=src.file;if(lane!=='fx')q.duck=true;
  anchor(q,t==null?this.pos:t,items);this.push();mixOf().cues.push(q);this.sel=q.id;this.dirty();
  cueBuf(q).then(b=>{if(b){q.dur=r3(b.duration);delete q._miss}else q._miss=true;if(curPage()==='mix'){this.renderTl();this.renderInsp()}});
  if(curPage()==='mix'){this.renderTl();this.renderInsp()}return q;
};
MX.addFile=async function(f,lane,t){
  if(!/^audio\//.test(f.type)&&!AUDIO_EXT.test(f.name))return toast('That isn\'t an audio file.');
  const ab=await f.arrayBuffer();try{await decode(ab.slice(0))}catch(e){return toast("Couldn't read "+f.name+'.')}
  const ext=(f.name.match(/\.[a-z0-9]+$/i)||['.wav'])[0].toLowerCase(),nm=slug(f.name.replace(/\.[^.]+$/,''))||'sound';let file;
  if(FS.state==='ok'){file='mix/files/'+nm+ext;try{FS.busy++;await fsWrite(storyDef(S.story).titleId+'/'+file,new Uint8Array(ab))}catch(e){fsFail(e);file=null}finally{FS.busy--}}
  if(!file){const id=uid();await idbPut('meta','mixfile:'+id,{name:f.name,type:f.type,data:ab});file='idb:'+id;toast('Kept in this browser. Choose a recordings folder in Settings and new files go there too.',6000)}
  FILEBUF.delete(file);this.add({file,lane,name:f.name.replace(/\.[^.]+$/,'')},t);
};
MX.delSel=function(){const m=mixOf(),i=m.cues.findIndex(q=>q.id===this.sel);if(i<0)return;this.push();m.cues.splice(i,1);this.sel=null;this.dirty();this.renderTl();this.renderInsp()};

/* undo for the mix: cues and line timing together */
MX.snap=whole=>JSON.stringify({whole:whole?snapClips():undefined,starts:sc().clips.map(c=>[c.id,c.start]),cues:mixOf().cues,duck:mixOf().duck,level:mixOf().level});
MX.push=function(){this.undo.push(this.snap());if(this.undo.length>120)this.undo.shift();this.redo=[]};
MX.restore=function(j){const o=JSON.parse(j);if(o.whole)restoreSnap(o.whole);const m=mixOf(),cl=sc().clips;if(o.starts){const at=new Map(o.starts);for(const c of cl)if(at.has(c.id))c.start=at.get(c.id)}else if(o.clips){const at=new Map(o.clips.map(c=>[c.id,c.start]));for(const c of cl)if(at.has(c.id))c.start=at.get(c.id)}m.cues=o.cues;m.duck=o.duck;m.level=o.level;DLGBUF.clear();this.dirty();bgDirty=true;this.render()};
/* what brings back what's here now. A step that was a conversion stays one */
MX.back=function(j){const w=JSON.parse(j).whole,x=JSON.parse(this.snap(!!w));if(w){const cv=JSON.parse(w).cv;if(cv)x.whole=JSON.stringify({...JSON.parse(x.whole),cv})}return JSON.stringify(x)};
MX.doUndo=function(){if(!this.undo.length)return toast('Nothing to undo.',1800);const j=this.undo.pop();this.redo.push(this.back(j));this.restore(j)};
MX.doRedo=function(){if(!this.redo.length)return toast('Nothing to redo.',1800);const j=this.redo.pop();this.undo.push(this.back(j));this.restore(j)};

/* inspector and settings */
MX.renderInsp=function(){
  const el=$('#mxInsp');if(!el)return;const q=this.cue(this.sel);
  if(!q){el.innerHTML='<h2>Sound</h2><p class="mx-empty">Pick a sound on the timeline to set its level, fades and length. Drag it to move it; it stays tied to the nearest line before it, so it follows when the timing changes.</p>';return}
  const items=dlgItems(),t=cueAt(q,items),len=cueLen(q,items),nat=q.dur||(cueBufNow(q)||{}).duration;
  el.innerHTML='<div class="row" style="justify-content:space-between;margin:0"><h2 style="margin:0">'+esc(q.name||q.sound||q.file)+'</h2><span class="row" style="margin:0"><button data-a="hear" title="Hear it in the mix">▶ In the mix</button>'+(q.sound?'<button data-a="solo" title="Hear the sound on its own">▶ Alone</button>':'')+'<button data-a="dup">Duplicate</button><button data-a="del" title="Remove (Delete)">Remove</button></span></div>'+
  '<p class="hint" style="margin:8px 0 0">'+(q._miss?'⚠ Can\'t find this sound. Allow or choose the Sounds folder in Settings. ':'')+esc(q.sound?'Library: '+q.sound:'File: '+q.file)+' · starts '+fmt(t)+(q.line!=null?', '+(q.offset>=0?q.offset.toFixed(2)+' s after':(-q.offset).toFixed(2)+' s before')+' line '+q.line+' starts':'')+'</p>'+
  '<div class="grid">'+
   '<label>Lane<select data-k="lane">'+LANES.map(l=>'<option value="'+l[0]+'"'+(l[0]===q.lane?' selected':'')+'>'+l[1]+'</option>').join('')+'</select></label>'+
   '<label>Level <output>'+(q.gain>0?'+':'')+(q.gain||0)+' dB</output><input type="range" data-k="gain" min="-36" max="12" step="0.5" value="'+(q.gain||0)+'"></label>'+
   '<label>Fade in <output>'+(q.fadeIn||0).toFixed(1)+' s</output><input type="range" data-k="fadeIn" min="0" max="8" step="0.1" value="'+(q.fadeIn||0)+'"></label>'+
   '<label>Fade out <output>'+(q.fadeOut||0).toFixed(1)+' s</output><input type="range" data-k="fadeOut" min="0" max="8" step="0.1" value="'+(q.fadeOut||0)+'"></label>'+
   '<label>Length, seconds<input type="number" data-k="length" min="0.1" step="0.1" value="'+(q.length>0?q.length:'')+'" placeholder="'+len.toFixed(1)+(q.loop?' (to the end)':' (whole sound)')+'"></label>'+
   '<label>Starts at line<input type="number" data-k="line" min="1" step="1" value="'+(q.line||'')+'"></label>'+
   '<label>Seconds after the line starts<input type="number" data-k="offset" step="0.05" value="'+(q.offset||0)+'"></label>'+
   '<label class="cb"><input type="checkbox" data-k="loop"'+(q.loop?' checked':'')+'> Loop it</label>'+
   (q.lane!=='fx'?'<label class="cb"><input type="checkbox" data-k="duck"'+(q.duck!==false?' checked':'')+'> Duck under speech</label>':'')+
   '<label class="cb"><input type="checkbox" data-k="mute"'+(q.mute?' checked':'')+'> Mute</label>'+
  '</div>'+(nat?'<p class="hint" style="margin:14px 0 0">The sound runs '+nat.toFixed(2)+' s.'+(q.length>0?' <button class="linkish" data-a="natural">Use its whole length</button>':'')+'</p>':'');
};
MX.inspInput=function(e,commit){
  const k=e.target.dataset.k,q=this.cue(this.sel);if(!k||!q)return;const v=e.target.type==='checkbox'?e.target.checked:e.target.value;
  if(!this._editing){this.push();this._editing=true}if(commit)this._editing=false;
  if(k==='gain'||k==='fadeIn'||k==='fadeOut'){q[k]=+v;const o=e.target.parentNode.querySelector('output');if(o)o.textContent=k==='gain'?((+v>0?'+':'')+v+' dB'):(+v).toFixed(1)+' s'}
  else if(k==='lane'){q.lane=v;if(v==='fx')delete q.duck;else if(q.duck==null)q.duck=true}
  else if(k==='length')q.length=v===''?null:Math.max(0.1,+v);
  else if(k==='line'){if(!commit)return;q.line=v===''?null:Math.max(1,Math.round(+v));if(q.line==null)q.at=cueAt(q,dlgItems())}
  else if(k==='offset'){if(!commit)return;q.offset=r3(+v||0)}
  else q[k]=v;
  this.dirty();this.renderTl();if(commit||e.target.type==='checkbox'||k==='lane')this.renderInsp();
  if(this.on&&commit)this.play(this.pos);
};
MX.renderSet=function(){
  const m=mixOf(),el=$('#mxSet');if(!el)return;
  $('#mxSetSum').textContent=(m.level?'Lines levelled':'Lines as recorded')+' · music ducks '+m.duck.mus+' dB · ambience '+m.duck.amb+' dB';
  el.innerHTML='<label class="cb"><input type="checkbox" data-s="level"'+(m.level?' checked':'')+'> Even out the lines (gently)</label>'+
   
   '<label>Music under speech <output>'+m.duck.mus+' dB</output><input type="range" data-s="mus" min="-30" max="0" step="1" value="'+m.duck.mus+'"></label>'+
   '<label>Ambience under speech <output>'+m.duck.amb+' dB</output><input type="range" data-s="amb" min="-30" max="0" step="1" value="'+m.duck.amb+'"></label>';
};
MX.setInput=function(e,commit){const k=e.target.dataset.s,m=mixOf();if(!k)return;if(!this._editing){this.push();this._editing=true}if(commit)this._editing=false;
  if(k==='level')m.level=e.target.checked;else if(k==='room')m.room=e.target.checked;else{m.duck[k]=+e.target.value;const o=e.target.parentNode.querySelector('output');if(o)o.textContent=e.target.value+' dB'}
  this.dirty();if(commit)this.renderSet();if(this.on&&commit)this.play(this.pos)};

/* playback */
MX.play=async function(from,until,isJoin){
  this.stop();stopPlay();try{stopTake()}catch(e){}LIB.stopPrev();await ensureCtx();
  const conv=$('#mxConv').checked,miss=await prepareMix(conv);if(miss.length&&!this._warned){this._warned=true;toast(miss.length+' sound'+(miss.length>1?'s':'')+' can\'t be found and won\'t play. Check the Sounds folder in Settings.',6000)}
  const end=mixEnd();if(until==null)until=end+0.6;if(from>=until-0.05)from=0;
  const ctx=A.ctx,lim=ctx.createDynamicsCompressor();lim.threshold.value=-3;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=0.002;lim.release.value=0.12;lim.connect(A.master);
  const when=ctx.currentTime+0.06,o={from,when,until,conv},g=buildMix(ctx,o);for(const k in g.bus)g.bus[k].connect(lim);
  this.live={...g,lim,when,from,until,isJoin,back:isJoin?this.pos:null};this.on=true;$('#mxPlay').textContent='❚❚ Pause';$('#mxPlay').classList.add('on');
  const items=dlgItems();
  const tick=()=>{if(!this.on)return;const L=this.live,p=L.from+(ctx.currentTime-L.when);
    if(p>=L.until){this.stop();return}
    this.pos=Math.max(0,p);this.ph();
    const ln=$('#mxLanes'),x=this.pos*this.pps();if(x>ln.scrollLeft+ln.clientWidth-40||x<ln.scrollLeft)ln.scrollLeft=x-ln.clientWidth*0.2;
    let cur=-1;items.forEach((it,i)=>{if(p>=it.start&&p<it.end)cur=i});if(cur!==this._cur){this._cur=cur;document.querySelectorAll('#mxSeams .sm-ln.playing').forEach(e=>e.classList.remove('playing'));const e=document.getElementById('mxl'+cur);if(e)e.classList.add('playing')}
    this.raf=requestAnimationFrame(tick)};tick();
};
MX.stop=function(){
  if(!this.on)return;const L=this.live;this.on=false;cancelAnimationFrame(this.raf);
  for(const s of L.srcs){try{s.stop()}catch(e){}try{s.disconnect()}catch(e){}}for(const n of L.nodes)try{n.disconnect()}catch(e){}try{L.lim.disconnect()}catch(e){}
  if(L.back!=null)this.pos=L.back;this.live=null;this._cur=null;document.querySelectorAll('#mxSeams .sm-ln.playing').forEach(e=>e.classList.remove('playing'));
  const b=$('#mxPlay');if(b){b.textContent='▶ Play';b.classList.remove('on')}this.ph();
  setTimeout(()=>this.pull(),300); // take in any change that arrived while it played
};

/* saving the plan file */
MX.dirty=function(){const m=mixOf();m.updatedAt=Date.now();m.by='booth';markDirty();clearTimeout(this.wt);const si=S.scene,story=S.story;PLANS_DUE.add(story+'|'+si);this.wt=setTimeout(plansOut,1200);this.planTxt()};
MX.planTxt=function(){const e=$('#mxPlan');if(!e||!S.story||!st())return;const m=mixOf();
  e.textContent=FS.state==='ok'?'Plan: '+fsName()+'\\'+planPath().replace(/\//g,'\\')+(this.savedAt?' · saved '+new Date(this.savedAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',second:'2-digit'}):'')+(m.by&&m.by!=='booth'?' · last change by '+m.by:''):'Choose a recordings folder in Settings so Claude and GPT can read and edit this mix.'};
/* Dec 15 2026: every plan with a change waiting goes out, whichever title is open by then. The timer used to give up if he'd moved on to another title */
async function plansOut(){for(const k of [...PLANS_DUE]){if(FS.state!=='ok')return;const i=k.lastIndexOf('|'),story=k.slice(0,i),si=+k.slice(i+1);PLANS_DUE.delete(k);if(story===S.story)await writePlan(si);else if(S.stories[story]&&storyDef(story))await writePlanAway(story,si)}}
/* the plan of a title that isn't open: written only if the file is still the one Voice Magic last saw. If somebody else changed it, theirs is taken in when he opens the title */
async function writePlanAway(story,si){
  if(FS.state!=='ok'||window.__lvmSecond)return false;const prev=S.story;let obj,path;S.story=story;try{if(!S.parsed[story])S.parsed[story]=parseScript(st().script||'');if(!scenes()[si]||!sceneOf(si))return false;path=planPath(si);obj=planObj(si)}finally{S.story=prev}
  try{FS.busy++;const f=await planFile(path);if(f&&MX.known[path]!==f.lastModified)return false;await fsWrite(path,JSON.stringify(obj,null,2));MX.known[path]=(await fsReadFile(path)).lastModified;await phAdd(path,obj);return true}
  catch(e){PLANS_DUE.add(story+'|'+si);fsFail(e);return false}finally{FS.busy--}}
/* "It isn't there" and "it can't be read just now" are different: only the first means a new file may be written */
async function planFile(path){try{return await fsReadFile(path)}catch(e){if(e&&e.name==='NotFoundError')return null;throw e}}
async function writePlan(si,force){
  si=si==null?S.scene:si;if(!S.story||!scenes()||!scenes()[si]||!sceneOf(si))return false; /* a page that's gone since the change was made: its plan failed, and that was told as "Couldn't write to the folder" */
  if(FS.state==='err'||FS.state==='need')PLANS_DUE.add(S.story+'|'+si);
  if(FS.state!=='ok'||window.__lvmSecond)return false;const path=planPath(si),story=S.story;
  try{FS.busy++;
    const f=await planFile(path);
    if(f&&!force){if(await pullPlan(si,f))return false} // someone else changed it first: theirs wins
    if(S.story!==story){PLANS_DUE.add(story+'|'+si);clearTimeout(MX.wt);MX.wt=setTimeout(plansOut,1200);return false}
    if(f){const t=await f.text();let bad=false;try{JSON.parse(t)}catch(e){bad=!!t.trim()} /* a plan that can't be read is never written over: somebody may still be saving it. If it's still broken half a minute later it's kept beside the new one */
      if(bad){if(!MX.bad[path]||MX.bad[path].t!==t){MX.bad[path]={t,at:Date.now()};planLater(story,si);return false}if(Date.now()-MX.bad[path].at<30000){planLater(story,si);return false}
        const d=new Date(),p=n=>String(n).padStart(2,'0'),keep=path.replace(/\.mix\.json$/,'')+'.couldnt-read_'+d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'_'+p(d.getHours())+p(d.getMinutes())+p(d.getSeconds())+'.txt';await fsWrite(keep,t);delete MX.bad[path];toast('The mix plan in the folder couldn\'t be read, so Voice Magic wrote a fresh one and kept the old file beside it.',9000)}else delete MX.bad[path]}
    const obj=planObj(si),txt=JSON.stringify(obj,null,2);
    if(f&&!force){try{const old=JSON.parse(await f.text());if(planKey(old)===planKey(obj)&&JSON.stringify(old.check||null)===JSON.stringify(obj.check||null)){MX.known[path]=f.lastModified;return true}}catch(e){}}
    await fsWrite(path,txt);const g=await fsReadFile(path);MX.known[path]=g.lastModified;await phAdd(path,obj);if(si===S.scene){MX.savedAt=Date.now();MX.planTxt()}return true}
  catch(e){PLANS_DUE.add(story+'|'+si);fsFail(e);return false}finally{FS.busy--}
}
function planLater(story,si){PLANS_DUE.add(story+'|'+si);clearTimeout(MX.wt);MX.wt=setTimeout(plansOut,10000)}
/* Dec 16 2026: plan files are named by the page's number. A plan made before a page was added or moved is about another page now: it's known by its words, and goes there. Returns the page it's about; -1: none of them */
function planPage(o,si){const T=(o.lines||[]).filter(l=>l&&l.text&&(l.who||!l.note)).map(l=>l.text);if(!T.length)return si;const fit=P=>{const L=new Set(P.lines.map(l=>l.text));return T.filter(t=>L.has(t)).length/T.length},P=scenes();if(!P[si]||!P[si].lines.length)return si;const here=fit(P[si]);if(here>=0.34)return si;let b=-1,bf=here;P.forEach((q,i)=>{const f=fit(q);if(f>bf){bf=f;b=i}});return b>=0?b:here>0?si:-1}
async function pullProposal(si){
  si=si==null?S.scene:si;const story=S.story,path=planPath(si),dirp=path.slice(0,path.lastIndexOf('/')),pre=path.slice(path.lastIndexOf('/')+1).replace(/\.mix\.json$/,'')+'.from-';
  let d;try{d=FS.dir;for(const p of dirp.split('/'))d=await d.getDirectoryHandle(p)}catch(e){return false}
  let best=null;for await(const [name,h] of d.entries()){if(h.kind!=='file'||!name.startsWith(pre)||!/\.json$/i.test(name))continue;const f=await h.getFile();if(!best||f.lastModified>best.f.lastModified)best={name,f}}
  if(!best)return false;const key=dirp+'/'+best.name;if(MX.known[key]!=null&&best.f.lastModified<=MX.known[key])return false;MX.known[key]=best.f.lastModified;
  if(MX.known[key+'#seen']==null&&MX.known['#boot'+si]==null){/* first look this session: only take it if it's newer than the scene's mix */}
  let o;try{o=JSON.parse(await best.f.text())}catch(e){toast(best.name+' isn\'t valid JSON, so the booth left the mix alone.',8000);return false}
  if(S.story!==story){delete MX.known[key];return false}
  const m=mixOf(sceneOf(si));if(m.fromFile===best.name+'@'+best.f.lastModified)return false;
  if(best.f.lastModified<=(m.updatedAt||0)&&m.fromFile)return false;
  o=await mergePlan(o,si,path);if(S.story!==story||A.recording||A.saving){delete MX.known[key];return false}
  try{const r=applyPlan(o,si,o.updatedBy||best.name.replace(/^.*\.from-/,'').replace(/\.json$/i,''));m.fromFile=best.name+'@'+best.f.lastModified;toast('New sound plan from '+(o.updatedBy||'GPT')+' ('+best.name+'): '+r.cues+' sound'+(r.cues===1?'':'s')+'.'+(o.both?' Where you\'d both changed something, yours stayed.':'')+' Undo puts it back.',8000);await writePlan(si,true);prepareMix($('#mxConv').checked).then(()=>{if(curPage()==='mix'){MX.renderTl();MX.renderInsp()}});return true}
  catch(e){toast('Couldn\'t use '+best.name+': '+(e.message||e),8000);return false}
}
async function pullPlan(si,f){
  si=si==null?S.scene:si;const path=planPath(si),story=S.story;
  if(!f){try{f=await fsReadFile(path)}catch(e){return false}}
  let txt;try{txt=await f.text()}catch(e){return false}
  if(MX.known[path+'#txt']===txt)return false;MX.known[path+'#txt']=txt;MX.known[path]=f.lastModified;
  let o;try{o=JSON.parse(txt)}catch(e){toast('The mix plan file for this scene isn\'t valid JSON, so the booth left it alone: '+(e.message||e),8000);return false}
  if(S.story!==story)return false;
  {const mine=planObj(si);if(!o.picture&&mine.picture)o.picture=mine.picture; // a plan that doesn't name a picture leaves the picture alone
  if(planKey(o)===planKey(mine))return false}
  if(!o.updatedBy||o.updatedBy==='booth'){setTimeout(()=>writePlan(si,true),0);return false} // the booth's own file, older than what's on screen: the screen wins
  {const to=planPage(o,si);if(to!==si){const name=path.replace(/\.mix\.json$/,'')+'.for-another-page_'+Date.now()+'.json';try{await fsWrite(name,txt)}catch(e){delete MX.known[path+'#txt'];fsFail(e);return false}
    if(S.story!==story){delete MX.known[path+'#txt'];return false}
    if(to<0)toast('The mix plan '+o.updatedBy+' saved for this page has none of its lines in it, so it wasn\'t used. It\'s kept in the mix folder.',9000);
    else{const q=await mergePlan(o,to,path);if(S.story!==story||A.recording||A.saving){delete MX.known[path+'#txt'];return false}const prev=S.scene;S.scene=to;const u=S.undo,r=S.redo,mu=MX.undo,mr=MX.redo;S.undo=[];S.redo=[];MX.undo=[];MX.redo=[];try{applyPlan(q,to)}finally{S.scene=prev;S.undo=u;S.redo=r;MX.undo=mu;MX.redo=mr}markDirty();PLANS_DUE.add(story+'|'+to);toast('Mix plan by '+o.updatedBy+' is about '+(scenes()[to].title||'page '+(to+1))+', which has a new number now. It went there.',9000)}
    setTimeout(()=>writePlan(si,true),0);clearTimeout(MX.wt);MX.wt=setTimeout(plansOut,900);return false}}
  o=await mergePlan(o,si,path);if(S.story!==story||A.recording||A.saving){delete MX.known[path+'#txt'];return false}
  try{const r=applyPlan(o,si);markDirty();toast('Mix plan updated by '+o.updatedBy+': '+r.cues+' sound'+(r.cues===1?'':'s')+(r.moved.length?', line'+(r.moved.length>1?'s ':' ')+r.moved.join(', ')+' moved':'')+(r.picture?', and the picture':'')+'.'+(o.both?' Where you\'d both changed something, yours stayed.':'')+' Undo puts it back.',7000);
    setTimeout(()=>writePlan(si,true),0);prepareMix($('#mxConv').checked).then(()=>{if(curPage()==='mix'){MX.renderTl();MX.renderInsp()}});return true}
  catch(e){toast('Couldn\'t use the mix plan file: '+(e.message||e),8000);return false}
}
MX.pull=async function(first){if(this.pullBusy||FS.state!=='ok'||!S.story||A.recording||A.saving||jobOn())return;this.pullBusy=true;try{const got=(await pullProposal())||(await pullPlan());if(!got&&first)await writePlan()}finally{this.pullBusy=false}};
async function writeMissingPlans(){if(FS.state!=='ok')return;const s=st();for(let si=0;si<scenes().length;si++){if(si===S.scene||!s.scenes[si])continue;const path=planPath(si);let f=null;try{f=await fsReadFile(path)}catch(e){}if(!f&&(s.scenes[si].clips.length||(s.scenes[si].mix&&s.scenes[si].mix.cues.length)))await writePlan(si,true)}}

/* ---------- files for Claude and GPT ---------- */
let guideDone=false;
async function writeGuide(){if(guideDone||FS.state!=='ok')return;guideDone=true;try{FS.busy++;await fsWrite('BOOTH-GUIDE.md',BOOTH_GUIDE)}catch(e){guideDone=false}finally{FS.busy--}}
async function writeSoundsIndex(){if(FS.state!=='ok'||!LIB.items.length)return;try{FS.busy++;await fsWrite('booth-sounds.json',JSON.stringify({format:'lazarus-booth-sounds/1',folder:LIB.root?LIB.root.name:'',scannedAt:new Date(LIB.at||Date.now()).toISOString(),count:LIB.items.length,sounds:LIB.items.map(i=>({id:i.id,name:i.desc||null,category:i.cat,tags:i.tags||[],duration:i.dur?r3(i.dur):null,loop:!!i.loop,lufs:i.lufs==null?null:i.lufs,peakDb:i.peakDb==null?null:i.peakDb,path:i.path,lane:LANE_JSON[LIB.laneFor(i)]}))},null,1))}catch(e){}finally{FS.busy--}}
const BOOTH_GUIDE=`# Lazarus Voice Magic: guide for Claude and GPT

This folder is the booth's recordings folder. The booth (index.html in Chrome) reads and writes it. You can work on a scene's mix by editing one JSON file here. The booth notices within a few seconds, shows the author a note, and Undo takes it back.

## What's here

| Path | What it is | You may |
|---|---|---|
| BOOTH-GUIDE.md | This guide. The booth rewrites it. | read |
| booth-state.json | Everything in the booth: stories, scenes, clips, cast, mixes. | read only |
| booth-sounds.json | Every sound in Shared Sound Effects, by id: its description, tags, length, loudness (LUFS and peak) and the lane it suits. | read only |
| booth-sounds-catalog.json | The catalog's tags and measured loudness, which the booth folds into its library. The Hub keeps it. | read only |
| scripts/ | One script file per story or short. The booth lists each one in its story picker. | add and edit |
| <titleId>/takes/ | One WAV per take, the moment it's recorded. | read only |
| <titleId>/exports/ | Stems for ElevenLabs and Sound & Music, and listening copies. | read only |
| <titleId>/mix/scene-NN.mix.json | The mix plan for scene NN. | read and edit |
| <titleId>/mix/scene-NN.from-gpt-vN.json | A new mix plan from GPT, in the same format. GPT can't edit files in place, so it adds a new one each time; the booth takes the newest. | add |
| <titleId>/mix/scene-NN.check.json | The booth's mix check after every change: loudness, peaks per lane, and lines where a sound crowds the voice. | read only |
| <titleId>/mix/notes/ | The author's voice notes, pinned to moments (their words are in the plan's notes). | read only |
| <titleId>/mix/picture/ | The cut, and shots/ with a frame of every shot, a contact sheet and shots.json. | read only |
| <titleId>/mix/files/ | Music or sound files the mix uses that aren't in the library. | add files |
| <titleId>/mixes/ | Finished mixes: stereo WAV, a stem per lane, a mix sheet. | read only |
| <titleId>/casting/casting.json | The casting board: every role's brief, candidates, scores, notes and who's cast. | read only |
| <titleId>/casting/ | Casting sheets to share (HTML with voice samples). | read only |

Never delete or rename anything here. Never change booth-state.json; the booth overwrites it.

## Scripts: scripts/<id>.md

Every .md or .txt file in scripts/ becomes a story in the booth's picker, under its group. Scripts live only here in Drive; they never go into the public page.

\`\`\`
---
title: Harbor
id: harbor
note: 422
group: Shorts
---
## Harbor
MACHINE POET: Rowed out past the breakwater at dawn.
MACHINE POET: Found a brass bell nobody claimed.
SFX: A bell, far off.
\`\`\`

- **id** names the folder its takes, exports and mix go in. Never change it once recording has started.
- One line per take: NAME: text. ## starts a scene. SFX: is a cue, not recorded. A & B: is both speaking.
- Editing a file changes the booth's copy only while nothing is recorded for it. After that, the author edits the script in the booth.
- Machine Poet shorts: the speaker is MACHINE POET, one line per beat of the Note.

## The mix plan: <titleId>/mix/scene-NN.mix.json

\`\`\`json
{
  "format": "lazarus-booth-mix/1",
  "scene": 3,
  "updatedAt": "2026-12-10T21:14:05.000Z",
  "updatedBy": "booth",
  "settings": { "levelDialogue": true, "duckMusicDb": -14, "duckAmbienceDb": -8 },
  "lines": [
    { "line": 1, "who": "NARRATOR", "text": "…", "start": 0.0, "end": 3.42 },
    { "line": 2, "sfx": true, "text": "Door beep.", "start": null, "end": null }
  ],
  "cues": [
    { "id": "c1", "lane": "effects", "sound": "door-access-beep", "line": 2, "offset": 0.0,
      "gain": 0, "fadeIn": 0, "fadeOut": 0, "loop": false, "length": null },
    { "id": "c2", "lane": "ambience", "sound": "institution-room-tone", "line": 1, "offset": -1.0,
      "gain": -6, "fadeIn": 1, "fadeOut": 1.5, "loop": true, "length": null, "duck": true },
    { "id": "c3", "lane": "music", "file": "mix/files/theme.wav", "line": 9, "offset": 0.5,
      "gain": -8, "fadeIn": 2, "fadeOut": 3, "loop": false, "length": 24, "duck": true }
  ]
}
\`\`\`

**lines** are the script, with each recorded line's start and end in seconds. Script lines marked sfx are cues in the script, not recorded. To move one line, change its start; the lines after it stay where they are. Leave the rest of lines alone.

**cues** are the sounds. Each one:

- **lane**: effects, ambience or music. Music and ambience duck under speech; effects don't.
- **sound**: an id from booth-sounds.json. Or **file**: a path under this title's folder, such as mix/files/theme.wav. Put the file there first.
- **line** and **offset**: where it starts. It starts offset seconds after that line starts (negative is before). On an sfx line or a line not recorded yet, it starts 0.25 s after the last recorded line before it ends. Tie every cue to a line so it follows when the timing changes. With line null, **at** is the start in seconds from the top of the scene.
- **gain**: dB, -60 to 12. 0 is the sound as it is in the library.
- **fadeIn**, **fadeOut**: seconds.
- **loop**: true repeats it. A loop with length null runs to 1.5 s after the last line.
- **length**: seconds, or null for the whole sound.
- **duck**: music and ambience only. false keeps it at full level under speech.
- **id**: keep the ids you find. New cues need any unique id.
- **name**, **note**: optional labels for the author.

**word** (optional, with line): tie the cue to the Nth word of that line (1 = first word); offset is then seconds after that word starts. Word times are in each line's **words**, when the booth has found them.

**notes** are the author's notes, pinned to a moment (**at**, seconds on the timeline). Act on them, then set **reply** to one line saying what you changed and **done** to true. Never delete a note or change its text. You can add your own note (text and at) to flag something for him.

**picture**: the cut's start on the timeline and its length, and **shots**: every shot with its start, end and a frame (a JPEG path under this title's folder). Lay sounds to the shots. **check**: the latest mix check; the full report is the check file.

**at** in each cue is written by the booth so you can read the timing; it's ignored when line is set.

**scene-NN.read.wav** sits beside each plan: the scene's dialogue as it stands (mono, 48 kHz, full quality), written by the booth when the lines change. Eye Magic times its shots to it; you can listen to it too.

**handoff** (read only): when this mix last went to the Editor and where. If you change the mix after that, add a note saying so; the author hands it off again.

When you save: set **updatedBy** to your name (claude or gpt) and **updatedAt** to now. Keep the file valid JSON. The booth checks every few seconds while the Mix page is open, and when the author comes back to it. If it can't parse the file it says so and leaves the mix as it was.

## Health (booth-health.json)\n\n**booth-health.json** in the recordings folder is the booth's own check of each scene: lines on top of each other, lines out of script order, a line in use twice, a take on a line that's gone, a translation that no longer covers its take, a take with no audio. \"issues\" are what it couldn't put right; \"fixed\" is what it put right by itself. Read it before you work on a title, and tell the Hub about any issue.\n\n## The company (company.json)

**company.json** in the recordings folder lists every voice in the Machine Poet company, for any project. Casting is not tied to a title: a voice joins the company once, and each project's roles pick from it. Read it to know who is available and where each voice has worked (credits). The booth rewrites it; don't edit it. To propose a voice, write **company.from-claude.json** (or -gpt) beside it: {"updatedBy":"claude","voices":[{"name":"...","voiceId":"...","notes":"..."}]}. The booth adds new names within seconds and never removes anyone; only the author takes a voice out.

## Levels

Dialogue is levelled line by line to about -20 dB RMS, then everything gets 4 dB of make-up, so speech sits near -16. Effects at gain 0 play as they are in the library (most are peaked near -1 dB, loops near -26 LUFS). Start ambience around -6, music around -8, and adjust. The export limits the mix at -1 dB.

## Working in the booth in a browser

- Pages: index.html#record, #tracks, #mix, #listen, #voices, #sounds, #export, #settings.
- window.LVM in the page console: LVM.page(), LVM.go('mix'), LVM.scene(), LVM.openScene(n), LVM.plan() (this scene's plan), LVM.applyPlan(plan), LVM.sounds(), LVM.casting(), LVM.play(), LVM.stop(), LVM.exportMix().
- Every button has a plain label or title. The sidebar buttons carry data-page.

## The author's rules that apply here

- Never write the author's or the voice actor's real names. The voice actor is Lucky Guff.
- Nothing paid without the cost stated and the author's OK. Every AI tool used gets a row in the AI Log.
- Don't delete, rename or reorganize files.
`;

/* ---------- window.LVM: a handle for agents in the browser ---------- */
const API={
  version:'20',
  page:()=>curPage(),go:p=>{go(p);return curPage()},
  story:()=>({id:S.story,title:storyDef(S.story).title,titleId:storyDef(S.story).titleId,scenes:scenes().map((p,i)=>({scene:i+1,title:p.title,lines:p.lines.length}))}),
  scene:()=>({scene:S.scene+1,title:scenes()[S.scene].title}),
  openScene:async n=>{await openScene((+n||1)-1);return S.scene+1},
  plan:n=>planObj(n==null?S.scene:(+n-1)),
  applyPlan:(o,by)=>applyPlan(typeof o==='string'?JSON.parse(o):o,S.scene,by||'agent'),
  sounds:q=>{const w=String(q||'').toLowerCase();return LIB.items.filter(i=>!w||(i.id+' '+i.cat).toLowerCase().includes(w)).map(i=>({id:i.id,category:i.cat,lane:LANE_JSON[LIB.laneFor(i)]}))},
  casting:()=>roleNames().map(n=>({role:n,brief:roleOf(n).brief,cast:castOf(n).voiceName||null,candidates:roleOf(n).cands.map(c=>({name:c.name,score:c.score,out:c.out,notes:c.notes}))})),
  play:from=>{go('mix');MX.play(from==null?MX.pos:+from)},stop:()=>MX.stop(),
  exportMix:()=>{go('mix');return exportMix()}
};

/* Dec 12 2026: the ↻ Refresh button. Saves, then loads the newest Voice Magic past every cache (no Ctrl+Shift+R). */
function refreshInit(){
  try{const u=new URL(location.href);if(u.searchParams.has('fresh')){u.searchParams.delete('fresh');history.replaceState(null,'',u.pathname+(u.search||'')+u.hash)}}catch(e){}
  const b=$('#bRefresh');if(!b)return;
  b.onclick=async()=>{
    if(A.recording){toast('Stop recording first (R), then refresh.',4000);return}
    b.disabled=true;b.textContent='Saving…';
    try{if(MX.on)MX.stop()}catch(e){}
    try{await saveStateNow()}catch(e){}
    for(let i=0;i<30&&FS.busy>0;i++)await new Promise(r=>setTimeout(r,100));
    window.__refreshing=true;b.textContent='Loading…';
    const u=new URL(location.href);u.searchParams.set('fresh',Date.now().toString(36));location.replace(u.toString())};
}
