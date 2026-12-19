ART.changed=()=>{ED.path='';ED.bmp=null;ED.none=false}; // the pictures were read again: the editor asks for its own
/* ---------- the editor: the painting with the shot's start and end frames ---------- */
const ED={bmp:null,path:'',v:null,drag:null,
  size(){const c=$('#edCv'),r=c.getBoundingClientRect(),d=devicePixelRatio||1;if(c.width!==Math.round(r.width*d)||c.height!==Math.round(r.height*d)){c.width=Math.round(r.width*d);c.height=Math.round(r.height*d)}return{c,d,W:r.width,H:r.height}},
  async ensure(path){if(this.path===path&&this.bmp)return this.bmp;this.path=path;this.bmp=null;this.none=false;if(!path)return null;const b=await picBitmap(path);if(this.path===path){this.bmp=b;this.none=!b;this.draw()}return b},
  draw(){
    const x=selShot(),{c,d,W,H}=this.size(),g=c.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
    const empty=$('#edEmpty');
    if(!SH.def||!x){empty.hidden=false;empty.innerHTML=SH.def?'<b>No shots yet</b>':'<b>Pick a short</b><span>Choose the folders in Settings if the list is empty.</span>';this.v=null;return}
    const s=x.s;if(!s.painting){empty.hidden=false;empty.innerHTML='<b>Shot '+x.n+' has no painting yet</b><span>Pick one above, or on the Art page.</span>'+(ART.items.length?'':'<span>There are no pictures in this short\'s folder in 20 Titles yet. When GPT\'s paintings land there, they show up here.</span>');this.v=null;return}
    if(this.path===s.painting&&this.none){empty.hidden=false;empty.innerHTML='<b>Shot '+x.n+'\'s painting won\'t open</b><span>'+esc(s.painting)+(ART.byPath.has(s.painting)?' is there, but it can\'t be read right now. Google Drive may be offline.':' isn\'t in this title\'s folder. It may have been renamed or moved. Pick one above, or on the Art page.')+'</span>';this.v=null;return}
    if(this.path!==s.painting||!this.bmp){this.ensure(s.painting);empty.hidden=false;empty.innerHTML='<span>Loading the painting…</span>';this.v=null;return}
    empty.hidden=true;const b=this.bmp,pad=22,k=Math.min((W-pad*2)/b.width,(H-pad*2)/b.height),ox=(W-b.width*k)/2,oy=(H-b.height*k)/2;this.v={k,ox,oy,pw:b.width,ph:b.height};
    g.imageSmoothingQuality='high';g.drawImage(b,ox,oy,b.width*k,b.height*k);
    const act=BD.edit==='start'?s.start:s.end,other=BD.edit==='start'?s.end:s.start,R=f=>[ox+f.x*k,oy+f.y*k,f.w*k,f.h*k];
    // dim outside the active frame
    g.save();g.fillStyle='rgba(0,0,0,.42)';g.beginPath();g.rect(ox,oy,b.width*k,b.height*k);const [ax,ay,aw,ah]=R(act);g.rect(ax+aw,ay,-aw,ah);g.fill('evenodd');g.restore();
    const cS=css('--start'),cE=css('--end');
    // the move, centre to centre
    const sc=R(s.start),ec=R(s.end);g.strokeStyle='rgba(255,255,255,.75)';g.lineWidth=1.5;g.setLineDash([5,5]);g.beginPath();g.moveTo(sc[0]+sc[2]/2,sc[1]+sc[3]/2);g.lineTo(ec[0]+ec[2]/2,ec[1]+ec[3]/2);g.stroke();g.setLineDash([]);
    // the inactive frame, then the active one with handles
    const fr=(f,col,on,lab)=>{const [fx,fy,fw,fh]=R(f);g.strokeStyle=col;g.lineWidth=on?3:2;if(!on)g.setLineDash([7,5]);g.strokeRect(fx,fy,fw,fh);g.setLineDash([]);
      g.font='700 11.5px Archivo,system-ui';const tw=g.measureText(lab).width+14,ly=on?fy-22:fy+fh;g.fillStyle=col;g.fillRect(fx,ly,tw,on?22:20);g.fillStyle='#fff';g.fillText(lab,fx+7,ly+(on?15:14));
      if(on){g.fillStyle='#fff';g.strokeStyle=col;g.lineWidth=2;for(const [hx,hy] of [[fx,fy],[fx+fw,fy],[fx,fy+fh],[fx+fw,fy+fh]]){g.fillRect(hx-6,hy-6,12,12);g.strokeRect(hx-6,hy-6,12,12)}
        if(BD.doc.captions){g.strokeStyle='rgba(255,255,255,.6)';g.lineWidth=1;g.setLineDash([4,4]);g.strokeRect(fx+fw*0.08,fy+fh*0.62,fw*0.84,fh*0.2);g.setLineDash([]);g.fillStyle='rgba(255,255,255,.75)';g.font='600 10.5px Archivo,system-ui';g.fillText('captions',fx+fw*0.08+5,fy+fh*0.62+13)}}};
    fr(other,BD.edit==='start'?cE:cS,false,BD.edit==='start'?'END':'START');fr(act,BD.edit==='start'?cS:cE,true,BD.edit==='start'?'START  (1)':'END  (2)');
    // where the camera is now, while playing or scrubbing inside this shot
    if(PL.t>=x.at&&PL.t<x.end&&(PL.on||PL.scrub)){const f=frameAt(x,PL.t),[px,py,pw2,ph2]=R(f);g.strokeStyle=css('--play')||'#d4a017';g.lineWidth=2;g.strokeRect(px,py,pw2,ph2)}
  },
  toP(e){const r=$('#edCv').getBoundingClientRect(),v=this.v;return{x:(e.clientX-r.left-v.ox)/v.k,y:(e.clientY-r.top-v.oy)/v.k}},
  hit(p){const x=selShot();if(!x||!this.v)return null;const s=x.s,tol=11/this.v.k;
    const tryF=(f,which)=>{for(const [cx,cy,h] of [[f.x,f.y,'tl'],[f.x+f.w,f.y,'tr'],[f.x,f.y+f.h,'bl'],[f.x+f.w,f.y+f.h,'br']])if(Math.abs(p.x-cx)<tol&&Math.abs(p.y-cy)<tol)return{which,h};if(p.x>=f.x&&p.x<=f.x+f.w&&p.y>=f.y&&p.y<=f.y+f.h)return{which,h:'move'};return null};
    const act=BD.edit,oth=act==='start'?'end':'start';return tryF(s[act],act)||tryF(s[oth],oth)},
  init(){
    const c=$('#edCv');
    if(LS.get('tipSeen',false))$('#edTip').hidden=true;
    c.addEventListener('pointerdown',e=>{if(!this.v)return;const p=this.toP(e),h=this.hit(p);if(!h)return;if(!LS.get('tipSeen',false)){LS.set('tipSeen',true);$('#edTip').hidden=true}const x=selShot();if(h.which!==BD.edit){BD.edit=h.which;renderInsp()}
      c.setPointerCapture(e.pointerId);this.drag={h:h.h,p0:p,f0:{...x.s[h.which]},s:x.s,which:h.which,on:BD.doc};e.preventDefault()});
    c.addEventListener('pointermove',e=>{if(!this.v)return;const p=this.toP(e);
      if(!this.drag){const h=this.hit(p);c.style.cursor=!h?'default':h.h==='move'?'move':(h.h==='tl'||h.h==='br')?'nwse-resize':'nesw-resize';return}
      const D=this.drag,f0=D.f0,v=this.v;let f;
      if(D.h==='move')f={x:f0.x+p.x-D.p0.x,y:f0.y+p.y-D.p0.y,w:f0.w,h:f0.h};
      else{const ax=D.h.includes('l')?f0.x+f0.w:f0.x,ay=D.h.includes('t')?f0.y+f0.h:f0.y;let w=Math.max(Math.abs(p.x-ax),Math.abs(p.y-ay)*AR);w=clamp(w,Math.min(v.pw,v.ph)*0.06,wideFrame(v.pw,v.ph).w);const h=w/AR;
        f={x:D.h.includes('l')?ax-w:ax,y:D.h.includes('t')?ay-h:ay,w,h};f.x=clamp(f.x,0,v.pw-w);f.y=clamp(f.y,0,v.ph-h)}
      if(D.h==='move'){f.x=clamp(f.x,0,v.pw-f.w);f.y=clamp(f.y,0,v.ph-f.h)}
      if(!HAND.live(()=>{D.s[D.which]={x:r3(f.x),y:r3(f.y),w:r3(f.w),h:r3(f.h)}},{on:D.on})){this.drag=null;return}this.draw();CAM.draw()});
    const up=()=>{if(this.drag){this.drag=null;HAND.done()}};
    c.addEventListener('pointerup',up);c.addEventListener('pointercancel',up);
    c.addEventListener('dblclick',e=>{if(!this.v)return;const x=selShot();change(()=>{x.s[BD.edit]=wideFrame(this.v.pw,this.v.ph)},true);toast((BD.edit==='start'?'Start':'End')+' frame set to the whole painting.',1600)});
    c.addEventListener('wheel',e=>{if(!this.v)return;e.preventDefault();const x=selShot();if(!x)return;const k=Math.pow(1.0015,e.deltaY);HAND.live(()=>{x.s[BD.edit]=scaled(x.s[BD.edit],k,this.v.pw,this.v.ph)},{rest:400});this.draw();CAM.draw()},{passive:false});
    new ResizeObserver(()=>this.draw()).observe($('#ed'));
  },
  nudge(dx,dy,k){const x=selShot();if(!x||!this.v)return;const v=this.v,step=v.pw*0.005;change(()=>{let f={...x.s[BD.edit]};if(k)f=scaled(f,k,v.pw,v.ph);else{f.x=clamp(f.x+dx*step,0,v.pw-f.w);f.y=clamp(f.y+dy*step,0,v.ph-f.h)}x.s[BD.edit]={x:r3(f.x),y:r3(f.y),w:r3(f.w),h:r3(f.h)}},true)}
};
function frameAt(x,t){const s=x.s;if(!s.start||!s.end)return null;const k=x.len>0?clamp((t-x.at)/x.len,0,1):0;return lerpFrame(s.start,s.end,(EASE[s.ease||'smooth']||EASE.smooth)(k))}

