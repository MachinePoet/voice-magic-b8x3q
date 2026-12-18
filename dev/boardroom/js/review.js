/* ---------- stage 3: versions and approval, notes on shots, the Review page, the frames sheet, the animatic ---------- */
const STATUS={draft:'Draft','for-author':'For the author',approved:'Approved'};
const RV={msg:''};function rvOut(t){RV.msg=t;const o=$('#rvOut');if(o)o.textContent=t}
function verChip(){const c=$('#verChip');if(!c)return;if(!BD.doc){c.hidden=true;return}c.hidden=false;const s=BD.doc.status||'draft';c.className='chip'+(s==='approved'?' ok':s==='for-author'?' warn':'');c.textContent='v'+BD.ver+' · '+STATUS[s];c.title=s==='approved'&&BD.doc.approved?'Approved '+new Date(BD.doc.approved.at).toLocaleString():''}
function setStatus(s,note){
  HAND.done();if(!BD.doc)return;
  BD.undo.push(snap());BD.redo=[];(()=>{BD.doc.status=s;if(s==='approved')BD.doc.approved={at:new Date().toISOString(),note:(note||'').slice(0,600),version:BD.ver};else if(BD.doc.approved&&BD.doc.approved.version===BD.ver)BD.doc.approved=null;(BD.doc.history||(BD.doc.history=[])).push({version:BD.ver,status:s,at:new Date().toISOString()})})();touched(true);
  verChip();renderReview();
}
/* an approved board never changes: the first edit after approval starts the next version */
function bumpIfApproved(){if(!BD.doc||BD.doc.status!=='approved')return;const was=BD.ver;BD.ver++;BD.doc.version=BD.ver;BD.doc.status='draft';(BD.doc.history||(BD.doc.history=[])).push({version:BD.ver,status:'draft',at:new Date().toISOString(),from:was});BD.file='';
  setTimeout(()=>toast('v'+was+' is approved and stays as it was. Your change starts v'+BD.ver+'.',6000),50)}

/* notes: N speaks one, Shift+N types one; each is pinned to a shot and a moment */
const NT={rec:null};
function notesFor(id){return(BD.doc&&BD.doc.notes||[]).filter(n=>n.shot===id)}
/* x: the shot and at: the moment it was started on, which may not be the ones on screen any more */
function addNote(text,audio,x,at){if(!x)return;const n={id:uid(),shot:x.s.id,at:r3(at),text:(text||'').slice(0,800),audio:audio||null,by:'author',done:false,reply:'',replyBy:'',created:new Date().toISOString()};change(()=>{(BD.doc.notes||(BD.doc.notes=[])).push(n)},true);renderNotesInsp();renderReview();toast('Note on shot '+x.n+(text?': '+text.slice(0,60).replace(/[.!?]+$/,''):'')+'.',3000)}
function typeNote(){if(!BD.doc||$('#ntTa'))return;const x=selShot();if(!x)return;const on=SH.def,si=SH.si,at=PL.t;const was=PL.on;if(was)PL.stop();
  const o=document.createElement('div');o.className='modal';o.innerHTML='<div class="box"><h3>Note on shot '+x.n+' at '+fmt(PL.t)+'</h3><textarea id="ntTa" rows="4" style="width:100%;border:1px solid var(--line2);border-radius:10px;background:var(--panel);padding:10px;font:inherit;color:inherit" placeholder="What should change?"></textarea><div class="row"><button data-x="0">Cancel</button><button data-x="1" class="primary">Pin it</button></div></div>';document.body.appendChild(o);const ta=$('#ntTa');ta.focus();
  const done=ok=>{const v=ta.value.trim();if(ok&&v&&(BD.opening||!BD.doc||SH.def.id!==on.id||SH.si!==si))return toast('This note is for '+on.title+'. Open it again to pin it, or copy the words.',7000);o.remove();if(ok&&v)addNote(v,null,x,at)};o.querySelector('[data-x="1"]').onclick=()=>done(true);o.querySelector('[data-x="0"]').onclick=()=>done(false);ta.onkeydown=e=>{e.stopPropagation();if(e.key==='Enter'&&(e.ctrlKey||!e.shiftKey)){e.preventDefault();done(true)}if(e.key==='Escape')done(false)}}
