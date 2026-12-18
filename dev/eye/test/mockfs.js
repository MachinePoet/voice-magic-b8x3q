// The Recordings and Titles folders, in memory, behind the same folder handles Chrome gives the apps. {path: base64}
// Every frame of the page shares one store. Every write an app makes is listed in __WR; __OUT(path, text) is someone else writing
// (Claude, GPT, the Hub) and isn't. __SLOW makes a save take that many ms, the way Google Drive does; __DENY refuses it.
// Reading can go wrong the ways Drive does: __UNREAD='text' (or a list) files whose path has it are listed but can't be opened (offline);
// __GONE=true the drive isn't there at all; __RSLOW={text:ms} a file takes that long to open; __PERM={titles:'prompt'} Chrome wants a click first.
module.exports=files=>`(()=>{const raw=${JSON.stringify(files)};let TOP=null;try{TOP=window.top!==window&&window.top.__FS?window.top:null}catch(e){}
const st=TOP?TOP.__FS:{},dirs=TOP?TOP.__DIRS:new Set(),wr=TOP?TOP.__WR:[],now=Date.now(),R=TOP||window;
const hits=(w,p)=>w&&(Array.isArray(w)?w:[w]).some(x=>p.includes(x)),gone=()=>{if(R.__GONE)throw new DOMException('A requested file or directory could not be found','NotFoundError')};
const addDirs=k=>{const p=k.split('/');for(let i=1;i<p.length;i++)dirs.add(p.slice(0,i).join('/'))};
if(!TOP){for(const k in raw){const b=atob(raw[k]),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);st[k]={data:u,mod:now-100000};addDirs(k)}window.__SLOW=0;
  window.__OUT=(k,t,ago)=>{st[k]={data:typeof t==='string'?new TextEncoder().encode(t):t,mod:Date.now()-(ago||0)};addDirs(k)};window.__READ=k=>st[k]?new TextDecoder().decode(st[k].data):null}
window.__FS=st;window.__DIRS=dirs;window.__WR=wr;
const mkFile=(path,name)=>({kind:'file',name,async getFile(){gone();for(const k in R.__RSLOW||{})if(path.includes(k))await new Promise(r=>setTimeout(r,R.__RSLOW[k]));if(hits(R.__UNREAD,path))throw new DOMException('The requested file could not be read','NotReadableError');const e=st[path];if(!e)throw new DOMException('nf','NotFoundError');return new File([e.data],name,{lastModified:e.mod})},
  async createWritable(){const parts=[];return{async write(d){parts.push(d)},async close(){const data=new Uint8Array(await new Blob(parts).arrayBuffer());if(R.__SLOW)await new Promise(r=>setTimeout(r,R.__SLOW));if(R.__DENY)throw new DOMException('no permission','NotAllowedError');st[path]={data,mod:Date.now()};wr.push({path,at:Date.now(),bytes:data.length})}}}});
const mkDir=(pre,name)=>({kind:'directory',name,async queryPermission(){return(R.__PERM||{})[pre]||'granted'},async requestPermission(){if(R.__PERM)delete R.__PERM[pre];return'granted'},
  async getDirectoryHandle(n,o){gone();const p=pre?pre+'/'+n:n;if(!dirs.has(p)){if(o&&o.create){const q=p.split('/');for(let i=1;i<=q.length;i++)dirs.add(q.slice(0,i).join('/'))}else throw new DOMException('nf','NotFoundError')}return mkDir(p,n)},
  async getFileHandle(n,o){gone();const p=pre?pre+'/'+n:n;if(!st[p]){if(o&&o.create)st[p]={data:new Uint8Array(0),mod:Date.now()};else throw new DOMException('nf','NotFoundError')}return mkFile(p,n)},
  async removeEntry(n){const p=pre+'/'+n;wr.push({path:p,at:Date.now(),removed:true});delete st[p]},
  async*entries(){gone();const pr=pre?pre+'/':'';for(const d of [...dirs]){if(!d.startsWith(pr))continue;const r=d.slice(pr.length);if(!r||r.includes('/'))continue;yield[r,mkDir(d,r)]}for(const k of Object.keys(st)){if(!k.startsWith(pr))continue;const r=k.slice(pr.length);if(r.includes('/'))continue;yield[r,mkFile(k,r)]}}});
window.__LZB_TEST={rec:mkDir('rec','raw'),titles:mkDir('titles','20 Titles')}})();`;
