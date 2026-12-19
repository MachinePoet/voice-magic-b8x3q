/* ---------- the house check: runs after every change and before every render ----------
   fix: it would go out wrong. look: worth a look before it goes out. */
const QC={last:null,t:null};
function qcSoon(){clearTimeout(QC.t);QC.t=setTimeout(()=>{runQC();renderQC()},700)}
function runQC(){
  const d=CUT.doc,items=[],T=T_(),add=(level,at,text,sel)=>items.push({level,at:at==null?null:r3(at),text,sel:sel||null});if(!d){QC.last=null;return null}
  if(!T.length)add('fix',null,'There are no shots. Bring the board in from the Board pages.');
  for(const x of T){const s=x.s,nm='Shot '+x.n;
    if(!s.painting)add('fix',x.at,nm+' has no painting.',{k:'shot',id:s.id});
    else if(ART.items.length&&!ART.byPath.has(s.painting))add('fix',x.at,nm+': can\'t find '+s.painting.split('/').pop()+' in the short\'s folder.',{k:'shot',id:s.id});
    for(const l of s.layers||[])if(ART.items.length&&!ART.byPath.has(l.file))add('fix',x.at,nm+': the layer '+l.file.split('/').pop()+' is missing.',{k:'shot',id:s.id});
    if(x.miss)add('fix',x.at,nm+': '+goneSays(s.cue)+'. Pick its word again.',{k:'shot',id:s.id});
    if(x.len<0.5&&s.trans!=='flash')add('look',x.at,nm+' runs '+fmtLen(x.len)+', under half a second.',{k:'shot',id:s.id});}
  // nothing holds still for more than a second: the camera's movement, frame by frame, in output pixels
  const fps=24,end=cutEnd();let still=0,from=0;
  for(let i=0;i<=Math.ceil(end*fps);i++){const t=i/fps,j=shotIndexAt(t),x=T[j];if(!x)break;const a=camAt(x,t,1080),b=camAt(x,Math.min(x.end-0.0001,t+1/fps),1080);
    let mv=0;if(a&&b){mv=Math.hypot((b.x+b.w/2-a.x-a.w/2)*1080/a.w,(b.y+b.h/2-a.y-a.h/2)*1080/a.w)+Math.abs(Math.log(b.w/a.w))*1080}
    const layerMoves=(x.s.layers||[]).some(l=>l.move);
    if(mv<0.12&&!x.s.hold&&!layerMoves){if(!still)from=t;still++}else{if(still>fps)add('fix',from,'Holds still for '+fmtLen(still/fps)+' from '+fmt(from)+'. Every shot moves.',{k:'shot',id:T[shotIndexAt(from)].s.id});still=0}}
  if(still>fps)add('fix',from,'Holds still for '+fmtLen(still/fps)+' at the end.',null);
  // words on screen inside the safe area: clear of the top 14%, the bottom 26% and 6% each side
  const c=d.captions;if(c&&c.on){if(c.y>0.74||c.y<0.16)add('look',null,'The captions sit at '+Math.round(c.y*100)+'% down the frame. The phone apps cover the bottom quarter and the top: keep them between 62% and 74%.',{k:'look'});
    const skipW=TM.words.filter(w=>c.skip.includes(w.line)).length;if(skipW&&!d.texts.length)add('look',null,c.skip.length+' line'+(c.skip.length>1?'s are':' is')+' left out of the captions and nothing is lettered for '+(c.skip.length>1?'them':'it')+'.',{k:'look'})}
  for(const x of d.texts){const r=textTime(x);if(x.place==='screen'){const b=x.box;if(b.y<1920*0.12||b.y+b.h>1920*0.76||b.x<1080*0.05||b.x+b.w>1080*0.95)add('look',r.at,'"'+x.text.slice(0,30)+'" reaches outside the safe area.',{k:'text',id:x.id})}
    else if(!T.some(y=>y.s.id===x.shot))add('fix',r.at,'"'+x.text.slice(0,30)+'" is lettered on a shot that\'s gone.',{k:'text',id:x.id});
    else{const sh=T.find(y=>y.s.id===x.shot);if(r.end<=sh.at||r.at>=sh.end)add('look',r.at,'"'+x.text.slice(0,30)+'" never shows: its time is outside its shot.',{k:'text',id:x.id})}
    if(r.dur<0.6)add('look',r.at,'"'+x.text.slice(0,30)+'" is up for only '+fmtLen(r.dur)+'.',{k:'text',id:x.id})}
  for(const f of d.fx){const r=fxTime(f);if(f.type==='overlay'&&!f.file)add('fix',r.at,'An overlay has no picture or video.',{k:'fx',id:f.id});if(r.at>=end)add('look',r.at,'A '+f.type+' starts after the end of the cut.',{k:'fx',id:f.id})}
  // what sat on a line that has left the script
  for(const f of d.fx)if(f.cue&&f.cue.gone)add('fix',fxTime(f).at,'A '+f.type+': '+goneSays(f.cue)+'. Pick its word again, or take it out.',{k:'fx',id:f.id});
  for(const x of d.texts)if(x.cue&&x.cue.gone)add('fix',textTime(x).at,'"'+x.text.slice(0,30)+'": '+goneSays(x.cue)+'. Pick its word again, or take it out.',{k:'text',id:x.id});
  for(const x of T){let g=null;eachCue([x.s.keys,x.s.layers],c=>{if(c.gone)g=g||c});if(g)add('fix',x.at,'Shot '+x.n+' has a move or a pose: '+goneSays(g)+'.',{k:'shot',id:x.s.id})}
  // the read and the sound
  if(TM.src==='none')add('look',null,'No read yet: the timing is estimated from the script. Record it in Voice Magic and everything moves onto the words.',null);
  if(!SND.buf)add('fix',null,'No sound. Hand the mix off from Voice Magic (Mix page, Hand off).',{k:'look'});
  else if(SND.scratch)add('look',null,'Only the read so far: no mix from Voice Magic yet.',{k:'look'});
  else{const g=(d.sound&&d.sound.gain)||0,L=SND.lufs+g,P=SND.peak+g;
    const LT=loudOf();if(Math.abs(L-LT[0])>(LT[0]<=-23?1:2))add('look',null,'The mix measures '+L.toFixed(1)+' LUFS; '+LT[1].replace(/ \(.*/,'')+' wants '+LT[0]+'.',{k:'look'});
    if(P>LT[2])add('fix',null,'The mix peaks at '+P.toFixed(1)+' dB, over '+LT[2]+'. Level it in Look & sound, or fix it in Voice Magic.',{k:'look'});
    const sEnd=SND.startsAt+SND.buf.duration;if(sEnd<end-0.3)add('look',sEnd,'The mix ends '+fmtLen(end-sEnd)+' before the picture.',{k:'look'})}
  items.sort((a,b)=>(a.level==='fix'?0:1)-(b.level==='fix'?0:1)||(a.at==null?-1:a.at)-(b.at==null?-1:b.at));
  QC.last={at:new Date().toISOString(),items};return QC.last}
