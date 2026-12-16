/* ====================================================================
   v24: what the agents need to see and hear.
   1. Voice notes pinned to a moment on the Mix page (N).
   2. The shot list, found from the picture, with a frame per shot.
   3. Word timing for every line, from ElevenLabs speech to text.
   4. A mix check after every change: loudness, peaks, sounds that
      crowd a line, written to the folder.
   5. The catalog's tags and loudness in the sound library.
   ==================================================================== */
const sceneTag=si=>'scene-'+String((si==null?S.scene:si)+1).padStart(2,'0');
const tDir=()=>storyDef(S.story).titleId+'/';
async function fsPut(path,data){if(FS.state!=='ok')return false;try{FS.busy++;await fsWrite(path,data);return true}catch(e){fsFail(e);return false}finally{FS.busy--}}
const fnTime=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return m+'m'+(s<10?'0':'')+s.toFixed(2).replace('.','s')};

/* ---------- 1. voice notes ---------- */
const NT={rec:null,chunks:[],sr:null,text:'',interim:'',at:0,stream:null,own:false,t0:0};
function notesOf(){const m=mixOf();if(!Array.isArray(m.notes))m.notes=[];return m.notes}
async function noteStart(){
  if(NT.rec)return noteStop();if(A.recording)return toast('Stop recording first.');
  MX.stop();NT.story=S.story;NT.si=S.scene;NT.at=MX.pos;NT.text='';NT.interim='';NT.chunks=[];
  try{if(A.stream&&A.stream.active){NT.stream=A.stream;NT.own=false}else{const id=$('#micSel')&&$('#micSel').value;NT.stream=await navigator.mediaDevices.getUserMedia({audio:{deviceId:id?{exact:id}:undefined}});NT.own=true}}
  catch(e){return toast("Couldn't open the mic for a note. Check Settings, Mic.",6000)}
  const type=['audio/webm;codecs=opus','audio/webm','audio/ogg;codecs=opus'].find(t=>window.MediaRecorder&&MediaRecorder.isTypeSupported(t))||'';
  try{NT.rec=new MediaRecorder(NT.stream,type?{mimeType:type}:undefined)}catch(e){NT.rec=null;return toast("This browser can't record a note.")}
  NT.rec.ondataavailable=e=>{if(e.data&&e.data.size)NT.chunks.push(e.data)};NT.rec.start(250);NT.t0=performance.now();
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(SR){try{const r=new SR();r.lang='en-US';r.continuous=true;r.interimResults=true;r.onresult=ev=>{let fin='',int='';for(let i=0;i<ev.results.length;i++){const x=ev.results[i];if(x.isFinal)fin+=x[0].transcript;else int+=x[0].transcript}NT.text=fin.trim();NT.interim=int.trim();noteBar()};r.onerror=()=>{};r.start();NT.sr=r}catch(e){NT.sr=null}}
  noteBar();
}
async function noteStop(cancel){
  if(!NT.rec)return;const rec=NT.rec;NT.rec=null;
  const done=new Promise(res=>{rec.onstop=res});try{rec.stop()}catch(e){}if(NT.sr)try{NT.sr.stop()}catch(e){}
  await done;await new Promise(r=>setTimeout(r,250));if(NT.own&&NT.stream)NT.stream.getTracks().forEach(t=>t.stop());NT.stream=null;NT.sr=null;
  const dur=(performance.now()-NT.t0)/1000;noteBar();
  if(cancel||dur<0.4)return;
  const text=(NT.text+' '+NT.interim).trim(),blob=new Blob(NT.chunks,{type:NT.chunks[0]&&NT.chunks[0].type||'audio/webm'});
  const n={id:uid().slice(0,12),at:r3(NT.at),text,dur:r3(dur),by:'author',done:false,created:Date.now()};
  const ext=/ogg/.test(blob.type)?'.ogg':'.webm',path='mix/notes/'+sceneTag(NT.si)+'_note_'+fnTime(NT.at)+'_'+n.id.slice(0,4)+ext;
  const story0=NT.story,si0=NT.si,here=S.story===story0&&S.scene===si0; /* Dec 16 2026: the note goes on the moment he was listening to, even if he opened another scene before he stopped */
  if(await fsPut(inScene(story0,si0,tDir)+path,blob))n.audio=path;else{await idbPut('meta','note:'+n.id,{blob});n.audio='idb:'+n.id}
  const put=()=>{const L=inScene(story0,si0,notesOf);L.push(n);L.sort((a,b)=>a.at-b.at)};
  if(S.story===story0&&S.scene===si0){MX.push();put();MX.dirty();renderNotes();MX.renderTl()}else{put();markDirty();PLANS_DUE.add(story0+'|'+si0);plansOut()}
  toast('Note pinned at '+fmt(n.at)+(here?'':' in the scene you were listening to')+(text?': "'+text.slice(0,80)+(text.length>80?'…':'')+'"':'.')+' Claude and GPT see it in the mix plan.',6000);
}
async function noteType(){MX.stop();const at=MX.pos,t=await askText('A note at '+fmt(at),'What should change here?');if(!t)return;MX.push();notesOf().push({id:uid().slice(0,12),at:r3(at),text:t.trim(),by:'author',done:false,created:Date.now()});notesOf().sort((a,b)=>a.at-b.at);MX.dirty();renderNotes();MX.renderTl()}
function noteBar(){const b=$('#mxNote');if(!b)return;const on=!!NT.rec;b.classList.toggle('on',on);b.textContent=on?'■ Stop note':'● Note';const l=$('#mxNoteLive');if(l){l.hidden=!on;l.textContent=on?'Listening at '+fmt(NT.at)+(NT.text||NT.interim?': '+(NT.text+' '+NT.interim).trim():' … say what you hear'):''}}
async function notePlay(n,btn){
  let blob=null;try{if(n.audio&&n.audio.startsWith('idb:')){const r=await idbGet('meta','note:'+n.audio.slice(4));blob=r&&r.blob}else if(n.audio)blob=await fsReadFile(tDir()+n.audio)}catch(e){}
  if(!blob)return toast('Can\'t find that note\'s recording.');const a=XI.audio||(XI.audio=new Audio());a.src=URL.createObjectURL(blob);a.play().catch(()=>{});
}
function renderNotes(){
  const el=$('#mxNotes');if(!el||!S.story||!st())return;const ns=notesOf(),open=ns.filter(n=>!n.done).length;
  $('#mxNotesSum').textContent=ns.length?open+' open'+(ns.length>open?', '+(ns.length-open)+' done':''):'';
  el.innerHTML=ns.length?ns.map(n=>'<div class="nt'+(n.done?' done':'')+'" data-id="'+esc(n.id)+'"><button class="nt-t" data-a="go" title="Go to this moment">'+fmt(n.at)+'</button><div class="nt-b"><div class="nt-x">'+(n.text?esc(n.text):'<i>Voice note, '+(n.dur||0).toFixed(1)+' s</i>')+(n.by&&n.by!=='author'?' <span class="hint">· '+esc(n.by)+'</span>':'')+'</div>'+(n.reply?'<div class="nt-r"><b>'+esc(n.replyBy||'Claude')+':</b> '+esc(n.reply)+'</div>':'')+'</div><div class="nt-a">'+(n.audio?'<button class="ic" data-a="play" aria-label="Hear the note">▶</button>':'')+'<button data-a="done">'+(n.done?'Reopen':'Done')+'</button><button class="ic" data-a="edit" aria-label="Edit the note">✎</button><button class="ic" data-a="del" aria-label="Delete the note">×</button></div></div>').join(''):'<p class="mx-empty">Press <kbd>N</kbd> or ● Note at any moment and say what you hear. The note is pinned to that moment, with your voice and the words, for Claude and GPT to act on. <kbd>Shift</kbd>+<kbd>N</kbd> types one instead.</p>';
}
function notesInit(){
  const head=$('#pMix .mx-head'),play=$('#mxHome');const b=document.createElement('button');b.id='mxNote';b.textContent='● Note';b.title='Pin a voice note to this moment (N). Shift+N types one.';b.onclick=e=>e.shiftKey?noteType():noteStart();play.after(b);
  const live=document.createElement('span');live.id='mxNoteLive';live.className='nt-live';live.hidden=true;b.after(live);
  const tl=$('#pMix section[aria-label="Mix timeline"]');const sec=document.createElement('section');sec.className='panel';sec.setAttribute('aria-label','Notes');
  sec.innerHTML='<div class="row" style="justify-content:space-between;margin:0 0 14px"><h2 style="margin:0">Notes <span class="hint" id="mxNotesSum"></span></h2><button id="mxNoteType">Type a note</button></div><div id="mxNotes" class="nts"></div>';tl.after(sec);
  $('#mxNoteType').onclick=noteType;
  sec.addEventListener('click',async e=>{const b=e.target.closest('button[data-a]');if(!b)return;const row=b.closest('.nt'),n=row&&notesOf().find(x=>x.id===row.dataset.id);if(!n)return;const a=b.dataset.a;
    if(a==='go'){MX.setPos(n.at);const ln=$('#mxLanes');ln.scrollLeft=Math.max(0,n.at*MX.pps()-ln.clientWidth*0.3)}
    else if(a==='play')notePlay(n,b);
    else if(a==='done'){MX.push();n.done=!n.done;MX.dirty();renderNotes();MX.renderTl()}
    else if(a==='edit'){const t=await askText('Note at '+fmt(n.at),'The note');if(t==null||t==='')return;MX.push();n.text=t.trim();MX.dirty();renderNotes()}
    else if(a==='del'){if(!await ask('Delete this note?',n.text||'Voice note','Delete'))return;MX.push();const ns=notesOf();ns.splice(ns.indexOf(n),1);MX.dirty();renderNotes();MX.renderTl()}});
  const _k=MX.key;MX.key=function(e){
    if(NT.rec){if(e.key==='Escape'){noteStop(true);return true}if(e.key==='n'||e.key==='N'||e.key==='Enter'){noteStop();return true}return false}
    if((e.key==='n'||e.key==='N')&&!e.ctrlKey&&!e.metaKey&&!e.altKey){e.shiftKey?noteType():noteStart();return true}
    return _k.call(this,e)};
  renderNotes();
}

