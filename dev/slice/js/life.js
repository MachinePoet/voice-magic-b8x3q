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
  pts.push({k:1,f:s.end,ease:s.ease||'smooth'});
  // a key with its own ease makes each stretch its own move: the camera settles on the key ("smooth"), or leaves or lands hard
  if(s.keys.some(k=>k.ease)){const raw=[{k:0,f:s.start}];for(const key of s.keys){const kt=key.cue?cueTime(key.cue).t:x.at+(key.at||0);raw.push({k:x.len>0?clamp((kt-x.at)/x.len,0.001,0.999):0.5,f:{x:key.x,y:key.y,w:key.w,h:key.w/AR},ease:key.ease||'linear'})}raw.push({k:1,f:s.end,ease:s.ease||'smooth'});raw.sort((a,b)=>a.k-b.k);
    let j=0;while(j<raw.length-2&&k>raw[j+1].k)j++;const A=raw[j],B=raw[j+1],u=B.k>A.k?(k-A.k)/(B.k-A.k):0;return lerpFrame(A.f,B.f,(EASE[B.ease]||EASE.linear)(clamp(u,0,1)))}
  pts.sort((a,b)=>a.k-b.k);let i=0;while(i<pts.length-2&&e>pts[i+1].k)i++;const A=pts[i],B=pts[i+1],u=B.k>A.k?(e-A.k)/(B.k-A.k):0;return lerpFrame(A.f,B.f,clamp(u,0,1))}

/* Pins (After Effects' puppet pins, simply): pins sit on the layer at rest; a warp key moves some of them on a word,
   and the picture bends to follow, a 12 x 12 mesh pulled toward each pin by closeness. Pins that don't move hold
   their part of the picture still. pins = [{id, x, y}] (painting pixels); warp = [{cue, d: {pinId: [dx, dy]}}]. */
function warpAt(l,t){const K=l.warp;if(!K||!K.length||!l.pins||!l.pins.length)return null;const pts=K.map(k=>({t:cueTime(k.cue).t,d:k.d||{}})).sort((a,b)=>a.t-b.t);
  let a={t:pts[0].t-0.4,d:{}},b=null;for(const p of pts){if(p.t<=t)a=p;else{b=p;break}}
  const mix=(A,B,u)=>{const o={};for(const p of l.pins){const x=A[p.id]||[0,0],y=B[p.id]||[0,0];o[p.id]=[x[0]+(y[0]-x[0])*u,x[1]+(y[1]-x[1])*u]}return o};
  if(!b)return mix(a.d,a.d,0);const lead=Math.min(0.5,b.t-a.t);if(t<b.t-lead)return mix(a.d,a.d,0);return mix(a.d,b.d,EASE.smooth((t-(b.t-lead))/lead))}
function warpMoves(D){for(const k in D)if(Math.abs(D[k][0])+Math.abs(D[k][1])>0.3)return true;return false}
function warpPoint(l,D,x,y){let sx=0,sy=0,sw=0;for(const p of l.pins){const d=D[p.id]||[0,0],dd=(x-p.x)*(x-p.x)+(y-p.y)*(y-p.y);if(dd<1)return[x+d[0],y+d[1]];const w=1/(dd*dd);sx+=w*d[0];sy+=w*d[1];sw+=w}return[x+sx/sw,y+sy/sw]}
function drawWarped(g,img,l,D,bb,pw,ph){const N=12,iw=dimW(img),ih=dimH(img),kx=iw/pw,ky=ih/ph,m=Math.max(bb.w,bb.h)*0.12,x0=Math.max(0,bb.x-m),y0=Math.max(0,bb.y-m),x1=Math.min(pw,bb.x+bb.w+m),y1=Math.min(ph,bb.y+bb.h+m);
  const V=[];for(let j=0;j<=N;j++){V[j]=[];for(let i=0;i<=N;i++){const x=x0+(x1-x0)*i/N,y=y0+(y1-y0)*j/N;V[j][i]={s:[x,y],d:warpPoint(l,D,x,y)}}}
  const tri=(a,b,c)=>{const [s0,s1,s2]=[a.s,b.s,c.s],[d0,d1,d2]=[a.d,b.d,c.d];const den=(s0[0]*(s1[1]-s2[1])+s1[0]*(s2[1]-s0[1])+s2[0]*(s0[1]-s1[1]));if(!den)return;
    const A=(d0[0]*(s1[1]-s2[1])+d1[0]*(s2[1]-s0[1])+d2[0]*(s0[1]-s1[1]))/den,C=(d0[0]*(s2[0]-s1[0])+d1[0]*(s0[0]-s2[0])+d2[0]*(s1[0]-s0[0]))/den,E=(d0[0]*(s1[0]*s2[1]-s2[0]*s1[1])+d1[0]*(s2[0]*s0[1]-s0[0]*s2[1])+d2[0]*(s0[0]*s1[1]-s1[0]*s0[1]))/den;
    const B=(d0[1]*(s1[1]-s2[1])+d1[1]*(s2[1]-s0[1])+d2[1]*(s0[1]-s1[1]))/den,D_=(d0[1]*(s2[0]-s1[0])+d1[1]*(s0[0]-s2[0])+d2[1]*(s1[0]-s0[0]))/den,F_=(d0[1]*(s1[0]*s2[1]-s2[0]*s1[1])+d1[1]*(s2[0]*s0[1]-s0[0]*s2[1])+d2[1]*(s0[0]*s1[1]-s1[0]*s0[1]))/den;
    const cx=(d0[0]+d1[0]+d2[0])/3,cy=(d0[1]+d1[1]+d2[1])/3,gr=p=>[p[0]+(p[0]-cx)*0.02+Math.sign(p[0]-cx)*0.6,p[1]+(p[1]-cy)*0.02+Math.sign(p[1]-cy)*0.6];
    g.save();g.beginPath();const q0=gr(d0),q1=gr(d1),q2=gr(d2);g.moveTo(q0[0],q0[1]);g.lineTo(q1[0],q1[1]);g.lineTo(q2[0],q2[1]);g.closePath();g.clip();g.transform(A,B,C,D_,E,F_);g.drawImage(img,0,0,iw,ih,0,0,pw,ph);g.restore()};
  // the picture outside the mesh is drawn as it is; inside, cell by cell
  g.save();g.beginPath();g.rect(0,0,pw,ph);g.rect(x0,y0,x1-x0,y1-y0);g.clip('evenodd');g.drawImage(img,0,0,iw,ih,0,0,pw,ph);g.restore();
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=V[j][i],b=V[j][i+1],c=V[j+1][i],d=V[j+1][i+1];tri(a,b,d);tri(a,d,c)}}
