const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const server=require('../server');

test('static file errors return once and the server remains healthy',async(t)=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const read=fs.readFileSync;
  const target=path.join(__dirname,'../public/index.html');
  let failure='ENOENT';
  const mock=t.mock.method(fs,'readFileSync',function(file,...args){
   if(file===target&&failure)throw Object.assign(new Error('simulated read failure'),{code:failure});
   return read.call(this,file,...args);
  });
  try{
   for(const [code,status] of [['ENOENT',404],['EACCES',500]]){
    failure=code;
    const response=await fetch(base+'/');assert.equal(response.status,status);
    assert.match((await response.json()).error,/index\.html/);
    assert.equal((await fetch(base+'/health')).status,200);
   }
   failure=null;
   assert.equal((await fetch(base+'/')).status,200);
   assert.equal((await fetch(base+'/health',{method:'HEAD'})).status,200);
   assert.equal((await fetch(base+'/',{method:'HEAD'})).status,200);
   for(const p of ['/style.css','/mobile.css','/board.css','/game-ui.css','/pieces.css','/expanded.css','/effects.js','/pieces.js','/board.js','/app.js','/api/config']){
    const r=await fetch(base+p);assert.equal(r.status,200,p);await r.arrayBuffer();
   }
  }finally{mock.mock.restore();}
 }finally{await new Promise(r=>server.close(r));}
});
