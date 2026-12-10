'use strict';
const {randomInt}=require('node:crypto');
const roll=()=>randomInt(1,11);
const jobs={employee:['会社員',12000,'管理職',30000, [1,2,3,4,5,6,7,8]],doctor:['医師',18000,'専門医',45000,[2,3,4,5,6,7,8,9]],artist:['デザイナー',15000,'アートディレクター',40000,[3,4,5,6,7,8]],engineer:['エンジニア',20000,'技術責任者',48000,[4,5,6,7,8,9]],athlete:['アスリート',16000,'トップ選手',55000,[5,6,7,8,9,10]],teacher:['大学教員',23000,'研究室長',45000,[5,6,7,8,9]],cook:['料理人',17000,'料理長',40000,[2,3,4,5,6,7]]};
const houses=[{name:'小さな家',price:30000,limit:3},{name:'庭付きの家',price:60000,limit:1},{name:'街のマンション',price:90000,limit:1},{name:'丘の別荘',price:120000,limit:1}];
const treasures=[{name:'古いコイン',value:20000},{name:'記念時計',value:35000},{name:'宝石の首飾り',value:45000},{name:'名画',value:70000},{name:'希少な彫刻',value:90000},{name:'クラシックカー',value:110000},{name:'星の写真集',value:15000},{name:'アンティーク家具',value:55000}];
const tile=(name,type,desc,extra={})=>({name,type,desc,...extra});
const pay=(name,n)=>tile(name,n>0?'gain':'loss',`${n>0?'受取':'支払'} $${Math.abs(n).toLocaleString('en-US')}`,{amount:n});
const salary=(name='給料日',extra={})=>tile(name,'pass','通過でも給料を受け取る',{effect:'salary',...extra});
const stop=(name,effect,desc)=>tile(name,'stop',desc,{effect});
const job=(key)=>tile(jobs[key][0]+'の道','job','希望すれば就職・転職',{effect:'job',job:key});
const board=[tile('START','start','人生の出発点'),pay('新生活',-3000),job('doctor'),pay('資格取得',-5000),job('artist'),job('engineer'),job('athlete'),salary('最初の給料日'),pay('臨時収入',10000),tile('生命保険','choice','加入料 $5,000',{effect:'life'}),pay('旅行',-8000),tile('株を買う','choice','1枚 $10,000／最大2枚',{effect:'stocks'}),stop('ランクアップ','rank','昇進ルーレット・給料'),pay('お祝い金',15000),tile('宝箱','treasure','お宝を1つ獲得',{effect:'treasure'}),pay('引っ越し',-12000),stop('結婚!?','marriage','ルーレットで結婚・進路選択'),pay('休日',-5000),tile('子ども誕生','family','子ども1人・お祝い',{effect:'child',count:1}),salary('給料日・家を買う',{effect:'house'}),tile('火災保険','choice','加入料 $5,000',{effect:'fire'}),job('teacher'),tile('交通事故','loss','支払 $30,000／自動車保険',{effect:'accident'}),pay('副業成功',25000),tile('株チャレンジ','choice','6・7・8で1枚 $30,000',{effect:'stockChallenge'}),stop('お宝チャレンジ','treasureChallenge','全員から抽選でお宝'),salary(),tile('子ども誕生','family','子ども2人・お祝い',{effect:'child',count:2}),pay('教育費',-20000),job('cook'),tile('家の災害','loss','家を失う／火災保険',{effect:'disaster'}),tile('宝箱','treasure','お宝を1つ獲得',{effect:'treasure'}),salary('給料日・家を買う',{effect:'house'}),tile('入院','loss','支払 $40,000／生命保険',{effect:'hospital'}),tile('生命保険満期','pass','未使用なら $100,000',{effect:'maturity'}),pay('事業が成功',40000),tile('株を買う','choice','1枚 $10,000／最大2枚',{effect:'stocks'}),pay('大きな出費',-45000),salary(),stop('決算日','settle','家族の祝い金・借金の精算'),pay('最後の旅行',-10000),tile('億万長者の土地','goal','到着順に賞金')];
const business={2:tile('会社員になる','pass','通過でも会社員になる',{effect:'employee'}),3:pay('仕事の準備',-2000),4:pay('初めての賞与',5000),5:pay('通勤費',-3000),6:pay('業績アップ',8000)};
const forest={17:pay('自然体験',5000),18:pay('山の宿',-6000),20:pay('農園の収穫',15000),21:tile('森の宝箱','treasure','お宝を1つ獲得',{effect:'treasure'}),23:pay('別荘の手入れ',-12000)};
const goal=board.length-1;
const money=n=>`$${n.toLocaleString('en-US')}`;
function createPlayer(id,name,color){return {id,name,color,pos:0,cash:5000,debt:0,job:null,rank:false,course:null,route:null,spouse:false,children:0,house:null,treasures:[],stocks:0,insurance:{auto:false,life:false,fire:false},bought:{auto:false,life:false,fire:false},status:'playing',arrival:null};}
function newGame(players){return {players,turn:0,phase:'setup',pending:null,queue:[],logs:[],lastRoll:null,rollSeq:0,round:1,treasurePool:treasures.map((_,i)=>i),arrivals:0,finished:false};}
function log(g,p,text){g.logs.unshift(`${p?p.name+'：':''}${text}`);g.logs=g.logs.slice(0,100);}
function debit(g,p,n){if(p.cash<n){let count=Math.ceil((n-p.cash)/20000);p.debt+=count;p.cash+=count*20000;log(g,p,`銀行から ${money(count*20000)} 借入`);}p.cash-=n;}
function credit(g,p,n){p.cash+=n;}
function spin(g,p){const n=roll();g.lastRoll={name:p.name,n,seq:++g.rollSeq};return n;}
function salaryPay(g,p){let n=p.job?(p.rank?jobs[p.job][3]:jobs[p.job][1]):spin(g,p)*1000;credit(g,p,n);log(g,p,`給料 ${money(n)}`);}
function currentTile(p,i){return (p.course==='business'&&business[i])||(p.route==='forest'&&forest[i])||board[i];}
function ask(g,title,desc,options,kind){g.phase='choice';g.pending={title,desc,options,kind};}
function availableJob(g,p,key){return key==='employee'||!g.players.some(o=>o!==p&&o.job===key&&o.status==='playing');}
function giveTreasure(g,p){if(!g.treasurePool.length){log(g,p,'お宝は品切れ');return;}const i=g.treasurePool.splice(randomInt(g.treasurePool.length),1)[0];p.treasures.push(i);log(g,p,`お宝「${treasures[i].name}」獲得`);}
function next(g){g.pending=null;g.queue=[];if(g.players.every(p=>p.status!=='playing')){g.finished=true;g.phase='finished';log(g,null,'全員の旅が終了！');return;}g.turn=(g.turn+1)%g.players.length;if(g.turn===0)g.round++;g.phase=g.players[g.turn].course?'roll':'setup';}
function resolveQueue(g,p){while(g.queue.length){const {i,t}=g.queue.shift();if(i===undefined)continue;const e=t.effect;if(t.amount!==undefined){if(t.amount>0)credit(g,p,t.amount);else debit(g,p,-t.amount);log(g,p,`${t.name} ${t.amount>0?'+':'-'}${money(Math.abs(t.amount))}`);continue;}
 switch(e){
 case 'employee':if(!p.job){p.job='employee';log(g,p,'会社員に就職');}break;
 case 'job':if(availableJob(g,p,t.job)&&p.job!==t.job){ask(g,t.name,`給料 ${money(jobs[t.job][1])}。職業を変更しますか？`,[{id:t.job,label:'この職業に就く'},{id:'skip',label:'見送る'}],'job');return;}break;
 case 'salary':salaryPay(g,p);break;
 case 'house':{salaryPay(g,p);if(p.house!==null)break;const opts=houses.flatMap((h,k)=>g.players.filter(o=>o.house===k).length<h.limit?[{id:String(k),label:`${h.name} ${money(h.price)}`}]:[]);if(opts.length){ask(g,'マイホーム','家は最後に購入額の2倍で評価されます。借入購入も可能。',[...opts,{id:'skip',label:'買わない'}],'house');return;}break;}
 case 'rank':{if(p.job&&!p.rank){let n=spin(g,p);p.rank=jobs[p.job][4].includes(n);log(g,p,`昇進ルーレット ${n}：${p.rank?'成功！':'今回は見送り'}`);}salaryPay(g,p);break;}
 case 'life':case 'fire':if(!p.bought[e]){ask(g,t.name,'一度だけ加入できます。',[{id:'yes',label:'加入 $5,000'},{id:'skip',label:'加入しない'}],e);return;}break;
 case 'stocks':if(p.stocks<2){ask(g,'株の購入','1枚 $10,000。保有上限2枚。',[...Array.from({length:2-p.stocks},(_,k)=>({id:String(k+1),label:`${k+1}枚買う ${money((k+1)*10000)}`})),{id:'skip',label:'買わない'}],'stocks');return;}break;
 case 'stockChallenge':if(p.stocks){let n=spin(g,p);let gain=[6,7,8].includes(n)?p.stocks*30000:0;credit(g,p,gain);log(g,p,`株チャレンジ ${n}：${money(gain)}`);}break;
 case 'treasure':giveTreasure(g,p);break;
 case 'treasureChallenge':{const eligible=g.players.filter(o=>o.status==='playing');const winner=eligible[randomInt(eligible.length)];log(g,null,`お宝抽選の勝者：${winner.name}`);giveTreasure(g,winner);break;}
 case 'marriage':{let n=spin(g,p);p.spouse=n%2===0;log(g,p,p.spouse?'結婚しました！':'独身の道を選びました');ask(g,'これからの暮らし','街コースか森コースを選びます。',[{id:'city',label:'街コース'},{id:'forest',label:'森コース'}],'route');return;}
 case 'child':{p.children+=t.count;for(const o of g.players){if(o!==p&&o.status==='playing'){debit(g,o,t.count*5000);credit(g,p,t.count*5000);}}log(g,p,`子どもが ${t.count} 人増えた`);break;}
 case 'accident':case 'hospital':{let k=e==='accident'?'auto':'life';if(p.insurance[k]){p.insurance[k]=false;log(g,p,'保険で支払い免除');}else{let n=e==='accident'?30000:40000;debit(g,p,n);log(g,p,`支払 ${money(n)}`);}break;}
 case 'disaster':if(p.house!==null){if(p.insurance.fire){p.insurance.fire=false;credit(g,p,20000);log(g,p,'火災保険金 $20,000');}p.house=null;log(g,p,'家を失った');}break;
 case 'maturity':if(p.insurance.life){p.insurance.life=false;credit(g,p,100000);log(g,p,'生命保険満期 $100,000');}break;
 case 'settle':{credit(g,p,(p.children+(p.spouse?1:0))*30000);if(p.debt&&p.cash<p.debt*25000){if(p.house!==null){credit(g,p,houses[p.house].price*2);p.house=null;}while(p.treasures.length&&p.cash<p.debt*25000){credit(g,p,treasures[p.treasures.pop()].value);}}if(p.cash>=p.debt*25000){p.cash-=p.debt*25000;p.debt=0;log(g,p,'決算完了');}else{ask(g,'人生最大の賭け','数字を当てると $500,000。返済できなければ開拓地へ。',Array.from({length:10},(_,k)=>({id:String(k+1),label:String(k+1)})),'gamble');return;}break;}
 default:if(t.type==='goal'){p.status='goal';p.arrival=++g.arrivals;let prize=[100000,50000,30000,10000][p.arrival-1]||0;credit(g,p,prize);log(g,p,`ゴール ${p.arrival}着・賞金 ${money(prize)}`);}break;
 }}next(g);}
