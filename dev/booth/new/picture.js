/* ====================================================================
   v23: the picture. The cut plays on the Mix page in sync with the
   mix, so the sound is laid to the video. One picture per scene.
   ==================================================================== */
const PIC={url:null,key:null,busy:false};
function picOf(si){const m=mixOf(sceneOf(si==null?S.scene:si)),p=m.picture;return p&&p.dur?p:null}
const picKey=()=>'mixpic:'+S.story+':'+S.scene;
function picEl(){return $('#mxVideo')}
async function picLoad(){setTimeout(()=>boardAnimScan(false),0);
  const p=picOf(),v=picEl();if(!v)return;const key=picKey()+(p?'|'+(p.path||p.name):'');if(PIC.key===key&&v.src)return;
  if(PIC.url){URL.revokeObjectURL(PIC.url);PIC.url=null}v.removeAttribute('src');v.load();PIC.key=key;
  if(!p){picRender();picAuto();return}
  let blob=null;PIC.loadAt=performance.now();try{if(p.path&&FS.state==='ok')blob=await fsReadFile(storyDef(S.story).titleId+'/'+p.path);else{const r=await idbGet('meta',picKey());if(r&&r.blob)blob=r.blob}}catch(e){PIC.err=e.name+': '+e.message}
  if(PIC.key!==key)return; /* a newer load started while this one read the file */
  if(!blob){if(FS.state==='ok'||!p.path)p.missing=true;else PIC.key=null;picRender();return}delete p.missing;
  PIC.url=URL.createObjectURL(blob);v.src=PIC.url;v.muted=!p.sound;v.load();picRender();
}
async function picAdd(file){
  if(!file)return;if(!/^video\//.test(file.type)&&!/\.(mp4|mov|webm|m4v)$/i.test(file.name))return toast('That isn\'t a video file.');
  const probe=document.createElement('video');probe.preload='metadata';const u=URL.createObjectURL(file);probe.src=u;
  const dur=await new Promise(res=>{probe.onloadedmetadata=()=>res(probe.duration);probe.onerror=()=>res(0);setTimeout(()=>res(0),15000)});URL.revokeObjectURL(u);
  if(!dur||!isFinite(dur))return toast('Chrome can\'t play that video. An MP4 (H.264) works best.',7000);
  MX.push();const m=mixOf(),old=m.picture;let path=null;
  if(FS.state==='ok'){const nm=slug(file.name.replace(/\.[^.]+$/,''))||'picture',ext=(file.name.match(/\.[a-z0-9]+$/i)||['.mp4'])[0].toLowerCase();path='mix/picture/'+nm+ext;
    try{FS.busy++;toast('Copying the picture into the folder…',4000);await fsWrite(storyDef(S.story).titleId+'/'+path,file)}catch(e){fsFail(e);path=null}finally{FS.busy--}}
  if(!path)await idbPut('meta',picKey(),{name:file.name,blob:file});
  m.picture={name:file.name,path,offset:old?old.offset||0:0,dur:r3(dur),sound:false,at:Date.now()};PIC.key=null;
  MX.dirty();await picLoad();MX.renderTl();toast('The picture is on the Mix page: '+file.name+', '+fmtLen(dur)+'. The mix now exports at exactly its length.',7000);
}
/* the Board Room's animatic: Eye Magic writes <titleId>_board_vN_animatic.mp4 into 20 Titles\<titleId>\board */
async function boardAnim(ask){const def=storyDef(S.story);if(!def||!def.titleId)return null;const h=window.__LVM_TITLES||await titlesDir(ask);if(!h)return{noAccess:true};
  for(const path of [def.titleId+'/board','board-tests/'+def.titleId]){let d=h;try{for(const part of path.split('/'))d=await d.getDirectoryHandle(part)}catch(e){continue}
    let best=null;for await(const [n,fh] of d.entries()){const m=n.match(/_board_v(\d+)_animatic\.mp4$/i);if(fh.kind==='file'&&m&&(!best||+m[1]>best.ver))best={name:n,ver:+m[1],fh}}if(best)return best}
  return null}
async function boardAnimScan(ask){const k=S.story+':'+S.scene,r=await boardAnim(ask);const sig=r?(r.name||'')+(r.noAccess?'!':''):'';if(PIC.boardKey===k&&PIC.boardSig===sig)return r;PIC.board=r;PIC.boardKey=k;PIC.boardSig=sig;picRender();return r}
async function useBoardAnim(){let r=PIC.board;if(!r||r.noAccess)r=await boardAnimScan(true);if(!r||r.noAccess||!r.fh)return toast(r&&r.noAccess?'Voice Magic needs the 20 Titles folder. Open Eye Magic once, or allow it when Chrome asks.':'No animatic on the board yet. Eye Magic makes one on its Board review page.',7000);
  try{const f=await r.fh.getFile();await picAdd(new File([f],r.name,{type:'video/mp4'}))}catch(e){toast("Couldn't read the animatic: "+(e&&e.message||e),6000)}}
function boardAnimRow(p){const r=PIC.board;if(!r)return'';
  if(r.noAccess)return'<p class="hint" style="margin-top:12px"><button class="linkish" id="mxBoardAnim">Look for the board\'s animatic</button> in the 20 Titles folder.</p>';
  if(p&&p.name===r.name)return'<p class="hint" style="margin-top:12px">This is the board\'s latest animatic (v'+r.ver+').</p>';
  const was=p&&/_board_v(\d+)_animatic\.mp4$/i.exec(p.name||'');
  return'<p class="hint" style="margin-top:12px">'+(was?'<b>A newer animatic is on the board: v'+r.ver+'.</b> ':'The board has an animatic (v'+r.ver+'). ')+'<button class="linkish" id="mxBoardAnim">Use it</button></p>'}
function picRender(){
  const box=$('#mxPic');if(!box)return;const p=picOf(),m=mixOf();
  box.classList.toggle('has',!!p&&!p.missing);
  $('#mxPicInfo').innerHTML=p?
    '<h2>'+esc(p.name)+'</h2><p class="hint">'+fmtLen(p.dur)+(p.missing?' · <b class="lbad">Can\'t find the file. Load it again.</b>':'')+'</p>'+
    '<label class="mx-field">Picture starts at, seconds on the timeline<input type="number" id="mxPicOff" step="0.04" value="'+(p.offset||0)+'"></label>'+
    '<p class="hint">Or drag the Picture block on the timeline. The exported mix starts on the picture\'s first frame and runs exactly as long.</p>'+
    '<label class="cb"><input type="checkbox" id="mxPicSnd"'+(p.sound?' checked':'')+'> Hear the picture\'s own sound</label><p class="hint" style="margin-top:4px">For reference only; it never goes into the mix.</p>'+
    '<div class="row" style="margin-top:18px"><button id="mxPicLoad">Load a different cut…</button><button id="mxPicDrop">Remove the picture</button></div>'+boardAnimRow(p)
   :'<h2>Picture</h2><p class="lede" style="margin:0 0 18px">Load the cut and the mix plays against it, frame for frame, so every sound lands on the picture. A review copy from the Editor is perfect.</p><div class="row"><button id="mxPicLoad" class="primary">Load the cut…</button></div><p class="hint" style="margin-top:12px">Or drop a video file here.</p>'+boardAnimRow(null);
  $('#mxPicLoad').onclick=()=>$('#mxPicFile').click();{const ba=$('#mxBoardAnim');if(ba)ba.onclick=useBoardAnim}
  const d=$('#mxPicDrop');if(d)d.onclick=async()=>{if(!await ask('Remove the picture?','The video file stays where it is. The mix goes back to its own length.','Remove'))return;MX.push();delete m.picture;await idbDel('meta',picKey());PIC.key=null;MX.dirty();await picLoad();MX.renderTl()};
  const o=$('#mxPicOff');if(o)o.onchange=e=>{MX.push();p.offset=r3(+e.target.value||0);MX.dirty();MX.renderTl();picSeek(MX.pos)};
  const sn=$('#mxPicSnd');if(sn)sn.onchange=e=>{p.sound=e.target.checked;picEl().muted=!p.sound;markDirty()};
}
function picSeek(t){const p=picOf(),v=picEl();if(!p||!v||!v.src||v.readyState<1)return;const x=t-(p.offset||0);try{v.currentTime=Math.max(0,Math.min(p.dur-0.01,x))}catch(e){}}
function picSync(){
  const p=picOf(),v=picEl();if(!p||!v||!v.src)return;
  if(!MX.on){if(!v.paused)v.pause();return}
  const x=MX.pos-(p.offset||0);
  if(x<0||x>=p.dur){if(!v.paused)v.pause();if(x<0&&v.currentTime>0.05)v.currentTime=0;return}
  if(v.paused){v.currentTime=x;v.play().catch(()=>{})}
  else if(Math.abs(v.currentTime-x)>0.12)v.currentTime=x;
}
function pictureInit(){
  const grid=$('#pMix .mx-grid>div');if(!grid)return;
  const sec=document.createElement('section');sec.className='panel mx-pic';sec.id='mxPic';sec.setAttribute('aria-label','Picture');
  sec.innerHTML='<div class="mx-screen"><video id="mxVideo" playsinline preload="auto" muted></video><span class="mx-noscreen" aria-hidden="true">No picture yet</span></div><div class="mx-picinfo" id="mxPicInfo"></div><input type="file" id="mxPicFile" accept="video/*" hidden>';
  grid.prepend(sec);
  $('#mxPicFile').onchange=e=>{const f=e.target.files[0];e.target.value='';picAdd(f)};
  sec.addEventListener('dragover',e=>{if([...e.dataTransfer.items].some(i=>i.kind==='file')){e.preventDefault();sec.classList.add('drop')}});
  sec.addEventListener('dragleave',e=>{if(!sec.contains(e.relatedTarget))sec.classList.remove('drop')});
  sec.addEventListener('drop',e=>{sec.classList.remove('drop');const f=e.dataTransfer.files&&e.dataTransfer.files[0];if(f){e.preventDefault();picAdd(f)}});
  // a Picture lane above the dialogue
  const heads=$('#mxHeads'),dl=heads.children[1],ph=document.createElement('div');ph.innerHTML='Picture<span id="mxPicN"></span>';heads.insertBefore(ph,dl);
  const lane=document.createElement('div');lane.className='mx-lane';lane.dataset.lane='pic';lane.setAttribute('aria-label','Picture lane');const dlg=$('#mxInner .mx-lane[data-lane="dlg"]');dlg.before(lane);
  lane.addEventListener('pointerdown',e=>{const b=e.target.closest('.mx-blk[data-pic]');if(!b)return;e.preventDefault();e.stopPropagation();const p=picOf();if(!p)return;
    const x0=e.clientX,o0=p.offset||0,pps=MX.pps();let moved=false;b.setPointerCapture(e.pointerId);MX.dragging=true;
    const mv=ev=>{const dx=ev.clientX-x0;if(!moved&&Math.abs(dx)<3)return;if(!moved){moved=true;MX.push()}let o=o0+dx/pps;if(!ev.altKey){for(const s of [0,...dlgItems().map(i=>i.start)])if(Math.abs((s-o)*pps)<8){o=s;break}}p.offset=r3(o);b.style.left=(o*pps)+'px';const f=$('#mxPicOff');if(f)f.value=p.offset;picSeek(MX.pos)};
    const up=()=>{b.removeEventListener('pointermove',mv);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',up);MX.dragging=false;if(moved)MX.dirty();MX.renderTl()};
    b.addEventListener('pointermove',mv);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)},true);
  // hooks into the mixer
  const _rt=MX.renderTl;MX.renderTl=function(){_rt.call(this);const p=picOf(),pps=this.pps(),ln=$('#mxInner .mx-lane[data-lane="pic"]');if(!ln)return;
    ln.innerHTML=p?'<div class="mx-blk pic" data-pic="1" style="left:'+((p.offset||0)*pps)+'px;width:'+Math.max(10,p.dur*pps)+'px;--c:var(--ink)" title="'+esc(p.name)+' · drag to line it up">'+esc(p.name)+'<small>'+fmtLen(p.dur)+(p.offset?' · starts '+fmt(p.offset):'')+'</small></div>':'';
    const n=$('#mxPicN');if(n)n.textContent=p?fmtLen(p.dur):'Load the cut above'};
  const _me=mixEnd;mixEnd=function(si){let e=_me(si);const p=picOf(si);if(p)e=Math.max(e,(p.offset||0)+p.dur);return e};
  const _ph=MX.ph;MX.ph=function(){_ph.call(this);picSync();if(!this.on)picSeek(this.pos)};
  const _st=MX.stop;MX.stop=function(){_st.call(this);const v=picEl();if(v&&!v.paused)v.pause();picSeek(this.pos)};
  const _op=MX.open;MX.open=function(){_op.call(this);picLoad().then(()=>{this.renderTl();picSeek(this.pos)})};
  const _os=MX.onScene;MX.onScene=function(){PIC.key=null;_os.call(this)};
  picEl().addEventListener('loadedmetadata',()=>{PIC.err='';picSeek(MX.pos)});
  /* click the picture to play or pause, the way any video player works */
  {const scr=$('#mxPic .mx-screen');if(scr){scr.style.cursor='pointer';scr.title='Click to play or pause (Space)';scr.addEventListener('click',()=>{if(!picOf())return;if(MX.on)MX.stop();else MX.play(MX.pos)})}}
  /* Dec 13 2026: the author saw a black screen with David's cut attached. Whatever stops the video (a load that raced the folder
     permission, a dropped object URL, a decode error), the booth now notices within a few seconds and loads the cut again by itself.
     What went wrong is written to booth-health.json so the Hub sees it. */
  picEl().addEventListener('error',()=>{const v=picEl(),e=v&&v.error;PIC.err=e?('code '+e.code+(e.message?': '+e.message:'')):'error';PIC.bad=(PIC.bad||0)+1});
  setInterval(()=>{if(document.hidden||typeof FS==='undefined'||FS.state!=='ok')return;const p=picOf(),v=picEl();if(!p||!v)return;
    const stuck=!v.src||!!v.error||(v.readyState===0&&performance.now()-(PIC.loadAt||0)>6000)||p.missing;
    if(!stuck){PIC.tries=0;return}if(PIC.loading||(PIC.tries||0)>=5)return;PIC.tries=(PIC.tries||0)+1;
    PIC.why=!v.src?'no video loaded':v.error?'video error '+PIC.err:p.missing?'file not found':'video never started';
    PIC.key=null;PIC.loading=true;picLoad().then(()=>{MX.renderTl();picSeek(MX.pos);if(typeof tpLoadPic==='function')tpLoadPic()}).catch(e=>{PIC.err=String(e&&e.message||e)}).finally(()=>{PIC.loading=false;PIC.loadAt=performance.now();if(typeof healthSoon==='function')healthSoon()})},2000);
  picRender();
}

/* Dec 13 2026: a cut dropped into <title>\mix\picture is used by itself when the scene has no picture yet
   (the Hub or GPT copies the cut there; nobody has to load it by hand). The newest video wins. */
async function picAuto(){if(PIC.autoBusy||FS.state!=='ok'||!S.story)return;const def=storyDef(S.story);if(!def||!def.titleId)return;
  const key=S.story+':'+S.scene;if(PIC.autoTried===key)return;PIC.autoTried=key;PIC.autoBusy=true;
  try{let d=FS.dir;for(const x of [def.titleId,'mix','picture'])d=await d.getDirectoryHandle(x);
    let best=null;for await(const [n,h] of d.entries()){if(h.kind!=='file'||!/\.(mp4|mov|webm|m4v)$/i.test(n))continue;const f=await h.getFile();if(!best||f.lastModified>best.f.lastModified)best={n,f}}
    if(!best||picOf()||S.story+':'+S.scene!==key)return;
    const u=URL.createObjectURL(best.f),probe=document.createElement('video');probe.preload='metadata';probe.src=u;
    const dur=await new Promise(res=>{probe.onloadedmetadata=()=>res(probe.duration);probe.onerror=()=>res(0);setTimeout(()=>res(0),15000)});URL.revokeObjectURL(u);
    if(!dur||!isFinite(dur)||picOf()||S.story+':'+S.scene!==key)return;
    const m=mixOf();m.picture={name:best.n,path:'mix/picture/'+best.n,offset:0,dur:r3(dur),sound:false,at:Date.now()};PIC.key=null;
    MX.dirty();await picLoad();try{MX.renderTl()}catch(e){}try{if(typeof tpLoadPic==='function')tpLoadPic()}catch(e){}
    toast('Using the picture in the folder: '+best.n+', '+fmtLen(dur)+'. The mix now exports at exactly its length.',8000)}
  catch(e){}finally{PIC.autoBusy=false}}