/* ---------- the camera: what the short will show at the playhead ---------- */
const CAM={cv:null,want:new Set(),
  draw(cv){cv=cv||$('#camCv');const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.fillStyle='#000';g.fillRect(0,0,W,H);
    const T=timed();if(!T.length)return;const t=PL.t,x=T.find(y=>t>=y.at&&t<y.end)||T[T.length-1];
    if(cv.id==='camCv')$('#camLab').textContent='Shot '+x.n+' · '+fmt(t)+(PL.loopShot?' · looping':'');
    if(cv.id==='fsCv'){const o=$('#fsOv');if(o){const L=lineOf(x.s.cue.line);o.textContent='Shot '+x.n+' of '+T.length+' · '+shotName(x.s)+' · '+fmt(t)+(L?' · line '+L.line:'')}}
    const want=p=>{if(this.want.has(p))return;this.want.add(p);picBitmap(p).then(v=>{this.want.delete(p);if(v)this.drawSoon()})};
    if(x.s.painting&&!ART.ready.get(x.s.painting))want(x.s.painting);
    drawShot(g,W,H,x,t,want);
    if(BD.doc&&BD.doc.captions)this.caption(g,W,H,t);
  },
  drawSoon(){cancelAnimationFrame(this.raf);this.raf=requestAnimationFrame(()=>{this.draw();if(FSV.on)this.draw($('#fsCv'))})},
  caption(g,W,H,t){const L=TM.lines.find(l=>!l.sfx&&!l.note&&t>=l.start-0.04&&t<l.end+0.25);if(!L)return;
    const fs=Math.round(W*0.048);g.font='800 '+fs+'px Archivo,system-ui';g.textAlign='center';g.lineJoin='round';
    const words=L.text.split(/\s+/),maxW=W*0.84,lines=[];let cur='';for(const w of words){const tst=cur?cur+' '+w:w;if(g.measureText(tst).width>maxW&&cur){lines.push(cur);cur=w}else cur=tst}if(cur)lines.push(cur);
    const y0=H*0.70-(lines.length-1)*fs*0.6;lines.forEach((l,i)=>{const y=y0+i*fs*1.18;g.lineWidth=fs*0.16;g.strokeStyle='rgba(0,0,0,.92)';g.strokeText(l,W/2,y);g.fillStyle='#fff';g.fillText(l,W/2,y)});g.textAlign='left'}
};