function act(g,id,action,value){if(g.finished)throw Error('ゲーム終了');const p=g.players[g.turn];if(p.id!==id)throw Error('自分の番ではありません');if(action==='setup'&&g.phase==='setup'){if(!['business','expert','business-auto','expert-auto'].includes(value))throw Error('進路が不正です');p.course=value.split('-')[0];if(value.endsWith('-auto')){debit(g,p,1000);p.insurance.auto=p.bought.auto=true;}g.phase='roll';log(g,p,`${p.course==='business'?'ビジネス':'専門'}コースを選択`);return;}
 if(action==='repay'&&g.phase==='roll'&&p.status==='playing'){if(p.debt<1||p.cash<20000)throw Error('返済できません');p.cash-=20000;p.debt--;log(g,p,'約束手形を1枚返済');return;}
 if(action==='roll'&&g.phase==='roll'){let n=spin(g,p);if(p.status!=='playing'){if(p.status==='goal'&&n===8){credit(g,p,20000);log(g,p,'ゴール後ボーナス $20,000');}if(p.status==='frontier'){credit(g,p,n*1000);log(g,p,`開拓地の補助金 ${money(n*1000)}`);}next(g);return;}let end=Math.min(goal,p.pos+n);g.queue=[];for(let i=p.pos+1;i<=end;i++){let t=currentTile(p,i);if(t.type==='stop'){end=i;break;}}for(let i=p.pos+1;i<=end;i++){let t=currentTile(p,i);if(i===end||t.type==='pass')g.queue.push({i,t});}p.pos=end;log(g,p,`${n} → ${currentTile(p,end).name}`);resolveQueue(g,p);return;}
 if(action==='choose'&&g.phase==='choice'){const q=g.pending;if(!q.options.some(o=>o.id===value))throw Error('選択肢が不正です');g.pending=null;switch(q.kind){case 'job':if(value!=='skip'){p.job=value;p.rank=false;log(g,p,`${jobs[value][0]}に就職・転職`);if(p.pos<7){p.pos=7;g.queue=[];salaryPay(g,p);}}break;case 'house':if(value!=='skip'){p.house=Number(value);debit(g,p,houses[p.house].price);log(g,p,`${houses[p.house].name}を購入`);}break;case 'stocks':if(value!=='skip'){p.stocks+=Number(value);debit(g,p,Number(value)*10000);log(g,p,`株 ${value}枚を購入`);}break;case 'life':case 'fire':if(value==='yes'){debit(g,p,5000);p.insurance[q.kind]=p.bought[q.kind]=true;log(g,p,'保険に加入');}break;case 'route':p.route=value;break;case 'gamble':{let n=spin(g,p);if(n===Number(value))credit(g,p,500000);if(n===Number(value)&&p.cash>=p.debt*25000){p.cash-=p.debt*25000;p.debt=0;log(g,p,'大逆転！');}else{p.cash=0;p.debt=0;p.job=null;p.rank=false;p.house=null;p.treasures=[];p.stocks=0;p.insurance={auto:false,life:false,fire:false};p.status='frontier';log(g,p,'開拓地へ');}break;}}resolveQueue(g,p);return;}
 throw Error('現在はその操作ができません');}
function net(p){return p.cash+(p.house===null?0:houses[p.house].price*2)+p.treasures.reduce((n,i)=>n+treasures[i].value,0)+p.stocks*10000-p.debt*20000;}
module.exports={board,business,forest,jobs,houses,treasures,createPlayer,newGame,act,net,currentTile,goal};
