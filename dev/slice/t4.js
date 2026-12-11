const {open}=require('./common');
(async()=>{const {b,p,errs}=await open({});
  console.log(await p.evaluate(()=>{const out=[];for(const [bpm,start] of [[120,0.25],[96,0.6],[140,0.1]]){const sr=48000,len=20,buf=new AudioBuffer({length:sr*len,sampleRate:sr,numberOfChannels:2}),d=buf.getChannelData(0),per=60/bpm;
    for(let k=0,t=start;t<len;k++,t+=per){const amp=k%4===1?1:0.45;for(let i=0;i<2400;i++){const j=Math.round(t*sr)+i;if(j<d.length)d[j]+=amp*Math.exp(-i/300)*Math.sin(i*0.3)}}
    for(let i=0;i<d.length;i++)d[i]+=0.05*Math.sin(i*2*Math.PI*110/sr);buf.getChannelData(1).set(d);
    const B=detectBeats(buf);const err=B.beats.slice(2,20).map(x=>{const k=Math.round((x-start)/per);return Math.abs(x-(start+k*per))});out.push({want:bpm,got:B.bpm,first:B.beats.slice(0,3),maxErr:Math.max(...err).toFixed(3),downbeatIndexWanted:1,down:B.down,firstBar:B.beats[B.down]})}return JSON.stringify(out)}));
  // beats into the cut, snapping, lane
  await p.evaluate(()=>{const B=detectBeats(LZS.SND.buf);LZS.cutChange(()=>{LZS.CUT.doc.beats=B})});await p.waitForTimeout(400);
  console.log('lane',await p.evaluate(()=>[!document.getElementById('tlBeats').hidden,document.querySelectorAll('#tlBeats i').length]));
  console.log('ERR',errs.join('\n')||'none');await b.close()})();
