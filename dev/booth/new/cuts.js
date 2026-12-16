/* ---------- where one line ends and the next begins (Dec 15 2026) ----------
   A straight read is one recording over many lines. While he reads, the booth notes WHEN it moved to each line: because he pressed ↓, or because
   Follow my voice heard him finish the line before. That moment is a hint, not a cut: he is usually in the pause, sometimes already past it.
   Until Dec 15 each hint was turned into a cut on its own, at the longest silence behind it. When he hadn't started the next line yet, that was the
   pause before (or inside) the line he'd just read: 42 of 115 cuts in one afternoon's reads were wrong.
   Now the whole read is cut at once. Every cut is a real pause, the lines stay in order, and the choice weighs how long each pause is, how long each
   line takes to say, and when the booth moved on. Everything that cuts a straight read uses readCuts(), so there is one answer to "where does this line start".
   A mark on a clip: {i: line, t: where its voice starts (0.08 s before), z: where the line before stops being heard, a: where this line starts being heard,
   h: the raw moment the booth moved on, v: 1 when it moved by itself}. Marks saved before Dec 15 have only i and t; marksOf() works the rest out
   when the read is used, and never writes it to the session. */
const CUT={LEAD:0.15,TAIL:0.3,JOIN:0.09,CLEAR:0.12,PAUSE:2.6,SAY:0.36,CAP:7,NEAR:0.6,WHEN:0.4};
/* the voice as stretches of sound, and the clicks: short, and apart from the voice on both sides */
function readVoice(d,sr,a,b){
  const hop=Math.round(sr*0.01),i0=Math.max(0,Math.floor((a||0)*sr)),i1=Math.min(d.length,Math.floor((b==null?1e9:b)*sr)),fr=[],t0=i0/sr;
  for(let i=i0;i+hop<=i1;i+=hop){let q=0;for(let j=i;j<i+hop;j++)q+=d[j]*d[j];fr.push(10*Math.log10(q/hop+1e-12))}
  const so=fr.filter(x=>x>-110).sort((x,y)=>x-y);if(!so.length)return{segs:[],clicks:[],fr,t0};
  const floor=so[Math.floor(so.length*0.1)],mx=so[Math.floor((so.length-1)*0.995)],thr=Math.min(mx-12,Math.max(floor+9,mx-38,-62)),raw=[];let c=null;
  fr.forEach((x,k)=>{const t=t0+k*0.01;if(x>thr){if(c&&t-c.e<CUT.JOIN-0.001){c.e=t+0.01;c.pk=Math.max(c.pk,x)}else{c={s:t,e:t+0.01,pk:x};raw.push(c)}}});
  const segs=[],clicks=[];raw.forEach((g,k)=>{const p=raw[k-1],n=raw[k+1],len=g.e-g.s,apart=(!p||g.s-p.e>=CUT.CLEAR)&&(!n||n.s-g.e>=CUT.CLEAR);
    (apart&&(len<0.06||(len<0.18&&g.pk<mx-14))?clicks:segs).push(g)});
  return{segs,clicks,fr,t0}}
