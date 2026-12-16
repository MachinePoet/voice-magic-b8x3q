/* ====================================================================
   v26: Progress, the hand-off to the Editor, and Lucky Guff's sessions.
   ==================================================================== */

/* ---------- shared: a second and third folder (Titles, any folder he picks) ---------- */
async function dirAt(root,path,create){let d=root;for(const p of path.split('/').filter(Boolean))d=await d.getDirectoryHandle(p,{create:!!create});return d}
async function writeIn(root,path,data){const parts=path.split('/'),name=parts.pop(),d=await dirAt(root,parts.join('/'),true),fh=await d.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(data);await w.close()}
async function readIn(root,path){const parts=path.split('/'),name=parts.pop(),d=await dirAt(root,parts.join('/'));return(await d.getFileHandle(name)).getFile()}
async function permOk(h,mode){try{if(await h.queryPermission({mode})==='granted')return true;return(await h.requestPermission({mode}))==='granted'}catch(e){return false}}

/* ---------- 2. Progress ---------- */
const STAGES=[['script','Script'],['recorded','Recorded'],['translated','Translated'],['picture','Picture'],['mixed','Mixed'],['handed','Handed off']];
function sceneStats(id,si){
  const s=S.stories[id],P=(S.parsed[id]||[])[si],scn=s&&s.scenes[si];if(!P||!scn)return null;
  const trk=new Map((scn.tracks||[]).map(t=>[t.id,t]));let total=0,kept=0,conv=0,live=0;
  P.lines.forEach((l,i)=>{if(!l.speakers.length)return;total++;const ks=scn.clips.filter(c=>!c.muted&&c.cue!=null&&i>=c.cue&&i<=(c.cueEnd!=null?c.cueEnd:c.cue)&&(trk.get(c.trackId)||{}).role==='char');
    if(ks.length){kept++;const ar=c=>asRecorded(id,(trk.get(c.trackId)||{}).name);if(ks.every(c=>c.fromGuff||ar(c)||convNow(c,(s.cast||{})[(trk.get(c.trackId)||{}).name])))conv++;if(ks.some(c=>c.fromGuff||ar(c)))live++}});
  const m=scn.mix||{},cues=(m.cues||[]).length,notes=(m.notes||[]).filter(n=>!n.done).length,pic=!!(m.picture&&m.picture.dur);
  const st_={script:total>0,recorded:total>0&&kept===total,translated:total>0&&kept===total&&conv===total,picture:pic,mixed:cues>0&&notes===0&&!!m.lastExport,handed:!!m.handoff};
  let next='Record the lines';if(st_.recorded&&!st_.translated)next='Translate';else if(st_.translated&&!pic)next='Load the cut';else if(st_.translated&&pic&&!cues)next='Lay in the sound';else if(cues&&notes)next=notes+' note'+(notes>1?'s':'')+' open';else if(cues&&!m.lastExport)next='Export the mix';else if(m.lastExport&&!m.handoff)next='Hand off';else if(m.handoff)next='Done';if(!total)next='No lines yet';
  return{title:P.title,total,kept,conv,live,cues,notes,pic,st:st_,next,lastExport:m.lastExport,handoff:m.handoff,check:m.check,translated:m.translated};
}
function renderProgress(){
  const el=$('#progBoard');if(!el)return;const rows=[];
  for(const d of DATA.stories){if(d.id==='blank'||d.status==='done'||!S.stories[d.id])continue;const n=(S.parsed[d.id]||[]).length;for(let si=0;si<n;si++){const x=sceneStats(d.id,si);if(x)rows.push({d,si,x})}}
  const grp=r=>r.d.ext?(r.d.status==='working'?'Shorts · in the works':(r.d.group||'Shorts')):'Stories';const groups=[];for(const r of rows){let g=groups.find(y=>y.g===grp(r));if(!g)groups.push(g={g:grp(r),rows:[]});g.rows.push(r)}
  groups.sort((a,b)=>(b.g.includes('in the works'))-(a.g.includes('in the works')));
  const done=rows.filter(r=>r.x.st.handed).length;$('#progSum').textContent=rows.length?rows.length+' scene'+(rows.length>1?'s':'')+' · '+done+' handed off':'Nothing loaded yet.';
  el.innerHTML=groups.map(g=>'<h3 class="sub pg-h">'+esc(g.g)+'</h3><div class="pg-list">'+g.rows.map(r=>{const x=r.x,multi=(S.parsed[r.d.id]||[]).length>1;
    return'<button class="pg-row" data-id="'+esc(r.d.id)+'" data-si="'+r.si+'" title="Open it"><span class="pg-t"><b>'+esc(r.d.title)+'</b>'+(multi?'<small>'+esc(x.title)+'</small>':'')+(r.d.note?'<small>Note '+esc(r.d.note)+'</small>':'')+'</span>'+
      '<span class="pg-bar">'+STAGES.map(([k,l])=>'<i class="'+(x.st[k]?'on':'')+'" title="'+l+'"></i>').join('')+'</span>'+
      '<span class="pg-n">'+x.kept+'/'+x.total+' lines'+(x.total?' · '+Math.max(0,x.conv-x.live)+' translated':'')+(x.live?' · '+x.live+' Lucky Guff':'')+(x.cues?' · '+x.cues+' sounds':'')+'</span>'+
      '<span class="pg-next'+(x.next==='Done'?' ok':'')+'">'+esc(x.next)+'</span></button>'}).join('')+'</div>').join('')+
    '<p class="hint pg-key">'+STAGES.map(([,l],i)=>'<i class="on"></i>'+(i+1)+' '+l).join(' &nbsp; ')+'</p>';
}
function progressInit(){
  $('#progBoard').addEventListener('click',async e=>{const b=e.target.closest('.pg-row');if(!b)return;const id=b.dataset.id,si=+b.dataset.si;if(S.story!==id)await openStory(id);await openScene(si);const x=sceneStats(id,si);go(x&&x.st.recorded?'mix':'record')});
}

