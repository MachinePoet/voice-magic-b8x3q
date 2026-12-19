/* ====================================================================
   v25: the shortcut sheet. ? on any page, or Shortcuts in the sidebar.
   The page you're on comes first. Prints on one sheet.
   ==================================================================== */
// key caps; a token starting with _ is plain text between caps
const KEYS=[
 ['everywhere','Everywhere',[
  [['?'],'This sheet'],[['Esc'],'Close, stop, or let go of what\'s selected'],[['Ctrl','Z'],'Undo'],[['Ctrl','Shift','Z'],'Redo (Ctrl Y works too)']]],
 ['record','Record',[
  [['R'],'Record, and R again to stop'],[['Space'],'Play or pause (K too, and click the picture on Mix)'],[[',','.'],'Mix: one frame back or forward while paused'],[['↑','↓'],'Previous or next line'],[['N'],'Next line that still needs a take'],
  [['1','_to','9'],'Hear take 1 to 9 of this line'],[['←','→'],'Step through this line\'s takes'],[['K'],'Keep the take you just heard'],[['F'],'Flag this line for a retake'],
  [['P'],'Record a pick-up'],[['L'],'All lines: type a number, Enter to go there'],[['V'],'Focus mode'],[['Home','_/','End'],'Start or end of the scene']]],
 ['recording','While you record',[
  [['R'],'Stop'],[['Enter','_or','N'],'Full run: on to the next line'],[['Enter'],'Line by line: take it again'],[['⌫'],'Start this line again, or at the end, the whole read'],[['↑','↓'],'Back or ahead a line']]],
 ['picker','The take picker',[
  [['1','_to','9'],'Hear that take'],[['↑','↓','←','→'],'Step through the takes'],[['Space'],'Play or pause (K too, and click the picture on Mix)'],[[',','.'],'Mix: one frame back or forward while paused'],[['Enter'],'Use it'],[['R'],'Record it again'],[['Esc'],'Close']]],
 ['tracks','Tracks',[
  [['Space'],'Play or pause (K too, and click the picture on Mix)'],[[',','.'],'Mix: one frame back or forward while paused'],[['R'],'Record at the playhead'],[['S'],'Split the clip at the playhead'],[['M'],'Use or mute the selected clip'],[['Delete'],'Delete the selected clip'],
  [['←','→'],'Nudge the selected clip 0.01 s, or move the playhead'],[['Shift','←','→'],'Nudge 0.1 s'],[['↑','↓'],'Previous or next line'],[['F'],'Flag a retake at the playhead'],
  [['+','_/','−'],'Zoom in or out'],[['Home','_/','End'],'Start or end of the scene']]],
 ['mix','Mix',[
  [['Space'],'Play or stop, from the playhead'],[['N'],'Voice note at this moment; N or Enter again to finish'],[['Esc'],'While a note records: throw it away'],[['Shift','N'],'Type a note instead'],
  [['J'],'Hear the selected join'],[['←','→'],'Join 0.1 s wider or tighter, or move the selected sound'],[['Shift','←','→'],'The same, 0.02 s'],[['↑','↓'],'Previous or next join'],
  [['Delete'],'Remove the selected sound'],[['+','_/','−'],'Zoom in or out'],[['Home','_/','End'],'Start or end'],[['Alt','_+ drag'],'Drag without snapping'],[['_Double-click'],'Hear that line or sound']]],
 ['listen','Listen',[[['F'],'Flag the line that\'s playing for a retake'],[['Esc'],'Stop']]],
 ['sounds','Sounds',[[['/'],'Search'],[['Esc'],'Stop the sound playing']]],
];
function keysSheet(){
  const p=curPage(),order=KEYS.slice().sort((a,b)=>(b[0]===p||(p==='record'&&b[0]==='recording'))-(a[0]===p||(p==='record'&&a[0]==='recording')));
  const top=order.filter(g=>g[0]!=='everywhere'),ev=KEYS[0];
  const k=t=>t.map(x=>x[0]==='_'?'<span>'+esc(x.slice(1))+'</span>':'<kbd>'+esc(x)+'</kbd>').join('');
  const grp=g=>'<section class="ks-g'+(g[0]===p?' here':'')+'"><h3>'+esc(g[1])+(g[0]===p?' <span class="ks-here">this page</span>':'')+'</h3><dl>'+g[2].map(([a,b])=>'<dt>'+k(a)+'</dt><dd>'+esc(b)+'</dd>').join('')+'</dl></section>';
  return'<div class="ks-head"><h2 id="ksT">Keyboard shortcuts</h2><div class="row" style="margin:0"><button id="ksHelp">How the booth works</button><button id="ksPrint">Print</button><button id="ksClose" class="primary">Close</button></div></div>'+
   '<div class="ks-grid">'+grp(top[0])+grp(ev)+top.slice(1).map(grp).join('')+'</div><p class="hint" style="margin:22px 0 0">Shortcuts never fire while you type in a box. Press <kbd>?</kbd> on any page to bring this back.</p>';
}
function openKeys(){let m=$('#keys');if(!m){m=document.createElement('div');m.id='keys';m.className='modal';m.innerHTML='<div class="box keysbox" role="dialog" aria-labelledby="ksT"></div>';document.body.appendChild(m);m.addEventListener('mousedown',e=>{if(e.target===m)closeKeys()})}
  m.querySelector('.box').innerHTML=keysSheet();m.hidden=false;$('#ksClose').onclick=closeKeys;$('#ksPrint').onclick=()=>window.print();$('#ksHelp').onclick=()=>{closeKeys();openHelp()};$('#ksClose').focus({preventScroll:true})}
function closeKeys(){const m=$('#keys');if(m)m.hidden=true}
function keysInit(){
  addEventListener('keydown',e=>{const m=$('#keys');
    if(m&&!m.hidden){if(e.key==='Escape'||e.key==='?'||e.key==='Enter'){e.preventDefault();closeKeys()}e.stopImmediatePropagation();return}
    if(e.key!=='?'||A.recording||!$('#help').hidden||!$('#modal').hidden)return;const ae=document.activeElement||{};if(ae.tagName==='TEXTAREA'||(ae.tagName==='INPUT'&&!/^(range|checkbox)$/.test(ae.type)))return;
    e.preventDefault();e.stopImmediatePropagation();openKeys()},true);
  const foot=$('#bHelp');if(foot){const b=document.createElement('button');b.id='bKeys';b.className='side-keys';b.title='Keyboard shortcuts (?)';b.innerHTML='<svg viewBox="0 0 24 24"><rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7 14h10"/></svg>Shortcuts <kbd>?</kbd>';b.onclick=openKeys;const nav=$('#nav');nav.appendChild(b)}
}
