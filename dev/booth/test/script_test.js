// A script changed in the folder comes into the booth by itself, takes follow, takes of gone words are set aside.
// The Refresh button saves, reloads past the cache, and the change is still there.
const { chromium } = require('playwright');const path=require('path');
const OLD=`---\ntitle: David\nid: david\nvoice: MACHINE POET = Lucy Guff\nstatus: working\n---\n## David\nMACHINE POET: Gone fishing.\nMACHINE POET: Went to the retention pond behind Walmart.\nMACHINE POET: Caught a shopping cart named David.\nMACHINE POET: Lives in my garage now and curses like a sailor.\nMACHINE POET: Should have tossed him back.\n`;
const NEW=OLD.replace('MACHINE POET: Gone fishing.\nMACHINE POET: Went to the retention pond behind Walmart.\n','MACHINE POET: Went fishing at the retention pond behind Walmart.\n');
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
log('Refresh button is in the top bar',await ev(()=>{const x=document.getElementById('bRefresh');return !!x&&x.offsetParent!==null&&x.getBoundingClientRect().top<90}));
// tonight's takes: line 1 on its own, then a straight read of lines 1-2
await p.click('#stChip');await wait(1200);
const row=async i=>{await p.click('#lines .ln[data-i="'+i+'"]');await wait(250);await ev(()=>document.activeElement&&document.activeElement.blur())};
await p.selectOption('#modeSel','line');await row(0);await key('r');await wait(1500);await key('r');await wait(1500);
await ev(()=>{const pk=document.getElementById('pick');if(pk&&!pk.hidden)document.getElementById('pkClose')&&document.getElementById('pkClose').click()});
await p.selectOption('#modeSel','run');await row(0);await key('r');await wait(2000);await key('ArrowDown');await wait(1800);await key('r');await wait(2000);
log('takes before',await ev(()=>window.__T.sc().clips.map(c=>c.mode+':'+(c.cue+1)+'-'+((c.cueEnd!=null?c.cueEnd:c.cue)+1)+(c.muted?' aside':''))));
// the Hub changes the script in the folder; the booth picks it up by itself (next scan)
await put(NEW);await ev(()=>{window.__T.XS.at=0});await ev(()=>window.__T.xsScan(true));await wait(900);
const after=await ev(()=>({script:window.__T.st().script.split('\n').slice(0,3).join(' / '),lines:window.__T.scenes()[0].lines.map(l=>l.text),screen:[...document.querySelectorAll('#lines .ln')].map(x=>x.innerText.replace(/\s+/g,' ').slice(0,60)),clips:window.__T.sc().clips.map(c=>c.mode+':'+(c.cue+1)+'-'+((c.cueEnd!=null?c.cueEnd:c.cue)+1)+(c.muted?' aside':'')),toast:document.getElementById('toast').textContent}));
log('after the folder change',after);
log('script came in by itself',after.lines[0]==='Went fishing at the retention pond behind Walmart.'&&after.lines.length===4);
log('the Record page shows the new line 1',/Went fishing at the retention pond/.test(after.screen[0]||''));
log('tonight\'s takes of the old words are set aside',after.clips.every(c=>/aside/.test(c)));
log('he is told',/new script from the folder is in/.test(after.toast)&&!/check Tracks/.test(after.toast));
// an edit made in the booth isn't overwritten by the next scan
await p.click('#bEditScript');await ev(()=>{const t=document.getElementById('scriptTa');t.value=t.value.replace('Should have tossed him back.','Should have thrown him back.')});await p.click('#bScriptApply');await wait(400);
await ev(()=>{window.__T.XS.at=0});await ev(()=>window.__T.xsScan(true));await wait(600);
log('an edit made in the booth survives the next scan',await ev(()=>/thrown him back/.test(window.__T.st().script)));
// Refresh: saves, reloads past the cache, no "leave site?" prompt, the new script is still there
await ev(()=>{const t=window.__T;t.markDirty&&t.markDirty()});
countD=true;const nav=p.waitForNavigation({timeout:20000});await p.click('#bRefresh');await nav.catch(()=>{});await p.waitForFunction(()=>window.__T&&window.LVM);await wait(1500);
log('no "leave site?" prompt',dialogs===0);countD=false;
log('the address is clean after the refresh',await ev(()=>!/fresh=/.test(location.href)));
log('after refresh: still David with the new line 1',await ev(()=>window.LVM.story().title==='David'&&window.__T.scenes()[0].lines[0].text==='Went fishing at the retention pond behind Walmart.'));
log('after refresh: the booth edit is kept',await ev(()=>/thrown him back/.test(window.__T.st().script)));
// recording while refreshing is refused
if(!await ev(()=>!!window.__T.A.stream)){await p.click('#stChip');await wait(1200)}await p.selectOption('#modeSel','line');await row(0);await key('r');await wait(800);await p.click('#bRefresh');await wait(400);
log('refresh refuses while recording',await ev(()=>window.__T.A.recording&&/Stop recording first/.test(document.getElementById('toast').textContent)));await key('r');await wait(800);
await p.screenshot({path:process.argv[2]||'script.png'});
const bad=Object.entries(R).filter(([k,v])=>v===false);console.log(bad.length?'FAIL '+bad.map(x=>x[0]).join(' | '):'PASS');console.log('ERR',errs.join('\n')||'none');await b.close()})();
