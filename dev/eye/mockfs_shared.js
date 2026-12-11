// the in-memory folder mock, shared by every frame of the page (Eye Magic runs two apps in frames)
const base=require('/home/claude/slice/test/mockfs.js');
module.exports=function(files){let s=base(files);
  const rep=(a,b)=>{if(!s.includes(a))throw new Error('mockfs_shared: pattern not found: '+a);s=s.replace(a,b)};
  rep('const st={};','const TOP=(window.top!==window&&window.top.__FS)?window.top:null;const st=TOP?TOP.__FS:{};');
  rep('for(const k in raw){','if(!TOP)for(const k in raw){');
  rep('const dirs=new Set();for(const k in st)','const dirs=TOP?TOP.__DIRS:new Set();if(!TOP)for(const k in st)');
  return s};
