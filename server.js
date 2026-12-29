const express=require('express'),http=require('http'),path=require('path'),crypto=require('crypto');
const {Server}=require('socket.io'),{Chess}=require('chess.js');
const app=express(),srv=http.createServer(app);
const io=new Server(srv,{maxHttpBufferSize:2000}); // só mesma origem
app.disable('x-powered-by');
app.use((q,r,n)=>{r.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Strict-Transport-Security':'max-age=31536000'});n()});
const nm=p=>path.join(__dirname,'node_modules',p);
app.use(express.static(path.join(__dirname,'public')));
app.use('/sf',express.static(nm('stockfish/src')));
app.get('/lib/chess.js',(q,r)=>r.sendFile(nm('chess.js/dist/esm/chess.js')));

const TIMES=[1,3,5,10],queue={},games=new Map(),byPlayer=new Map(),perIp=new Map();
const clocks=g=>{const c={...g.clock};if(!g.over&&g.chess.history().length>1)c[g.chess.turn()]-=Date.now()-g.last;return c};
const counts=()=>{const c={};for(const m of TIMES){c[m]=queue[m]?.connected?1:0;for(const g of games.values())if(!g.over&&g.min===m)c[m]+=2}return c};
const tally=()=>io.emit('counts',counts());
const clean=v=>String(typeof v==='string'?v:'').replace(/[^\p{L}\p{N} _.-]/gu,'').trim().slice(0,16)||'Anônimo';
const state=g=>({id:g.id,pgn:g.chess.pgn(),clock:clocks(g),over:g.over,running:!g.over&&g.chess.history().length>1,offer:g.offer});
const send=g=>io.to(g.id).emit('state',state(g));
function end(g,result,reason){
  if(g.over)return;
  g.clock=clocks(g);g.over={result,reason};clearTimeout(g.timer);send(g);
  g.players.forEach(p=>byPlayer.delete(p));
  setTimeout(()=>games.delete(g.id),60000);tally();
}
function arm(g){
  clearTimeout(g.timer);
  const t=g.chess.turn(),first=g.chess.history().length<2;
  g.timer=setTimeout(()=>{
    if(first)return end(g,'*','partida cancelada: sem primeiro lance');
    g.clock[t]=0;g.last=Date.now();
    const other=t==='w'?'b':'w',mat=g.chess.board().flat().filter(p=>p&&p.color===other&&p.type!=='k');
    end(g,mat.length?(t==='w'?'0-1':'1-0'):'1/2-1/2','tempo esgotado');
  },first?30000:g.clock[t]);
}
const leaveQueue=s=>{for(const m of TIMES)if(queue[m]===s)delete queue[m]};

io.on('connection',s=>{
  const ip=(s.handshake.headers['x-forwarded-for']||s.handshake.address).split(',').pop().trim();
  perIp.set(ip,(perIp.get(ip)||0)+1);
  if(perIp.get(ip)>20)s.disconnect(true);
  // identidade secreta guardada no navegador, para reconectar
  const tok=typeof s.handshake.auth.token==='string'&&s.handshake.auth.token.length>=16?s.handshake.auth.token.slice(0,64):crypto.randomUUID();
  const me=crypto.createHash('sha256').update(tok).digest('hex');
  let n=0,since=Date.now();
  s.use((_,next)=>{if(Date.now()-since>1000){n=0;since=Date.now()}if(++n<=10)next()});
  const mine=()=>games.get(byPlayer.get(me));
  const color=g=>g.players[0]===me?'w':'b';
  const old=mine();
  if(old){s.join(old.id);s.emit('start',{color:color(old),names:old.names,again:true});s.emit('state',state(old))}

  s.emit('counts',counts());
  s.on('seek',(min,name)=>{
    s.data.name=clean(name);
    if(!TIMES.includes(min)||mine())return;
    leaveQueue(s);
    const o=queue[min];
    if(!o||!o.connected||o.data.me===me){queue[min]=s;tally();return s.emit('waiting')}
    delete queue[min];leaveQueue(o);
    const pair=Math.random()<.5?[[s,me],[o,o.data.me]]:[[o,o.data.me],[s,me]];
    const names={w:pair[0][0].data.name,b:pair[1][0].data.name};
    const g={names,id:crypto.randomUUID(),min,chess:new Chess(),players:pair.map(p=>p[1]),clock:{w:min*60000,b:min*60000},last:Date.now(),over:null,offer:null};
    games.set(g.id,g);
    pair.forEach(([sk,p],i)=>{byPlayer.set(p,g.id);sk.join(g.id);sk.emit('start',{color:'wb'[i],names})});
    arm(g);send(g);tally();
  });
  s.data.me=me;
  s.on('cancel',()=>{leaveQueue(s);tally()});
  s.on('move',m=>{
    const g=mine();
    if(!g||g.over||color(g)!==g.chess.turn()||!m||typeof m.from!=='string'||typeof m.to!=='string')return;
    const c=clocks(g);
    if(c[g.chess.turn()]<=0)return;
    const t=g.chess.turn();
    try{g.chess.move({from:m.from,to:m.to,promotion:['q','r','b','n'].includes(m.promotion)?m.promotion:'q'})}catch{return s.emit('state',state(g))}
    g.clock[t]=c[t];
    g.last=Date.now();g.offer=null;
    const h=g.chess;
    if(h.isCheckmate())end(g,t==='w'?'1-0':'0-1','xeque-mate');
    else if(h.isDraw())end(g,'1/2-1/2','empate pelas regras');
    else{arm(g);send(g)}
  });
  s.on('resign',()=>{const g=mine();if(g)end(g,g.chess.history().length<2?'*':color(g)==='w'?'0-1':'1-0','desistência')});
  s.on('draw',()=>{const g=mine();if(!g||g.chess.history().length<2)return;
    if(g.offer&&g.offer!==color(g))end(g,'1/2-1/2','acordo');else{g.offer=color(g);send(g)}});
  s.on('disconnect',()=>{leaveQueue(s);tally();perIp.set(ip,perIp.get(ip)-1);if(!perIp.get(ip))perIp.delete(ip)});
});
srv.listen(process.env.PORT||3000,()=>console.log('no ar'));
