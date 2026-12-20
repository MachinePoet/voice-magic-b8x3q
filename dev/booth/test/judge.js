// Makes a test judge what it prints. Until Dec 15 2026, 20 of the gate's tests printed their results and never checked them,
// so they could only fail on a crash. Each of those now starts with require('./judge'), and what it must print is written below.
//   ok(...)    has to be true, or the gate blocks.
//   known(...) a bug that's been found and is waiting for the author's word. It never blocks; the gate lists it every time.
const path=require('path'),util=require('util');
const name=path.basename(require.main.filename).replace(/_test\.js$/,''),L=[],print=console.log.bind(console);let bad=0;
console.log=(...a)=>{L.push(a);print(...a)};
const ok=(what,cond)=>{print((cond?'ok   ':'FAIL ')+what);if(!cond)bad++},known=(what,cond)=>print((cond?'ok   ':'KNOWN ')+what);
const near=(a,b,t)=>typeof a==='number'&&Math.abs(a-b)<=t,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
/* g('label') is the first thing printed after that label; g('label',1) the second. j() reads it as JSON. at(n) is the nth print. */
const row=k=>L.find(a=>String(a[0])===k)||[],g=(k,i=0)=>row(k)[i+1],j=(k,i=0)=>{const v=g(k,i);try{return typeof v==='string'?JSON.parse(v):v}catch(e){return undefined}};
const at=n=>{try{return JSON.parse(L[n][0])}catch(e){return undefined}},has=(v,re)=>re.test(String(v==null?'':v));
const E={
anim(){const pic=j('picture:')||{};
  ok('nothing about an animatic before the board has one',g('no anim yet:')===false);
  ok('the newest animatic is offered, not the first',has(g('offer:'),/has an animatic \(v2\)/));
  ok('using it puts v2 on the scene, whole, from the top',has(pic.name,/_board_v2_animatic\.mp4$/)&&pic.dur===12&&pic.offset===0);
  ok('it says this is the latest',has(g('after:'),/latest animatic \(v2\)/));
  ok('a newer one is offered and not swapped in by itself',has(g('newer:'),/newer animatic is on the board: v3/)&&has(g('newer:'),/_board_v2_animatic/))},
cast(){const o=at(0)||{cast:[]},r=n=>o.cast.find(x=>x.role===n)||{candidates:[]},m=r('MARA');
  ok('casting Mara puts the voice in the booth',m.cast==='Camilla Montgomery'&&o.voices==='Camilla Montgomery');
  ok('her brief and the 4-star score are kept',m.brief==='A tired mother in her 40s.'&&m.candidates[0].score===4);
  ok('the voice ruled out is kept, marked out',m.candidates.length===2&&m.candidates[1].name==='Shirley Bree'&&m.candidates[1].out===true);
  ok('adding a candidate casts nobody',r('ALEXA').cast===null&&r('JONAH').cast===null&&r('JONAH').candidates.length===1);
  ok('nothing runs off the side on a phone',g('hscroll')===false)},
ex(){const s=j('shots')||[],n=j('notes')||[],c=j('check')||{w:[]},w=j('words')||[],p=row('plan has');
  ok('the cuts are found at 3 s and 7 s',same(s.map(x=>[x.start,x.end]),[[0,3],[3,7],[7,10]]));
  ok('a still per shot, a contact sheet and the list are saved',has(g('files'),/shot-01_.*shot-02_.*shot-03_.*contact-sheet\.jpg.*shots\.json/));
  ok('words land inside their own lines',has(g('wtoast'),/3 of 3 lines/)&&w.length===3&&w[0]==='The@1.05 bakery@1.25 opens@1.7'&&/^Nine@/.test(w[1])&&/here,@/.test(w[2])&&[[1,2.5],[3.2,4.7],[5.4,6.9]].every(([a,b],i)=>w[i].split(' ').every(x=>+x.split('@')[1]>=a&&+x.split('@')[1]<=b)));
  ok('the typed note is kept at the playhead',!!n[0]&&n[0][0]===0&&n[0][1]==='The beep should hit on "bakery".');
  ok('the spoken note is kept, with its sound',n.length===2&&n[1][0]===4&&has(n[1][2],/^mix\/notes\/.*\.webm$/)&&n[1][3]>0.5);
  ok('loud music over every line is called out',c.w.length===3&&c.w.every((t,i)=>t.startsWith('Line '+(i+1)+': the music sits'))&&has(c.file,/\.check\.json$/));
  ok('the plan file carries the shots and the notes',p[2]==='3 shots'&&p[3]==='2 notes'&&/picture.*lines.*cues.*notes.*check/.test(p[1]));
  const aw=j('away');ok('shots found while he is in another title go to the title the picture is in',aw&&aw.moved&&aw.right&&aw.n>=4)},
gpt(){const o=at(0)||{groups:[],cues:[]};
  ok('scripts in the works come first, in their order',o.groups[1]==='Shorts · in the works: Harbor · Note 112 | Bakery · Note 236');
  ok('the rest are listed and the README is not a story',o.groups[2]==='Shorts: Lamp Tree · Note 305 | Weathervane · Note 318'&&!/readme|made-up/i.test(o.groups.join()));
  ok('the script\'s voice line fills the cast',o.story==='Harbor'&&o.cast==='Lucy Guff');
  ok('a proposal\'s two sounds land on their lines',o.got===true&&same(o.cues,['amb:harbor-ambience:1','fx:brass-bell-ring:3']));
  ok('it\'s saved, he\'s told, and Undo is offered',o.planWritten===true&&/from gpt .*2 sounds\. Undo/.test(o.toast))},
guff(){const c=j('clips:')||[],cast=j('clips:',2)||{},mine=c.filter(x=>x[2]==='mine'),his=c.filter(x=>x[2]==='guff');
  ok('the session has his three lines, each with a guide',g('session')===3&&g('session',2)===3&&g('session',4)==='The bakery opens before the sun.');
  ok('each line carries the ones around it',(j('session',6)||{}).text==='The bakery opens before the sun.'&&(j('session',7)||{}).who==='CLERK');
  ok('his zip holds the list and every take, retake included',(String(g('return files')).match(/\.wav/g)||[]).length===4&&has(g('return files'),/return\.json/));
  ok('his kept takes come in on lines 1, 2 and 4',same(his.map(x=>[x[0],x[1]]),[[0,'on'],[1,'on'],[3,'on']])&&has(g('import toast:'),/Brought in 3/));
  ok('the earlier takes stay, muted, none deleted',mine.length===3&&mine.every(x=>x[1]==='muted'));
  ok('the role is his live voice, not translated',cast.voiceName==='Lucky Guff'&&cast.convert===false);
  ok('Progress counts him',has(g('progress after:'),/3 Lucky Guff/))},
ho(){const f=j('files:')||[],n=f.map(x=>x[0].split('/').pop()),end=re=>f.find(x=>re.test(x[0]));
  ok('the hand-off goes in the title\'s own sound folder',f.length>0&&f.every(x=>/^20 Titles\/they-have-no-interest-in-us\/sound\/[\d-]+_they-have-no-interest-in-us_s01_mix_v1\//.test(x[0])));
  ok('with the mix, the dialogue stem, the plan and the note for the Editor',!!end(/_mix_v1\.wav$/)&&!!end(/stem-dialogue_v1\.wav$/)&&!!end(/_mix_v1\.mix\.json$/)&&n.includes('HANDOFF.md'));
  ok('no file is empty, and the stem is as long as the mix',f.every(x=>x[1]>0)&&end(/_mix_v1\.wav$/)[1]===end(/stem-dialogue_v1\.wav$/)[1]);
  ok('he\'s told where it went',has(g('toast:'),/^Handed off: 20 Titles/))},
keys(){ok('? opens the keys',g('opened')===true);ok('Esc closes them',g('closed')===true);ok('the page he\'s on comes first',has(g('first group on record:'),/^Record/))},
lz(){const w=j('writes')||{},k=Object.keys(w).find(x=>/scene-01\.read\.wav$/.test(x));
  ok('the read is written beside the mix, as long as the read plus its tail',!!k&&w[k]===44+Math.ceil((2.5+0.5)*48000)*2);
  ok('the picture link opens Eye Magic on the Board',has(g('board link'),/^eye\/.*#board$/))},
pic(){const a=at(0)||{},b=at(1)||{};
  ok('the cut is on the scene, whole, from the top',!!a.pic&&a.pic.name==='cut-12s.webm'&&a.pic.dur===12&&a.pic.offset===0);
  ok('the plan says the same',!!a.plan&&a.plan.startsAt===0&&a.plan.duration===12);
  ok('the mix runs as long as the cut, with its block on the picture lane',a.end==='0:12'&&/mx-blk pic/.test(a.lane));
  ok('picture and sound play together',+b.pos>0&&+b.vid>0&&b.paused===false&&near(+b.pos,+b.vid,0.4));
  ok('nothing runs off the side on a phone',g('hscroll')===false)},
plan(){const o=at(0)||{r:{},cues:[],notes:[]};
  ok('all eight sounds land at their times on the picture',o.r.cues===8&&same(o.cues,['pencil-stamp@0.3','amb-bakery@0','bag-paper@2.6/1.4','clock-tick@3.5/9.3','dough-mixer@4.2/3.2','sip-glass@8.95','cup-set-down@10.83','oven-bell@14.9']));
  ok('a sound plan moves no lines and touches no picture',same(o.r.moved,[])&&o.r.picture===false);
  ok('its notes come in, signed',same(o.notes,['10.83 claude: The cup landing is a stand-in.','14.9 claude: The bell marks the last tray.']))},
sel(){ok('picking a story opens it',g('before')==='no-interest'&&g('after')==='x-bakery'&&g('after',1)==='x-bakery');ok('and it stays open (it used to jump back)',g('after 6s')==='x-bakery')},
tp(){const p=g('panel')||{},q=j('panel2')||{},r=j('run')||{},t=j('take')||[],two=j('two takes')||[],w=j('watch')||{},P='Its place on the picture: 0:04.00 to 0:05.50';
  ok('with no picture it says so and offers the board\'s',p.shown===true&&/No picture/.test(p.none)&&/board's animatic/.test(p.none)&&p.info.startsWith(P));
  ok('with one, the line and its place are on screen',q.none===true&&q.src===true&&/^Line 1 · MARA/.test(q.line)&&q.info.startsWith(P));
  ok('the picture rolls in 4 s before the place',r.rec===true&&r.s0===4&&r.s1===5.5&&r.playStart===0&&r.hasV===true);
  ok('the count and the streamer show',has(g('count light'),/Watch the picture/)&&has(g('count light',2),/^block/));
  ok('it records while the place is on screen',has(g('rec light'),/^RECORDING/)&&+g('rec light',2)>3.1&&+g('rec light',2)<5.7);
  ok('the take lands on its place and recording stops by itself',t.length===1&&t[0].cue===0&&t[0].start===4&&t[0].muted===false&&g('take',2)===null);
  ok('a second take steps in front and the first is kept',two.length===2&&two.every(x=>x.start===4)&&two[0].muted===true&&two[1].muted===false);
  ok('each line has its own place',has(g('line3 info'),/0:07\.00 to 0:08\.20/));
  ok('Watch records nothing',w.rec===false&&w.s0===7&&w.rec_===false&&g('watch ended, clips')===2);
  ok('a line with no place says so',has(g('no place'),/no place for this line yet/))},
tp2(){const a=j('run1')||{},i=j('info3')||{},c=j('run3')||{};
  ok('places in the booth\'s own folder are found',has(g('info1'),/0:04\.00 to 0:05\.50/)&&a.s0===4&&a.s1===5.5);
  ok('a line with no place says so and records at the playhead',/no place for this line yet/.test(i.info)&&i.cue===2&&c.s0===9);
  ok('for about as long as the line takes to say, then stops',near(c.s1-c.s0,4.14,0.02)&&+g('stopped by itself after')<20)},
tp3(){const c=j('clips')||[],e=j('edges')||{},t=j('after tidy')||[];
  for(const k of [1,2,3]){const r=L.find(a=>a[0]==='take'&&a[1]===k)||[],o=(()=>{try{return JSON.parse(r[2])}catch(x){return {}}})();
    ok('take '+k+' of the same line: same place, picture rolling, still on that line',o.s0===4&&o.line===0&&o.hasV===true&&+r[4]>0.4&&r[6]===0&&r[8]==='pic'&&r[10]===false)}
  ok('all three takes are kept, the last one in use',same(c.map(x=>[x.start,x.muted]),[[4,true],[4,true],[4,false]]));
  ok('down moves to the next line and its place',g('after down cue')===1&&has(g('after down cue',1),/0:07\.00 to 0:08\.00/));
  ok('the trim keeps the voice and drops the click and the beep',e.on>0.42&&e.on<=0.9&&e.end>=1.9&&e.end<2.4);
  ok('Put on places brings a moved keeper back',t.length===1&&t[0].start===4)},
tp4(){const c=j('clips')||[],a=j('again')||[],m=j('mix')||{},A=j('after join +0.3')||[],g0=j('widen with overlap')||[],W=j('widen with overlap',2)||[],N=j('can\'t run into the next line')||[],R=j('recut')||[];
  const tones=[[0.8,2.2],[2.9,3.6],[4.4,5.9]],on=c.filter(x=>!x.muted),holds=p=>p.length===3&&p.every((x,i)=>x.in<=tones[i][0]&&x.out>=tones[i][1]&&(i===2||x.out<=tones[i+1][0]+1.1)&&(i===0||x.in>=tones[i-1][1]));
  ok('a straight read is cut into its three lines, each on its place',same(on.map(x=>[x.cue,x.start]),[[0,4],[1,7],[2,10]])&&c.filter(x=>x.muted).length===1);
  ok('each piece holds its own words and none of the line before',holds(on));
  ok('doing it again changes nothing',same(a,on.map(x=>({cue:x.cue,start:x.start,in:x.in,out:x.out}))));
  ok('the lines are heard, and start without a click',m.inLine>-30&&m.edgeJumpAtLine1<0.01);
  ok('the room-tone bed stays off (off for good since Dec 12)',m.gapRoomOn===m.gapRoomOff&&m.gapRoomOn<-100);
  ok('a wider join moves only the next line',same(A,[{cue:0,start:4},{cue:1,start:7.3},{cue:2,start:10}]));
  ok('widening still widens when the line after is in the way',W.length===3&&near(W[1][0],g0[0]+0.2,0.001)&&W[2][0]>=W[1][1]);
  ok('a line can\'t run into the one after it',N.length===3&&N.every((x,i)=>i===0||x.start>=N[i-1].end));
  ok('a piece cut at the wrong pause is re-cut',holds(R));
  ok('and the lines he moved keep their spots',same(R.map(x=>x.start),N.map(x=>x.start)))},
tp5(){ok('places follow their words when a line is added, however the board numbers them',same(at(0),[[11.7,13.5],[16.2,17.5],[17.8,20],[22,23.7]]))},
tp6(){const b=j('before')||[],a=j('after script')||{run:[],pieces:[]},t=j('tidy again')||[];
  ok('the read is on its places before the script changes',same(b.map(x=>[x.cue,x.start]),[[0,4],[1,7],[2,10]]));
  ok('adding a line moves no audio: every piece follows its words',same(a.pieces.map(x=>[x.cue,x.start,x.in,x.out]),b.map(x=>[x.cue?x.cue+1:0,x.start,x.in,x.out]))&&same(a.run,[[0,3]]));
  known('places saved without their words (as Eye Magic saves them) don\'t put two lines on the same spot after a line is added',new Set(t.map(x=>x.start)).size===t.length)},
tp7(){const c=j('clips')||[];ok('a single-line take on a picture-led scene goes to its place and moves nothing else',same(c.map(x=>[x.cue,x.start,x.mode]),[[2,10,'line'],[1,7,'line']]))},
tr(){const o=at(0)||{state:{}};
  ok('the button names the voice',o.btn==='Translate → Lucy Guff');
  ok('it counts 2 keepers of 3 lines and names the one missing',o.state.total===3&&o.state.keep===2&&o.state.conv===0&&same(o.state.need,[3]));
  ok('it asks before going on with a line missing',g('modal:')==='Some lines have no keeper');
  ok('with no key it says what to do and sends nothing',has(g('toast2:'),/^Paste your ElevenLabs key/))},
xs(){const s=String((L[0]||[])[0]);
  ok('every script is in the picker, in its group, and the README is not',/in the works: Harbor · Note 112 \| Bakery · Note 236/.test(s)&&/Shorts: Lamp Tree · Note 305 \| Weathervane · Note 318/.test(s)&&!/made-up/i.test(s));
  ok('a script marked done leaves the picker',!/Old Ladder/.test(s));
  ok('opening one brings in all 21 lines',same(at(1),{story:'Lamp Tree',lines:[{scene:1,title:'Lamp Tree',lines:21}]}))},
};
process.on('exit',code=>{if(code)return;try{if(!E[name])ok('judge.js has no expectations for '+name,false);else E[name]()}catch(e){ok('judging '+name+' broke: '+e.message,false)}if(bad)process.exitCode=1});
