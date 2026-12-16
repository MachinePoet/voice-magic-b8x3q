/* ---------- other people's plans are merged, never swapped in (Dec 15 2026) ----------
   Claude and GPT change a mix by saving a plan file. Until Dec 15 that file replaced the mix, so whatever he'd done since they read it was undone: his joins, and any sound he'd added.
   Now Voice Magic remembers the plans it wrote, works out which one they started from, and takes only what they changed. Where both changed the same thing, his stays. */
const PH={};const phKey=p=>'planhist:'+p;
async function phLoad(path){if(!PH[path]){const r=await idbGet('meta',phKey(path));PH[path]=PH[path]||(Array.isArray(r)?r:[])}return PH[path]}
const phSlim=(o,at)=>({at,settings:o.settings,picture:o.picture||null,lines:(o.lines||[]).map(l=>({line:l.line,who:l.who,text:l.text,start:l.start})),cues:o.cues});
async function phAdd(path,o){const h=await phLoad(path),s=phSlim(JSON.parse(JSON.stringify(o)),Date.now());h.push(s);
  /* the last eight, then one for every ten minutes before that */
  const keep=new Map();h.forEach((x,i)=>keep.set(i>=h.length-8?'n'+i:'t'+Math.floor(x.at/6e5),x));PH[path]=[...keep.values()].sort((a,b)=>a.at-b.at).slice(-60);idbPut('meta',phKey(path),PH[path])}
const PLAN_UNITS=[['sound','file','name'],['lane'],['line','offset','word','free'],['gain'],['fadeIn'],['fadeOut'],['loop'],['length'],['duck'],['note']];
function planCue(c){const q=normCue(c);if(!q)return null;q.free=q.line==null?q.at:null;return q}
const unitSig=(q,u)=>JSON.stringify(u.map(k=>q[k]==null?null:q[k])),cueSig=q=>PLAN_UNITS.map(u=>unitSig(q,u)).join('|');
/* a plan made before the script changed: its line numbers are turned into today's, by the words */
function planToday(o,si){const N=scenes()[si].lines,L=(o.lines||[]).filter(l=>l&&typeof l.text==='string'&&l.line>0).sort((a,b)=>a.line-b.line);if(L.length<2||L.some((l,i)=>l.line!==i+1))return o;
  if(L.length===N.length&&L.every((l,i)=>l.text===N[i].text))return o;const {to}=lineMap(L.map(l=>({text:l.text,speakers:l.who?String(l.who).split(' & '):[]})),N);
  return{...o,lines:L.map((l,i)=>to[i]==null?null:{...l,line:to[i]+1}).filter(Boolean),cues:(o.cues||[]).map(c=>{if(!c||c.line==null||!(c.line>0))return c;const j=to[c.line-1];return j!=null?{...c,line:j+1}:{...c,line:null,word:undefined}})}}
async function mergePlan(o,si,path){
  if(!o||!Array.isArray(o.cues))return o;const hist=await phLoad(path);o=planToday(o,si);if(!hist.length)return o;
  const T={lines:new Map((o.lines||[]).filter(l=>l&&l.start!=null&&isFinite(+l.start)).map(l=>[+l.line,+l.start])),cues:new Map(o.cues.map(planCue).filter(Boolean).map(q=>[q.id,q]))};
  let B=null,best=-1;for(const h0 of hist){const h=planToday(h0,si),lines=new Map(h.lines.filter(l=>l.start!=null).map(l=>[+l.line,+l.start])),cues=new Map(h.cues.map(planCue).filter(Boolean).map(q=>[q.id,q]));let n=0;
    for(const [k,v] of lines)if(T.lines.has(k)&&Math.abs(T.lines.get(k)-v)<0.004)n++;for(const [k,q] of cues){const t=T.cues.get(k);if(t)n+=1+PLAN_UNITS.filter(u=>unitSig(q,u)===unitSig(t,u)).length/5}n-=[...T.cues.keys()].filter(k=>!cues.has(k)).length*0.01;
    if(n>=best){best=n;B={h,lines,cues}}}
  const mine=planObj(si),M={lines:new Map(mine.lines.filter(l=>l.start!=null).map(l=>[l.line,l.start])),cues:new Map(mine.cues.map(planCue).filter(Boolean).map(q=>[q.id,q]))};let both=0;
  const out={...o,settings:{...(mine.settings||{})},lines:[],cues:[]};
  for(const k in o.settings||{}){const b=(B.h.settings||{})[k],m=(mine.settings||{})[k];if(o.settings[k]!==b){if(m===b)out.settings[k]=o.settings[k];else if(m!==o.settings[k])both++}}
  for(const [k,t] of T.lines){const b=B.lines.get(k),m=M.lines.get(k);if(m==null||b!=null&&Math.abs(t-b)<0.004)continue;if(b==null||Math.abs(m-b)<0.004)out.lines.push({line:k,start:t});else if(Math.abs(m-t)>0.004)both++}
  const put=q=>{const c={...q};if(c.line==null&&c.free!=null)c.at=c.free;delete c.free;out.cues.push(c)};
  for(const [k,m] of M.cues){const b=B.cues.get(k),t=T.cues.get(k);if(!t){if(!b||cueSig(b)!==cueSig(m)){if(b)both++;put(m)}continue}if(!b){put(m);continue}
    const q={...m};for(const u of PLAN_UNITS){const ts=unitSig(t,u),bs=unitSig(b,u),ms=unitSig(m,u);if(ts===bs||ts===ms)continue;if(ms===bs)for(const f of u){if(t[f]===undefined)delete q[f];else q[f]=t[f]}else both++}put(q)}
  for(const [k,t] of T.cues)if(!M.cues.has(k)&&!B.cues.has(k))put(t);
  const ps=p=>p&&p.file?p.file+'|'+(+p.startsAt||0):'';if(ps(o.picture)===ps(B.h.picture)||!ps(o.picture))out.picture=mine.picture;
  out.both=both;return out}
