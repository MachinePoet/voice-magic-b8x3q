/* ---------- sound: the mix from Voice Magic, or the read as a scratch track ----------
   Voice Magic hands its mix to 20 Titles\<short>\sound\<date>_<short>_s01_mix_vN\. The newest one is used unless
   the cut names a file. Its .mix.json says where its first sample sits on the read's clock. */
const SND={buf:null,file:'',name:'',scratch:false,startsAt:0,peaks:null,envRead:null,lufs:null,peak:null,mixes:[],src:null,t0:0,pos0:0,playing:false};
async function findMixes(){SND.mixes=[];const td=await titleDir(SH.def);if(!td)return[];let sd;try{sd=await td.getDirectoryHandle('sound')}catch(e){return[]}
  const out=[];for await(const [n,h] of sd.entries()){if(h.kind!=='directory')continue;for await(const [m,fh] of h.entries()){const k=fh.kind==='file'&&m.match(/_mix_v(\d+)\.wav$/i);if(k){const f=await fh.getFile();out.push({path:'sound/'+n+'/'+m,name:m,dir:n,v:+k[1],mod:f.lastModified,fh,folder:h})}}}
  out.sort((a,b)=>b.dir.localeCompare(a.dir)||b.v-a.v||b.mod-a.mod);SND.mixes=out;return out}
async function loadSound(){
  const d=CUT.doc;SND.buf=null;SND.peaks=null;SND.scratch=false;SND.file='';SND.name='';SND.lufs=null;SND.peak=null;
  await findMixes();let pick=null;
  if(d&&d.sound&&d.sound.file)pick=SND.mixes.find(m=>m.path===d.sound.file)||null;
  if(!pick&&d&&!(d.sound&&d.sound.file))pick=SND.mixes[0]||null;
  if(pick){try{const f=await pick.fh.getFile();SND.buf=await decodeFile(f);SND.file=pick.path;SND.name=pick.name;
      // where the mix starts on the read's clock: on the picture's first frame if Voice Magic had one, else 0.5 s before 0
      let starts=d.sound&&d.sound.file===pick.path?d.sound.startsAt:null;
      if(starts==null){try{const jf=await(await pick.folder.getFileHandle(pick.name.replace(/\.wav$/i,'.mix.json'))).getFile(),o=JSON.parse(await jf.text());starts=o.picture&&o.picture.dur?(o.picture.offset||0):-0.5}catch(e){starts=-0.5}
        if(d.sound&&d.sound.file===pick.path)d.sound.startsAt=starts;else if(d){d.sound={file:pick.path,startsAt:starts,gain:0}}}
      SND.startsAt=starts}catch(e){SND.buf=null}}
  if(!SND.buf&&TM.buf){SND.buf=TM.buf;SND.scratch=true;SND.name='The read (scratch: no mix from Voice Magic yet)';SND.startsAt=0}
  if(SND.buf){const m=measure(SND.buf);SND.lufs=m.lufs;SND.peak=m.peak}
  envRead();CUT.rev++;
}
/* the read's loudness, frame by frame: mouths open on the loud frames */
function envRead(){const b=TM.buf;if(!b){SND.envRead=null;return}const d=b.getChannelData(0),sr=b.sampleRate,n=Math.ceil(b.duration*24),e=new Float32Array(n);let mx=0;
  for(let i=0;i<n;i++){const a=Math.floor(i*sr/24),z=Math.min(d.length,Math.floor((i+1)*sr/24));let s=0;for(let j=a;j<z;j++)s+=d[j]*d[j];e[i]=Math.sqrt(s/Math.max(1,z-a));if(e[i]>mx)mx=e[i]}
  const on=new Uint8Array(n);let st=0;for(let i=0;i<n;i++){const v=e[i]/(mx||1);if(st)st=v>0.12?1:0;else st=v>0.2?1:0;on[i]=st}SND.envRead=on}
/* integrated loudness (BS.1770) and sample peak */
function measure(buf){const sr=buf.sampleRate,L=buf.getChannelData(0),R=buf.numberOfChannels>1?buf.getChannelData(1):L;
  const K1=Math.tan(Math.PI*1681.974450955533/sr),Vh=Math.pow(10,3.999843853973347/20),Vb=Math.pow(Vh,0.4996667741545416),Q1=0.7071752369554196,d1=1+K1/Q1+K1*K1,K2=Math.tan(Math.PI*38.13547087602444/sr),Q2=0.5003270373238773,d2=1+K2/Q2+K2*K2;
  const B=[(Vh+Vb*K1/Q1+K1*K1)/d1,2*(K1*K1-Vh)/d1,(Vh-Vb*K1/Q1+K1*K1)/d1],A=[2*(K1*K1-1)/d1,(1-K1/Q1+K1*K1)/d1],C=[2*(K2*K2-1)/d2,(1-K2/Q2+K2*K2)/d2];
  const kw=x=>{const o=new Float32Array(x.length);let x1=0,x2=0,y1=0,y2=0;for(let i=0;i<x.length;i++){const y=B[0]*x[i]+B[1]*x1+B[2]*x2-A[0]*y1-A[1]*y2;x2=x1;x1=x[i];y2=y1;y1=y;o[i]=y}x1=x2=y1=y2=0;for(let i=0;i<o.length;i++){const xi=o[i],y=xi-2*x1+x2-C[0]*y1-C[1]*y2;x2=x1;x1=xi;y2=y1;y1=y;o[i]=y}return o};
  const l=kw(L),r=kw(R),Bk=Math.round(0.4*sr),H=Math.round(0.1*sr),z=[];for(let i=0;i+Bk<=l.length;i+=H){let s=0;for(let j=i;j<i+Bk;j++)s+=l[j]*l[j]+r[j]*r[j];z.push(s/Bk)}
  const lu=v=>-0.691+10*Math.log10(v+1e-12);let g=z.filter(v=>lu(v)>-70),lufs=-70;if(g.length){const m1=g.reduce((a,b)=>a+b,0)/g.length,rel=lu(m1)-10;g=g.filter(v=>lu(v)>rel);if(g.length)lufs=lu(g.reduce((a,b)=>a+b,0)/g.length)}
  let pk=0;for(let i=0;i<L.length;i++){const a=Math.abs(L[i]),b=Math.abs(R[i]);if(a>pk)pk=a;if(b>pk)pk=b}
  return{lufs:Math.round(lufs*10)/10,peak:pk>0?Math.round(200*Math.log10(pk))/10:-99}}
