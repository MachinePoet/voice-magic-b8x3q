require('./judge');
const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1440,height:900}});const errs=[];
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|AudioContext/.test(m.text()))errs.push(m.text())});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
const files={};for(const f of fs.readdirSync('made-up/scripts'))files['scripts/'+f]=fs.readFileSync('made-up/scripts/'+f,'utf8');
const out=await p.evaluate(async files=>{const X=window.__T;const store={};for(const k in files)store[k]={data:files[k],t:Date.now()-60000};window.__store=store;
  const fileOf=k=>new File([store[k].data],k.split('/').pop(),{lastModified:store[k].t});
  const dirAt=pre=>({kind:'directory',async getDirectoryHandle(n){const q=pre+n+'/';if(!Object.keys(store).some(k=>k.startsWith(q)))throw Object.assign(new Error('nf'),{name:'NotFoundError'});return dirAt(q)},
    async getFileHandle(n){const k=pre+n;if(!store[k])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return{kind:'file',getFile:async()=>fileOf(k)}},
    async*entries(){const seen=new Set();for(const k of Object.keys(store)){if(!k.startsWith(pre))continue;const rest=k.slice(pre.length),n=rest.split('/')[0];if(seen.has(n))continue;seen.add(n);yield [n,rest.includes('/')?dirAt(pre+n+'/'):{kind:'file',getFile:async()=>fileOf(pre+n)}]}}});
  X.FS.dir=Object.assign(dirAt(''),{name:'raw'});X.FS.state='ok';
  X.setFS(async(path,data)=>{store[path]={data:typeof data==='string'?data:new TextDecoder().decode(data),t:Date.now()}},async path=>{if(!store[path])throw Object.assign(new Error('nf'),{name:'NotFoundError'});return fileOf(path)});
  await X.xsScan(true);
  const groups=[...document.querySelectorAll('#storySel optgroup')].map(g=>g.label+': '+[...g.children].map(o=>o.textContent).join(' | '));
  await X.openScene(0);document.getElementById('storySel').value='x-harbor';document.getElementById('storySel').dispatchEvent(new Event('change'));await new Promise(r=>setTimeout(r,500));
  const cast=X.castOf('MACHINE POET').voiceName;
  // GPT drops a proposal
  store['harbor/mix/scene-01.from-gpt-v1.json']={data:JSON.stringify({updatedBy:'gpt',cues:[{lane:'ambience',sound:'harbor-ambience',line:1,offset:-1,gain:-8,loop:true,fadeIn:1},{lane:'effects',sound:'brass-bell-ring',line:3,offset:0.2}]}),t:Date.now()+1000};
  const got=await X.pullProposal();
  return {groups,cast,story:window.LVM.story().title,got,cues:X.mixOf().cues.map(q=>q.lane+':'+q.sound+':'+q.line),planWritten:!!store['harbor/mix/scene-01.mix.json'],toast:document.getElementById('toast').textContent}},files);
console.log(JSON.stringify(out,null,1));console.log('ERR',errs.join('\n')||'none');await b.close()})();
