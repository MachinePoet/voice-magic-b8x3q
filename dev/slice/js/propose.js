/* ---------- proposals: agents write a whole cut beside the real one; the author keeps it change by change ---------- */
const PROP={seen:new Map(),cur:null,keep:new Set()};
async function checkProposals(){
  if(!CUT.doc||REND.on||!F.titlesOk)return;if(!CUT.dir){try{CUT.dir=await dirAt(F.titles,cutDirPath(SH.def))}catch(e){return}}const def=SH.def,re=new RegExp('^'+def.titleId.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'_cut\\.from-([a-z0-9]+)-v(\\d+)\\.json$','i');
  const done=CUT.doc.proposals||{};let found=null;
  try{for await(const [name,h] of CUT.dir.entries()){const m=h.kind==='file'&&name.match(re);if(!m)continue;const f=await h.getFile(),key=name+'@'+f.lastModified;
      if(done[key]||PROP.seen.get(name)===f.lastModified)continue;PROP.seen.set(name,f.lastModified);
      let o=null,errs=[];try{o=JSON.parse(await f.text())}catch(e){errs.push({path:'',code:'bad_json',msg:'not valid JSON: '+(e.message||e)})}
      const doc=o?normCut(o,errs):null;
      if(errs.length){try{const eh=await CUT.dir.getFileHandle(name+'.errors.json',{create:true}),w=await eh.createWritable();await w.write(JSON.stringify({file:name,checkedAt:new Date().toISOString(),problems:errs,help:'Fix each problem at its path and write the next version of your proposal. CUT-GUIDE.md has the format.'},null,2));await w.close()}catch(e){}}
      if(doc&&doc.shots.length){found={name,key,who:m[1],v:+m[2],doc,note:o.note?String(o.note).slice(0,200):'',errs,raw:o};break}
      else toast('A cut from '+m[1]+' couldn\'t be read: '+errs.length+' problem'+(errs.length>1?'s':'')+'. They\'re listed beside it in '+name+'.errors.json.',8000)}}catch(e){}
  if(found){PROP.cur=found;PROP.changes=diffCut(normCut(JSON.parse(cutSnap()))||CUT.doc,found.doc);PROP.keep=new Set(PROP.changes.map(c=>c.key));showProposal()}}
/* what changed, one line per change, by id */
function diffCut(a,b){const out=[],lab=(s,i)=>'shot '+(i+1)+(s.name?' ('+s.name+')':'');
  const byId=arr=>new Map(arr.map(x=>[x.id,x])),same=(x,y)=>JSON.stringify(strip(x))===JSON.stringify(strip(y)),strip=o=>{const c={...o};delete c.why;return c};
  const sa=byId(a.shots),sb=byId(b.shots),ord=b.shots.map(s=>s.id);
  for(const s of b.shots){const o=sa.get(s.id),i=ord.indexOf(s.id);if(!o)out.push({key:'shot:'+s.id,kind:'shot',id:s.id,op:'add',text:'New '+lab(s,i)+' on '+cueLabel(s.cue),why:s.why});else if(!same(o,s)){const what=[];for(const k of ['painting','start','end','ease','cue','plate','layers','trans','hold','name','vin'])if(JSON.stringify(o[k])!==JSON.stringify(s[k]))what.push(k==='cue'?'starts on '+cueLabel(s.cue):k==='start'||k==='end'?k+' frame':k);out.push({key:'shot:'+s.id,kind:'shot',id:s.id,op:'change',text:lab(s,i)+': '+what.join(', '),why:s.why})}}
  for(const s of a.shots)if(!sb.has(s.id))out.push({key:'shot:'+s.id,kind:'shot',id:s.id,op:'remove',text:'Removes '+(s.name||'the shot on '+cueLabel(s.cue))});
  const lst=(kind,A,B,name)=>{const ma=byId(A),mb=byId(B);for(const x of B){const o=ma.get(x.id);if(!o)out.push({key:kind+':'+x.id,kind,id:x.id,op:'add',text:'New '+name(x),why:x.why});else if(!same(o,x))out.push({key:kind+':'+x.id,kind,id:x.id,op:'change',text:name(x)+' changed',why:x.why})}for(const x of A)if(!mb.has(x.id))out.push({key:kind+':'+x.id,kind,id:x.id,op:'remove',text:'Removes '+name(x)})};
  lst('fx',a.fx,b.fx,f=>(CUT_FX.find(z=>z[0]===f.type)||[0,f.type])[1].toLowerCase()+(f.cue?' on '+cueLabel(f.cue):''));
  lst('text',a.texts,b.texts,x=>'"'+x.text.slice(0,40)+'"');
  for(const k of ['captions','finish','sound','length'])if(JSON.stringify(a[k])!==JSON.stringify(b[k]))out.push({key:k,kind:k,op:'change',text:({captions:'Captions',finish:'The finish (grade, grain, vignette)',sound:'The sound',length:'The length of the cut'})[k]+' changed'});
  if(Array.isArray(b.notes))for(const n of b.notes){const o=(a.notes||[]).find(m=>m.id===n.id);if(o&&(n.reply&&n.reply!==o.reply||n.done!==o.done))out.push({key:'note:'+n.id,kind:'note',id:n.id,op:'change',text:'Answers your note "'+String(o.text||'voice note').slice(0,40)+'"'+(n.reply?': '+String(n.reply).slice(0,80):'')})}
  return out}