/* ---------- 2. the shot list ---------- */
const SH={busy:false};
async function findShots(){
  const p=picOf();if(!p||!PIC.url||SH.busy)return;SH.busy=true;picRender();const story0=S.story,si0=S.scene,dir0=tDir(),tag0=sceneTag(),here=()=>S.story===story0&&S.scene===si0; /* Dec 16 2026: it can take a minute, and belongs to the scene it started on */
  const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=PIC.url;
  try{await new Promise((res,rej)=>{v.onloadeddata=res;v.onerror=rej;setTimeout(res,8000)});
    const W=64,H=Math.max(16,Math.round(W*v.videoHeight/Math.max(1,v.videoWidth))),c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});
    const seek=t=>new Promise(res=>{const done=()=>{v.removeEventListener('seeked',done);res()};v.addEventListener('seeked',done);v.currentTime=Math.min(p.dur-0.02,Math.max(0,t));setTimeout(done,1500)});
    const grab=async t=>{await seek(t);x.drawImage(v,0,0,W,H);const d=x.getImageData(0,0,W,H).data,g=new Float32Array(W*H),h=new Float32Array(32);for(let i=0,j=0;i<d.length;i+=4,j++){const y=0.299*d[i]+0.587*d[i+1]+0.114*d[i+2];g[j]=y;h[Math.min(31,y>>3)]++}for(let k=0;k<32;k++)h[k]/=W*H;return{g,h}};
    const diff=(a,b)=>{let hd=0;for(let k=0;k<32;k++)hd+=Math.abs(a.h[k]-b.h[k]);let pd=0;for(let k=0;k<a.g.length;k++)pd+=Math.abs(a.g[k]-b.g[k]);return hd*0.5+pd/a.g.length/255};
    const step=0.125,cuts=[0];let prev=await grab(0),t=step,last=0;
    while(t<p.dur-0.05){const cur=await grab(t);const s=diff(prev,cur);
      if(s>0.3&&t-last>0.4){let lo=t-step,hi=t,a=prev;for(let i=0;i<3;i++){const mid=(lo+hi)/2,m=await grab(mid);if(diff(a,m)>s*0.5)hi=mid;else{lo=mid;a=m}}const at=r3(Math.round(hi*24)/24);cuts.push(at);last=at}
      prev=cur;t+=step;const pr=$('#mxShotPr');if(pr)pr.textContent='Finding shots… '+Math.round(100*t/p.dur)+'%'}
    const shots=cuts.map((a,i)=>({n:i+1,start:a,end:r3(i+1<cuts.length?cuts[i+1]:p.dur)}));
    // a frame from each shot, and a contact sheet
    const FH=360,FW=Math.round(FH*v.videoWidth/Math.max(1,v.videoHeight)),fc=document.createElement('canvas');fc.width=FW;fc.height=FH;const fx=fc.getContext('2d');
    const cols=Math.min(6,shots.length),rows=Math.ceil(shots.length/cols),TW=Math.round(FW/2),TH=FH/2,cs=document.createElement('canvas');cs.width=cols*TW+(cols+1)*12;cs.height=rows*(TH+30)+(rows+1)*12;const cx=cs.getContext('2d');cx.fillStyle='#111';cx.fillRect(0,0,cs.width,cs.height);cx.font='bold 15px system-ui,sans-serif';
    const toBlob=cv=>new Promise(res=>cv.toBlob(res,'image/jpeg',0.86));
    for(const s of shots){await seek(Math.min(s.end-0.02,s.start+Math.min(0.4,(s.end-s.start)/2)));fx.drawImage(v,0,0,FW,FH);s.frame='mix/picture/shots/'+tag0+'_shot-'+String(s.n).padStart(2,'0')+'_'+fnTime(s.start)+'.jpg';await fsPut(dir0+s.frame,await toBlob(fc));
      const i=s.n-1,col=i%cols,row=Math.floor(i/cols),X=12+col*(TW+12),Y=12+row*(TH+42);cx.drawImage(fc,X,Y,TW,TH);cx.fillStyle='#eee';cx.fillText(s.n+'  '+fmt(s.start)+' – '+fmt(s.end),X,Y+TH+21)}
    const sheet='mix/picture/shots/'+tag0+'_contact-sheet.jpg';const okSheet=await fsPut(dir0+sheet,await toBlob(cs));
    p.shots=shots;p.shotsAt=Date.now();if(okSheet)p.contact=sheet;
    await fsPut(dir0+'mix/picture/shots/'+tag0+'_shots.json',JSON.stringify({format:'lazarus-booth-shots/1',picture:p.name,duration:p.dur,startsAt:p.offset||0,shots},null,2));
    if(here())MX.dirty();else{markDirty();PLANS_DUE.add(story0+'|'+si0);plansOut()}toast('Found '+shots.length+' shot'+(shots.length===1?'':'s')+' in '+p.name+(FS.state==='ok'?'. A frame of each, and a contact sheet, are in the short\'s mix\\picture\\shots folder.':'.'),8000);
  }catch(e){toast('Couldn\'t read the shots: '+(e&&e.message||e),7000)}
  SH.busy=false;v.removeAttribute('src');picRender();MX.renderTl();
}