async function voiceNote(){
  if(NT.rec){NT.rec.stop();return}if(!BD.doc)return;const x=selShot();if(!x)return;
  let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){toast('No microphone. Shift+N types a note instead.',5000);return}
  const chunks=[],mr=new MediaRecorder(stream),SR=window.SpeechRecognition||window.webkitSpeechRecognition;let words='',sr=null;
  if(SR){try{sr=new SR();sr.lang='en-US';sr.continuous=true;sr.interimResults=false;sr.onresult=e=>{for(let i=e.resultIndex;i<e.results.length;i++)if(e.results[i].isFinal)words+=e.results[i][0].transcript+' '};sr.start()}catch(e){sr=null}}
  NT.rec=mr;let pinned;NT.done=new Promise(r=>{pinned=r});const t0=PL.t;mr.ondataavailable=e=>chunks.push(e.data);
  const tm=setTimeout(()=>{try{mr.stop()}catch(e){}},30000);
  mr.onstop=async()=>{try{clearTimeout(tm);stream.getTracks().forEach(t=>t.stop());try{sr&&sr.stop()}catch(e){}NT.rec=null;$('#bNote').classList.remove('on');
    await new Promise(r=>setTimeout(r,500));const blob=new Blob(chunks,{type:mr.mimeType||'audio/webm'});let path=null;
    if(BD.dir||F.titlesOk){try{if(!BD.dir)BD.dir=await dirAt(F.titles,boardDirPath(SH.def),true);const name='note_'+new Date().toISOString().replace(/[:.]/g,'-').slice(0,19)+'.webm',d=await BD.dir.getDirectoryHandle('notes',{create:true}),fh=await d.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(blob);await w.close();path='notes/'+name}catch(e){}}
    addNote(words.trim(),path,x,t0)}finally{pinned()}}; // opening another title waits for this (openShortNow)
  mr.start();$('#bNote').classList.add('on');toast('Listening. Press N again to pin the note.',3000);
}
async function playNote(n){if(!n.audio||!BD.dir)return;try{const parts=n.audio.split('/'),d=await BD.dir.getDirectoryHandle(parts[0]),f=await(await d.getFileHandle(parts[1])).getFile(),a=new Audio(URL.createObjectURL(f));a.play()}catch(e){toast('Couldn\'t open that note\'s sound.')}}
function renderNotesInsp(){const el=$('#inspNotes');if(!el)return;const x=selShot();const ns=x?notesFor(x.s.id):[];
  el.innerHTML=ns.length?ns.map(n=>'<div class="nt'+(n.done?' done':'')+'"><span class="nt-at">'+fmt(n.at)+'</span><span class="nt-t">'+(n.text?esc(n.text):'<i>a spoken note</i>')+(n.reply?'<span class="nt-r">'+esc(n.replyBy||'reply')+': '+esc(n.reply)+'</span>':'')+'</span>'+(n.audio?'<button data-play="'+n.id+'">▶</button>':'')+'<label title="Done"><input type="checkbox" data-done="'+n.id+'"'+(n.done?' checked':'')+'></label></div>').join(''):'';
  el.querySelectorAll('[data-play]').forEach(b=>b.onclick=()=>playNote(BD.doc.notes.find(n=>n.id===b.dataset.play)));
  el.querySelectorAll('[data-done]').forEach(b=>b.onchange=()=>change(()=>{const n=BD.doc.notes.find(n=>n.id===b.dataset.done);if(n)n.done=b.checked},true))}

