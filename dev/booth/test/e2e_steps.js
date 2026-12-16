// Steps 3 onward of the end-to-end session (see e2e_test.js).
module.exports=async({STOP,p,ctx,b,R,log,errs,calls,shot,toastTxt,go,wait,OUT})=>{
const ev=(f,a)=>p.evaluate(f,a);
const clips=()=>ev(()=>window.__T.sc().clips.filter(c=>!c.imported).map(c=>({tr:window.__T.sc().tracks.find(t=>t.id===c.trackId).name,cue:c.cue,cueEnd:c.cueEnd,mode:c.mode,take:c.takeNo,muted:!!c.muted,len:+(c.out-c.in).toFixed(2),conv:!!c.conv,keep:!!c.keep})));
const folderFiles=()=>ev(async()=>{const out=[];const walk=async(d,pre)=>{for await(const [n,h] of d.entries()){if(h.kind==='directory')await walk(h,pre+n+'/');else out.push(pre+n)}};await walk(window.__T.FS.dir,'');return out.sort()});
const row=async i=>{await p.click('#lines .ln[data-i="'+i+'"]');await wait(250);await ev(()=>document.activeElement&&document.activeElement.blur())};
const opfsFiles=dir=>ev(async dir=>{const root=await navigator.storage.getDirectory();const d=await root.getDirectoryHandle(dir);const out=[];const walk=async(d,pre)=>{for await(const [n,h] of d.entries()){if(h.kind==='directory')await walk(h,pre+n+'/');else out.push(pre+n)}};await walk(d,'');return out.sort()},dir);
const key=async k=>{await p.keyboard.press(k);await wait(150)};
const live=()=>p.waitForFunction(()=>{const A=window.__T.A;return A.recording&&A.ctx.currentTime>A.recT0+0.05},null,{timeout:15000});

// 3. Mic on and a sound check
await go('record');
await p.click('#stChip');await wait(1500);
log('3 mic on',await ev(()=>!!window.__T.A.stream));
const lvl=await ev(async()=>{const A=window.__T.A;let mx=0;for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,60));const t=document.getElementById('stChip').textContent;mx=Math.max(mx,A.level||A.peak||0)}return {chip:document.getElementById('stChip').textContent.trim(),mx}});
log('3 mic chip says it is on',!/OFF/.test(lvl.chip));
await p.click('#checkPill');await wait(500);
log('3 Sound check pill opens',await ev(()=>window.LVM.page()));
log('3 one click starts the check',await ev(()=>!document.getElementById('modal').hidden&&/Sound check, part 1/.test(document.getElementById('mTitle').textContent)));
await p.click('#mYes');await wait(8800);await p.click('#mYes');await wait(9200);
const verdict=await ev(()=>document.getElementById('mBody').textContent);await p.click('#mYes');await wait(300);
log('3 sound check verdict',verdict);
log('3 sound check saved',await ev(()=>!!window.__T.st().soundCheck));
const chk=await ev(()=>({pill:document.getElementById('checkPill').textContent.trim(),txt:document.getElementById('bCheck').parentElement.innerText.slice(0,300),toast:(document.getElementById('toast')||{}).textContent||''}));
log('3 sound check result',chk);
await shot('03_mic_on');

await go('record');
// 4. Read it straight through as MACHINE POET: click line 1, R, ↓ at each new line, R to stop
await p.selectOption('#modeSel','run');await wait(200);
await row(0);log('4 clicking line 1 arms MACHINE POET',await ev(()=>document.getElementById('armSel').selectedOptions[0].textContent.trim()==='MACHINE POET'&&window.__T.S.cue===0));
await key('r');await wait(2600);
for(let i=0;i<4;i++){await key('ArrowDown');await wait(1900)}
await key('r');await wait(2500);
const c4=await clips();
log('4 straight read made one run clip',c4.filter(c=>c.mode==='run').length===1);
const run=c4.find(c=>c.mode==='run')||{};
log('4 run covers lines 1 to 6',run.cue===0&&run.cueEnd===5);
log('4 line marks in the run',await ev(()=>{const c=window.__T.sc().clips.find(c=>c.mode==='run');return c&&c.marks?c.marks.map(m=>m.i+1+'@'+m.t).join(' '):null}));
await shot('04_after_run');

