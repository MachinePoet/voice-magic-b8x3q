// Random edits to a script, hundreds of them: lines added, taken out, put back, swapped, reworded, split and joined, several at once. Every word in it is unique, so there's one right answer:
// whatever points at a word that's still in the script points at that word. And nothing ever points at a line that isn't there.
const {open,test,ok,ID}=require('./common');
test(async()=>{const x=await open('board');
  const run=seed=>x.ev(seed=>{let z=seed;const R=n=>{z=(z*1103515245+12345)&0x7fffffff;return z%n};let nw=0;const word=()=>'w'+(++nw)+'abcdefgh'[R(8)],mk=n=>({line:0,who:['MACHINE POET','HERON'][R(2)],text:Array.from({length:n||3+R(7)},word).join(' ')}),num=L=>L.map((l,i)=>({...l,line:i+1}));
    let L=num(Array.from({length:6+R(8)},()=>mk())),out=[];const bad=[],say=m=>{if(bad.length<4)bad.push('seed '+seed+': '+m)};const W=l=>l.text.split(' '),cue=()=>{const l=L[R(L.length)];return{line:l.line,word:1+R(W(l).length),offset:0}},key=(c,L)=>{const l=L.find(l=>l.line===c.line);return l?W(l)[c.word-1]:null};
    const t=c=>({...c,t:R(1000)/10}),doc={format:'lazarus-board/1',shots:[],place:L.map((l,i)=>({scene:1,line:l.line,start:i*3,end:i*3+2.5})),lines:JSON.parse(JSON.stringify(L))};for(let i=0;i<14;i++)doc.shots.push({id:'s'+i,scene:1,cue:i%2?cue():t(cue()),keys:[{cue:cue()}],layers:[{warp:[{cue:cue(),d:{}}]}]});doc.fx=[{id:'f',cue:cue(),until:cue()}];doc.captions={skip:[1+R(L.length)]};
    const all=d=>{const o=[];eachCue([d.shots,d.fx],c=>o.push(c));return o};const want=new Map(all(doc).map((c,i)=>[i,key(c,L)])),times=doc.shots.filter(s=>s.cue.t!=null).map(s=>[s.id,s.cue.t]),skipText=L[doc.captions.skip[0]-1].text;
    for(let round=0;round<4;round++){const was=L;L=L.map(l=>({...l}));for(let k=1+R(3);k--;){const i=R(L.length),op=R(8);
        if(op<2)L.splice(R(L.length+1),0,mk());else if(op===2&&L.length>4)out.push(...L.splice(i,1));else if(op===3&&out.length)L.splice(i,0,out.pop());else if(op===4&&i+1<L.length){const a=L[i];L[i]=L[i+1];L[i+1]=a}
        else if(op===5){const w=W(L[i]);w[R(w.length)]=word();if(R(2))w.splice(R(w.length+1),0,word());L[i].text=w.join(' ')}else if(op===6&&W(L[i]).length>5){const w=W(L[i]),c=3+R(w.length-5);L.splice(i,1,{...L[i],text:w.slice(0,c).join(' ')},{...L[i],text:w.slice(c).join(' ')})}
        else if(op===7&&i+1<L.length&&W(L[i]).length+W(L[i+1]).length<16){L.splice(i,2,{...L[i],text:L[i].text+' '+L[i+1].text})}}
      L=num(L);const now=new Set(L.flatMap(W));todays(doc,L);
      all(doc).forEach((c,i)=>{const l=L.find(l=>l.line===c.line);if(!l)return say('round '+round+' a cue is on line '+c.line+', and there are '+L.length);if(!(c.word>=1&&c.word<=W(l).length))return say('round '+round+' word '+c.word+' of '+W(l).length);const w=want.get(i);if(w&&now.has(w)&&!moved.has(i)&&key(c,L)!==w&&!c.gone)say('round '+round+' '+w+' is on '+key(c,L))});
      // a word that went is let go: its cue is on a neighbour from here on
      all(doc).forEach((c,i)=>{if(want.get(i)&&!now.has(want.get(i))&&!c.gone)want.set(i,key(c,L))});
      const P=doc.place.map(p=>p.line);if(new Set(P).size!==P.length)say('round '+round+' two places on one line');for(const p of doc.place){const l=L.find(l=>l.line===p.line);if(!l||p.text!==l.text)say('round '+round+' a place without its words');if(!(p.end>=p.start))say('round '+round+' a place that ends before it starts')}
      for(const l of was){const n=L.find(z=>z.text===l.text);if(n&&!doc.place.some(p=>p.line===n.line)&&was.placed&&was.placed.has(l.text))say('round '+round+' a line lost its place')}L.placed=new Set(doc.place.map(p=>p.text));
      for(const [id,t] of times){const c=doc.shots.find(s=>s.id===id).cue;if(c.t!==t)say('round '+round+' a shot on the picture moved')}
      if(doc.captions.skip.some(n=>!L.some(l=>l.line===n)))say('round '+round+' leaves out a line that isn\'t there')}
    const again=JSON.stringify(doc);todays(doc,L);if(JSON.stringify(doc)!==again)say('a second look changes it');return bad},seed).catch(e=>['seed '+seed+' broke: '+e.message.slice(0,200)]);
  await x.ev(()=>{window.moved=new Set()});let bad=[],n=0;for(let s=1;s<=600;s++){const b=await run(s*7919);n++;bad.push(...b)}ok(n+' random scripts, four rounds of edits each: everything stays on its word, its place and the picture',!bad.length,[bad.length,...bad.slice(0,6)])});