const spokenPart=t=>String(t||'').replace(/\[[^\]]*\]|\([^)]*\)/g,' ').trim();
function syllables(t){return spokenPart(t).toLowerCase().replace(/[’']/g,'').split(/[^a-z0-9]+/).filter(Boolean).reduce((n,w)=>n+Math.max(1,(w.replace(/e$/,'').match(/[aeiouy]+/g)||[]).length),0)}
/* a line like "Stop. Doors. Go." is short to write and slow to say: each stop inside it counts too */
function innerStops(t){return(spokenPart(t).replace(/[\s"'”’)\]]+$/,'').match(/[.!?,;:…—]+(?=\s)/g)||[]).length}
/* ev: one entry per stretch of the read, in order: {i: line, at: seconds} plus v (the booth heard the line before end), old (a cut from before Dec 15)
   or none (no idea when). unread: how many at the end he never got to. Returns, for every entry after the first, the pause it starts after: {s: the voice stops, e: it starts again, w: how long, soft: there was no pause} */
function readCuts(d,sr,ev,textOf,a,b){
  const V=readVoice(d,sr,a,b),G=V.segs,n0=ev.length;if(n0<2||!G.length)return null;
  const said=t=>{let x=0;for(const g of G){if(g.s>=t)break;x+=Math.min(g.e,t)-g.s}return x},all=said(1e9);
  /* he finished a line, the card moved on, and he stopped there: the lines at the end with no voice after them weren't read */
  let n=n0;while(n>1&&!ev[n-1].none&&all-said(ev[n-1].at)<0.15)n--;const unread=n0-n;ev=ev.slice(0,n);if(n<2)return{cuts:[],V,unread};
  const C=[];for(let k=0;k<G.length-1;k++)C.push({s:G[k].e,e:G[k+1].s,w:G[k+1].s-G[k].e});
  /* two lines said with no air between them: the quietest moment near the hint is the last resort */
  const quiet=(x,y)=>{let best=null;const k0=Math.max(1,Math.round((x-V.t0)/0.01)),k1=Math.min(V.fr.length-2,Math.round((y-V.t0)/0.01));for(let k=k0;k<=k1;k++){const q=(V.fr[k-1]+V.fr[k]+V.fr[k+1])/3;if(!best||q<best.q)best={q,t:V.t0+k*0.01+0.005}}return best};
  for(const m of ev.slice(1)){if(m.none)continue;const q=m.old?quiet(m.at-0.4,m.at+1.6):m.v?quiet(m.at-1.3,m.at+0.1):quiet(m.at-0.4,m.at+0.3);if(q&&!C.some(g=>q.t>g.s-0.03&&q.t<g.e+0.03))C.push({s:q.t,e:q.t,w:0.05,soft:true})}
  if(!C.length)return null;C.sort((x,y)=>x.s-y.s);
  const W=C.map(g=>said((g.s+g.e)/2));
  const w=ev.map(m=>Math.max(1,syllables(textOf(m.i)))+0.6+1.5*innerStops(textOf(m.i))),rate=all/w.reduce((x,y)=>x+y,0);
  /* a line with nothing said in it: only when he pressed ↓ twice with no voice between (he skipped a card) */
  const none=k=>k>0&&k+1<n&&!ev[k].v&&!ev[k].old&&!ev[k].none&&said(ev[k+1].at)-said(ev[k].at)<0.15?1:CUT.CAP+3;
  const sayCost=(k,v)=>{if(v<0.05)return none(k);let r=Math.log(v/(w[k]*rate))/CUT.SAY;if(r<0&&k+1<n&&ev[k+1].i===ev[k].i)r*=0.3;return Math.min(CUT.CAP,r*r/2)};
  const whenCost=(k,g)=>{const m=ev[k];if(m.none)return 0;let x,c=0;
    if(m.old){const off=g.e-0.08-m.at;if(Math.abs(off)<0.06)return 0;x=off<0?-off*1.3:off>1.8?off-1.8:0;c=CUT.NEAR}
    else if(m.v){const late=m.at-g.s,lump=k+1<n&&ev[k+1].v&&ev[k+1].at-m.at<0.15;x=late<0?-late*1.6:late>1.5&&!lump?(late-1.5)*0.7:0} /* two lines heard in one go: only the last says when */
    else x=m.at<g.s-0.15?g.s-0.15-m.at:m.at>g.e+0.35?m.at-g.e-0.35:0;
    x/=CUT.WHEN;return Math.min(40,c+x*x/2)};
  const pauseCost=g=>-CUT.PAUSE*Math.log(Math.min(1.2,g.w)/0.4);
  let prev=C.map((g,j)=>({c:sayCost(0,W[j])+pauseCost(g)+whenCost(1,g),p:-1}));const back=[prev];
  for(let k=2;k<n;k++){const cur=C.map((g,j)=>{let best=null;for(let h=0;h<=j;h++){const c=prev[h].c+(h===j?none(k-1):sayCost(k-1,W[j]-W[h])+pauseCost(g));if(!best||c<best.c)best={c,p:h}}return{c:best.c+whenCost(k,g),p:best.p}});back.push(cur);prev=cur}
  let best=0,bc=1e9;prev.forEach((x,j)=>{const c=x.c+sayCost(n-1,all-W[j]);if(c<bc){bc=c;best=j}});
  const cuts=[];for(let k=back.length-1,j=best;k>=0;k--){cuts.unshift(C[j]);j=back[k][j].p}
  return{cuts,V,unread}}
/* a cut's two edges: the line before keeps its tail, the next one gets a little air, they never overlap, and a click in between goes to neither */
function cutEdges(g,clicks){
  const x=g.s+(g.e-g.s)*CUT.TAIL/(CUT.TAIL+CUT.LEAD);let z=Math.min(g.s+CUT.TAIL,x),a=Math.max(g.e-CUT.LEAD,x);
  for(const k of clicks||[]){if(k.s>=g.s&&k.s<z)z=Math.max(g.s,k.s-0.01);if(k.e<=g.e&&k.e>a)a=Math.min(g.e,k.e+0.01)}
  return{z,a}}
/* the k-th mark of a read: two marks in the same pause leave nothing between them */
function cutAt(r,k){const g=r.cuts[k-1],e=cutEdges(g,r.V.clicks);return{t:+Math.max(0,g.e-0.08).toFixed(3),z:+(r.cuts[k-2]===g?e.a:e.z).toFixed(3),a:+e.a.toFixed(3)}}
/* the moments he moved on → the marks saved on a take */
function cutMarks(d,sr,raw,textOf){
  const ev=raw.map(m=>({i:m.i,at:Math.max(0,m.t),v:m.v})),n4=x=>+x.toFixed(3),keep=m=>m.v?{h:n4(m.at),v:1}:{h:n4(m.at)};let r=null;
  try{r=readCuts(d,sr,ev,textOf,0,d.length/sr)}catch(e){console.warn('cuts',e)}
  return(r?ev.slice(0,ev.length-r.unread):ev).map((m,k)=>{if(k===0)return{i:m.i,t:n4(m.at)};if(!r)return{i:m.i,t:n4(m.at),...keep(m)};
    return{i:m.i,...cutAt(r,k),...keep(m)}})}
/* a take's marks, with both edges. A read made before Dec 15 is worked out from its sound each time it's opened; nothing is saved until he cuts or retakes */
const MARKS=new WeakMap();
function marksOf(c,si){
  const ms=c&&c.marks;if(!ms||ms.length<2||ms.slice(1).every(m=>m.a!=null))return ms;
  const tk=T.get(c.takeId),P=scenes()[si==null?S.scene:si];if(!tk||!P)return ms;
  const order=ms.slice().sort((x,y)=>x.t-y.t),textOf=i=>(P.lines[i]||{}).text,key=c.takeId+'|'+c.in+'|'+c.out+'|'+order.map(m=>m.i+':'+m.t+':'+textOf(m.i)).join('|'),was=MARKS.get(ms);if(was&&was.key===key)return was.out;
  let out=ms;const first={...order[0],t:Math.max(order[0].t,c.in)};
  try{const r=readCuts(tk.data,tk.sr,order.map((m,k)=>k?(m.a!=null?{i:m.i,at:m.h!=null?m.h:m.t,v:m.v}:{i:m.i,at:m.t,old:1}):{i:m.i,at:0}),textOf,c.in,c.out);
    if(r)out=order.map((m,k)=>{if(!k)return first;return m.a!=null||k>=order.length-r.unread?m:{...m,...cutAt(r,k)}})}catch(e){console.warn('cuts',e)}
  MARKS.set(ms,{key,out});return out}
/* where a mark's line starts being heard, and where the line before it stops */
const markIn=m=>m.a!=null?m.a:m.t-0.15,markOut=m=>m.z!=null?m.z:m.t-0.15;
/* the last voice in a read, with its tail, and no click: the press that stops a take used to stay on its end */
function readEnd(d,sr,from){const dur=d.length/sr,V=readVoice(d,sr,from||0,dur),g=V.segs[V.segs.length-1];if(!g)return dur;let z=Math.min(dur,g.e+CUT.TAIL+0.05);for(const k of V.clicks)if(k.s>=g.e&&k.s<z)z=Math.max(g.e,k.s-0.01);return+z.toFixed(3)}
/* a click in the little air kept before or after the voice goes to neither side */
function clearOf(d,sr,from,to,voiceFirst){for(const k of readVoice(d,sr).clicks){if(voiceFirst?(k.s>=from-0.06&&k.s<to):(k.e<=to&&k.e>from)){if(voiceFirst)return Math.max(from,k.s-0.01);from=k.e+0.01}}return voiceFirst?to:from}

/* ---------- a straight read becomes separate lines on the Mix page ----------
   The read itself isn't touched: it's set aside whole, and each line is a window onto the same recording, at the moment he said it. His pauses stay,
   as silence, so a click between two lines is gone. Undo, or Make keeper on the read in Takes, puts it back. */
function readLines(c,tr){const ls=scenes()[S.scene].lines,ok=i=>{const l=ls[i];return l&&!l.note&&!l.sfx&&l.speakers&&l.speakers.includes(tr.name)};
  if(c.marks&&c.marks.length>1){const o=c.marks.slice().sort((x,y)=>x.t-y.t).map(m=>m.i);if(new Set(o).size===o.length&&o.every(ok))return o}
  const o=[];for(let i=c.cue;i<=(c.cueEnd!=null?c.cueEnd:c.cue);i++)if(ok(i))o.push(i);return o}
/* each line of a read as a window on the recording; lines said with no air between them stay together */
function readPieces(c,tk,lines){
  const ls=scenes()[S.scene].lines,n=lines.length;if(n<2)return null;const end=Math.min(c.out,tk.data.length/tk.sr);
  const ms=(c.marks||[]).slice().sort((x,y)=>x.t-y.t),same=ms.length===n&&ms.every((m,k)=>m.i===lines[k]);
  const r=readCuts(tk.data,tk.sr,lines.map((i,k)=>!k?{i,at:c.in}:!same?{i,none:1}:ms[k].h!=null?{i,at:ms[k].h,v:ms[k].v}:{i,at:ms[k].t,old:1}),i=>(ls[i]||{}).text,c.in,end);if(!r)return null;const last=n-r.unread;
  const V=r.V.segs,out=[];let cur={lines:[lines[0]],in:Math.max(c.in,+clearOf(tk.data,tk.sr,Math.max(c.in,V[0].s-CUT.LEAD),V[0].s).toFixed(3))};
  for(let k=1;k<last;k++){const e=cutAt(r,k);if(r.cuts[k-1].soft||(k>1&&r.cuts[k-1]===r.cuts[k-2])){cur.lines.push(lines[k]);continue}cur.out=e.z;out.push(cur);cur={lines:[lines[k]],in:e.a}}
  const V1=V[V.length-1];cur.out=Math.min(end,+clearOf(tk.data,tk.sr,V1.e,Math.min(end,V1.e+CUT.TAIL),true).toFixed(3));out.push(cur);
  return out.length>1?out:null}
function openReads(){const s=sc();return s.clips.filter(c=>!c.muted&&!c.dub&&c.cue!=null&&c.cueEnd!=null&&c.cueEnd>c.cue&&(s.tracks.find(t=>t.id===c.trackId)||{}).role==='char'&&readLines(c,s.tracks.find(t=>t.id===c.trackId)).length>1)}
async function cutReads(only){
  if(A.recording||A.saving)return toast('Stop recording first.');
  await tpScan(true);if(TP.places&&TP.places.length)return tpTidy(false); /* the lines have places on the picture: that cut puts each one on its place */
  const s=sc(),reads=openReads().filter(c=>!only||c===only);if(!reads.length)return toast('There\'s no straight read to cut in this scene.',4000);
  await loadTakes([...new Set(reads.map(c=>c.takeId))]);if(sc()!==s)return;
  const todo=[],cant=[];for(const c of reads){const tk=T.get(c.takeId),tr=s.tracks.find(t=>t.id===c.trackId),p=tk&&readPieces(c,tk,readLines(c,tr));if(p)todo.push({c,p});else cant.push(c)}
  if(!todo.length)return toast(cant.some(c=>!T.has(c.takeId))?'That read\'s audio is missing from this browser.':'Couldn\'t hear separate lines in that read. Leave a clear breath between lines.',7000);
  MX.undo.push(MX.snap(true));MX.redo=[];pushUndo();
  const before=dlgItems(),at=mixOf().cues.map(q=>[q,q.line!=null?cueAt(q,before):null]),joined=[];let n=0;
  for(const {c,p} of todo){for(const g of p){const a=g.lines[0],b=g.lines[g.lines.length-1],d=g.in-c.in,keep=c.conv&&g.in>=c.conv.cin-0.02&&g.out<=c.conv.cout+0.02;
      const x={...c,id:uid(),cue:a,cueEnd:b,in:g.in,out:g.out,start:r3(c.start+d),marks:undefined,conv:keep?c.conv:undefined,lineId:undefined,lineText:undefined,lineEndText:undefined,muted:false,fromRun:c.id,name:(g.lines.length>1?'Lines '+(a+1)+'–'+(b+1):'Line '+(a+1))+' · from a straight read'};
      if(g.lines.length>1){joined.push((a+1)+' and '+(b+1));const m=marksOf(c)||[],own=m.filter(y=>g.lines.includes(y.i));if(own.length===g.lines.length)x.marks=own.map(y=>({...y}))}
      const W=c.words&&c.words.list;if(W&&keep!==false)x.words={...c.words,list:W.filter(w=>w.s>=d-0.05&&w.s<g.out-c.in).map(w=>({...w,s:r3(Math.max(0,w.s-d)),e:r3(Math.min(g.out-g.in,w.e-d))}))};else delete x.words;
      stampLine(x,S.scene);s.clips.push(x);n++}
    c.muted=true}
  const now=dlgItems();for(const [q,t] of at)if(t!=null)anchor(q,t,now);
  DLGBUF.clear();MX.seam=0;MX.dirty();after();MX.render();wordsBar();
  toast('Cut into '+n+' lines, each where you said it. Your read is kept whole in Takes; Undo puts it back.'+(joined.length?' Lines '+joined.join(', ')+' run together with no breath, so they stay as one.':'')+(cant.length?' One read had no clear breaths between lines, so it stays whole.':''),9000)}
function readBar(){const el=$('#mxReads');if(!el||!S.story||!st())return;const r=openReads();el.hidden=!r.length;if(!r.length){el.innerHTML='';return}
  const c=r[0];el.innerHTML='<span>'+(r.length>1?r.length+' straight reads are':'Lines '+(c.cue+1)+'–'+(c.cueEnd+1)+' are')+' one long piece here.</span> <button class="primary" id="mxCutReads" title="Every line becomes its own piece, cut at your breaths. Clicks between lines drop out. The read stays whole in Takes.">✂ Cut into lines</button>';
  $('#mxCutReads').onclick=()=>cutReads()}

/* ---------- phone quality (Dec 15 2026) ----------
   A headset in its call mode sends nothing above about 8 kHz, whatever the file says. In 25 of his takes the full-range ones fell 6 to 11 dB from 3–7 kHz to 9–12 kHz
   and the phone-quality ones 74 to 81, so 45 is a line neither can cross. null: not enough voice to say. */
function phoneSound(d,sr){
  const N=1024;if(sr<32000||d.length<N*8)return null;const fr=[];for(let i=0;i+N<=d.length;i+=N){let q=0;for(let j=i;j<i+N;j++)q+=d[j]*d[j];fr.push([q/N,i])}
  fr.sort((x,y)=>y[0]-x[0]);const top=fr.filter(x=>x[0]>1e-5).slice(0,80);if(top.length<8)return null; /* quieter than -50 dB: the top of the sound would be lost in the noise either way */
  let lo=0,hi=0,nl=0,nh=0;const re=new Float64Array(N),im=new Float64Array(N);
  for(const [,i0] of top){for(let k=0;k<N;k++){re[k]=d[i0+k]*(0.5-0.5*Math.cos(2*Math.PI*k/N));im[k]=0}
    for(let i=1,j=0;i<N;i++){let b=N>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){const t=re[i];re[i]=re[j];re[j]=t}}
    for(let L=2;L<=N;L<<=1){const a=-2*Math.PI/L,h=L>>1;for(let i=0;i<N;i+=L)for(let k=0;k<h;k++){const c=Math.cos(a*k),s=Math.sin(a*k),x=re[i+k+h]*c-im[i+k+h]*s,y=re[i+k+h]*s+im[i+k+h]*c;re[i+k+h]=re[i+k]-x;im[i+k+h]=im[i+k]-y;re[i+k]+=x;im[i+k]+=y}}
    for(let k=1;k<N/2;k++){const f=k*sr/N,e=re[k]*re[k]+im[k]*im[k];if(f>=3000&&f<7000){lo+=e;nl++}else if(f>=9000&&f<12000){hi+=e;nh++}}}
  return 10*Math.log10((lo/nl+1e-20)/(hi/nh+1e-20))>45}
function micName(){try{return devName(A.stream.getAudioTracks()[0].label)||''}catch(e){return''}}
/* what a new take remembers about its sound; he's told before he does another */
function micNote(d,sr){const m=micName(),ph=phoneSound(d,sr)===true;return{...(m?{mic:m}:{}),...(ph?{phone:true}:{})}}
function phoneWarn(mic){flash('⚠ That take is phone quality','The take is saved, but '+(mic?'“'+mic+'”':'the mic')+' is sending phone-call sound: nothing above 8 kHz. That\'s what a headset does in its call mode. Pick your wired mic in Settings, then read it again.','warn',60000);toast('⚠ That take is phone quality. Check the mic in Settings before the next one.',12000)}
