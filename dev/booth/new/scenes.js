/* ---------- a script that changed: which page is which, and where each line went (Dec 16 2026) ----------
   Scenes were matched by their number. A page added at the front gave every page the takes of the one before it: nothing fitted, and every line in the title lost its take. A script that changed in the folder did it by itself.
   Now a page is known by what's on it. A line that moved to another page takes its takes, sounds and flag along. A page that's gone is put away whole, and comes back whole. */
/* a read in parts: a new one starts wherever of(mark) changes. The sound isn't touched, each part is a window on it */
function readParts(c,ms,of){const part=[];ms.forEach((m,q)=>{const g=of(m,q),a=q?Math.max(c.in,markIn(m)):c.in,z=q+1<ms.length?Math.max(c.in,markOut(ms[q+1])):c.out,l=part[part.length-1];if(l&&l.g===g){l.z=z;l.ms.push(m)}else part.push({g,a,z,ms:[m]})});
  return part.filter(q=>Math.min(q.z,c.out)-q.a>=0.05).map(q=>{const I=q.ms.map(m=>m.i),y={...c,id:uid(),in:q.a,out:Math.min(q.z,c.out),start:r3(c.start+q.a-c.in),cue:Math.min(...I),cueEnd:Math.max(...I),marks:q.ms.length>1?q.ms.map(m=>({...m})):undefined,carvedFrom:c.carvedFrom||c.id};delete y.words;delete y.lineId;delete y.lineText;delete y.lineEndText;y.name=clipLabel(y);return{g:q.g,y}})}
const lineKey=l=>(l.speakers||[]).join('&')+'|'+l.text;
/* 0: not the same page. Otherwise how sure: the share of its words that are in both, and half a point for the title. "Page 3" can be another page tomorrow, so words weigh more than titles */
function sceneLike(a,b){
  const size=L=>L.reduce((n,l)=>n+l.text.length,0),left=new Map();for(const l of b.lines)left.set(lineKey(l),(left.get(lineKey(l))||0)+1);
  let n=0;for(const l of a.lines){const k=lineKey(l);if(left.get(k)){n+=l.text.length;left.set(k,left.get(k)-1)}}
  const r=n/Math.max(1,size(a.lines),size(b.lines)),t=!!tpNorm(a.title)&&tpNorm(a.title)===tpNorm(b.title);return r>=0.3||t||n>=12&&r>0.1?r+(t?0.5:0):0}
/* old: [{title,lines}], now: the new script. hid: the ones that were put away, matched by their words only. Returns the new number of each old page, or null */
function sceneMap(old,now,hid){
  const n=old.length,m=now.length,to=Array(n).fill(null),taken=new Set(),w=old.map((a,i)=>now.map(b=>{const x=sceneLike(a,b);return hid[i]&&x<=0.5?0:x}));
  const D=Array.from({length:n+1},()=>new Float64Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--)D[i][j]=Math.max(D[i+1][j],D[i][j+1],w[i][j]&&!hid[i]?w[i][j]+D[i+1][j+1]:0);
  for(let i=0,j=0;i<n&&j<m;){if(w[i][j]&&!hid[i]&&Math.abs(D[i][j]-w[i][j]-D[i+1][j+1])<1e-9){to[i]=j;taken.add(j);i++;j++}else if(D[i+1][j]>=D[i][j+1])i++;else j++}
  const rest=[];for(let i=0;i<n;i++)if(to[i]==null)for(let j=0;j<m;j++)if(!taken.has(j)&&w[i][j])rest.push([w[i][j]-(hid[i]?1:0),i,j]);rest.sort((a,b)=>b[0]-a[0]);for(const [,i,j] of rest)if(to[i]==null&&!taken.has(j)){to[i]=j;taken.add(j)}
  /* written again from scratch, between two pages that stayed */
  const vis=[...Array(n).keys()].filter(i=>!hid[i]);for(let q=0;q<vis.length;q++){if(to[vis[q]]!=null)continue;let z=q;while(z<vis.length&&to[vis[z]]==null)z++;const a=q?to[vis[q-1]]:-1,e=z<vis.length?to[vis[z]]:m,free=[];for(let j=a+1;j<e;j++)if(!taken.has(j))free.push(j);if(free.length===z-q)for(let k=q;k<z;k++){to[vis[k]]=free[k-q];taken.add(free[k-q])}q=z}
  return to}
