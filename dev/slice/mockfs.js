// builds an in-memory File System Access mock from {path: base64}
module.exports=function(files){return `(()=>{const raw=${JSON.stringify(files)};const st={};const now=Date.now();
for(const k in raw){const b=atob(raw[k]);const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);st[k]={data:u,mod:now-100000}}
const dirs=new Set();for(const k in st){const p=k.split('/');for(let i=1;i<p.length;i++)dirs.add(p.slice(0,i).join('/'))}
window.__FS=st;window.__DIRS=dirs;
const mkFile=(path,name)=>({kind:'file',name,async getFile(){const e=st[path];if(!e)throw new DOMException('nf','NotFoundError');return new File([e.data],name,{lastModified:e.mod})},async createWritable(){const parts=[];return{async write(d){parts.push(d)},async close(){const bl=new Blob(parts);st[path]={data:new Uint8Array(await bl.arrayBuffer()),mod:Date.now()}}}}});
const mkDir=(pre,name)=>({kind:'directory',name,async queryPermission(){return'granted'},async requestPermission(){return'granted'},
  async getDirectoryHandle(n,o){const p=pre?pre+'/'+n:n;if(!dirs.has(p)){if(o&&o.create){const q=p.split('/');for(let i=1;i<=q.length;i++)dirs.add(q.slice(0,i).join('/'))}else throw new DOMException('nf','NotFoundError')}return mkDir(p,n)},
  async getFileHandle(n,o){const p=pre?pre+'/'+n:n;if(!st[p]){if(o&&o.create)st[p]={data:new Uint8Array(0),mod:Date.now()};else throw new DOMException('nf','NotFoundError')}return mkFile(p,n)},
  async*entries(){const seen=new Set();const pr=pre?pre+'/':'';for(const d of dirs){if(!d.startsWith(pr))continue;const r=d.slice(pr.length);if(!r||r.includes('/'))continue;seen.add(r);yield[r,mkDir(d,r)]}for(const k of Object.keys(st)){if(!k.startsWith(pr))continue;const r=k.slice(pr.length);if(r.includes('/'))continue;yield[r,mkFile(k,r)]}}});
window.__LZB_TEST={rec:mkDir('rec','raw'),titles:mkDir('titles','20 Titles')};})();`}
