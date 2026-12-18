/* ====================================================================
   v22: scripts from the folder. Any .md or .txt in the recordings
   folder's scripts\ folder becomes a story in the picker. Scripts stay
   private in Drive and never go into the public page. The Hub (or GPT)
   drops a file there and the booth picks it up.
   ==================================================================== */
const XS={defs:[],busy:false,at:0,newer:{}};
function xsParse(name,text){
  text=String(text||'').replace(/\r\n?/g,'\n');const meta={};
  const fm=text.match(/^---\n([\s\S]*?)\n---\n?/);if(fm){for(const l of fm[1].split('\n')){const m=l.match(/^\s*([A-Za-z]+)\s*:\s*(.*)$/);if(m)meta[m[1].toLowerCase()]=m[2].trim()}text=text.slice(fm[0].length)}
  const base=name.replace(/\.(md|txt)$/i,'');const id=slug(meta.id||base);if(!id)return null;
  const title=meta.title||base.replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase());
  return{id:'x-'+id,title,titleId:id,script:text.trim()+'\n',group:meta.group||meta.kind||'Shorts',note:meta.note||'',status:(meta.status||'').toLowerCase(),voice:meta.voice||'',order:isFinite(+meta.order)&&meta.order!==''?+meta.order:999,file:'scripts/'+name,ext:1};
}
function xsAdd(def){const i=DATA.stories.findIndex(s=>s.id===def.id);if(i>=0)DATA.stories[i]=def;else{const b=DATA.stories.findIndex(s=>s.id==='blank');if(b>=0)DATA.stories.splice(b,0,def);else DATA.stories.push(def)}}
async function xsBoot(){const r=await idbGet('meta','xstories');if(r&&Array.isArray(r.defs)){XS.defs=r.defs;XS.at=r.at||0;for(const d of r.defs)xsAdd(d)}}
async function xsScan(quiet){
  if(FS.state!=='ok'||XS.busy)return;XS.busy=true;const found=[];
  try{let dir;try{dir=await FS.dir.getDirectoryHandle('scripts')}catch(e){dir=null}
    if(dir)for await(const [name,h] of dir.entries()){if(h.kind!=='file'||!/\.(md|txt)$/i.test(name)||/^(readme|_)/i.test(name))continue;try{const d=xsParse(name,await(await h.getFile()).text());if(d&&d.script.trim()&&!(d.status==='done'&&!(S.stories[d.id]&&S.stories[d.id].scenes.some(x=>x.clips.length))))found.push(d)}catch(e){}}
    found.sort((a,b)=>a.order-b.order||a.title.localeCompare(b.title));const busy=id=>(A.recording||A.saving||jobOn())&&S.story===id; /* nothing about the title he's recording changes until he stops; the next look takes it in */
    for(const d of found){if(busy(d.id))continue;const i=DATA.stories.findIndex(x=>x.id===d.id);if(i>=0)DATA.stories.splice(i,1)}
    const was=new Map(XS.defs.map(d=>[d.id,d])),added=[],changed=[];
    for(const d of found){const o=was.get(d.id);if(busy(d.id))continue;if(!o)added.push(d.title);else if(o.script!==d.script||o.title!==d.title)changed.push(d);xsAdd(d)}
    // a script changed in the folder comes in by itself (Dec 12 2026). Takes follow their words; takes of words that are gone are set aside.
    // The booth remembers which folder text it last took (scriptSrc), so an edit made in the booth isn't overwritten until the folder changes again.
    const took=[];for(const d of found){const s=S.stories[d.id];if(!s)continue;if(s.script===d.script){s.scriptSrc=d.script;continue}
      if(s.scriptSrc===d.script||busy(d.id))continue;const rec=s.scenes.some(x=>x.clips.length);
      if(!rec){s.script=d.script;S.parsed[d.id]=parseScript(d.script);while(s.scenes.length<S.parsed[d.id].length)s.scenes.push({tracks:null,clips:[],exports:0});S.parsed[d.id].forEach((p,i)=>ensureTracks(s,i,p));s.scriptSrc=d.script;if(S.story===d.id)openScene(Math.min(S.scene,scenes().length-1));toast(d.title+': the new script from the folder is in.',6000);continue}
      const r=applyScriptText(d.id,d.script);s.scriptSrc=d.script;delete XS.newer[d.id];took.push(d.title);if(S.story===d.id){S.cue=Math.min(S.cue,Math.max(0,(scenes()[S.scene]||{lines:[1]}).lines.length-1));openScene(Math.min(S.scene,scenes().length-1))}scriptToast(d.title,r,true)}
    if(took.length)markDirty();
    for(const d of found){if(!S.stories[d.id])initStory(d.id);
      // voice: MACHINE POET = Lucy Guff; OTHER = Name  (fills an empty cast only)
      if(d.voice){const st_=S.stories[d.id];for(const part of d.voice.split(';')){const m=part.match(/^\s*(.+?)\s*=\s*(.+?)\s*$/);if(!m)continue;const ch=m[1].toUpperCase();const prev=S.story;S.story=d.id;const c=castOf(ch);if(!c.voiceName){const tv=troupeFind(m[2]);c.voiceName=tv?tv.name:m[2];c.voiceId=(tv&&tv.id)||'';c.convert=!(tv&&tv.live)}S.story=prev}}}
    // a script marked done leaves the picker unless it has recordings
    for(const d of XS.defs)if(!busy(d.id)&&!found.some(f=>f.id===d.id)&&!(S.stories[d.id]&&S.stories[d.id].scenes.some(x=>x.clips.length))){const i=DATA.stories.findIndex(x=>x.id===d.id);if(i>=0)DATA.stories.splice(i,1)}
    XS.defs=found.map(f=>busy(f.id)&&was.get(f.id)||f).concat(XS.defs.filter(d=>!found.some(f=>f.id===d.id)&&(busy(d.id)||S.stories[d.id]&&S.stories[d.id].scenes.some(x=>x.clips.length))));XS.at=Date.now();
    await idbPut('meta','xstories',{at:XS.at,defs:XS.defs});
    if(S.story&&!storyDef(S.story)&&!busy(S.story))await openStory(DATA.stories[0].id);
    renderPickers();if(added.length&&!quiet)toast('New in the story list: '+added.slice(0,4).join(', ')+(added.length>4?' and '+(added.length-4)+' more':'')+'.',6000);
    if(added.length||changed.length)markDirty();
  }catch(e){if(!quiet)toast("Couldn't read the scripts folder: "+(e&&e.message||e),6000)}
  finally{XS.busy=false}
}
function storyOptions(){
  const groups=[];const add=(g,s)=>{let x=groups.find(y=>y.g===g);if(!x)groups.push(x={g,list:[]});x.list.push(s)};
  for(const s of DATA.stories)add(s.ext?(s.status==='working'?(s.group||'Shorts')+' · in the works':(s.group||'Shorts')):s.id==='blank'?'Other':'Stories',s);
  groups.sort((a,b)=>(a.g==='Other')-(b.g==='Other'));
  return groups.map(x=>'<optgroup label="'+esc(x.g)+'">'+x.list.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===S.story?' selected':'')+'>'+esc(s.title)+(s.note?' · Note '+esc(s.note):'')+'</option>').join('')+'</optgroup>').join('');
}
function shortsInit(){
  const _rp=renderPickers;renderPickers=function(){_rp();$('#storySel').innerHTML=storyOptions()};renderPickers();
  const _fu=fsUi;let scanned=false;fsUi=function(){_fu();if(FS.state==='ok'&&!scanned){scanned=true;xsScan(true)}};
  if(FS.state==='ok'){scanned=true;xsScan(true)}
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&FS.state==='ok'&&Date.now()-XS.at>20000)xsScan()});
  setInterval(()=>{if(!document.hidden&&FS.state==='ok'&&!A.recording&&Date.now()-XS.at>12000)xsScan(true)},15000);
}