const sceneHolds=x=>!!(x.clips.length||x.mix&&((x.mix.cues||[]).length||(x.mix.notes||[]).length||x.mix.picture));
/* puts s.scenes in the new order. Returns what the pages used to say in that order, the new number of each old page, and the lines that changed pages (to be put in once everything else is in place) */
function rescene(s,was,p){
  const old=s.scenes.map((x,i)=>{if(i<was.length)return was[i];if(x.gone)return x.gone;const L=[];for(const c of x.clips)if(c.cue!=null&&c.lineText){while(L.length<=c.cue)L.push({speakers:[],text:'',note:true});L[c.cue]={speakers:[(x.tracks.find(t=>t.id===c.trackId)||{}).name],text:c.lineText}}return{title:'',lines:L}});
  while(old.length<was.length)old.push(was[old.length]);const hid=old.map((_,i)=>i>=was.length),to=sceneMap(old,p,hid),from=Array(p.length).fill(null);to.forEach((j,i)=>{if(j!=null)from[j]=i});
  const M=old.map((P,i)=>to[i]!=null?lineMap(P.lines,p[to[i]].lines,true):null),used=p.map(()=>new Set());M.forEach((m,i)=>{if(m)m.to.forEach(j=>{if(j!=null)used[to[i]].add(j)})});
  const moves=[],pk=(s.pickups||[]).map(q=>({...q})),flags=[];
  old.forEach((P,i)=>{if(hid[i]&&to[i]==null)return;const go=new Map();let last=null;P.lines.forEach((l,k)=>{if(l.note||l.sfx||M[i]&&M[i].to[k]!=null)return;let best=null;p.forEach((q,j)=>{if(j===to[i])return;q.lines.forEach((x,n)=>{if(used[j].has(n)||lineKey(x)!==lineKey(l))return;const c=last&&last.j===j&&n>last.n?n-last.n:1000+Math.abs(j-(to[i]!=null?to[i]:i))*100+n;if(!best||c<best.c)best={j,n,c}})});if(best){used[best.j].add(best.n);last=best;if(!go.has(best.j))go.set(best.j,new Map());go.get(best.j).set(k,best.n)}});
    /* "Yes." on its own isn't a line that moved. With a longer line beside it, it is */
    for(const [j,K] of go){if(![...K.keys()].some(k=>P.lines[k].text.length>=10)){for(const n of K.values())used[j].delete(n);continue}moves.push({i,j,K})}});
  /* what's left over on a page may be a line that was reworded */
  old.forEach((P,i)=>{if(to[i]!=null)M[i]=lineMap(P.lines,p[to[i]].lines,false,new Set(moves.filter(v=>v.i===i).flatMap(v=>[...v.K.keys()])),new Set(moves.filter(v=>v.j===to[i]).flatMap(v=>[...v.K.values()])))});
  const incoming=p.map(()=>[]),holes=p.map(()=>[]);
  for(const {i,j,K} of moves){const x=s.scenes[i];if(!x)continue;const b={clips:[],cues:[],names:new Map(),lay:layPairs(x,i)};
    const land=(c,L)=>{const n=L.map(k=>K.get(k)).filter(v=>v!=null);c.cue=Math.min(...n);c.cueEnd=Math.max(...n);if(c.marks){c.marks=c.marks.filter(m=>K.has(m.i)).map(m=>({...m,i:K.get(m.i)}));if(c.marks.length<2)c.marks=undefined}c.lineText=p[j].lines[c.cue].text;if(c.cueEnd!==c.cue)c.lineEndText=p[j].lines[c.cueEnd].text;else delete c.lineEndText;delete c.lineId;b.names.set(c,x.tracks.find(t=>t.id===c.trackId));b.clips.push(c)};
    for(const c of x.clips.slice()){if(c.cue==null||c.dub||c.imported)continue;const ms=c.marks&&c.marks.length>1?marksOf(c,i).slice().sort((a,b)=>a.t-b.t):null,L=ms?ms.map(m=>m.i):[c.cue],mine=L.filter(k=>K.has(k));if(!mine.length)continue;
      if(mine.length===L.length){x.clips.splice(x.clips.indexOf(c),1);if(!c.muted&&!isScr(x,c)&&to[i]!=null)holes[to[i]].push({at:c.start+voiceIn(c).on,mid:c.start+(c.out-c.in)*0.5});land(c,L);continue}
      /* a read over both pages: each page gets its own part. A read he'd set aside stays whole where it was too */
      const cut=readParts(c,ms,m=>K.has(m.i));
      if(!c.muted)x.clips.splice(x.clips.indexOf(c),1,...cut.filter(q=>!q.g).map(q=>{const P=old[i];q.y.lineText=P.lines[q.y.cue].text;if(q.y.cueEnd!==q.y.cue)q.y.lineEndText=P.lines[q.y.cueEnd].text;else delete q.y.lineEndText;return q.y}));for(const q of cut)if(q.g)land(q.y,q.y.marks?q.y.marks.map(m=>m.i):[q.y.cue])}
    if(x.mix&&x.mix.cues)for(const q of x.mix.cues.slice())if(q.line!=null&&K.has(q.line-1)){x.mix.cues.splice(x.mix.cues.indexOf(q),1);b.cues.push({...q,line:K.get(q.line-1)+1})}
    for(const q of pk)if(q.si===i&&K.has(q.i)){flags.push({...q,si:j,i:K.get(q.i)});q.done=1}
    if(b.clips.length||b.cues.length)incoming[j].push(b)}
  for(const q of pk){if(q.done)continue;const j=to[q.si];if(j==null){const x=s.scenes[q.si];if(x)(x._pk||(x._pk=[])).push(q.i);continue}const n=M[q.si]&&M[q.si].to[q.i];if(n!=null)flags.push({...q,si:j,i:n})}
  {const due=[...PLANS_DUE].filter(k=>k.startsWith(S.story+'|'));for(const k of due)PLANS_DUE.delete(k);for(const k of due){const j=to[+k.slice(k.lastIndexOf('|')+1)];if(j!=null)PLANS_DUE.add(S.story+'|'+j)}} /* a change waiting to be written belongs to the page, not to its old number */
  const out=p.map((_,j)=>from[j]!=null&&s.scenes[from[j]]||{tracks:null,clips:[],exports:0}),away=[];
  s.scenes.forEach((x,i)=>{if(to[i]!=null){if(x.gone){for(const k of x.gone.pk||[])if(M[i].to[k]!=null)flags.push({si:to[i],i:M[i].to[k],at:Date.now()});delete x.gone}return}if(!hid[i]){if(!sceneHolds(x)){return}x.gone={title:old[i].title,lines:old[i].lines.map(l=>({speakers:l.speakers,text:l.text,note:l.note,sfx:l.sfx})),pk:x._pk||[]};delete x._pk}away.push(x)});
  s.scenes=out.concat(away);s.pickups=flags;
  return{was:p.map((q,j)=>from[j]!=null?old[from[j]]:{title:q.title,lines:[]}),maps:p.map((q,j)=>from[j]!=null?M[from[j]]:null),to:to.slice(0,was.length),incoming,holes,moved:moves.length>0||to.some((j,i)=>!hid[i]&&j!==i)}}
