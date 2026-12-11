/* ---------- the render: every frame drawn at full size, encoded in Chrome (WebCodecs through Mediabunny) ----------
   Publish: 1080 x 1920, 24 fps, H.264 High at 18 Mbps, AAC 48 kHz (Opus where Windows has no AAC), fast start.
   Review: half size, light, for a quick look on the phone. The page stays still while it renders: the encoder slows if it repaints. */
const REND={on:false,stop:false};
async function allPictures(){const need=new Set();for(const s of CUT.doc.shots){if(s.painting)need.add(s.painting);if(s.plate)need.add(s.plate);for(const l of s.layers||[]){need.add(l.file);if(l.blink)need.add(l.blink);if(l.talk&&l.talk.file)need.add(l.talk.file)}}
  for(const f of CUT.doc.fx)if(f.file)need.add(f.file);ART.hold=true;const miss=[];
  for(const p of need){if(p[0]==='/'){extPic(p,()=>{});for(let i=0;i<100&&!EXT.get(p).b&&!EXT.get(p).bad;i++)await new Promise(r=>setTimeout(r,50));if(!EXT.get(p).b)miss.push(p);continue}if(isVid(p)){vidFrame(p,0,()=>{});for(let i=0;i<150&&VID.get(p).state==='new';i++)await new Promise(r=>setTimeout(r,100));if(VID.get(p).state!=='ready')miss.push(p);continue}const b=await picBitmap(p);if(b)ART.ready.set(p,b);else miss.push(p)}return miss}
async function fontsReady(){const fams=new Set(['Archivo']);for(const x of CUT.doc.texts)fams.add(x.font||'Archivo');try{await Promise.all([...fams].map(f=>document.fonts.load((f==='Archivo'?'800 ':'')+'40px "'+f+'"')));await document.fonts.ready}catch(e){}}
function fastAt(t,W,fps){const T=T_(),i=shotIndexAt(t),x=T[i];if(!x)return 1;const a=camAt(x,t,W),b=camAt(x,Math.min(x.end-0.0001,t+1/fps),W);if(!a||!b)return 1;
  const mv=Math.hypot((b.x+b.w/2-a.x-a.w/2)*W/a.w,(b.y+b.h/2-a.y-a.h/2)*W/a.w)+Math.abs(Math.log(b.w/a.w))*W+Math.abs(b.rot-a.rot)*W;return mv>6?4:1}
