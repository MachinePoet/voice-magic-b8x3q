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
  const so=fr.filter(x=>x>-110).sort((x,y)=>x-y);if(!so.length)return{segs:[],clicks:[],fr,t0,mx:-110,floor:-110};
  const mx=so[Math.floor((so.length-1)*0.995)],dead=fr.length-so.length>so.filter(x=>x<mx-20).length,floor=dead?-110:so[Math.floor(so.length*0.1)],thr=Math.min(mx-12,Math.max(floor+9,mx-38,-62)),raw=[];let c=null;
  fr.forEach((x,k)=>{const t=t0+k*0.01;if(x>thr){if(c&&t-c.e<CUT.JOIN-0.001){c.run=t-c.e<0.005?c.run+0.01:0.01;c.e=t+0.01;c.pk=Math.max(c.pk,x);c.n+=0.01;c.one=Math.max(c.one,c.run)}else{c={s:t,e:t+0.01,pk:x,n:0.01,run:0.01,one:0.01};raw.push(c)}}}); /* n: how long it really sounds. one: the longest it goes without a gap */
  const segs=[],clicks=[];raw.forEach((g,k)=>{const p=raw[k-1],n=raw[k+1],len=g.e-g.s,apart=(!p||g.s-p.e>=CUT.CLEAR)&&(!n||n.s-g.e>=CUT.CLEAR);
    (apart&&(len<0.06||(len<0.18&&g.pk<mx-14))?clicks:segs).push(g)});
  return{segs,clicks,fr,t0,mx,floor}}
