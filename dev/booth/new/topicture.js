/* ====================================================================
   v24: record to picture. The board gives each line a place on the
   picture. Pick a line and press R: the picture rolls a few seconds
   before the place, three beeps count you in, a streamer crosses the
   frame, and you read on the fourth beat, watching the picture. The
   take lands where you spoke it. The board never retimes itself.
   ==================================================================== */
const TP={places:null,key:'',sig:'',file:null,ver:0,run:null,raf:0,scanAt:0,noAccess:false,shown:''};
const TP_TAIL=1.5,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const tpOn=()=>curMode()==='pic';
/* v27: a place that carries its line's words follows the line, so adding a line to the script doesn't shift every place after it */
const tpNorm=x=>String(x||'').toLowerCase().replace(/\[[^\]]*\]/g,' ').replace(/[^a-z0-9]+/g,' ').trim();
function tpPlace(i){if(!TP.places||i==null)return null;const ln=scenes()[S.scene]&&scenes()[S.scene].lines[i];
  /* Dec 15 2026: two lines that say the same thing take their places in order (both used to land on the first one's spot), and a reworded line keeps the place it had */
  if(ln){const say=l=>{const w=tpNorm(l.text),o=sc()._said&&sc()._said[w];return o!=null&&!TP.places.some(p=>p.text&&tpNorm(p.text)===w)?o:w},w=say(ln),byText=TP.places.filter(p=>p.text&&tpNorm(p.text)===w).sort((a,b)=>a.line-b.line);
    if(byText.length){const same=scenes()[S.scene].lines.map((l,j)=>say(l)===w?j:-1).filter(j=>j>=0);if(byText.length===1&&same.length===1)return byText[0];if(same.length!==byText.length){const x=byText.find(p=>p.line===i+1);if(x)return x}return byText[same.indexOf(i)]||null}}
  return TP.places.find(p=>!p.text&&p.line===i+1)||null}
async function tpScan(force,ask){
  const def=S.story&&storyDef(S.story);if(!def||!def.titleId){TP.places=null;TP.key='';return}
  const k=S.story+':'+S.scene;if(!force&&TP.key===k&&performance.now()-TP.scanAt<4000)return;TP.scanAt=performance.now();
  let h=null;try{h=window.__LVM_TITLES||await titlesDir(!!ask)}catch(e){}
  /* v25: the places are also found in the booth's own folder (raw\<title>\board), so no second folder grant is needed */
  const roots=[];if(h)for(const path of [def.titleId+'/board','board-tests/'+def.titleId])roots.push([h,path]);
  if(FS.state==='ok'&&FS.dir)roots.push([FS.dir,def.titleId+'/board']);
  if(!roots.length){TP.noAccess=true;if(TP.key!==k){TP.places=null;TP.sig=''}TP.key=k;tpRender(true);return}
  TP.noAccess=false;let best=null;
  /* Dec 15 2026: "it can't be read just now" isn't "there are none". If Drive is away or the file is half saved, what was known stays, and nothing on this scene is moved along.
     And when two folders each hold places, the ones saved last are used: the highest number used to win, so the Hub's old version 10 beat the version 1 he'd just made in Eye Magic. */
  const here=()=>k===S.story+':'+S.scene,alive=async r=>{try{for await(const x of r.entries())break;return true}catch(e){return false}},dontKnow=()=>{if(TP.key!==k){TP.places=null;TP.sig='';TP.key=k}TP.unsure=true;tpRender(true)};let unsure=false;
  for(const [root,path] of roots){let d=root,top=null;try{for(const part of path.split('/'))d=await d.getDirectoryHandle(part)}catch(e){if(!e||e.name!=='NotFoundError'||!await alive(root))unsure=true;continue}
    try{for await(const [n,fh] of d.entries()){const m=n.match(/_board_v(\d+)\.board\.json$/i);if(fh.kind==='file'&&m&&(!top||+m[1]>top.ver))top={name:n,ver:+m[1],fh}}if(top){top.f=await top.fh.getFile();if(!best||top.f.lastModified>best.f.lastModified)best=top}}catch(e){unsure=true}}
  if(!here())return;if(unsure)return dontKnow();const scn=sc();
  if(!best){TP.places=null;TP.sig='';TP.file=null;TP.ver=0;TP.key=k;TP.unsure=false;delete scn._places;scn._noPlaces=true;tpRender(true);return}
  try{const f=best.f,sig=best.name+'|'+f.lastModified+'|'+k;if(sig===TP.sig){TP.unsure=false;return}
    const o=JSON.parse(await f.text());if(!here())return;TP.unsure=false;TP.sig=sig;TP.file=best.name;TP.ver=best.ver;TP.key=k;
    TP.places=Array.isArray(o.place)?o.place.filter(p=>p&&(+p.scene||1)===S.scene+1&&isFinite(+p.line)&&isFinite(+p.start)&&isFinite(+p.end)).map(p=>({line:+p.line,start:+p.start,end:Math.max(+p.start,+p.end),text:p.text||''})):null;
    if(TP.places&&!TP.places.length)TP.places=null;
    if(!TP.places){delete scn._places;scn._noPlaces=true}else{delete scn._noPlaces;/* places saved by number only (Eye Magic's): the words each number meant when they came in are kept, so they follow the line */
      const id=best.name+'|'+f.lastModified,had=scn._places&&scn._places.id===id?scn._places.words:null,words={},L=scenes()[S.scene].lines;
      for(const p of TP.places)if(!p.text){const t=had?had[p.line]:L[p.line-1]&&L[p.line-1].text;if(t){p.text=t;words[p.line]=t}}scn._places={id,words}}}catch(e){return dontKnow()}
  tpRender(true);
}
/* the picture: the same file the Mix page plays */
async function tpLoadPic(){const v=$('#tpVideo');if(!v)return;try{await picLoad()}catch(e){}
  const p=picOf();if(p&&PIC.url&&!p.missing){if(v.dataset.u!==PIC.url){v.src=PIC.url;v.dataset.u=PIC.url;v.load()}}else if(v.dataset.u){v.removeAttribute('src');v.dataset.u='';v.load()}}