/* ---------- playback ---------- */
const PL={on:false,t:0,t0:0,c0:0,src:null,scrub:false,
  now(){if(!this.on)return this.t;return TM.buf?this.t0+(actx().currentTime-this.c0):this.t0+(performance.now()-this.c0)/1000},
  async play(){if(this.on)return this.stop();if(!timed().length)return;if(this.t>=TM.end-0.05)this.t=0;this.t0=this.t;
    const still=onThis();if(TM.buf){const c=actx();await c.resume();if(!still()||this.on)return;const s=c.createBufferSource();s.buffer=TM.buf;s.connect(c.destination);this.c0=c.currentTime+0.03;s.start(this.c0,Math.min(this.t,TM.buf.duration));this.src=s}else this.c0=performance.now();
    this.on=true;$('#bPlay').classList.add('on');$('#bPlay').textContent='■ Stop';this.loop()},
  stop(){if(!this.on)return;this.t=this.now();this.on=false;try{this.src&&this.src.stop()}catch(e){}this.src=null;$('#bPlay').classList.remove('on');$('#bPlay').textContent='▶ Play';renderAll(true)},
  loop(){if(!this.on)return;this.t=this.now();
    if(this.loopShot){const x=timed()[BD.sel];if(x&&(this.t>=x.end||this.t<x.at-0.05)){this.stop();this.t=x.at;this.play();return}}
    if(this.t>=TM.end){this.t=TM.end;this.stop();return}
    const T=timed(),i=this.loopShot?BD.sel:T.findIndex(y=>this.t>=y.at&&this.t<y.end);if(i>=0&&i!==BD.sel){BD.sel=i;renderInsp();renderStrip();renderTlShots();ED.draw()}else if(curPage()==='board')ED.draw();
    CAM.draw();if(FSV.on)CAM.draw($('#fsCv'));if(curPage()==='review')drawReview();tick();requestAnimationFrame(()=>this.loop())},
  seek(t){const was=this.on;if(was)this.stop();this.t=clamp(t,0,TM.end);const T=timed(),i=T.findIndex(y=>this.t>=y.at&&this.t<y.end);if(i>=0)BD.sel=i;renderAll(true);if(was)this.play()}
};
function tick(){$('#tc').textContent=fmt(PL.t);const h=$('#tlHead');if(h)h.style.left=(PL.t*TL.pps)+'px';if(PL.on){const sc=$('#tlSc'),x=PL.t*TL.pps;if(x<sc.scrollLeft+40||x>sc.scrollLeft+sc.clientWidth-60)sc.scrollLeft=x-80}}

