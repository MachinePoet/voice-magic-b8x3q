require('./judge');
const { chromium } = require('playwright');const fs=require('fs');
const vid=fs.readFileSync(__dirname+'/made-up/cut-12s.webm').toString('base64');
(async()=>{const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--autoplay-policy=no-user-gesture-required']});
const p=await b.newPage({viewport:{width:1700,height:1100}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(v=>{const u=Uint8Array.from(atob(v),c=>c.charCodeAt(0));const files={};
  const fh=(n,d)=>({kind:'file',name:n,async getFile(){return new File([d],n,{type:/json$/.test(n)?'application/json':'video/mp4',lastModified:1})}});
  const dir=(pre)=>({kind:'directory',async getDirectoryHandle(n){const q=pre?pre+'/'+n:n;if(!Object.keys(files).some(k=>k.startsWith(q+'/')))throw new DOMException('nf','NotFoundError');return dir(q)},
    async*entries(){for(const k of Object.keys(files)){if(!k.startsWith(pre+'/'))continue;const r=k.slice(pre.length+1);if(!r.includes('/'))yield[r,fh(r,files[k])]}}});
  window.__ADDF=(k,txt)=>{files[k]=txt!=null?new TextEncoder().encode(txt):u};window.__LVM_TITLES=dir('')},vid);
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM);await p.waitForTimeout(500);
await p.evaluate(()=>{const h=document.getElementById('help');if(!h.hidden)document.getElementById('hClose').click()});
await p.click('#bEditScript');await p.fill('#scriptTa','## One\nMP: The bakery opens before the sun.\nMP: Nine ovens.\nMP: Flour here, flour there.');await p.click('#bScriptApply');await p.waitForTimeout(500);
const tid=await p.evaluate(()=>window.__T.storyDef(window.__T.S.story).titleId);
await p.evaluate(t=>{window.__ADDF(t+'/board/'+t+'_board_v1.board.json',JSON.stringify({place:[{scene:1,line:1,start:4,end:5.5},{scene:1,line:2,start:7,end:8},{scene:1,line:3,start:10,end:11.5}]}))},tid);
// a straight read: click, line 1 (0.8-2.2), air, line 2 (2.9-3.6), air, line 3 (4.4-5.9), stop click
await p.evaluate(()=>{const T=window.__T,sr=48000,d=new Float32Array(sr*7);const tone=(a,b)=>{for(let i=Math.round(a*sr);i<Math.round(b*sr);i++)d[i]=0.25*Math.sin(i/sr*2*Math.PI*180)*(0.6+0.4*Math.sin(i/sr*2*Math.PI*3))};
  for(let i=0;i<d.length;i++)d[i]=0.003*(Math.random()*2-1);const click=a=>{for(let i=0;i<240;i++)d[Math.round(a*sr)+i]=0.8*(i%2?1:-1)};click(0.2);tone(0.8,2.2);tone(2.9,3.6);tone(4.4,5.9);click(6.6);
  T.addTake('run1',d,sr);const s=T.sc(),tr=s.tracks.find(x=>x.name==='MP');s.clips.push({id:'c1',trackId:tr.id,takeId:'run1',start:0,in:0,out:7,cue:0,cueEnd:2,mode:'run',takeNo:1,muted:false,at:Date.now(),name:'Run · take 1'})});
await p.selectOption('#armSel',{label:'MP'}).catch(()=>{});await p.selectOption('#modeSel','pic');await p.waitForTimeout(1500);
await p.click('#tpTidy');await p.waitForTimeout(1500);
console.log('toast',await p.evaluate(()=>{const t=document.querySelector('.toast,#toast');return t?t.innerText:''}));
console.log('clips',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.map(c=>({cue:c.cue,cueEnd:c.cueEnd,start:c.start,in:c.in,out:c.out,muted:c.muted})))));
await p.click('#tpTidy');await p.waitForTimeout(1000);
console.log('again',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,in:c.in,out:c.out})))));
// the mix: soft edges and room tone in the gaps
const mixr=await p.evaluate(async()=>{const T=window.__T,si=T.S.scene;await T.prepareMix(false,si);const sr=48000,n=sr*12;
  const run=async room=>{T.mixOf().room=room;const oc=new OfflineAudioContext(2,n,sr);const g=T.buildMix(oc,{from:0,when:0,until:12,conv:false},si);g.bus.dlg.connect(oc.destination);const r=await oc.startRendering();return r.getChannelData(0)};
  const rms=(d,a,b)=>{let q=0,k=0;for(let i=Math.round(a*sr);i<Math.round(b*sr);i++){q+=d[i]*d[i];k++}return 20*Math.log10(Math.sqrt(q/k)+1e-12)};
  const on=await run(true),off=await run(false);
  const jump=(d,t)=>{const i=Math.round(t*sr);let m=0;for(let j=i-48;j<i+48;j++)m=Math.max(m,Math.abs(d[j+1]-d[j]));return +m.toFixed(4)};
  return{gapRoomOn:+rms(on,6.2,6.8).toFixed(1),gapRoomOff:+rms(off,6.2,6.8).toFixed(1),inLine:+rms(on,4.5,5.5).toFixed(1),beforeAll:+rms(on,0,3).toFixed(1),edgeJumpAtLine1:jump(off,4.0)}});