function tpSeek(v,t){return new Promise(res=>{if(!v||!v.src||v.readyState<1){res();return}const to=setTimeout(res,1200);v.onseeked=()=>{clearTimeout(to);v.onseeked=null;res()};try{v.currentTime=Math.max(0,Math.min((v.duration||1e9)-0.02,t))}catch(e){clearTimeout(to);res()}})}
function tpBeep(at){const c=A.ctx,o=c.createOscillator(),g=c.createGain();o.frequency.value=1000;g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(0.22,at+0.005);g.gain.setValueAtTime(0.22,at+0.11);g.gain.linearRampToValueAtTime(0,at+0.12);
  o.connect(g);g.connect(A.master);o.start(at);o.stop(at+0.13);A.sources.push(o)}
function tpGuess(cue){const ln=scenes()[S.scene].lines[cue];const w=ln?String(ln.text||'').replace(/\[[^\]]*\]/g,' ').split(/\s+/).filter(Boolean).length:6;return Math.max(2.5,w*0.42+1.2)}
/* v26: every keeper on its line's place, trimmed to the voice so button clicks drop out.
   v27: a straight-through read (one take over several lines) is cut at the air between the lines first. */
function tpSegs(d,sr,a,b){const hop=Math.round(sr*0.01),i0=Math.floor(a*sr),i1=Math.min(d.length,Math.floor(b*sr)),fr=[];
  for(let i=i0;i+hop<=i1;i+=hop){let q=0;for(let j=i;j<i+hop;j++)q+=d[j]*d[j];fr.push(10*Math.log10(q/hop+1e-12))}
  /* v28: the threshold sits above the room's own noise, and a stretch only counts as a line if it gets properly loud */
  const so=fr.filter(x=>x>-110).sort((x,y)=>x-y);if(!so.length)return[];const floor=so[Math.floor(so.length*0.1)],mx=so[so.length-1],thr=Math.max(floor+10,mx-30,-60);
  let segs=[],cur=null;fr.forEach((db,k)=>{const t=a+k*0.01;if(db>thr){if(!cur)cur={s:t,e:t+0.01,pk:db};else{cur.e=t+0.01;cur.pk=Math.max(cur.pk,db)}}else if(cur&&t-cur.e>0.25){segs.push(cur);cur=null}});if(cur)segs.push(cur);
  return segs.filter(g=>g.e-g.s>=0.15&&g.pk>=thr+8)}
