/* ============================================================================================
   The health check (Dec 13 2026). The author found about 30 Voice Magic bugs himself, mid-session.
   This checks the layout rules as he works, puts right what is safe to put right, and writes
   everything it finds to booth-health.json in the recordings folder, so the Hub sees a problem first.
   Rules, per scene:
     marks        a straight read's line marks point at the reader's own lines           (fixed by repairScene)
     overlap      no two lines in use play on top of each other                          (a line laid inside another voice's read is fixed)
     order        lines in use play in script order
     twice        a character's line is in use only once
     same-audio   two lines in use never play the same stretch of one take               (a straight-read piece that grew back is fixed)
     gone         every line in use still exists in the script
     translation  a translated take covers what is in use (else it needs translating again)
     audio        every take in use has its audio
   ============================================================================================ */
const HEALTH={map:{},fixes:[],timer:0,lastFile:''};
function healthCheck(si){
  si=si==null?S.scene:si;const P=scenes()[si],s=sceneOf(si);if(!P||!s)return null;
  let fixed=0;const before0=si===S.scene?snapClips():null;try{fixed=repairScene(s,si)}catch(e){console.warn('health repair',e)}
  if(fixed&&before0){S.undo.push(before0);healthNote('Put right '+fixed+' thing'+(fixed>1?'s':'')+' left wrong by an earlier version. Undo puts it back.',before0)}
  const issues=[],nm=c=>(s.tracks.find(t=>t.id===c.trackId)||{}).name||'?';
  const isChar=c=>(s.tracks.find(t=>t.id===c.trackId)||{}).role==='char';
  const use=s.clips.filter(c=>!c.muted&&c.cue!=null&&isChar(c)).map(c=>({c,a:c.cue,b:c.cueEnd!=null?c.cueEnd:c.cue,s:c.start,e:c.start+c.out-c.in})).sort((x,y)=>x.s-y.s);
  for(let i=0;i<use.length;i++)for(let j=i+1;j<use.length;j++){const x=use[i],y=use[j];if(y.s<x.e-0.05&&!(x.a===y.a&&x.b===y.b&&x.c.trackId!==y.c.trackId))issues.push({rule:'overlap',lines:[x.a+1,y.a+1],what:nm(x.c)+' line '+(x.a+1)+' and '+nm(y.c)+' line '+(y.a+1)+' play on top of each other ('+x.s.toFixed(2)+'–'+x.e.toFixed(2)+' s and '+y.s.toFixed(2)+'–'+y.e.toFixed(2)+' s).'})}
  for(let i=1;i<use.length;i++){const p=use[i-1],q=use[i];if(q.a<p.a&&q.s>=p.e-0.05)issues.push({rule:'order',lines:[p.a+1,q.a+1],what:'Line '+(q.a+1)+' plays after line '+(p.a+1)+'.'})}
  const per={};for(const u of use)for(let i=u.a;i<=u.b;i++){const l=P.lines[i];if(!l||!l.speakers||!l.speakers.includes(nm(u.c)))continue;const k=nm(u.c)+'#'+i;(per[k]=per[k]||[]).push(u)}
  for(const k in per)if(per[k].length>1){const [who,i]=k.split('#');issues.push({rule:'twice',lines:[+i+1],what:who+' line '+(+i+1)+' is in use '+per[k].length+' times.'})}
  {const byTake={};for(const u of use)(byTake[u.c.takeId+'|'+u.c.trackId]=byTake[u.c.takeId+'|'+u.c.trackId]||[]).push(u);
   for(const k in byTake){const us=byTake[k];for(let i=0;i<us.length;i++)for(let j=i+1;j<us.length;j++){const x=us[i].c,y=us[j].c;if(x.in<y.out-0.05&&y.in<x.out-0.05)issues.push({rule:'same-audio',lines:[us[i].a+1,us[j].a+1],what:nm(x)+' lines '+(us[i].a+1)+' and '+(us[j].a+1)+' play the same stretch of take '+(x.takeNo||'?')+'.'})}}}
  for(const u of use)if(u.a>=P.lines.length)issues.push({rule:'gone',lines:[u.a+1],what:nm(u.c)+' has a take in use on line '+(u.a+1)+', which isn\'t in the script.'});
  for(const u of use){const c=u.c;if(c.conv&&!convDone(c)&&!(typeof asRecorded==='function'&&asRecorded(S.story,nm(c))))issues.push({rule:'translation',lines:[u.a+1],what:nm(c)+' line '+(u.a+1)+': the translated take no longer covers what\'s in use. It needs translating again.'})}
  if(si===S.scene&&typeof picOf==='function'){const pc=picOf(si),v=typeof picEl==='function'?picEl():null;
    if(pc&&v&&(pc.missing||v.error||(PIC.tries||0)>=5))issues.push({rule:'picture',lines:[],what:'The picture '+pc.name+' is attached but isn\'t playing ('+(pc.missing?'file not found at '+pc.path:PIC.why||PIC.err||'unknown')+(PIC.err?'; '+PIC.err:'')+'). Tried '+(PIC.tries||0)+' times.'})}
  if(si===S.scene)for(const u of use){const c=u.c;if(!T.has(c.takeId)&&!(c.conv&&T.has(c.conv.takeId)))issues.push({rule:'audio',lines:[u.a+1],what:nm(c)+' line '+(u.a+1)+': the take\'s audio isn\'t loaded (take '+(c.takeNo||'?')+').'})}
  const key=S.story+':'+si,title=(S.stories[S.story]||{}).title||(storyDef(S.story)||{}).title||S.story;
  HEALTH.map[key]={story:title,scene:si+1,checkedAt:new Date().toISOString(),issues};
  if(fixed&&!before0){HEALTH.fixes.unshift({at:new Date().toISOString(),story:title,scene:si+1,what:'Put right '+fixed+' thing'+(fixed>1?'s':'')+' left wrong by an earlier version (line marks, or a line laid on top of another voice).'});HEALTH.fixes.length=Math.min(HEALTH.fixes.length,30)}
  /* Dec 13 2026: on a scene with places on the picture, lines that play on top of each other or out of order go back to their places,
     trimmed to the voice (the same as "Put every keeper on its place"). Once per scene state, so it never fights the author. */
  if(si===S.scene&&typeof TP!=='undefined'&&TP.key===key&&TP.places&&TP.places.length&&issues.some(x=>x.rule==='overlap'||x.rule==='order')){
    const sig=JSON.stringify(use.map(u=>[u.c.id,u.c.start,u.c.in,u.c.out]));
    if(HEALTH.placedSig!==sig){HEALTH.placedSig=sig;const ls=[...new Set(issues.filter(x=>x.rule==='overlap'||x.rule==='order').flatMap(x=>x.lines))].sort((a,b)=>a-b);
      const before=snapClips();tpTidy(true).then(n=>{if(n){S.undo.push(before);healthNote('Lines '+ls.join(', ')+' were off their places on the picture and played over each other or out of order. Put every line back on its place, trimmed to the voice. Undo puts it back.',before);
        toast('Lines '+ls.join(', ')+' had slipped off their places on the picture. Put them back.',7000)}}).catch(e=>console.warn('health place',e))}}
  if(issues.length)console.warn('Voice Magic health:',key,issues);
  healthWrite();return {issues,fixed}}