/* which pages with something on them wouldn't be in a new script, so he can be asked first */
function scenesLeaving(s,was,p){const to=sceneMap(was,p,was.map(()=>false));return was.filter((P,i)=>to[i]==null&&s.scenes[i]&&sceneHolds(s.scenes[i])&&!P.lines.some(l=>l.text.length>=12&&p.some(q=>q.lines.some(x=>lineKey(x)===lineKey(l)))))}
/* the lines that came from another page go in: after the line before them, with the pauses they had between them */
function comeIn(s,j,list){const x=s.scenes[j];for(const b of list){
  for(const c of b.clips){const t=b.names.get(c);let d=t&&t.role==='scratch'?x.tracks.find(y=>y.role==='scratch'):t&&x.tracks.find(y=>y.name===t.name&&y.role===t.role);if(!d&&t){d={...t,id:uid(),armed:false};x.tracks.push(d)}if(d)c.trackId=d.id}
  const use=b.clips.filter(c=>!c.muted&&!isScr(x,c)),all=use.length?use:b.clips;if(b.clips.length){const base=Math.min(...all.map(c=>c.start)),lo=Math.min(...all.map(c=>c.cue)),hi=Math.max(...all.map(endCue)),len=Math.max(...all.map(c=>c.start+c.out-c.in))-base,here=x.clips.filter(c=>!c.muted&&c.cue!=null&&!isScr(x,c)),prev=here.filter(c=>endCue(c)<lo).reduce((m,c)=>Math.max(m,c.start+c.out-c.in+GAPV()),here.length&&!here.some(c=>endCue(c)<lo)?0:0),next=here.filter(c=>c.cue>hi).sort((a,q)=>a.start-q.start)[0];
    if(use.length&&next&&!staysPut(x)){const need=prev+len+GAPV()-next.start;if(Math.abs(need)>0.01&&need>0)tailBy(x,hi,need)}
    for(const c of b.clips)c.start=r3(Math.max(0,c.start-base+prev));x.clips.push(...b.clips)}
  if(b.cues.length){const m=mixOf(x);m.cues.push(...b.cues)}}}

