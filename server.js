'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,randomInt}=require('node:crypto');
const G=require('./game');
const rooms=new Map();
const colors=['#e45d55','#2585d6','#24a47f','#c58b14','#8b64d2','#d365a1'];
const token=()=>randomBytes(24).toString('hex');
const nameOf=v=>String(v??'').trim().slice(0,18)||'プレイヤー';
const roomCode=()=>{let code;do{code=Array.from({length:6},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');}while(rooms.has(code));return code;};
function add(r,name,t){const p=G.createPlayer(randomBytes(6).toString('hex'),nameOf(name),colors[r.players.length]);r.players.push(p);r.owners[p.id]=t;return p;}
function view(r,t){return {code:r.code,mode:r.mode,host:r.host===t,mine:r.players.filter(p=>r.owners[p.id]===t).map(p=>p.id),players:r.players,game:r.game?{...r.game,queue:undefined,treasurePool:undefined,players:r.players.map(p=>({...p,net:G.net(p)}))}:null,revision:r.rev};}
function auth(b){let r=rooms.get(String(b.code||'').toUpperCase());if(!r)throw Error('ルームが見つかりません。終了またはサーバー再起動の可能性があります。');if(!Object.values(r.owners).includes(b.token))throw Error('このルームの参加権限がありません');r.touched=Date.now();return r;}
function respond(res,status,data){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));}
async function body(req){let parts=[],n=0;for await(const part of req){n+=part.length;if(n>16000)throw Error('データが大きすぎます');parts.push(part);}return JSON.parse(Buffer.concat(parts).toString()||'{}');}
const files={'/game-ui.css':['game-ui.css','text/css; charset=utf-8'],'/board.css':['board.css','text/css; charset=utf-8'],'/board.js':['board.js','text/javascript; charset=utf-8'],'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/mobile.css':['mobile.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8']};
const server=http.createServer(async(req,res)=>{try{let url=new URL(req.url,'http://localhost');if(req.method==='GET'&&url.pathname==='/health')return respond(res,200,{ok:true});if(req.method==='GET'&&url.pathname==='/api/config')return respond(res,200,{board:G.board,business:G.business,forest:G.forest,jobs:G.jobs,houses:G.houses,treasures:G.treasures});if(req.method==='GET'&&files[url.pathname]){let [f,type]=files[url.pathname];res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache'});return res.end(fs.readFileSync(path.join(__dirname,'public',f)));}if(req.method!=='POST'||!url.pathname.startsWith('/api/'))return respond(res,404,{error:'Not found'});
const b=await body(req);let r,t;
if(url.pathname==='/api/create'){if(rooms.size>=500)throw Error('ルームが満員です');t=token();r={code:roomCode(),mode:b.mode==='local'?'local':'online',host:t,owners:{},players:[],game:null,rev:0,touched:Date.now()};if(r.mode==='local'){if(!Array.isArray(b.names)||b.names.length<2||b.names.length>6)throw Error('2～6人を入力してください');b.names.forEach(n=>add(r,n,t));}else add(r,b.name,t);rooms.set(r.code,r);return respond(res,200,{...view(r,t),token:t});}
if(url.pathname==='/api/join'){r=rooms.get(String(b.code||'').trim().toUpperCase());if(!r||r.mode!=='online')throw Error('オンラインルームが見つかりません');if(r.game||r.players.length>=6)throw Error('このルームは開始済み、または満員です');t=token();add(r,b.name,t);r.rev++;r.touched=Date.now();return respond(res,200,{...view(r,t),token:t});}
r=auth(b);t=b.token;if(url.pathname==='/api/state')return respond(res,200,view(r,t));if(b.revision!==r.rev)throw Error('状態が更新されました。もう一度操作してください');
if(url.pathname==='/api/start'){if(t!==r.host||r.game||r.players.length<2)throw Error('開始にはホストと2人以上が必要です');for(let i=r.players.length-1;i>0;i--){const j=randomInt(i+1);[r.players[i],r.players[j]]=[r.players[j],r.players[i]];}r.game=G.newGame(r.players);r.rev++;return respond(res,200,view(r,t));}
if(url.pathname==='/api/act'){if(!r.game)throw Error('未開始です');const p=r.game.players[r.game.turn];if(r.owners[p.id]!==t)throw Error('他のプレイヤーの番です');G.act(r.game,p.id,b.action,b.value);r.rev++;return respond(res,200,view(r,t));}
if(url.pathname==='/api/leave'){if(r.game&&!r.game.finished)throw Error('進行中のゲームです。再入室用にこのタブを保管してください');if(t===r.host||r.game?.finished){if(t===r.host)rooms.delete(r.code);return respond(res,200,{ok:true});}r.players=r.players.filter(p=>r.owners[p.id]!==t);for(const id of Object.keys(r.owners))if(r.owners[id]===t)delete r.owners[id];r.rev++;return respond(res,200,{ok:true});}
return respond(res,404,{error:'Not found'});
}catch(e){return respond(res,400,{error:e.message||'操作に失敗しました'});}});
setInterval(()=>{for(const [code,r] of rooms)if(Date.now()-r.touched>6*60*60*1000)rooms.delete(code);},60000).unref();
if(require.main===module){const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log(`Life Journey: http://localhost:${port}`));}
module.exports=server;
