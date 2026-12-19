/* ---------- everything follows its words ----------
   A board and a cut point at lines of the script by number: where a shot starts, an effect, lettering, a camera move, a pose, a line's place on the picture,
   the lines left out of the captions. Add a line to the script and every number after it means something else.
   So each file says what its numbers meant when it was saved (its own list of lines), and whatever reads one, his or anybody's, first brings it to today's lines
   (todays, below). It's the only place in Eye Magic that changes a line's number. It happens in memory: nothing is written until he changes something.
     a line with the same words           everything on it goes along, wherever it is now
     reworded, split or joined           each thing goes to its own word, or the nearest word that's left
     gone from the script                a shot timed by its words stays after the line before it and says its line is gone (cue.gone). It goes back if the line does.
                                         One timed by the picture stays where it is on the picture
   Voice Magic has the same rule for takes. lineMap is its routine, word for word: change the two together (words_test holds them against each other). */
function lineMap(O,N,exact,out,in_){const n=O.length,m=N.length,to=Array(n).fill(null),same=Array(n).fill(false),used=new Set(in_||[]),who=l=>(l.speakers||[]).join('&'),w0=(a,b)=>a.text!==b.text?0:who(a)===who(b)?1:0.9,w=(i,j)=>out&&out.has(i)||in_&&in_.has(j)?0:w0(O[i],N[j]);
  const D=Array.from({length:n+1},()=>new Float64Array(m+1));for(let i=n-1;i>=0;i--)for(let j=m-1;j>=0;j--){const x=w(i,j);D[i][j]=Math.max(D[i+1][j],D[i][j+1],x?x+D[i+1][j+1]:0)}
  for(let i=0,j=0;i<n&&j<m;){const x=w(i,j);if(x&&D[i][j]===x+D[i+1][j+1]){to[i]=j;same[i]=true;used.add(j);i++;j++}else if(D[i+1][j]>=D[i][j+1])i++;else j++}
  for(let i=0;i<n;i++)if(to[i]==null&&!(out&&out.has(i))){let b=-1;for(let j=0;j<m;j++)if(!used.has(j)&&N[j].text===O[i].text&&(b<0||Math.abs(j-i)<Math.abs(b-i)))b=j;if(b>=0){to[i]=b;same[i]=true;used.add(b)}}
  if(!exact)for(let i=0;i<n;i++)if(to[i]==null){let k=i;while(k<n&&to[k]==null)k++;const a=i?to[i-1]:-1,z=k<n?to[k]:m,free=[],mine=[];for(let j=a+1;j<z;j++)if(!used.has(j))free.push(j);for(let q=i;q<k;q++)if(!(out&&out.has(q)))mine.push(q);if(free.length===mine.length)mine.forEach((q,x)=>{to[q]=free[x];used.add(to[q])});i=k}
  return{to,same}}
const bare=w=>String(w).toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const wordList=l=>Array.isArray(l.words)&&l.words.length?l.words.map(w=>typeof w==='string'?w:w.word||''):splitWords(l.text);
/* {now(line), word(line, word), gone(line), fresh}: from the lines as they were to the lines as they are. now: the lines an old line has become */
function followLines(was,is){
  const asL=l=>({text:l.text,speakers:l.who?String(l.who).split(' & '):[]}),{to}=lineMap(was.map(asL),is.map(asL),true),n=was.length,used=new Set(to.filter(j=>j!=null)),W=was.map(wordList),N=is.map(wordList),lines=to.map(j=>j==null?[]:[j]),at=was.map(()=>null),none=!used.size;
  // lines whose words changed sit between ones that didn't: the old ones there against the new ones there, word by word
  for(let i=0;i<n;i++){if(to[i]!=null)continue;let k=i;while(k<n&&to[k]==null)k++;const a=i?to[i-1]:-1,z=k<n?to[k]:is.length,free=[];
    for(let j=a+1;j<is.length&&!used.has(j);j++)free.push(j);for(let j=z-1;j>a&&!used.has(j)&&!free.includes(j);j--)free.unshift(j);free.sort((x,y)=>x-y);
    const O=[],M=[];for(let q=i;q<k;q++)W[q].forEach((w,x)=>O.push({q,x,w:bare(w)}));for(const j of free)N[j].forEach((w,x)=>M.push({j,x,w:bare(w)}));
    const D=Array.from({length:O.length+1},()=>new Uint16Array(M.length+1));for(let x=O.length-1;x>=0;x--)for(let y=M.length-1;y>=0;y--)D[x][y]=O[x].w===M[y].w?D[x+1][y+1]+1:Math.max(D[x+1][y],D[x][y+1]);
    const hit=new Map(),score=new Map();for(let x=0,y=0;x<O.length&&y<M.length;){if(O[x].w===M[y].w&&D[x][y]===D[x+1][y+1]+1){hit.set(O[x].q+':'+O[x].x,M[y]);const s=O[x].q+':'+M[y].j;score.set(s,(score.get(s)||0)+1);x++;y++}else if(D[x+1][y]>=D[x][y+1])x++;else y++}
    for(let q=i;q<k;q++)lines[q]=free.filter(j=>(score.get(q+':'+j)||0)>=0.4*Math.min(W[q].length,N[j].length)&&score.has(q+':'+j));
    const left=[];for(let q=i;q<k;q++)if(!lines[q].length)left.push(q);const spare=free.filter(j=>!lines.slice(i,k).some(L=>L.includes(j)));if(left.length===spare.length)left.forEach((q,x)=>lines[q]=[spare[x]]);
    for(let q=i;q<k;q++){at[q]=W[q].map((w,x)=>{const h=hit.get(q+':'+x);return h&&lines[q].includes(h.j)?{j:h.j,x:h.x}:null});for(const j of lines[q])used.add(j)}i=k}
  const by=new Map(was.map((l,i)=>[l.line,i])),fresh=is.filter((l,j)=>!used.has(j));
  return{none,fresh,now:ln=>{const i=by.get(ln);return i==null?null:lines[i].map(j=>is[j].line)},text:ln=>{const i=by.get(ln);return i==null?null:was[i]},
    /* the last line before it that's still there, and the first after */
    before:ln=>{for(let i=by.get(ln)-1;i>=0;i--)if(lines[i].length)return is[lines[i][lines[i].length-1]].line;return null},
    word:(ln,w)=>{const i=by.get(ln);if(i==null||!lines[i].length)return null;const x=Math.max(0,(w||1)-1),A=at[i];if(!A)return{line:is[lines[i][0]].line,word:w};
      if(A[x])return{line:is[A[x].j].line,word:w?A[x].x+1:w};
      if(!x&&!lines.some((L,q)=>q<i&&L.includes(lines[i][0])))return{line:is[lines[i][0]].line,word:w?1:w}; // the first word changed: still where the line starts
      for(let d=1;d<A.length;d++){const p=A[x-d],q=A[x+d];if(p){const v=Math.min(p.x+d,N[p.j].length-1);return{line:is[p.j].line,word:(q&&q.j===p.j?Math.min(v,q.x):v)+1}}if(q)return{line:is[q.j].line,word:Math.max(0,q.x-d)+1}}
      const j=lines[i][0];return{line:is[j].line,word:w?Math.min(w,Math.max(1,N[j].length)):w}}}}

