// A script changed in the folder comes into the booth by itself, takes follow, takes of gone words are set aside.
// The Refresh button saves, reloads past the cache, and the change is still there.
const { chromium } = require('playwright');const path=require('path');
const OLD=`---\ntitle: David\nid: david\nvoice: MACHINE POET = Lucy Guff\nstatus: working\n---\n## David\nMACHINE POET: Gone fishing.\nMACHINE POET: Went to the retention pond behind Walmart.\nMACHINE POET: Caught a shopping cart named David.\nMACHINE POET: Lives in my garage now and curses like a sailor.\nMACHINE POET: Should have tossed him back.\n`;
const NEW0=OLD.replace('MACHINE POET: Gone fishing.\nMACHINE POET: Went to the retention pond behind Walmart.\n','MACHINE POET: Went fishing at the retention pond behind Walmart.\n');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--use-file-for-fake-audio-capture='+path.join(__dirname,'fake_voice.wav')]});
const ctx=await b.newContext({viewport:{width:1500,height:950},permissions:['microphone']});
await ctx.addInitScript(()=>{window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true})});
const p=await ctx.newPage();const errs=[],R={},log=(k,v)=>{R[k]=v;console.log((v===true?'ok   ':v===false?'FAIL ':'     ')+k+(v===true||v===false?'':' = '+JSON.stringify(v)))};
let dialogs=0,countD=false;p.on('dialog',d=>{if(countD)dialogs++;d.accept()});
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|fonts|net::/.test(m.text()))errs.push(m.text())});
const ev=(f,a)=>p.evaluate(f,a),wait=ms=>p.waitForTimeout(ms),key=async k=>{await p.keyboard.press(k);await wait(150)};
const put=txt=>ev(async t=>{const root=await navigator.storage.getDirectory();const raw=await root.getDirectoryHandle('raw',{create:true});const sd=await raw.getDirectoryHandle('scripts',{create:true});const w=await(await sd.getFileHandle('david.md',{create:true})).createWritable();await w.write(t);await w.close()},txt);
await p.goto('http://localhost:8765/index.html',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);
await ev(async()=>{const root=await navigator.storage.getDirectory();for await(const [n] of root.entries())await root.removeEntry(n,{recursive:true})});
await put(OLD);await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__T&&window.LVM);await wait(500);
await ev(()=>{const h=document.getElementById('help');if(h&&!h.hidden)document.getElementById('hClose').click()});
await p.click('#bFolder');await wait(1500);await ev(()=>window.__T.xsScan(true));await wait(600);
await p.selectOption('#storySel',await ev(()=>[...document.querySelectorAll('#storySel option')].find(o=>/David/.test(o.textContent)).value));await wait(600);