/* full screen camera */
const FSV={on:false,
  open(){if(this.on)return this.close();const d=document.createElement('div');d.className='fsv';d.id='fsv';d.innerHTML='<canvas id="fsCv" width="1080" height="1920"></canvas><button class="x" id="fsX">Close (Esc)</button><span class="ov" id="fsOv"></span>';document.body.appendChild(d);this.on=true;$('#fsX').onclick=()=>this.close();CAM.draw($('#fsCv'));try{d.requestFullscreen&&d.requestFullscreen().catch(()=>{})}catch(e){}},
  close(){const d=$('#fsv');if(d)d.remove();this.on=false;try{document.fullscreenElement&&document.exitFullscreen()}catch(e){}}
};

/* ---------- the timeline: the read, its words, the shots on them ---------- */
const TL={pps:80,fit:true,drag:null,
  fitPps(){const w=$('#tlSc').clientWidth||900;this.pps=clamp((w-30)/Math.max(TM.end,4),24,600)},
  render(){
    if(this.fit)this.fitPps();const pps=this.pps,W=Math.ceil(TM.end*pps)+30,inn=$('#tlIn2');inn.style.width=W+'px';
    // ruler
    const step=pps>=70?1:pps>=30?2:5;let r='';for(let s=0;s<=TM.end;s+=step)r+='<i style="left:'+(s*pps)+'px">'+fmt(s).replace(/\.0$/,'')+'</i>';$('#tlRuler').innerHTML=r;
    // words, staggered when they would collide
    let h='',last=[-1e9,-1e9];const cueSet=new Set(timed().map(x=>x.s.cue.line+':'+x.s.cue.word));const firstOf=new Set();
    for(const w of TM.words){const x=w.at*pps,est=w.est,wd=w.word.length*7+10;let row=x>last[0]+2?0:x>last[1]+2?1:0;last[row]=x+wd;
      const ln0=!firstOf.has(w.line);firstOf.add(w.line);
      h+='<span class="w'+(est?' est':'')+(row?' alt':'')+(cueSet.has(w.line+':'+w.idx)?' cue':'')+(ln0&&!row?' ln0':'')+'" data-ln="'+w.line+'" data-t="'+w.at+'" style="left:'+x+'px" title="Line '+w.line+', word '+w.idx+' · '+fmt(w.at)+(est?' (estimated)':'')+'">'+esc(w.word)+'</span>'}
    $('#tlWords').innerHTML=h;
    this.wave();this.renderShots();this.renderLines();tick();
  },
  renderLines(){const pps=this.pps,el=$('#tlLines');if(!el)return;let h='';
    for(const L of TM.lines){if(L.sfx||L.note)continue;const sl=L.slot||{start:L.start,end:L.end},miss=lineMiss(L),x=sl.start*pps,w=Math.max(14,(sl.end-sl.start)*pps-2);
      h+='<div class="ln'+(L.slot?'':' est')+(miss?' miss':'')+(this.ldrag&&this.ldrag.line===L.line?' drag':'')+'" data-ln="'+L.line+'" style="left:'+x+'px;width:'+w+'px" title="Line '+L.line+(L.who?' · '+esc(L.who):'')+': '+esc(L.text)+' · its place '+fmt(sl.start)+' to '+fmt(sl.end)+(miss?' · '+esc(miss):'')+'\nDrag to move its place on the picture; drag an edge to give it more or less time. Shots stay where they are."><span class="eh l"></span>'+L.line+'<span class="tx">'+esc(L.text)+'</span><span class="eh r"></span></div>';
      if(L.slot&&L.off!=null&&miss)h+='<div class="ln-rd" style="left:'+(L.start*pps)+'px;width:'+Math.max(3,(L.end-L.start)*pps)+'px" title="Where the read is"></div>'}
    el.innerHTML=h},
  moveLine(D,t){const d=t-D.t0,len=D.e0-D.s0,min=0.3;let s=D.s0,e=D.e0;
    if(D.edge==='l')s=clamp(D.s0+d,0,D.e0-min);else if(D.edge==='r')e=Math.max(D.s0+min,D.e0+d);else{s=Math.max(0,D.s0+d);e=s+len}
    const f=v=>r3(D.free?v:Math.round(v*24)/24);D.s=D.edge==='r'?D.s0:f(s);D.e=D.edge==='l'?D.e0:D.edge==='r'?f(e):r3(D.s+len);
    const b=$('#tlLines .ln[data-ln="'+D.line+'"]');if(b){b.style.left=(D.s*this.pps)+'px';b.style.width=Math.max(14,(D.e-D.s)*this.pps-2)+'px'}
    $('#tlHint').textContent='Line '+D.line+': '+fmt(D.s)+' to '+fmt(D.e)+' ('+fmtLen(D.e-D.s)+')'+(D.free?'':' · snaps to frames, Alt places it freely')},
  async dropLine(D){if(D.s==null||(D.s===D.s0&&D.e===D.e0))return;const sc=SH.si+1;
    if(TM.cant&&!placesHere().length){renderAll();return toast('Voice Magic\'s timing can\'t be read right now, so the lines can\'t be placed yet. Try again when the read is back.',6000)}
    change(()=>{if(!placesHere().length)freezePlace();const all=BD.doc.place||(BD.doc.place=[]);let p=all.find(x=>(x.scene||1)===sc&&x.line===D.line);if(!p){p={scene:sc,line:D.line,text:(lineOf(D.line)||{}).text};all.push(p)}p.start=D.s;p.end=D.e},true);
    await loadTiming();renderAll();toast('Line '+D.line+' now has '+fmt(D.s)+' to '+fmt(D.e)+' on the picture. The shots stayed put.',2400)},

  wave(){const cv=$('#tlWave'),W=Math.min(32000,Math.ceil(TM.end*this.pps)),H=54,d=devicePixelRatio||1;cv.style.width=W+'px';cv.style.height=H+'px';cv.width=Math.round(W*d);cv.height=Math.round(H*d);const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);g.clearRect(0,0,W,H);
    // the lines as soft bands, then the read's waveform
    g.fillStyle=css('--panel2');for(const L of TM.lines){if(L.sfx||L.note)continue;g.fillRect(L.start*this.pps,4,(L.end-L.start)*this.pps,H-8)}
    if(!TM.buf){g.fillStyle=css('--faint');g.font='12px Archivo,system-ui';g.fillText(TM.src==='none'?'No read yet: the words are placed by estimate.':'',8,H/2+4);return}
    const ch=TM.buf.getChannelData(0),sr=TM.buf.sampleRate,per=sr/this.pps;g.fillStyle=css('--mute');
    for(let x=0;x<W;x++){const a=Math.floor(x*per),b=Math.min(ch.length,Math.floor((x+1)*per));let mn=0,mx=0;for(let i=a;i<b;i+=4){const v=ch[i];if(v<mn)mn=v;if(v>mx)mx=v}const y1=H/2-mx*H*0.46,y2=H/2-mn*H*0.46;g.fillRect(x,y1,1,Math.max(1,y2-y1))}},
  renderShots(){const pps=this.pps;let h='';for(const x of timed()){const f=flagsOf(x).length;h+='<div class="tb'+(x.n-1===BD.sel?' on':'')+(f?' flag':'')+'" data-i="'+(x.n-1)+'" style="left:'+(x.at*pps)+'px;width:'+Math.max(6,x.len*pps-2)+'px" title="Shot '+x.n+': '+esc(shotName(x.s))+' · '+esc(cueLabel(x.s.cue))+' · '+fmtLen(x.len)+(f?' · '+esc(flagsOf(x).join('; ')):'')+'">'+(x.n>1?'<span class="ed-l" data-i="'+(x.n-1)+'"></span>':'')+x.n+'<span class="mv">'+esc(shotName(x.s))+'</span></div>'}
    $('#tlShots').innerHTML=h;
    const cueSet=new Set(timed().map(x=>x.s.cue.line+':'+x.s.cue.word));$$('#tlWords .w').forEach(el=>{const w=TM.words.find(z=>String(z.at)===el.dataset.t&&String(z.line)===el.dataset.ln);el.classList.toggle('cue',!!w&&cueSet.has(w.line+':'+w.idx))})},
  tAt(e){const r=$('#tlIn2').getBoundingClientRect();return clamp((e.clientX-r.left)/this.pps,0,TM.end)},
  init(){
    const inn=$('#tlIn2');
    inn.addEventListener('pointerdown',e=>{
      const ln=e.target.closest('.ln');
      if(ln){const n=+ln.dataset.ln,L=lineOf(n);if(!L)return;const sl=L.slot||{start:L.start,end:L.end},eh=e.target.closest('.eh');inn.setPointerCapture(e.pointerId);
        this.ldrag={line:n,edge:eh?(eh.classList.contains('l')?'l':'r'):null,t0:this.tAt(e),s0:sl.start,e0:sl.end,s:null,e:null,moved:false};ln.classList.add('drag');e.preventDefault();return}
      const ed=e.target.closest('.ed-l');
      if(ed){const i=+ed.dataset.i,x=timed()[i];ed.classList.add('drag');inn.setPointerCapture(e.pointerId);this.drag={i,s:x.s,el:ed};e.preventDefault();return}
      const tb=e.target.closest('.tb');if(tb){selectShot(+tb.dataset.i);return}
      const w=e.target.closest('.w');if(w){PL.seek(+w.dataset.t);return}
      PL.scrub=true;inn.setPointerCapture(e.pointerId);PL.seek(this.tAt(e));this.scrubbing=true});
    inn.addEventListener('pointermove',e=>{
      if(this.ldrag){const D=this.ldrag,t=this.tAt(e);if(!D.moved&&Math.abs(t-D.t0)*this.pps<3)return;D.moved=true;D.free=e.altKey;this.moveLine(D,t);return}
      if(this.drag){const t=this.tAt(e),c=anchorAt(t,e.altKey),ct=cueTime(c).t;let sn=$('#tlSnap');if(!sn){sn=document.createElement('div');sn.id='tlSnap';sn.className='tl-snap';inn.appendChild(sn)}sn.style.left=(ct*this.pps)+'px';this.drag.cue=c;$('#tlHint').textContent='Starts on '+cueLabel(c)+' at '+fmt(ct)+(e.altKey?'':' (Alt places it freely)');return}
      if(this.scrubbing){PL.t=this.tAt(e);const T=timed(),i=T.findIndex(y=>PL.t>=y.at&&PL.t<y.end);if(i>=0&&i!==BD.sel){BD.sel=i;renderInsp();renderStrip();renderTlShots()}ED.draw();CAM.draw();tick()}});
    const up=e=>{if(this.ldrag){const D=this.ldrag;this.ldrag=null;$('#tlHint').textContent=TLHINT;if(D.moved)this.dropLine(D);else{PL.seek(D.s0);this.renderLines()}return}
      if(this.drag){const D=this.drag;this.drag=null;const sn=$('#tlSnap');if(sn)sn.remove();D.el.classList.remove('drag');$('#tlHint').textContent=TLHINT;if(D.cue){setCue(D.s,D.cue);const T=timed();BD.sel=Math.max(0,T.findIndex(y=>y.s===D.s));renderAll(true)}}
      if(this.scrubbing){this.scrubbing=false;PL.scrub=false;ED.draw()}};
    inn.addEventListener('pointerup',up);inn.addEventListener('pointercancel',up);
    $('#tlIn').onclick=()=>{this.fit=false;this.pps=clamp(this.pps*1.4,24,600);this.render()};
    $('#tlOut').onclick=()=>{this.fit=false;this.pps=clamp(this.pps/1.4,24,600);this.render()};
    $('#tlFit').onclick=()=>{this.fit=true;this.render()};
    new ResizeObserver(()=>{if(this.fit&&curPage()==='board')this.render()}).observe($('#tlSc'));
  }
};
const TLHINT='Drag a shot\'s left edge to a word, or a green line to where it belongs on the picture. Alt places either freely.';
function renderTlShots(){if(curPage()==='board')TL.renderShots()}

