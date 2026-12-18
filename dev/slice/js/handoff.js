/* ---------- the hand-off to DaVinci Resolve (and Premiere, Final Cut, Avid) for long form ----------
   No timeline format carries Slice's camera moves, lettering or effects, so each shot is rendered as it looks,
   with half a second of handles held at each end, and the timelines point at those files:
   OpenTimelineIO (.otio), Final Cut XML (.fcpxml, Resolve reads it) and a CMX 3600 EDL as a cross-check. */
const HANDLE=12; // frames of handle each side
const fr=t=>Math.round(t*24),tc=f=>{const ff=((f%24)+24)%24,s=Math.floor(f/24),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return pad2(h)+':'+pad2(m)+':'+pad2(s%60)+':'+pad2(ff)};
const RT=v=>({OTIO_SCHEMA:'RationalTime.1',rate:24,value:v}),TR=(a,d)=>({OTIO_SCHEMA:'TimeRange.1',start_time:RT(a),duration:RT(d)});
const xesc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function driveRoot(){return(LS.get('driveRoot','G:/My Drive/Machine Poet/20 Titles')||'').replace(/\\/g,'/').replace(/\/$/,'')}
const fileUrl=p=>'file:///'+encodeURI(p.replace(/^\/+/,'')).replace(/#/g,'%23');
function handoffPlan(){const d=CUT.doc,T=T_(),id=cutStem();
  return T.map(x=>{const a=fr(x.at),b=fr(x.end);return{x,n:x.n,a,b,dur:b-a,file:id+'_s'+pad2(x.n)+'_'+x.s.id.replace(/[^a-z0-9]/gi,'').slice(0,12)+'.mp4',name:'Shot '+x.n+(x.s.name?' · '+x.s.name:'')}})}
function otioDoc(plan,dirRel){const d=CUT.doc,total=fr(cutEnd());
  const clips=plan.map(p=>({OTIO_SCHEMA:'Clip.1',name:p.name,source_range:TR(HANDLE,p.dur),media_reference:{OTIO_SCHEMA:'ExternalReference.1',target_url:'shots/'+p.file,available_range:TR(0,p.dur+2*HANDLE),metadata:{}},effects:[],markers:[],metadata:{lazarus:{shot:p.x.s.id,cue:p.x.s.cue,painting:p.x.s.painting,move:moveName(p.x.s),trans:p.x.s.trans}}}));
  const audio=[];if(SND.buf&&!SND.scratch){const s=fr(SND.startsAt);if(s>0)audio.push({OTIO_SCHEMA:'Gap.1',name:'',source_range:TR(0,s),effects:[],markers:[],metadata:{}});
    audio.push({OTIO_SCHEMA:'Clip.1',name:SND.name,source_range:TR(Math.max(0,-s),Math.min(total-Math.max(0,s),fr(SND.buf.duration)-Math.max(0,-s))),media_reference:{OTIO_SCHEMA:'ExternalReference.1',target_url:'../../'+SND.file,available_range:TR(0,fr(SND.buf.duration)),metadata:{}},effects:[],markers:[],metadata:{}})}
  const markers=(d.notes||[]).map(n=>({OTIO_SCHEMA:'Marker.2',name:(n.text||'note').slice(0,60),marked_range:TR(fr(n.at),0),color:n.done?'GREEN':'RED',comment:n.text||'',metadata:{}}));
  return{OTIO_SCHEMA:'Timeline.1',name:d.short+' cut v'+CUT.ver,global_start_time:RT(0),metadata:{lazarus:{format:'lazarus-cut/1',titleId:d.titleId,version:CUT.ver,size:'1080x1920',fps:24,handles:HANDLE}},
    tracks:{OTIO_SCHEMA:'Stack.1',name:'tracks',source_range:null,effects:[],markers,metadata:{},children:[
      {OTIO_SCHEMA:'Track.1',name:'V1',kind:'Video',source_range:null,effects:[],markers:[],metadata:{},children:clips},
      {OTIO_SCHEMA:'Track.1',name:'A1',kind:'Audio',source_range:null,effects:[],markers:[],metadata:{},children:audio}]}}}
function fcpxmlDoc(plan,absDir){const d=CUT.doc,total=fr(cutEnd()),F=n=>n+'/24s';let res='<format id="r1" name="FFVideoFormat1080x1920p24" frameDuration="1/24s" width="1080" height="1920"/>\n',spine='';
  plan.forEach((p,i)=>{res+='    <asset id="a'+(i+1)+'" name="'+xesc(p.file)+'" start="0s" duration="'+F(p.dur+2*HANDLE)+'" hasVideo="1" format="r1"><media-rep kind="original-media" src="'+xesc(fileUrl(absDir+'/shots/'+p.file))+'"/></asset>\n'});
  let audio='';if(SND.buf&&!SND.scratch){const s=fr(SND.startsAt),dur=fr(SND.buf.duration);res+='    <asset id="am" name="'+xesc(SND.name)+'" start="0s" duration="'+F(dur)+'" hasAudio="1" audioSources="1" audioChannels="2" audioRate="48000"><media-rep kind="original-media" src="'+xesc(fileUrl(driveRoot()+'/'+d.titleId+'/'+SND.file))+'"/></asset>\n';
    audio='<asset-clip ref="am" lane="-1" name="Mix" offset="'+F(HANDLE+Math.max(0,s))+'" start="'+F(Math.max(0,-s))+'" duration="'+F(Math.min(total-Math.max(0,s),dur-Math.max(0,-s)))+'"/>'}
  plan.forEach((p,i)=>{spine+='          <asset-clip ref="a'+(i+1)+'" name="'+xesc(p.name)+'" offset="'+F(p.a)+'" start="'+F(HANDLE)+'" duration="'+F(p.dur)+'" format="r1">'+(i===0?audio:'')+'</asset-clip>\n'});
  const marks=(d.notes||[]).map(n=>'<marker start="'+F(fr(n.at))+'" duration="1/24s" value="'+xesc((n.text||'note').slice(0,80))+'"/>').join('');
  return'<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE fcpxml>\n<fcpxml version="1.10">\n  <resources>\n    '+res+'  </resources>\n  <library>\n    <event name="'+xesc(d.short)+'">\n      <project name="'+xesc(d.short+' cut v'+CUT.ver)+'">\n        <sequence format="r1" duration="'+F(total)+'" tcStart="0s" tcFormat="NDF" audioLayout="stereo" audioRate="48k">\n          <spine>\n'+spine+'          </spine>\n        </sequence>\n      </project>\n    </event>\n  </library>\n</fcpxml>\n'+(marks?'<!-- notes: '+xesc(marks)+' -->\n':'')}
function edlDoc(plan){const d=CUT.doc;let s='TITLE: '+d.short.toUpperCase().slice(0,60)+' CUT V'+CUT.ver+'\nFCM: NON-DROP FRAME\n\n';
  plan.forEach((p,i)=>{s+=String(i+1).padStart(3,'0')+'  AX       V     C        '+tc(HANDLE)+' '+tc(HANDLE+p.dur)+' '+tc(p.a)+' '+tc(p.b)+'\n* FROM CLIP NAME: '+p.file+'\n\n'});return s}
async function handOffLong(progress){if(REND.on)return;const d=CUT.doc;if(!d||!T_().length)return toast('Nothing to hand off yet.');if(!F.titlesOk)return progress('Choose the Titles folder first: the hand-off is a folder of files.',true);
  REND.on=true;REND.stop=false;stopPlay();document.body.classList.add('rendering');const still=onThis(),moved=()=>{if(!still())throw new Error('moved')};
  try{progress('Getting ready…');await mediabunny();const miss=await allPictures();await fontsReady();moved();
    if(!CUT.dir)CUT.dir=await dirAt(F.titles,cutDirPath(SH.def),true);const name='handoff'+(SH.si?'_s'+pad2(SH.si+1):'')+'_v'+CUT.ver,hd=await CUT.dir.getDirectoryHandle(name,{create:true}),sd=await hd.getDirectoryHandle('shots',{create:true});
    const plan=handoffPlan(),write=async(dir,n,data)=>{const fh=await dir.getFileHandle(n,{create:true}),w=await fh.createWritable();await w.write(data);await w.close()};
    for(const p of plan){const e=await encode({from:p.x.at-HANDLE/24,to:p.x.at+(p.dur+HANDLE)/24,shot:p.x.s.id,bitrate:24e6,audio:false,progress,label:'Shot '+p.n+' of '+plan.length,still});moved();await write(sd,p.file,e.blob)}
    moved();const absDir=driveRoot()+'/'+cutDirPath(SH.def)+'/'+name;
    await write(hd,cutStem()+'_cut_v'+CUT.ver+'.otio',JSON.stringify(otioDoc(plan),null,2));
    await write(hd,cutStem()+'_cut_v'+CUT.ver+'.fcpxml',fcpxmlDoc(plan,absDir));
    await write(hd,cutStem()+'_cut_v'+CUT.ver+'.edl',edlDoc(plan));
    await write(hd,'README.md','# '+d.short+': cut v'+CUT.ver+' for DaVinci Resolve\n\nMade by Eye Magic on '+new Date().toLocaleString()+'.\n\n- `shots/`: every shot rendered as it looks in the cut (camera, lettering, effects, captions), 1080 x 1920 at 24 fps, with '+HANDLE+' frames held at each end for trimming.\n- `'+cutStem()+'_cut_v'+CUT.ver+'.fcpxml`: open in Resolve with File > Import > Timeline. It points at the shots by their place in Drive ('+absDir+'); if Resolve can\'t find them, relink to the shots folder.\n- `'+cutStem()+'_cut_v'+CUT.ver+'.otio`: the same timeline as OpenTimelineIO, with paths relative to this folder.\n- `'+cutStem()+'_cut_v'+CUT.ver+'.edl`: a CMX 3600 EDL of the picture, to check the cut points against.\n- The sound is the Voice Magic mix, '+(SND.file||'none')+', starting at '+SND.startsAt+' s.\n\nThe camera moves are baked into the shots: no timeline format carries them.\n'+(miss.length?'\nMissing when rendered: '+miss.join(', ')+'\n':''));
    moved();cutStamp({file:name+'/',kind:'handoff',at:new Date().toISOString(),seconds:r3(cutEnd()),frames:plan.reduce((a,p)=>a+p.dur+2*HANDLE,0),bytes:0,shots:plan.length});
    progress('Handed off: '+plan.length+' shots, a .fcpxml, an .otio and an .edl in the cut folder\'s '+name+'. Resolve: File > Import > Timeline.');
  }catch(e){progress(e.message==='stopped'?'Stopped.':e.message==='moved'||!still()?MOVED:'The hand-off didn\'t finish: '+(e.message||e),true)}
  finally{REND.on=false;ART.hold=false;document.body.classList.remove('rendering')}}

/* caption files: SRT and WebVTT from the captions as they show, LRC from the read's lines */
function captionFiles(){const ch=capChunks(),c=CUT.doc.captions,T=t=>{const ms=Math.round(t*1000),h=Math.floor(ms/3600000),m=Math.floor(ms/60000)%60,s=Math.floor(ms/1000)%60;return pad2(h)+':'+pad2(m)+':'+pad2(s)+','+String(ms%1000).padStart(3,'0')};
  const txt=x=>x.ws.map(w=>c.upper?w.word.toUpperCase():w.word).join(' ');
  const srt=ch.map((x,i)=>(i+1)+'\n'+T(x.at)+' --> '+T(x.end)+'\n'+txt(x)+'\n').join('\n');
  const vtt='WEBVTT\n\n'+ch.map(x=>T(x.at).replace(',','.')+' --> '+T(x.end).replace(',','.')+'\n'+txt(x)+'\n').join('\n');
  const L=t=>{const cs=Math.round(t*100);return'['+pad2(Math.floor(cs/6000))+':'+pad2(Math.floor(cs/100)%60)+'.'+pad2(cs%100)+']'};
  const lrc='[ti:'+CUT.doc.short+']\n'+TM.lines.filter(l=>!l.sfx&&!l.note&&l.words.length).map(l=>L(l.words[0].at)+l.words.map(w=>'<'+L(w.at).slice(1,-1)+'>'+w.word).join(' ')).join('\n')+'\n';
  return{srt,vtt,lrc}}
async function saveCaptionFiles(){const f=captionFiles(),base=today()+'_'+cutStem()+'_cut-v'+CUT.ver;for(const [k,v] of Object.entries(f))await saveRender(base+'.'+k,new Blob([v],{type:'text/plain'}));toast('Saved the captions as '+base+'.srt, .vtt and .lrc in renders.',5000)}
