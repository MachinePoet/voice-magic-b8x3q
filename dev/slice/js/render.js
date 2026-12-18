/* ---------- the render: every frame drawn at full size, encoded in Chrome (WebCodecs through Mediabunny) ----------
   Publish: 1080 x 1920, 24 fps, H.264 High at 18 Mbps, AAC 48 kHz (Opus where Windows has no AAC), fast start.
   Review: half size, light, for a quick look on the phone. The page stays still while it renders: the encoder slows if it repaints. */
const REND={on:false,stop:false};
async function allPictures(){const need=new Set();for(const s of CUT.doc.shots){if(s.painting)need.add(s.painting);if(s.plate)need.add(s.plate);for(const l of s.layers||[]){need.add(l.file);if(l.blink)need.add(l.blink);if(l.talk&&l.talk.file)need.add(l.talk.file);if(l.talk&&l.talk.mouths)Object.values(l.talk.mouths).forEach(m=>need.add(m))}}
  for(const f of CUT.doc.fx)if(f.file)need.add(f.file);ART.hold=true;const miss=[];
  for(const p of need){if(p[0]==='/'){extPic(p,()=>{});for(let i=0;i<100&&!EXT.get(p).b&&!EXT.get(p).bad;i++)await new Promise(r=>setTimeout(r,50));if(!EXT.get(p).b)miss.push(p);continue}if(isVid(p)){vidFrame(p,0,()=>{});for(let i=0;i<150&&VID.get(p).state==='new';i++)await new Promise(r=>setTimeout(r,100));if(VID.get(p).state!=='ready')miss.push(p);continue}const b=await picBitmap(p);if(b)ART.ready.set(p,b);else miss.push(p)}return miss}
async function fontsReady(){const fams=new Set(['Archivo']);for(const x of CUT.doc.texts)fams.add(x.font||'Archivo');try{await Promise.all([...fams].map(f=>document.fonts.load((f==='Archivo'?'800 ':'')+'40px "'+f+'"')));await document.fonts.ready}catch(e){}}
function fastAt(t,W,fps){const T=T_(),i=shotIndexAt(t),x=T[i];if(!x)return 1;const a=camAt(x,t,W),b=camAt(x,Math.min(x.end-0.0001,t+1/fps),W);if(!a||!b)return 1;
  const mv=Math.hypot((b.x+b.w/2-a.x-a.w/2)*W/a.w,(b.y+b.h/2-a.y-a.h/2)*W/a.w)+Math.abs(Math.log(b.w/a.w))*W+Math.abs(b.rot-a.rot)*W;return mv>6?4:1}