/* ---------- the inspector over the painting, and the shot strip ---------- */
function renderInsp(soft){
  const el=$('#insp'),x=selShot();
  if(soft&&el.contains(document.activeElement)&&document.activeElement.tagName!=='BUTTON'){const f=$('#inspFlags');if(f&&x)f.innerHTML=flagsHtml(x);return}
  if(!x){el.innerHTML='<span class="hint">'+(SH.def?'No shots on this board yet.':'Pick a short in the sidebar.')+'</span>';return}
  const s=x.s,T=timed(),paints=ART.items.filter(i=>i.kind!=='layer'),cur=s.painting&&!paints.find(p=>p.path===s.painting)?[{path:s.painting,name:s.painting.split('/').pop()+' (missing)'}]:[];
  el.innerHTML='<span class="sn">Shot '+x.n+'<span class="hint" style="font-weight:600;font-size:13px"> of '+T.length+'</span></span>'+
    '<label>Painting <select id="iPaint"><option value="">'+(paints.length?'Pick a painting…':'No art in the folder yet')+'</option>'+cur.concat(paints).map(p=>'<option value="'+esc(p.path)+'"'+(p.path===s.painting?' selected':'')+' title="'+esc(p.path)+'">'+esc(p.name)+'</option>').join('')+'</select></label>'+
    '<span class="seg" role="group" aria-label="Which frame you are editing"><button class="s'+(BD.edit==='start'?' on':'')+'" data-e="start" title="Edit the start frame (1)">Start</button><button class="e'+(BD.edit==='end'?' on':'')+'" data-e="end" title="Edit the end frame (2)">End</button></span>'+
    '<span class="seg sz" role="group" aria-label="Shot size for the frame you are editing">'+[['1','Wide','The whole painting, top to bottom (W)'],['0.62','Medium','About two thirds of the wide'],['0.4','Close','About two fifths of the wide'],['0.24','XC','Extreme close: about a quarter of the wide']].map(([k,l,t])=>'<button data-sz="'+k+'" title="'+t+'">'+l+'</button>').join('')+'</span>'+
    '<label>Ease <select id="iEase">'+EASES.map(([k,l])=>'<option value="'+k+'"'+(k===(s.ease||'smooth')?' selected':'')+'>'+l+'</option>').join('')+'</select></label>'+
    '<label>Move <input type="text" id="iName" value="'+esc(s.autoName===false?s.name:'')+'" placeholder="'+esc(moveName(s))+'"></label>'+
    '<label title="Mark a still frame as on purpose, so it isn\'t flagged"><input type="checkbox" id="iHold"'+(s.hold?' checked':'')+'> Still on purpose</label>'+
    '<span class="hint">Starts on '+esc(cueLabel(s.cue))+' · '+fmt(x.at)+' · '+fmtLen(x.len)+'</span>'+
    '<span class="grow"></span><button id="iSplit" title="Split this shot on the word at the playhead (S)">Split</button><button id="iMerge" title="Merge with the next shot (M)">Merge</button><button id="iDel" title="Remove this shot (Delete)">Remove</button>'+
    '<div class="flags" id="inspFlags" style="flex-basis:100%">'+flagsHtml(x)+'</div>'+
    '<label style="flex-basis:100%">Note <input type="text" id="iNote" style="flex:1;width:auto" value="'+esc(s.note||'')+'" placeholder="A note on this shot"></label><div class="nts" id="inspNotes" style="flex-basis:100%"></div>';
  $('#iPaint').onchange=e=>{if(e.target.value)setPainting(s,e.target.value)};
  el.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>{BD.edit=b.dataset.e;renderInsp();ED.draw()});
  $('#iEase').onchange=e=>change(()=>{s.ease=e.target.value},true);
  $('#iName').onchange=e=>change(()=>{const v=e.target.value.trim();s.name=v;s.autoName=!v},true);
  $('#iHold').onchange=e=>change(()=>{s.hold=e.target.checked},true);
  $('#iNote').onchange=e=>change(()=>{s.note=e.target.value.slice(0,600)},true);
  el.querySelectorAll('[data-sz]').forEach(b=>b.onclick=()=>shotSize(+b.dataset.sz));
  renderNotesInsp();
  $('#iSplit').onclick=()=>splitAt(PL.t);$('#iMerge').onclick=mergeNext;$('#iDel').onclick=removeShot;
}
async function shotSize(k){const x=selShot();if(!x||!x.s.painting)return;const on=BD.doc,b=await picBitmap(x.s.painting);if(!b||on!==BD.doc)return;const w=wideFrame(b.width,b.height),f=x.s[BD.edit],cx=f.x+f.w/2,cy=f.y+f.h/2,nw=w.w*k,nh=nw/AR;
  change(()=>{x.s[BD.edit]=fitIn({x:cx-nw/2,y:cy-nh/2,w:nw,h:nh},b.width,b.height)},true)}
