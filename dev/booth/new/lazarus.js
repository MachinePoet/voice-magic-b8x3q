/* ====================================================================
   Lazarus: the switcher between the apps, opening a short sent over
   from Eye Magic, and the read file the board times itself to.
   ==================================================================== */
const LZ={sig:{},busy:false};
// one booth at a time: a second tab would save its older copy over the first one's work
try{if(navigator.locks)navigator.locks.request('lazarus-voice-magic',{ifAvailable:true},lock=>{if(!lock){window.__lvmSecond=true;const show=()=>{const o=document.createElement('div');o.className='modal';o.innerHTML='<div class="box"><h3 style="margin:0 0 10px">Voice Magic is open in another tab</h3><p class="hint" style="margin:0">Use that one. This tab won\'t save anything, so it can\'t overwrite your work. Close this tab, or close the other one and reload here.</p><div class="row" style="margin-top:16px;justify-content:flex-end"><button class="primary" onclick="location.reload()">Reload here</button></div></div>';document.body.appendChild(o)};if(document.body)show();else addEventListener('DOMContentLoaded',show);return}return new Promise(()=>{})})}catch(e){}
function lzShortId(){const d=S.story&&storyDef(S.story);return d&&d.ext?d.titleId:''}
function lzUrl(app){const id=lzShortId(),q=id?'?short='+encodeURIComponent(id)+'&scene='+(S.scene+1):'';return app==='slice'?'eye/'+q+'#finish':app==='progress'?'progress/':'eye/'+q+'#board'}
function lazarusInit(){
  const br=$('.brand');if(br&&!$('#lzSw')){
    const mark=br.querySelector('.mark'),bn=br.querySelector('.bn');
    const b=document.createElement('button');b.className='lz-sw';b.id='lzSw';b.setAttribute('aria-haspopup','true');b.setAttribute('aria-expanded','false');b.title='Switch between the Lazarus apps';
    b.appendChild(mark);b.appendChild(bn);b.insertAdjacentHTML('beforeend','<span class="caret">▾</span>');br.appendChild(b);
    const m=document.createElement('div');m.className='lz-menu';m.id='lzMenu';m.hidden=true;m.setAttribute('role','menu');
    m.innerHTML='<div class="lz-lab">Lazarus</div><a href="#" data-app="voice" class="on" role="menuitem">Voice Magic<span>Record, translate and mix the read</span></a><a href="#" data-app="eye" role="menuitem">Eye Magic<span>The art, the board, the finish, the film</span></a><a href=\"#\" data-app=\"progress\" role=\"menuitem\">Progress<span>Every short, where it stands</span></a>';
    br.appendChild(m);
    b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden))};
    document.addEventListener('click',e=>{if(!m.hidden&&!e.target.closest('.brand')){m.hidden=true;b.setAttribute('aria-expanded','false')}});
    m.querySelectorAll('a').forEach(a=>a.onclick=async e=>{e.preventDefault();if(a.dataset.app==='voice'){m.hidden=true;return}
      if(A.recording)return toast('Stop recording first.');try{await lzWriteRead(S.scene,true)}catch(_){}try{clearTimeout(saveT);await saveState()}catch(_){}S.dirty=false;location.href=lzUrl(a.dataset.app)});
  }
  // a short sent over from the board: ?short=<id>&scene=<n>
  const q=new URLSearchParams(location.search),want=q.get('short');
  if(want){const sc=Math.max(1,+q.get('scene')||1);let n=0;
    const tryOpen=async()=>{const d=DATA.stories.find(s=>s.ext&&(s.titleId===want||s.id==='x-'+want||s.id===want));
      if(!d){if(++n<40)return setTimeout(tryOpen,250);toast('Voice Magic has no script for '+want+' yet.',6000);return}
      try{if(S.story!==d.id)await openStory(d.id);if(sc-1!==S.scene&&st().scenes[sc-1])await openScene(sc-1);if(typeof renderPickers==='function')renderPickers()}catch(e){}
      try{history.replaceState(null,'',location.pathname+location.hash)}catch(e){}};
    tryOpen()}
  setInterval(()=>{lzWriteRead(S.scene).catch(()=>{})},5000);
}
/* the read: the scene's dialogue as one small mono file beside the mix plan, for the board and for agents */
function lzSig(si){const conv=$('#mxConv')?$('#mxConv').checked:true;return JSON.stringify([conv,dlgItems(si).filter(it=>!it.off).map(it=>[it.c.id,it.c.takeId,it.c.conv&&it.c.conv.takeId,r3(it.start),r3(it.c.in),r3(it.c.out),it.tr.vol])])}
async function lzWriteRead(si,now){
  if(FS.state!=='ok'||!S.story||LZ.busy||A.recording||A.saving||window.__lvmSecond)return;si=si==null?S.scene:si;const story=S.story;
  const s=sceneOf(si);if(!s||!s.clips||!s.clips.some(c=>!c.muted))return;
  const path=planPath(si).replace(/\.mix\.json$/,'.read.wav'),key=S.story+'|'+si,sig=lzSig(si);
  if(LZ.sig[key]===sig)return;
  if(!now){if(LZ.pend!==key+sig){LZ.pend=key+sig;return}} // wait for it to hold still one round
  LZ.busy=true;
  try{const conv=$('#mxConv')?$('#mxConv').checked:true;await loadTakes(s.clips.filter(c=>!c.muted).flatMap(c=>c.conv?[c.takeId,c.conv.takeId]:[c.takeId]));
    const items=dlgItems(si),end=dlgEnd(items)+0.5,sr=48000,ctx=new OfflineAudioContext(1,Math.ceil(end*sr),sr); /* Dec 18 2026: it was half rate, for timing only, and Boss was mixed from it: the top of every voice was missing */
    const {bus}=buildMix(ctx,{from:0,until:end,when:0,conv},si);bus.dlg.connect(ctx.destination);
    const out=(await ctx.startRendering()).getChannelData(0);if(S.story!==story)return;
    let pk=0;for(let i=0;i<out.length;i++)pk=Math.max(pk,Math.abs(out[i]));if(pk>0.98){const k=0.98/pk;for(let i=0;i<out.length;i++)out[i]*=k}
    LZ.sig[key]=sig;
    FS.busy++;try{await fsWrite(path,wav16(out,sr))}finally{FS.busy--}
  }catch(e){LZ.sig[key]=sig;if(e&&(e.name==='NotAllowedError'||e.name==='SecurityError'))fsFail(e)}finally{LZ.busy=false}
}