// 5. NEW HIRE line by line: click his line (arms him), two takes (Enter = another take), pick the first
await p.selectOption('#modeSel','line');await wait(200);
await row(3);
log('5 clicking line 4 arms NEW HIRE',await ev(()=>document.getElementById('armSel').selectedOptions[0].textContent.trim()==='NEW HIRE'&&window.__T.S.cue===3));
await key('r');log('5 hears line 3 first (play the line before mine)',await ev(()=>window.__T.A.playIn===2));await live();await wait(1800);await key('Enter');await wait(1800);await key('r');await wait(2000);
const c5=(await clips()).filter(c=>c.tr==='NEW HIRE');
log('5 NEW HIRE has two takes of line 4',c5.length===2&&c5.every(c=>c.cue===3));
log('5 the take chooser opened',await ev(()=>{const d=document.getElementById('pick');return !!d&&!d.hidden&&/Line 4 · NEW HIRE/.test(document.getElementById('pkTitle').textContent)}));
await shot('05_chooser');
await key('1');await wait(500);await key('Enter');await wait(400);
log('5 take 1 is the keeper, take 2 set aside',await ev(()=>{const s=window.__T.sc();const c=s.clips.filter(c=>c.cue===3).sort((a,b)=>a.takeNo-b.takeNo);return c.length===2&&!c[0].muted&&c[1].muted}));
log('5 the chooser closed',await ev(()=>document.getElementById('pick').hidden));

// 6. Flag line 3 for a retake, then retake just that line; the straight read keeps the other lines
await row(2);await key('f');await wait(300);
log('6 flag set on line 3',await ev(()=>window.__T.st().pickups.some(p=>p.i===2)));
await key('r');await live();await wait(1800);await key('r');await wait(2000);
const pkOpen=await ev(()=>!document.getElementById('pick').hidden);
await shot('06_retake_chooser');
if(pkOpen){await key('Enter');await wait(300)}
const c6=await clips();
log('6 new take of line 3 recorded and in use',c6.some(c=>c.tr==='MACHINE POET'&&c.mode==='line'&&c.cue===2&&!c.muted));
log('6 flag cleared by the new take',await ev(()=>!window.__T.st().pickups.some(p=>p.i===2)));
const inUse=await ev(()=>{const X=window.__T,s=X.sc(),tr=s.tracks.find(t=>t.name==='MACHINE POET');const n={};for(const c of s.clips){if(c.muted||c.trackId!==tr.id)continue;const b=c.cueEnd!=null?c.cueEnd:c.cue;for(let i=c.cue;i<=b;i++){const l=X.scenes()[X.S.scene].lines[i];if(l&&l.speakers.includes('MACHINE POET'))n[i+1]=(n[i+1]||0)+1}}return n});
log('6 every MACHINE POET line is in use exactly once',JSON.stringify(inUse)==='{"1":1,"2":1,"3":1,"5":1,"6":1}');
log('6 MACHINE POET lines in use',inUse);
log('6 no "goes in twice" warning',!/goes in twice/.test(await toastTxt()));
log('6 the read\'s line 3 can be chosen back',await ev(()=>window.__T.sc().clips.some(c=>c.carvedFrom&&c.cue===2&&c.muted)));
const tl=await ev(()=>window.__T.dlgItems().filter(x=>!x.c.muted).map(x=>({line:x.line,end:x.lineEnd,tr:x.tr.name,s:+x.start.toFixed(2),e:+x.end.toFixed(2)})));
log('6 dialogue in use, in order',tl.map(x=>x.tr.split(' ')[0]+' '+x.line+(x.end!==x.line?'-'+x.end:'')+' '+x.s+'-'+x.e).join(' | '));
log('6 lines play in script order with no overlap',tl.every((x,i)=>i===0||(x.line>tl[i-1].end&&x.s>=tl[i-1].e-0.01)));
/* Dec 15: measured from the last sound of one line to the first sound of the next, which is what he hears. Takes used to carry dead air on their ends, so the space between clips looked smaller than it was */
const heard=await ev(()=>{const X=window.__T,edge=c=>{const tk=X.T.get(c.takeId),sr=tk.sr,hop=Math.round(sr*0.01),fr=[];for(let i=Math.floor(c.in*sr);i+hop<=Math.min(tk.data.length,c.out*sr);i+=hop){let q=0;for(let j=i;j<i+hop;j++)q+=tk.data[j]*tk.data[j];fr.push(10*Math.log10(q/hop+1e-12))}const thr=Math.max(Math.max(...fr)-35,-62),a=fr.findIndex(x=>x>thr);let b=fr.length-1;while(b>0&&fr[b]<=thr)b--;return[c.start+a*0.01,c.start+(b+1)*0.01]};const e=X.dlgItems().filter(x=>!x.c.muted).map(x=>edge(x.c));return e.slice(1).map((x,i)=>+(x[0]-e[i][1]).toFixed(2))});
log('6 silence heard between the lines',heard);log('6 no silence longer than 3 s between the lines',heard.every(x=>x<3));
await shot('06_retake');