function soundPeaks(){if(SND.peaks||!SND.buf)return SND.peaks;const d=SND.buf.getChannelData(0),per=Math.max(1,Math.floor(SND.buf.sampleRate/200)),n=Math.ceil(d.length/per),p=new Float32Array(n);for(let i=0;i<n;i++){let m=0;for(let j=i*per,z=Math.min(d.length,j+per);j<z;j++){const a=Math.abs(d[j]);if(a>m)m=a}p[i]=m}return SND.peaks={p,rate:200}}

/* playback: the sound is the clock; the picture follows it */
function sndPlay(from){sndStop();const ctx=actx();if(ctx.state==='suspended')ctx.resume();SND.t0=ctx.currentTime+0.03;SND.pos0=from;SND.playing=true;
  if(SND.buf){const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=SND.buf;g.gain.value=Math.pow(10,((CUT.doc&&CUT.doc.sound&&CUT.doc.sound.gain)||0)/20);src.connect(g);g.connect(ctx.destination);
    const off=from-SND.startsAt;if(off>=0){if(off<SND.buf.duration)src.start(SND.t0,off)}else src.start(SND.t0-off,0);SND.src=src}}
function sndStop(){if(SND.src){try{SND.src.stop()}catch(e){}SND.src.disconnect();SND.src=null}SND.playing=false}
function sndNow(){return SND.playing?SND.pos0+Math.max(0,actx().currentTime-SND.t0):null}

/* the whole soundtrack for the render, at 48 kHz stereo, exactly as long as the cut */
async function soundForRender(len){if(!SND.buf)return null;const sr=48000,n=Math.ceil(len*sr),oc=new OfflineAudioContext(2,n,sr),src=oc.createBufferSource(),g=oc.createGain();src.buffer=SND.buf;g.gain.value=Math.pow(10,((CUT.doc.sound&&CUT.doc.sound.gain)||0)/20);src.connect(g);g.connect(oc.destination);
  const off=-SND.startsAt;if(off>=0)src.start(0,off);else src.start(-off,0);return await oc.startRendering()}

/* ---------- video sources (a clip as a shot, the signature, a card): decoded frame-accurately for the render, played for the preview ---------- */
const VID=new Map();let MB=null;
async function mediabunny(){if(MB)return MB;let err;for(const u of [window.__MB_URL,'https://cdn.jsdelivr.net/npm/mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs','https://unpkg.com/mediabunny@1.66.5/dist/bundles/mediabunny.min.mjs'].filter(Boolean)){try{MB=await import(u);return MB}catch(e){err=e}}throw new Error('couldn\'t load the video writer (it needs the internet once): '+(err&&err.message||err))}
function vidFrame(path,t,want){let v=VID.get(path);if(!v){v={state:'new',el:null,sink:null,frame:null,ft:-1,dur:0};VID.set(path,v);openVid(path,v)}
  if(v.state!=='ready'){want(path);return null}
  t=clamp(t,0,Math.max(0,v.dur-0.001));
  if(REND.on){if(v.frame&&Math.abs(v.ft-t)<0.5/24)return v.frame;want('vid:'+path+'@'+t);return null}
  const el=v.el;if(Math.abs(el.currentTime-t)>0.06&&!el.seeking)el.currentTime=t;return el.readyState>=2?el:null}
async function openVid(path,v){try{const it=ART.byPath.get(path)||(SND&&null);let blob;if(it)blob=await artBlob(it);else{const td=await titleDir(SH.def);blob=await fileAt(td,path)}
    const el=document.createElement('video');el.muted=true;el.preload='auto';el.playsInline=true;el.src=URL.createObjectURL(blob);await new Promise(r=>{el.onloadeddata=r;el.onerror=r;setTimeout(r,15000)});v.el=el;v.dur=el.duration||0;v.blob=blob;v.state='ready'}catch(e){v.state='bad'}}
/* the render asks for the exact frame */
async function vidExact(path,t){const v=VID.get(path);if(!v||v.state!=='ready')return;const M=await mediabunny();
  if(!v.sink){const inp=new M.Input({source:new M.BlobSource(v.blob),formats:M.ALL_FORMATS}),tr=await inp.getPrimaryVideoTrack();v.sink=new M.CanvasSink(tr,{poolSize:2})}
  const r=await v.sink.getCanvas(clamp(t,0,Math.max(0,v.dur-0.001)));if(r){v.frame=r.canvas;v.ft=t}}