/* ---------- Translate: the keepers go to the cast voice in one press, come back onto the tracks, and the Mix page takes them ---------- */
/* a line needs no translating when its character is cast as Lucky Guff live, or set to use as recorded */
function asRecorded(storyId,name){const c=((S.stories[storyId]||{}).cast||{})[name];if(!c)return false;const tv=troupeFind(c.voiceName);return!!(tv&&tv.live)||c.convert===false}
function trState(){
  const s=sc(),P=scenes()[S.scene],need=[];let keep=0,conv=0,total=0;const trN=c=>(s.tracks.find(t=>t.id===c.trackId)||{}).name;
  P.lines.forEach((l,i)=>{if(!l.speakers.length)return;total++;const ks=s.clips.filter(c=>!c.muted&&c.cue!=null&&i>=c.cue&&i<=(c.cueEnd!=null?c.cueEnd:c.cue)&&(s.tracks.find(t=>t.id===c.trackId)||{}).role==='char');if(ks.length){keep++;if(ks.every(c=>convNow(c,(st().cast||{})[trN(c)])||asRecorded(S.story,trN(c))))conv++}else need.push(i+1)});
  const voices=[...new Set(s.tracks.filter(t=>t.role==='char'&&!asRecorded(S.story,t.name)&&s.clips.some(c=>c.trackId===t.id&&!c.muted)).map(t=>castOf(t.name).voiceName).filter(Boolean))];
  return{total,keep,conv,need,voices};
}
function trRender(){
  const b=$('#bTranslate');if(!b||!S.story||!st())return;const t=trState(),v=t.voices.length===1?t.voices[0].split(/ - |,/)[0]:t.voices.length?'the cast':'';
  b.textContent=t.conv&&t.conv===t.keep&&!t.need.length?'✓ Translated':'Translate'+(v?' → '+v:'');
  b.title=t.total?t.keep+' of '+t.total+' lines have a keeper; '+t.conv+' translated. Sends the keepers to ElevenLabs and brings them back onto the tracks.':'No lines to translate.';
  b.disabled=!t.keep||A.recording||!!XI.job;if(XI.job)b.textContent='Translating…';b.classList.toggle('primary',!!t.keep&&t.conv<t.keep);
  const m=$('#mxTranslate');if(m){m.hidden=!t.keep||t.conv===t.keep;m.textContent='Translate the mix'+(v?' → '+v:'');m.title=(t.keep-t.conv)+' line'+(t.keep-t.conv===1?'':'s')+' to translate. Sends your keepers to ElevenLabs and brings them back onto the mix.'}
}
async function translateScene(){
  if(A.recording)return toast('Stop recording first.');const t=trState();if(!t.keep)return toast('Keep a take of each line first.');
  if(!t.voices.length)return toast('Pick a voice on the Casting or Voices page first.',6000);
  if(t.need.length&&!await ask('Some lines have no keeper',(t.need.length===1?'Line ':'Lines ')+t.need.slice(0,12).join(', ')+(t.need.length>12?'…':'')+' '+(t.need.length===1?'has':'have')+' no keeper yet. Translate the '+t.keep+' that do? You can translate the rest later.','Translate these'))return;
  if(XI.job)return toast('Voice Magic is still translating '+XI.job+'. One at a time, so nothing is paid for twice.',6000);
  const story0=S.story,si0=S.scene,here=()=>S.story===story0&&S.scene===si0;
  if(typeof tpTidy==='function')await tpTidy(true);if(!here())return;
  const bs=[$('#bTranslate'),$('#mxTranslate')].filter(Boolean),was=bs.map(b=>b.textContent);bs.forEach(b=>{b.disabled=true;b.textContent='Translating…'});
  const before=t.conv;try{await convertFlow('scene')}finally{bs.forEach((b,i)=>{b.disabled=false;b.textContent=was[i]})}const after=inScene(story0,si0,trState);trRender();
  if(after.conv<=before&&after.conv<after.keep&&XI.credErr&&!/user_read/i.test(XI.credErr)){flash('Nothing was translated',(XI.credErr?'ElevenLabs said: '+XI.credErr+'. ':'')+'The lines are as you recorded them. Check the ElevenLabs key on the Voices page.','warn',15000)}
  if(after.conv>before||XI.did){const m=mixOf(S.stories[story0].scenes[si0]);m.translated={at:Date.now(),voices:after.voices};prefs.mxConv=true;savePrefs();const cb=$('#mxConv');if(cb)cb.checked=true;DLGBUF.clear();
    if(here()){if(FS.state==='ok')await writePlan(si0,true)}else{PLANS_DUE.add(story0+'|'+si0);await plansOut()}markDirty();
    if(!here()||A.recording)return toast('Translated '+after.conv+' of '+after.total+' lines of '+((storyDef(story0)||{}).title||'the other title')+'. They\'re on its Mix page.',9000);
    toast('Translated '+after.conv+' of '+after.total+' lines. They\'re on the Mix page now'+(FS.state==='ok'?', and the mix plan in the folder is ready for GPT\'s sound.':'.'),9000);go('mix')}
}
function translateInit(){
  const b=document.createElement('button');b.id='bTranslate';b.textContent='Translate';b.onclick=translateScene;$('#bEditScript').before(b);
  const head=$('#pMix .mx-head');if(head){const m=document.createElement('button');m.id='mxTranslate';m.className='primary';m.hidden=true;m.onclick=translateScene;$('#mxConv').parentNode.before(m)}
  const _ui=ui;ui=function(){_ui();trRender()};const _rl=renderLines;renderLines=function(){_rl.apply(this,arguments);trRender()};
  $('#nav').addEventListener('click',()=>setTimeout(trRender,0));trRender();
}