const whoIs=l=>l.who||'',spoken=ls=>ls.filter(l=>l&&!l.note&&typeof l.text==='string'&&isFinite(+l.line));
const isSong=ls=>ls.length>0&&ls.every(l=>l.who==='SONG'); // a song's words come from its lyrics, not the script: the two are never matched
/* files saved before Dec 18, 2026 don't say which scene their list of lines is of. A cut holds one scene; a board's list is the scene it has most lines of */
function sayScene(o,sc){const L=Array.isArray(o.lines)?o.lines.filter(l=>l&&l.scene==null):[];if(!L.length)return;let at=sc;
  if((SH.scenes||[]).length>1&&o.format!=='lazarus-cut/1'){const n=SH.scenes.map(s=>{const t=new Set(s.lines.map(l=>l.text));return L.filter(l=>t.has(l.text)).length}),m=Math.max(...n);at=m?n.indexOf(m)+1:0}
  o.lines=o.lines.filter(l=>l&&(l.scene!=null||at)).map(l=>l.scene==null?{...l,scene:at}:l)}
/* the lines a file's numbers meant, for one scene */
function linesThen(o,sc){const own=spoken(Array.isArray(o.lines)?o.lines:[]).filter(l=>l.scene===sc);if(own.length)return own;
  return(Array.isArray(o.place)?o.place:[]).filter(p=>p&&(+p.scene||1)===sc&&typeof p.text==='string'&&p.text.trim()&&+p.line>0).map(p=>({line:+p.line,text:p.text,who:p.who})).sort((a,b)=>a.line-b.line)} // no list, but its places carry their words