function tpSplitRun(c,tk,lines,exact){const n=lines.length;
  if(exact&&tpSegs(tk.data,tk.sr,c.in||0,Math.min(tk.data.length/tk.sr,c.out||1e9)).length!==n)return null; /* Dec 13 2026: re-cutting a read that's already in pieces only when the air matches the lines exactly. After a line was cut from the script, guessing merged two lines into one piece. */
  /* Dec 15 2026: which breath ends a line is decided by readCuts(), the same as everywhere else. Joining up the shortest gaps put 34 of 115 cuts in the wrong place. */
  const p=readPieces(c,tk,lines);return p&&p.length===n?p.map((g,j)=>({line:lines[j],in:r3(g.in),out:r3(g.out)})):null}
async function tpTidy(quiet){await tpScan(true);if(!TP.places){if(!quiet)toast('No places for this scene, so there\'s nothing to line up.',5000);return 0}
  const s=sc(),pic=picOf(),off=pic?pic.offset||0:0,P=scenes()[S.scene],isChar=c=>(s.tracks.find(x=>x.id===c.trackId)||{}).role==='char';let n=0,cut=0;const miss=[];
  const runs=s.clips.filter(c=>!c.muted&&isChar(c)&&c.cue!=null&&c.cueEnd!=null&&c.cueEnd>c.cue);
  const recut=s.clips.filter(c=>c.muted&&isChar(c)&&c.cue!=null&&c.cueEnd!=null&&c.cueEnd>c.cue&&s.clips.some(p=>p.fromRun===c.id&&!p.muted));
  await loadTakes([...new Set(s.clips.filter(c=>!c.muted&&isChar(c)).map(c=>c.takeId))]);if(MX.push)MX.push();let fixed=0;
  for(const c of recut){const tk=T.get(c.takeId);if(!tk)continue;const tr=s.tracks.find(x=>x.id===c.trackId),lines=[];
    for(let i=c.cue;i<=c.cueEnd;i++){const l=P.lines[i];if(l&&!l.note&&!l.sfx&&l.speakers&&l.speakers.includes(tr.name))lines.push(i)}
    const parts=lines.length>1?tpSplitRun(c,tk,lines,true):null;if(!parts)continue;
    for(const p of parts){const pc=s.clips.find(x=>x.fromRun===c.id&&!x.muted&&x.cue===p.line);if(pc&&(Math.abs(pc.in-p.in)>0.05||Math.abs(pc.out-p.out)>0.05)){pc.in=p.in;pc.out=p.out;if(!(c.conv&&p.in>=c.conv.cin-0.02&&p.out<=c.conv.cout+0.02))delete pc.conv;else pc.conv=c.conv;pc.recut=true;fixed++}}}
  for(const c of runs){const tk=T.get(c.takeId);if(!tk)continue;const tr=s.tracks.find(x=>x.id===c.trackId),lines=[];
    for(let i=c.cue;i<=c.cueEnd;i++){const l=P.lines[i];if(l&&!l.note&&!l.sfx&&l.speakers&&l.speakers.includes(tr.name))lines.push(i)}
    const parts=lines.length>1?tpSplitRun(c,tk,lines):null;if(!parts){miss.push((c.cue+1)+'–'+(c.cueEnd+1));continue}
    for(const p of parts){for(const o of s.clips)if(!o.muted&&o!==c&&o.trackId===c.trackId&&o.cue===p.line&&(o.cueEnd==null||o.cueEnd===p.line))o.muted=true;
      s.clips.push({...c,id:uid(),cue:p.line,cueEnd:p.line,in:p.in,out:p.out,start:(()=>{const pl=tpPlace(p.line);return pl?r3(pl.start+off):0})(),marks:undefined,conv:(c.conv&&p.in>=c.conv.cin-0.02&&p.out<=c.conv.cout+0.02)?c.conv:undefined,lineText:P.lines[p.line].text,lineEndText:undefined,lineId:undefined,muted:false,fromRun:c.id,name:'Line '+(p.line+1)+' · from a straight read'})}
    c.muted=true;cut++}
  const ks=[];P.lines.forEach((l,i)=>{const pl=tpPlace(i);if(!pl)return;for(const c of s.clips)if(!c.muted&&c.cue===i&&(c.cueEnd==null||c.cueEnd===i)&&isChar(c))ks.push([c,pl])});
  if(!ks.length){if(!quiet)toast(miss.length?'Couldn\'t hear separate lines in the straight read (lines '+miss.join(', ')+'). Leave a clear breath between lines.':'No keepers on lines with places yet.',7000);return 0}
  for(const [c,pl] of ks){const tk=T.get(c.takeId);if(!tk)continue;const dur=tk.data.length/tk.sr,lo=Math.max(0,c.in||0),hi=Math.min(dur,c.out||dur); /* Dec 13 2026: trim inside the clip's own range. It used to search the whole take, so a piece of a straight read grew back over the other lines (David's last line played the read from the top). */
    const sl=tk.data.subarray(Math.floor(lo*tk.sr),Math.floor(hi*tk.sr)),inn=lo+Math.min(onsetOf(sl,tk.sr),Math.max(0,hi-lo-0.3)),out=Math.max(inn+0.3,lo+voiceEndOf(sl,tk.sr));
    if(!quiet)delete c.hand;const st0=c.spaced||c.hand?c.start:r3(pl.start+off);if(Math.abs(c.in-inn)>0.005||Math.abs(c.out-out)>0.005||Math.abs(c.start-st0)>0.005){c.in=r3(inn);c.out=r3(out);c.start=st0;n++}}
  if(n||cut||fixed){if(typeof DLGBUF!=='undefined')DLGBUF.clear();markDirty();renderLines();if(MX.renderTl)MX.renderTl()}
  if(!quiet)toast((fixed?'Re-cut '+fixed+' line'+(fixed>1?'s':'')+' of the straight read at the right pauses. ':'')+(cut?'Cut '+(cut>1?cut+' straight reads':'the straight read')+' into lines. ':'')+(n?'Put '+n+' keeper'+(n>1?'s':'')+' on '+(n>1?'their places':'its place')+', trimmed to the voice.':'Every keeper is already on its place.')+(miss.length?' Couldn\'t split lines '+miss.join(', ')+'.':''),8000);return n}
