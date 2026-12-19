/* ---------- sound: the mix from Voice Magic, or the read as a scratch track ----------
   Voice Magic hands its mix to 20 Titles\<short>\sound\<date>_<short>_s01_mix_vN\. The newest one is used unless
   the cut names a file. Its .mix.json says where its first sample sits on the read's clock. */
const SND={buf:null,file:'',name:'',scratch:false,startsAt:0,peaks:null,envRead:null,lufs:null,peak:null,mixes:[],src:null,t0:0,pos0:0,playing:false};
async function findMixes(){SND.mixes=await want(listMixes(SH.def).catch(()=>[]));return SND.mixes}
async function listMixes(def){const td=await titleDir(def);if(!td)return[];let sd;try{sd=await td.getDirectoryHandle('sound')}catch(e){return[]}
  const out=[];for(const [n,h] of await listFolder(sd)){if(h.kind!=='directory')continue;for(const [m,fh] of await listFolder(h)){const k=fh.kind==='file'&&m.match(/_mix_v(\d+)\.wav$/i);if(k){const f=await fh.getFile();out.push({path:'sound/'+n+'/'+m,name:m,dir:n,v:+k[1],mod:f.lastModified,fh,folder:h})}}}
  out.sort((a,b)=>b.dir.localeCompare(a.dir)||b.v-a.v||b.mod-a.mod);return out}
async function loadSound(){
  const d=CUT.doc;SND.buf=null;SND.peaks=null;SND.scratch=false;SND.file='';SND.name='';SND.lufs=null;SND.peak=null;
  await findMixes();let pick=null;
  if(d&&d.sound&&d.sound.file)pick=SND.mixes.find(m=>m.path===d.sound.file)||null;
  if(!pick&&d&&!(d.sound&&d.sound.file))pick=SND.mixes[0]||null;
  if(pick){try{const f=await want(pick.fh.getFile());SND.buf=await want(decodeFile(f));SND.file=pick.path;SND.name=pick.name;
      // where the mix starts on the read's clock: on the picture's first frame if Voice Magic had one, else 0.5 s before 0
      let starts=d.sound&&d.sound.file===pick.path?d.sound.startsAt:null;
      if(starts==null){try{const o=JSON.parse(await want(pick.folder.getFileHandle(pick.name.replace(/\.wav$/i,'.mix.json')).then(h=>h.getFile()).then(f=>f.text())));starts=o.picture&&o.picture.dur?(o.picture.offset||0):-0.5}catch(e){if(e instanceof NewerPick)throw e;starts=-0.5}
        if(d.sound&&d.sound.file===pick.path)d.sound.startsAt=starts;else if(d){d.sound={file:pick.path,startsAt:starts,gain:0}}}
      SND.startsAt=starts}catch(e){if(e instanceof NewerPick)throw e;SND.buf=null}}
  if(!SND.buf&&TM.buf){SND.buf=TM.buf;SND.scratch=true;SND.name='The read (scratch: no mix from Voice Magic yet)';SND.startsAt=0}
  if(SND.buf){const m=measure(SND.buf);SND.lufs=m.lufs;SND.peak=m.peak}
  envRead();CUT.rev++;
}
/* after Undo: the sound that plays and renders is the one the cut names, where the cut puts it */
async function soundFollows(){const s=CUT.doc&&CUT.doc.sound;if(!s||!s.file)return;if(s.file!==SND.file){if(!SND.mixes.some(m=>m.path===s.file))return;await loadSound();renderCut()}else if(s.startsAt!=null&&s.startsAt!==SND.startsAt){SND.startsAt=s.startsAt;CUT.rev++;renderCut()}}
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

/* ---------- the beat: from a beats file (Suno's analysis, written by the Hub) or found in the sound ---------- */
function detectBeats(buf){const sr=buf.sampleRate,d=buf.getChannelData(0),d2=buf.numberOfChannels>1?buf.getChannelData(1):d,hop=Math.round(sr/100),n=Math.floor(d.length/hop),en=new Float32Array(n);
  for(let i=0;i<n;i++){let s=0;for(let j=i*hop,z=Math.min(d.length,j+hop);j<z;j++){const x=(d[j]+d2[j])*0.5;s+=x*x}en[i]=Math.log(1e-9+s)}
  const fl=new Float32Array(n);for(let i=1;i<n;i++)fl[i]=Math.max(0,en[i]-en[i-1]);
  // tempo: the lag (70 to 180 BPM) where the onset curve best repeats
  let best=0,bl=0;for(let bpm=70;bpm<=180;bpm+=0.5){const lag=6000/bpm;let s=0;for(let i=Math.ceil(lag);i<n;i++)s+=fl[i]*interp(fl,i-lag);s*=1+0.15*Math.exp(-Math.pow((bpm-118)/40,2));if(s>best){best=s;bl=bpm}}
  {const c=bl;let bF=-Infinity;for(let bpm=c-0.6;bpm<=c+0.6;bpm+=0.02){const lag=6000/bpm;let sc=0;for(const m of [1,2,4,8]){const L=lag*m;for(let i=Math.ceil(L);i<n;i++)sc+=(m===1?1:0.5)*fl[i]*interp(fl,i-L)}if(sc>bF){bF=sc;bl=bpm}}} // finer, over several bars, so the grid doesn't drift
  const per=6000/bl;let ph=0,bs=-1;for(let p=0;p<per;p+=0.5){let s=0;for(let x=p;x<n;x+=per)s+=interp(fl,x);if(s>bs){bs=s;ph=p}}
  const beats=[];for(let x=ph;x<n;x+=per)beats.push(r3(x/100));
  // the bar: which of every four carries the most weight
  let down=0,dsc=-1;for(let k=0;k<4;k++){let s=0;for(let i=k;i<beats.length;i+=4)s+=interp(fl,beats[i]*100);if(s>dsc){dsc=s;down=k}}
  return{src:'found',bpm:Math.round(bl*10)/10,beats,down,sections:[]}}