const spokenPart=t=>String(t||'').replace(/\[[^\]]*\]|\([^)]*\)/g,' ').trim();
function syllables(t){return spokenPart(t).toLowerCase().replace(/[’']/g,'').split(/[^a-z0-9]+/).filter(Boolean).reduce((n,w)=>n+Math.max(1,(w.replace(/e$/,'').match(/[aeiouy]+/g)||[]).length),0)}
/* a line like "Lamps. Off. Now." is short to write and slow to say: each stop inside it counts too */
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
  /* Dec 18 2026: he pressed R on the wrong line and moved to the right one before he said a word. The first line has nothing in it, so the first cut can be the quiet before his voice.
     There was no such cut, and when the line he moved to was short, what he said was saved under the line he'd left */
  const wrong=k=>!ev[k].v&&!ev[k].old&&!ev[k].none,lead=wrong(0)&&wrong(1)&&said(ev[1].at)<0.15;if(lead)C.push({s:V.t0,e:G[0].s,w:G[0].s-V.t0,lead:true});
  if(!C.length)return null;C.sort((x,y)=>x.s-y.s||(x.lead?-1:y.lead?1:0));
  const W=C.map(g=>said((g.s+g.e)/2));
  const w=ev.map(m=>Math.max(1,syllables(textOf(m.i)))+0.6+1.5*innerStops(textOf(m.i))),rate=all/w.slice(lead?1:0).reduce((x,y)=>x+y,0);
  /* a line with nothing said in it: only when he pressed ↓ twice with no voice between (he skipped a card) */
  const none=k=>(k>0||lead)&&k+1<n&&!ev[k].v&&!ev[k].old&&!ev[k].none&&said(ev[k+1].at)-said(ev[k].at)<0.15?1:CUT.CAP+3;
  const sayCost=(k,v)=>{if(v<0.05)return none(k);let r=Math.log(v/(w[k]*rate))/CUT.SAY;if(r<0&&k+1<n&&ev[k+1].i===ev[k].i)r*=0.3;return Math.min(CUT.CAP,r*r/2)};
  const whenCost=(k,g)=>{const m=ev[k];if(m.none)return 0;let x,c=0;
    if(m.old){const off=g.e-0.08-m.at;if(Math.abs(off)<0.06)return 0;x=off<0?-off*1.3:off>1.8?off-1.8:0;c=CUT.NEAR}
    else if(m.v){const late=g.w>WAIT&&m.at>g.e?m.at-g.e:m.at-g.s, /* the card was stuck, he waited, then read on and it caught up: it's late by what he said since, not by the wait */
      lump=k+1<n&&ev[k+1].v&&ev[k+1].at-m.at<0.15;x=late<0?-late*1.6:late>1.5&&!lump?(late-1.5)*0.7:0} /* two lines heard in one go: only the last says when */
    else x=m.at<g.s-0.15?g.s-0.15-m.at:m.at>g.e+0.35?m.at-g.e-0.35:0;
    x/=CUT.WHEN;return Math.min(40,c+x*x/2)};
  const pauseCost=g=>g.lead?0:-CUT.PAUSE*Math.log(Math.min(1.2,g.w)/0.4);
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
  const out=(r?ev.slice(0,ev.length-r.unread):ev).map((m,k)=>{if(k===0)return{i:m.i,t:n4(m.at)};if(!r)return{i:m.i,t:n4(m.at),...keep(m)};
    return{i:m.i,...cutAt(r,k),...keep(m)}});
  try{return heardMarks(out,r?r.V:readVoice(d,sr),d.length/sr)}catch(e){console.warn('heard',e);return out}}
/* Dec 17 2026: each press while he records starts a new try of a line. Going back to the top he presses the last line again and then line 1, and the press with nothing said after it
   was saved as a take: half a second of room and a click. When it was the last try of its line it even went in use over the real one.
   A try with no voice in it isn't a take. Voice is either loud enough next to the rest of the read, or it goes on: a whisper does, the mouse and the chair don't.
   Measured on 170 of his real lines: the quietest has 0.32 s within 28 dB of his loud ones; the noise between his lines never had more than 0.07, or went on longer than 0.25 s.
   In a loud room nothing is called silent: better an empty take than a lost line */
function heardMarks(ms,V,dur){
  if(ms.length<2||!V.segs.length)return ms;
  const mx=V.mx,over=Math.min(V.floor+12,mx-20),click=t=>V.clicks.some(c=>t>=c.s-0.005&&t<c.e);
  const silent=ms.map((m,k)=>{const x=k?markIn(m):0,y=k+1<ms.length?markOut(ms[k+1]):dur;let loud=0,s0=-9,e0=-9,on=0;
    for(let q=Math.max(0,Math.ceil((x-V.t0)/0.01)),z=Math.min(V.fr.length,Math.floor((y-V.t0)/0.01));q<z;q++){const t=V.t0+q*0.01,f=V.fr[q];if(f<=over||click(t))continue;
      if(f>mx-28&&(loud+=0.01)>=0.15)return false;
      if(t-e0>0.125){s0=t;on=0}e0=t;on+=0.01;if(e0-s0>=0.4&&on>=(e0-s0)*0.6)return false}
    return true});
  if(silent.every(x=>x)||!silent.includes(true))return ms;
  const out=[];let z=null;ms.forEach((m,k)=>{if(silent[k]){if(k&&z==null)z=markOut(m);return} /* the line before stops where the empty try began, so the click goes with it */
    const n={...m};if(!out.length)out.push({i:m.i,t:ms[0].t});else{if(z!=null)n.z=z;out.push(n)}z=null});
  return out}
/* a pause or a wait? In 155 gaps between his lines, the longest pause he meant was 2.5 s; every one over that was a wait, 3.8 s to 9.5 s, with the card stuck or his place lost.
   A wait becomes the pause he usually leaves in that read. Measured between the takes' edges, which hold about half a second of the air */
const WAIT=3;
function waitsOut(g){const u=g.filter(x=>x<=WAIT).sort((x,y)=>x-y),usual=u.length?Math.min(1.5,Math.max(0.3,u[u.length>>1])):0.8;return g.map(x=>x>WAIT?usual:x)}
function waitsIn(marks){const m=marks.slice().sort((x,y)=>x.t-y.t),out=[];for(let k=1;k<m.length;k++){const g=markIn(m[k])-markOut(m[k]);if(m[k].a!=null&&g>WAIT)out.push({i:m[k-1].i,air:g+0.45})}return out}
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
  if(c.marks&&c.marks.length>1){const o=c.marks.slice().sort((x,y)=>x.t-y.t).map(m=>m.i);if(new Set(o).size===o.length&&o.every(i=>ls[i]&&!ls[i].note&&!ls[i].sfx))return o}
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
  const before=dlgItems(),at=mixOf().cues.map(q=>[q,q.line!=null?cueAt(q,before):null]),joined=[],holes=[],others=s.clips.slice();let n=0;
  /* Dec 17 2026: a wait in the read comes out, unless somebody else's line or an overdub was put there. Everything after it comes along */
  const moved=t=>r3(t-holes.reduce((x,h)=>x+(t>=h.at-0.001?h.by:0),0));
  if(!staysPut(s))for(const {c,p} of todo){const g=p.slice(1).map((x,k)=>x.in-p[k].out),w=waitsOut(g);g.forEach((x,k)=>{if(x-w[k]<0.05)return;const a=c.start+p[k].out-c.in,z=c.start+p[k+1].in-c.in;if(others.some(o=>o!==c&&!o.muted&&!isScr(s,o)&&o.start<z-0.05&&o.start+o.out-o.in>a+0.05))return;holes.push({at:z,by:x-w[k],line:p[k].lines[p[k].lines.length-1],air:x+0.45})})}
  for(const {c,p} of todo){for(const g of p){const a=g.lines[0],b=g.lines[g.lines.length-1],d=g.in-c.in,keep=c.conv&&g.in>=c.conv.cin-0.02&&g.out<=c.conv.cout+0.02;
      const x={...c,id:uid(),cue:a,cueEnd:b,in:g.in,out:g.out,start:moved(c.start+d),marks:undefined,conv:keep?c.conv:undefined,lineId:undefined,lineText:undefined,lineEndText:undefined,muted:false,fromRun:c.id,name:(g.lines.length>1?'Lines '+(a+1)+'–'+(b+1):'Line '+(a+1))+' · from a straight read'};
      if(g.lines.length>1){joined.push((a+1)+' and '+(b+1));const m=marksOf(c)||[],own=m.filter(y=>g.lines.includes(y.i));if(own.length===g.lines.length)x.marks=own.map(y=>({...y}))}
      const W=wordsOf(c);if(W&&keep!==false)x.words={...c.words,_in:g.in,list:W.filter(w=>w.s>=d-0.05&&w.s<g.out-c.in).map(w=>({w:w.w,s:r3(Math.max(0,w.s-d)),e:r3(Math.min(g.out-g.in,w.e-d))}))};else delete x.words;
      stampLine(x,S.scene);s.clips.push(x);n++}
    c.muted=true}
  if(holes.length){for(const o of others)if(!todo.some(x=>x.c===o))o.start=moved(o.start);for(const q of mixOf().cues)if(q.line==null&&q.at!=null)q.at=moved(q.at);for(const x of at)if(x[1]!=null)x[1]=moved(x[1])}
  /* a sound stays tied to its line, and at its moment */
  const now=dlgItems(),ties=[];for(const [q,t] of at){if(t==null)continue;const w=tieOf(q),it=now.find(x=>q.line>=x.line&&q.line<=x.lineEnd),d=t-cueAt(q,now);if(it&&t>it.start-1.5&&t<it.end+0.02){if(Math.abs(d)>0.0005)q.offset=r3((q.offset||0)+d)}else anchor(q,t,now);ties.push([q.id,w,tieOf(q)])}tieUndo(ties);
  DLGBUF.clear();MX.seam=0;MX.dirty();after();MX.render();wordsBar();
  toast('Cut into '+n+' lines, each where you said it.'+(holes.length?' The '+holes.map(h=>Math.round(h.air)+'-second wait after line '+(h.line+1)).join(', the ')+(holes.length>1?' are':' is')+' out.':'')+' Your read is kept whole in Takes; Undo puts it back.'+(joined.length?' Lines '+joined.join(', ')+' run together with no breath, so they stay as one.':'')+(cant.length?' One read had no clear breaths between lines, so it stays whole.':''),9000)}
function readBar(){const el=$('#mxReads');if(!el||!S.story||!st())return;const r=openReads();el.hidden=!r.length;if(!r.length){el.innerHTML='';return}
  const c=r[0];el.innerHTML='<span>'+(r.length>1?r.length+' straight reads are':'Lines '+(c.cue+1)+'–'+(c.cueEnd+1)+' are')+' one long piece here.</span> <button class="primary" id="mxCutReads" title="Every line becomes its own piece, cut at your breaths. Clicks between lines drop out. The read stays whole in Takes.">✂ Cut into lines</button>';
  $('#mxCutReads').onclick=()=>cutReads()}

/* ---------- the take he picks loses its dead air (Dec 16 2026) ----------
   A take he liked could carry seconds of silence and clicks around the voice: one line, in use for 6.9 s, had 2.6 s of voice in it. It goes as he stars the take. The recording is never changed, and Undo puts it back. */
/* where the voice is in a take, with a little air. null: nothing worth losing. Only ever narrower, so a trim he made himself stays. Pauses inside the line are his */
function voiceEnds(d,sr,a0,z0){
  const G=readVoice(d,sr,a0,z0).segs;if(!G.length)return null;
  /* half a second or more away from the voice, a thump far quieter than it isn't him, and neither is a double click, however loud */
  const B=[];for(const g of G){const l=B[B.length-1];if(l&&g.s-l.e<0.5){l.e=g.e;l.n+=g.n;l.pk=Math.max(l.pk,g.pk);l.one=Math.max(l.one,g.one)}else B.push({...g})}
  const mx=Math.max(...B.map(g=>g.pk)),knock=g=>g.n<0.35&&g.pk<mx-20||g.one<0.06&&g.n<0.12;while(B.length>1&&knock(B[B.length-1]))B.pop();while(B.length>1&&knock(B[0]))B.shift();
  return{s:B[0].s,e:B[B.length-1].e}}
/* the same for a take, counted from where the take starts. Clicks in the dead air aren't his voice, so they don't set the pause to the next line */
function voiceOf(c){const tk=T.get(c.takeId),v=tk&&!c.imported&&voiceEnds(tk.data,tk.sr,c.in,Math.min(c.out,tk.data.length/tk.sr));return v?{on:Math.max(0,v.s-c.in),off:Math.min(c.out-c.in,v.e-c.in)}:voiceIn(c)}
function tidySpan(c,from,to){
  const tk=T.get(c.takeId);if(!tk||c.dub||c.imported)return null;const d=tk.data,sr=tk.sr,a0=from==null?c.in:from,z0=Math.min(to==null?c.out:to,d.length/sr),B=voiceEnds(d,sr,a0,z0);if(!B)return null;
  const s=B.s,e=B.e,a=+Math.max(a0,clearOf(d,sr,Math.max(a0,s-CUT.LEAD),s)).toFixed(3),z=+Math.min(z0,clearOf(d,sr,e,Math.min(z0,e+CUT.TAIL),true)).toFixed(3);
  return a-a0>0.2||z0-z>0.2?{in:a-a0>0.2?a:a0,out:z0-z>0.2?z:z0}:null}
/* the take loses its dead air. It stays in its place: the voice starts at the same moment */
function tidyTake(c){const t=tidySpan(c);if(!t)return 0;const was=c.out-c.in;c.start=r3(c.start+t.in-c.in);c.in=t.in;c.out=t.out;return was-(c.out-c.in)}
/* lines recorded one at a time are laid end to end, so the dead air at the end of a take is also a hole before the next line. How much of it the booth left there itself:
   0 when the next line is from the same read (that pause is his), or sits anywhere but right after this take (someone put it there) */
function holeAfter(s,c){
  const t=tidySpan(c),air=t?c.out-t.out:0;if(air<0.2)return 0;const end=c.start+c.out-c.in,n=s.clips.filter(x=>x!==c&&!x.muted&&x.cue!=null&&x.cue>endCue(c)&&!isScr(s,x)).sort((x,y)=>x.start-y.start)[0];
  return n&&n.takeId!==c.takeId&&n.start>=end-0.05&&n.start<=end+GAPV()+0.1?air:0}
/* the star on a take that's already in use: nothing to swap, but its dead air goes */
function tidyKept(c,what){
  const s=sc(),t=tidySpan(c);if(!t)return toast('★ '+what+' is already in use.',2000);
  pushUndo();const hole=holeAfter(s,c),n=tidyTake(c);if(hole)tailBy(s,endCue(c),-hole);markDirty();bgDirty=true;ui();renderLines();renderTakes();toast('★ '+what+' is already in use. '+n.toFixed(1)+' s of dead air trimmed off.',3000)}
/* the star: the sound of this take, and of the one it stands in for, has to be at hand to know where the voice is */
const PICKS=[]; /* choices still waiting for a sound to load. They land in the order he made them, where he made them; Undo takes back the last one */
async function keepFor(c){
  if(A.recording||A.saving||!c)return;const s=sc(),need=[...new Set([c,...s.clips.filter(x=>!x.muted&&x.trackId===c.trackId&&x.cue===c.cue)].map(x=>x.takeId))].filter(id=>!T.has(id));
  const land=()=>{const x=sc().clips.find(x=>x.id===c.id);if(!x)return;if(!x.muted)tidyKept(x,x.name);else keepClip(x)};
  if(!need.length&&!PICKS.length)return land();
  const me={story:S.story,si:S.scene,off:false,before:PICKS[PICKS.length-1]};PICKS.push(me);me.done=(async()=>{try{await loadTakes(need);if(me.before)await me.before.done}catch(e){console.warn('pick',e)}
    while(A.recording||A.saving)await new Promise(r=>setTimeout(r,120));
    const k=PICKS.indexOf(me);if(k>=0)PICKS.splice(k,1);if(me.off||!S.stories[me.story]||!S.stories[me.story].scenes[me.si])return;
    if(S.story===me.story&&S.scene===me.si)land();else{const u=S.undo,r=S.redo;S.undo=[];S.redo=[];try{inScene(me.story,me.si,land)}finally{S.undo=u;S.redo=r}ui();renderLines();renderTakes()}})();return me.done}
/* Undo while a choice is still on its way: that's the one he means */
function pickOff(){const m=PICKS.filter(m=>!m.off&&m.story===S.story&&m.si===S.scene).pop();if(!m)return false;m.off=true;toast('Taken back.',1500);return true}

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
