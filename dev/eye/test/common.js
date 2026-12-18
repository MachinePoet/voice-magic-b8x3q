// Shared by Eye Magic's and Progress's tests: an invented title (The Night Ferry), its read, its mix and its board, and the way tests report.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path'),mock=require('./mockfs.js');
const PORT=+process.env.EPORT||8769,ID='night-ferry',ART=__dirname+'/made-up/',b64=x=>Buffer.from(x).toString('base64'),pic=n=>fs.readFileSync(ART+n).toString('base64'),r3=x=>Math.round(x*1000)/1000;
const LINES=[['MACHINE POET','The ferry leaves at midnight and nobody ever asks where it goes.'],['MACHINE POET','A heron takes the tickets.'],['MACHINE POET','He bites each one twice.'],['MACHINE POET','Twice for luck, he says.'],
  ['HERON','You are carrying far too much luggage for Tuesday.'],['MACHINE POET','I only brought a lamp.'],['MACHINE POET','He weighed it like a fish.'],['MACHINE POET','The river kept the change.']];
const fm=(o={})=>`---\ntitle: ${o.title||'The Night Ferry'}\nid: ${o.id||ID}\nnote: 112\ngroup: Shorts\norder: 1\nstatus: ${o.status||'working'}\n---\n`;
const script=(o={})=>fm(o)+`## ${o.title||'The Night Ferry'}\n`+LINES.slice(0,o.n||8).map(l=>l.join(': ')+'\n').join('')+(o.extra||'');
/* the read: each word 0.33 s, half a second between lines */
function timing(n=8,t0=0.5){let t=t0;return LINES.slice(0,n).map(([who,text],i)=>{const ws=text.split(' ').map(w=>{const x={word:w,at:r3(t),end:r3(t+0.29)};t+=0.33;return x});const L={line:i+1,who,text,start:ws[0].at,end:ws[ws.length-1].end,words:ws};t+=0.5;return L})}
const plan=(n=8)=>({format:'lazarus-booth-mix/1',updatedBy:'booth',story:'The Night Ferry',titleId:ID,scene:1,lines:timing(n),cues:[],notes:[]});
function wav(sec,f,sr=24000,ch=1){const n=Math.round(sec*sr),b=Buffer.alloc(44+n*2*ch);b.write('RIFF',0);b.writeUInt32LE(36+n*2*ch,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(ch,22);b.writeUInt32LE(sr,24);b.writeUInt32LE(sr*2*ch,28);b.writeUInt16LE(2*ch,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*2*ch,40);
  for(let i=0;i<n;i++){const v=Math.max(-32767,Math.min(32767,Math.round(f(i/sr)*32767)));for(let c=0;c<ch;c++)b.writeInt16LE(v,44+(i*ch+c)*2)}return b}
const voice=(ls,g=0.3)=>{const ws=ls.flatMap(l=>l.words);return t=>{const w=ws.find(w=>t>=w.at&&t<w.end);return w?g*Math.sin(Math.PI*(t-w.at)/(w.end-w.at))*Math.sin(2*Math.PI*165*t):0.0004*Math.sin(t*997)}};
const readEnd=(n=8)=>{const L=timing(n);return L[L.length-1].end+0.5};
/* the board: eight shots on four paintings, the heron a layer with a blink and nine mouths, every shot moving */
const F=(x,y,w)=>({x,y,w,h:r3(w*16/9)});
function board(o={}){const L=timing(o.n||8),P=o.places!==false,S=[['dock',1,1,F(80,0,864),F(60,120,700)],['ticket_desk',1,7,F(80,0,864),F(160,200,640)],['ticket_desk',2,1,F(260,300,560),F(80,0,864)],['river',3,1,F(80,0,864),F(120,160,760)],['scale',5,1,F(160,200,640),F(80,0,864)],['dock',6,1,F(200,200,600),F(80,0,864)],['scale',7,1,F(80,0,864),F(200,260,560)],['river',8,1,F(120,160,760),F(80,0,864)]];
  const shots=S.filter(s=>s[1]<=(o.n||8)).map(([p,line,word,start,end],i)=>({id:'nf-'+(i+1),scene:1,name:'',autoName:true,painting:'from-gpt/'+p+'.png',start,end,ease:'smooth',cue:{line,word,offset:0,...(P?{t:L[line-1].words[word-1].at}:{})},hold:false,note:'',layers:i===0&&o.layers!==false?[{file:'from-gpt/dock_layer-heron.png',depth:5,life:'idle',move:null}]:[],plate:i===0&&o.layers!==false?'from-gpt/dock_plate.png':null}));
  return{format:'lazarus-board/1',short:'The Night Ferry',shortId:ID,titleId:ID,version:o.v||1,status:o.status||'draft',captions:true,read:null,kinds:{},updatedAt:'2026-12-10T08:00:00.000Z',updatedBy:'board',shots,...(P?{place:L.map(l=>({scene:1,line:l.line,start:l.start,end:l.end,...(o.words?{text:l.text}:{})}))}:{}),...(o.more||{})}}
const BOARD=`titles/${ID}/board/${ID}_board_v1.board.json`,CUTDIR=`titles/${ID}/cut/`;
function files(o={}){const n=o.n||8,f={};f[`rec/scripts/${ID}.md`]=b64(script({n,...(o.script||{})}));
  if(o.read!==false){f[`rec/${ID}/mix/scene-01.mix.json`]=b64(JSON.stringify(plan(n)));f[`rec/${ID}/mix/scene-01.read.wav`]=b64(wav(readEnd(n),voice(timing(n))))}
  if(o.board!==false)f[BOARD]=b64(JSON.stringify(o.boardDoc||board({n,...(o.b||{})}),null,2));
  for(const p of ['dock','ticket_desk','river','scale','dock_plate','dock_layer-heron','dock_layer-heron-blink',...'ABCDEFGHX'.split('').map(k=>'dock_layer-heron-mouth-'+k)])f[`titles/${ID}/from-gpt/${p}.png`]=pic(p+'.png');
  if(o.mix!==false){const d=`titles/${ID}/sound/2026-12-11_${ID}_s01_mix_v1/2026-12-11_${ID}_s01_mix_v1`;f[d+'.wav']=b64(wav(readEnd(n)+0.5,t=>voice(timing(n),0.32)(t-0.5)+0.02*Math.sin(2*Math.PI*110*t),24000,2));f[d+'.mix.json']=b64(JSON.stringify({format:'lazarus-booth-mix/1',picture:null}))}
  return{...f,...(o.add||{})}}
/* how a test reports: ok blocks the gate when false. known is a bug that's been found and waits for the author's word: it never blocks, and the gate lists it. */
const R={bad:0},errs=[],live=[];
const ok=(what,c,seen)=>{console.log((c?'ok   ':'FAIL ')+what+(c||seen===undefined?'':'  (saw '+JSON.stringify(seen)+')'));if(!c)R.bad++;return!!c};
const known=(what,c,seen)=>console.log((c?'ok   ':'KNOWN ')+what);const note=(k,v)=>console.log('     '+k+(v===undefined?'':' = '+(typeof v==='string'?v:JSON.stringify(v))));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b),near=(a,b,t=0.01)=>typeof a==='number'&&Math.abs(a-b)<=t;
const READY={board:'window.LZB&&LZB.BD.doc&&LZB.TM.lines.length',slice:'window.LZS&&LZS.CUT.doc&&LZS.T_().length',eye:'window.EYEM&&EYEM.EYE.ready.board&&EYEM.EYE.shortOf.board',progress:'window.LZP&&LZP.PG.at&&!LZP.PG.busy'};
async function open(app,o={}){const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});live.push(b);const ctx=await b.newContext({viewport:{width:o.w||1700,height:o.h||1100},acceptDownloads:true}),p=await ctx.newPage(),away=[];
  p.on('pageerror',e=>errs.push(app+': '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED|ERR_TUNNEL|AudioContext|404/.test(m.text()))errs.push(app+': '+m.text())});p.on('dialog',d=>d.accept().catch(()=>{}));
  await ctx.route(u=>u.hostname!=='localhost',r=>{const u=r.request().url();if(!/fonts\.(googleapis|gstatic)\.com/.test(u))away.push(u);return r.abort()});
  await p.addInitScript(mock(o.files||files(o.f||{})));await p.addInitScript(`window.__MB_URL='http://localhost:${PORT}/mb/mediabunny.min.mjs'`);if(o.init)await p.addInitScript(o.init);
  await p.goto(`http://localhost:${PORT}/${app}/${o.q!=null?o.q:'?short='+ID}`);if(o.ready!==false)await p.waitForFunction(o.ready||READY[app],null,{timeout:40000});await p.waitForTimeout(o.settle==null?1000:o.settle);
  return{b,p,away,ev:(f,a)=>p.evaluate(f,a),wait:ms=>p.waitForTimeout(ms),writes:()=>p.evaluate(()=>__WR.map(w=>w.path)),read:k=>p.evaluate(k=>__READ(k),k),json:async k=>{const t=await p.evaluate(k=>__READ(k),k);try{return JSON.parse(t)}catch(e){return null}},
    bytes:async k=>Buffer.from(await p.evaluate(k=>{let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));return btoa(s)},k),'base64'),
    dump:()=>p.evaluate(()=>{const o={};for(const k in __FS){let s='';const u=__FS[k].data;for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode.apply(null,u.subarray(i,i+32768));o[k]=btoa(s)}return o}),
    shot:n=>p.screenshot({path:__dirname+'/shots/'+n+'.png'})}}
const until=async(x,f,ms=15000)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return true;await x.wait(150)}return false};
async function test(fn){try{await fn()}catch(e){console.log('FAIL the test broke: '+String(e&&e.stack||e).split('\n').slice(0,4).join(' / '));R.bad++}
  console.log('ERR '+(errs.length?[...new Set(errs)].join(' | '):'none'));for(const b of live)await b.close().catch(()=>{});process.exit(R.bad||errs.length?1:0)}
function probe(file){const o=JSON.parse(require('child_process').execFileSync('ffprobe',['-v','error','-count_frames','-show_entries','stream=codec_type,codec_name,width,height,nb_read_frames,avg_frame_rate:format=duration','-of','json',file]).toString());const v=o.streams.find(s=>s.codec_type==='video')||{},a=o.streams.find(s=>s.codec_type==='audio');return{w:v.width,h:v.height,codec:v.codec_name,frames:+v.nb_read_frames,fps:v.avg_frame_rate,audio:a?a.codec_name:null,dur:+o.format.duration}}
module.exports={ID,BOARD,CUTDIR,LINES,ART,F,b64,pic,script,fm,timing,plan,wav,voice,readEnd,board,files,ok,known,note,same,near,open,until,test,probe,r3,errs};