/* ---------- 5. Hand-off to the Editor ---------- */
const HO={dir:null};
async function titlesDir(ask_){
  if(!HO.dir){HO.dir=await idbGet('meta','titlesdir')}
  if(HO.dir&&await permOk(HO.dir,'readwrite'))return HO.dir;
  if(!ask_)return null;
  if(!window.showDirectoryPicker){toast("This browser can't write to a folder. Use Chrome or Edge.");return null}
  toast('Choose Machine Poet\\20 Titles, the folder that holds a folder for each title.',7000);
  try{const h=await showDirectoryPicker({id:'mp-titles',mode:'readwrite'});HO.dir=h;await idbPut('meta','titlesdir',h);titlesTxt();return h}catch(e){return null}
}
function titlesTxt(){const t=$('#titlesTxt');if(t)t.textContent=HO.dir?'Hand-offs go into "'+HO.dir.name+'", in each title\'s sound folder.':'Not chosen yet. Choose Machine Poet\\20 Titles; the first hand-off asks for it too.'}
function chooseFrom(title,body,options){return new Promise(res=>{const o=document.createElement('div');o.className='modal';o.innerHTML='<div class="box" role="dialog"><h3 style="margin:0 0 8px">'+esc(title)+'</h3><p class="hint" style="margin:0 0 14px">'+esc(body)+'</p><div class="pick-list">'+options.map((x,i)=>'<button data-i="'+i+'"'+(x.primary?' class="primary"':'')+'>'+esc(x.label)+'</button>').join('')+'</div><div class="row" style="margin-top:16px;justify-content:flex-end"><button data-i="-1">Cancel</button></div></div>';document.body.appendChild(o);
  o.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b&&e.target!==o)return;const i=b?+b.dataset.i:-1;o.remove();res(i<0?null:options[i].value)})})}