/* the Review page: the animatic big, the notes and the version's status beside it */
function renderReview(){
  if(curPage()!=='review'||!BD.doc){verChip();return}verChip();
  const s=BD.doc.status||'draft',ap=BD.doc.approved,T=timed(),ns=(BD.doc.notes||[]).slice().sort((a,b)=>a.at-b.at),open=ns.filter(n=>!n.done).length;
  $('#revSide').innerHTML='<div class="panel"><h2>Version '+BD.ver+': '+STATUS[s]+'</h2>'+
    (s==='approved'&&ap?'<p class="lede">Approved '+new Date(ap.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+(ap.note?': “'+esc(ap.note)+'”':'')+'. Any change starts v'+(BD.ver+1)+'.</p>':'<p class="lede">'+T.length+' shots, '+fmtLen(TM.end)+'. '+(open?open+' open note'+(open>1?'s':'')+'.':'No open notes.')+'</p>')+
    '<div class="row">'+(s==='draft'?'<button id="rvSend">Send to the author</button>':'')+(s!=='approved'?'<button id="rvApprove" class="primary" title="Only the author approves">Approve this board</button>':'')+(s!=='draft'?'<button id="rvDraft">Back to draft</button>':'')+'</div>'+
    '<div class="row" style="margin-top:12px"><button id="rvPdf">Frames sheet (PDF)</button><button id="rvMp4">Save the animatic</button>'+(s==='approved'?'<button id="rvHand" class="primary" title="Write the hand-off note for the Editor beside the approved board">Hand off to the Editor</button>':'')+'</div>'+(BD.doc.handoff&&BD.doc.handoff.version===BD.ver?'<p class="hint" style="margin:8px 0 0">Handed off '+new Date(BD.doc.handoff.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+'.</p>':'')+'<p class="hint" id="rvOut" style="margin:10px 0 0">'+esc(RV.msg)+'</p></div>'+
    '<div class="panel"><h2>Notes</h2><p class="hint" style="margin:0 0 10px">N speaks a note on the shot on screen, Shift+N types one. Whoever drafted the board answers each and ticks it done.</p>'+
    (ns.length?ns.map(n=>{const x=T.find(y=>y.s.id===n.shot);return'<div class="nt'+(n.done?' done':'')+'"><span class="nt-at">'+(x?'Shot '+x.n:'gone')+' · '+fmt(n.at)+'</span><span class="nt-t">'+(n.text?esc(n.text):'<i>a spoken note</i>')+(n.reply?'<span class="nt-r">'+esc(n.replyBy||'reply')+': '+esc(n.reply)+'</span>':'')+'</span>'+(n.audio?'<button data-play="'+n.id+'">▶</button>':'')+'<button data-go="'+n.id+'" title="Go there">Go</button><label title="Done"><input type="checkbox" data-done="'+n.id+'"'+(n.done?' checked':'')+'></label></div>'}).join(''):'<p class="hint">No notes yet.</p>')+'</div>';
  const b=id=>$('#'+id);if(b('rvSend'))b('rvSend').onclick=()=>{setStatus('for-author');toast('v'+BD.ver+' is with the author.',3000)};
  if(b('rvApprove'))b('rvApprove').onclick=async()=>{const still=onThis(),o=open?await ask('Approve with notes open?',open+' note'+(open>1?'s are':' is')+' still open. Approve v'+BD.ver+' anyway?','Approve'):true;if(o&&still()){setStatus('approved');toast('v'+BD.ver+' approved. It\'s locked: a change starts v'+(BD.ver+1)+'.',6000)}};
  if(b('rvDraft'))b('rvDraft').onclick=()=>setStatus('draft');
  b('rvPdf').onclick=framesPdf;b('rvMp4').onclick=saveAnimatic;if(b('rvHand'))b('rvHand').onclick=handOff;
  $$('#revSide [data-play]').forEach(q=>q.onclick=()=>playNote(BD.doc.notes.find(n=>n.id===q.dataset.play)));
  $$('#revSide [data-go]').forEach(q=>q.onclick=()=>{const n=BD.doc.notes.find(n=>n.id===q.dataset.go),T2=timed(),i=T2.findIndex(y=>y.s.id===n.shot);if(i>=0)BD.sel=i;PL.seek(n.at);drawReview()});
  $$('#revSide [data-done]').forEach(q=>q.onchange=()=>change(()=>{const n=BD.doc.notes.find(n=>n.id===q.dataset.done);if(n)n.done=q.checked},true));
  drawReview();
}
function drawReview(){const cv=$('#revCv');if(cv&&curPage()==='review')CAM.draw(cv)}

/* the frames sheet: one row per shot, start and end frames, the move, the word, the length */
async function framesPdf(){
  const T=frozen();if(!T.length)return false;const still=onThis(),def=SH.def,ver=BD.ver,moved=()=>{if(still())return false;rvOut(MOVED);return true};rvOut('Drawing the frames sheet…');
  const paths=new Set();for(const x of T){if(x.s.painting)paths.add(x.s.painting)}ART.hold=true; // all of them at once, however many there are
  try{for(const p of paths)await picBitmap(p);if(moved())return false;
  const PW=1240,PH=1754,rows=4,rh=(PH-180)/rows,pages=[];
  for(let p0=0;p0<T.length;p0+=rows){const c=new OffscreenCanvas(PW,PH),g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,PW,PH);g.fillStyle='#111';g.font='700 30px Archivo,Arial';g.fillText(SH.def.title+' · board v'+BD.ver+' · '+STATUS[BD.doc.status||'draft'],60,80);g.font='18px Archivo,Arial';g.fillStyle='#666';g.fillText(T.length+' shots · '+fmtLen(TM.end)+' · 1080 × 1920, 24 fps · '+(TM.src==='booth'?'timed to the Voice Magic read':TM.src==='file'?'timed to '+TM.readName:'timing estimated')+' · page '+(pages.length+1)+' of '+Math.ceil(T.length/rows),60,112);
    for(let r=0;r<rows&&p0+r<T.length;r++){const x=T[p0+r],y=150+r*rh,th=rh-40,tw=th*AR;g.strokeStyle='#ddd';g.beginPath();g.moveTo(60,y-10);g.lineTo(PW-60,y-10);g.stroke();
      g.fillStyle='#111';g.font='800 44px Archivo,Arial';g.fillText(String(x.n),60,y+44);
      const bm=x.s.painting?ART.ready.get(x.s.painting):null;[[x.s.start,'#178a3d','start'],[x.s.end,'#d4002a','end']].forEach(([f,col,lab],k)=>{const X=130+k*(tw+24);g.fillStyle='#eee';g.fillRect(X,y,tw,th);if(bm&&f)g.drawImage(bm,f.x,f.y,f.w,f.h,X,y,tw,th);g.strokeStyle=col;g.lineWidth=4;g.strokeRect(X,y,tw,th);g.fillStyle=col;g.font='700 15px Archivo,Arial';g.fillText(lab,X+6,y+th+20)});
      const tx=130+2*(tw+24)+20,L=lineOf(x.s.cue.line),wrap=(t,mx,yy,lh)=>{const ws=String(t).split(/\s+/);let line='';for(const w of ws){const tt=line?line+' '+w:w;if(g.measureText(tt).width>mx&&line){g.fillText(line,tx,yy);yy+=lh;line=w}else line=tt}if(line){g.fillText(line,tx,yy);yy+=lh}return yy};
      let yy=y+30;g.fillStyle='#111';g.font='700 24px Archivo,Arial';yy=wrap(shotName(x.s)+' · '+((EASES.find(e=>e[0]===(x.s.ease||'smooth'))||[])[1]||''),PW-60-tx,yy,30);
      g.font='18px Archivo,Arial';g.fillStyle='#444';yy=wrap(fmt(x.at)+' → '+fmt(x.end)+' · '+fmtLen(x.len),PW-60-tx,yy+4,24);
      g.fillStyle='#111';yy=wrap('Starts on '+cueLabel(x.s.cue)+(L?': “'+L.text+'”':''),PW-60-tx,yy+8,24);
      g.fillStyle='#666';g.font='15px Archivo,Arial';yy=wrap((x.s.painting||'no painting')+(x.s.layers&&x.s.layers.length?' · plate and '+x.s.layers.length+' layer'+(x.s.layers.length>1?'s':''):''),PW-60-tx,yy+8,20);
      if(x.s.note){g.fillStyle='#8a5a00';g.font='italic 17px Archivo,Arial';yy=wrap('Note: '+x.s.note,PW-60-tx,yy+8,22)}
      const ns=notesFor(x.s.id).filter(n=>!n.done);if(ns.length){g.fillStyle='#b45f00';g.font='17px Archivo,Arial';wrap(ns.length+' open note'+(ns.length>1?'s':'')+': '+ns.map(n=>n.text||'spoken').join(' / '),PW-60-tx,yy+8,22)}}
    pages.push(await c.convertToBlob({type:'image/jpeg',quality:0.86}));if(moved())return false}
  const pdf=await jpegsToPdf(pages,595.28,841.89),name=def.titleId+'_board_v'+ver+'_frames.pdf';if(moved())return false;
  const where=await saveOut(name,pdf,def);rvOut('Saved '+name+where+'.');return where===INFOLDER;
  }finally{ART.hold=false}
}
/* the shots as they are now: what's being drawn doesn't change under the pen */
function frozen(){return timed().map(x=>({...x,s:JSON.parse(JSON.stringify(x.s))}))}
const INFOLDER=' in the board folder';
async function jpegsToPdf(blobs,w,h){
  const enc=new TextEncoder(),parts=[],offs=[];let len=0;const push=x=>{const b=typeof x==='string'?enc.encode(x):x;parts.push(b);len+=b.length};
  const obj=(n,body)=>{offs[n]=len;push(n+' 0 obj\n');for(const b of [].concat(body))push(b);push('\nendobj\n')};
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');const N=blobs.length,kids=[];for(let i=0;i<N;i++)kids.push((3+i*3)+' 0 R');
  obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Kids ['+kids.join(' ')+'] /Count '+N+' >>');
  for(let i=0;i<N;i++){const jb=new Uint8Array(await blobs[i].arrayBuffer()),bm=await createImageBitmap(blobs[i]),pn=3+i*3,cn=pn+1,im=pn+2,cs='q '+w+' 0 0 '+h+' 0 0 cm /Im0 Do Q';
    obj(pn,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+w+' '+h+'] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+cn+' 0 R >>');
    obj(cn,['<< /Length '+cs.length+' >>\nstream\n',cs,'\nendstream']);
    obj(im,['<< /Type /XObject /Subtype /Image /Width '+bm.width+' /Height '+bm.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jb.length+' >>\nstream\n',jb,'\nendstream'])}
  const total=2+N*3,xref=len;let x='xref\n0 '+(total+1)+'\n0000000000 65535 f \n';for(let i=1;i<=total;i++)x+=String(offs[i]).padStart(10,'0')+' 00000 n \n';push(x+'trailer\n<< /Size '+(total+1)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
  return new Blob(parts,{type:'application/pdf'});
}
/* saves beside def's board, or to Downloads when Drive won't take it. Says which */
async function saveOut(name,blob,def){
  if(F.titlesOk){try{const d=await dirAt(F.titles,boardDirPath(def),true),fh=await d.getFileHandle(name,{create:true}),w=await fh.createWritable();await w.write(blob);await w.close();return INFOLDER}catch(e){}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);return' to Downloads: Drive wouldn\'t take it'
}

/* the animatic as a video: 1080 x 1920, 24 fps, H.264, with the read; rendered frame by frame, not in real time */
async function saveAnimatic(){
  const T=frozen();if(!T.length)return false;const still=onThis(),def=SH.def,ver=BD.ver,caps=BD.doc.captions,end=TM.end,buf=TM.buf,out={set textContent(v){rvOut(v)}};
  if(!window.VideoEncoder){out.textContent='This browser can\'t make video. Use Chrome or Edge.';return false}
  out.textContent='Getting ready…';let MP;
  try{MP=await import('https://cdn.jsdelivr.net/npm/mp4-muxer@5.1.3/build/mp4-muxer.mjs')}catch(e){out.textContent='Couldn\'t load the video writer (needs the internet once).';return false}
  const fps=OUT.fps,W=OUT.w,H=OUT.h,N=Math.ceil(end*fps);
  // every picture the board uses, loaded and held for the render
  const need=new Set();for(const x of T){if(x.s.painting)need.add(x.s.painting);if(x.s.plate)need.add(x.s.plate);for(const l of x.s.layers||[])need.add(l.file)}
  ART.hold=true;try{for(const p of need){if(!still()){out.textContent=MOVED;return false}const b=await picBitmap(p);if(b)ART.ready.set(p,b)}
  let vcodec='avc1.640028';for(const c of ['avc1.640028','avc1.4d0028','avc1.42e028']){try{if((await VideoEncoder.isConfigSupported({codec:c,width:W,height:H,bitrate:8e6,framerate:fps})).supported){vcodec=c;break}}catch(e){}}
  let acodec=null,aBuf=null;
  if(buf){for(const [c,m] of [['mp4a.40.2','aac'],['opus','opus']]){try{if(window.AudioEncoder&&(await AudioEncoder.isConfigSupported({codec:c,sampleRate:48000,numberOfChannels:2,bitrate:160000})).supported){acodec=[c,m];break}}catch(e){}}
    if(acodec){const oc=new OfflineAudioContext(2,Math.ceil(end*48000),48000),src=oc.createBufferSource();src.buffer=buf;src.connect(oc.destination);src.start(0);aBuf=await oc.startRendering()}}
  const target=new MP.ArrayBufferTarget(),mux=new MP.Muxer({target,video:{codec:'avc',width:W,height:H,frameRate:fps},audio:acodec?{codec:acodec[1],sampleRate:48000,numberOfChannels:2}:undefined,fastStart:'in-memory',firstTimestampBehavior:'offset'});
  let err=null;const ve=new VideoEncoder({output:(ch,meta)=>mux.addVideoChunk(ch,meta),error:e=>err=e});ve.configure({codec:vcodec,width:W,height:H,bitrate:8e6,framerate:fps,avc:{format:'avc'}});
  const cv=new OffscreenCanvas(W,H),g=cv.getContext('2d'),noop=()=>{};
  for(let i=0;i<N;i++){if(err)break;if(!still()){ve.close();out.textContent=MOVED;return false}const t=i/fps,x=T.find(y=>t>=y.at&&t<y.end)||T[T.length-1];g.fillStyle='#000';g.fillRect(0,0,W,H);drawShot(g,W,H,x,t,noop);if(caps)CAM.caption(g,W,H,t);
    const fr=new VideoFrame(cv,{timestamp:Math.round(i*1e6/fps),duration:Math.round(1e6/fps)});ve.encode(fr,{keyFrame:i%(fps*2)===0});fr.close();
    if(ve.encodeQueueSize>8)await new Promise(r=>setTimeout(r,5));if(i%12===0){out.textContent='Drawing frame '+(i+1)+' of '+N+'…';await new Promise(r=>setTimeout(r,0))}}
  await ve.flush();ve.close();
  if(acodec&&aBuf&&!err){const ae=new AudioEncoder({output:(ch,meta)=>mux.addAudioChunk(ch,meta),error:e=>err=e});ae.configure({codec:acodec[0],sampleRate:48000,numberOfChannels:2,bitrate:160000});
    const L=aBuf.getChannelData(0),R=aBuf.getChannelData(1),n=L.length,step=1024;for(let i=0;i<n;i+=step){const m=Math.min(step,n-i),d=new Float32Array(m*2);d.set(L.subarray(i,i+m),0);d.set(R.subarray(i,i+m),m);const ad=new AudioData({format:'f32-planar',sampleRate:48000,numberOfFrames:m,numberOfChannels:2,timestamp:Math.round(i*1e6/48000),data:d});ae.encode(ad);ad.close()}
    await ae.flush();ae.close()}
  if(err){out.textContent='The video didn\'t finish: '+(err.message||err);return false}if(!still()){out.textContent=MOVED;return false}
  mux.finalize();const name=def.titleId+'_board_v'+ver+'_animatic.mp4',blob=new Blob([target.buffer],{type:'video/mp4'});
  const where=await saveOut(name,blob,def);if(still())stamp(()=>{BD.doc.animatic={file:name,version:ver,at:new Date().toISOString(),seconds:r3(end)}});
  out.textContent='Saved '+name+' ('+(blob.size/1048576).toFixed(1)+' MB, '+fmt(end)+(acodec?', with the read':', no sound')+')'+where+'.';return where===INFOLDER;
  }catch(e){out.textContent='The video didn\'t finish: '+(e.message||e);return false}finally{ART.hold=false}
}

/* the hand-off: the approved board, its frames sheet and animatic, and a note telling the Editor how to build from it */
async function handOff(){
  if(!BD.doc||BD.doc.status!=='approved')return toast('Only an approved board is handed off.');
  if(!F.titlesOk)return toast('Choose the Titles folder in Settings first.');
  const still=onThis(),def=SH.def,v=BD.ver,base=def.titleId+'_board_v'+v;
  await saveBoard();if(!still())return;if(BD.dirty)return toast('The board isn\'t saved in the folder yet, so it can\'t be handed off.',6000);
  // both are always made again: ones from before his last change carry the same name
  const made=await framesPdf()&&await saveAnimatic();if(!still())return rvOut('Not handed off: you opened another title.');
  if(!made)return rvOut('Not handed off. '+RV.msg);
  const T=timed(),ap=BD.doc.approved||{},open=(BD.doc.notes||[]).filter(n=>!n.done),L=[];
  L.push('# '+SH.def.title+': board v'+v+' for the Editor','',new Date().toLocaleString([],{dateStyle:'medium',timeStyle:'short'})+', from Eye Magic.','');
  L.push('The author approved this board'+(ap.at?' on '+new Date(ap.at).toLocaleString([],{dateStyle:'medium',timeStyle:'short'}):'')+(ap.note?': “'+ap.note+'”':'')+'. Build the cut from it.','');
  L.push('## Files','','- **'+base+'.board.json**: the board as data. Every shot\'s painting, plate and layers, its start and end frame in the painting\'s pixels, ease, depth and the word it starts on. BOARD-GUIDE.md explains every field and the camera maths.','- **'+base+'_animatic.mp4**: the approved camera, 1080 × 1920 at 24 fps, with the read. Match it.','- **'+base+'_frames.pdf**: one row per shot, start and end frames.','');
  L.push('## Timing','',TM.picture?'Picture leads: every shot starts at its time on the picture (cue.t), and each line has its place (place). A new read never moves a shot; a line whose read misses its place is listed under lines with misses.':TM.src==='booth'?'Timed to the Voice Magic read: '+readPath(SH.si)+' in Recordings\\raw. When the read changes, open the board in Eye Magic and every shot follows its word; re-export, or compute the times from each shot\'s cue against the new word timing.':TM.src==='file'?'Timed to '+TM.readName+' in the short\'s folder.':'Timed by estimate from the script: there was no read yet. Re-time to the read when it arrives.','',T.length+' shots, '+fmtLen(TM.end)+'.','');
  L.push('## Shots','');for(const x of T)L.push('- **'+x.n+'** · '+fmt(x.at)+' · '+fmtLen(x.len)+' · '+shotName(x.s)+' · starts on '+cueLabel(x.s.cue)+(x.s.layers&&x.s.layers.length?' · plate and '+x.s.layers.length+' layer'+(x.s.layers.length>1?'s':''):'')+(x.s.note?' · note: '+x.s.note:''));
  L.push('');if(open.length){L.push('## Open notes','');for(const n of open){const x=T.find(y=>y.s.id===n.shot);L.push('- Shot '+(x?x.n:'?')+' at '+fmt(n.at)+': '+(n.text||'spoken note '+(n.audio||'')))}L.push('')}
  L.push('The board is the camera guide. Build the real moves from it and improve on them where the picture asks for it; send anything that changes the board back through the Hub.');
  if(await saveOut('HANDOFF-board_v'+v+'.md',new Blob([L.join('\n')+'\n'],{type:'text/markdown'}),def)!==INFOLDER)return rvOut('Not handed off: Drive wouldn\'t take the note for the Editor, so it went to Downloads.');
  if(still())stamp(()=>{BD.doc.handoff={version:v,at:new Date().toISOString()}});renderReview();
  rvOut('Handed off: HANDOFF-board_v'+v+'.md is in the board folder with the board, its frames sheet and its animatic. The Hub tells the Editor.');
}