/* every {line, word} in a shot, an effect or lettering, at any depth */
function eachCue(x,fn){if(Array.isArray(x)){for(const y of x)eachCue(y,fn);return}if(!x||typeof x!=='object')return;for(const k of Object.keys(x)){const v=x[k];if((k==='cue'||k==='until')&&v&&typeof v==='object'&&'line' in v)fn(v);else if(v&&typeof v==='object')eachCue(v,fn)}}
/* brings a board, a cut or a proposal to today's lines, and leaves today's list in it. Returns what it was given. told: {moved, gone, fresh}, what changed, if anything did */
function todays(o,lines,told){
  if(!o||typeof o!=='object')return o;const sc=SH.si+1,is=spoken(lines||TM.lines);if(!is.length)return o;sayScene(o,sc);const was=linesThen(o,sc);if(was.length&&isSong(was)!==isSong(is))return o;const cut=o.format==='lazarus-cut/1',mine=x=>cut||!x||(+x.scene||1)===sc;
  const P=Array.isArray(o.place)?o.place:null,many=(SH.scenes||[]).length>1,nowIs=new Map(is.map(l=>[l.line,l]));
  if(was.length&&!(was.length===is.length&&was.every((l,i)=>+l.line===is[i].line&&l.text===is[i].text&&(l.who==null||whoIs(l)===whoIs(is[i]))))){
    const F=followLines(was.map(l=>({...l,line:+l.line})),is);
    if(!F.none||was.length===is.length){
      const note=n=>{const b=F.before(n);return b==null?n:b+(n-Math.max(...was.filter(l=>+l.line<n).map(l=>+l.line)))},back=(text,who)=>F.fresh.find(l=>l.text===text&&(!who||whoIs(l)===who))||F.fresh.find(l=>l.text===text);let gone=0,moved=0;
      const cue=c=>{if(c.gone){const l=back(c.gone.text,c.gone.who);if(l){c.line=l.line;c.word=c.gone.word;c.offset=c.gone.offset;delete c.gone;delete c.t;/* on its word again, not where it waited */return}}
        const n=+c.line,L=F.text(n);if(!L)return;const t=F.word(n,c.word);if(t){if(t.line!==n)moved++;c.line=t.line;c.word=t.word;return}
        const b=F.before(n);if(c.t==null&&!c.gone){c.gone={text:L.text,who:whoIs(L)||undefined,word:c.word,offset:c.offset||0};gone++}if(c.gone)c.gone.first=b==null||undefined;c.line=b==null?is[0].line:b;c.word=1;if(c.t==null)c.offset=0};
      for(const k of['shots','fx','texts'])if(Array.isArray(o[k]))for(const x of o[k])if(k!=='shots'||mine(x))eachCue(x,cue);
      if(o.captions&&Array.isArray(o.captions.skip))o.captions.skip=[...new Set(o.captions.skip.flatMap(n=>F.now(+n)||[]))].sort((a,b)=>a-b);
      if(o.read&&Array.isArray(o.read.lines))o.read.lines=o.read.lines.map(l=>{const n=F.now(+l.line);return n&&n.length?{...l,line:n[0]}:n?null:l}).filter(Boolean);
      if(P)o.place=followPlaces(o,P,F,sc,was,is,back,note);
      if(told&&(moved||gone||F.fresh.length))Object.assign(told,{moved,gone,fresh:F.fresh.map(l=>l.line)})}}
  if(Array.isArray(o.place))for(const p of o.place)if(p&&(+p.scene||1)===sc){const l=nowIs.get(+p.line);if(l)p.text=l.text}
  o.lines=(Array.isArray(o.lines)?o.lines:[]).filter(l=>l&&l.scene!=null&&l.scene!==sc).concat(is.map(l=>({scene:many?sc:undefined,line:l.line,who:l.who||undefined,text:l.text})));
  return o}
/* each line's place on the picture. Split in two, its lines share the place; joined, the line has both. Out of the script, it's put by (placesGone) until the line is back */
function followPlaces(o,P,F,sc,was,is,back,note){
  const here=P.filter(p=>p&&(+p.scene||1)===sc),out=new Map(),by=new Map(is.map(l=>[l.line,l])),put=(line,p,start,end)=>{const q=out.get(line);if(q){q.start=r3(Math.min(q.start,start));q.end=r3(Math.max(q.end,end))}else out.set(line,{...p,line,start:r3(start),end:r3(end)})},said=new Map(was.map(l=>[+l.line,l.text]));let aside=(Array.isArray(o.placesGone)?o.placesGone:[]).slice();
  for(const p of here){const n=+p.line,own=typeof p.text==='string'&&p.text&&said.has(n)&&p.text!==said.get(n)&&is.filter(l=>l.text===p.text);if(own&&own.length===1){put(own[0].line,p,+p.start,+p.end);continue} // written by hand from another script: its own words count
    const to=F.now(n);if(!to){put(note(n),p,+p.start,+p.end);continue}
    if(!to.length){aside.push({...p,text:said.get(n)});continue}
    const size=to.map(l=>by.get(l).text.length+1),all=size.reduce((a,b)=>a+b,0);let t=+p.start;to.forEach((l,i)=>{const e=i===to.length-1?+p.end:t+(p.end-p.start)*size[i]/all;put(l,p,t,e);t=e})}
  aside=aside.filter(p=>{if((+p.scene||1)!==sc)return true;const l=back(p.text);if(l&&!out.has(l.line)){put(l.line,p,+p.start,+p.end);return false}return true});
  if(aside.length)o.placesGone=aside;else delete o.placesGone;
  return P.filter(p=>p&&(+p.scene||1)!==sc).concat([...out.values()].sort((a,b)=>a.line-b.line))}
/* what he's told when a board or cut opens on a script that has changed since */
function toldOf(t,thing){if(!t||!t.fresh)return'';const a=t.fresh,one=a.length===1,L=one?'Line '+a[0]:'Lines '+a.slice(0,-1).join(', ')+' and '+a[a.length-1],bits=['The script has changed since this '+thing+' was saved. Everything stayed with its words.'];
  if(t.gone)bits.push((t.gone===1?'One thing was':t.gone+' things were')+' on a line that\'s gone: '+(thing==='cut'?'see Check.':'look for the flag on the shot.'));
  if(a.length)bits.push(L+(one?' is':' are')+' new'+(TM.picture&&thing==='board'?': drag '+(one?'its':'their')+' dashed line to where it belongs on the picture.':'.'));return bits.join(' ')}