console.log('room',JSON.stringify(await p.evaluate(()=>{const T=window.__T;const r=T.roomBuf(T.S.scene,false);if(!r)return null;const d=r.buf.getChannelData(0);let m=0,q=0;for(const x of d){m=Math.max(m,Math.abs(x));q+=x*x}return{len:d.length,peak:m,rms:Math.sqrt(q/d.length),lg:T.dlgItems().map(i=>i.c.id)}})));
console.log('mix',JSON.stringify(mixr));
// spacing on a picture-led scene: only the next line moves
await p.click('#nav button[data-page="mix"]');await p.waitForTimeout(900);
await p.evaluate(()=>{window.__T.MX.adj(0,0.3)});await p.waitForTimeout(400);
console.log('after join +0.3',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start})))));
// overlapping lines like the Bakery script's: widening must still widen
await p.evaluate(()=>{const cs=window.__T.sc().clips.filter(c=>!c.muted).sort((a,b)=>a.start-b.start);cs[2].start=+(cs[1].start+(cs[1].out-cs[1].in)-0.07).toFixed(3)});
const g0=await p.evaluate(()=>{const cs=window.__T.sc().clips.filter(c=>!c.muted).sort((a,b)=>a.start-b.start);return [cs[1].start,cs[2].start]});
await p.evaluate(()=>{window.__T.MX.adj(0,0.2)});await p.waitForTimeout(300);
console.log('widen with overlap',JSON.stringify(g0),'->',JSON.stringify(await p.evaluate(()=>{const cs=window.__T.sc().clips.filter(c=>!c.muted).sort((a,b)=>a.start-b.start);return cs.map(c=>[c.start,+(c.start+c.out-c.in).toFixed(3)])})));
await p.evaluate(()=>{window.__T.MX.adj(1,5)});await p.waitForTimeout(300);
console.log('can\'t run into the next line',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,end:+(c.start+c.out-c.in).toFixed(2)})))));
// a piece cut at the wrong pause gets re-cut; a line he moved keeps its spot
await p.click('#nav button[data-page="record"]');await p.waitForTimeout(500);
await p.evaluate(()=>{const cs=window.__T.sc().clips.filter(c=>!c.muted&&c.fromRun);const c1=cs.find(c=>c.cue===1),c2=cs.find(c=>c.cue===2);c1.in=2.75;c1.out=6.2;c2.in=6.3;c2.out=7})
await p.click('#tpTidy');await p.waitForTimeout(1200);
console.log('recut',JSON.stringify(await p.evaluate(()=>window.__T.sc().clips.filter(c=>!c.muted).map(c=>({cue:c.cue,start:c.start,in:c.in,out:c.out})))));
console.log('ERR',errs.join(' | ')||'none');await b.close()})();