function applyChanges(a,b,keys){const d=JSON.parse(JSON.stringify(a)),kept=[],dropped=[];
  for(const c of PROP.changes){if(!keys.has(c.key)){dropped.push(c.key);continue}kept.push(c.key);
    if(c.kind==='shot'||c.kind==='fx'||c.kind==='text'){const arr=c.kind==='shot'?'shots':c.kind==='fx'?'fx':'texts',src=b[arr].find(x=>x.id===c.id),i=d[arr].findIndex(x=>x.id===c.id);
      if(c.op==='remove'){if(i>=0)d[arr].splice(i,1)}else if(c.op==='add')d[arr].push(JSON.parse(JSON.stringify(src)));else if(i>=0)d[arr][i]=JSON.parse(JSON.stringify(src))}
    else if(c.kind==='note'){const n=d.notes.find(m=>m.id===c.id),s=b.notes.find(m=>m.id===c.id);if(n&&s){if(typeof s.reply==='string'){n.reply=s.reply.slice(0,800);n.replyBy=PROP.cur.who}if(typeof s.done==='boolean')n.done=s.done}}
    else d[c.kind]=JSON.parse(JSON.stringify(b[c.kind]))}
  return{d,kept,dropped}}
function showProposal(){const p=PROP.cur,el=$('#prop');if(!el)return;if(!p){el.hidden=true;return}el.hidden=false;const ch=PROP.changes;
  el.innerHTML='<div class="row"><span class="grow"><b>A cut from '+esc(p.who)+'</b> · v'+p.v+(p.note?' · '+esc(p.note):'')+' · '+ch.length+' change'+(ch.length===1?'':'s')+(p.errs.length?' · <span class="lbad">'+p.errs.length+' problem'+(p.errs.length>1?'s':'')+' fixed on the way in</span>':'')+'</span>'+
    '<button id="pAB" title="Play theirs, then yours, over the same stretch">Play A/B</button><button id="pKeep" class="primary" title="Keep the ticked changes (K)">Keep '+(PROP.keep.size===ch.length?'all':PROP.keep.size)+'</button><button id="pDrop">Throw it out</button></div>'+
    (ch.length?'<ul class="pchg">'+ch.map(c=>'<li><label><input type="checkbox" data-k="'+esc(c.key)+'"'+(PROP.keep.has(c.key)?' checked':'')+'> <span class="op '+c.op+'">'+c.op+'</span> '+esc(c.text)+'</label>'+(c.why?'<span class="why">'+esc(c.why)+'</span>':'')+'</li>').join('')+'</ul>':'<p class="hint">Nothing differs from your cut.</p>');
  el.querySelectorAll('[data-k]').forEach(b=>b.onchange=()=>{if(b.checked)PROP.keep.add(b.dataset.k);else PROP.keep.delete(b.dataset.k);$('#pKeep').textContent='Keep '+(PROP.keep.size===ch.length?'all':PROP.keep.size)});
  $('#pKeep').onclick=keepProposal;$('#pDrop').onclick=dropProposal;$('#pAB').onclick=playAB}
async function receipt(p,kept,dropped,how){try{const fh=await CUT.dir.getFileHandle(p.name+'.receipt.json',{create:true}),w=await fh.createWritable();await w.write(JSON.stringify({file:p.name,decided:how,at:new Date().toISOString(),kept,dropped,cutVersion:CUT.ver},null,2));await w.close()}catch(e){}}
function keepProposal(){const p=PROP.cur;if(!p)return;const r=applyChanges(CUT.doc,p.doc,PROP.keep);
  cutChange(()=>{const prev=CUT.doc.proposals||{};CUT.doc=r.d;CUT.doc.proposals={...prev,[p.key]:r.kept.length===PROP.changes.length?'kept':'kept '+r.kept.length+' of '+PROP.changes.length}});
  receipt(p,r.kept,r.dropped,'kept');PROP.cur=null;showProposal();toast('Kept '+r.kept.length+' change'+(r.kept.length===1?'':'s')+' from '+p.who+'. Ctrl+Z puts yours back.',6000)}
function dropProposal(){const p=PROP.cur;if(!p)return;cutChange(()=>{(CUT.doc.proposals||(CUT.doc.proposals={}))[p.key]='thrown out'},true);receipt(p,[],PROP.changes.map(c=>c.key),'thrown out');PROP.cur=null;showProposal();toast('Threw it out. The file stays in the folder.',4000)}
/* A/B: theirs over the stretch the changes touch, then yours */
async function playAB(){const p=PROP.cur;if(!p)return;const mine=CUT.doc;let lo=Infinity,hi=0;
  const span=doc=>{CUT.doc=doc;CUT.rev++;for(const c of PROP.changes){if(c.kind==='shot'){const x=T_().find(y=>y.s.id===c.id);if(x){lo=Math.min(lo,x.at);hi=Math.max(hi,x.end)}}else if(c.kind==='fx'||c.kind==='text'){const arr=c.kind==='fx'?doc.fx:doc.texts,x=arr.find(y=>y.id===c.id);if(x){const r=fxTime(x);lo=Math.min(lo,r.at);hi=Math.max(hi,r.end)}}}};
  span(p.doc);span(mine);if(!isFinite(lo)){lo=0;hi=Math.min(8,cutEnd())}lo=Math.max(0,lo-0.5);hi=Math.min(cutEnd(),hi+0.5);
  CUT.doc=p.doc;CUT.rev++;toast('A: '+p.who+'’s version',2500);await playRange(lo,hi);CUT.doc=mine;CUT.rev++;toast('B: yours',2500);await playRange(lo,hi);renderCut(true)}