async function sha256(blob){const h=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function today(){const d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())}
/* the encoder loop, for the film, its square and wide versions, a review copy, and each shot with handles */
let FORCE=null; // a shot drawn on its own (its handles hold its first and last frame)
async function encode(o){const M=await mediabunny(),fps=24,W=1080*(o.scale||1),H=1920*(o.scale||1),OW=o.ow||W,OH=o.oh||H;
  // one stretch of one cut, or (for a whole short) each scene's cut one after another: segs = [{enter: async () => length}]
  const segs=o.segs||[{from:o.from,to:o.to}];
  const cv=new OffscreenCanvas(W,H),g=cv.getContext('2d',{alpha:false}),mb=new OffscreenCanvas(W,H),ocv=o.aspect?new OffscreenCanvas(OW,OH):cv,og=o.aspect?ocv.getContext('2d',{alpha:false}):null;
  const output=new M.Output({format:new M.Mp4OutputFormat({fastStart:'in-memory'}),target:new M.BufferTarget()});
  const vs=new M.CanvasSource(ocv,{codec:'avc',bitrate:o.bitrate,keyFrameInterval:2,latencyMode:'quality'});output.addVideoTrack(vs,{frameRate:fps});
  let as=null,acodec=null;const abs=[];if(o.audio){for(const c of ['aac','opus']){try{if(await M.canEncodeAudio(c,{numberOfChannels:2,sampleRate:48000,bitrate:192000})){acodec=c;break}}catch(e){}}
    if(acodec){as=new M.AudioBufferSource({codec:acodec,bitrate:192000});output.addAudioTrack(as)}}
  await output.start();const lumaC=new OffscreenCanvas(16,28),lg=lumaC.getContext('2d',{willReadFrequently:true}),dark=[];let darkRun=0,t0=performance.now(),pts=0,total=0;
  try{for(const sg of segs){if(sg.enter){const L=await sg.enter();sg.from=0;sg.to=L}const d=CUT.doc,N=Math.max(1,Math.round((sg.to-sg.from)*fps));total+=N;
    if(acodec){const ab=SND.buf?await soundForRender(sg.to-sg.from):new AudioBuffer({length:Math.max(1,Math.round((sg.to-sg.from)*48000)),sampleRate:48000,numberOfChannels:2});abs.push(ab)}
    for(let i=0;i<N;i++){if(REND.stop)throw new Error('stopped');if(o.still&&!o.still())throw new Error('moved');const t=sg.from+i/fps;FORCE=o.shot||null;
    // motion blur: when the picture moves fast (a shake, a whip, a punch), four looks inside a half-frame shutter, averaged
    const sub=d.finish.mblur!==false?fastAt(t,W,fps):1;
    for(let tries=0;tries<6;tries++){const want=new Set();if(sub>1){const tg=mb.getContext('2d');for(let k=0;k<sub;k++){drawFrame(tg,W,H,t+k*0.5/fps/sub,p=>want.add(p));g.globalAlpha=1/(k+1);g.drawImage(mb,0,0)}g.globalAlpha=1}else drawFrame(g,W,H,t,p=>want.add(p));if(!want.size)break;
      for(const p of want){if(p.startsWith('ext:')){await new Promise(r=>setTimeout(r,60))}else if(p.startsWith('vid:')){const m=p.match(/^vid:(.*)@([\d.-]+)$/);await vidExact(m[1],+m[2])}else if(!isVid(p)){const b=await picBitmap(p);if(b)ART.ready.set(p,b)}else await new Promise(r=>setTimeout(r,50))}}
    if(o.aspect==='square'){og.drawImage(cv,0,(H-OH*W/OW)/2,W,OH*W/OW,0,0,OW,OH)}
    else if(o.aspect==='wide'){// the vertical picture in the middle, the same picture blurred and darkened behind it
      og.save();og.filter='blur('+Math.round(OW/48)+'px) brightness(0.55)';const bh=OW*H/W;og.drawImage(cv,0,(OH-bh)/2,OW,bh);og.restore();const iw=OH*W/H;og.drawImage(cv,(OW-iw)/2,0,iw,OH)}
    lg.drawImage(ocv,0,0,16,28);const px=lg.getImageData(0,0,16,28).data;let y=0;for(let k=0;k<px.length;k+=4)y+=0.2126*px[k]+0.7152*px[k+1]+0.0722*px[k+2];y/=px.length/4;
    if(y<10){darkRun++}else{if(darkRun>3)dark.push({at:r3(t-darkRun/fps),frames:darkRun});darkRun=0}
    await vs.add(pts/fps,1/fps);pts++;
    if(o.progress&&i%24===0){const el=(performance.now()-t0)/1000,left=i?el/i*(N-i):0;o.progress((sg.label||o.label?(sg.label||o.label)+' · ':'')+'frame '+(i+1)+' of '+N+(i?' · about '+Math.ceil(left)+' s left':''))}}}}
  finally{FORCE=null}
  if(darkRun>3)dark.push({at:r3(pts/fps-darkRun/fps),frames:darkRun});
  vs.close();if(as){for(const ab of abs)await as.add(ab);as.close()}await output.finalize();
  return{blob:new Blob([output.target.buffer],{type:'video/mp4'}),frames:total,dark,acodec}}
const KINDS={publish:{suffix:'',label:'the film'},review:{suffix:'_review',scale:0.5,label:'a review copy'},square:{suffix:'_square',ow:1080,oh:1080,aspect:'square',label:'the square version'},wide:{suffix:'_wide',ow:1920,oh:1080,aspect:'wide',label:'the wide version'}};
async function renderFilm(kind,progress){
  if(REND.on)return;const d=CUT.doc;if(!d||!T_().length)return toast('Nothing to render yet.');
  if(!window.VideoEncoder)return progress('This browser can\'t make video. Use Chrome or Edge.',true);
  const K=KINDS[kind]||KINDS.publish;REND.on=true;REND.stop=false;stopPlay();document.body.classList.add('rendering');let res=null;const len=cutEnd(),still=onThis(),moved=()=>{if(!still())throw new Error('moved')};
  try{progress('Getting ready…');await mediabunny();
    const miss=await allPictures();if(miss.length)progress('Missing: '+miss.map(p=>p.split('/').pop()).join(', ')+'. Rendering without them.');await fontsReady();moved();
    const e=await encode({from:0,to:len,scale:K.scale,ow:K.ow?K.ow:undefined,oh:K.oh,aspect:K.aspect,bitrate:K.scale?3e6:18e6,audio:true,progress,still});moved();
    progress('Saving…');const name=today()+'_'+cutStem()+'_cut-v'+CUT.ver+K.suffix+'.mp4',where=await saveRender(name,e.blob),sum=await sha256(e.blob),qc=still()?runQC():null;
    res={file:name,kind:kind==='review'?'review':kind==='publish'?'publish':kind,at:new Date().toISOString(),seconds:r3(len),frames:e.frames,bytes:e.blob.size,sha256:sum,audio:e.acodec||'none',dark:e.dark,qcFix:qc?qc.items.filter(x=>x.level==='fix').length:null,where};
    if(still())cutStamp(res);
    progress('Saved '+name+' · '+(e.blob.size/1048576).toFixed(1)+' MB · '+fmt(len)+(e.acodec?' · sound '+e.acodec.toUpperCase():' · no sound')+(e.dark.length?' · '+e.dark.length+' dark stretch'+(e.dark.length>1?'es':'')+' to look at':'')+(where==='downloads'?' · to Downloads':' · in the cut folder\'s renders'));
  }catch(e){progress(e.message==='stopped'?'Stopped.':e.message==='moved'||!still()?MOVED:'The render didn\'t finish: '+(e.message||e),true)}
  finally{REND.on=false;ART.hold=false;document.body.classList.remove('rendering');for(const v of VID.values())v.frame=null}
  return res}
