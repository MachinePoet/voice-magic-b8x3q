/* Eye Magic: Board Room and Slice run as pages of one app, Eye Magic, each in its own frame.
   In a frame (?embed=1) the app hides its own sidebar and takes its short, scene and page from Eye Magic. */
const EMBED=/[?&]embed=1/.test(location.search)&&window.parent!==window;
if(EMBED){document.documentElement.classList.add('embed');
  const tell=m=>{try{parent.postMessage(Object.assign({lz:EMBED_APP},m),location.origin)}catch(e){}};
  const brief=()=>({type:'short',id:SH.def?SH.def.id:null,scene:(SH.si||0)+1,scenes:(SH.scenes||[]).map((p,i)=>p.title||('Scene '+(i+1))),list:(SH.list||[]).map(d=>({id:d.id,title:d.title}))});
  const _open=openShort;openShort=async function(){const r=await _open.apply(this,arguments);if(r!==false)tell(brief());return r};
  const _go=go;go=function(p){_go(p);const pg=document.body.dataset.page;if(EMBED_APP==='slice'){const t={cut:'Finish',review:'Film',settings:'Film settings'}[pg];if(t)$('#pgTitle').textContent=t}tell({type:'page',page:pg})};
  addEventListener('message',e=>{if(e.origin!==location.origin||e.source!==parent)return;const d=e.data||{};
    if(d.type==='go'&&d.page){if(document.body.dataset.page!==d.page||d.force)go(d.page)}
    else if(d.type==='short'&&d.id){const sc=Math.max(1,+d.scene||1);// a title that isn't in this half's list: the list is read again, once. If it still isn't there, the page says so
      if(!SH.list.some(x=>x.id===d.id)){if(SH.asked!==d.id&&LOCK.boot){SH.asked=d.id;LOCK.boot()}return}
      if(!SH.def||d.id!==SH.def.id||sc-1!==(SH.si||0))openShort(d.id,EMBED_APP==='slice'?sc-1:sc)}
    else if(d.type==='hello')tell(brief())
    else if(d.type==='theme'){try{applyTheme();if(EMBED_APP==='board')renderAll(true);else{renderCut();pvDraw()}}catch(_){}}
    else if(d.type==='wake'){if(typeof F!=='undefined'&&(!F.titlesOk||!F.recOk))foldersLoad().then(()=>{if(F.titlesOk&&!SH.def)boot2()}).catch(()=>{})}});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.querySelector('.ovl:not([hidden]),dialog[open]'))tell({type:'esc'})});
  setTimeout(()=>tell(brief()),0);
}