// 7. Play back (Space), stop
await row(0);await key(' ');await wait(900);const playing=await ev(()=>/Playing/.test(document.body.innerText));await key(' ');await wait(400);
log('7 Space plays the line and stops',playing===true&&await ev(()=>!/▶ Playing/.test(document.body.innerText)));

// 8. Takes are safe: in the browser's store and as WAVs in the folder
const ff=await folderFiles();
log('8 folder files',ff.filter(f=>!/^scripts\//.test(f)));
log('8 every take is in the folder',await ev(async()=>{const X=window.__T;const ids=[...new Set(X.sc().clips.map(c=>c.takeId))];return ids.length}).then(n=>ff.filter(f=>/\.wav$/i.test(f)&&!/mix\//.test(f)).length>=n));


// 9. Voices: paste the ElevenLabs key, convert this scene (NEW HIRE only; Lucky Guff's lines stay as recorded)
await go('voices');
await p.fill('#xiKeyIn','sk_test_not_a_real_key');await p.click('#xiSave');await wait(800);
log('9 key saved (and never shown again)',await ev(()=>document.getElementById('xiKeyIn').value===''||/•/.test(document.getElementById('xiKeyIn').value)));
await p.click('#bConvScene');await wait(1500);
const plan=await ev(()=>document.getElementById('mBody').innerText);
log('9 convert dialog',plan.replace(/\s+/g,' ').slice(0,400));
log('9 dialog: NEW HIRE goes to Will',/NEW HIRE\s+Will - Relaxed Optimist\s+1/.test(plan));
log('9 dialog: MACHINE POET is used as recorded',/Lucky Guff live: used as recorded/.test(plan));
await shot('09_convert_dialog');
await p.click('#mYes');await p.waitForFunction(()=>window.__T.sc().clips.some(c=>c.conv),null,{timeout:30000}).catch(()=>{});await wait(800);
const cv=await ev(()=>{const s=window.__T.sc();return s.clips.filter(c=>c.conv).map(c=>({tr:s.tracks.find(t=>t.id===c.trackId).name,cue:c.cue,muted:!!c.muted}))});
log('9 converted',cv);
log('9 only NEW HIRE\'s kept take was converted',cv.length===1&&cv[0].tr==='NEW HIRE'&&!cv[0].muted);
log('9 one speech-to-speech call',calls.filter(c=>c.includes('/speech-to-speech/')).length===1);
log('9 conversion logged on the page',await ev(()=>/Conversions/.test(document.body.innerText)));
log('9 converted file written to the folder',(await folderFiles()).some(f=>/new-hire/.test(f)&&/conv|eleven|will/i.test(f)));
log('9 folder files now',(await folderFiles()).filter(f=>/new-guy|conv/i.test(f)));
await shot('09_converted');

// 10. Mix: allow the Sounds folder from the yellow bar, add sounds, play, outside edit lands
await go('mix');await wait(1500);
const need=await ev(()=>{const b=document.getElementById('mxNeed');return b&&!b.hidden?b.innerText.replace(/\s+/g,' '):null});
log('10 the Mix page asks for the Sounds folder',need);
await shot('10_mix_need');
await p.click('section.page[data-page="mix"] button:has-text("Choose Sounds folder")');await wait(2500);
log('10 Sounds folder read',await ev(()=>window.__T.LIB.items.map(i=>i.id).sort().join()));
await shot('10_mix_sounds');
// add sounds the way he does: click the timeline, press + on a sound
const plus=async(id,at)=>{await ev(t=>window.__T.MX.setPos(t),at);await wait(150);await p.click('.lib-it[data-id="'+id+'"] button:has-text("+")');await wait(400)};
await plus('cup-set-down',3);await plus('register-ding',6);await plus('machine-poet-exit-tag',12);
const cues=await ev(()=>window.__T.mixOf().cues.map(q=>q.sound+'@'+(+window.__T.cueAt(q,window.__T.dlgItems()).toFixed(2))));
log('10 sounds on the timeline',cues);
log('10 three sounds added',cues.length===3);
await wait(1500);
const planPath=(await folderFiles()).find(f=>/scene-01\.mix\.json$/.test(f));
log('10 mix plan in the folder',planPath);
const planOnDisk=await ev(async pp=>{let d=window.__T.FS.dir;const parts=pp.split('/');const n=parts.pop();for(const x of parts)d=await d.getDirectoryHandle(x);return JSON.parse(await(await(await d.getFileHandle(n)).getFile()).text())},planPath);
log('10 plan on disk has the three sounds, signed booth',planOnDisk.cues.length===3&&planOnDisk.updatedBy==='booth');
log('10 read.wav beside the plan',(await folderFiles()).some(f=>/scene-01\.read\.wav$/.test(f)));
await p.click('#mxHome');await p.click('#mxPlay');await wait(1800);
const mp=await ev(()=>({on:window.__T.MX.on,pos:+window.__T.MX.pos.toFixed(2)}));await p.click('#mxPlay');await wait(400);
log('10 the mix plays',mp.on===true&&mp.pos>0.8);
log('10 the mix stops',await ev(()=>!window.__T.MX.on));
log('10 loudness readout',await ev(()=>{const m=document.body.innerText.match(/(-?\d+\.\d) LUFS\s+peak (-?\d+\.\d) dB/);return m?m[0]:null}));
// Claude edits the plan in the folder: a new sound lands on screen by itself
await ev(async pp=>{let d=window.__T.FS.dir;const parts=pp.split('/');const n=parts.pop();for(const x of parts)d=await d.getDirectoryHandle(x);const fh=await d.getFileHandle(n);const o=JSON.parse(await(await fh.getFile()).text());
  o.cues.push({id:'claude1',lane:'fx',sound:'register-ding',line:6,offset:0.5,gain:-3});o.updatedBy='claude';o.updatedAt=new Date(Date.now()-3600e3).toISOString();const w=await fh.createWritable();await w.write(JSON.stringify(o,null,2));await w.close()},planPath);
await p.waitForFunction(()=>window.__T.mixOf().cues.some(q=>q.id==='claude1'),null,{timeout:12000}).then(()=>log('10 Claude\'s edit to the plan lands on screen',true)).catch(()=>log('10 Claude\'s edit to the plan lands on screen',false));
log('10 he is told',await toastTxt());
await p.click('#mxUndo');await wait(400);const afterUndo=await ev(()=>window.__T.mixOf().cues.length);await p.click('#mxRedo');await wait(400);
log('10 undo and redo in the mix',afterUndo===3&&await ev(()=>window.__T.mixOf().cues.length)===4);
await shot('10_mix_done');

// 11. Listen: play the whole story
await go('listen');await p.click('#bStory');await wait(1500);const lp=await ev(()=>window.__T.A.playing);await key(' ');await wait(300);
log('11 Listen plays the whole story',lp===true);
await shot('11_listen');

// 12. Export the mix (a file to keep), hand off to the Editor (into 20 Titles), export the scene
await go('mix');
const dl1=await Promise.all([p.waitForEvent('download',{timeout:60000}).catch(()=>null),p.click('#mxExport')]).then(x=>x[0]);
await wait(800);
log('12 export: dialog shown',await ev(()=>!document.getElementById('modal').hidden?document.getElementById('mTitle').textContent+' / '+document.getElementById('mBody').innerText.slice(0,300):null));
let mixOut=null;if(dl1){const f=OUT+'/'+dl1.suggestedFilename();await dl1.saveAs(f);mixOut=f}
const expFiles=(await folderFiles()).filter(f=>/mixes\//.test(f));
log('12 export the mix: download',mixOut&&require('path').basename(mixOut));
log('12 export the mix: in the folder',expFiles);
log('12 the mix was exported',!!mixOut||expFiles.length>0);
await p.click('#mxHandoff');await wait(2500);
const hoModal=await ev(()=>{const m=[...document.querySelectorAll('div.modal')].find(x=>x.id!=='modal'&&!x.hidden);return m?m.innerText.replace(/\s+/g,' ').slice(0,300):null});
log('12 hand-off asks which title folder (none named bakery-e2e yet)',hoModal);
if(hoModal){await p.click('div.modal .pick-list button.primary');await wait(5000)}
const titles=await opfsFiles('20 Titles');
log('12 hand-off files in 20 Titles',titles);
log('12 handed off to the Editor',titles.some(f=>/\.wav$/i.test(f)));
log('12 hand-off toast',await toastTxt());
await go('export');
const dl2=await Promise.all([p.waitForEvent('download',{timeout:60000}).catch(()=>null),p.click('#bExport')]).then(x=>x[0]);
log('12 scene export in the folder',(await folderFiles()).filter(f=>/exports\//.test(f)));
if(dl2){const f=OUT+'/'+dl2.suggestedFilename();await dl2.saveAs(f);const {execSync}=require('child_process');log('12 scene zip contents',execSync('unzip -l "'+f+'" | tail -n +4 | head -n -2 | awk \'{print $4}\'').toString().trim().split('\n'))}
log('12 scene exported',!!dl2||(await folderFiles()).some(f=>/exports\//.test(f)));
await shot('12_export');

// 13. Progress
await go('progress');
log('13 progress shows nothing left to translate',await ev(()=>{const r=[...document.querySelectorAll('.pg-row')].find(x=>/Bakery E2E/.test(x.innerText));return !!r&&/6\/6 lines · 1 translated · 5 Lucky Guff/.test(r.innerText)&&!/\| Translate$/.test(r.innerText.replace(/\n/g,' | '))}));
log('13 progress row',await ev(()=>{const r=[...document.querySelectorAll('.pg-row')].find(x=>/Bakery E2E/.test(x.innerText));return r?r.innerText.replace(/\n/g,' | '):null}));
await shot('13_progress');

// 14. Close and come back: everything is still there
const before=await ev(()=>({clips:window.__T.sc().clips.length,inUse:window.__T.sc().clips.filter(c=>!c.muted).length,cues:window.__T.mixOf().cues.length,conv:window.__T.sc().clips.filter(c=>c.conv).length}));
await wait(1500);await p.reload();await p.waitForFunction(()=>window.__T&&window.LVM);await wait(2500);
const after=await ev(()=>({story:window.LVM.story().title,clips:window.__T.sc().clips.length,inUse:window.__T.sc().clips.filter(c=>!c.muted).length,cues:window.__T.mixOf().cues.length,conv:window.__T.sc().clips.filter(c=>c.conv).length,fs:window.__T.FS.state,lib:window.__T.LIB.state,check:!!window.__T.st().soundCheck}));
log('14 after reload',after);
log('14 same story, takes, mix and conversions',after.story==='Bakery E2E'&&after.clips===before.clips&&after.inUse===before.inUse&&after.cues===before.cues&&after.conv===before.conv);
log('14 folders still connected',after.fs==='ok'&&after.lib==='ok');
await go('record');await ev(()=>document.activeElement&&document.activeElement.blur());await row(0);await key(' ');await wait(900);
log('14 an old take still plays',await ev(()=>/Playing/.test(document.body.innerText)));await key(' ');

// 14b. The health check found nothing wrong in a normal session
await wait(3000);
const health=await ev(async()=>{try{const f=await window.__T.FS.dir.getFileHandle('booth-health.json');return JSON.parse(await(await f.getFile()).text())}catch(e){return null}});
log('14 health file written, nothing open',!!health&&health.open===0);
if(health&&health.open)log('14 health issues',health.scenes);

// 15. Chrome loses everything: Restore from folder brings the session back
await p.evaluate(async()=>{await new Promise(r=>{const q=indexedDB.deleteDatabase('mp-booth');q.onsuccess=q.onerror=q.onblocked=()=>r()})});
await p.evaluate(()=>{try{localStorage.clear()}catch(e){}});
await p.reload();await p.waitForFunction(()=>window.__T&&window.LVM);await wait(1500);
await ev(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
log('15 empty after Chrome lost its data',await ev(()=>!window.LVM.story().title.includes('Bakery E2E')||window.__T.sc().clips.length===0));
await p.click('#bFolder');await wait(2500);
const rmod=await ev(()=>!document.getElementById('modal').hidden?document.getElementById('mBody').innerText.replace(/\s+/g,' ').slice(0,200):null);
log('15 choosing the folder offers to restore',rmod);if(rmod){await p.click('#mYes');await wait(5000)}
await ev(()=>window.__T.xsScan&&window.__T.xsScan(true));await wait(800);
const opt=await ev(()=>{const o=[...document.querySelectorAll('#storySel option')].find(o=>/Bakery E2E/.test(o.textContent));return o?o.value:null});
if(opt){await p.selectOption('#storySel',opt);await wait(1200)}
const restored=await ev(()=>({story:window.LVM.story().title,clips:window.__T.sc().clips.length,inUse:window.__T.sc().clips.filter(c=>!c.muted).length,cues:window.__T.mixOf().cues.length}));
log('15 after restore',restored);
log('15 takes and mix restored from the folder',restored.story==='Bakery E2E'&&restored.clips===before.clips&&restored.inUse===before.inUse&&restored.cues===before.cues);
log('15 company came back',await ev(()=>window.__T.company().voices.length>0&&window.__T.company().seeded>0));
await go('record');await row(0);await key(' ');await wait(900);log('15 restored audio plays',await ev(()=>/Playing/.test(document.body.innerText)));await key(' ');
await shot('15_restored');

if(STOP==='mix'){await p.evaluate(()=>0);console.log(await ev(()=>[...document.querySelectorAll('section.page[data-page="mix"] button, section.page[data-page="mix"] input')].filter(e=>e.offsetParent).map(e=>(e.id||e.className||'')+':'+(e.textContent||e.placeholder||'').trim().slice(0,30)).join(' | ')));return}

module.exports.next&&await module.exports.next({p,ctx,b,R,log,errs,calls,shot,toastTxt,go,wait,OUT,ev,clips,folderFiles,opfsFiles,key});
};