/* every automatic change is written down with where each line was before, so the Hub can trace it (Dec 13 2026) */
function healthNote(what,before){const title=(S.stories[S.story]||{}).title||(storyDef(S.story)||{}).title||S.story;let moved=[];
  try{const now=sc().clips,B=typeof before==='string'?JSON.parse(before):before;if(B&&B.clips)for(const b of B.clips){const c=now.find(x=>x.id===b.id);if(c&&(Math.abs(c.start-b.start)>0.004||Math.abs(c.in-b.in)>0.004||Math.abs(c.out-b.out)>0.004||!!c.muted!==!!b.muted))moved.push('line '+((c.cue!=null?c.cue:-1)+1)+': at '+b.start.toFixed(2)+' s, take '+b.in.toFixed(2)+'–'+b.out.toFixed(2)+' → at '+c.start.toFixed(2)+' s, take '+c.in.toFixed(2)+'–'+c.out.toFixed(2)+(c.muted&&!b.muted?' (set aside)':''))}}catch(e){}
  HEALTH.fixes.unshift({at:new Date().toISOString(),story:title,scene:S.scene+1,what,moved});HEALTH.fixes.length=Math.min(HEALTH.fixes.length,30);healthWrite()}
function healthSoon(){clearTimeout(HEALTH.timer);HEALTH.timer=setTimeout(()=>{if(A.recording||(typeof MX!=='undefined'&&MX.on))return healthSoon();try{healthCheck()}catch(e){console.warn('health',e)}},2500)}
async function healthWrite(){if(FS.state!=='ok')return;
  const all=Object.values(HEALTH.map),open=all.reduce((n,x)=>n+x.issues.length,0);
  const o={format:'lazarus-health/1',help:'Voice Magic checks each scene as the author works. "issues" are problems it found and could not put right; "fixed" are ones it put right by itself. The Hub reads this.',
    updatedAt:new Date().toISOString(),build:window.__LVM_BUILD||'',open,scenes:all.filter(x=>x.issues.length),fixed:HEALTH.fixes};
  const txt=JSON.stringify({...o,updatedAt:undefined});if(txt===HEALTH.lastFile)return;HEALTH.lastFile=txt;
  try{FS.busy++;await fsWrite('booth-health.json',JSON.stringify(o,null,2))}catch(e){}finally{FS.busy--}}
function healthInit(){
  const md=markDirty;markDirty=function(){const r=md.apply(this,arguments);healthSoon();return r};
  const os=openScene;openScene=async function(){const r=await os.apply(this,arguments);healthSoon();return r};
  healthSoon()}
