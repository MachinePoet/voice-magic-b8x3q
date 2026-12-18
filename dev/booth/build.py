import sys
src=open('src/index.html',encoding='utf-8').read().split('\n')
head='\n'.join(src[0:8]); headtail='\n'.join(src[419:424]); markup='\n'.join(src[600:659]); data=src[660]
css=open('new/style.css',encoding='utf-8').read(); body=open('new/body.html',encoding='utf-8').read()
app=open('src/app.js',encoding='utf-8').read(); mix=open('new/opening.js',encoding='utf-8').read()+'\n'+open('new/steady.js',encoding='utf-8').read()+'\n'+open('new/cuts.js',encoding='utf-8').read()+'\n'+open('new/scenes.js',encoding='utf-8').read()+'\n'+open('new/safety.js',encoding='utf-8').read()+'\n'+open('new/mix.js',encoding='utf-8').read()+'\n'+open('new/merge.js',encoding='utf-8').read()+'\n'+open('new/cast.js',encoding='utf-8').read()+'\n'+open('new/company.js',encoding='utf-8').read()+'\n'+open('new/health.js',encoding='utf-8').read()+'\n'+open('new/shorts.js',encoding='utf-8').read()+'\n'+open('new/picture.js',encoding='utf-8').read()+'\n'+open('new/topicture.js',encoding='utf-8').read()+'\n'+open('new/extras.js',encoding='utf-8').read()+'\n'+open('new/keys.js',encoding='utf-8').read()+'\n'+open('new/deliver.js',encoding='utf-8').read()+'\n'+open('new/lazarus.js',encoding='utf-8').read()
pages='''<h4>Where things are</h4>
<ul>
<li><b>Record</b>: the script, line by line. Click a line, press R.</li>
<li><b>Tracks</b>: the multitrack and every take. Split, use or drop clips, overdub.</li>
<li><b>Mix</b>: the space between lines, then effects, ambience and music on their own lanes, and the finished mix.</li>
<li><b>Listen</b>: play the whole story, set the spacing, flag retakes.</li>
<li><b>Casting</b>: a card per role with candidates, samples, scores and notes; Cast puts a voice into the booth. <b>Voices</b>: the cast and ElevenLabs conversion. <b>Sounds</b>: the shared sound library.</li>
<li><b>Export</b>: stems for this scene. <b>Settings</b>: mic, headphones, sound check and folders.</li>
</ul>
<h4>Recording</h4>'''
def R(a,b):
    global markup
    assert a in markup,a; markup=markup.replace(a,b,1)
R('<h3 id="hT">How the booth works</h3>\n<ol>','<h3 id="hT">How the booth works</h3>\n'+pages+'\n<ol>')
for a,b in [('press <b>Save to folder…</b> at the top and pick a folder once.','go to <b>Settings</b>, Recordings folder, and pick a folder once.'),
            ('<li><b>Sound check</b> (Mic panel)','<li><b>Sound check</b> (Settings)'),
            ('In the Mic panel, set <b>Play through</b>','In Settings, set <b>Play through</b>'),
            ('<li><b>Converting</b> (Cast &amp; voices)','<li><b>Converting</b> (Voices page)'),
            ('<li><b>My voice / Converted</b>, above the tracks,','<li><b>My voice / Converted</b>, on Tracks,'),
            ('<li><b>Listen</b> tab:','<li><b>Listen</b> page:'),
            ('<h4>New in this version</h4>','<h4>More</h4>'),
            ('Takes, on the right, lists them all.','Takes, on the Tracks page, lists them all.'),
            ('<li><b>Overdub at the playhead.</b> For timing work in Mix:','<li><b>Overdub at the playhead.</b> For timing work on Tracks:')]: R(a,b)