async function titleFolder(root){
  const s=st(),def=storyDef(S.story);if(s.handoffDir){try{return await root.getDirectoryHandle(s.handoffDir)}catch(e){}}
  try{const h=await root.getDirectoryHandle(def.titleId);s.handoffDir=def.titleId;markDirty();return h}catch(e){}
  const names=[];for await(const [n,h] of root.entries())if(h.kind==='directory')names.push(n);
  const words=(def.titleId+' '+def.title).toLowerCase().split(/[^a-z0-9]+/).filter(w=>w.length>2);
  const near=names.filter(n=>words.some(w=>n.toLowerCase().includes(w))).slice(0,8);
  const pick=await chooseFrom('Which folder is '+def.title+'?','There\'s no "'+def.titleId+'" folder in '+root.name+'. Pick the title\'s folder, or make one.',near.map(n=>({label:n,value:n})).concat([{label:'Make "'+def.titleId+'"',value:'+'+def.titleId,primary:!near.length}]));
  if(!pick)return null;const name=pick[0]==='+'?pick.slice(1):pick;const h=await root.getDirectoryHandle(name,{create:true});s.handoffDir=name;markDirty();return h;
}
async function handOff(){
  if(A.recording)return toast('Stop recording first.');const m=mixOf(),def=storyDef(S.story),P=scenes()[S.scene];
  const open=(m.notes||[]).filter(n=>!n.done).length;
  if(open&&!await ask('Hand off with notes still open?',open+' note'+(open>1?'s are':' is')+' still open on this mix. Hand it off anyway?','Hand it off'))return;
  const root=await titlesDir(true);if(!root)return;const tdir=await titleFolder(root);if(!tdir)return;
  const btn=$('#mxHandoff');btn.disabled=true;btn.textContent='Handing off…';
  try{
    const r=await exportMix({collect:true});if(!r)return;const{files,folder}=r,pic=picOf();
    const base='sound/'+folder+'/';for(const f of files)await writeIn(tdir,base+f.name,f.data);
    const extra=[];if(pic&&pic.contact&&FS.state==='ok'){try{const f=await fsReadFile(def.titleId+'/'+pic.contact);await writeIn(tdir,base+'shots/'+pic.contact.split('/').pop(),f);extra.push('shots/'+pic.contact.split('/').pop())}catch(e){}}
    if(pic&&pic.shots){await writeIn(tdir,base+'shots/shots.json',JSON.stringify({picture:pic.name,startsAt:pic.offset||0,duration:pic.dur,shots:pic.shots},null,2));extra.push('shots/shots.json')}
    const ck=CK.last&&CK.last.scene===S.scene+1?CK.last:null,L=[];
    L.push('# '+def.title+(scenes().length>1?': '+P.title:'')+' – sound for the Editor','',new Date().toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+', from the Lazarus Voice Magic.','');
    L.push('## Drop it in','');
    if(pic)L.push('- Lay **'+files[0].name+'** under **'+pic.name+'** at 0:00. It starts on the picture\'s first frame and runs exactly '+fmtLen(pic.dur)+'.');else L.push('- Lay **'+files[0].name+'** at the head of the cut. It starts with 0.5 s of lead-in before the first sound.');
    L.push('- The stems (dialogue, effects, ambience, music) line up with the mix and with each other, at the same levels, before the limiter. Use them if a line or a sound has to move.','- Stereo, 48 kHz, 24-bit WAV.'+(ck?' The mix measures '+ck.lufs+' LUFS, peak '+ck.peakDb+' dB.':''),'');
    L.push('## In this folder','');for(const f of files)L.push('- '+f.name);for(const x of extra)L.push('- '+x);L.push('');
    const ns=(m.notes||[]);if(ns.length){L.push('## Notes on this mix','');for(const n of ns)L.push('- '+fmt(n.at)+' · '+(n.done?'done':'**open**')+' · '+(n.text||'voice note')+(n.reply?' (reply: '+n.reply+')':''));L.push('')}
    L.push('The mix plan (.mix.json) is the whole mix as data: every sound, its level, fades and the line it\'s tied to.');
    await writeIn(tdir,base+'HANDOFF.md',L.join('\n')+'\n');
    m.handoff={at:Date.now(),folder:tdir.name+'/'+base};markDirty();MX.planTxt();
    toast('Handed off: '+root.name+'\\'+tdir.name+'\\sound\\'+folder+'. HANDOFF.md tells the Editor how to lay it in.',10000);
  }catch(e){toast('The hand-off didn\'t finish: '+(e&&e.message||e),9000)}
  finally{btn.disabled=false;btn.textContent='Hand off'}
}

