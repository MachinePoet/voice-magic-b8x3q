// The rehearsal before a release: every real title goes through the pages that are live and the new ones, and everything they make of it is compared.
//   node compare_builds.js <folder of the old pages> <folder of the new pages>     (each laid out as served: board/, slice/, eye/, progress/)
// It needs the private fixtures and prints only titles and counts, never his words.
const fs=require('fs'),path=require('path'),http=require('http'),crypto=require('crypto'),{chromium}=require('playwright'),mock=require('./mockfs.js');const [OLD,NEW]=process.argv.slice(2);
// Put today's scripts and mixes in private/today (scripts/*.md, mix/<title>/scene-01.mix.json) and it uses those in place of the older ones.
const FX=__dirname+'/../private/fixtures/',DAY=__dirname+'/../private/today/',today=fs.existsSync(DAY+'scripts'),SC=today?DAY+'scripts/':__dirname+'/../../booth/private/fixtures/scripts/',b64=x=>Buffer.from(x).toString('base64'),pic=n=>fs.readFileSync(__dirname+'/made-up/'+n).toString('base64'),rd=f=>fs.readFileSync(f,'utf8');
const serve=(dir,port)=>new Promise(r=>{const s=http.createServer((q,a)=>{let p=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(p.endsWith('/'))p+='index.html';fs.readFile(p,(e,d)=>{a.writeHead(e?404:200,{'content-type':/html$/.test(p)?'text/html':'text/javascript'});a.end(d||'')})}).listen(port,()=>r(s))});
/* ids are random and times are now: they're put aside, everything else has to match */
const clean=t=>{const ids=new Map();return t.replace(/"(updatedAt|at|savedAt|created|checkedAt)":\s*"\d{4}-[^"]+"/g,'"$1":"now"').replace(/"id":\s*"([^"]+)"/g,(m,i)=>{if(!ids.has(i))ids.set(i,'#'+ids.size);return'"id":"'+ids.get(i)+'"'})};
const fm=t=>Object.fromEntries((t.match(/^---\n([\s\S]*?)\n---/)||['',''])[1].split('\n').map(l=>[l.slice(0,l.indexOf(':')).trim(),l.slice(l.indexOf(':')+1).trim()]));
const cases=[];for(const f of fs.readdirSync(SC).filter(f=>/\.md$/.test(f)&&!/^readme/i.test(f))){const t=rd(SC+f).replace(/\r/g,''),m=fm(t),id=m.id||f.replace(/\.md$/,'');cases.push({name:id,id,tid:m.titleId||id,done:/done/i.test(m.status||''),files:{['rec/scripts/'+f]:b64(t)}})}
const of=id=>cases.find(c=>c.id===id),more=(id,name,add)=>{const c=of(id);if(c)cases.push({...c,name,files:{...c.files,...add(c)}})},plan=b64(rd(FX+'david_scene-01.mix.json'));
more('david','david with its real mix plan',c=>({[`rec/${c.tid}/mix/scene-01.mix.json`]:plan}));
if(today&&fs.existsSync(DAY+'mix'))for(const t of fs.readdirSync(DAY+'mix')){const c=cases.find(c=>c.tid===t);if(c)more(c.id,c.name+' with its mixes from today',c=>Object.fromEntries(fs.readdirSync(DAY+'mix/'+t).map(f=>[`rec/${t}/mix/${f}`,b64(rd(DAY+'mix/'+t+'/'+f))])))}
const bdir=c=>c.done?`titles/board-tests/${c.tid}/`:`titles/${c.tid}/board/`;
(async()=>{const A=await serve(OLD,8791),B=await serve(NEW,8792),b=await chromium.launch();let bad=0,n=0;
  const run=async(port,app,c,files)=>{const ctx=await b.newContext({viewport:{width:1500,height:950}}),p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));await ctx.route(u=>u.hostname!=='localhost',r=>r.abort());await p.addInitScript(mock(files));await p.goto(`http://localhost:${port}/${app}/?short=${c.id}`);
    await p.waitForFunction(app==='board'?'window.LZB&&LZB.BD.doc&&LZB.TM.lines.length':'window.LZS&&LZS.CUT.doc&&LZS.TM.lines.length',null,{timeout:30000});await p.waitForTimeout(900);
    const seen=await p.evaluate(app=>JSON.stringify(app==='board'?{doc:LZB.BD.doc,ver:LZB.BD.ver,lines:LZB.TM.lines,shots:LZB.timed().map(x=>[x.n,x.at,x.end])}:{doc:LZS.CUT.doc,ver:LZS.CUT.ver,lines:LZS.TM.lines,shots:LZS.T_().map(x=>[x.n,x.at,x.end])}),app);
    await p.evaluate(app=>app==='board'?change(()=>{LZB.BD.doc.shots[0].note='rehearsal'},true):LZS.cutChange(()=>{LZS.CUT.doc.finish.grain=0.31}),app);await p.waitForTimeout(2300);
    const saved=await p.evaluate(()=>{const o={};for(const w of __WR)o[w.path]=__READ(w.path);return o}),dump=await p.evaluate(()=>{const o={};for(const k in __FS){let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));o[k]=btoa(s)}return o});await ctx.close();
    return{seen:clean(seen),saved:Object.fromEntries(Object.entries(saved).map(([k,v])=>[k,clean(v||'')])),dump,errs}};
  for(const c of cases){const f={...c.files,[`titles/${c.tid}/from-gpt/dock.png`]:pic('dock.png')},res=[];
    for(const app of['board','slice']){const from=app==='board'?f:res[0].dump;const o=await run(8791,app,c,from),w=await run(8792,app,c,from);if(app==='board')res.push(o);n++;
      const diff=[];if(o.seen!==w.seen)diff.push('what opens');if(JSON.stringify(o.saved)!==JSON.stringify(w.saved))diff.push('what is saved ('+Object.keys(o.saved).length+' files, '+Object.keys(w.saved).length+' files)');if(w.errs.length)diff.push('errors: '+w.errs[0]);
      if(diff.length){bad++;console.log('DIFFERENT '+c.name+' · '+app+': '+diff.join(', '))}}}
  console.log(bad?'FAIL '+bad+' of '+n+' openings came out different':'PASS '+cases.length+' real titles, '+n+' openings in each version: everything opens and saves the same');await b.close();A.close();B.close();process.exit(bad?1:0)})();
