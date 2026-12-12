/* ====================================================================
   v21: the casting board. One card per role: the brief, the candidates
   with a sample, a score and notes, and who's cast. Casting a candidate
   writes the voice into the cast the booth converts with.
   ==================================================================== */
const CB={q:'',gender:'',age:'',results:[],busy:false,wt:null,playing:null};
function castingOf(){const s=st();if(!s.casting)s.casting={roles:{}};if(!s.casting.roles)s.casting.roles={};return s.casting}
function roleNames(){const out=[];for(const p of scenes())for(const n of sceneChars(p))if(!out.includes(n))out.push(n);for(const n of Object.keys(st().cast||{}))if(!out.includes(n))out.push(n);return out}
function roleOf(n){const c=castingOf();if(!c.roles[n])c.roles[n]={brief:'',cands:[]};if(!c.roles[n].cands)c.roles[n].cands=[];return c.roles[n]}
function roleLines(n){let k=0;for(const p of scenes())for(const l of p.lines)if(l.speakers.includes(n))k++;return k}
const sameVoice=(a,c)=>!!a&&!!c&&((a.voiceId&&c.voiceId&&a.voiceId===c.voiceId)||(a.voiceName||'').trim().toLowerCase()===(c.name||'').trim().toLowerCase());
function castSync(){
  // whoever is cast on the Voices page is always on the board
  for(const n of roleNames()){const cv=castOf(n),r=roleOf(n);if(!cv.voiceName)continue;if(!r.cands.some(c=>sameVoice(cv,c)))r.cands.unshift({id:uid(),name:cv.voiceName,voiceId:cv.voiceId||'',score:0,notes:'',out:false,at:Date.now()})}
  // the author's notes so far, once, for They Have No Interest In Us
  const c=castingOf();if(S.story==='no-interest'&&!c.seeded){c.seeded=1;
    const find=k=>roleNames().find(n=>n.toLowerCase()===k);
    const seed=(k,brief,cands)=>{const n=find(k);if(!n)return;const r=roleOf(n);if(!r.brief)r.brief=brief;for(const x of cands)if(!r.cands.some(c=>c.name.toLowerCase()===x.name.toLowerCase()||c.name.toLowerCase().startsWith(x.name.toLowerCase()+' ')))r.cands.push({id:uid(),name:x.name,voiceId:'',score:0,notes:x.notes||'',out:!!x.out,at:Date.now()})};
    seed('claude','Pompous, self-assured, aloof, deadpan, middle-aged. Salesy and vocally nimble.',[{name:'Miller - Relatable Dad Vibe',notes:'Working voice. A bit radio/DJ, but hits notes the others don\'t. May swap later.'},{name:'Phil',notes:'Interesting high-pitched contrast to Vanessa. Range uncertain.'},{name:'Odd Todd',notes:'Out.',out:true}]);
    seed('vanessa','A mature woman in her 40s.',[{name:'Camilla Montgomery',notes:'Leads. "Can live with her."'}]);
    seed('tom','An old military, general type.',[]);
  }
}
function castDirty(){markDirty();clearTimeout(CB.wt);const story=S.story;CB.wt=setTimeout(()=>{if(S.story===story)writeCastingJson()},1500)}
function stars(c){let h='<span class="cb-stars" role="group" aria-label="Score">';for(let i=1;i<=5;i++)h+='<button data-a="score" data-v="'+i+'" class="'+(i<=(c.score||0)?'on':'')+'" aria-label="'+i+' of 5" title="'+i+' of 5">★</button>';return h+'</span>'}
function renderCasting(){
  const el=$('#castBoard');if(!el||!S.story||!st())return;castSync();
  const names=roleNames(),done=names.filter(n=>castOf(n).voiceName).length;
  $('#cbSum').textContent=names.length?done+' of '+names.length+' role'+(names.length>1?'s':'')+' cast':'No speaking roles in this script yet.';
  el.innerHTML=names.map(n=>{const cv=castOf(n),r=roleOf(n),col=PALETTE[cv.color%PALETTE.length],k=roleLines(n);
    const live=troupeFind(cv.voiceName);const cs=r.cands.slice().sort((a,b)=>(sameVoice(cv,b)-sameVoice(cv,a))||(a.out-b.out)||((b.score||0)-(a.score||0))||(a.at||0)-(b.at||0));
    return'<article class="cb-card" data-n="'+esc(n)+'" style="--c:'+col+'"><header><div><h3>'+esc(n)+'</h3><span class="hint">'+k+' line'+(k===1?'':'s')+'</span></div>'+
      '<div class="cb-now">'+(cv.voiceName?'<span class="cb-cast">Cast</span> '+esc(cv.voiceName)+(live&&live.live?' · live recordings':''):'<span class="cb-open">Not cast</span>')+'</div></header>'+
      '<textarea class="cb-brief" rows="2" data-a="brief" placeholder="What this voice needs: age, energy, texture…" aria-label="Brief for '+esc(n)+'">'+esc(r.brief||'')+'</textarea>'+
      '<div class="cb-list">'+(cs.length?cs.map(c=>{const on=sameVoice(cv,c);return'<div class="cb-row'+(on?' is-cast':'')+(c.out?' is-out':'')+'" data-id="'+esc(c.id)+'">'+
        '<button class="pl" data-a="hear" aria-label="Hear '+esc(c.name)+'">▶</button>'+
        '<div class="cb-who"><b title="'+esc(c.name)+'">'+esc(c.name)+'</b>'+stars(c)+'</div>'+
        '<div class="cb-acts">'+(on?'<span class="cb-cast">★ Cast</span>':'<button data-a="cast" title="Cast this voice for '+esc(n)+'">Cast</button>')+'<button data-a="out" title="'+(c.out?'Back in the running':'Out of the running')+'">'+(c.out?'Back in':'Out')+'</button><button class="ic" data-a="del" title="Remove from the board" aria-label="Remove '+esc(c.name)+'">×</button></div>'+
        '<input type="text" class="cb-notes" data-a="notes" value="'+esc(c.notes||'')+'" placeholder="Notes" aria-label="Notes on '+esc(c.name)+'"></div>'}).join(''):'<p class="hint" style="margin:6px 0">No candidates yet. Add one below, or find voices in the library above.</p>')+'</div>'+
      '<div class="cb-add"><input type="text" list="voiceList" data-a="addname" placeholder="Add a voice: the company, your voices, or a library name" aria-label="Add a candidate for '+esc(n)+'"><button data-a="add">Add</button></div></article>'}).join('');
  renderFind();
}
function renderFind(){
  const el=$('#cbFind');if(!el)return;
  if(!xiKey()){el.innerHTML='<p class="hint" style="margin:0">Paste your ElevenLabs key on the Voices page to search the voice library and hear samples.</p>';return}
  const roles=roleNames();
  el.innerHTML=CB.busy?'<p class="hint">Searching…</p>':CB.results.length?CB.results.map((v,i)=>'<div class="cb-res" data-i="'+i+'"><button class="pl" data-a="rhear" aria-label="Hear '+esc(v.name)+'">▶</button><div style="min-width:0"><b>'+esc(v.name)+'</b><div class="hint">'+esc([v.gender,v.age&&v.age.replace(/_/g,' '),v.accent,v.use_case&&v.use_case.replace(/_/g,' ')].filter(Boolean).join(' · '))+(v.description?' — '+esc(v.description.slice(0,140)):'')+'</div></div><span class="cb-to"><select data-a="rrole" aria-label="Role">'+roles.map(n=>'<option'+(n===CB.lastRole?' selected':'')+'>'+esc(n)+'</option>').join('')+'</select><button data-a="radd"'+(roles.length?'':' disabled')+' title="Add to this role on this project">Add</button><button data-a="rco" title="Add to the company, for any project">To the company</button></span></div>').join(''):(CB.q?'<p class="hint">Nothing found. Try fewer words.</p>':'');
}
async function findVoices(){
  if(!xiKey())return renderFind();CB.busy=true;renderFind();
  try{const p=new URLSearchParams({page_size:'24'});if(CB.q)p.set('search',CB.q);if(CB.gender)p.set('gender',CB.gender);if(CB.age)p.set('age',CB.age);
    const j=await(await xi('/v1/shared-voices?'+p)).json();CB.results=(j.voices||[]).map(v=>({name:v.name,voice_id:v.voice_id,owner:v.public_owner_id,preview:v.preview_url||'',gender:v.gender,age:v.age,accent:v.accent,use_case:v.use_case,description:v.description||v.descriptive||''}));
    const cache=voiceCache();for(const v of CB.results)cache[v.name.toLowerCase()]={voice_id:v.voice_id,owner:v.owner,preview:v.preview,inAccount:false,name:v.name};voiceCacheSet(cache)}
  catch(e){CB.results=[];toast('The voice search didn\'t work: '+(e.message||e),7000)}
  CB.busy=false;renderFind();
}
async function playPreview(url,btn){
  const a=XI.audio||(XI.audio=new Audio());if(CB.playing===btn&&!a.paused){a.pause();btn.textContent='▶';btn.classList.remove('on');CB.playing=null;return}
  document.querySelectorAll('.cb-board-wrap .pl.on').forEach(b=>{b.textContent='▶';b.classList.remove('on')});
  try{stopTake()}catch(e){}LIB.stopPrev();MX.stop();try{if(a.setSinkId)await a.setSinkId(prefs.outDev||'')}catch(e){}
  a.src=url;CB.playing=btn;if(btn){btn.textContent='■';btn.classList.add('on')}a.onended=a.onpause=()=>{if(btn){btn.textContent='▶';btn.classList.remove('on')}};
  try{await a.play()}catch(e){toast('Couldn\'t play the sample.')}
}
async function hearCand(c,btn){
  const tv=troupeFind(c.name);if(tv&&tv.live)return toast('Lucky Guff\'s lines use his real recordings, so there\'s no sample here.',5000);
  if(!xiKey())return toast('Paste your ElevenLabs key on the Voices page to hear samples.',5000);
  try{const v=await resolveVoice(c.name,c.voiceId);if(!v||!v.preview)return toast('ElevenLabs has no sample for '+c.name+'.',5000);if(v.voice_id&&!c.voiceId){c.voiceId=v.voice_id;castDirty()}playPreview(v.preview,btn)}
  catch(e){toast('Couldn\'t get the sample: '+(e.message||e),7000)}
}
function addCand(n,name,voiceId){
  name=(name||'').trim();if(!name)return;const r=roleOf(n);if(r.cands.some(c=>c.name.toLowerCase()===name.toLowerCase()))return toast(name+' is already on '+n+'\'s card.');
  const tv=troupeFind(name);r.cands.push({id:uid(),name:tv?tv.name:name,voiceId:voiceId||(tv&&tv.id)||'',score:0,notes:'',out:false,at:Date.now()});castDirty();renderCasting();
}
function castCand(n,c){
  try{coAdd(c.name,c.voiceId||'','',true)}catch(e){}
  const cv=castOf(n);cv.voiceName=c.name;cv.voiceId=c.voiceId||'';const tv=troupeFind(c.name);if(tv&&tv.id&&!cv.voiceId)cv.voiceId=tv.id;cv.convert=!(tv&&tv.live);c.out=false;
  castDirty();renderCasting();try{renderCast()}catch(e){}
  toast(c.name+' is cast as '+n+'. Conversions on the Voices page use this voice now.',5000);
  if(!cv.voiceId&&xiKey())resolveVoice(c.name).then(v=>{if(v&&v.voice_id&&castOf(n).voiceName===c.name){castOf(n).voiceId=v.voice_id;c.voiceId=v.voice_id;castDirty();try{renderCast()}catch(e){}}}).catch(()=>{});
}
function castingInit(){
  const board=$('#castBoard');
  board.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.tagName==='INPUT'||b.tagName==='TEXTAREA')return;const card=b.closest('.cb-card'),n=card&&card.dataset.n,row=b.closest('.cb-row'),r=n&&roleOf(n),c=row&&r.cands.find(x=>x.id===row.dataset.id),a=b.dataset.a;
    if(a==='hear'&&c)hearCand(c,b);
    else if(a==='score'&&c){const v=+b.dataset.v;c.score=c.score===v?0:v;castDirty();row.querySelectorAll('.cb-stars button').forEach(x=>x.classList.toggle('on',+x.dataset.v<=c.score))}
    else if(a==='cast'&&c)castCand(n,c);
    else if(a==='out'&&c){c.out=!c.out;castDirty();renderCasting()}
    else if(a==='del'&&c){if(sameVoice(castOf(n),c)&&!await ask('Take '+c.name+' off the board?',c.name+' is cast as '+n+'. Removing the card leaves them cast; change the cast by casting someone else.','Remove'))return;r.cands=r.cands.filter(x=>x!==c);castDirty();renderCasting()}
    else if(a==='add'){const i=card.querySelector('[data-a=addname]');addCand(n,i.value);}});
  board.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.dataset.a==='addname'){e.preventDefault();addCand(e.target.closest('.cb-card').dataset.n,e.target.value)}});
  board.addEventListener('change',e=>{const a=e.target.dataset.a,card=e.target.closest('.cb-card');if(!card)return;const r=roleOf(card.dataset.n);
    if(a==='brief'){r.brief=e.target.value.trim();castDirty()}
    else if(a==='notes'){const c=r.cands.find(x=>x.id===e.target.closest('.cb-row').dataset.id);if(c){c.notes=e.target.value.trim();castDirty()}}});
  const go_=()=>{CB.q=$('#cbQ').value.trim();CB.gender=$('#cbGender').value;CB.age=$('#cbAge').value;findVoices()};
  $('#cbSearch').onclick=go_;$('#cbQ').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();go_()}});
  $('#cbFind').addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(!b)return;const row=b.closest('.cb-res'),v=row&&CB.results[+row.dataset.i];if(!v)return;
    if(b.dataset.a==='rhear'){if(v.preview)playPreview(v.preview,b);else toast('No sample for '+v.name+'.')}
    else if(b.dataset.a==='radd'){const n=row.querySelector('[data-a=rrole]').value;CB.lastRole=n;addCand(n,v.name,v.voice_id);toast(v.name+' added to '+n+'.',3000)}});
  $('#cbSheet').onclick=castingSheet;
}