/* ---------- 1. Lucky Guff's sessions ---------- */
const GS={ch:'MACHINE POET',sel:new Set(),guide:false};
function guffLines(id,ch){const out=[],P=S.parsed[id]||[];P.forEach((p,si)=>p.lines.forEach((l,i)=>{if(l.speakers.includes(ch))out.push({si,i,l,p})}));return out}
function guffChars(){const set=new Map();for(const d of DATA.stories){if(d.id==='blank'||!S.stories[d.id])continue;for(const p of S.parsed[d.id]||[])for(const l of p.lines)for(const c of l.speakers)set.set(c,(set.get(c)||0)+1)}return[...set.entries()].sort((a,b)=>b[1]-a[1]).map(x=>x[0])}
function renderGuff(){
  const el=$('#guffBox');if(!el)return;const chars=guffChars();if(!chars.includes(GS.ch)&&chars.length)GS.ch=chars[0];
  const ss=DATA.stories.filter(d=>d.id!=='blank'&&d.status!=='done'&&S.stories[d.id]&&guffLines(d.id,GS.ch).length);
  if(!GS.touched){GS.sel=new Set(ss.filter(d=>d.status==='working').map(d=>d.id))}
  el.innerHTML='<div class="row" style="margin:0 0 14px"><label>Lines for <select id="gsCh">'+chars.map(c=>'<option'+(c===GS.ch?' selected':'')+'>'+esc(c)+'</option>').join('')+'</select></label></div>'+
   (ss.length?'<div class="gs-list">'+ss.map(d=>{const n=guffLines(d.id,GS.ch).length,got=guffGot(d.id);return'<label class="cb gs-it"><input type="checkbox" data-id="'+esc(d.id)+'"'+(GS.sel.has(d.id)?' checked':'')+'> <b>'+esc(d.title)+'</b> <span class="hint">'+n+' line'+(n>1?'s':'')+(got?' · '+got+' already from Lucky Guff':'')+'</span></label>'}).join('')+'</div>':'<p class="hint">No lines for '+esc(GS.ch)+' yet.</p>')+
   '<label class="cb" style="margin-top:14px"><input type="checkbox" id="gsGuide"'+(GS.guide?' checked':'')+'> Include my reads as a guide for timing</label>'+
   '<div class="row" style="margin-top:18px"><button id="gsMake" class="primary">Make the session file</button><button id="gsBack">Bring in his takes…</button></div>'+
   '<p class="hint" style="margin-top:12px">Send him the session file and this link: <b>'+esc(guffUrl())+'</b>. His page has no scripts in it; the lines live only in the file you send.</p>';
  $('#gsCh').onchange=e=>{GS.ch=e.target.value;GS.touched=false;renderGuff()};
  el.querySelectorAll('.gs-it input').forEach(i=>i.onchange=()=>{GS.touched=true;i.checked?GS.sel.add(i.dataset.id):GS.sel.delete(i.dataset.id)});
  $('#gsGuide').onchange=e=>{GS.guide=e.target.checked};$('#gsMake').onclick=makeSession;$('#gsBack').onclick=importGuff;
}
const guffUrl=()=>location.origin+location.pathname.replace(/[^/]*$/,'')+'guff.html';
function guffGot(id){let n=0;for(const sc_ of S.stories[id].scenes)for(const c of sc_.clips)if(c.fromGuff&&!c.muted)n++;return n}
function b64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)}
function down16(data,sr){const r=sr/16000,n=Math.floor(data.length/r),o=new Float32Array(n);for(let i=0;i<n;i++)o[i]=data[Math.floor(i*r)];return o}
async function makeSession(){
  if(!GS.sel.size)return toast('Tick at least one story or short.');const id=uid().slice(0,8),items=[];
  for(const sid of GS.sel){const def=storyDef(sid);for(const x of guffLines(sid,GS.ch)){const scn=S.stories[sid].scenes[x.si],prev=x.p.lines[x.i-1],next=x.p.lines[x.i+1];
    const it={key:sid+'|'+x.si+'|'+(x.i+1),storyId:sid,title:def.title,titleId:def.titleId,note:def.note||null,scene:x.si+1,sceneTitle:x.p.title,line:x.i+1,char:GS.ch,text:x.l.text,before:prev?{who:prev.speakers.join(' & ')||null,text:prev.text}:null,after:next?{who:next.speakers.join(' & ')||null,text:next.text}:null};
    if(GS.guide){const c=scn.clips.find(c=>!c.muted&&c.cue===x.i&&!c.fromGuff);if(c){await loadTakes([c.takeId]);const so=srcOf(c,false),tk=so.tk;if(tk){const a=Math.max(0,Math.round((c.in-so.base)*tk.sr)),seg=tk.data.subarray(a,a+Math.round((c.out-c.in)*tk.sr));it.guide='data:audio/wav;base64,'+b64(wav16(down16(seg,tk.sr),16000))}}}
    items.push(it)}}
  const o={format:'lazarus-session/1',id,made:new Date().toISOString(),for:'Lucky Guff',voice:GS.ch,items},name=today()+'_lucky-guff-session_'+id+'.lvmsession';
  const data=JSON.stringify(o);if(FS.state==='ok'){try{FS.busy++;await fsWrite('sessions/'+name,data)}catch(e){fsFail(e)}finally{FS.busy--}}
  dl(new Blob([data],{type:'application/json'}),name);
  (st().guffSessions||(st().guffSessions=[])).push({id,at:Date.now(),lines:items.length});markDirty();
  toast('Made '+name+' with '+items.length+' line'+(items.length>1?'s':'')+'. It\'s in Downloads'+(FS.state==='ok'?' and in the recordings folder\'s sessions folder':'')+'. Send it to Lucky Guff with the link.',10000);
}
async function importGuff(){
  // his return: a folder he saved into (or the unzipped download): return.json plus the WAVs
  if(!window.showDirectoryPicker)return toast("This browser can't read a folder. Use Chrome or Edge.");
  let dir;try{dir=await showDirectoryPicker({id:'mp-guff',mode:'read'})}catch(e){return}
  let man;try{man=JSON.parse(await(await readIn(dir,'return.json')).text())}catch(e){try{for await(const [n,h] of dir.entries())if(h.kind==='directory'){try{man=JSON.parse(await(await readIn(h,'return.json')).text());dir=h;break}catch(_){}}}catch(_){}}
  if(!man||!Array.isArray(man.items))return toast('That folder has no return.json from Lucky Guff\'s page.',7000);
  let placed=0,miss=0,dup=0;const touched=new Set(),cur=S.story;pushUndo();
  const items=man.items.slice().sort((x,y)=>String(x.storyId).localeCompare(String(y.storyId))||(x.scene-y.scene)||(x.line-y.line));
  for(const it of items){const tk=(it.takes||[]);if(!tk.length)continue;const pick=tk[it.pick!=null?it.pick:tk.length-1]||tk[tk.length-1];const s=S.stories[it.storyId];if(!s){miss++;continue}
    const si=it.scene-1,scn=s.scenes[si],P=(S.parsed[it.storyId]||[])[si];if(!scn||!P){miss++;continue}const li=it.line-1,l=P.lines[li];if(!l||l.text.trim()!==String(it.text).trim()){miss++;continue}
    const gk=(man.id||'')+'|'+pick.file;if(scn.clips.some(c=>c.guffKey===gk)){dup++;continue} // already brought in
    const tr=(scn.tracks||[]).find(t=>t.name===it.char);if(!tr){miss++;continue}
    let f;try{f=await readIn(dir,pick.file)}catch(e){miss++;continue}
    let buf;try{buf=await decode(await f.arrayBuffer())}catch(e){miss++;continue}
    const data=buf.getChannelData(0).slice(),sr=buf.sampleRate,id=uid();addTake(id,data,sr);await saveTake(id,data,sr);
    const old=scn.clips.filter(c=>!c.muted&&c.cue===li&&c.trackId===tr.id);const start=old.length?Math.min(...old.map(c=>c.start)):null,oldEnd=old.length?Math.max(...old.map(c=>c.start+c.out-c.in)):null;for(const c of old)c.muted=true;
    const dur=data.length/sr;
    if(start!=null&&!staysPut(scn)){const shift=(start+dur)-oldEnd;if(Math.abs(shift)>0.01)for(const c of scn.clips)if(!old.includes(c)&&c.start>=oldEnd-0.01)c.start=Math.max(0,+(c.start+shift).toFixed(3))} // later lines move with his length
    scn.clips.push({id:uid(),trackId:tr.id,takeId:id,start:start!=null?start:0,in:0,out:+dur.toFixed(3),muted:false,cue:li,name:'Lucky Guff · line '+it.line,peak:0,fromGuff:true,guffKey:gk,at:Date.now()});
    if(FS.state==='ok'){S.story=it.storyId;const path=takePath(it.storyId,si,it.char,'lucky-guff-line-'+it.line,Date.now());S.story=cur;try{FS.busy++;await fsWrite(path,wav24(data,sr));S.files[id]=path}catch(e){}finally{FS.busy--}}
    touched.add(it.storyId+'|'+si+'|'+(start==null?'x':''));placed++}
  for(const k of touched){const [sid,si,x]=k.split('|');if(x==='x'){const prev=S.story;S.story=sid;respace(+si);S.story=prev}}
  for(const sid of new Set([...touched].map(k=>k.split('|')[0]))){const prev=S.story;S.story=sid;const c=castOf(man.voice||'MACHINE POET');c.voiceName='Lucky Guff';c.voiceId='';c.convert=false;S.story=prev}
  DLGBUF.clear();markDirty();bgDirty=true;ui();renderGuff();
  toast('Brought in '+placed+' of Lucky Guff\'s takes'+(dup?'; '+dup+' were already in':'')+(miss?'; '+miss+' didn\'t match a line (the script changed, or a file is missing)':'')+'. Your earlier takes stay underneath, muted.',10000);
}

