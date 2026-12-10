const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const read=name=>fs.readFileSync(path.join(__dirname,'../public',name),'utf8');
test('mobile markup, four navigation views, touch targets, safe area and resume handlers',()=>{
 const html=read('index.html'),css=read('mobile.css'),js=read('app.js');
 assert.match(html,/viewport-fit=cover/);assert.match(html,/href="\/mobile.css"/);
 for(const name of ['play','map','assets','log']){assert.ok(html.includes(`data-view="${name}"`));assert.ok(css.includes(`data-view=${name}`));}
 for(const id of ['shareRoom','mobileTurnName','mobileCash','mobileLocation','mobileRecent','tileDialog'])assert.ok(html.includes(`id="${id}"`));
 assert.match(css,/safe-area-inset-bottom/);assert.match(css,/min-height:44px/);assert.match(css,/position:fixed/);assert.match(js,/visibilitychange/);assert.match(js,/navigator\.share/);assert.match(js,/URLSearchParams/);
});

test('immersive screen transitions and board HUD assets are connected',()=>{
 const html=read('index.html'),css=read('game-ui.css'),js=read('app.js'),board=read('board.js');
 for(const id of ['titleScreen','modeScreen','entryScreen','lobby','game','results','spinOverlay','gameMenuDialog','mapViewport','mapAction'])assert.ok(html.includes(`id="${id}"`));
 assert.match(html,/href="\/game-ui.css"/);assert.match(css,/height:100dvh/);assert.match(css,/\.map-viewport\{position:absolute;inset:0/);assert.match(js,/spinScene/);assert.match(js,/homeStep/);assert.match(board,/pointermove/);assert.match(board,/touchmove/);
});