/* ---------- lines in order, nothing on top of anything (Dec 16 2026) ----------
   Every feature that puts a line somewhere had its own idea of what to do with the lines around it. This is the one place that knows: after a change, lines play in the order of the script and no two voices are on top of each other,
   with the pauses they had. If that's already so, nothing is touched. What he placed by hand, or overlapped on purpose, stays. */
function layItems(s){return s.clips.filter(c=>!c.muted&&c.cue!=null&&!c.dub&&!c.imported&&!isScr(s,c)).map(c=>{const v=voiceOf(c);return{c,a:c.cue,z:endCue(c),on:c.start+v.on,off:c.start+v.off,v}}).sort((x,y)=>x.a-y.a||x.c.in-y.c.in||x.on-y.on)}
/* the pause between each two neighbours, before a change: by take, and by line */
function layPairs(s){const L=layItems(s),o={};for(let i=1;i<L.length;i++){const p=L[i-1],q=L[i],d=q.on-p.off;o[p.c.id+'>'+q.c.id]=d;o['L'+p.z+'>'+q.a]=d}return o}
function layFix(s,si,pairs,byLine=true){
  let n=apartTakes(s);if(staysPut(s)||S.scene===si&&onPlaces())return n;pairs=pairs||{};
  /* lines of one read that changed places in the script: the read can't play them in the new order unless it's in parts */
  for(const c of s.clips.slice()){if(c.muted||c.cue==null||c.dub||c.imported||isScr(s,c)||!c.marks||c.marks.length<2)continue;const ms=marksOf(c,si).slice().sort((x,y)=>x.t-y.t);let g=0;const G=ms.map((m,q)=>q&&m.i<ms[q-1].i?++g:g);if(!g)continue;let cut=readParts(c,ms,(m,q)=>G[q]).map(q=>q.y);
    /* a part that still reaches over a line of another part is cut there too */
    for(let go=true,k=0;go&&k<60;k++){go=false;for(const y of cut){if(!y.marks)continue;const l=cut.find(z=>z!==y&&z.cue>y.cue&&z.cue<y.cueEnd);if(!l)continue;const my=y.marks.slice().sort((a,b)=>a.t-b.t),two=readParts(y,my,m=>m.i>l.cue).map(q=>q.y);if(two.length>1){cut.splice(cut.indexOf(y),1,...two);go=true;break}}}
    for(const y of cut)stampLine(y,si);s.clips.splice(s.clips.indexOf(c),1,...cut);n++}
  /* a read that runs over a line it doesn't say, another character's or one of its own that he read again, opens up for it */
  for(let go=true,k=0;go&&k<200;k++){go=false;const L=layItems(s);for(const x of L){if(!x.c.marks||x.z<=x.a)continue;const says=new Set(x.c.marks.map(m=>m.i)),l=L.find(y=>y.c!==x.c&&y.a>x.a&&y.z<x.z&&!says.has(y.a));if(l&&carveRun(s,x.c,l.a,l.z,false,si)){go=true;n++;break}}}
  const L=layItems(s),was=(p,q)=>{const d=pairs[p.c.id+'>'+q.c.id];return d!=null?d:byLine?pairs['L'+p.z+'>'+q.a]:undefined};
  const bad=(p,q)=>{if(p.c.takeId===q.c.takeId&&p.a===q.a)return false;const d=was(p,q);if(q.on>=p.off-0.05&&q.c.start>=p.c.start-0.0005)return false;return!(d!=null&&d<-0.05&&q.on-p.off>=d-0.05)&&!((p.c.hand||q.c.hand||p.c.spaced||q.c.spaced)&&d==null)};
  let i=1;while(i<L.length&&!bad(L[i-1],L[i]))i++;if(i>=L.length)return n;
  const from=L.map(x=>x.c.start);
  for(let k=i;k<L.length;k++){const p=L[k-1],q=L[k],own=p.c.takeId===q.c.takeId&&q.c.in>=p.c.out-0.05,d=was(p,q);let st=own?p.c.start+p.v.off+(q.c.in+q.v.on-p.c.in-p.v.off)-q.v.on:d!=null?p.off+d-q.v.on:p.c.start+p.c.out-p.c.in+GAPV();st=r3(Math.max(0,st));q.c.start=st;q.on=st+q.v.on;q.off=st+q.v.off}
  /* the takes he set aside sit with their line, and a free sound stays with whatever was playing when it starts */
  for(const c of s.clips)if(c.muted&&c.cue!=null&&!c.dub&&!c.imported&&!isScr(s,c)){const x=L.find(x=>x.a===c.cue&&x.c.trackId===c.trackId);if(x)c.start=x.c.start}
  const T0=L.map((x,k)=>[from[k],x.c.start-from[k]]).sort((a,b)=>a[0]-b[0]);for(const q of s.mix&&s.mix.cues||[]){if(q.line!=null)continue;let d=0;for(const [t,m] of T0)if(t<=q.at+0.0005)d=m;freeBy(s,q,d)}
  return n+1}