/* ---------- 3. word timing ---------- */
const WD={busy:false};
async function findWords(si,quiet){
  si=si==null?S.scene:si;if(WD.busy)return;if(!xiKey())return quiet||toast('Paste your ElevenLabs key on the Voices page first.',6000);
  const conv=$('#mxConv')?$('#mxConv').checked:true,items=dlgItems(si).filter(it=>it.line!=null&&!it.off);if(!items.length)return quiet||toast('No lines on the timeline yet.');
  WD.busy=true;wordsBar();const story0=S.story,st0=st(),name0=scenes()[si].title;
  try{await loadTakes(items.flatMap(it=>it.c.conv?[it.c.takeId,it.c.conv.takeId]:[it.c.takeId]));
    const sr=48000,GAP=1.0,segs=[];let n=Math.round(GAP*sr);
    for(const it of items){const so=srcOf(it.c,conv),tk=so.tk;if(!tk)continue;const len=Math.round((it.c.out-it.c.in)*sr);segs.push({it,off:n/sr,len:len/sr,so});n+=len+Math.round(GAP*sr)}
    const buf=new Float32Array(n);for(const s of segs){const tk=s.so.tk,r=tk.sr/sr,a=(s.it.c.in-s.so.base)*tk.sr,i0=Math.round(s.off*sr),L=Math.round(s.len*sr);for(let q=0;q<L;q++){const k=Math.floor(a+q*r);if(k>=tk.data.length)break;buf[i0+q]=tk.data[k]}}
    const before=await xiCredits();let j=null,model='';
    for(const mid of ['scribe_v2','scribe_v1']){const fd=new FormData();fd.append('file',new Blob([wav16(buf,sr)],{type:'audio/wav'}),'lines.wav');fd.append('model_id',mid);fd.append('timestamps_granularity','word');fd.append('tag_audio_events','false');fd.append('language_code','en');
      try{j=await(await xi('/v1/speech-to-text',{method:'POST',body:fd})).json();model=mid;break}catch(e){if((e.status===400||e.status===422)&&/model/i.test(e.message)&&mid==='scribe_v2')continue;throw e}}
    const words=(j.words||[]).filter(w=>w.type==='word'||w.type==null);let got=0;
    for(const s of segs){const list=words.filter(w=>w.start>=s.off-0.05&&w.start<s.off+s.len+0.05).map(w=>({w:String(w.text||'').trim(),s:r3(Math.max(0,w.start-s.off)),e:r3(Math.min(s.len,w.end-s.off))})).filter(w=>w.w);
      s.it.c.words={list,_in:s.it.c.in,src:s.so.conv?'converted':'mine',model,at:Date.now()};if(list.length)got++}
    const after=await xiCredits(),used=before!=null&&after!=null&&before>=after?before-after:null,secs=r3(n/sr);
    (st0.sttLog||(st0.sttLog=[])).push({at:Date.now(),scene:name0,lines:segs.length,secs,model,used});
    if(S.story===story0&&S.scene===si)MX.dirty();else{markDirty();PLANS_DUE.add(story0+'|'+si);plansOut()}await writeAiRows(story0);
    quiet||toast('Word timing for '+got+' of '+segs.length+' lines'+(used!=null?', '+used.toLocaleString()+' credits':'')+'. Sounds snap to words now.',7000);
  }catch(e){const perm=e.status===401||e.status===403||/permission|not allowed|missing.*scope/i.test(e.message||'');toast(perm?'Your ElevenLabs key isn\'t allowed to transcribe. In ElevenLabs: Developers, API keys, edit the booth\'s key and turn on Speech to Text.':'Word timing didn\'t work: '+(e.message||e),10000)}
  WD.busy=false;wordsBar();MX.renderTl();
}
function wordsBar(){const el=$('#mxWords');if(!el||!S.story||!st())return;const items=dlgItems().filter(it=>it.line!=null),w=items.filter(it=>it.c.words&&it.c.words.list&&it.c.words.list.length).length;
  el.innerHTML='<span class="hint">'+(WD.busy?'Finding word timing…':items.length?'Word timing: '+w+' of '+items.length+' lines':'Word timing comes after recording.')+'</span>'+(items.length&&!WD.busy?'<button id="mxWordsGo">'+(w?'Find again':'Find word timing')+'</button>':'');
  const b=$('#mxWordsGo');if(b)b.onclick=()=>findWords()}