mixhelp='''<li><b>Cut into lines.</b> Read a scene straight through, then press ✂ Cut into lines on Mix (or on the read in Takes). Every line becomes its own piece, cut at your breaths, where you said it, and the clicks between lines drop out. The read stays whole in Takes.</li>
<li><b>Mix.</b> Line timing lists every recorded line with the join to the next: ▶ Join plays across it, ← → widen or tighten it, and every line after moves with it. Drag sounds from the right onto the Effects, Ambience or Music lane; each one stays tied to the line before it. Music and ambience dip under speech. Export the mix writes a stereo WAV, a stem per lane and a mix sheet.</li>
<li><b>Claude and GPT can work on the mix.</b> Each scene's plan is a small file in your recordings folder (title folder, mix, scene-01.mix.json). When they change it, the booth picks it up in a few seconds and tells you; Undo takes it back. BOOTH-GUIDE.md in the folder explains it to them.</li>
'''
R('<h4>More</h4>\n<ul>\n','<h4>More</h4>\n<ul>\n'+mixhelp)
B='/* ---------- boot ---------- */'; assert app.count(B)==1
test=len(sys.argv)>1
inj="window.__T={cueAt:(...a)=>cueAt(...a),convPlan:(...a)=>convPlan(...a),ask:(...a)=>ask(...a),keepFor:(...a)=>keepFor(...a),picks:()=>PICKS.length,tidySpan:(...a)=>tidySpan(...a),readVoice:(...a)=>readVoice(...a),markSpan:(...a)=>markSpan(...a),lineTakeList:(...a)=>lineTakeList(...a),findShots:(...a)=>findShots(...a),XI,jobOn,UNSAVED,keepClip:(...a)=>keepClip(...a),tpPlace:(...a)=>tpPlace(...a),cutReads:(...a)=>cutReads(...a),readCuts:(...a)=>readCuts(...a),marksOf:(...a)=>marksOf(...a),cutMarks:(...a)=>cutMarks(...a),lineAudio:(...a)=>lineAudio(...a),mixEnd:(...a)=>mixEnd(...a),PIC,picLoad,tpTidy,healthCheck,sceneOf,DATA,HEALTH,parseScript,repairScene,applyScriptText,bestMic,isBtDev,prefs,XS,xsScan,markDirty,company,coAdd,coFind,coCredits,coWrite,coPull,coRender,allVoices,tpPlace,tpScan,roomBuf,dlgItems,buildMix,prepareMix,mixOf,onsetOf,voiceEndOf,tpTidy,S,T,A,FS,LIB,MX,DB,addTake,sc,st,scenes,openScene:i=>openScene(i),go,exportMix,planObj:(...a)=>planObj(...a),applyPlan:(...a)=>applyPlan(...a),writePlan,pullPlan,dlgItems,mixOf,cueAt,setFS:(w,r)=>{fsWrite=w;fsReadFile=r},fsUi:()=>fsUi(),markDirty,uid,storyDef,lzWriteRead:(...a)=>lzWriteRead(...a),lzUrl:()=>lzUrl(),xsScan:(...a)=>xsScan(...a),picOf:(...a)=>picOf(...a),TP,tpGo:(...a)=>tpGo(...a),tpScan:(...a)=>tpScan(...a),castOf:(...a)=>castOf(...a),findWords:(...a)=>findWords(...a),trState:(...a)=>trState(...a),pullProposal:(...a)=>pullProposal(...a),notesOf:(...a)=>notesOf(...a),get CK(){return CK}};\n" if test else ''
app=app.replace(B,mix+'\n'+inj+B,1)
a='showLatency();requestAnimationFrame(tick);v7Init();v10Init();'; assert app.count(a)==1; app=app.replace(a,a+'shellInit();shortsInit();translateInit();pictureInit();tpInit();extrasInit();keysInit();deliverInit();lazarusInit();freshInit();',1)
a='const ok=DB.ok;'; assert app.count(a)==1; app=app.replace(a,a+'if(ok)await xsBoot();',1)
headtail=headtail.replace('<meta name="theme-color" content="#111214">','<meta name="theme-color" content="#16171a">')
out=head+'\n<style>\n'+css+'\n</style>\n'+headtail+'\n</head>\n'+body.rstrip()+'\n'+markup+'\n'+data+'\n'+app.rstrip()+'\n</body>\n</html>\n'
import hashlib
bid=hashlib.sha1(out.encode('utf-8')).hexdigest()[:12]
out=out.replace('<script>','<script>window.__LVM_BUILD=\''+bid+'\';',1)
open('test/index.html' if test else 'out/index.html','w',encoding='utf-8').write(out); print(len(out),bid)
