const {chromium}=require('playwright');const fs=require('fs');const mock=require('./mockfs.js');
const G='/mnt/user-data/uploads/Machine Poet/20 Titles/the-accountant/from-gpt/',FX=__dirname+'/fx/';
const b64=p=>fs.readFileSync(p).toString('base64');
function files(opts={}){
  const board=JSON.parse(fs.readFileSync(FX+'board.json'));board.format='lazarus-board/1';board.version=1;
  if(opts.layers!==false){board.shots[0].plate='from-gpt/bin_night_plate.png';board.shots[0].layers=[{file:'from-gpt/bin_night_layer-raccoon.png',depth:5,life:'idle',move:null}]}
  const f={'rec/scripts/the-accountant.md':b64(FX+'the-accountant.md'),'rec/the-accountant/mix/scene-01.mix.json':b64(FX+'scene-01.mix.json'),'rec/the-accountant/mix/scene-01.read.wav':b64(FX+'scene-01.read.wav'),
    'titles/the-accountant/board/the-accountant_board_v1.board.json':Buffer.from(JSON.stringify(board)).toString('base64')};
  for(const n of ['bin_night','paper_sort','porch_client','peel_fee'])f['titles/the-accountant/from-gpt/'+n+'.png']=b64(G+n+'.png');
  for(const n of ['bin_night_plate.png','bin_night_layer-raccoon.png','bin_night_layer-raccoon-blink.png',...'ABCDEFGHX'.split('').map(k=>'bin_night_layer-raccoon-mouth-'+k+'.png')])f['titles/the-accountant/from-gpt/'+n]=b64(FX+n);
  if(opts.mix!==false){const d='titles/the-accountant/sound/2026-12-11_the-accountant_s01_mix_v1/2026-12-11_the-accountant_s01_mix_v1';f[d+'.wav']=b64(FX+'mix.wav');f[d+'.mix.json']=b64(FX+'mix.mix.json')}
  return f}
async function open(opts={}){const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage({viewport:{width:opts.w||1700,height:opts.h||1100}});const errs=[];
  p.on('pageerror',e=>errs.push('PE '+e.message));p.on('console',m=>{if(m.type()==='error'&&!/ERR_TUNNEL|fonts|AudioContext|404/.test(m.text()))errs.push('CE '+m.text())});
  await p.addInitScript(mock(files(opts)));await p.addInitScript(()=>{window.__MB_URL='http://localhost:8767/node_modules/mediabunny/dist/bundles/mediabunny.min.mjs'});
  await p.goto('http://localhost:8767/out/index.html?short=the-accountant');await p.waitForFunction(()=>window.LZS&&LZS.CUT.doc&&LZS.TM.words.length,null,{timeout:30000});await p.waitForTimeout(1200);
  return{b,p,errs}}
module.exports={open,files};