// AI Log rows for conversions and transcriptions, together
writeAiRows=async function(story=S.story){
  if(FS.state!=='ok')return;const def=storyDef(story),s0=S.stories[story]||{},rows=[['Date','Tool','What went in','What came out','Saved where','Used in','Notes']],ds=at=>{const d=new Date(at);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  for(const r of s0.convLog||[])rows.push([ds(r.at),'ElevenLabs Voice Changer ('+(r.model||'eleven_multilingual_sts_v2')+')','The author\'s performance of '+r.char+': '+r.takes+' take'+(r.takes>1?'s':'')+', '+fmtLen(r.secs),r.char+' in '+r.voice+' (voice ID '+r.voiceId+')',fsName()+'\\'+def.titleId+'\\converted',def.title+(r.scenes?': '+r.scenes:''),(r.used!=null?r.used.toLocaleString()+' credits (account before and after)':'about '+r.est.toLocaleString()+' credits (booth estimate)')+(r.model&&(r.accent!=null||r.melody!=null)?'. Accent '+pct(r.accent)+', melody '+pct(r.melody):'')+'. Converted in Lazarus Voice Magic.']);
  for(const r of s0.sttLog||[])rows.push([ds(r.at),'ElevenLabs Speech to Text ('+r.model+')','The recorded lines of '+r.scene+': '+r.lines+' line'+(r.lines>1?'s':'')+', '+fmtLen(r.secs),'Word timing for each line','booth-state.json and '+def.titleId+'\\mix plan',def.title+': '+r.scene,(r.used!=null?r.used.toLocaleString()+' credits (account before and after)':'credits not read')+'. Word timing in Lazarus Voice Magic.']);
  try{FS.busy++;await fsWrite(def.titleId+'/ai-log-rows.csv',rows.map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n')}catch(e){fsFail(e)}finally{FS.busy--}
};

/* ---------- 4. the mix check ---------- */
const CK={t:null,busy:false,last:null};
function kLufs(L,R,sr){
  // BS.1770 K-weighting, coefficients worked out for this sample rate (the check renders at 24 kHz, or 16 kHz for long pieces)
  const K1=Math.tan(Math.PI*1681.974450955533/sr),Vh=Math.pow(10,3.999843853973347/20),Vb=Math.pow(Vh,0.4996667741545416),Q1=0.7071752369554196,d1=1+K1/Q1+K1*K1;
  const K2=Math.tan(Math.PI*38.13547087602444/sr),Q2=0.5003270373238773,d2=1+K2/Q2+K2*K2;
  const kw=x=>{const o=new Float32Array(x.length);const B=[(Vh+Vb*K1/Q1+K1*K1)/d1,2*(K1*K1-Vh)/d1,(Vh-Vb*K1/Q1+K1*K1)/d1],A_=[2*(K1*K1-1)/d1,(1-K1/Q1+K1*K1)/d1];let x1=0,x2=0,y1=0,y2=0;
    for(let i=0;i<x.length;i++){const y=B[0]*x[i]+B[1]*x1+B[2]*x2-A_[0]*y1-A_[1]*y2;x2=x1;x1=x[i];y2=y1;y1=y;o[i]=y}
    x1=x2=y1=y2=0;const C=[2*(K2*K2-1)/d2,(1-K2/Q2+K2*K2)/d2];for(let i=0;i<o.length;i++){const xi_=o[i],y=xi_-2*x1+x2-C[0]*y1-C[1]*y2;x2=x1;x1=xi_;y2=y1;y1=y;o[i]=y}return o};
  const l=kw(L),r=kw(R),B=Math.round(0.4*sr),H=Math.round(0.1*sr),z=[];for(let i=0;i+B<=l.length;i+=H){let s=0;for(let j=i;j<i+B;j++)s+=l[j]*l[j]+r[j]*r[j];z.push(s/B)}
  const lu=v=>-0.691+10*Math.log10(v+1e-12);let g=z.filter(v=>lu(v)>-70);if(!g.length)return-70;const m1=g.reduce((a,b)=>a+b,0)/g.length,rel=lu(m1)-10;g=g.filter(v=>lu(v)>rel);return g.length?lu(g.reduce((a,b)=>a+b,0)/g.length):-70;
}
const rmsWin=(x,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return 10*Math.log10(s/Math.max(1,b-a)+1e-12)};
async function runCheck(si){
  /* Dec 16 2026: it measures the title it started on, whatever he opens meanwhile, and a change made while it measures gets measured too */
  si=si==null?S.scene:si;if(!S.story)return;if(CK.busy)return checkSoon();const story0=S.story,dir0=tDir(),s=sceneOf(si),m=mixOf(s),items=dlgItems(si);if(!items.length&&!m.cues.length)return;
  CK.busy=true;
  try{const conv=$('#mxConv')?$('#mxConv').checked:true,miss=await prepareMix(conv,si);if(S.story!==story0){CK.busy=false;return}const pic=picOf(si),from=pic?(pic.offset||0):0,end=mixEnd(si),len=(pic?pic.dur:end-from)+(pic?0:0.5),sr=len>150?16000:24000,n=Math.ceil(len*sr);
    const oc=new OfflineAudioContext({numberOfChannels:8,length:Math.max(sr,n),sampleRate:sr}),g=buildMix(oc,{from,when:0,until:from+n/sr,conv},si),mg=oc.createChannelMerger(8);
    ['dlg','fx','amb','mus'].forEach((k,i)=>{const sp=oc.createChannelSplitter(2);g.bus[k].connect(sp);sp.connect(mg,0,i*2);sp.connect(mg,1,i*2+1)});
    oc.destination.channelCount=8;oc.destination.channelCountMode='explicit';oc.destination.channelInterpretation='discrete';mg.connect(oc.destination);
    const r=await oc.startRendering(),ch=k=>r.getChannelData(k),N=r.length,L=new Float32Array(N),R=new Float32Array(N);for(let k=0;k<4;k++){const a=ch(k*2),b=ch(k*2+1);for(let i=0;i<N;i++){L[i]+=a[i];R[i]+=b[i]}}
    let pk=0,pkAt=0;for(let i=0;i<N;i++){const v=Math.max(Math.abs(L[i]),Math.abs(R[i]));if(v>pk){pk=v;pkAt=i}}
    const lanes={};['dlg','fx','amb','mus'].forEach((k,i)=>{const a=ch(i*2),b=ch(i*2+1);let p=0;for(let j=0;j<N;j++)p=Math.max(p,Math.abs(a[j]),Math.abs(b[j]));lanes[k]={peakDb:p>0?r3(20*Math.log10(p)):null,lufs:p>0?r3(kLufs(a,b,sr)):null}});
    const warn=[],nm={fx:'effects',amb:'ambience',mus:'music'};
    for(const it of items){if(it.off)continue;const a=Math.max(0,Math.round((it.start-from)*sr)),b=Math.min(N,Math.round((it.end-from)*sr));if(b-a<sr*0.2)continue;
      const d=(rmsWin(ch(0),a,b)+rmsWin(ch(1),a,b))/2;for(const [k,i] of [['fx',1],['amb',2],['mus',3]]){const o=(rmsWin(ch(i*2),a,b)+rmsWin(ch(i*2+1),a,b))/2;if(o>d-8&&o>-50)warn.push({at:r3(it.start),line:it.line,lane:nm[k],text:'Line '+(it.line||'?')+': the '+nm[k]+' sit'+(k==='fx'?'':'s')+' '+(o>=d?(Math.round((o-d)*10)/10)+' dB over':(Math.round((d-o)*10)/10)+' dB under')+' the voice. Under about 8 dB, words get lost.'})}}
    if(pk>0.995)warn.push({at:r3(from+pkAt/sr),text:'The mix peaks at '+(Math.round(200*Math.log10(pk))/10)+' dB around '+fmt(from+pkAt/sr)+'. The limiter will catch it on export, but something there is too hot.'});
    for(const x of miss)warn.push({text:'Missing sound: '+x+'. Allow the Sounds folder in Settings.'});
    const lufs=Math.round(kLufs(L,R,sr)*10)/10;if(lufs<-22&&items.length)warn.push({text:'The whole mix is quiet ('+lufs+' LUFS). Shorts usually sit around -16 to -14.'});
    const o={format:'lazarus-booth-check/1',checkedAt:new Date().toISOString(),scene:si+1,length:r3(N/sr),startsAt:from,lufs,peakDb:pk>0?Math.round(200*Math.log10(pk))/10:null,lanes,warnings:warn,note:'Measured before the export limiter. Dialogue stem levels are per lane; lufs is integrated loudness (BS.1770).'};
    if(S.story===story0)CK.last=o;mixOf(s).check={at:Date.now(),lufs,peakDb:o.peakDb,warnings:warn.length};
    await fsPut(dir0+'mix/'+sceneTag(si)+'.check.json',JSON.stringify(o,null,2));if(S.story===story0&&si===S.scene)checkBar();
    /* the plan is written sooner than the loudness is known, so it goes out again with the new numbers. Only a plan that's already there: looking at a mix doesn't make one */
    if(MX.known[dir0+'mix/'+sceneTag(si)+'.mix.json']!=null){PLANS_DUE.add(story0+'|'+si);clearTimeout(MX.wt);MX.wt=setTimeout(plansOut,300)}
  }catch(e){}
  CK.busy=false;
}
function checkSoon(){clearTimeout(CK.t);CK.t=setTimeout(()=>{if(MX.on||MX.dragging){checkSoon();return}runCheck()},2500)}
function checkBar(){const el=$('#mxCheck');if(!el)return;const o=CK.last&&CK.last.scene===S.scene+1?CK.last:null;
  if(!o){el.innerHTML='<span class="hint">The mix check runs a moment after each change.</span>';return}
  el.innerHTML='<span class="ck-num"><b>'+o.lufs+'</b> LUFS</span><span class="ck-num">peak <b>'+(o.peakDb==null?'—':o.peakDb)+'</b> dB</span>'+(o.warnings.length?'<details class="ck-w"><summary>'+o.warnings.length+' thing'+(o.warnings.length>1?'s':'')+' to look at</summary><ul>'+o.warnings.map(w=>'<li>'+(w.at!=null?'<button class="linkish" data-at="'+w.at+'">'+fmt(w.at)+'</button> ':'')+esc(w.text)+'</li>').join('')+'</ul></details>':'<span class="ck-ok">Nothing crowds the voice.</span>');
  el.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>MX.setPos(+b.dataset.at))}

/* ---------- 5. the catalog in the library ---------- */
const CAT={by:new Map(),at:0};
async function loadCatalog(){if(FS.state!=='ok')return;try{const o=JSON.parse(await(await fsReadFile('booth-sounds-catalog.json')).text());CAT.by=new Map((o.sounds||[]).map(x=>[x.id,x]));CAT.at=Date.now();catMerge()}catch(e){}}
function catMerge(){if(!CAT.by.size)return;for(const it of LIB.items){const c=CAT.by.get(it.id);if(!c)continue;it.desc=c.name;it.tags=c.tags||[];if(c.duration)it.dur=c.duration;it.lufs=c.lufs;it.peakDb=c.peakDb;it.loop=!!c.loop}LIB.refreshAll()}

/* ---------- wiring ---------- */
function extrasInit(){
  notesInit();
  // shots: a button and progress in the picture panel, ticks on the Picture lane
  const _pr=picRender;picRender=function(){_pr();const info=$('#mxPicInfo'),p=picOf();if(!info||!p||p.missing)return;const d=document.createElement('div');d.className='mx-shots';
    d.innerHTML='<h3 class="sub">Shot list</h3><p class="hint" id="mxShotPr">'+(SH.busy?'Finding shots…':p.shots?p.shots.length+' shots, found '+new Date(p.shotsAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})+(p.contact?'. Frames and a contact sheet are in the short\'s mix\\picture\\shots folder.':'.'):'Not found yet.')+'</p>'+(SH.busy?'':'<button id="mxShotGo">'+(p.shots?'Find shots again':'Find the shots')+'</button>');
    const row=info.querySelector('.row');info.insertBefore(d,row);const b=$('#mxShotGo');if(b)b.onclick=findShots};
  const _pa=picAdd;picAdd=async function(f){await _pa(f);if(picOf()&&PIC.url)findShots()};
  const _rt=MX.renderTl;MX.renderTl=function(){_rt.call(this);const pps=this.pps(),p=picOf(),blk=$('#mxInner .mx-blk.pic');
    if(blk&&p&&p.shots)blk.insertAdjacentHTML('beforeend',p.shots.slice(1).map(s=>'<i class="shot" style="left:'+(s.start*pps)+'px" title="Shot '+s.n+' at '+fmt((p.offset||0)+s.start)+'">'+s.n+'</i>').join(''));
    // word ticks inside each line
    dlgItems().forEach((it,i)=>{const W=wordsOf(it.c),b=$('#mxInner .mx-blk.dl[data-it="'+i+'"]');if(!W||!b)return;b.insertAdjacentHTML('beforeend',W.map(w=>'<i class="wd" style="left:'+(w.s*pps)+'px" title="'+esc(w.w)+' · '+fmt(it.start+w.s)+'"></i>').join(''))});
    // note pins on the ruler
    const ru=$('#mxRuler');if(ru)ru.insertAdjacentHTML('beforeend',notesOf().map(n=>'<b class="nt-pin'+(n.done?' done':'')+'" style="left:'+(n.at*pps)+'px" title="'+esc(fmt(n.at)+' · '+(n.text||'Voice note'))+'"></b>').join(''))};
  // words bar above the line timing, check bar under the timeline
  const sb=$('#mxSeams');const wb=document.createElement('div');wb.id='mxWords';wb.className='row';wb.style.margin='0 0 14px';sb.before(wb);
  const tools=$('#pMix .mx-tools');const cb=document.createElement('div');cb.id='mxCheck';cb.className='ck';tools.after(cb);
  const _d=MX.dirty;MX.dirty=function(){_d.call(this);checkSoon()};const _af=MX.addFile;MX.addFile=function(...x){return held('the sound is still being added',()=>_af.apply(this,x))};
  const _o=MX.open;MX.open=function(){_o.call(this);renderNotes();wordsBar();checkBar();checkSoon()};
  const _os=MX.onScene;MX.onScene=function(){CK.last=null;_os.call(this)};
  // the plan carries notes, words and shots; agents may answer a note
  const _po=planObj;planObj=function(si){const o=_po(si),s=sceneOf(si==null?S.scene:si),m=mixOf(s),items=dlgItems(si);
    for(const l of o.lines){const it=items.find(x=>x.line===l.line);const W=it&&wordsOf(it.c);if(W&&W.length)l.words=W.map(w=>({word:w.w,at:r3(it.start+w.s),end:r3(it.start+w.e)}))}
    o.notes=(m.notes||[]).map(n=>({id:n.id,at:n.at,text:n.text||'',audio:n.audio&&!n.audio.startsWith('idb:')?n.audio:null,by:n.by||'author',done:!!n.done,reply:n.reply||null,replyBy:n.replyBy||null}));
    if(o.picture&&m.picture&&m.picture.shots)o.picture.shots=m.picture.shots.map(x=>({n:x.n,at:r3((m.picture.offset||0)+x.start),end:r3((m.picture.offset||0)+x.end),frame:x.frame||null}));
    if(o.picture&&m.picture&&m.picture.contact)o.picture.contactSheet=m.picture.contact;
    if(m.check)o.check={file:'mix/'+sceneTag(si)+'.check.json',lufs:m.check.lufs,peakDb:m.check.peakDb,warnings:m.check.warnings};
    return o};
  const _ap=applyPlan;applyPlan=function(o,si,by){const s=sceneOf(si==null?S.scene:si),m=mixOf(s),keep=(m.notes||[]).slice(),r=_ap(o,si,by);m.notes=keep;
    if(Array.isArray(o.notes))for(const x of o.notes){if(!x||typeof x!=='object')continue;const n=keep.find(k=>k.id===x.id);
      if(n){if(typeof x.reply==='string'&&x.reply!==(n.reply||'')){n.reply=x.reply.slice(0,600);n.replyBy=typeof x.replyBy==='string'?x.replyBy.slice(0,40):(o.updatedBy||'agent')}if(typeof x.done==='boolean')n.done=x.done}
      else if(typeof x.text==='string'&&x.text.trim()&&isFinite(+x.at)){keep.push({id:uid().slice(0,12),at:r3(+x.at),text:x.text.slice(0,600),by:typeof x.by==='string'?x.by.slice(0,40):(o.updatedBy||'agent'),done:false,created:Date.now()})}}
    keep.sort((a,b)=>a.at-b.at);if((si==null?S.scene:si)===S.scene){renderNotes();checkSoon()}return r};
  // words after Translate
  const _tr=translateScene;translateScene=async function(){const a=S.story,b=S.scene,before=trState().conv;await _tr();if(S.story===a&&S.scene===b&&trState().conv>before)findWords(b,true)};
  const b=$('#bTranslate');if(b)b.onclick=()=>translateScene();const mb=$('#mxTranslate');if(mb)mb.onclick=()=>translateScene();
  // catalog
  const _fu=fsUi;let catDone=false;fsUi=function(){_fu();if(FS.state==='ok'&&!catDone){catDone=true;loadCatalog()}};if(FS.state==='ok'){catDone=true;loadCatalog()}
  const _ls=LIB.set;LIB.set=function(items){_ls.call(this,items);catMerge()};
  const _lm=LIB.match;LIB.match=function(){const q=this.q.trim().toLowerCase().split(/\s+/).filter(Boolean);return this.items.filter(it=>(!this.cat||it.cat===this.cat)&&q.every(w=>(it.id+' '+it.cat+' '+it.path+' '+(it.desc||'')+' '+(it.tags||[]).join(' ')).toLowerCase().includes(w)))};
}
