const {test}=require('node:test');
const assert=require('node:assert/strict');
const server=require('../server');

test('PC and mobile clients share one room, take turns and synchronize',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const desktop='Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0';
  const mobile='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile Safari/605.1';
  const api=async(name,b,ua=desktop)=>{const r=await fetch(base+'/api/'+name,{method:'POST',headers:{'Content-Type':'application/json','User-Agent':ua},body:JSON.stringify(b)});return {status:r.status,...await r.json()};};
  const a=await api('create',{name:'PC'}),b=await api('join',{code:a.code,name:'スマホ'},mobile);
  assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(b.players.length,2);
  const creds=v=>({code:v.code,token:v.token});const ua=v=>v===a?desktop:mobile;
  let s=await api('state',creds(a));let start=await api('start',{...creds(a),revision:s.revision});assert.ok(start.game);
  let active=start.game.players[0].name==='PC'?a:b, other=active===a?b:a;
  const wrong=await api('act',{...creds(other),revision:start.revision,action:'setup',value:'business'},ua(other));assert.equal(wrong.status,400);
  let good=await api('act',{...creds(active),revision:start.revision,action:'setup',value:'business'},ua(active));assert.equal(good.status,200);assert.equal(good.game.phase,'roll');
  let sync=await api('state',creds(other),ua(other));assert.deepEqual(sync.game,good.game);
  const stale=await api('act',{...creds(active),revision:start.revision,action:'roll'},ua(active));assert.equal(stale.status,400);
  // Both clients use the same API. Continue until each has taken a turn and rolled.
  const rolled=new Set();s=good;
  for(let i=0;i<80&&rolled.size<2;i++){
   const v=s.game.players[s.game.turn].name==='PC'?a:b;const peer=v===a?b:a;
   const action=s.game.phase==='setup'?'setup':s.game.phase==='choice'?'choose':'roll';
   const value=action==='setup'?'business':action==='choose'?s.game.pending.options[0].id:'';
   s=await api('act',{...creds(v),revision:s.revision,action,value},ua(v));assert.equal(s.status,200);
   if(action==='roll')rolled.add(v);
   const peerState=await api('state',creds(peer),ua(peer));assert.equal(peerState.revision,s.revision);assert.deepEqual(peerState.game,s.game);
  }
  assert.equal(rolled.size,2);
  for(const userAgent of [desktop,mobile]){for(const path of ['/','/style.css','/mobile.css','/board.css','/game-ui.css','/board.js','/app.js','/health'])assert.equal((await fetch(base+path,{headers:{'User-Agent':userAgent}})).status,200);}
  const invited=await fetch(base+'/?room='+a.code,{headers:{'User-Agent':mobile}});assert.equal(invited.status,200);assert.match(await invited.text(),/mobile-nav/);
 }finally{await new Promise(r=>server.close(r));}
});