async function tpGo(rec){
  if(A.recording||A.saving)return;
  const tr=recTrackFor('pic');if(!tr){toast('Pick who you\'re recording at the top first.');return}
  if(rec){if(!await micReady())return}else await ensureCtx();
  if(A.playing)stopPlay();stopTake();
  const cue=findLine(Math.max(0,S.cue),1,tr,'pic');if(cue==null){toast('No '+tr.name+' lines from here in this scene. Click a line to pick it.');return}
  await tpScan(false);await tpLoadPic();
  const pl=tpPlace(cue),pic=picOf(),off=pic?pic.offset||0:0,v=$('#tpVideo'),hasV=!!(v&&v.src&&pic&&!pic.missing);
  const s0=pl?pl.start+off:S.playhead,s1=pl?pl.end+off:S.playhead+tpGuess(cue),pre=clamp(+prefs.tpPre||4,1,6),playStart=Math.max(0,s0-pre),capAt=Math.max(playStart,s0-0.85);
  if(hasV)await tpSeek(v,playStart-off);
  stopSources();A.playIn=null;
  const Tplay=A.ctx.currentTime+0.12,Ts=Tplay+(s0-playStart),Tcap=Tplay+(capAt-playStart);
  schedule(playStart,Tplay,rec?tr.id:null);
  if(prefs.tpBeeps!==false)for(const k of [3,2,1])if(s0-k>=playStart-0.01)tpBeep(Ts-k);
  TP.run={rec,line:cue,s0,s1,playStart,Tplay,Ts,Tend:s1!=null?Tplay+(s1-playStart):null,off,hasV,placed:!!pl};
  A.t0=Tplay;A.pos0=playStart;A.playing=true;S.cue=cue;
  if(rec){A.recMode='dub';A.recCue=cue;A.marks=[{i:cue,at:Tcap}];A.recName=tr.name;A.recTrack=tr.id;A.recPos=capAt;A.recT0=Tcap;A.capture='take';L.msg=null;L.lastAct=performance.now();
    capStart(Tcap);A.recording=true;VF.used=false;VF.moved=false}
  if(hasV)setTimeout(()=>{if(TP.run&&TP.run.Tplay===Tplay)v.play().catch(()=>{})},Math.max(0,(Tplay-A.ctx.currentTime)*1000));
  ui();renderLines();tpStick(true);tpLoop();
}
function tpStick(show){const bx=$('#tpPanel');if(!bx||bx.hidden)return;const tb=$('#topbox'),h=tb?tb.getBoundingClientRect().height:0,fit=innerHeight>=820;bx.classList.toggle('stick',fit);bx.style.top=fit?Math.round(h+8)+'px':'';
  if(show){const r=bx.getBoundingClientRect();if(r.top<h||r.top>innerHeight*0.5)scrollBy({top:r.top-h-12,behavior:'smooth'})}}