function flagsHtml(x){const f=flagsOf(x);return f.map(t=>'<span class="chip warn">'+esc(t)+'</span>').join('')}
function renderStrip(){
  const el=$('#strip'),T=timed();
  el.innerHTML='<h3>Shots<span class="grow"></span><span class="hint" style="text-transform:none;letter-spacing:0;font-weight:600">'+T.length+' · '+fmtLen(TM.end)+'</span></h3>'+T.map(x=>{const f=flagsOf(x).length;return'<button class="sh'+(x.n-1===BD.sel?' on':'')+'" data-i="'+(x.n-1)+'"><canvas width="88" height="156" data-i="'+(x.n-1)+'"></canvas><span class="n">'+x.n+(f?' <span class="fl" title="'+esc(flagsOf(x).join('; '))+'">!</span>':'')+'</span><span class="tm">'+fmt(x.at)+'<br>'+fmtLen(x.len)+'</span><span class="m">'+esc(shotName(x.s))+' · '+esc(cueLabel(x.s.cue))+'</span></button>'}).join('');
  el.querySelectorAll('.sh').forEach(b=>b.onclick=()=>selectShot(+b.dataset.i));
  el.querySelectorAll('canvas').forEach(cv=>{const x=T[+cv.dataset.i];thumbFrame(cv,x.s,x.s.start)});
}
async function thumbFrame(cv,s,f){const g=cv.getContext('2d');g.fillStyle=css('--lane2')||'#222';g.fillRect(0,0,cv.width,cv.height);if(!s.painting||!f)return;const b=await picBitmap(s.painting);if(!b)return;g.drawImage(b,f.x,f.y,f.w,f.h,0,0,cv.width,cv.height)}