const interp=(a,x)=>{const i=Math.floor(x),f=x-i;return i<0||i+1>=a.length?0:a[i]*(1-f)+a[i+1]*f};
async function beatsFile(){const td=await titleDir(SH.def);if(!td)return null;const tries=[SH.def.titleId+'_beats.json','sound/'+SH.def.titleId+'_beats.json'];for(const p of tries){try{const o=JSON.parse(await(await fileAt(td,p)).text());return normBeats(o,'file')}catch(e){}}return null}
function normBeats(o,src){if(!o)return null;const raw=Array.isArray(o.beats)?o.beats:[];const beats=raw.map(b=>typeof b==='number'?b:+(b.t!=null?b.t:b.time!=null?b.time:b.start)).filter(isFinite).map(r3).sort((a,b)=>a-b);if(!beats.length)return null;
  let down=0;const i1=raw.findIndex(b=>b&&typeof b==='object'&&(+b.bar_position===1||+b.bar===1||b.downbeat===true));if(i1>=0)down=i1%4;else if([1,2,3].includes(+o.down))down=+o.down;
  return{src:o.src||src,bpm:+o.bpm||Math.round(6000/((beats[beats.length-1]-beats[0])/(beats.length-1))/100*10)/10||null,beats,down,sections:Array.isArray(o.sections)?o.sections.filter(s=>s&&isFinite(+s.start)).map(s=>({label:String(s.label||s.name||''),start:+s.start,end:+s.end})):[]}}
const beatsOf=()=>CUT.doc&&CUT.doc.beats&&CUT.doc.beats.beats.length?CUT.doc.beats:null;

/* ---------- lyrics: for a music video with no read, the song's words become the timeline's words ----------
   <short>_lyrics.json in the short's folder: Suno's lyric alignment ([{word, start_s, end_s, success}]) or
   {lines:[{text, start, end, words:[{word, at, end}]}]}. Captions then run karaoke-style on the song. */
/* the timing read again: a song's words come from its lyrics, so they're read again with it */
async function retime(){await loadTiming();await loadLyrics()}
async function loadLyrics(){if(TM.src!=='none')return false;const td=await want(titleDir(SH.def));if(!td)return false;let o=null;
  for(const p of [SH.def.titleId+'_lyrics.json','sound/'+SH.def.titleId+'_lyrics.json']){try{o=JSON.parse(await want(fileAt(td,p).then(f=>f.text())));break}catch(e){if(e instanceof NewerPick)throw e}}if(!o)return false;
  const raw=Array.isArray(o)?o:Array.isArray(o.aligned_words)?o.aligned_words:Array.isArray(o.words)?o.words:null;let lines=[];
  if(raw){let cur=null,prevEnd=-9;for(const w of raw){const txt=String(w.word||w.text||'').replace(/\[.*?\]/g,''),at=+(w.start_s!=null?w.start_s:w.start!=null?w.start:w.at),end=+(w.end_s!=null?w.end_s:w.end!=null?w.end:at+0.3);if(!isFinite(at))continue;
      const parts=txt.split('\n');parts.forEach((p,k)=>{const word=p.trim();if(k>0||!cur||at-prevEnd>1.2){cur={words:[]};lines.push(cur)}if(word)cur.words.push({word,at:r3(at),end:r3(end),low:w.success===false})});prevEnd=end}}
  else if(Array.isArray(o.lines))lines=o.lines.map(l=>({words:(l.words||[]).map(w=>({word:String(w.word),at:+w.at,end:+(w.end!=null?w.end:+w.at+0.3)}))}));
  lines=lines.filter(l=>l.words.length);if(!lines.length)return false;
  TM.lines=lines.map((l,i)=>({line:i+1,who:'SONG',text:l.words.map(w=>w.word).join(' '),sfx:false,note:false,start:l.words[0].at,end:l.words[l.words.length-1].end,words:l.words,est:false}));
  TM.words=[];for(const L of TM.lines)L.words.forEach((w,i)=>TM.words.push({line:L.line,idx:i+1,word:w.word,at:w.at,end:w.end,est:!!w.low}));
  TM.src='lyrics';TM.est=false;TM.end=r3(TM.lines[TM.lines.length-1].end+1.5);const c=$('#readChip');if(c){c.hidden=false;c.className='chip ok';c.textContent='Words from the lyrics'}return true}