function tpLoop(){cancelAnimationFrame(TP.raf);
  const step=()=>{const R=TP.run;if(!R)return;const live=R.rec?(A.recording||A.saving):A.playing;if(!live){tpEnd();return}
    const t=A.ctx.currentTime,pos=R.playStart+(t-R.Tplay),v=$('#tpVideo');
    if(R.hasV&&v&&!v.paused&&!A.saving){const want=pos-R.off;if(want>=0&&Math.abs(v.currentTime-want)>0.1)v.currentTime=want}
    const to=R.Ts-t,st=$('#tpStreamer');if(st){if(to>0&&to<=2){st.style.display='block';st.style.left=((1-to/2)*100)+'%'}else st.style.display='none'}
    const pu=$('#tpPunch');if(pu)pu.classList.toggle('on',to<=0&&to>-0.3);
    const fill=$('#tpFill'),bar=$('#tpBar');if(fill&&R.s1!=null){const f=clamp((pos-R.s0)/Math.max(0.05,R.s1-R.s0),0,1);fill.style.width=(f*100)+'%';bar.classList.toggle('over',pos>R.s1)}
    const tc=$('#tpTc');if(tc)tc.textContent=fmt(Math.max(0,pos-R.off));
    if(R.Tend!=null&&t>R.Tend+TP_TAIL&&prefs.tpAuto!==false&&!A.saving){if(R.rec){if(A.recording){stopRec();}}else{stopPlay();tpEnd();return}}
    TP.raf=requestAnimationFrame(step)};
  TP.raf=requestAnimationFrame(step)}
function tpEnd(){cancelAnimationFrame(TP.raf);const R=TP.run;TP.run=null;const v=$('#tpVideo');if(v&&!v.paused)v.pause();
  const st=$('#tpStreamer');if(st)st.style.display='none';const pu=$('#tpPunch');if(pu)pu.classList.remove('on');const bar=$('#tpBar');if(bar)bar.classList.remove('over');
  TP.shown='';tpRender(true)}
