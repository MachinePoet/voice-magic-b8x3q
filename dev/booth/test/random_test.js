// A short go of the random user in every gate: two made-up sessions, 150 steps each, with Drive, Chrome, the mic, ElevenLabs, GPT and the Hub all misbehaving. Longer hunts: node monkey.js <seed> <steps>
const monkey=require('./monkey.js');
(async()=>{let bad=0;for(const seed of [3,21]){const r=await monkey({seed,steps:150});const good=!r.found.length&&r.steps===150&&r.takes>0;console.log((good?'ok   ':'FAIL ')+'random user '+seed+': '+r.steps+' steps, '+r.takes+' recordings, '+r.reloads+' reopenings, '+r.found.length+' problems');for(const f of r.found)console.log('     ',f.detail,'\n      after:',f.after);if(!good)bad++}
console.log('ERR',bad?'see above':'none');console.log(bad?'FAIL':'PASS')})();