/* ---------- pages ---------- */
const PAGES={board:'Board',shots:'Shots',art:'Art',review:'Review',settings:'Settings'};
const curPage=()=>document.body.dataset.page;
function go(p){if(!PAGES[p])p='board';document.body.dataset.page=p;document.body.classList.remove('navopen');
  $$('#nav button[data-page]').forEach(b=>b.classList.toggle('on',b.dataset.page===p));$('#pgTitle').textContent=PAGES[p];document.title=PAGES[p]+' · Eye Magic';
  try{history.replaceState(null,'',location.pathname+location.search+'#'+p)}catch(e){}LS.set('page',p);renderAll()}
function renderAll(soft){
  if(BD.opening)return; // a title is opening: it's drawn when it's all in
  if(BD.lock){$('#pgSub').textContent=SH.def?SH.def.title:'';verChip();if(curPage()==='settings')renderSettings();savedUi('Nothing is being saved.');return}
  const p=curPage();$('#pgSub').textContent=SH.def?SH.def.title+(SH.scenes&&SH.scenes.length>1?' · '+SH.scenes[SH.si].title:'')+(isTest(SH.def)?' · practice board':''):'';
  if(p==='board'){renderInsp(soft);ED.draw();if(!soft)TL.render();else TL.renderShots();renderStrip();renderLayers();tick()}
  CAM.draw();if(FSV.on)CAM.draw($('#fsCv'));
  if(p==='review')renderReview();else verChip();
  if(p==='shots')renderShotsPage();if(p==='art'&&!soft)renderArt();if(p==='settings'&&!soft)renderSettings();
  savedUi();
}
function renderShotsPage(){
  const T=timed();$('#shotsTitle').textContent=(SH.def?SH.def.title+': ':'')+'shot list';
  $('#shotsLede').textContent=T.length?T.length+' shots, '+fmtLen(TM.end)+'. '+(TM.src==='booth'?'Timed to the Voice Magic read.':TM.src==='file'?'Timed to '+TM.readName+'.':'Timing estimated from the script until there is a read.')+' Frames are 9:16, 1080 by 1920.':'No shots yet.';
  $('#shotsT').innerHTML='<tr><th>#</th><th>Start · end</th><th>Move</th><th>Starts on</th><th>At</th><th>Length</th><th>Painting</th><th>Note</th></tr>'+T.map(x=>{const L=lineOf(x.s.cue.line),wi=x.s.cue.word;
    const txt=L?L.words.map((w,i)=>i+1===wi?'<b>'+esc(w.word)+'</b>':esc(w.word)).join(' '):'';const f=flagsOf(x);
    return'<tr data-i="'+(x.n-1)+'"'+(x.n-1===BD.sel?' class="on"':'')+'><td class="num">'+x.n+'</td><td class="fr"><canvas width="108" height="192" data-k="s"></canvas><canvas width="108" height="192" data-k="e"></canvas></td><td>'+esc(shotName(x.s))+'<br><span class="hint">'+esc((EASES.find(e=>e[0]===(x.s.ease||'smooth'))||[])[1]||'')+'</span>'+(f.length?'<div class="fs">'+esc(f.join('; '))+'</div>':'')+'</td><td class="ln"><span class="hint">Line '+x.s.cue.line+'</span><br>'+txt+'</td><td>'+fmt(x.at)+'</td><td>'+fmtLen(x.len)+'</td><td class="hint" style="overflow-wrap:anywhere;max-width:240px">'+esc(x.s.painting||'none')+'</td><td>'+esc(x.s.note||'')+'</td></tr>'}).join('');
  $$('#shotsT tr[data-i]').forEach(tr=>{const x=T[+tr.dataset.i];const [a,b]=tr.querySelectorAll('canvas');thumbFrame(a,x.s,x.s.start);thumbFrame(b,x.s,x.s.end);tr.ondblclick=()=>{BD.sel=+tr.dataset.i;go('board')}});
}
const AV={kind:'all',q:'',n:60};
function renderArt(){
  const g=$('#artG');if(!g)return;
  if(!SH.def){g.innerHTML='<p class="hint">Pick a short first.</p>';return}
  if(ART.busy){g.innerHTML='<p class="hint">Looking through '+esc(SH.def.titleId)+' in 20 Titles, zips included…</p>';$('#artInfo').textContent='';return}
  if(!F.titlesOk){g.innerHTML='<p class="hint">Choose the Titles folder in Settings to see this short\'s art.</p>';return}
  const q=AV.q.toLowerCase(),list=ART.items.filter(i=>(AV.kind==='all'||i.kind===AV.kind)&&(!q||i.path.toLowerCase().includes(q)));
  $('#artInfo').textContent=ART.items.length?list.length+' of '+ART.items.length+' pictures':'';
  if(!ART.items.length){g.innerHTML='<p class="hint">No pictures in 20 Titles\\'+esc(SH.def.titleId)+' yet. When GPT\'s paintings land there (loose or in zips), they show up here. Name plates <b>…_plate.png</b> and cutouts <b>…_layer-name.png</b>, and the board sorts them.</p>';$('#artMore').hidden=true;return}
  const x=selShot(),cur=x&&x.s.painting;
  g.innerHTML=list.slice(0,AV.n).map((it,i)=>'<div class="ac'+(it.path===cur?' on':'')+'" data-p="'+esc(it.path)+'"><div class="th" data-zoom="1"><img alt="" loading="lazy"><span class="kb">'+it.kind+'</span></div><div class="meta"><span class="nm">'+esc(it.name)+'</span><span class="pt">'+esc(it.folder||'(the short\'s folder)')+'</span><div class="acts">'+(x?'<button data-use="1" title="Put this painting on the selected shot">Use for shot '+x.n+'</button>':'')+'<select data-kind="1" title="What this picture is"><option value="painting"'+(it.kind==='painting'?' selected':'')+'>Painting</option><option value="plate"'+(it.kind==='plate'?' selected':'')+'>Plate</option><option value="layer"'+(it.kind==='layer'?' selected':'')+'>Layer</option></select></div></div></div>').join('');
  $('#artMore').hidden=list.length<=AV.n;
  const io=new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;io.unobserve(e.target);const it=ART.byPath.get(e.target.dataset.p);thumbUrl(it).then(u=>{const im=e.target.querySelector('img');if(im&&u)im.src=u})}},{rootMargin:'400px'});
  g.querySelectorAll('.ac').forEach(c=>{io.observe(c);const it=ART.byPath.get(c.dataset.p);
    const u=c.querySelector('[data-use]');if(u)u.onclick=()=>{const x=selShot();if(x)setPainting(x.s,it.path).then(()=>{toast('Shot '+x.n+' is on '+it.name+'.',2200);go('board')})};
    c.querySelector('[data-kind]').onchange=e=>change(()=>{BD.doc.kinds=BD.doc.kinds||{};BD.doc.kinds[it.path]=e.target.value;it.kind=e.target.value},true);
    c.querySelector('[data-zoom]').onclick=async()=>{const d=document.createElement('div');d.className='lb';d.innerHTML='<img alt=""><span class="cap">'+esc(it.path)+'</span>';document.body.appendChild(d);d.onclick=()=>{d.remove();URL.revokeObjectURL(d.querySelector('img').src)};try{d.querySelector('img').src=URL.createObjectURL(await artBlob(it))}catch(e){}}});
}