/* the panel */
function tpRender(force){
  const box=$('#tpPanel');if(!box)return;const on=tpOn()&&!!S.story&&!!st();box.hidden=!on;if(!on)return;
  if(TP.run&&!force)return;
  const tr=recTrackFor('pic'),cue=tr?findLine(Math.max(0,S.cue),1,tr,'pic'):null,pl=tpPlace(cue),pic=picOf(),off=pic?pic.offset||0:0;
  const sig=[S.story,S.scene,cue,pl&&pl.start,pl&&pl.end,TP.sig,TP.noAccess,pic&&pic.name,pic&&pic.missing,off,tr&&tr.id,!!PIC.board].join('|');
  if(!force&&sig===TP.shown)return;TP.shown=sig;
  const ln=cue!=null?scenes()[S.scene].lines[cue]:null;
  $('#tpLine').innerHTML=ln?'<b>Line '+(cue+1)+'</b> · '+esc(ln.speakers.join(' & '))+'<div class="tp-txt">'+esc(ln.text.replace(/\[[^\]]*\]\s*/g,''))+'</div>':(tr?'No '+esc(tr.name)+' lines from here.':'Pick who you\'re recording at the top.');
  let info='';
  if(cue==null)info='';
  else if(pl)info='Its place on the picture: <b>'+fmt(pl.start)+'</b> to <b>'+fmt(pl.end)+'</b> ('+(pl.end-pl.start).toFixed(1)+' s). The bar fills as the place runs; it turns red if you run past it.';
  else if(TP.noAccess&&!TP.file)info='<b class="lbad">This line has no place on the picture.</b> Voice Magic can\'t see the board\'s places, so a take starts at the playhead ('+fmt(S.playhead)+') and stops on its own after the line. <button class="linkish" id="tpFind">Find the board</button>';
  else if(!TP.file)info='<b class="lbad">No places for this short yet.</b> A take starts at the playhead ('+fmt(S.playhead)+') and stops on its own after the line.';
  else info='The board (v'+TP.ver+') has no place for this line yet, so a take starts at the playhead ('+fmt(S.playhead)+') and stops on its own after the line. Place it on the board\'s timeline in Eye Magic.';
  if(TP.file)info+='<div class="hint">Places from '+esc(TP.file)+'.</div>';
  $('#tpInfo').innerHTML=info;
  const none=$('#tpNone');
  if(!pic||pic.missing){none.hidden=false;none.innerHTML=(pic&&pic.missing?'Can\'t find this scene\'s picture.':'No picture on this scene yet.')+(PIC.board&&!PIC.board.noAccess?'<br><button class="linkish" id="tpAnim">Use the board\'s animatic</button>':'<br>Load one on the Mix page.')}else none.hidden=true;
  const a=$('#tpAnim');if(a)a.onclick=async()=>{await useBoardAnim();await tpLoadPic();tpRender(true)};
  const fd=$('#tpFind');if(fd)fd.onclick=()=>tpScan(true,true);
  $('#tpFill').style.width='0%';{const tc=$('#tpTc');if(tc)tc.textContent=pl?fmt(pl.start):''}tpStick(false);
  const v=$('#tpVideo');if(v&&v.src&&pl)tpSeek(v,pl.start);
}
function tpInit(){
  const stand=$('section.page[data-page="record"] .stand');if(!stand)return;
  const box=document.createElement('div');box.id='tpPanel';box.className='tp-panel';box.hidden=true;box.setAttribute('aria-label','Record to picture');
  box.innerHTML='<div class="tp-screen"><video id="tpVideo" playsinline muted preload="auto"></video><div class="tp-none" id="tpNone" hidden></div><div class="tp-streamer" id="tpStreamer"></div><div class="tp-punch" id="tpPunch"></div><span class="tp-tc" id="tpTc"></span></div>'+
    '<div class="tp-side"><div class="tp-line" id="tpLine"></div><div class="tp-bar" id="tpBar" title="The line\'s place on the picture"><i id="tpFill"></i></div><div class="tp-info" id="tpInfo"></div>'+
    '<div class="tp-ctl"><button id="tpTidy" title="Moves every keeper in this scene onto its line\'s place and trims it to the voice, so clicks at the start and end drop out">Put every keeper on its place</button></div><div class="tp-ctl"><button id="tpWatch" title="Play the picture around this line\'s place, with the count-in, without recording">▶ Watch the place</button><button id="tpRec" class="rec">● Record to picture <kbd>R</kbd></button></div>'+
    '<div class="tp-ctl"><label>Count-in <select id="tpPre"><option value="2">2 s</option><option value="3">3 s</option><option value="4">4 s</option></select></label><label class="cb"><input type="checkbox" id="tpBeeps"> Three beeps</label><label class="cb"><input type="checkbox" id="tpAuto"> Stop after the place</label><label class="cb"><input type="checkbox" id="tpSnap"> Land each take on its place</label></div>'+
    '<p class="hint tp-how">Headphones on. The picture rolls in, the beeps count three, and the line comes up. Read it when it feels right: you don\'t have to hit the beep. Each take lands on the line\'s place, the earlier take steps aside, and the booth stays on this line, so R again is another take. ↓ moves on.</p></div>';
  stand.prepend(box);
  $('#tpPre').value=String(clamp(+prefs.tpPre||4,2,4));$('#tpPre').onchange=e=>{prefs.tpPre=+e.target.value;savePrefs()};
  $('#tpBeeps').checked=prefs.tpBeeps!==false;$('#tpBeeps').onchange=e=>{prefs.tpBeeps=e.target.checked;savePrefs()};
  $('#tpSnap').checked=prefs.tpSnap!==false;$('#tpSnap').onchange=e=>{prefs.tpSnap=e.target.checked;savePrefs()};$('#tpAuto').checked=prefs.tpAuto!==false;$('#tpAuto').onchange=e=>{prefs.tpAuto=e.target.checked;savePrefs()};
  $('#tpTidy').onclick=()=>tpTidy(false);
  $('#tpWatch').onclick=()=>{if(TP.run&&!TP.run.rec){stopPlay();tpEnd()}else tpGo(false)};
  $('#tpRec').onclick=()=>{if(A.recording)stopRec();else tpGo(true)};
  $('#modeSel').addEventListener('change',()=>{if(tpOn()){tpScan(true);tpLoadPic()}tpRender(true)});
  setInterval(()=>{if(curPage()==='record'&&!TP.run&&!document.hidden){tpScan(false);if(tpOn())tpRender(false)}},1500);
  addEventListener('resize',()=>tpStick(false));
  setTimeout(()=>{tpScan(true);if(tpOn())tpLoadPic()},800);
}