async function saveRender(name,blob){
  if(F.titlesOk){try{if(!CUT.dir)CUT.dir=await dirAt(F.titles,cutDirPath(SH.def),true);const rd=await CUT.dir.getDirectoryHandle('renders',{create:true}),fh=await rd.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(blob);await w.close();return'renders'}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return'downloads'}
/* a still of the current frame, full size, for notes and for GPT */
async function saveStill(t){await allPictures();await fontsReady();const cv=new OffscreenCanvas(1080,1920),g=cv.getContext('2d');for(let i=0;i<4;i++){const want=new Set();drawFrame(g,1080,1920,t,p=>want.add(p));if(!want.size)break;for(const p of want)if(!isVid(p)&&!p.startsWith('vid:')){const b=await picBitmap(p);if(b)ART.ready.set(p,b)}}
  ART.hold=false;const blob=await cv.convertToBlob({type:'image/png'}),name=today()+'_'+cutStem()+'_cut-v'+CUT.ver+'_'+fmt(t).replace(/[:.]/g,'-')+'.png';await saveRender(name,blob);toast('Saved a still: '+name,5000)}

/* the whole short: every scene's cut, one after another, as one film (an episode, a longer piece) */
async function renderReel(progress){if(REND.on)return;const def=SH.def,n=SH.scenes.length;if(n<2)return progress('This short has one scene: Render the film does it.',true);
  const back=SH.si;if(CUT.dirty)await saveCut();REND.on=true;REND.stop=false;stopPlay();document.body.classList.add('rendering');const done=[],skipped=[];let res=null,len=0,left=false,still=onThis();
  try{progress('Getting ready…');await mediabunny();await fontsReady();
    const segs=[...Array(n).keys()].map(si=>({label:'Scene '+(si+1)+' of '+n,enter:async()=>{REND.on=false;const ok=await openShort(def.id,si);REND.on=true;if(ok===false){left=true;throw new Error('moved')}still=onThis();if(CUT.lock)throw new Error('scene '+(si+1)+' can\'t be read right now');if(!CUT.doc||!T_().length){skipped.push(si+1);return 0.04}await allPictures();if(!still())throw new Error('moved');done.push(si+1);const L=cutEnd();len+=L;return L}}));
    const e=await encode({segs,bitrate:18e6,audio:true,progress,still:()=>still()});if(!still())throw new Error('moved');
    const name=today()+'_'+def.titleId+'_reel.mp4',where=await saveRender(name,e.blob),sum=await sha256(e.blob);res={file:name,kind:'reel',scenes:done,at:new Date().toISOString(),seconds:r3(len),frames:e.frames,bytes:e.blob.size,sha256:sum,audio:e.acodec||'none',dark:e.dark,where};
    progress('Saved '+name+' · scenes '+done.join(', ')+(skipped.length?' · no cut yet for scene '+skipped.join(', '):'')+' · '+fmt(len)+' · '+(e.blob.size/1048576).toFixed(1)+' MB');
  }catch(err){if(!still())left=true;progress(err.message==='stopped'?'Stopped.':left?MOVED:'The render didn\'t finish: '+(err.message||err),true)}
  finally{REND.on=false;ART.hold=false;document.body.classList.remove('rendering');if(!left)await openShort(def.id,back);if(res&&!left)cutStamp(res)}}
