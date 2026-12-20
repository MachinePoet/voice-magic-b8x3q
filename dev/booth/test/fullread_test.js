// Dec 18: the read Voice Magic leaves for GPT was half rate. It was made for timing, and Boss was mixed from it, so every voice in that film had nothing above 12 kHz. It's the full-quality voice now, in the same places.
const { chromium } = require('playwright');
(async()=>{let bad=0;const errs=[],ok=(w,c,x)=>{console.log((c?'ok   ':'FAIL ')+w+(c||x===undefined?'':'  '+JSON.stringify(x).slice(0,500)));if(!c)bad++};
const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:1500,height:950}}),p=await ctx.newPage();p.on('pageerror',e=>errs.push(e.message));
await p.addInitScript(()=>{localStorage.setItem('mpbooth.help7','1');window.showDirectoryPicker=async()=>(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true})});
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.__T&&window.LVM&&window.__T.S.story);await p.waitForTimeout(400);
const ev=(f,a)=>p.evaluate(f,a);await p.evaluate(()=>document.querySelector('#bFolder,#bFsPick,[data-a="folder"]'));
await ev(async()=>{const b=[...document.querySelectorAll('button')].find(b=>/choose (my|your|the)? ?(recordings )?folder|connect (my|your|the)? ?folder|pick (my|your|the)? ?folder/i.test(b.textContent));window.__btn=b?b.id||b.textContent:null;if(b)b.click()});await p.waitForTimeout(900);
ok('his folder is open',await ev(()=>window.__T.FS.state)==='ok',[await ev(()=>window.__T.FS.state),await ev(()=>window.__btn)]);
/* two lines: a low note and a very high one (15 kHz), the kind of detail an "s" is made of */
await ev(async()=>{const X=window.__T,sr=48000;X.applyScriptText(X.S.story,'## One\nMP: Nine small ovens.\nMP: Flour on the floor.');await X.openScene(0);const s=X.sc(),tr=s.tracks.find(t=>t.name==='MP');s.clips=[];
 [0,1].forEach(i=>{const d=new Float32Array(sr*2);for(let q=0;q<d.length;q++){const t=q/sr;if(t>0.3&&t<1.5)d[q]=0.2*Math.sin(2*Math.PI*300*t)+0.1*Math.sin(2*Math.PI*15000*t)}X.addTake('tk'+i,d,sr);s.clips.push({id:'c'+i,trackId:tr.id,takeId:'tk'+i,name:'Line '+(i+1)+' · take 1',cue:i,cueEnd:i,start:0.5+i*2.5,in:0.2,out:1.7,muted:false,mode:'line',takeNo:1,local:true})});X.mixOf().cues=[];X.markDirty()});
const read=()=>ev(async()=>{const r=await(await navigator.storage.getDirectory()).getDirectoryHandle('raw',{create:true});const find=async(d,path)=>{for await(const[n,h]of d.entries()){if(h.kind==='directory'){const x=await find(h,path+n+'/');if(x)return x}else if(/\.read\.wav$/.test(n))return{path:path+n,h}}return null};const f=await find(r,'');if(!f)return null;
  const b=await(await f.h.getFile()).arrayBuffer(),v=new DataView(b),sr=v.getUint32(24,true),n=(b.byteLength-44)/2,x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=v.getInt16(44+i*2,true)/32768;
  const tone=(f0,a,z)=>{let c=0,s=0;const i0=Math.round(a*sr),i1=Math.min(n,Math.round(z*sr));for(let i=i0;i<i1;i++){c+=x[i]*Math.cos(2*Math.PI*f0*i/sr);s+=x[i]*Math.sin(2*Math.PI*f0*i/sr)}return 2*Math.hypot(c,s)/(i1-i0)};
  let on=-1;for(let i=0;i<n;i++)if(Math.abs(x[i])>0.05){on=i/sr;break}return{path:f.path,sr,ch:v.getUint16(22,true),low:tone(300,0.8,1.6),high:sr>30000?tone(15000,0.8,1.6):0,on,len:n/sr}});
let r=null;for(let k=0;k<24&&!r;k++){await p.waitForTimeout(1000);r=await read()}
ok('the read is beside the mix plan',!!r&&/mix\/scene-01\.read\.wav$/.test(r.path),r);ok('at 48 kHz, one channel',r&&r.sr===48000&&r.ch===1,r);ok('with the top of the voice in it',r&&r.high/r.low>0.4,r);ok('and the line where it was',r&&Math.abs(r.on-0.6)<0.02,r);
ok('the guide in his folder says so',await ev(()=>/mono, 48 kHz, full quality/.test(document.documentElement.innerHTML)));
ok('no errors on the page',!errs.length,errs);console.log('ERR',errs.join(' | ')||'none');console.log(bad?'FAIL':'PASS');await b.close();process.exit(bad?1:0)})();
