// Two Eye Magic windows on one title (two tabs, or two computers through Drive), both working on it. Neither loses anything, and they don't chase each other.
const {open,test,ok,same,files,BOARD,CUTDIR,until,ID}=require('./common');
test(async()=>{
  const s0=await open('slice');await s0.ev(()=>LZS.cutChange(()=>{LZS.CUT.doc.finish.grain=0.3}));await until(s0,async()=>(await s0.writes()).length>0);await s0.wait(300);const CUT1=await s0.dump();await s0.b.close();
  for(const app of['board','slice']){const n=(app==='board'?'Board':'Finish')+': ',re=app==='board'?/_board_v(\d+)\.board\.json$/:/_cut_v(\d+)\.cut\.json$/;
    // one page holding two copies of the app, with one folder between them
    const x=await open('..',{q:'',ready:'true',files:app==='board'?files():CUT1});await x.ev(app=>{for(const k of['a','b']){const f=document.createElement('iframe');f.name=k;f.style.cssText='width:1500px;height:1000px';f.src='/'+app+'/?short=night-ferry';document.body.append(f)}},app);
    const V=app==='board'?'LZB.BD':'LZS.CUT',fr=k=>x.p.frame({name:k});for(const k of['a','b'])await until(x,async()=>fr(k)&&await fr(k).evaluate(V=>{try{return!!eval(V).doc&&!eval(V).opening}catch(e){return false}},V).catch(()=>false),30000);await x.wait(800);
    const edit=(k,i,t)=>fr(k).evaluate(([app,i,t])=>{const f=()=>{(app==='board'?LZB.BD:LZS.CUT).doc.shots[i].note=t};app==='board'?change(f,true):LZS.cutChange(f)},[app,i,t]),notes=k=>fr(k).evaluate(V=>eval(V).doc.shots.map(s=>s.note).filter(Boolean).join(),V),bar=k=>fr(k).evaluate(()=>{const e=document.getElementById('prop');return e.hidden?'':e.innerText});
    const vs=async()=>{const d=await x.dump(),o={};for(const k in d){const m=k.match(re);if(m)o[m[1]]=Buffer.from(d[k],'base64').toString()}return o},all=async()=>Object.values(await vs()).map(t=>JSON.parse(t).shots.map(s=>s.note).filter(Boolean).join());
    await edit('a',1,'from A');ok(n+'what he does in one window shows up in the other, if he hasn\'t touched that one',await until(x,async()=>await notes('b')==='from A',12000),await notes('b'));
    await edit('b',2,'from B');await x.wait(2000);await edit('a',3,'A again');await x.wait(16000);const was=Object.keys(await vs()).length,v=await all();
    ok(n+'working in both: everything from both is in a file',v.some(t=>/from B/.test(t))&&v.some(t=>/A again/.test(t)),v);ok(n+'each window still shows its own work',/from B/.test(await notes('b'))&&/A again/.test(await notes('a')),[await notes('a'),await notes('b')]);
    ok(n+'and each offers the other\'s',/another eye magic window/i.test(await bar('a')+' ')||/another eye magic window/i.test(await bar('b')),[await bar('a'),await bar('b')]);
    await x.wait(14000);const now=Object.keys(await vs()).length;ok(n+'left alone, they stop: no new versions by themselves ('+now+' in all)',now===was&&now<=6,[was,now]);await x.b.close()}
});
