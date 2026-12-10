'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {randomBytes,randomInt}=require('node:crypto');
const G=require('./game');
const rooms=new Map();
const colors=['#e45d55','#2585d6','#24a47f','#c58b14','#8b64d2','#d365a1'];
const pieceDefaults=['red','blue','green','yellow','purple','pink','bus','sport'];
const PNG_PREFIX='data:image/png;base64,';
function pieceOf(r,value,index){if(value==null)return pieceDefaults[index%pieceDefaults.length];if(pieceDefaults.includes(value))return value;if(typeof value!=='string'||value.length>110000||!/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('コマ画像の形式またはサイズが不正です');const buf=Buffer.from(value.slice(PNG_PREFIX.length),'base64');if(buf.length<45||buf.length>82000||buf.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||buf.readUInt32BE(8)!==13||buf.toString('ascii',12,16)!=='IHDR'||buf.readUInt32BE(16)!==128||buf.readUInt32BE(20)!==128||buf.toString('ascii',buf.length-8,buf.length-4)!=='IEND')throw Error('128pxのPNG画像を選んでください');let key=randomBytes(16).toString('hex');r.pieces.set(key,buf);return '/api/piece/'+r.code+'/'+key;}
const token=()=>randomBytes(24).toString('hex');
const nameOf=v=>String(v??'').trim().slice(0,18)||'プレイヤー';
const roomCode=()=>{let code;do{code=Array.from({length:6},()=> 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');}while(rooms.has(code));return code;};
function add(r,name,t,piece){const p=G.createPlayer(randomBytes(6).toString('hex'),nameOf(name),colors[r.players.length]);p.piece=pieceOf(r,piece,r.players.length);r.players.push(p);r.owners[p.id]=t;return p;}
function view(r,t){return {code:r.code,mode:r.mode,length:r.length,extras:r.extras,host:r.host===t,mine:r.players.filter(p=>r.owners[p.id]===t).map(p=>p.id),players:r.players,game:r.game?{...r.game,queue:undefined,treasurePool:undefined,challenge:r.game.challenge?{kind:r.game.challenge.kind,progress:r.game.challenge.entries.length,total:r.game.challenge.participants.length}:null,players:r.players.map(p=>({...p,net:G.net(p,r.game)}))}:null,revision:r.rev};}
function scheduleCPU(r){if(r.cpuTimer||!r.game||r.game.finished||!r.game.players[r.game.turn].cpu)return;r.cpuTimer=setTimeout(()=>{r.cpuTimer=null;if(!rooms.has(r.code)||!r.game||r.game.finished)return;try{if(G.cpuAct(r.game)){r.rev++;r.touched=Date.now();}}catch(e){console.error('CPU turn:',e);}scheduleCPU(r);},2000);r.cpuTimer.unref();}
function auth(b){let r=rooms.get(String(b.code||'').toUpperCase());if(!r)throw Error('ルームが見つかりません。終了またはサーバー再起動の可能性があります。');if(typeof b.token!=='string'||!b.token||!Object.values(r.owners).includes(b.token))throw Error('このルームの参加権限がありません');r.touched=Date.now();return r;}
function respond(res,status,data){
 if(res.destroyed||res.writableEnded)return;
 if(res.headersSent){res.destroy();return;}
 const payload=JSON.stringify(data);
 res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
 res.end(payload);
}
async function body(req){let parts=[],n=0;for await(const part of req){n+=part.length;if(n>700000)throw Error('データが大きすぎます');parts.push(part);}return JSON.parse(Buffer.concat(parts).toString()||'{}');}
const files={'/expanded.css':['expanded.css','text/css; charset=utf-8'],'/effects.js':['effects.js','text/javascript; charset=utf-8'],'/pieces.js':['pieces.js','text/javascript; charset=utf-8'],'/pieces.css':['pieces.css','text/css; charset=utf-8'],'/game-ui.css':['game-ui.css','text/css; charset=utf-8'],'/board.css':['board.css','text/css; charset=utf-8'],'/board.js':['board.js','text/javascript; charset=utf-8'],'/':['index.html','text/html; charset=utf-8'],'/style.css':['style.css','text/css; charset=utf-8'],'/mobile.css':['mobile.css','text/css; charset=utf-8'],'/app.js':['app.js','text/javascript; charset=utf-8']};
const server=http.createServer(async(req,res)=>{try{let url=new URL(req.url,'http://localhost');if(req.method==='GET'&&url.pathname.startsWith('/api/piece/')){const m=/^\/api\/piece\/([A-Z2-9]{6})\/([a-f0-9]{32})$/.exec(url.pathname),img=m&&rooms.get(m[1])?.pieces.get(m[2]);if(!img)return respond(res,404,{error:'画像が見つかりません'});res.writeHead(200,{'Content-Type':'image/png','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox",'Cache-Control':'private, max-age=3600'});return res.end(img);}if((req.method==='GET'||req.method==='HEAD')&&url.pathname==='/health')return respond(res,200,{ok:true});if(req.method==='GET'&&url.pathname==='/api/config')return respond(res,200,{board:G.board,business:G.business,forest:G.forest,jobs:G.jobs,houses:G.houses,treasures:G.treasures,lengths:G.content.lengths,labels:G.content.labels,extraLabels:G.content.extraLabels});if((req.method==='GET'||req.method==='HEAD')&&Object.hasOwn(files,url.pathname)){
 const [f,type]=files[url.pathname];
 // Read before sending headers so a missing asset cannot cause a second response.
 let data;
 try{data=fs.readFileSync(path.join(__dirname,'public',f));}
 catch(e){console.error('Static file read failed:',f,e.code||e.message);return respond(res,e.code==='ENOENT'?404:500,{error:'ファイルを読み込めません: '+f});}
 res.writeHead(200,{'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Content-Length':data.length});
 return res.end(req.method==='HEAD'?undefined:data);
 }if(req.method!=='POST'||!url.pathname.startsWith('/api/'))return respond(res,404,{error:'Not found'});
const b=await body(req);let r,t;
if(url.pathname==='/api/create'){if(rooms.size>=500)throw Error('ルームが満員です');t=token();r={code:roomCode(),mode:b.mode==='local'?'local':b.mode==='solo'?'solo':'online',length:Object.hasOwn(G.content.lengths,b.length)?b.length:'standard',extras:Array.isArray(b.extras)?[...new Set(b.extras.filter(x=>Object.hasOwn(G.content.extraLabels,x)))]:[],host:t,owners:{},pieces:new Map(),players:[],game:null,rev:0,touched:Date.now()};if(r.mode==='local'){if(!Array.isArray(b.names)||b.names.length<2||b.names.length>6)throw Error('2～6人を入力してください');b.names.forEach((n,i)=>add(r,n,t,b.pieces?.[i]));}else{add(r,b.name,t,b.piece);if(r.mode==='solo'){const count=Number(b.cpuCount)||2;if(!Number.isInteger(count)||count<1||count>5)throw Error('CPUは1〜5人です');for(let i=0;i<count;i++){const p=add(r,'CPU '+(i+1),null);p.cpu=true;}}}rooms.set(r.code,r);return respond(res,200,{...view(r,t),token:t});}
if(url.pathname==='/api/join'){r=rooms.get(String(b.code||'').trim().toUpperCase());if(!r||r.mode!=='online')throw Error('オンラインルームが見つかりません');if(r.game||r.players.length>=6)throw Error('このルームは開始済み、または満員です');t=token();add(r,b.name,t,b.piece);r.rev++;r.touched=Date.now();return respond(res,200,{...view(r,t),token:t});}
r=auth(b);t=b.token;if(url.pathname==='/api/state')return respond(res,200,view(r,t));if(b.revision!==r.rev)throw Error('状態が更新されました。もう一度操作してください');
if(url.pathname==='/api/start'){if(t!==r.host||r.game||r.players.length<2)throw Error('開始にはホストと2人以上が必要です');for(let i=r.players.length-1;i>0;i--){const j=randomInt(i+1);[r.players[i],r.players[j]]=[r.players[j],r.players[i]];}r.game=G.newGame(r.players,r.length,r.extras);r.rev++;scheduleCPU(r);return respond(res,200,view(r,t));}
if(url.pathname==='/api/act'){if(!r.game)throw Error('未開始です');const p=r.game.players[r.game.turn];if(r.owners[p.id]!==t)throw Error('他のプレイヤーの番です');G.act(r.game,p.id,b.action,b.value);r.rev++;scheduleCPU(r);return respond(res,200,view(r,t));}
if(url.pathname==='/api/leave'){if(r.game&&!r.game.finished)throw Error('進行中のゲームです。再入室用にこのタブを保管してください');if(t===r.host||r.game?.finished){if(t===r.host)rooms.delete(r.code);return respond(res,200,{ok:true});}for(const p of r.players)if(r.owners[p.id]===t&&p.piece?.startsWith("/api/piece/"))r.pieces.delete(p.piece.split("/").pop());r.players=r.players.filter(p=>r.owners[p.id]!==t);for(const id of Object.keys(r.owners))if(r.owners[id]===t)delete r.owners[id];r.rev++;return respond(res,200,{ok:true});}
return respond(res,404,{error:'Not found'});
}catch(e){
 if(res.headersSent){console.error('Request failed after headers:',e);if(!res.writableEnded&&!res.destroyed)res.destroy();return;}
 return respond(res,400,{error:e.message||'操作に失敗しました'});
 }});
setInterval(()=>{for(const [code,r] of rooms)if(Date.now()-r.touched>6*60*60*1000)rooms.delete(code);},60000).unref();
if(require.main===module){const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log(`Life Journey: http://localhost:${port}`));}
module.exports=server;