/* Dec 13 2026: an old window kept running old code after a fix went live, and wrote its older layout back.
   Every minute (and whenever the window comes back), the booth checks whether a newer version is out.
   If the window is out of sight with nothing unsaved, it refreshes itself; otherwise a bar says so, with a Refresh button. */
const FRESH={shown:false,at:0};
async function freshCheck(){if(!window.__LVM_BUILD||location.protocol!=='https:'||Date.now()-FRESH.at<30000)return;FRESH.at=Date.now();
  let id='';try{const t=await(await fetch('index.html?v='+Date.now(),{cache:'no-store'})).text();const m=t.match(/__LVM_BUILD='([0-9a-f]+)'/);id=m?m[1]:''}catch(e){return}
  if(!id||id===window.__LVM_BUILD)return;
  const idle=!A.recording&&!A.saving&&!S.dirty&&!(FS.busy>0)&&!(typeof MX!=='undefined'&&MX.on)&&!A.playing;
  if(document.hidden&&idle){const b=$('#bRefresh');if(b){b.click();return}}
  if(FRESH.shown)return;FRESH.shown=true;const bar=document.createElement('div');bar.id='freshBar';bar.setAttribute('role','status');
  bar.style.cssText='position:fixed;left:50%;transform:translateX(-50%);bottom:18px;z-index:9999;background:#c8102e;color:#fff;padding:12px 18px;border-radius:10px;font-weight:600;display:flex;gap:14px;align-items:center;box-shadow:0 6px 24px rgba(0,0,0,.4)';
  bar.innerHTML='A newer Voice Magic is out. <button style="background:#fff;color:#c8102e;border:0;border-radius:8px;padding:6px 14px;font-weight:700;cursor:pointer">Refresh</button>';
  bar.querySelector('button').onclick=()=>{const b=$('#bRefresh');if(b)b.click();else location.reload()};document.body.appendChild(bar)}
function freshInit(){setInterval(freshCheck,60000);document.addEventListener('visibilitychange',()=>{FRESH.at=0;freshCheck()});setTimeout(freshCheck,20000)}