/* the sheet for Brian, and the file for Claude and GPT */
async function castingSheet(){
  const def=storyDef(S.story),names=roleNames(),btn=$('#cbSheet');btn.disabled=true;btn.textContent='Making the sheet…';
  try{
    if(xiKey())for(const n of names)for(const c of roleOf(n).cands){if(c.out)continue;try{const v=await resolveVoice(c.name,c.voiceId);if(v){c._p=v.preview||'';if(v.voice_id&&!c.voiceId)c.voiceId=v.voice_id}}catch(e){}}
    const e_=s=>esc(s||''),okUrl=u=>/^https:\/\//.test(u||'');
    const rows=names.map(n=>{const cv=castOf(n),r=roleOf(n),cs=r.cands.filter(c=>!c.out||sameVoice(cv,c)).sort((a,b)=>(sameVoice(cv,b)-sameVoice(cv,a))||((b.score||0)-(a.score||0)));
      return'<section><h2>'+e_(n)+'</h2><p class="m">'+roleLines(n)+' lines'+(r.brief?' · '+e_(r.brief):'')+'</p>'+(cs.length?'<table>'+cs.map(c=>'<tr'+(sameVoice(cv,c)?' class="cast"':'')+'><td class="nm">'+(sameVoice(cv,c)?'★ ':'')+e_(c.name)+'</td><td>'+('★'.repeat(c.score||0)||'')+'</td><td>'+e_(c.notes)+'</td><td>'+(okUrl(c._p)?'<audio controls preload="none" src="'+e_(c._p)+'"></audio>':'')+'</td></tr>').join('')+'</table>':'<p class="m">No candidates yet.</p>')+'</section>'}).join('');
    const html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+e_(def.title)+': casting</title><style>body{font:15px/1.5 system-ui,sans-serif;margin:0 auto;max-width:900px;padding:32px 20px;color:#1b1b1b;background:#faf8f4}h1{margin:0 0 4px}h2{margin:28px 0 2px;font-size:18px}.m{color:#666;margin:0 0 10px}table{width:100%;border-collapse:collapse}td{padding:8px 8px;border-top:1px solid #e3ded4;vertical-align:middle}.nm{font-weight:700}tr.cast td{background:#f3ead2}audio{height:32px;max-width:240px}</style></head><body><h1>'+e_(def.title)+': casting</h1><p class="m">From the Lazarus Voice Magic, '+today()+'. ★ marks who is cast. Press play to hear each voice\'s ElevenLabs sample.</p>'+rows+'</body></html>';
    const name=today()+'_'+def.titleId+'_casting-sheet.html',data=new TextEncoder().encode(html);
    if(FS.state==='ok'){const p=def.titleId+'/casting/'+name;try{FS.busy++;await fsWrite(p,data);toast('Saved the casting sheet to '+fsName()+'\\'+p.replace(/\//g,'\\')+'. It opens in any browser.',9000)}catch(e){fsFail(e)}finally{FS.busy--}}
    else{dl(new Blob([data],{type:'text/html'}),name);toast('Downloaded '+name+'. Save it to Downloads\\MP Inbox.',7000)}
    for(const n of names)for(const c of roleOf(n).cands)delete c._p;writeCastingJson();
  }finally{btn.disabled=false;btn.textContent='Casting sheet to share'}
}
async function writeCastingJson(){
  if(FS.state!=='ok'||!S.story)return;const def=storyDef(S.story);
  const o={format:'lazarus-booth-casting/1',help:'Read only. The author casts in the booth. See BOOTH-GUIDE.md.',story:def.title,storyId:S.story,updatedAt:new Date().toISOString(),
    roles:roleNames().map(n=>{const cv=castOf(n),r=roleOf(n);return{role:n,lines:roleLines(n),brief:r.brief||'',cast:cv.voiceName?{name:cv.voiceName,voiceId:cv.voiceId||null}:null,candidates:r.cands.map(c=>({name:c.name,voiceId:c.voiceId||null,score:c.score||0,out:!!c.out,notes:c.notes||''}))}})};
  try{FS.busy++;await fsWrite(def.titleId+'/casting/casting.json',JSON.stringify(o,null,2))}catch(e){}finally{FS.busy--}
}