async function sha256(blob){const h=await crypto.subtle.digest('SHA-256',await blob.arrayBuffer());return[...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')}
function today(){const d=new Date();return d.getFullYear()+'-'+pad2(d.getMonth()+1)+'-'+pad2(d.getDate())}
async function renderFilm(kind,progress){
  if(REND.on)return;const d=CUT.doc;if(!d||!T_().length)return toast('Nothing to render yet.');
  if(!window.VideoEncoder)return progress('This browser can\'t make video. Use Chrome or Edge.',true);
  REND.on=true;REND.stop=false;stopPlay();document.body.classList.add('rendering');
  const pub=kind!=='review',W=pub?1080:540,H=pub?1920:960,fps=24,len=cutEnd(),N=Math.ceil(len*fps);let M,out=null,res=null;
  try{
    progress('Getting ready…');M=await mediabunny();
    const miss=await allPictures();if(miss.length)progress('Missing: '+miss.map(p=>p.split('/').pop()).join(', ')+'. Rendering without them.');
    await fontsReady();
    const cv=new OffscreenCanvas(W,H),g=cv.getContext('2d',{alpha:false}),mb=new OffscreenCanvas(W,H);
    const output=new M.Output({format:new M.Mp4OutputFormat({fastStart:'in-memory'}),target:new M.BufferTarget()});
    const vs=new M.CanvasSource(cv,{codec:'avc',bitrate:pub?18e6:3e6,keyFrameInterval:2,latencyMode:'quality'});output.addVideoTrack(vs,{frameRate:fps});
    let as=null,ab=null,acodec=null;if(SND.buf){ab=await soundForRender(len);for(const c of ['aac','opus']){try{if(await M.canEncodeAudio(c,{numberOfChannels:2,sampleRate:48000,bitrate:192000})){acodec=c;break}}catch(e){}}
      if(acodec){as=new M.AudioBufferSource({codec:acodec,bitrate:192000});output.addAudioTrack(as)}}
    await output.start();const lumaC=new OffscreenCanvas(16,28),lg=lumaC.getContext('2d',{willReadFrequently:true}),dark=[];let darkRun=0,t0=performance.now();
    for(let i=0;i<N;i++){if(REND.stop)throw new Error('stopped');const t=i/fps;
      // motion blur: when the picture moves fast (a shake, a whip, a punch), four looks inside a half-frame shutter, averaged
      const sub=d.finish.mblur!==false?fastAt(t,W,fps):1;
      for(let tries=0;tries<6;tries++){const want=new Set();if(sub>1){const tg=mb.getContext('2d');for(let k=0;k<sub;k++){drawFrame(tg,W,H,t+k*0.5/fps/sub,p=>want.add(p));g.globalAlpha=1/(k+1);g.drawImage(mb,0,0)}g.globalAlpha=1}else drawFrame(g,W,H,t,p=>want.add(p));if(!want.size)break;
        for(const p of want){if(p.startsWith('ext:')){await new Promise(r=>setTimeout(r,60))}else if(p.startsWith('vid:')){const m=p.match(/^vid:(.*)@([\d.]+)$/);await vidExact(m[1],+m[2])}else if(!isVid(p)){const b=await picBitmap(p);if(b)ART.ready.set(p,b)}else await new Promise(r=>setTimeout(r,50))}}
      lg.drawImage(cv,0,0,16,28);const px=lg.getImageData(0,0,16,28).data;let y=0;for(let k=0;k<px.length;k+=4)y+=0.2126*px[k]+0.7152*px[k+1]+0.0722*px[k+2];y/=px.length/4;
      if(y<10){darkRun++}else{if(darkRun>3)dark.push({at:(i-darkRun)/fps,frames:darkRun});darkRun=0}
      await vs.add(t,1/fps);
      if(i%24===0){const el=(performance.now()-t0)/1000,left=i?el/i*(N-i):0;progress('Frame '+(i+1)+' of '+N+(i?' · about '+Math.ceil(left)+' s left':''))}}
    if(darkRun>3)dark.push({at:(N-darkRun)/fps,frames:darkRun});
    vs.close();if(as&&ab){await as.add(ab);as.close()}
    progress('Finishing the file…');await output.finalize();
    const blob=new Blob([output.target.buffer],{type:'video/mp4'}),name=today()+'_'+d.titleId+'_cut-v'+CUT.ver+(pub?'':'_review')+'.mp4';
    const where=await saveRender(name,blob),sum=await sha256(blob),qc=runQC();
    res={file:name,kind:pub?'publish':'review',at:new Date().toISOString(),seconds:r3(len),frames:N,bytes:blob.size,sha256:sum,audio:acodec||'none',dark,qcFix:qc?qc.items.filter(x=>x.level==='fix').length:null,where};
    cutChange(()=>{(d.renders||(d.renders=[])).push(res)},true);
    progress('Saved '+name+' · '+(blob.size/1048576).toFixed(1)+' MB · '+fmt(len)+(acodec?' · sound '+acodec.toUpperCase():' · no sound')+(dark.length?' · '+dark.length+' dark stretch'+(dark.length>1?'es':'')+' to look at':'')+(where==='downloads'?' · to Downloads':' · in the cut folder\'s renders'));
    out=blob;
  }catch(e){progress(e.message==='stopped'?'Stopped.':'The render didn\'t finish: '+(e.message||e),true)}
  finally{REND.on=false;ART.hold=false;document.body.classList.remove('rendering');for(const v of VID.values())v.frame=null}
  return res}
async function saveRender(name,blob){
  if(F.titlesOk){try{if(!CUT.dir)CUT.dir=await dirAt(F.titles,cutDirPath(SH.def),true);const rd=await CUT.dir.getDirectoryHandle('renders',{create:true}),fh=await rd.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(blob);await w.close();return'renders'}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return'downloads'}
/* a still of the current frame, full size, for notes and for GPT */
async function saveStill(t){await allPictures();await fontsReady();const cv=new OffscreenCanvas(1080,1920),g=cv.getContext('2d');for(let i=0;i<4;i++){const want=new Set();drawFrame(g,1080,1920,t,p=>want.add(p));if(!want.size)break;for(const p of want)if(!isVid(p)&&!p.startsWith('vid:')){const b=await picBitmap(p);if(b)ART.ready.set(p,b)}}
  ART.hold=false;const blob=await cv.convertToBlob({type:'image/png'}),name=today()+'_'+CUT.doc.titleId+'_cut-v'+CUT.ver+'_'+fmt(t).replace(/[:.]/g,'-')+'.png';await saveRender(name,blob);toast('Saved a still: '+name,5000)}
