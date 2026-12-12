/* ====================================================================
   The company: every voice we've signed, for any project. Casting is
   title-agnostic (the author, Dec 12 2026: "The casting needs to be
   independent of any project. We pick them and put them on a project,
   but the casting pool should be agnostic when it comes to title.")
   A voice joins the company once; each project's roles pick from it.
   Saved with the booth's state and as company.json in the recordings
   folder, so Claude and GPT can read it and propose additions.
   ==================================================================== */
function company(){if(!S.company)S.company={voices:[]};if(!S.company.voices)S.company.voices=[];return S.company}
const coKey=v=>((v.voiceId||'')+'|'+(v.name||'').trim().toLowerCase());
function coFind(name,id){const n=(name||'').trim().toLowerCase(),first=x=>x.split(/ - |,| \(/)[0].trim();
  return company().voices.find(v=>(id&&v.voiceId===id)||(n&&v.name.toLowerCase()===n))||company().voices.find(v=>n&&first(v.name.toLowerCase())===first(n))||null}
/* where each voice has worked: every role it's cast in, in every project */
function coCredits(v){const out=[];
  for(const sid in (S.stories||{})){const c=(S.stories[sid]||{}).cast||{},t=(storyDef(sid)||{}).title||sid;
    for(const ch in c){const x=c[ch];if(x&&((v.voiceId&&x.voiceId===v.voiceId)||(x.voiceName||'').trim().toLowerCase()===v.name.toLowerCase()))out.push(ch+' in '+t)}}
  for(const d of DATA.voices)if(d.role&&d.project&&((v.voiceId&&d.id===v.voiceId)||d.name.toLowerCase()===v.name.toLowerCase())){const s=d.role+' in '+d.project;if(!out.some(o=>o.toLowerCase()===s.toLowerCase()))out.push(s)}
  return out}
function coAdd(name,voiceId,notes,quiet){name=(name||'').trim();if(!name&&!voiceId)return null;
  const have=coFind(name,voiceId);if(have){if(voiceId&&!have.voiceId){have.voiceId=voiceId;coDirty()}if(!quiet)toast(have.name+' is already in the company.');return have}
  const tv=(typeof troupeFind==='function')?troupeFind(name):null;
  const v={id:uid(),name:(tv&&tv.name)||name||voiceId,voiceId:voiceId||(tv&&tv.id)||'',notes:notes||'',live:!!(tv&&tv.live),added:Date.now()};
  company().voices.push(v);coDirty();if(!quiet)toast(v.name+' joined the company. Cast them on any project from its Casting board.',5000);
  if(!v.voiceId&&xiKey())resolveVoice(v.name).then(r=>{if(r&&r.voice_id&&!v.voiceId){v.voiceId=r.voice_id;coDirty()}}).catch(()=>{});
  return v}
/* first run: everyone already on a project, plus the built-in troupe, joins the company */
function coSeed(){const c=company();if(c.seeded)return;c.seeded=Date.now();
  for(const d of DATA.voices)if(d.name)coAdd(d.name,d.id||'','',true);
  for(const sid in (S.stories||{})){const cs=(S.stories[sid]||{}).cast||{};for(const ch in cs){const x=cs[ch];if(x&&x.voiceName)coAdd(x.voiceName,x.voiceId||'','',true)}}
  for(const sid in (S.stories||{})){const r=((S.stories[sid]||{}).casting||{}).roles||{};for(const n in r)for(const cd of (r[n].cands||[]))if(!cd.out&&cd.name)coAdd(cd.name,cd.voiceId||'','',true)}}
let coT=null;
function coDirty(){company().updatedAt=Date.now();markDirty();clearTimeout(coT);coT=setTimeout(coWrite,1200);coRender()}
async function coWrite(){if(FS.state!=='ok')return;
  const o={format:'lazarus-company/1',help:'Every voice in the Machine Poet company, for any project. The author adds and removes voices in Voice Magic (Casting page). To propose a voice, write company.from-<you>.json beside this file: {"updatedBy":"<you>","voices":[{"name":"...","voiceId":"...","notes":"..."}]}. Voice Magic adds them and deletes nothing.',
    updatedBy:'booth',updatedAt:new Date(company().updatedAt||Date.now()).toISOString(),
    voices:company().voices.map(v=>({name:v.name,voiceId:v.voiceId||null,notes:v.notes||'',live:!!v.live,added:new Date(v.added||Date.now()).toISOString().slice(0,10),credits:coCredits(v)}))};
  try{FS.busy++;await fsWrite('company.json',JSON.stringify(o,null,2))}catch(e){}finally{FS.busy--}}
/* proposals from Claude or GPT: company.from-<who>.json; each new voice is added once, nothing is removed */
async function coPull(){if(FS.state!=='ok'||!FS.dir)return;
  try{for await(const [n,h] of FS.dir.entries()){if(h.kind!=='file'||!/^company\.from-.+\.json$/i.test(n))continue;
    const f=await h.getFile(),k='co:'+n+':'+f.lastModified;if(company()[k])continue;let o;try{o=JSON.parse(await f.text())}catch(e){continue}
    let added=0;for(const v of (o.voices||[])){if(!v||!(v.name||v.voiceId))continue;if(coFind(v.name,v.voiceId))continue;coAdd(v.name,v.voiceId||'',v.notes||'',true);added++}
    company()[k]=1;if(added){coDirty();toast(added+' voice'+(added>1?'s':'')+' added to the company by '+(o.updatedBy||n.replace(/^company\.from-|\.json$/gi,''))+'.',6000)}}}catch(e){}}
function coRender(){const el=$('#coList');if(!el)return;const vs=company().voices.slice().sort((a,b)=>a.name.localeCompare(b.name));
  $('#coSum').textContent=vs.length+' voice'+(vs.length===1?'':'s');
  el.innerHTML=vs.length?vs.map(v=>{const cr=coCredits(v);return'<div class="co-row" data-id="'+esc(v.id)+'"><button class="pl" data-a="cohear" aria-label="Hear '+esc(v.name)+'">▶</button>'+
    '<div class="co-who"><b title="'+esc(v.name)+'">'+esc(v.name)+'</b><span class="hint">'+(v.live?'Live recordings · ':'')+(cr.length?esc(cr.join(' · ')):'Not on a project yet')+'</span></div>'+
    '<input type="text" class="co-notes" data-a="conotes" value="'+esc(v.notes||'')+'" placeholder="Notes: range, energy, what they\'re right for" aria-label="Notes on '+esc(v.name)+'">'+
    '<button class="ic" data-a="codel" title="Take out of the company" aria-label="Take '+esc(v.name)+' out of the company">×</button></div>'}).join(''):'<p class="hint" style="margin:6px 0">No voices yet. Add one below or from the library search.</p>';
  try{renderVoiceList()}catch(e){}}
function coInit(){
  coSeed();
  const el=$('#coList');if(!el)return;
  el.addEventListener('click',async e=>{const b=e.target.closest('[data-a]');if(!b||b.tagName==='INPUT')return;const row=b.closest('.co-row'),v=row&&company().voices.find(x=>x.id===row.dataset.id);if(!v)return;
    if(b.dataset.a==='cohear'){if(v.live)return toast('Lucky Guff\'s lines use his real recordings, so there\'s no sample here.',5000);if(!xiKey())return toast('Paste your ElevenLabs key on the Voices page to hear samples.',5000);
      try{const r=await resolveVoice(v.name,v.voiceId);if(!r||!r.preview)return toast('ElevenLabs has no sample for '+v.name+'.',5000);if(r.voice_id&&!v.voiceId){v.voiceId=r.voice_id;coDirty()}playPreview(r.preview,b)}catch(err){toast('Couldn\'t get the sample: '+(err.message||err),7000)}}
    else if(b.dataset.a==='codel'){const cr=coCredits(v);if(!await ask('Take '+v.name+' out of the company?',(cr.length?'They stay cast where they are ('+cr.join(', ')+'). ':'')+'You can add them back any time.','Take out'))return;company().voices=company().voices.filter(x=>x!==v);coDirty()}});
  el.addEventListener('change',e=>{if(e.target.dataset.a!=='conotes')return;const v=company().voices.find(x=>x.id===e.target.closest('.co-row').dataset.id);if(v){v.notes=e.target.value.trim();coDirty()}});
  const add=()=>{const i=$('#coAddName');const s=i.value.trim();if(!s)return;const isId=/^[A-Za-z0-9]{20}$/.test(s);coAdd(isId?'':s,isId?s:'');i.value=''};
  $('#coAdd').onclick=add;$('#coAddName').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add()}});
  $('#cbFind').addEventListener('click',e=>{const b=e.target.closest('[data-a="rco"]');if(!b)return;const row=b.closest('.cb-res'),v=row&&CB.results[+row.dataset.i];if(v)coAdd(v.name,v.voice_id)});
  {let was=FS.state;const _f=fsUi;fsUi=function(){_f();if(FS.state==='ok'&&was!=='ok'){coWrite();coPull()}was=FS.state}}
  coRender();setTimeout(coWrite,3000);setInterval(()=>{if(!document.hidden)coPull()},8000);setTimeout(coPull,2500);
}