// tonight's real sequence: a straight read of the 4 lines, then David's line added before the last, then recorded
await put(NEW0);await ev(()=>{window.__T.XS.at=0});await ev(()=>window.__T.xsScan(true));await wait(600);
await p.click('#stChip');await wait(1200);
const row=async i=>{await p.click('#lines .ln[data-i="'+i+'"]');await wait(250);await ev(()=>document.activeElement&&document.activeElement.blur())};
await p.selectOption('#modeSel','run');await row(0);await key('r');await wait(2200);for(let k=0;k<3;k++){await key('ArrowDown');await wait(1900)}await key('r');await wait(2200);
const WITH=NEW0.replace('voice: MACHINE POET = Lucy Guff','voice: MACHINE POET = Lucy Guff; DAVID = Callum - Husky Trickster').replace('MACHINE POET: Should have tossed him back.','DAVID: You clanker, I was happy down there.\nMACHINE POET: Should have tossed him back.');
await put(WITH);await ev(()=>{window.__T.XS.at=0});await ev(()=>window.__T.xsScan(true));await wait(900);
log('David is line 4 on screen',await ev(()=>/DAVID/.test(document.querySelector('#lines .ln[data-i="3"]').innerText)));
log('the read\'s marks follow their words',await ev(()=>window.__T.sc().clips.find(c=>!c.muted&&c.mode==='run').marks.map(m=>m.i+1).join(','))==='1,2,3,5');
await p.selectOption('#modeSel','line');await row(3);
log('clicking line 4 arms DAVID',await ev(()=>document.getElementById('armSel').selectedOptions[0].textContent.trim()==='DAVID'));
await key('r');await p.waitForFunction(()=>{const A=window.__T.A;return A.recording&&A.ctx.currentTime>A.recT0+0.05},null,{timeout:15000});await wait(1800);await key('r');await wait(2200);
await ev(()=>{const pk=document.getElementById('pick');if(pk&&!pk.hidden){const b=document.getElementById('pkClose');if(b)b.click()}});
const tl=await ev(()=>window.__T.dlgItems().filter(x=>!x.c.muted).map(x=>({who:x.tr.name,line:x.line,end:x.lineEnd,s:+x.start.toFixed(2),e:+x.end.toFixed(2)})));
log('timeline',tl.map(x=>x.who.split(' ')[0]+' '+x.line+(x.end!==x.line?'-'+x.end:'')+' '+x.s+'-'+x.e).join(' | '));
log('David sits between line 3 and line 5, nothing on top of anything',tl.length===3&&tl[1].who==='DAVID'&&tl[0].end===3&&tl[2].line===5&&tl.every((x,i)=>i===0||x.s>=tl[i-1].e-0.01));
// then the picture's places arrive and he puts every keeper on its place (Dec 13: David's last line grew back over the whole read)
const tid=await ev(()=>window.__T.DATA.stories.find(d=>d.id===window.__T.S.story).titleId);
await ev(async([tid])=>{const r=await navigator.storage.getDirectory();let d=await r.getDirectoryHandle('raw');for(const x of [tid,'board'])d=await d.getDirectoryHandle(x,{create:true});
  const w=await(await d.getFileHandle(tid+'_board_v1.board.json',{create:true})).createWritable();
  await w.write(JSON.stringify({place:[{scene:1,line:1,start:0,end:3,text:'Went fishing at the retention pond behind Walmart.'},{scene:1,line:2,start:8,end:10,text:'Caught a shopping cart named David.'},{scene:1,line:3,start:12,end:15,text:'Lives in my garage now and curses like a sailor.'},{scene:1,line:4,start:16,end:18,text:'You clanker, I was happy down there.'},{scene:1,line:5,start:20,end:22,text:'Should have tossed him back.'}]}));await w.close()},[tid]);
await ev(()=>window.__T.tpTidy(true));await wait(800);
const placed=await ev(()=>{const s=window.__T.sc();return s.clips.filter(c=>!c.muted).map(c=>({line:c.cue+1,who:s.tracks.find(t=>t.id===c.trackId).name,take:c.takeId,in:+c.in.toFixed(2),out:+c.out.toFixed(2),start:+c.start.toFixed(2)})).sort((a,b)=>a.line-b.line)});
log('after putting every keeper on its place',placed.map(x=>x.who.split(' ')[0]+' '+x.line+' @'+x.start+' take['+x.in+'–'+x.out+']').join(' | '));
log('every line on its own place',placed[0].start===0&&placed.find(x=>x.line===4).start===16&&placed.find(x=>x.line===5).start===20);
const mp=placed.filter(x=>x.who==='MACHINE POET');
log('no two lines play the same stretch of the read',mp.every((x,i)=>i===0||x.in>=mp[i-1].out-0.05));
log('the last line is just the last line',mp[mp.length-1].out-mp[mp.length-1].in<4);
log('the health check finds nothing',await ev(()=>window.__T.healthCheck().issues.filter(i=>i.rule!=='audio').length===0));
await p.screenshot({path:process.argv[2]||'insert.png'});
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
