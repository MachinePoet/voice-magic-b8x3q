/* ---------- life: painted mouths on the read, poses keyed on words, and more than two camera keys ---------- */

/* Mouths, the Preston Blair / Rhubarb set GPT paints in register with the layer:
   A closed (M B P) · B teeth together (most consonants, EE) · C open (EH, AE) · D wide (AA) · E round (AO, ER)
   F puckered (OO, OW, W) · G lip under teeth (F V) · H tongue up (L) · X at rest.
   Named <layer>-mouth-A.png … <layer>-mouth-X.png. With only <layer>-mouth.png, the mouth just opens on the loud frames. */
const MOUTHS=['A','B','C','D','E','F','G','H','X'];
function g2v(word){const w=word.toLowerCase().replace(/[^a-z']/g,''),out=[];let i=0;const at=(k,s)=>w.substr(i,k)===s;
  while(i<w.length){const c=w[i],n=w[i+1]||'';
    if(c==="'"){i++;continue}
    if(at(2,'th')||at(2,'sh')||at(2,'ch')){out.push('B');i+=2;continue}
    if(at(2,'ph')){out.push('G');i+=2;continue}
    if(at(2,'oo')||at(2,'ou')||at(2,'ow')||at(2,'ew')){out.push('F');i+=2;continue}
    if(at(2,'ee')||at(2,'ea')||at(2,'ey')){out.push('B');i+=2;continue}
    if(at(2,'ai')||at(2,'ay')){out.push('C');i+=2;continue}
    if(at(2,'or')||at(2,'er')||at(2,'ur')||at(2,'ir')||at(2,'aw')||at(2,'au')){out.push('E');i+=2;continue}
    if(at(2,'ar')||at(2,'ah')){out.push('D');i+=2;continue}
    if(c==='e'&&i===w.length-1&&w.length>2){i++;continue}               // a silent e
    if(c==='h'&&i>0){i++;continue}
    if('mbp'.includes(c))out.push('A');else if('fv'.includes(c))out.push('G');else if(c==='l')out.push('H');else if(c==='w')out.push('F');
    else if(c==='a')out.push(n&&'lw'.includes(n)?'E':'C');else if(c==='e')out.push('C');else if(c==='i'||c==='y')out.push(i===w.length-1&&c==='y'?'B':'C');
    else if(c==='o')out.push(n==='u'||n==='w'?'F':'E');else if(c==='u')out.push(i>0&&'qj'.includes(w[i-1])?'F':'C');else out.push('B');
    i++}
  // collapse repeats; a word that ends on a vowel shape eases back through B
  return out.filter((v,k)=>v!==out[k-1])}
let VIS={key:'',track:null};
function visemes(who){const key=TM.words.length+'|'+(TM.words[0]?TM.words[0].at:0)+'|'+(SND.envRead?SND.envRead.length:0)+'|'+(who||'');if(VIS.key===key)return VIS.track;
  const n=Math.ceil((TM.end+2)*24),tr=new Array(n).fill('X'),env=SND.envRead;
  for(const w of TM.words){const L=lineOf(w.line);if(who&&L&&L.who&&L.who.toUpperCase()!==who.toUpperCase())continue;
    const v=g2v(w.word);if(!v.length)continue;const a=Math.round(w.at*24),b=Math.max(a+v.length,Math.round((w.end||w.at+0.3)*24)),per=(b-a)/v.length;
    for(let k=0;k<v.length;k++)for(let f=Math.round(a+k*per);f<Math.round(a+(k+1)*per)&&f<n;f++)tr[f]=v[k]}
  // quiet frames close the mouth; every shape holds at least two frames
  if(env)for(let f=0;f<n;f++)if(tr[f]!=='X'&&!env[f]&&!(env[f-1]||env[f+1]))tr[f]=tr[f]==='A'?'A':'X';
  for(let f=1;f<n-1;f++)if(tr[f]!==tr[f-1]&&tr[f]!==tr[f+1])tr[f]=tr[f-1];
  VIS={key,track:tr};return tr}
function mouthFor(l,t){const k=l.talk;if(!k||!k.on)return null;const f=Math.floor(t*24);
  if(k.mouths&&Object.keys(k.mouths).length>=3){const v=visemes(k.who)[f]||'X',m=k.mouths;return m[v]||(v==='X'?null:m.C||m.D||m.B||null)}
  if(!SND.envRead)return null;const L=TM.lines.find(x=>t>=x.start&&t<x.end);if(k.who&&L&&L.who&&L.who.toUpperCase()!==k.who.toUpperCase())return null;return SND.envRead[f]>0?k.file:null}
function findMouths(stem){const m={};for(const it of ART.items){const r=it.path.replace(/\.(png|webp)$/i,'');if(!r.startsWith(stem))continue;const x=r.slice(stem.length).match(/^[-_]mouth[-_]([A-HX])$/i);if(x)m[x[1].toUpperCase()]=it.path}return m}

/* Poses: a layer's turn, shift and scale, keyed on words, eased from one to the next (a head tilt on "accountant", a paw that rises).
   key = {cue, rot (degrees), dx, dy (painting pixels), scale, eyes ('shut' holds the blink picture)}. The pivot is the layer's own point. */
function poseAt(l,t){const K=l.keys;if(!K||!K.length)return null;const pts=K.map(k=>({t:cueTime(k.cue).t,k})).sort((a,b)=>a.t-b.t);
  const z={rot:0,dx:0,dy:0,scale:1};let a={t:pts[0].t-0.4,k:z},b=null;
  for(const p of pts){if(p.t<=t)a=p;else{b=p;break}}
  if(!b)return{...z,...a.k,eyes:a.k.eyes};const lead=Math.min(0.5,b.t-a.t);if(t<b.t-lead)return{...z,...a.k,eyes:a.k.eyes};
  const u=EASE.smooth((t-(b.t-lead))/lead),A={...z,...a.k},B={...z,...b.k};
  return{rot:A.rot+(B.rot-A.rot)*u,dx:A.dx+(B.dx-A.dx)*u,dy:A.dy+(B.dy-A.dy)*u,scale:A.scale+(B.scale-A.scale)*u,eyes:u<0.5?A.eyes:B.eyes}}
function poseXform(g,l,t,bx,by,bw,bh){const p=poseAt(l,t);if(!p)return null;const px=l.pivot?l.pivot.x:bx+bw/2,py=l.pivot?l.pivot.y:by+bh;
  g.translate(px+p.dx,py+p.dy);g.rotate(p.rot*Math.PI/180);g.scale(p.scale,p.scale);g.translate(-px,-py);return p}

/* camera keys inside a shot: {cue, x, y, w}; the shot's ease runs over the whole move, the frame passes through each key */
function keyedFrame(x,t){const s=x.s;if(!s.start||!s.end)return null;const k=x.len>0?clamp((t-x.at)/x.len,0,1):0,e=(EASE[s.ease||'smooth']||EASE.smooth)(k);
  if(!s.keys||!s.keys.length)return lerpFrame(s.start,s.end,e);
  const pts=[{k:0,f:s.start}];for(const key of s.keys){const kt=key.cue?cueTime(key.cue).t:x.at+(key.at||0);const kk=x.len>0?clamp((kt-x.at)/x.len,0.001,0.999):0.5;pts.push({k:(EASE[s.ease||'smooth']||EASE.smooth)(kk),f:{x:key.x,y:key.y,w:key.w,h:key.w/AR}})}
  pts.push({k:1,f:s.end});pts.sort((a,b)=>a.k-b.k);let i=0;while(i<pts.length-2&&e>pts[i+1].k)i++;const A=pts[i],B=pts[i+1],u=B.k>A.k?(e-A.k)/(B.k-A.k):0;return lerpFrame(A.f,B.f,clamp(u,0,1))}