/* ---------- wiring ---------- */
function deliverInit(){
  progressInit();
  const head=$('#pMix .mx-head');const h=document.createElement('button');h.id='mxHandoff';h.textContent='Hand off';h.title='Export the mix and put it, with the stems, shots and a note, in the title\'s folder for the Editor';h.onclick=handOff;$('#mxExport').after(h);
  // Settings: the Titles folder
  const store=$('#pStore');if(store){const d=document.createElement('div');d.innerHTML='<h3 class="sub">Titles folder (for hand-offs)</h3><p class="hint" id="titlesTxt"></p><div class="row"><button id="bTitlesPick">Choose Titles folder…</button></div>';store.appendChild(d);$('#bTitlesPick').onclick=async()=>{HO.dir=null;await idbPut('meta','titlesdir',null);await titlesDir(true);titlesTxt()};idbGet('meta','titlesdir').then(x=>{HO.dir=x||null;titlesTxt()})}
  const _po=planObj;planObj=function(si){const o=_po(si),m=mixOf(sceneOf(si==null?S.scene:si));if(m&&m.handoff)o.handoff={at:new Date(m.handoff.at).toISOString(),folder:m.handoff.folder};return o};
  const _go=go;go=function(p,q){_go(p,q);if(p==='progress')renderProgress();if(p==='export')renderGuff()};
}
