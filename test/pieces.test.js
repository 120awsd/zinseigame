const {test}=require('node:test');const assert=require('node:assert/strict');const server=require('../server');
const image='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAIAAAACACAYAAADDPmHLAAADBElEQVR4nO3dO3LVQBSEYUGxDtgSCTEJyyIhJmFLsBGIVIWnrq81mvOc/r+c8uh060h+YB8HAAAAAAAAgP29yz5AhN+fv/69+28//fqx9Yy2u7iVsK/aqRTtLyQi8Ld0LkTLg1cI/TXdytDqsJWDH3UpQotDdgp+VL0IpQ/XOfhR1SKUPNROwY+qFaHUYXYOflSlCO+zD3BSCv846lxviQJUGUa0CteduoYqDKCKrEdC2gYg/Jey5pFSAMJ/LGMu4QUg/Oei5xNaAMK/JnJOYQUg/DlR8wopAOHfEzE39wIQ/hrv+bkWgPBteM7RrQCEb8trni4FIHwfHnMt8b0A5DEvAHe/L+v5mhaA8GNYztmsAIQfy2revAOIMykAd38Oi7mzAcQtF4C7P9fq/NkA4pYKwN1fw0oObABxtwvA3V/L3TzYAOJu/Sx65N3/8fuXqA/l7s+3n+4fY/b/F7ABxFEAcdMF4OWvttl82ADiKIA4CiBuqgA8/3uYyYkNII4CiKMA4iiAuMsF4AWwl6t5sQHEUQBxFEAcBRBHAcRRAHEUQBwFEEcBxFEAcRRAHAUQRwHEUQBxlwtQ5a9c4ZqrebEBxFEAcRRAHAUQN1UAXgR7mMmJDSDuQ/YB3hLxWzWUsQHETReA94Da+B1BmEIBxN0qAI+Bmu7kwgYQd7sAbIFa7ubBBhC3VAC2QA0rObABxC0XgC2Qa3X+bABxJgVgC+SwmDsbQJxZAdgCsazmbboBKEEMyzmbPwIogS/r+fIOIM6lAGwBHx5zddsAlMCW1zxdHwGUwIbnHN3fASjBGu/5hbwEUoJ7IuYW9lkAJZgTNa/QTwMpwTWRcwr/OgAleC56PilfCKIEj2XMJe0rgZTgpax5lAhB+c/RZN8IJb4XkD2ELBWuu0QBjqPGMCJVud4Shxjt/EioEvyp1GFGOxWhWvCnkocadS5C1eBPpQ836lSE6sGfWhxyVLkIXYI/tTrsIxXK0C30/7U9+GsiCtE58NE2F/LMSil2ChsAAAAAAADC/gHucgirizadUAAAAABJRU5ErkJggg== ' .trim();
test('custom pieces sync across clients, survive start, and are served as PNG; invalid inputs are rejected',async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{const base='http://127.0.0.1:'+server.address().port;const api=async(n,d)=>{let r=await fetch(base+'/api/'+n,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)});return {status:r.status,...await r.json()};};
 const a=await api('create',{name:'PC',piece:image});assert.equal(a.status,200);const src=a.players[0].piece;assert.match(src,/^\/api\/piece\//);assert.ok(!JSON.stringify(a).includes('base64'));
 const bad=await api('join',{code:a.code,name:'bad',piece:'data:image/svg+xml;base64,AAAA'});assert.equal(bad.status,400);
 const b=await api('join',{code:a.code,name:'Mobile',piece:'sport'});assert.equal(b.status,200);assert.equal(b.players.length,2);assert.equal(b.players[0].piece,src);assert.equal(b.players[1].piece,'sport');
 const bytes=await fetch(base+src);assert.equal(bytes.status,200);assert.equal(bytes.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await bytes.arrayBuffer()),Buffer.from(image.split(',')[1],'base64'));
 const start=await api('start',{code:a.code,token:a.token,revision:b.revision});assert.equal(start.status,200);assert.equal(start.game.players.find(p=>p.name==='PC').piece,src);
 const peer=await api('state',{code:b.code,token:b.token});assert.deepEqual(peer.game.players,start.game.players);
 const local=await api('create',{mode:'local',names:['1','2','3','4','5','6'],pieces:[image,image,image,image,image,image]});assert.equal(local.status,200);assert.equal(new Set(local.players.map(p=>p.piece)).size,6);
 const invalid=await api('create',{name:'invalid',piece:'https://example.com/x.png'});assert.equal(invalid.status,400);
 const invalidPng=await api('create',{name:'invalid',piece:'data:image/png;base64,AAAA'});assert.equal(invalidPng.status,400);
 const big=await api('create',{name:'invalid',piece:'data:image/png;base64,'+'A'.repeat(120000)});assert.equal(big.status,400);
 for(const asset of ['/pieces.js','/pieces.css'])assert.equal((await fetch(base+asset)).status,200);
 }finally{await new Promise(r=>server.close(r));}
});