/* what ties a sound to a line, so Undo can tie it back */
const tieOf=q=>({line:q.line,offset:q.offset,word:q.word,at:q.at}),tieSet=(q,t)=>{for(const k of ['line','offset','word','at'])if(t[k]===undefined)delete q[k];else q[k]=t[k]},tieSame=(a,b)=>a.line===b.line&&a.offset===b.offset&&a.word===b.word;
function tieUndo(ties){ties=ties.filter(([,a,b])=>!tieSame(a,b)||a.at!==b.at);if(!ties.length||!S.undo.length)return;try{const o=JSON.parse(S.undo[S.undo.length-1]);if(Array.isArray(o))return;o.ties=ties;S.undo[S.undo.length-1]=JSON.stringify(o)}catch(e){}}
/* a free sound moves with the lines, and Undo has to know: it only remembered the takes, so the lines went back and the music didn't */
function freeBy(s,q,d){const a=q.at;q.at=r3(Math.max(0,q.at+d));d=r3(q.at-a);if(!d)return;if(s!==sc()||!S.undo.length)return;try{const o=JSON.parse(S.undo[S.undo.length-1]);if(Array.isArray(o))return;const f=o.free||(o.free=[]),e=f.find(x=>x[0]===q.id);if(e)e[1]=r3(e[1]+d);else f.push([q.id,d]);S.undo[S.undo.length-1]=JSON.stringify(o)}catch(e){}}
