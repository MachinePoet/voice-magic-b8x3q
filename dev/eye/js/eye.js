/* Eye Magic: one app for the picture. Board Room Magic (art, board, shots, board review) and Slice Magic
   (finish, film) run as its pages, each in its own frame on the same site, sharing the folders and the short. */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const LSE={get(k,d){try{const v=localStorage.getItem('lze.'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem('lze.'+k,JSON.stringify(v))}catch(e){}}};
// each Eye Magic page lives in one of the two apps, as one of its pages
const PAGES={art:['board','art','Art'],board:['board','board','Board'],shots:['board','shots','Shots'],review:['board','review','Board review'],
  finish:['slice','cut','Finish'],film:['slice','review','Film'],settings:['board','settings','Settings'],filmset:['slice','settings','Film settings']};
const BACK={board:{art:'art',board:'board',shots:'shots',review:'review',settings:'settings'},slice:{cut:'finish',review:'film',settings:'filmset'}};
const EYE={page:'board',short:null,scene:1,list:[],scenes:[],frames:{},ready:{},shortOf:{}};
{const q=new URLSearchParams(location.search),h=location.hash.slice(1);EYE.short=q.get('short')||LSE.get('short',null);EYE.scene=Math.max(1,+q.get('scene')||1);EYE.page=PAGES[h]?h:LSE.get('page','board');if(!PAGES[EYE.page])EYE.page='board'}

function frameSrc(app){const p=new URLSearchParams({embed:'1'});if(EYE.short){p.set('short',EYE.short);p.set('scene',String(EYE.scene))}
  const [a,sub]=PAGES[EYE.page];return'../'+app+'/?'+p.toString()+'#'+(a===app?sub:(app==='board'?'board':'cut'))}
function frame(app){if(EYE.frames[app])return EYE.frames[app];
  const f=document.createElement('iframe');f.className='eye-frame';f.dataset.app=app;f.title=app==='board'?'Board':'Finish';f.allow='fullscreen; clipboard-read; clipboard-write; microphone; autoplay';f.src=frameSrc(app);
  $('#frames').append(f);EYE.frames[app]=f;return f}
function send(app,m){const f=EYE.frames[app];if(f&&EYE.ready[app])try{f.contentWindow.postMessage(m,location.origin)}catch(e){}}
function show(page,quiet){if(!PAGES[page])page='board';const [app,sub,title]=PAGES[page];EYE.page=page;LSE.set('page',page);
  const f=frame(app);$$('.eye-frame').forEach(x=>x.classList.toggle('on',x===f));$('#eyeWait').hidden=!!EYE.ready[app];
  $$('#nav button[data-page]').forEach(b=>b.classList.toggle('on',b.dataset.page===page));$('#eyeTitle').textContent=title;document.title=title+' · Eye Magic';
  document.body.classList.remove('navopen');
  if(EYE.ready[app]){send(app,{type:'wake'});send(app,{type:'go',page:sub});if(EYE.short&&EYE.shortOf[app]&&(EYE.shortOf[app].id!==EYE.short||EYE.shortOf[app].scene!==EYE.scene))send(app,{type:'short',id:EYE.short,scene:EYE.scene})}
  url();if(!quiet)setTimeout(()=>{try{f.contentWindow.focus()}catch(e){}},50)}
function url(){try{const p=new URLSearchParams();if(EYE.short){p.set('short',EYE.short);p.set('scene',String(EYE.scene))}history.replaceState(null,'',location.pathname+(p.toString()?'?'+p:'')+'#'+EYE.page)}catch(e){}}
function pickers(){const s=$('#shortSel');if(EYE.list.length)s.innerHTML=EYE.list.map(d=>'<option value="'+esc(d.id)+'"'+(d.id===EYE.short?' selected':'')+'>'+esc(d.title)+'</option>').join('');
  const n=EYE.scenes.length,sb=$('#sceneBox');sb.hidden=n<2;$('#sceneSel').innerHTML=EYE.scenes.map((t,i)=>'<option value="'+(i+1)+'"'+(i+1===EYE.scene?' selected':'')+'>'+esc(t)+'</option>').join('')}
function setShort(id,scene){EYE.short=id;EYE.scene=Math.max(1,+scene||1);LSE.set('short',id);pickers();url();
  for(const app of ['board','slice'])send(app,{type:'short',id,scene:EYE.scene})}
addEventListener('message',e=>{if(e.origin!==location.origin)return;const d=e.data||{},app=d.lz;if(app!=='board'&&app!=='slice')return;
  const f=EYE.frames[app];if(!f||e.source!==f.contentWindow)return;
  const first=!EYE.ready[app];EYE.ready[app]=true;if(PAGES[EYE.page][0]===app)$('#eyeWait').hidden=true;
  if(d.type==='short'){if(d.list&&d.list.length&&(app==='board'||!EYE.list.length))EYE.list=d.list;
    if(d.id){EYE.shortOf[app]={id:d.id,scene:d.scene||1};
      if(!EYE.short||(app===PAGES[EYE.page][0]&&!first)){EYE.short=d.id;EYE.scene=d.scene||1;LSE.set('short',d.id);if(d.scenes)EYE.scenes=d.scenes;url();
        const other=app==='board'?'slice':'board';if(EYE.shortOf[other]&&(EYE.shortOf[other].id!==d.id||EYE.shortOf[other].scene!==EYE.scene))send(other,{type:'short',id:d.id,scene:EYE.scene})}
      else if(d.id!==EYE.short||(d.scene||1)!==EYE.scene)send(app,{type:'short',id:EYE.short,scene:EYE.scene});
      else if(d.scenes)EYE.scenes=d.scenes}
    pickers();
    if(first&&PAGES[EYE.page][0]===app)send(app,{type:'go',page:PAGES[EYE.page][1]});
    if(first&&app==='board'&&!EYE.frames.slice)setTimeout(()=>frame('slice'),2500)}
  else if(d.type==='page'){const p=BACK[app][d.page];if(p&&PAGES[EYE.page][0]===app&&p!==EYE.page)show(p,true)}
});
function switcher(){const b=$('#lzSw'),m=$('#lzMenu');b.onclick=e=>{e.stopPropagation();m.hidden=!m.hidden;b.setAttribute('aria-expanded',String(!m.hidden))};
  document.addEventListener('click',e=>{if(!m.hidden&&!e.target.closest('#brand')){m.hidden=true;b.setAttribute('aria-expanded','false')}});
  m.querySelectorAll('a').forEach(a=>a.onclick=e=>{e.preventDefault();const id=EYE.short,q=id?'?short='+encodeURIComponent(id)+'&scene='+EYE.scene:'';
    if(a.dataset.app==='eye'){m.hidden=true;return}location.href=a.dataset.app==='voice'?'../'+q+'#mix':'../progress/'})}
function prefs(){try{return JSON.parse(localStorage.getItem('mpbooth.view')||'{}')||{}}catch(e){return{}}}
function applyTheme(){const t=prefs().theme||'dark';if(t==='auto')delete document.documentElement.dataset.theme;else document.documentElement.dataset.theme=t;const b=$('#bTheme');b.textContent=t==='dark'?'☀':t==='light'?'☾':'A';b.title=t==='dark'?'Dark (click for light)':t==='light'?'Light (click for automatic)':'Automatic (click for dark)'}
function cycleTheme(){const p=prefs();p.theme=(p.theme||'dark')==='dark'?'light':p.theme==='light'?'auto':'dark';try{localStorage.setItem('mpbooth.view',JSON.stringify(p))}catch(e){}applyTheme();for(const a of ['board','slice'])send(a,{type:'theme'})}
function boot(){applyTheme();switcher();
  $('#nav').addEventListener('click',e=>{const b=e.target.closest('button[data-page]');if(b)show(b.dataset.page)});
  $('#shortSel').onchange=e=>setShort(e.target.value,1);$('#sceneSel').onchange=e=>setShort(EYE.short,+e.target.value);
  $('#bTheme').onclick=cycleTheme;$('#bEyeMenu').onclick=()=>document.body.classList.toggle('navopen');
  addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(PAGES[h]&&h!==EYE.page)show(h)});
  frame('board');if(PAGES[EYE.page][0]==='slice')frame('slice');show(EYE.page,true);
  window.EYEM={EYE,show,setShort};
}
boot();
