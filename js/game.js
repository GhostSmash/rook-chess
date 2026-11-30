/* Rook: игровой модуль. Правила и движок (chess.js + Stockfish + запасной минимакс), оценка ходов, боты и звук перенесены из chesss без изменений логики.
   Собрано из: head.js + блоков chesss + tail.js (контроллер). */
(()=>{
'use strict';
const H=document.documentElement;
const CFG_KEY='rook.game.v2';
const cfg={sound:true,vol:.6,combo:true,fx:true,coach:true,trail:true,arrows:false,badges:true,evalbar:false,figs:false,ring:true,ringStyle:'ring',trailStyle:'neon',trailMode:'quality',autoFlip:false,set:'classic',skin:'classic',mode:'bot',coachGame:false,tc:'300+0',level:5,style:'normal',color:'w',nameW:'Белые',nameB:'Чёрные'};
try{Object.assign(cfg,JSON.parse(localStorage.getItem(CFG_KEY)||'{}'))}catch(e){}
const saveCfg=()=>{try{localStorage.setItem(CFG_KEY,JSON.stringify(cfg))}catch(e){}};
let G=null;

const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const FILES='abcdefgh';
const VAL={p:1,n:3,b:3,r:5,q:9,k:100};
const sqName=i=>FILES[i&7]+(8-(i>>3));
const nameIdx=s=>(8-(+s[1]))*8+FILES.indexOf(s[0]);
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const winPct=cp=>50+50*(2/(1+Math.exp(-0.00368208*cp))-1);
let combo=0;

function fenBoard(fen){
  const bd=new Array(64).fill(null);let i=0;
  for(const ch of fen.split(' ')[0]){
    if(ch==='/')continue;
    if(/\d/.test(ch)){i+=+ch;continue}
    bd[i++]={t:ch.toLowerCase(),c:ch===ch.toUpperCase()?'w':'b'};
  }
  return bd;
}
function ruSan(s){return s||''}
const PN={p:'пешку',n:'коня',b:'слона',r:'ладью',q:'ферзя',k:'короля'};
/* ============ ПРОЦЕДУРНЫЙ ЗВУК (Web Audio) ============ */
const Sfx=(()=>{
  let ctx=null,master=null,nbuf=null;
  const pm=()=>1+Math.min(combo,12)*0.045;
  function ensure(){
    if(!cfg.sound)return null;
    if(!ctx){
      try{
        const AC=window.AudioContext||window.webkitAudioContext;
        ctx=new AC();master=ctx.createGain();master.gain.value=cfg.vol;
        const comp=ctx.createDynamicsCompressor();master.connect(comp);comp.connect(ctx.destination);
        nbuf=ctx.createBuffer(1,ctx.sampleRate*.5,ctx.sampleRate);
        const d=nbuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
      }catch(e){ctx=null;return null}
    }
    if(ctx.state==='suspended')ctx.resume();
    return ctx;
  }
  function tone(f,dur,o={}){
    const c=ensure();if(!c)return;
    const {type='sine',vol=.25,slide=0,delay=0,harm=true}=o;
    const t=c.currentTime+delay;
    const osc=c.createOscillator(),g=c.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,t);
    if(slide)osc.frequency.exponentialRampToValueAtTime(Math.max(30,f+slide),t+dur);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.006);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    osc.connect(g);g.connect(master);osc.start(t);osc.stop(t+dur+.05);
    if(harm){
      if(combo>=3)tone(f*2,dur*.8,{type:'sine',vol:vol*.4,slide:slide*2,delay,harm:false});
      if(combo>=5)tone(f*3,dur*.6,{type:'triangle',vol:vol*.25,delay,harm:false});
      if(combo>=8)tone(f*1.5,dur,{type:'square',vol:vol*.1,delay,harm:false});
    }
  }
  function noise(dur,o={}){
    const c=ensure();if(!c)return;
    const {vol=.3,freq=2000,type='bandpass',delay=0}=o;
    const t=c.currentTime+delay;
    const src=c.createBufferSource();src.buffer=nbuf;src.loop=true;
    const f=c.createBiquadFilter();f.type=type;f.frequency.value=freq;
    const g=c.createGain();g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    src.connect(f);f.connect(g);g.connect(master);src.start(t);src.stop(t+dur+.05);
  }
  const S={
    move(){const p=pm();noise(.06,{vol:.3,freq:1800*p});tone(190*p,.1,{type:'triangle',vol:.3,slide:-70})},
    capture(){const p=pm();noise(.17,{vol:.55,freq:3500,type:'lowpass'});tone(120*p,.2,{type:'sawtooth',vol:.2,slide:-60});tone(240*p,.1,{type:'square',vol:.08,delay:.02})},
    check(){const p=pm();tone(880*p,.12,{type:'square',vol:.1});tone(1175*p,.18,{type:'square',vol:.1,delay:.1})},
    castle(){S.move();setTimeout(S.move,120)},
    promote(){[523,659,784,1047].forEach((f,i)=>tone(f,.16,{type:'triangle',vol:.2,delay:i*.07,harm:false}))},
    best(){const p=pm();tone(784*p,.12,{vol:.16});tone(1047*p,.18,{vol:.16,delay:.08})},
    brilliant(){const p=pm();[659,830,988,1318,1760].forEach((f,i)=>{tone(f*p,.35,{vol:.18,delay:i*.075,harm:false});tone(f*p*2,.25,{type:'triangle',vol:.05,delay:i*.075,harm:false})})},
    combo(n){const st=[0,2,4,7,9,12,14,16,19];const k=Math.min(n,8);for(let i=0;i<k;i++)tone(392*Math.pow(2,st[i]/12)*pm(),.14,{type:'triangle',vol:.14,delay:i*.055,harm:false})},
    mistake(){tone(330,.22,{type:'sawtooth',vol:.12,slide:-110,harm:false})},
    blunder(){[300,240,180].forEach((f,i)=>tone(f,.28,{type:'sawtooth',vol:.16,slide:-70,delay:i*.14,harm:false}));noise(.3,{vol:.2,freq:500,type:'lowpass',delay:.3})},
    click(){tone(920,.05,{type:'square',vol:.06,harm:false})},
    win(){[523,659,784,1047,784,1047,1319].forEach((f,i)=>tone(f,.28,{type:'triangle',vol:.18,delay:i*.12,harm:false}))},
    lose(){[392,330,262,196].forEach((f,i)=>tone(f,.4,{type:'sawtooth',vol:.12,slide:-20,delay:i*.2,harm:false}))},
    draw(){[440,440,330].forEach((f,i)=>tone(f,.3,{vol:.16,delay:i*.18,harm:false}))},
    ok(){tone(988,.1,{vol:.18,harm:false});tone(1319,.25,{vol:.18,delay:.09,harm:false})},
    no(){tone(180,.2,{type:'square',vol:.1,slide:-40,harm:false})}
  };
  return Object.assign({},S,{setVol(v){if(master)master.gain.value=v},unlock:ensure});
})();
document.addEventListener('pointerdown',()=>Sfx.unlock(),{once:true});

/* ============ SVG-НАБОРЫ ФИГУР ============ */
const BASE='<rect x="11.5" y="34" width="22" height="4.2" rx="1.2"/>';
const SH={
  p:{b:'<circle cx="22.5" cy="12.5" r="5.2"/><path d="M15.5 34c0-7.5 3.8-9 4.2-14h5.6c.4 5 4.2 6.5 4.2 14z"/>'+BASE,d:'<path d="M19 30h7"/>'},
  r:{b:'<path d="M13 16V8.5h4.2v3h3.4v-3h3.8v3h3.4v-3H32V16z"/><path d="M14.5 34l1.2-18h13.6l1.2 18z"/>'+BASE,d:'<path d="M15.5 16h14M16 28h13"/>'},
  b:{b:'<circle cx="22.5" cy="7.5" r="2.6"/><path d="M15.5 34c0-6 4-7.5 4.5-11-4-1.8-5.5-7-.5-11.5 1.2-1.2 2-2 3-4 1 2 1.8 2.800 3 4 5 4.500 3.500 9.700-.5 11.500.5 3.500 4.500 5 4.500 11z"/>'+BASE,d:'<path d="M19 17h7M22.5 13.5v7"/>'},
  n:{b:'<path d="M13 34C13 28 15 22 21 18C22.5 17 22.5 15.500 21 14.500L17.500 16.800C15.500 18 14 20 11.500 20C10.500 18.500 11 17 12 15.500L17 9L16.500 4.500L21 7.500C22.500 7 24 7 25.500 7.500C33.500 10.500 35 24 33 34Z"/>'+BASE,d:'<path d="M18.300 11.800h1.700M12.800 18.600l1 .2"/>'},
  q:{b:'<path d="M13 34L9.500 14L14 24L16.500 11L19.500 23L22.500 9L25.500 23L28.500 11L31 24L35.500 14L32 34Z"/><circle cx="9.500" cy="12.500" r="2"/><circle cx="16.500" cy="9.500" r="2"/><circle cx="22.500" cy="7.500" r="2"/><circle cx="28.500" cy="9.500" r="2"/><circle cx="35.500" cy="12.500" r="2"/>'+BASE,d:'<path d="M14 30h17"/>'},
  k:{b:'<path d="M13.500 34C11 25.500 15 18 22.500 18S34 25.500 31.500 34z"/><path d="M19 18v-3.600h7V18z"/><path d="M21 3.800h3v3.400h3.400v3H24v4.200h-3v-4.200h-3.400v-3H21z"/>'+BASE,d:'<path d="M16 30h13M17.500 24.500c3-2 7-2 10 0"/>'}
};
const SG={
  p:{b:'<circle cx="22.5" cy="24" r="8.500"/>',d:'<circle cx="22.500" cy="24" r="3"/>'},
  n:{b:'<path d="M11 36L14 15L24 7L34 20L26 22.500L33 36Z"/>',d:'<path d="M19 15l3-1"/>'},
  b:{b:'<path d="M22.500 5L34 22.500L22.500 40L11 22.500Z"/>',d:'<path d="M22.500 14v17M16.500 22.500h12"/>'},
  r:{b:'<path d="M10.500 37V9H16.500V14H20.500V9H24.500V14H28.500V9H34.500V37Z"/>',d:'<path d="M10.500 30H34.500"/>'},
  q:{b:'<path d="M22.500 5L27.500 16.500L40 17.500L30.500 25.500L33.500 38L22.500 31.500L11.500 38L14.500 25.500L5 17.500L17.500 16.500Z"/>',d:'<circle cx="22.500" cy="22" r="3"/>'},
  k:{b:'<path d="M16 6H29L38 15V30L29 39H16L7 30V15Z"/>',d:'<path d="M20.500 14h4v6h6v4h-6v6h-4v-6h-6v-4h6z"/>'}
};
function pieceSVG(t,c,skin){
  const w=c==='w';let body,det,fill,stroke,dstroke,sw=1.5,extra='';
  if(skin==='geo'){
    const s=SG[t];body=s.b;det=s.d;fill=w?'#e8eef7':'#232f45';stroke=w?'#475569':'#7dd3fc';dstroke=w?'#64748b':'#7dd3fc';sw=1.8;
  }else{
    const s=SH[t];body=s.b;det=s.d;
    if(skin==='neon'){fill=w?'rgba(6,30,40,.9)':'rgba(36,8,40,.9)';stroke=w?'#22d3ee':'#f0abfc';dstroke=stroke;sw=1.7}
    else if(skin==='medieval'){fill=w?'url(#gGold)':'url(#gIron)';stroke=w?'#4a3008':'#05070b';dstroke=w?'#7c4a03':'#cbd5e1';sw=1.6;
      extra='<g fill="'+(w?'#fff7d6':'#e2e8f0')+'" stroke="none"><circle cx="15" cy="36.100" r=".7"/><circle cx="30" cy="36.100" r=".7"/><circle cx="22.500" cy="36.100" r=".7"/></g>'}
    else{fill=w?'#fbfbfb':'#2b2b2f';stroke=w?'#1a1a1a':'#000';dstroke=w?'#444':'#d4d4d8'}
  }
  return '<svg viewBox="0 0 45 45" xmlns="http://www.w3.org/2000/svg"><g fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+sw+'" stroke-linejoin="round" stroke-linecap="round">'+body+'</g>'+extra+'<g fill="none" stroke="'+dstroke+'" stroke-width=".9" stroke-linecap="round" opacity=".85">'+det+'</g></svg>';
}

const PERSONAS={
  berserk:{name:'Берсерк',emoji:'🔥',elo:'~1900',tag:'Атака любой ценой. Жертвует фигуры ради красивого мата.',tol:220,noise:.45,time:600},
  tactician:{name:'Душный тактик',emoji:'🧐',elo:'~2000',tag:'Рокируется вовремя, считает структуру и ждёт твоих ошибок.',tol:70,noise:.15,time:700},
  troll:{name:'Тролль',emoji:'🤡',elo:'~1700',tag:'Играет «хитро», а потом обсуждает твои ходы в чате. Много.',tol:170,noise:.9,time:600},
  gm:{name:'Гроссмейстер',emoji:'👑',elo:'2500+',tag:'Без эмоций. Без пощады. Максимальная сила движка.',tol:0,noise:0,time:1100}
};
/* ============ ДВИЖОК: Stockfish (Web Worker) + запасной минимакс ============ */
const MV={p:100,n:320,b:330,r:500,q:900,k:0};
const TIMEOUT={t:1};
let fbNodes=0;
function evalBoard(ch){
  const b=ch.board();let s=0,np=0,wb=0,bb=0;
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=b[r][c];if(!p)continue;
    const t=p.type,w=p.color==='w',rr=w?7-r:r;
    const cen=6-(Math.abs(c-3.5)+Math.abs(r-3.5));
    let v=MV[t];
    if(t==='p')v+=rr*rr*1.4+cen*2.5;
    else if(t==='n'){v+=cen*9;np++}
    else if(t==='b'){v+=cen*4;np++;w?wb++:bb++}
    else if(t==='r'){v+=(rr===6?18:0);np++}
    else if(t==='q'){v+=cen*1.5;np++}
    else if(t==='k')v+=0;
    s+=w?v:-v;
  }
  if(wb>1)s+=25;if(bb>1)s-=25;
  // король: прячем в миттельшпиле, активируем в эндшпиле
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=b[r][c];if(!p||p.type!=='k')continue;
    const w=p.color==='w',rr=w?7-r:r,cen=6-(Math.abs(c-3.5)+Math.abs(r-3.5));
    const v=np<=4?cen*10:(rr===0?18:-rr*14)+(c===6||c===2?10:0);
    s+=w?v:-v;
  }
  return s;
}
function orderMoves(ms){
  for(const m of ms){let s=0;if(m.captured)s+=10*VAL[m.captured]-VAL[m.piece]/10;if(m.promotion)s+=8;if(m.san.indexOf('+')>-1)s+=3;m._s=s}
  ms.sort((a,b)=>b._s-a._s);
}
function search(ch,depth,alpha,beta,ply,dl){
  if((++fbNodes&63)===0&&performance.now()>dl)throw TIMEOUT;
  const all=ch.moves({verbose:true});
  if(!all.length)return ch.in_check()?-(20000-ply):0;
  let moves=all,best;
  if(depth<=0){
    const e=evalBoard(ch),stand=ch.turn()==='w'?e:-e;
    if(depth<=-4)return stand;
    if(stand>=beta)return stand;
    if(stand>alpha)alpha=stand;
    moves=all.filter(m=>m.captured||m.promotion);
    if(!moves.length)return stand;
    best=stand;
  }else best=-Infinity;
  orderMoves(moves);
  for(const m of moves){
    ch.move({from:m.from,to:m.to,promotion:m.promotion});
    const sc=-search(ch,depth-1,-beta,-alpha,ply+1,dl);
    ch.undo();
    if(sc>best)best=sc;
    if(sc>alpha)alpha=sc;
    if(alpha>=beta)break;
  }
  return best;
}
function fbRun(fen,mpv,ms){
  const side=fen.split(' ')[1];const t00=performance.now(),dl=t00+ms;let best=null;
  for(let depth=1;depth<=5;depth++){
    const t0=performance.now(),ch=new Chess(fen);fbNodes=0;const res=[];
    try{
      const moves=ch.moves({verbose:true});if(!moves.length)return [];
      orderMoves(moves);
      if(best){const k=best.map(r=>r.uci);const u=m=>m.from+m.to+(m.promotion||'');moves.sort((a,b)=>{const ia=k.indexOf(u(a)),ib=k.indexOf(u(b));return (ia<0?99:ia)-(ib<0?99:ib)})}
      for(const m of moves){
        const uci=m.from+m.to+(m.promotion||'');
        ch.move({from:m.from,to:m.to,promotion:m.promotion});
        const alpha=res.length>=mpv?res[mpv-1].score:-Infinity;
        const r=-search(ch,depth-1,-Infinity,-alpha,1,dl);
        ch.undo();
        if(res.length<mpv||r>alpha){res.push({uci,score:r});res.sort((a,b)=>b.score-a.score);if(res.length>mpv)res.pop()}
      }
      best=res;
    }catch(e){if(e===TIMEOUT)break;throw e}
    const el=performance.now()-t0;
    if(performance.now()+el*4>dl)break;
    if(Math.abs(best[0].score)>19000)break;
  }
  if(!best){const ch=new Chess(fen);const mv=ch.moves({verbose:true});if(!mv.length)return [];best=[{uci:mv[0].from+mv[0].to+(mv[0].promotion||''),score:0}]}
  return best.map(r=>{
    const sc=r.score;let cp,mate=null;
    if(Math.abs(sc)>19000){
      const n=Math.ceil((20000-Math.abs(sc))/2);
      mate=(sc>0?1:-1)*(side==='w'?1:-1)*n;
      cp=mate>0?10000-mate*10:-10000-mate*10;
    }else cp=side==='w'?sc:-sc;
    return {uci:r.uci,pv:[r.uci],cp,mate,depth:0};
  });
}
const fbAnalyze=(fen,mpv,ms)=>new Promise(res=>setTimeout(()=>{
  try{res(fbRun(fen,mpv,Math.min(ms,1300)))}catch(e){console.error(e);res([])}
},25));

const Engine=(()=>{
  const SF_URL=new URL('libs/stockfish.js',location.href).href;
  let worker=null,mode='init',job=null,curMpv=1,q=Promise.resolve();
  const api={mode:()=>mode,onMode:null};
  const post=c=>worker&&worker.postMessage(c);
  function setMode(m){mode=m;api.onMode&&api.onMode(m)}
  function sfFail(){
    try{worker&&worker.terminate()}catch(e){}
    worker=null;setMode('fb');
    if(job){const j=job;job=null;j.abort&&j.abort()}
  }
  function onMsg(e){
    const l=typeof e.data==='string'?e.data:'';
    if(!l||!job)return;
    if(l.startsWith('info'))job.info(l);
    else if(l.startsWith('bestmove'))job.done();
  }
  api.ready=new Promise(res=>{
    let fin=false;
    const fail=()=>{if(fin)return;fin=true;sfFail();res(mode)};
    const t=setTimeout(fail,9000);
    try{
      const blob=new Blob(["importScripts('"+SF_URL+"');"],{type:'application/javascript'});
      worker=new Worker(URL.createObjectURL(blob));
      worker.onerror=()=>{clearTimeout(t);if(!fin)fail();else sfFail()};
      worker.onmessage=e=>{
        const l=typeof e.data==='string'?e.data:'';
        if(fin)return;
        if(l==='uciok')post('isready');
        else if(l==='readyok'){fin=true;clearTimeout(t);worker.onmessage=onMsg;setMode('sf');res('sf')}
      };
      post('uci');
    }catch(e){clearTimeout(t);fail()}
  });
  function runSF(fen,mpv,ms){
    return new Promise(resolve=>{
      const side=fen.split(' ')[1],L={};let fin=false,guard;
      const finish=()=>{if(fin)return;fin=true;clearTimeout(guard);job=null;resolve(Object.keys(L).map(Number).sort((a,b)=>a-b).map(k=>L[k]))};
      guard=setTimeout(()=>{if(fin)return;fin=true;sfFail();fbAnalyze(fen,mpv,ms).then(resolve)},ms+8000);
      job={
        done:finish,
        abort(){if(fin)return;fin=true;clearTimeout(guard);fbAnalyze(fen,mpv,ms).then(resolve)},
        info(l){
          if(/ (lowerbound|upperbound)/.test(l))return;
          const s=l.match(/ score (cp|mate) (-?\d+)/),pv=l.match(/ pv (.+)$/);
          if(!s||!pv)return;
          const m=l.match(/ multipv (\d+)/),k=m?+m[1]:1,d=l.match(/ depth (\d+)/),v=+s[2];
          let cp,mate=null;
          if(s[1]==='cp')cp=side==='w'?v:-v;
          else{const mw=side==='w'?v:-v;mate=mw;cp=mw>0?10000-mw*10:-10000-mw*10}
          const mv=pv[1].trim().split(' ');
          L[k]={uci:mv[0],pv:mv,cp,mate,depth:d?+d[1]:0};
        }
      };
      if(mpv!==curMpv){post('setoption name MultiPV value '+mpv);curMpv=mpv}
      post('position fen '+fen);post('go movetime '+ms);
    });
  }
  api.analyze=(fen,{multipv=3,movetime=800}={})=>{
    const p=q.then(async()=>{
      await api.ready;
      return mode==='sf'?runSF(fen,multipv,movetime):fbAnalyze(fen,multipv,movetime);
    });
    q=p.catch(()=>{});
    return p;
  };
  api.stop=()=>{if(mode==='sf'&&job)post('stop')};
  api.newGame=()=>{if(mode==='sf')post('ucinewgame')};
  return api;
})();

const DIRS={b:[[1,1],[1,-1],[-1,1],[-1,-1]],r:[[1,0],[-1,0],[0,1],[0,-1]]};DIRS.q=DIRS.b.concat(DIRS.r);
const KN=[[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]];
function computeAttacks(bd){
  const att={w:Array.from({length:64},()=>[]),b:Array.from({length:64},()=>[])};
  for(let i=0;i<64;i++){
    const p=bd[i];if(!p)continue;
    const r=i>>3,c=i&7,A=att[p.c];
    const add=(rr,cc)=>{if(rr>=0&&rr<8&&cc>=0&&cc<8)A[rr*8+cc].push({t:p.t,i})};
    if(p.t==='p'){const dr=p.c==='w'?-1:1;add(r+dr,c-1);add(r+dr,c+1)}
    else if(p.t==='n')KN.forEach(([a,b])=>add(r+a,c+b));
    else if(p.t==='k'){for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)if(a||b)add(r+a,c+b)}
    else for(const [dr,dc] of DIRS[p.t]){
      let rr=r+dr,cc=c+dc;
      while(rr>=0&&rr<8&&cc>=0&&cc<8){A[rr*8+cc].push({t:p.t,i});if(bd[rr*8+cc])break;rr+=dr;cc+=dc}
    }
  }
  return att;
}
function isSacrifice(afterFen,mv){
  if(mv.piece==='p'||mv.piece==='k'||mv.promotion)return false;
  const att=computeAttacks(fenBoard(afterFen)),opp=mv.color==='w'?'b':'w',to=nameIdx(mv.to);
  const enemy=att[opp][to];if(!enemy.length)return false;
  const mine=att[mv.color][to],v=VAL[mv.piece],cap=mv.captured?VAL[mv.captured]:0;
  const minE=Math.min(...enemy.map(a=>VAL[a.t]));
  return (minE<v||mine.length===0)&&(v-cap)>=3;
}

function ideaText(fen,uci,line){
  let c;try{c=new Chess(fen)}catch(e){return ''}
  const mover=c.turn(),m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});
  if(!m)return '';
  if(c.in_checkmate())return 'это мат!';
  const bits=[];
  if(line&&line.mate&&Math.sign(line.mate)===(mover==='w'?1:-1)&&Math.abs(line.mate)<=6){
    const n=Math.abs(line.mate);bits.push('ведёт к мату в '+n+' '+(n===1?'ход':n<5?'хода':'ходов'));
  }
  if(m.flags.includes('k')||m.flags.includes('q'))bits.push('рокировка прячет короля и включает ладью в игру');
  if(m.promotion)bits.push('пешка превращается в сильную фигуру');
  if(m.captured)bits.push('забирает '+PN[m.captured]);
  if(c.in_check())bits.push('даёт шах');
  const bd=fenBoard(c.fen()),att=computeAttacks(bd),to=nameIdx(m.to),opp=mover==='w'?'b':'w';
  let n=0;for(let i=0;i<64;i++){const p=bd[i];if(p&&p.c===opp&&VAL[p.t]>=3&&att[mover][i].some(a=>a.i===to))n++}
  if(n>=2)bits.push('создаёт вилку — сразу две фигуры под ударом');
  if(!bits.length){
    const d={n:'развивает коня ближе к центру',b:'развивает слона на активную диагональ',p:'занимает пространство и борется за центр',r:'ладья занимает активную линию',q:'ферзь усиливает давление',k:'король уходит в безопасное место'};
    bits.push(d[m.piece]);
  }
  return bits.slice(0,2).join(', ');
}
function evalPhrase(mine){
  if(mine>500)return 'Вы почти выиграли: не спешите и не зевните!';
  if(mine>150)return 'У вас заметное преимущество.';
  if(mine>50)return 'Небольшой плюс в вашу пользу.';
  if(mine>-50)return 'Позиция примерно равна.';
  if(mine>-150)return 'Небольшой минус — но всё поправимо.';
  if(mine>-500)return 'Тяжеловато, но держитесь и ищите тактику.';
  return 'Позиция тяжёлая, но у соперников бывают зевки.';
}
function styleBonus(p,m,ch,ply){
  let b=0;const piece=m.piece,cap=m.captured?VAL[m.captured]:0;
  const castle=m.flags.includes('k')||m.flags.includes('q');
  const adv=m.color==='w'?(+m.to[1])-(+m.from[1]):(+m.from[1])-(+m.to[1]);
  ch.move({from:m.from,to:m.to,promotion:m.promotion});
  const chk=ch.in_check(),aft=ch.fen();ch.undo();
  const sac=isSacrifice(aft,m),fr=+m.from[1],edge='ah'.includes(m.to[0]);
  if(p==='berserk'){
    if(cap)b+=.7+cap*.08;if(chk)b+=1.1;if(sac)b+=1.6;if(castle)b-=.3;if(adv<0)b-=.5;
    if(piece==='q'&&ply>6)b+=.3;if(piece==='p'&&adv>0&&'fgh'.includes(m.to[0]))b+=.3;
  }else if(p==='tactician'){
    if(castle)b+=1.2;if((piece==='n'||piece==='b')&&ply<20&&(fr===1||fr===8))b+=.6;
    if(cap&&ply>10)b+=.2;if(sac)b-=1.5;if(piece==='q'&&ply<12)b-=.7;if(piece==='p'&&edge)b-=.5;
    if(piece==='k'&&!castle&&ply<30)b-=.8;if(chk)b-=.1;
  }else if(p==='troll'){
    if(piece==='q'&&ply<18)b+=1;if(piece==='n'&&edge)b+=.7;if(piece==='p'&&edge)b+=.4;
    if(piece==='k'&&!castle)b+=.5;if(adv<0)b+=.6;if(sac)b+=.8;if(castle)b-=.3;
  }
  return b;
}
function pickBot(lines,chess,persona){
  const moves=chess.moves({verbose:true}),mk=m=>({from:m.from,to:m.to,promotion:m.promotion});
  if(!lines.length)return mk(rnd(moves));
  const color=chess.turn(),sgn=color==='w'?1:-1,P=PERSONAS[persona],best=lines[0].cp*sgn,ply=chess.history().length;
  let cand=persona==='gm'?[lines[0]]:lines.filter(l=>l.cp*sgn>=best-(best>400?Math.min(P.tol,60):P.tol));
  if(!cand.length)cand=[lines[0]];
  const sc=[];
  for(const l of cand){
    const m=moves.find(x=>x.from===l.uci.slice(0,2)&&x.to===l.uci.slice(2,4)&&(x.promotion||'')===(l.uci[4]||''));
    if(!m)continue;
    let u=Math.max(-8,Math.min(8,l.cp*sgn/100));
    if(persona!=='gm')u+=styleBonus(persona,m,chess,ply)+(Math.random()-.5)*2*P.noise;
    sc.push({m,u});
  }
  sc.sort((a,b)=>b.u-a.u);
  return mk(sc.length?sc[0].m:rnd(moves));
}

const accuracy=l=>Math.max(0,Math.min(100,103.17*Math.exp(-0.04354*l)-3.17));
function classifyRec(rec,pre,ev,mover,preFen,mv,mated,afterFen){
  const sgn=mover==='w'?1:-1;
  if(mated){rec.cls='best';rec.loss=0;return}
  if(!pre||!pre.length||pre.length===1){rec.cls='good';rec.loss=0;if(pre&&pre[0]){rec.bestUci=pre[0].uci;rec.bestSan=sanOf(preFen,pre[0].uci)}return}
  const wB=winPct(sgn*pre[0].cp),wA=winPct(sgn*ev),loss=Math.max(0,wB-wA);
  rec.loss=loss;rec.bestUci=pre[0].uci;rec.bestSan=sanOf(preFen,pre[0].uci);
  const isBest=pre[0].uci===rec.uci;let cls;
  if(isBest||loss<=.4){cls='best';if(isBest&&wB-winPct(sgn*pre[1].cp)>=12&&wB<92)cls='excellent'}
  else if(loss<=1.8)cls='excellent';
  else if(loss<=5)cls='good';
  else if(loss<=10)cls='inaccuracy';
  else if(loss<=20)cls='mistake';
  else cls='blunder';
  if((cls==='best'||cls==='excellent')&&loss<=2.5&&wA>=42&&wB<88&&isSacrifice(afterFen||G.chess.fen(),mv))cls='brilliant';
  if((rec.ply||99)<=8&&['inaccuracy','mistake','blunder'].includes(cls)&&loss<12)cls='good';
  rec.cls=cls;
}

/* ================= Rook: игровой контроллер (UI rook + движок и логика chesss) ================= */
const U=window.ChessUI=window.ChessUI||{};
const SKINS=[{id:'classic',name:'Классика'},{id:'neon',name:'Неон'},{id:'medieval',name:'Средневековье'},{id:'geo',name:'Геометрия'}];
const CLS={book:{ico:'📖',name:'Теория',col:'#a88b6a'},brilliant:{ico:'!!',name:'Блестящий',col:'#14b8c4'},best:{ico:'★',name:'Лучший',col:'#22c55e'},excellent:{ico:'!',name:'Замечательный',col:'#84cc16'},good:{ico:'✓',name:'Хороший',col:'#7c8aa5'},inaccuracy:{ico:'?!',name:'Неточность',col:'#eab308'},mistake:{ico:'?',name:'Ошибка',col:'#f97316'},blunder:{ico:'??',name:'Зевок',col:'#ef4444'}};
const CT={book:'Теоретический ход.',brilliant:'<b>Блестящий ход!</b> Жертва ради сильной идеи.',best:'<b>Лучший ход!</b> Так сыграл бы Stockfish.',excellent:'<b>Замечательный ход!</b> Почти не уступает лучшему.',good:'Нормальный ход, позиция держится.',inaccuracy:'<b>Неточность.</b> Можно было сильнее.',mistake:'<b>Ошибка.</b> Часть преимущества потеряна.',blunder:'<b>Зевок!</b> Оценка резко упала.'};
/* уровни бота: elo, допуск по оценке (сп), шум, шанс случайного хода, время анализа */
const LV=[null,{elo:400,tol:1200,noise:3,rnd:.5,t:150},{elo:600,tol:900,noise:2.4,rnd:.35,t:150},{elo:800,tol:700,noise:2,rnd:.22,t:200},{elo:1000,tol:500,noise:1.5,rnd:.12,t:250},{elo:1200,tol:350,noise:1.1,rnd:.06,t:300},{elo:1500,tol:220,noise:.7,rnd:.02,t:400},{elo:1800,tol:120,noise:.4,rnd:0,t:500},{elo:2100,tol:60,noise:.2,rnd:0,t:600},{elo:2400,tol:25,noise:.05,rnd:0,t:800},{elo:2800,tol:0,noise:0,rnd:0,t:1000,gm:true}];
PERSONAS.normal={name:'Классик',tol:100,noise:.3,time:600};
const STN={normal:'Классик',berserk:'Берсерк',tactician:'Тактик',troll:'Хитрец'};
const TIPS=['Развивайте фигуры до рокировки: сначала кони и слоны, затем король в безопасность.','Не ходите одной фигурой дважды в дебюте без причины.','Перед каждым ходом проверьте шахи, взятия и угрозы соперника.','В эндшпиле король становится активной фигурой. Ведите его к центру.','Ладьи любят открытые линии: ставьте их на вертикали без пешек.','Если вы впереди по материалу, меняйте фигуры, а не пешки.','Два слона в открытой позиции обычно сильнее слона и коня.'];


const BOOKDATA=`Дебют королевской пешки|e4
Ферзевый дебют|d4
Английское начало|c4
Дебют Рети|Nf3
Дебют Бёрда|f4
Староиндийская атака|g3
Дебют Ларсена|b3
Дебют Дунста|Nc3
Дебют Мьюра|e3
Дебют Ван'т Крюйса|d3
Открытая игра|e4 e5
Сицилианская защита|e4 c5
Французская защита|e4 e6
Защита Каро-Канн|e4 c6
Скандинавская защита|e4 d5
Защита Пирца|e4 d6
Защита Алёхина|e4 Nf6
Современная защита|e4 g6
Защита Нимцовича|e4 Nc6
Дебют Оуэна|e4 b6
Ферзевый гамбит|d4 d5 c4
Славянская защита|d4 d5 c4 c6
Принятый ферзевый гамбит|d4 d5 c4 dxc4
Отказанный ферзевый гамбит|d4 d5 c4 e6
Индийская защита|d4 Nf6
Защита Грюнфельда|d4 Nf6 c4 g6 Nc3 d5
Староиндийская защита|d4 Nf6 c4 g6 Nc3 Bg7
Ферзевоиндийская защита|d4 Nf6 c4 e6 Nf3 b6
Защита Нимцовича|d4 Nf6 c4 e6 Nc3 Bb4
Голландская защита|d4 f5
Лондонская система|d4 d5 Nf3 Nf6 Bf4
Королевский конь, открытая игра|e4 e5 Nf3
Испанская партия|e4 e5 Nf3 Nc6 Bb5
Испанская партия, закрытый вариант|e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6 c3 O-O h3
Итальянская партия|e4 e5 Nf3 Nc6 Bc4
Итальянская партия, Джуоко пьяно|e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 cxd4 Bb4+
Защита двух коней|e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5
Шотландская партия|e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5
Русская партия|e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5
Королевский гамбит|e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5
Венская партия|e4 e5 Nc3 Nf6 f4 d5
Сицилианская защита, Найдорф|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5
Сицилианская защита, Дракон|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O
Сицилианская защита, Свешников|e4 c5 Nf3 Nc6 d4 cxd4 Nxd4 Nf6 Nc3 e5 Ndb5 d6
Сицилианская защита, Паульсен|e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Nf6
Сицилианская защита, Алапин|e4 c5 c3 d5 exd5 Qxd5 d4 Nf6 Nf3 e6
Сицилианская защита, закрытая|e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6
Французская защита, Классическая|e4 e6 d4 d5 Nc3 Nf6 Bg5 Be7 e5 Nfd7
Французская защита, Продвинутая|e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Qb6
Французская защита, Тарраш|e4 e6 d4 d5 Nd2 Nf6 e5 Nfd7 Bd3 c5 c3 Nc6
Каро-Канн, Классическая|e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7
Каро-Канн, Продвинутая|e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5
Скандинавская защита, главная линия|e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6
Защита Пирца, австрийская атака|e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O
Современная защита, главная линия|e4 g6 d4 Bg7 Nc3 d6 Nf3 Nf6 Be2 O-O O-O
Ферзевый гамбит, ортодоксальная защита|d4 d5 c4 e6 Nc3 Nf6 Bg5 Be7 e3 O-O Nf3 h6 Bh4 b6
Славянская защита, Мерано|d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 e3 e6 Bxc4 Bb4
Принятый ферзевый гамбит, главная линия|d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6
Лондонская система, классическая|d4 d5 Nf3 Nf6 Bf4 e6 e3 c5 c3 Nc6 Nbd2 Bd6
Нимцо-индийская защита, Рубинштейн|d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6
Староиндийская защита, классическая|d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6
Защита Грюнфельда, обмен|d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7
Ферзевоиндийская защита, главная линия|d4 Nf6 c4 e6 Nf3 b6 g3 Bb7 Bg2 Be7 O-O O-O
Староиндийская система|d4 Nf6 Nf3 g6 Bf4 Bg7 e3 O-O h3 d6
Голландская защита, Ленинградская|d4 f5 g3 Nf6 Bg2 e6 Nf3 Be7 O-O O-O c4 d6
Английское начало, обратный дракон|c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6
Английское начало, симметричная защита|c4 c5 Nf3 Nf6 Nc3 e6 g3 b6 Bg2 Bb7 O-O Be7
Английское начало, четыре коня|c4 Nf6 Nc3 e6 e4 d5 e5 d4 exf6 dxc3 bxc3 Qxf6
Дебют Рети, королевский индийский вариант|Nf3 d5 g3 Nf6 Bg2 e6 O-O Be7 d3 O-O Nbd2 c5 e4 Nc6
Дебют Рети, главная линия|Nf3 Nf6 c4 g6 Nc3 Bg7 e4 d6 d4 O-O Be2 e5
Дебют Рети, ферзевый гамбит|Nf3 d5 d4 Nf6 c4 e6 Nc3 Be7 Bf4 O-O e3 c5
Дебют Ларсена, главная линия|b3 e5 Bb2 Nc6 e3 d5 Bb5 Bd6 f4 Qh4+
Дебют Бёрда, главная линия|f4 d5 Nf3 Nf6 e3 g6 Be2 Bg7 O-O O-O d3 c5
Королевское фианкетто|g3 d5 Bg2 e5 d3 Nf6 Nf3 Nc6 O-O Be7`;
const BOOK=new Set(),NAMES=new Map(),bkey=f=>f.split(' ').slice(0,4).join(' ');
(function(){for(const ln of BOOKDATA.split('\n')){const [nm,mv]=ln.split('|'),c=new Chess();for(const m of mv.split(' ')){if(!c.move(m,{sloppy:true}))break;const k=bkey(c.fen());BOOK.add(k);if(!NAMES.has(k))NAMES.set(k,nm)}}})();
const inBook=(fen,ply)=>ply<=24&&BOOK.has(bkey(fen));
function isSmothered(ch){const bd=fenBoard(ch.fen()),t=ch.turn(),k=bd.findIndex(p=>p&&p.t==='k'&&p.c===t),r=k>>3,c=k&7;
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){if(!a&&!b)continue;const rr=r+a,cc=c+b;if(rr<0||rr>7||cc<0||cc>7)continue;const p=bd[rr*8+cc];if(!p||p.c!==t)return false}return true}
/* ---- справочники интерфейса ---- */
const TRAILS={neon:{n:'Неон',a:'#22d3ee',b:'#a855f7',w:26},fire:{n:'Огонь',a:'#fbbf24',b:'#ef4444',w:30,flick:1},ice:{n:'Лёд',a:'#e0f2fe',b:'#38bdf8',w:24},gold:{n:'Золото',a:'#fde68a',b:'#d97706',w:26},rainbow:{n:'Радуга',rb:1,w:26},plasma:{n:'Плазма',a:'#f0abfc',b:'#6366f1',w:30},toxic:{n:'Токсик',a:'#bef264',b:'#16a34a',w:26},blood:{n:'Рубин',a:'#fecaca',b:'#b91c1c',w:26}};
const RB=['#ef4444','#f59e0b','#fde047','#22c55e','#38bdf8','#8b5cf6','#ec4899'];
const SETS=[{id:'classic',n:'Классика',board:'green',skin:'classic',trail:'neon'},{id:'cyber',n:'Киберпанк',board:'cyber',skin:'neon',trail:'plasma'},{id:'fire',n:'Огонь',board:'lava',skin:'medieval',trail:'fire'},{id:'ice',n:'Лёд',board:'ocean',skin:'geo',trail:'ice'},{id:'gold',n:'Золото',board:'wood',skin:'medieval',trail:'gold'},{id:'sakura',n:'Сакура',board:'rose',skin:'classic',trail:'blood'},{id:'night',n:'Полночь',board:'midnight',skin:'neon',trail:'rainbow'},{id:'forest',n:'Лес',board:'forest',skin:'classic',trail:'toxic'}];
const LVN=['','Новичок','Начинающий','Любитель','Любитель+','Клубный игрок','Опытный','Кандидат в мастера','Эксперт','Мастер','Гроссмейстер'];
const BOTN=['','Зак','Мия','Лео','Ава','Макс','Нора','Тео','Ирис','Рэй','Атлас'];
const TIERS=[null,['Разогрев',1],['В ударе',2],['Огонь',3],['Легенда',4]];
const comboTier=n=>n>=9?4:n>=6?3:n>=4?2:n>=2?1:0;
function fmtTC(tc){const [s,i]=String(tc).split('+').map(Number);if(!s)return 'Без таймера';if(s<60)return i?s+' сек + '+i:s+' сек';const m=s/60,w=(m%10>=2&&m%10<=4&&(m<10||m>20))?'минуты':'минут';return i?m+' + '+i:(m===1?'1 минута':m+' '+w)}
function botAvatar(lv,style){const Hh=[200,160,30,280,340,120,50,220,0,260][(lv-1)%10],sk=['#f1c9a5','#e0a97d','#c68863','#8d5b3d','#f6d6bd'][lv%5],hair=['#2b1d14','#5a3a1f','#c9a24a','#1a1a1f','#7a3b1d'][(lv*3)%5];
  const eyes=style==='troll'?'<path d="M26 40q4-4 8 0M46 40q4-4 8 0" stroke="#222" stroke-width="2.5" fill="none" stroke-linecap="round"/>':'<circle cx="31" cy="40" r="3" fill="#222"/><circle cx="49" cy="40" r="3" fill="#222"/>';
  const mouth=style==='troll'?'<path d="M30 54q10 10 20 0z" fill="#7a1f1f"/>':style==='berserk'?'<path d="M31 56q9-5 18 0" stroke="#7a1f1f" stroke-width="3" fill="none" stroke-linecap="round"/>':'<path d="M31 53q9 7 18 0" stroke="#7a1f1f" stroke-width="3" fill="none" stroke-linecap="round"/>';
  const acc=style==='tactician'?'<g fill="none" stroke="#222" stroke-width="2"><circle cx="31" cy="40" r="7"/><circle cx="49" cy="40" r="7"/><path d="M38 40h4"/></g>':style==='berserk'?'<path d="M14 26h52v6H14z" fill="#d33"/>':'';
  return `<svg viewBox="0 0 80 80"><rect width="80" height="80" fill="hsl(${Hh} 45% 32%)"/><path d="M14 80c2-18 14-22 26-22s24 4 26 22z" fill="hsl(${Hh} 55% 52%)"/><circle cx="40" cy="42" r="21" fill="${sk}"/><path d="M19 38c0-14 9-22 21-22s21 8 21 22c-4-8-12-11-21-11s-17 3-21 11z" fill="${hair}"/>${eyes}${mouth}${acc}</svg>`}
const BI={
  book:'<path d="M5 6.8c2-1 4.5-1 7 .8 2.5-1.8 5-1.8 7-.8v11c-2-1-4.5-1-7 .8-2.5-1.8-5-1.8-7-.8z" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 7.6v11" stroke="#fff" stroke-width="1.7"/>',
  brilliant:'<g fill="#fff"><rect x="6" y="5" width="3.3" height="9" rx="1.6"/><circle cx="7.65" cy="17.5" r="1.9"/><rect x="14.7" y="5" width="3.3" height="9" rx="1.6"/><circle cx="16.35" cy="17.5" r="1.9"/></g>',
  excellent:'<g fill="#fff"><rect x="10.3" y="4.8" width="3.4" height="9.8" rx="1.6"/><circle cx="12" cy="17.7" r="2"/></g>',
  best:'<path d="M12 4.6l2.3 4.7 5.1.7-3.7 3.6.9 5.1-4.6-2.4-4.6 2.4.9-5.1-3.7-3.6 5.1-.7z" fill="#fff"/>',
  good:'<path d="M6.6 12.6l3.6 3.6 7.3-7.7" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>',
  inaccuracy:'<g fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"><path d="M4.8 9.4a2.7 2.7 0 1 1 4.1 2.3c-.9.5-1.3 1.2-1.3 2"/></g><circle cx="7.7" cy="17.3" r="1.35" fill="#fff"/><rect x="15" y="6" width="2.8" height="7.8" rx="1.3" fill="#fff"/><circle cx="16.4" cy="17.3" r="1.5" fill="#fff"/>',
  mistake:'<path d="M8.4 9.4a3.7 3.7 0 1 1 5.6 3.2c-1.2.7-2 1.5-2 3" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="18.5" r="1.7" fill="#fff"/>',
  blunder:'<g fill="none" stroke="#fff" stroke-width="2.1" stroke-linecap="round"><path d="M4.6 9.4a2.8 2.8 0 1 1 4.3 2.4c-.9.6-1.4 1.3-1.4 2.2"/><path d="M13.6 9.4a2.8 2.8 0 1 1 4.3 2.4c-.9.6-1.4 1.3-1.4 2.2"/></g><circle cx="7.5" cy="17.6" r="1.4" fill="#fff"/><circle cx="16.5" cy="17.6" r="1.4" fill="#fff"/>'};
const badgeSVG=cls=>{const c=CLS[cls];return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.2" fill="${c.col}" stroke="#fff" stroke-width="1.2"/>${BI[cls]}</svg>`};
const IC={list:'<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',flag:'<path d="M5 21V4M5 4h12l-2.5 4 2.5 4H5"/>',bulb:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.7.7 1 1.5 1 2.5h6c0-1 .3-1.8 1-2.5A6 6 0 0 0 12 3z"/>',undo:'<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',pause:'<path d="M8 5v14M16 5v14"/>',play:'<path d="M7 4l12 8-12 8z"/>',left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',cpu:'<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>'};
const ico=n=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${IC[n]}</svg>`;

const ui={sel:null,legal:new Map(),flip:false,busy:false,token:0,over:true,fresh:true,trailKey:'',badgeKey:'',drag:null,pre:null,hintShow:false,names:null,viewLines:[],viewFen:'',mode:'bot',myColor:'w',hint:null,hint2:null,hinted:false,promo:null,tc:{m:0,inc:0},time:{w:0,b:0},tick:null,last:0,arm:null,gid:0};
Object.assign(ui,{paused:false,coach:false,res:null,reviewing:false,menuShown:false,arm2:null});
let curLines=[],bestCombo=0,hype=0,bdgEl,boardEl,pcsEl,trailEl,ovEl,sqs=[];
const stats0=()=>({book:0,moves:0,accSum:0,brilliant:0,best:0,excellent:0,good:0,inaccuracy:0,mistake:0,blunder:0});
let stats=stats0();
const toast=t=>U.toast&&U.toast(t);
const fxOn=()=>cfg.fx&&H.dataset.motion!=='off';
const isLive=()=>G.view===G.recs.length;
const FX={burst(){}};
U.hooks={};U.emit=(n,d)=>{(U.hooks[n]||[]).forEach(f=>{try{f(d)}catch(e){console.error(e)}})};U.sfx=Sfx;
const shownLines=()=>isLive()?curLines:(ui.viewFen===G.fens[G.view]?ui.viewLines:[]);
function newState(){const chess=new Chess();return{id:++ui.gid,chess,recs:[],fens:[chess.fen()],view:0,startFen:chess.fen(),eval0:0,result:'*'}}
function sanOf(fen,uci){try{const c=new Chess(fen),m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]});return m?m.san:uci}catch(e){return uci}}
function pvSan(fen,pv){const c=new Chess(fen),o=[];for(const u of pv.slice(0,7)){const m=c.move({from:u.slice(0,2),to:u.slice(2,4),promotion:u[4]});if(!m)break;o.push(ruSan(m.san))}return o.join(' ')}
function fmtEval(cp,mate){if(mate!=null&&mate!==0)return (mate>0?'+':'−')+'M'+Math.abs(mate);if(Math.abs(cp)>=10000)return cp>0?'1-0':'0-1';const v=cp/100;return (v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(1)}
const needEng=()=>ui.mode==='bot'||ui.mode==='analysis'||cfg.arrows||cfg.evalbar;
const mpv=()=>ui.mode==='bot'?5:3;
const ms=()=>ui.mode==='bot'?Math.max(LV[cfg.level].t,cfg.coach||cfg.combo||cfg.arrows||ui.coach?900:0):800;
function status(t){const e=$('#engStatus');if(e)e.textContent=t||(Engine.mode()==='sf'?'Stockfish 10 готов':Engine.mode()==='fb'?'Резервный движок (минимакс)':'Загрузка движка…')}

/* ---------- доска ---------- */
const disp=i=>{const c=i&7,r=i>>3;return ui.flip?[7-c,7-r]:[c,r]};
const ctr=i=>{const [x,y]=disp(i);return [x*100+50,y*100+50]};
function buildBoard(){boardEl.querySelectorAll('.sq').forEach(e=>e.remove());sqs=new Array(64);
  for(let p=0;p<64;p++){const x=p&7,y=p>>3,idx=ui.flip?(7-y)*8+(7-x):y*8+x,r=idx>>3,f=idx&7,d=document.createElement('div');d.className='sq '+((r+f)%2?'d':'l');d.dataset.n=sqName(idx);
    if(y===7){const e=document.createElement('i');e.className='co f';e.textContent=FILES[f];d.appendChild(e)}
    if(x===0){const e=document.createElement('i');e.className='co r';e.textContent=8-r;d.appendChild(e)}
    boardEl.insertBefore(d,pcsEl);sqs[idx]=d}
  ui.trailKey=''}
function renderBadge(){const rec=G.recs[G.view-1],q=ui.mode==='bot'||ui.mode==='analysis',showB=!!(cfg.badges&&q&&rec&&rec.cls),
    qr=!!(q&&rec&&['brilliant','excellent','blunder'].includes(rec.cls)),ring=!!(cfg.ring&&rec&&(qr||ui.mode==='friend')),
    key=[G.id,G.view,rec?rec.cls:'',ui.flip,showB,ring,cfg.ringStyle,cfg.trailStyle].join('|');
  if(key===ui.badgeKey)return;ui.badgeKey=key;if(!rec){bdgEl.innerHTML='';return}
  const [x,y]=disp(nameIdx(rec.to));let h='';
  if(ring){const col=qr?CLS[rec.cls].col:(TRAILS[cfg.trailStyle]||TRAILS.neon).a||RB[3];h+=`<div class="qring sty-${cfg.ringStyle}" style="--qc:${col};left:${x*12.5}%;top:${y*12.5}%"></div>`}
  if(showB)h+=`<div class="bdg" title="${CLS[rec.cls].name}" style="left:${(x+1)*12.5-6.9}%;top:${y*12.5-1.2}%">${badgeSVG(rec.cls)}</div>`;
  bdgEl.innerHTML=h}
function applySkin(){boardEl.className='board skin-'+cfg.skin}
function animFor(m){if(!m)return null;const a={from:nameIdx(m.from),to:nameIdx(m.to)},r=m.color==='w'?'1':'8';
  if(m.flags.includes('k'))a.rook={from:nameIdx('h'+r),to:nameIdx('f'+r)};else if(m.flags.includes('q'))a.rook={from:nameIdx('a'+r),to:nameIdx('d'+r)};
  if(m.captured)a.cap={idx:m.flags.includes('e')?nameIdx(m.to[0]+m.from[1]):a.to,t:m.captured,c:m.color==='w'?'b':'w'};return a}
function renderPieces(bd,anim){pcsEl.innerHTML='';const starts=[],mv=H.dataset.motion!=='off';
  for(let i=0;i<64;i++){const p=bd[i];if(!p)continue;const d=document.createElement('div');d.className='pz '+p.c;d.dataset.i=i;d.innerHTML=pieceSVG(p.t,p.c,cfg.skin);
    const [x,y]=disp(i);let from=null;if(anim&&mv){if(i===anim.to)from=anim.from;else if(anim.rook&&i===anim.rook.to)from=anim.rook.from}
    if(from!==null){const [fx,fy]=disp(from);d.style.transform=`translate(${fx*100}%,${fy*100}%)`;starts.push([d,x,y]);d.classList.add('land')}else d.style.transform=`translate(${x*100}%,${y*100}%)`;
    pcsEl.appendChild(d)}
  if(anim&&anim.cap&&mv&&fxOn()){const g=document.createElement('div'),[x,y]=disp(anim.cap.idx);g.className='pz ghost '+anim.cap.c;g.innerHTML=pieceSVG(anim.cap.t,anim.cap.c,cfg.skin);g.style.transform=`translate(${x*100}%,${y*100}%)`;pcsEl.appendChild(g)}
  if(starts.length){void pcsEl.offsetWidth;starts.forEach(([d,x,y])=>{d.style.transform=`translate(${x*100}%,${y*100}%)`})}}
function arrowSVG(f,t,col,op,w){const [x1,y1]=ctr(f),[x2,y2]=ctr(t),dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy)||1,ux=dx/len,uy=dy/len,hd=36,sx=x1+ux*20,sy=y1+uy*20,ex=x2-ux*6,ey=y2-uy*6,bx=ex-ux*hd,by=ey-uy*hd,px=-uy,py=ux;
  return `<g opacity="${op}"><line x1="${sx}" y1="${sy}" x2="${bx}" y2="${by}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/><polygon points="${ex},${ey} ${bx+px*hd*.55},${by+py*hd*.55} ${bx-px*hd*.55},${by-py*hd*.55}" fill="${col}"/></g>`}
function renderTrail(){if(!cfg.trail){trailEl.innerHTML='';ui.trailKey='';return}
  const rec=G.recs[G.view-1],q=(ui.mode==='bot'||ui.mode==='analysis')&&cfg.trailMode==='quality'&&rec&&rec.cls?rec.cls:'',key=[G.id,G.view,ui.flip,cfg.trailStyle,q].join('|');
  if(key===ui.trailKey)return;ui.trailKey=key;if(!rec){trailEl.innerHTML='';return}
  const st=TRAILS[cfg.trailStyle]||TRAILS.neon,[x1,y1]=ctr(nameIdx(rec.from)),[x2,y2]=ctr(nameIdx(rec.to)),len=Math.hypot(x2-x1,y2-y1)+2,dash=`style="stroke-dasharray:${len};stroke-dashoffset:${len}"`;
  let stops;if(q){const c=CLS[q].col;stops=`<stop offset="0" stop-color="${c}" stop-opacity=".15"/><stop offset="1" stop-color="${c}" stop-opacity=".95"/>`}
  else if(st.rb)stops=RB.map((c,i)=>`<stop offset="${i/6}" stop-color="${c}" stop-opacity="${(.3+.7*i/6).toFixed(2)}"/>`).join('');
  else stops=`<stop offset="0" stop-color="${st.a}" stop-opacity=".15"/><stop offset="1" stop-color="${st.b}" stop-opacity=".95"/>`;
  const fc=st.flick&&!q?' trail-fire':'';
  trailEl.innerHTML=`<defs><linearGradient id="tg" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops}</linearGradient><filter id="tglow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter></defs><line class="trail-line${fc}" ${dash} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="url(#tg)" stroke-width="${st.w+4}" stroke-linecap="round" filter="url(#tglow)"/><line class="trail-line${fc}" ${dash} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="url(#tg)" stroke-width="${Math.round(st.w/3)}" stroke-linecap="round"/>`}
function renderArrow(){let h='';const l=shownLines()[0],live=isLive(),okTurn=ui.mode!=='bot'||(live&&G.chess.turn()===ui.myColor&&!ui.busy);
  if(l&&(cfg.arrows||ui.coach||ui.hintShow)&&okTurn&&!ui.promo&&(!ui.over||ui.mode==='analysis'))h=arrowSVG(nameIdx(l.uci.slice(0,2)),nameIdx(l.uci.slice(2,4)),'#22c55e',.88,16);
  ovEl.innerHTML=h}
function renderSquares(){const fen=G.fens[G.view],bd=fenBoard(fen),live=isLive(),rec=G.recs[G.view-1],lm=rec?[nameIdx(rec.from),nameIdx(rec.to)]:[],ch=live?G.chess:new Chess(fen),chk=ch.in_check()?bd.findIndex(p=>p&&p.t==='k'&&p.c===ch.turn()):-1;
  for(let i=0;i<64;i++){const s=sqs[i],lg=live&&ui.legal.has(i);s.classList.toggle('last',lm.includes(i));s.classList.toggle('sel',ui.sel===i);s.classList.toggle('lg',lg);s.classList.toggle('cp',lg&&ui.legal.get(i));s.classList.toggle('chk',i===chk);s.classList.toggle('hint',i===ui.hint||i===ui.hint2);s.classList.toggle('pre',!!ui.pre&&(i===nameIdx(ui.pre.from)||i===nameIdx(ui.pre.to)))}}
function renderCaptured(){const bd=fenBoard(G.fens[G.view]),cnt={w:{p:0,n:0,b:0,r:0,q:0},b:{p:0,n:0,b:0,r:0,q:0}};let mat=0;
  bd.forEach(p=>{if(p&&p.t!=='k'){cnt[p.c][p.t]++;mat+=(p.c==='w'?1:-1)*VAL[p.t]}});
  const init={p:8,n:2,b:2,r:2,q:1},lost=c=>{const a=[];for(const t of 'qrbnp')for(let k=Math.max(0,init[t]-cnt[c][t]);k>0;k--)a.push(t);return a};
  const bot=ui.flip?'b':'w',top=bot==='w'?'b':'w',adv=bot==='w'?mat:-mat,mk=(c,d)=>lost(c).map(t=>pieceSVG(t,c,cfg.skin)).join('')+(d>0?`<em>+${d}</em>`:'');
  $('#capBot').innerHTML=mk(top,adv);$('#capTop').innerHTML=mk(bot,-adv)}
function sanH(r){const s=r.san;if(cfg.figs){const m=/^([KQRBN])(.*)$/.exec(s);if(m)return `<b class="fg">${pieceSVG(m[1].toLowerCase(),r.color,cfg.skin)}</b>${m[2]}`}return s}
function openingAt(v){for(let i=Math.min(v,30);i>=1;i--){const n=NAMES.get(bkey(G.fens[i]));if(n)return n}return ''}
function renderOpening(){const e=$('#openingName'),n=G.recs.length?openingAt(G.view):'';e.hidden=!n;e.textContent=n}
function renderMoves(){let h='';
  G.recs.forEach((r,i)=>{const b=cfg.badges&&r.cls&&r.cls!=='good'?`<em class="bd" title="${CLS[r.cls].name}">${badgeSVG(r.cls)}</em>`:'';
    h+=(i%2===0?`<i>${i/2+1}.</i>`:'')+`<span data-ply="${i+1}"${i+1===G.view?' class="on"':''}>${sanH(r)}${b}</span>`});
  const el=$('#moves'),st=$('#msIn');
  if(el){el.innerHTML=h;const a=el.querySelector('.on');if(a)el.scrollTop=Math.max(0,a.offsetTop-el.clientHeight/2)}
  if(st){st.innerHTML=h;const a=st.querySelector('.on');st.scrollLeft=a?a.offsetLeft-st.clientWidth/2+a.offsetWidth/2:0}
  $('#mstrip').classList.toggle('nofwd',ui.mode!=='bot')}
function renderBar(){const m=ui.mode,k=m+(ui.paused?'p':''),bar=$('#gbar');
  $('#gtitle').textContent=m==='analysis'?'Анализ':m==='friend'?'Игра с другом':ui.coach?'Игра с тренером':'Игра с ботом';
  if(bar.dataset.k===k)return;bar.dataset.k=k;
  const b=m==='friend'?[['settings','list','Настройки'],['pause',ui.paused?'play':'pause',ui.paused?'Продолжить':'Пауза'],['prev','left','Назад'],['next','right','Вперёд']]
    :m==='analysis'?[['analysis-menu','list','Меню'],['prev','left','Назад'],['next','right','Вперёд'],['engine','cpu','Движок']]
    :[['settings','list','Настройки'],['resign','flag','Сдаться'],['hint','bulb','Подсказка'],['undo','undo','Отменить']];
  bar.innerHTML=b.map(x=>`<button class="gb" data-act="${x[0]}">${ico(x[1])}<span>${x[2]}</span></button>`).join('')}
function renderEval(){let cp=G.view===0?G.eval0:(G.recs[G.view-1].eval||0),mate=null;const sl=shownLines();
  if(sl[0]){cp=sl[0].cp;mate=sl[0].mate}else if(G.view>0)mate=G.recs[G.view-1].mate||null;
  const eh=$('#evalH');eh.hidden=!(ui.mode==='analysis'||ui.coach||cfg.evalbar);eh.style.setProperty('--w',winPct(cp)+'%');$('#evalTxt').textContent=fmtEval(cp,mate);
  const L=$('#lines');if(L){const fen=G.fens[G.view];L.innerHTML=sl.slice(0,3).map(l=>`<li><b>${fmtEval(l.cp,l.mate)}</b><span>${pvSan(fen,l.pv||[l.uci])}</span></li>`).join('')||'<li><span>Движок ещё считает…</span></li>'}}
function renderCombo(){const on=ui.mode==='bot'&&cfg.combo&&combo>=2,box=$('#comboBox'),br=$('.brow');box.hidden=!on;
  if(on){const t=comboTier(combo);box.dataset.tier=t;br.dataset.tier=t;$('#comboNum').textContent='x'+combo;$('#comboTier').textContent=TIERS[t][0];$('#hypeBar').style.width=hype+'%'}else delete br.dataset.tier;
  $('#coachBox').hidden=!(cfg.coach&&(ui.coach||ui.mode==='analysis'))}
const botName=()=>BOTN[cfg.level]+(cfg.style!=='normal'?' · '+STN[cfg.style]:'');
function renderPlayers(){const bot=ui.flip?'b':'w',top=bot==='w'?'b':'w',rows=$$('.gscreen .player'),isB=ui.mode==='bot',cc=U.getCC&&U.getCC();
  const meAv=cc&&cc.avatar?`<span style="display:block;width:100%;height:100%;background:url('${cc.avatar}') center/cover"></span>`:'Я';
  const info=c=>ui.names&&ui.names[c]?{n:ui.names[c],s:'',a:(ui.names[c][0]||'?').toUpperCase()}:isB?(c===ui.myColor?{n:(cc&&cc.username)||'Вы',s:'',a:meAv}:{n:botName(),s:LVN[cfg.level]+' · '+LV[cfg.level].elo,a:botAvatar(cfg.level,cfg.style)}):{n:c==='w'?cfg.nameW:cfg.nameB,s:ui.mode==='analysis'?'Анализ':'',a:pieceSVG('k',c,cfg.skin)};
  [[rows[0],top],[rows[1],bot]].forEach(([r,c])=>{const i=info(c);r.dataset.c=c;r.querySelector('.clock').dataset.c=c;r.querySelector('.av').innerHTML=i.a;r.querySelector('.who b').textContent=i.n;r.querySelector('.who span').textContent=i.s})}
function renderClocks(){for(const c of 'wb'){const e=$(`.clock[data-c=${c}]`);if(!e)continue;
  if(!ui.tc.m){e.textContent='∞';e.classList.add('off');e.classList.remove('low');continue}
  e.classList.remove('off');const s=Math.max(0,ui.time[c]);e.textContent=s<10?s.toFixed(1):Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');e.classList.toggle('low',s<10)}
  U.setTurn&&U.setTurn(ui.over?'':G.chess.turn())}
function renderAll(o={}){if(o.pieces!==false)renderPieces(fenBoard(G.fens[G.view]),o.anim);renderSquares();renderTrail();renderArrow();renderBadge();renderCaptured();renderMoves();renderEval();renderCombo();renderOpening();renderBar();renderClocks()}
/* ---------- часы ---------- */
function clockStop(){clearInterval(ui.tick);ui.tick=null}
function clockStart(){clockStop();renderClocks();if(!ui.tc.m||ui.over||ui.paused||G.recs.length<2)return;ui.last=performance.now();
  ui.tick=setInterval(()=>{const now=performance.now(),c=G.chess.turn();ui.time[c]-=(now-ui.last)/1000;ui.last=now;if(ui.time[c]<=0){ui.time[c]=0;renderClocks();flag(c);return}renderClocks()},100)}
function flag(c){const w=c==='w'?'b':'w';if(!fenBoard(G.chess.fen()).some(p=>p&&p.c===w&&p.t!=='k'))finishGame({kind:'draw',reason:'Время вышло, но у соперника недостаточно материала'});else finishGame({kind:'flag',winner:w,loser:c})}

/* ---------- эффекты ---------- */
function setupFX(){const cv=$('#fx'),cx=cv.getContext('2d');let W=0,Hh=0,dpr=1,parts=[],run=false,last=0;
  new ResizeObserver(()=>{const p=cv.parentElement;dpr=devicePixelRatio||1;W=p.clientWidth;Hh=p.clientHeight;cv.width=W*dpr;cv.height=Hh*dpr}).observe(cv.parentElement);
  function loop(t){const dt=Math.min(.05,(t-last)/1000||.016);last=t;cx.setTransform(dpr,0,0,dpr,0,0);cx.clearRect(0,0,W,Hh);cx.globalCompositeOperation='lighter';
    for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.x+=p.vx*dt*60;p.y+=p.vy*dt*60;p.vy+=.13*dt*60;p.life-=p.dec*dt;if(p.life<=0){parts.splice(i,1);continue}cx.globalAlpha=Math.min(1,p.life*1.3);cx.fillStyle=p.col;cx.beginPath();cx.arc(p.x,p.y,p.sz*(.4+p.life*.6),0,6.283);cx.fill()}
    cx.globalAlpha=1;if(parts.length)requestAnimationFrame(loop);else{run=false;cx.clearRect(0,0,W,Hh)}}
  FX.burst=(name,col,power)=>{if(!fxOn())return;const s=sqs[nameIdx(name)].getBoundingClientRect(),b=cv.getBoundingClientRect(),x=s.left-b.left+s.width/2,y=s.top-b.top+s.height/2,n=Math.round(14+power*5+combo*4),cols=[col,'#ffffff','#fde68a'];
    for(let i=0;i<n;i++){const a=Math.random()*6.283,sp=(1.5+Math.random()*3.8)*(1+power*.08);parts.push({x,y,vx:Math.cos(a)*sp,vy:Math.sin(a)*sp-1,life:1,dec:.8+Math.random()*1.1,sz:2+Math.random()*3+power*.2,col:rnd(cols)})}
    if(!run){run=true;last=performance.now();requestAnimationFrame(loop)}}}
function shake(p){if(!fxOn())return;p=Math.min(10,p);boardEl.animate([{translate:'0 0'},{translate:p+'px '+(-p/2)+'px'},{translate:(-p)+'px 0'},{translate:(p/2)+'px '+(p/2)+'px'},{translate:'0 0'}],{duration:280,easing:'ease-out'})}
function party(){if(!fxOn()||typeof confetti!=='function')return;confetti({zIndex:150,particleCount:90,spread:80,origin:{y:.6},ticks:140})}
function comboPop(t,col){if(!fxOn())return;const d=document.createElement('div');d.className='cpop';d.textContent=t;if(col)d.style.color=col;$('.brow').appendChild(d);setTimeout(()=>d.remove(),1300)}
function moveFx(mv){const v=mv.captured?VAL[mv.captured]:0;
  if(mv.captured){Sfx.capture();setTimeout(()=>FX.burst(mv.to,mv.color==='w'?'#c084fc':'#fbbf24',v),120);shake(2+v*.8+combo*.5)}
  else if(mv.flags.includes('k')||mv.flags.includes('q'))Sfx.castle();else if(mv.promotion)Sfx.promote();else Sfx.move();
  if(G.chess.in_check()&&!G.chess.in_checkmate())setTimeout(()=>Sfx.check(),170)}
function applyCombo(rec){const c=rec.cls;if(c==='book')return;const before=comboTier(combo);
  if(c==='brilliant'||c==='best'||c==='excellent'){combo++;if(combo>bestCombo)bestCombo=combo;hype=Math.min(100,hype+(c==='brilliant'?30:c==='best'?18:14));const t=comboTier(combo);
    if(t>before&&t>=1)comboPop(TIERS[t][0]+' x'+combo,'var(--ct'+t+')');
    else if(combo>=2){const b=$('#comboBox');b.classList.remove('bump');void b.offsetWidth;b.classList.add('bump')}
    if(combo>=2)setTimeout(()=>Sfx.combo(combo),250)}
  else if(c==='good')hype=Math.min(100,hype+3);
  else{if(combo>=3)comboPop('Серия прервана','var(--err)');combo=0;hype=c==='blunder'?0:Math.max(0,hype-40)}}
/* ---------- тренер ---------- */
const coachSay=h=>{const b=$('#coachBox');if(b)b.innerHTML=h};
function coachAfterPlayer(rec,pre,preFen){if(!cfg.coach||!ui.coach)return;let t=CT[rec.cls]||'';
  if(['inaccuracy','mistake','blunder'].includes(rec.cls)&&rec.bestSan)t+=' Лучше было <b>'+ruSan(rec.bestSan)+'</b>: '+ideaText(preFen,rec.bestUci,pre[0])+'.';
  else if(rec.cls==='brilliant'||rec.cls==='best'){const i=ideaText(preFen,rec.uci,pre&&pre[0]&&pre[0].uci===rec.uci?pre[0]:null);if(i)t+=' Идея: '+i+'.'}coachSay(t)}
function coachAfterBot(rec){if(!cfg.coach||!ui.coach)return;const l=curLines[0],mine=(ui.myColor==='w'?1:-1)*(l?l.cp:rec.eval),p=[];
  if(G.chess.in_check())p.push('Вам <b>шах</b>: уберите короля, закройтесь или заберите фигуру.');else if(rec.captured)p.push('Соперник забрал '+PN[rec.captured]+'. Проверьте, можно ли забрать в ответ.');
  p.push(evalPhrase(mine));if(l)p.push('Сильнейший ход: <b>'+ruSan(sanOf(G.chess.fen(),l.uci))+'</b>, '+ideaText(G.chess.fen(),l.uci,l)+'.');coachSay(p.join(' '))}
function coachAny(){if(!cfg.coach||ui.mode!=='analysis')return;const l=curLines[0];coachSay(l?'Сильнейший ход: <b>'+ruSan(sanOf(G.chess.fen(),l.uci))+'</b>, '+ideaText(G.chess.fen(),l.uci,l)+'.':'Сделайте ход, и движок разберёт позицию.')}

/* ---------- бот ---------- */
function pickBotLv(lines,chess,L,style){
  if(!lines.length||Math.random()<L.rnd){const m=rnd(chess.moves({verbose:true}));return{from:m.from,to:m.to,promotion:m.promotion}}
  const st=L.gm?'gm':style,P=PERSONAS[st];P.tol=L.tol;P.noise=L.noise;return pickBot(lines,chess,st)}
async function refreshLines(force){
  if(ui.over||G.chess.game_over()){curLines=[];renderAll({pieces:false});return}
  if(!force&&!needEng()){curLines=[];renderAll({pieces:false});return}
  const fen=G.chess.fen(),gid=G.id;status('Думает…');
  const l=await Engine.analyze(fen,{multipv:mpv(),movetime:ms()});
  if(G.id!==gid||G.chess.fen()!==fen)return;status();curLines=l;if(G.recs.length===0)G.eval0=l[0]?l[0].cp:20;coachAny();renderAll({pieces:false})}
async function botTurn(){const tok=ui.token;if(ui.over||G.chess.game_over())return;ui.busy=true;status('Соперник думает…');
  const mv=pickBotLv(curLines,G.chess,LV[cfg.level],cfg.style);await sleep(200+Math.random()*300);if(tok!==ui.token||ui.over)return;
  const rec=await makeMove(mv,'bot');if(!rec||tok!==ui.token)return;if(rec.premoved)return;ui.busy=false;status();if(ui.over)return;coachAfterBot(rec);renderAll({pieces:false})}

/* ---------- ход ---------- */
function checkEnd(){const c=G.chess;if(!c.game_over())return null;if(c.in_checkmate())return{kind:'mate',winner:c.turn()==='w'?'b':'w'};
  return{kind:'draw',stale:c.in_stalemate(),reason:c.in_stalemate()?'Пат: у соперника нет ходов, но нет и шаха':c.in_threefold_repetition()?'Троекратное повторение позиции':c.insufficient_material()?'Недостаточно материала для мата':'Правило 50 ходов'}}
async function makeMove(m,by,opts={}){
  const tok=ui.token,pre=curLines,mover=G.chess.turn(),preFen=G.chess.fen(),bot=ui.mode==='bot',mv=G.chess.move(m);if(!mv)return null;
  const rec={san:mv.san,from:mv.from,to:mv.to,color:mv.color,piece:mv.piece,captured:mv.captured||null,flags:mv.flags,promotion:mv.promotion||null,cls:null,ply:G.recs.length+1,eval:0,mate:null,by,uci:mv.from+mv.to+(mv.promotion||'')};
  rec.chk=G.chess.in_check();rec.mated=G.chess.in_checkmate();rec.smothered=rec.mated&&mv.piece==='n'&&isSmothered(G.chess);
  G.recs.push(rec);G.fens.push(G.chess.fen());G.view=G.recs.length;
  if(ui.tc.m&&G.recs.length>2)ui.time[mover]+=ui.tc.inc;
  ui.busy=bot;curLines=[];clearSel();ui.hint=ui.hint2=null;ui.hintShow=false;clockStart();renderAll({anim:opts.noAnim?null:animFor(mv)});moveFx(mv);
  const end=checkEnd();let lines=[];
  if(by==='bot'&&ui.pre){const pm=ui.pre,gid=G.id;ui.pre=null;
    if(!end&&G.chess.moves({square:pm.from,verbose:true}).some(x=>x.to===pm.to)){ui.busy=false;curLines=[];rec.premoved=true;status();renderAll({pieces:false});
      setTimeout(()=>{if(G.id===gid&&!ui.over&&tok===ui.token)doMove({from:pm.from,to:pm.to,promotion:pm.promotion},true,{assisted:true})},0);return rec}
    renderSquares()}
  if(!end&&needEng()){status('Думает…');lines=await Engine.analyze(G.chess.fen(),{multipv:mpv(),movetime:ms()});if(tok!==ui.token)return null;status()}
  curLines=lines;const mated=G.chess.in_checkmate(),ev=mated?(mover==='w'?10000:-10000):end?0:(lines[0]?lines[0].cp:0);
  rec.eval=ev;rec.mate=lines[0]?lines[0].mate:null;rec.analyzed=lines.length>0;classifyRec(rec,pre,ev,mover,preFen,mv,mated);
  if(inBook(G.chess.fen(),G.recs.length))rec.cls='book';
  const cnt=by==='player'&&bot&&!opts.assisted;
  if(cnt){stats.moves++;stats[rec.cls]++;stats.accSum+=accuracy(rec.loss||0);if(cfg.combo)applyCombo(rec)}
  renderAll({pieces:false});
  if(cfg.badges&&by==='player'&&(bot||ui.mode==='analysis')&&rec.cls){const c=rec.cls;
    if(c==='brilliant'){Sfx.brilliant();comboPop('!! Блестящий','#5eead4');FX.burst(rec.to,'#5eead4',4)}
    else if(c==='best'||c==='excellent')Sfx.best();else if(c==='inaccuracy'||c==='mistake')Sfx.mistake();else if(c==='blunder'){Sfx.blunder();shake(7)}}
  if(by==='player'&&bot)coachAfterPlayer(rec,pre,preFen);else if(!bot)coachAny();
  if(bot&&by==='player')U.emit('move',{rec,mover});
  if(ui.mode==='friend'&&cfg.autoFlip&&!end)setTimeout(()=>U.flip(G.chess.turn()==='b'),380);
  if(end)finishGame(end);return rec}
async function doMove(m,noAnim,extra){if(ui.mode!=='bot'){ui.token++;Engine.stop()}
  const opts={assisted:ui.hinted||!!(extra&&extra.assisted),noAnim};ui.hinted=false;const rec=await makeMove(m,'player',opts);
  if(ui.mode!=='bot'||!rec||ui.over)return;await botTurn()}

/* ---------- ввод ---------- */
const canMove=()=>!ui.busy&&!ui.over&&G&&isLive()&&!ui.promo&&!ui.paused&&(ui.mode!=='bot'||G.chess.turn()===ui.myColor);
const canPre=()=>ui.mode==='bot'&&!ui.over&&G&&isLive()&&!ui.promo&&G.chess.turn()!==ui.myColor;
function preMoves(i){const f=G.chess.fen().split(' ');f[1]=ui.myColor;f[3]='-';try{return new Chess(f.join(' ')).moves({square:sqName(i),verbose:true})}catch(e){return[]}}
function setPre(f,t){const from=sqName(f),to=sqName(t),p=G.chess.get(from);ui.pre={from,to,promotion:p&&p.type==='p'&&+to[1]===(ui.myColor==='w'?8:1)?'q':undefined};clearSel();renderAll({pieces:true});Sfx.click()}
function clearSel(){ui.sel=null;ui.legal=new Map()}
function select(i){ui.sel=i;ui.legal=new Map((canMove()?G.chess.moves({square:sqName(i),verbose:true}):preMoves(i)).map(m=>[nameIdx(m.to),!!m.captured]));renderSquares()}
function sqAt(e){const r=boardEl.getBoundingClientRect(),x=Math.floor((e.clientX-r.left)/r.width*8),y=Math.floor((e.clientY-r.top)/r.height*8);if(x<0||x>7||y<0||y>7)return -1;return ui.flip?(7-y)*8+(7-x):y*8+x}
function onDown(e){if(e.button>0)return;const mine=canMove(),pre=!mine&&canPre();if(!mine&&!pre)return;const idx=sqAt(e);if(idx<0)return;
  if(ui.sel!==null&&ui.legal.has(idx)){attempt(ui.sel,idx,false);return}
  const p=G.chess.get(sqName(idx)),own=mine?G.chess.turn():ui.myColor;
  if(p&&p.color===own&&(ui.mode!=='bot'||p.color===ui.myColor)){select(idx);ui.drag={idx,el:pcsEl.querySelector('.pz[data-i="'+idx+'"]'),sx:e.clientX,sy:e.clientY,moved:false}}
  else{clearSel();if(pre)ui.pre=null;renderSquares()}}
function onMove(e){const d=ui.drag;if(!d||!d.el)return;
  if(!d.moved&&Math.hypot(e.clientX-d.sx,e.clientY-d.sy)>5){d.moved=true;d.el.classList.add('drag')}
  if(d.moved){const r=boardEl.getBoundingClientRect(),s=r.width/8;d.el.style.transform='translate('+(e.clientX-r.left-s/2)+'px,'+(e.clientY-r.top-s/2)+'px) scale(1.12)'}}
function onUp(e){const d=ui.drag;if(!d)return;ui.drag=null;if(!d.moved||!d.el)return;
  const idx=sqAt(e);d.el.classList.remove('drag');
  if(idx>=0&&idx!==d.idx&&ui.legal.has(idx))attempt(d.idx,idx,true);else{const [x,y]=disp(d.idx);d.el.style.transform=`translate(${x*100}%,${y*100}%)`}}
function attempt(f,t,noAnim){if(!canMove()&&canPre()){setPre(f,t);return}const from=sqName(f),to=sqName(t),c=G.chess.moves({square:from,verbose:true}).filter(m=>m.to===to);
  if(!c.length){clearSel();renderSquares();return}
  if(c[0].promotion){showPromo(c[0].color,p=>{if(p)doMove({from,to,promotion:p},noAnim);else{clearSel();renderSquares();renderAll()}});return}
  doMove({from,to},noAnim)}
const openModal=id=>document.getElementById(id).classList.add('open'),closeM=id=>document.getElementById(id).classList.remove('open');
const closeModals=()=>{closeM('resM');if(ui.promo)closePromo(null);else closeM('promoM')};
function showPromo(color,cb){$('#promoBox').innerHTML=['q','r','b','n'].map(t=>`<button class="btn lg pm" data-p="${t}">${pieceSVG(t,color,cfg.skin)}</button>`).join('');ui.promo=cb;openModal('promoM')}
function closePromo(v){closeM('promoM');const cb=ui.promo;ui.promo=null;if(cb)cb(v)}
function setView(v){if(ui.busy||ui.promo)return;v=Math.max(0,Math.min(G.recs.length,v));if(v===G.view)return;const fwd=v===G.view+1;G.view=v;clearSel();ui.hint=ui.hint2=null;ui.hintShow=false;Sfx.click();renderAll({anim:fwd?animFor(G.recs[v-1]):null});viewAnalyze()}

/* ---------- кнопки партии ---------- */
function undo(){if(ui.busy||ui.promo||!G.recs.length)return;if(ui.over&&ui.mode!=='analysis'){toast('Партия окончена');return}
  let n=1;if(ui.mode==='bot'){n=G.chess.turn()===ui.myColor?2:1;if(G.recs.length-n<(ui.myColor==='b'?1:0)){toast('Нечего отменять');return}}
  if(G.recs.length<n)return;ui.token++;Engine.stop();for(let i=0;i<n;i++){G.chess.undo();G.recs.pop();G.fens.pop()}
  G.view=G.recs.length;curLines=[];clearSel();ui.hinted=false;ui.hint=ui.hint2=null;ui.pre=null;ui.hintShow=false;clockStart();renderAll();refreshLines();Sfx.click()}
function draw(){if(ui.over||ui.busy||ui.mode==='analysis')return;
  if(ui.mode==='friend'){if(confirm('Второй игрок согласен на ничью?'))finishGame({kind:'draw',reason:'Ничья по соглашению'});return}
  const l=curLines[0],bs=l?(ui.myColor==='w'?-1:1)*l.cp:0;
  if(G.recs.length>=20&&bs<=60)finishGame({kind:'draw',reason:'Соперник принял ничью'});else toast('Соперник отклонил ничью')}
function resign(){if(ui.over||ui.mode==='analysis')return;const b=$('[data-act=resign]');
  if(!ui.arm){ui.arm=setTimeout(()=>{ui.arm=null;b&&b.classList.remove('arm')},3000);b&&b.classList.add('arm');toast('Нажмите ещё раз, чтобы сдаться');return}
  clearTimeout(ui.arm);ui.arm=null;b&&b.classList.remove('arm');const loser=ui.mode==='bot'?ui.myColor:G.chess.turn();
  ui.token++;Engine.stop();finishGame({kind:'resign',winner:loser==='w'?'b':'w',loser})}
async function hint(){if(ui.over&&ui.mode!=='analysis'||ui.promo)return;
  if(ui.mode==='bot'&&(ui.busy||G.chess.turn()!==ui.myColor||!isLive()))return;
  let l=shownLines()[0];if(!l){toast('Движок считает…');if(isLive())await refreshLines(true);else viewAnalyze(true);l=shownLines()[0];if(!l)return}
  const fen=G.fens[G.view];ui.hint=nameIdx(l.uci.slice(0,2));ui.hint2=nameIdx(l.uci.slice(2,4));ui.hintShow=true;ui.hinted=ui.mode==='bot';renderSquares();renderArrow();toast('Подсказка: '+sanOf(fen,l.uci))}
U.flip=v=>{ui.flip=v===undefined?!ui.flip:v;buildBoard();renderPlayers();renderAll()};
function finishGame(r){if(ui.over)return;ui.over=true;ui.busy=false;ui.pre=null;ui.token++;clockStop();Engine.stop();clearSel();status();
  const bot=ui.mode==='bot',me=ui.myColor,N=c=>c==='w'?'Белые':'Чёрные';let win=null,t,s;
  if(r.kind==='draw'){G.result='1/2-1/2';t='Ничья';s=r.reason}
  else{G.result=r.winner==='w'?'1-0':'0-1';win=bot?r.winner===me:null;t=bot?(win?'Победа':'Поражение'):N(r.winner)+' победили';
    s=r.kind==='mate'?'Мат':r.kind==='flag'?'Время вышло у '+(r.loser==='w'?'белых':'чёрных'):(bot&&r.loser===me?'Вы сдались':N(r.loser)+' сдались')}
  G.stale=!!r.stale;const last=G.recs[G.recs.length-1];
  ui.res={t,s,win,canRetry:!!(ui.coach&&r.stale&&last&&last.by==='player')};
  if(win===true){Sfx.win();party()}else if(win===false){Sfx.lose();shake(8)}else if(r.kind==='draw')Sfx.draw();else Sfx.win();
  if(bot){const sg=me==='w'?1:-1,ev=G.recs.filter(x=>x.analyzed).map(x=>sg*x.eval);U.emit('game',{win:win===true,loss:win===false,draw:r.kind==='draw',kind:r.kind,level:cfg.level,plies:G.recs.length,bestCombo,stats:{...stats},minEval:Math.min(0,...ev),hour:new Date().getHours()})}
  renderAll({pieces:false});
  const gid=G.id;setTimeout(()=>{if(G&&G.id===gid&&ui.over)showResults()},900)}
function exportPgn(){if(!G.recs.length){toast('Сначала сделайте ход');return}
  const c=G.chess,bot=ui.mode==='bot',nm=STN[cfg.style]+' (ур. '+cfg.level+')';
  c.header('Event','Rook','Site','Браузер','Date',new Date().toISOString().slice(0,10).replace(/-/g,'.'),'White',bot?(ui.myColor==='w'?'Игрок':nm):'Белые','Black',bot?(ui.myColor==='b'?'Игрок':nm):'Чёрные','Result',G.result);
  let pgn=c.pgn({max_width:80,newline_char:'\n'});if(G.result!=='*'&&!/(1-0|0-1|1\/2-1\/2)\s*$/.test(pgn))pgn+=' '+G.result;
  try{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([pgn],{type:'application/x-chess-pgn'}));a.download='rook.pgn';document.body.appendChild(a);a.click();a.remove()}catch(e){}
  try{navigator.clipboard.writeText(pgn)}catch(e){}toast('PGN сохранён и скопирован')}

/* ---------- старт партии ---------- */
function begin(modeOverride){
  ui.token++;Engine.stop();Engine.newGame();clockStop();closeModals();
  const m=modeOverride||cfg.mode;ui.mode=m;ui.fresh=false;G=newState();ui.over=false;ui.busy=false;ui.hinted=false;ui.hint=ui.hint2=null;ui.pre=null;ui.hintShow=false;ui.names=null;ui.viewLines=[];ui.viewFen='';ui.badgeKey='';ui.trailKey='';ui.paused=false;ui.coach=m==='bot'&&!!cfg.coachGame;ui.res=null;ui.reviewing=false;clearSel();
  const [ss,inc]=(m==='analysis'?'0+0':cfg.tc).split('+').map(Number);ui.tc={m:ss||0,inc:inc||0};ui.time={w:ss||0,b:ss||0};
  ui.myColor=m!=='bot'?'w':cfg.color==='r'?(Math.random()<.5?'w':'b'):cfg.color;
  combo=0;bestCombo=0;hype=0;stats=stats0();curLines=[];
  ui.flip=m==='bot'&&ui.myColor==='b';buildBoard();$('#pauseBox').hidden=true;
  coachSay(ui.coach?'Я рядом: покажу стрелку лучшего хода и объясню, что происходит. Ходите.':m==='analysis'?'Листайте ходы стрелками. Движок оценит каждую позицию.':'');
  renderPlayers();renderAll();
  if(m==='bot'){const fen=G.chess.fen(),gid=G.id;ui.busy=ui.myColor==='b';status('Думает…');
    Engine.analyze(fen,{multipv:5,movetime:ms()}).then(l=>{if(G.id!==gid||G.chess.fen()!==fen)return;status();curLines=l;G.eval0=l[0]?l[0].cp:20;renderAll({pieces:false});if(ui.myColor==='b'&&!ui.over)botTurn()})}
  else refreshLines()}
function setTab(n){const t=$(`.tab[data-tab=${n}]`);if(t&&!t.classList.contains('on'))t.click()}
U.start=o=>{o=o||{};
  if(o.mode==='coach'){cfg.mode='bot';cfg.coachGame=true}else if(o.mode==='bot'){cfg.mode='bot';cfg.coachGame=false}else if(o.mode==='friend')cfg.mode='friend';
  ['tc','level','style','color','nameW','nameB','autoFlip'].forEach(k=>{if(o[k]!==undefined)cfg[k]=o[k]});
  saveCfg();syncCfg();if(location.hash!=='#play')location.hash='play';begin()};
U.setTC=tc=>{cfg.tc=tc;saveCfg();syncCfg()};
U.onRoute=k=>{document.documentElement.classList.toggle('ingame',k==='play'||k==='analysis');if(!G)return;closeM('resM');
  if(k==='analysis'){if(ui.mode!=='analysis'){begin('analysis');ui.menuShown=false}
    if(!ui.menuShown&&!G.recs.length&&U.openAnalysisMenu){ui.menuShown=true;U.openAnalysisMenu()}}
  else if(k==='play'&&(ui.fresh||ui.mode==='analysis'))begin()};

let vTimer=0;
function viewAnalyze(now){clearTimeout(vTimer);if(ui.mode!=='analysis'||isLive())return;const fen=G.fens[G.view];ui.viewLines=[];ui.viewFen='';
  vTimer=setTimeout(async()=>{if(new Chess(fen).game_over()){renderAll({pieces:false});return}status('Думает…');const l=await Engine.analyze(fen,{multipv:mpv(),movetime:ms()});
    if(G.fens[G.view]!==fen)return;status();ui.viewLines=l;ui.viewFen=fen;renderAll({pieces:false})},now?0:250)}
function loadGame(pgn,meta){const mt=pgn.replace(/\[[^\]]*\]/g,' ').replace(/\{[^}]*\}/g,' ').replace(/\([^)]*\)/g,' ').replace(/\$\d+/g,' ').replace(/\d+\.+/g,' '),
    toks=mt.split(/\s+/).filter(t=>t&&!/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t));
  begin('analysis');if(location.hash!=='#analysis')location.hash='analysis';
  for(const t of toks){const mv=G.chess.move(t,{sloppy:true});if(!mv)break;
    G.recs.push({san:mv.san,from:mv.from,to:mv.to,color:mv.color,piece:mv.piece,captured:mv.captured||null,flags:mv.flags,promotion:mv.promotion||null,cls:null,ply:G.recs.length+1,eval:0,mate:null,by:'player',uci:mv.from+mv.to+(mv.promotion||'')});G.fens.push(G.chess.fen())}
  ui.names=meta&&meta.w?{w:meta.w,b:meta.b}:null;ui.flip=!!(meta&&meta.flip);buildBoard();renderPlayers();G.view=0;status();renderAll();viewAnalyze(true);setTab('moves')}
async function reviewCore(gid,onP){if(ui.reviewing)return false;const n=G.recs.length,L=[];ui.reviewing=true;
  try{for(let i=0;i<=n;i++){const fen=G.fens[i];if(new Chess(fen).game_over()){L.push([]);continue}L.push(await Engine.analyze(fen,{multipv:2,movetime:200}));if(G.id!==gid)return false;onP&&onP(i,n)}
    const acc={w:[],b:[]};
    for(let i=0;i<n;i++){const rec=G.recs[i],mover=rec.color,post=L[i+1],mated=new Chess(G.fens[i+1]).in_checkmate(),ev=mated?(mover==='w'?10000:-10000):(post[0]?post[0].cp:0);
      rec.ply=i+1;rec.eval=ev;rec.mate=post[0]?post[0].mate:null;rec.analyzed=true;classifyRec(rec,L[i],ev,mover,G.fens[i],rec,mated,G.fens[i+1]);
      if(inBook(G.fens[i+1],i+1))rec.cls='book';acc[mover].push(accuracy(rec.loss||0))}
    const av=a=>a.length?Math.round(a.reduce((x,y)=>x+y,0)/a.length):0;G.acc={w:av(acc.w),b:av(acc.b)};ui.badgeKey='';return true}
  finally{ui.reviewing=false}}
async function reviewAll(){if(ui.mode!=='analysis'||G.recs.length<2||ui.reviewing)return;const gid=G.id,bs=()=>$$('[data-act=review-all]'),old=bs().map(b=>b.textContent);
  const ok=await reviewCore(gid,(i,n)=>bs().forEach(b=>b.textContent='Разбор '+i+'/'+n));bs().forEach((b,i)=>b.textContent=old[i]||'Разобрать партию');
  if(ok&&G.id===gid){renderAll({pieces:false});toast('Точность: белые '+G.acc.w+'%, чёрные '+G.acc.b+'%')}}
U.loadGame=loadGame;

/* ---------- итоги партии ---------- */
const P1=['brilliant','excellent','blunder'],P2=['good','best','mistake','inaccuracy'];
function keyMoves(){const o=[];G.recs.forEach((r,i)=>{if(P1.includes(r.cls))o.push(i)});for(const c of P2)G.recs.forEach((r,i)=>{if(r.cls===c)o.push(i)});return o}
function renderKeys(all){const box=$('#resKeys'),ks=keyMoves();if(!ks.length){box.innerHTML='';return}
  const show=all?ks:ks.slice(0,8);
  box.innerHTML='<h4>Ключевые ходы</h4>'+show.map(i=>{const r=G.recs[i],c=CLS[r.cls];return `<button class="kr" data-key="${i+1}">${badgeSVG(r.cls)}<span>${Math.floor(i/2)+1}${i%2?'…':'.'} ${sanH(r)}</span><small>${r.color==='w'?'Белые':'Чёрные'} · ${c.name}</small></button>`}).join('')+(!all&&ks.length>8?`<button class="btn" data-act="keys-all">Показать все (${ks.length})</button>`:'')}
function renderResStats(){const bot=ui.mode==='bot',a=G.acc,me=ui.myColor;let h=`<div><b>${Math.ceil(G.recs.length/2)}</b><small>ходов</small></div>`;
  if(bot){const mine=a?a[me]:(stats.moves?Math.round(stats.accSum/stats.moves):null);h+=`<div><b>${mine==null?'—':mine+'%'}</b><small>ваша точность</small></div>`;h+=a?`<div><b>${a[me==='w'?'b':'w']}%</b><small>точность бота</small></div>`:`<div><b>${cfg.combo?'x'+bestCombo:'—'}</b><small>лучшая серия</small></div>`}
  else h+=a?`<div><b>${a.w}%</b><small>белые</small></div><div><b>${a.b}%</b><small>чёрные</small></div>`:`<div><b>${G.result}</b><small>результат</small></div>`;
  $('#resStat').innerHTML=h}
function renderResActs(){const R=ui.res,can=R&&R.canRetry;let h='';
  if(can)h+=`<p class="res-note wide">Это пат: ничья вместо победы. Хотите переиграть последний ход?</p><button class="btn pri wide" data-act="retry">Переиграть ход</button>`;
  h+=`<button class="btn ${can?'':'pri'} wide" data-act="to-analysis">Разбор партии</button><button class="btn" data-act="rematch">Реванш</button><button class="btn" data-act="newgame">Новая игра</button>`;
  $('#resAct').innerHTML=h}
async function showResults(){const R=ui.res,gid=G.id;if(!R)return;
  $('#resT').textContent=R.t;$('#resS').textContent=R.s;renderResActs();renderResStats();renderKeys();openModal('resM');
  const need=G.recs.length>1&&G.recs.some(x=>!x.cls||!x.analyzed),pg=$('#resProg');
  if(need&&!ui.reviewing){pg.hidden=false;pg.textContent='Разбор партии…';const ok=await reviewCore(gid,(i,n)=>pg.textContent='Разбор партии '+i+'/'+n);pg.hidden=true;
    if(ok&&G.id===gid){renderResStats();renderKeys();renderAll({pieces:false})}}}
function toAnalysis(ply){closeM('resM');const me=ui.myColor,isB=ui.mode==='bot',cc=U.getCC&&U.getCC();
  ui.names=isB?(me==='w'?{w:(cc&&cc.username)||'Вы',b:botName()}:{w:botName(),b:(cc&&cc.username)||'Вы'}):{w:cfg.nameW,b:cfg.nameB};
  ui.mode='analysis';ui.over=false;ui.coach=false;ui.busy=false;ui.paused=false;ui.pre=null;ui.tc={m:0,inc:0};clockStop();ui.res=null;ui.menuShown=true;ui.viewLines=[];ui.viewFen='';ui.badgeKey='';ui.trailKey='';
  G.view=Math.max(0,Math.min(G.recs.length,ply||0));ui.flip=isB&&me==='b';buildBoard();renderPlayers();renderAll();viewAnalyze(true);
  if(location.hash!=='#analysis')location.hash='analysis'}
function retryStale(){if(!ui.coach||!G.stale)return;const last=G.chess.undo();if(!last)return;const safe=[];
  for(const m of G.chess.moves({verbose:true})){G.chess.move(m);const st=G.chess.in_stalemate();G.chess.undo();if(!st)safe.push(m.from+m.to+(m.promotion||''))}
  if(!safe.length){G.chess.move(last);toast('Избежать пата не получится: другие ходы тоже ведут к пату');return}
  closeM('resM');G.recs.pop();G.fens.pop();G.view=G.recs.length;ui.over=false;G.result='*';G.stale=false;ui.res=null;ui.token++;curLines=[];ui.busy=false;clockStart();renderAll();
  coachSay('Этот ход приводит к пату: победа превращается в ничью. Выберите другой ход.');
  refreshLines(true).then(()=>{const l=curLines.find(x=>safe.includes(x.uci)),u=l?l.uci:safe[0];ui.hint=nameIdx(u.slice(0,2));ui.hint2=nameIdx(u.slice(2,4));ui.hintShow=true;ui.hinted=true;renderSquares();renderArrow();coachSay('Пата можно избежать: попробуйте <b>'+sanOf(G.chess.fen(),u)+'</b>.')})}
function pause(){if(ui.mode!=='friend'||ui.over)return;ui.paused=!ui.paused;if(ui.paused)clockStop();else clockStart();$('#pauseBox').hidden=!ui.paused;renderBar()}
function goBack(){const live=!ui.over&&ui.mode!=='analysis'&&G.recs.length>0;
  if(live&&!ui.arm2){ui.arm2=setTimeout(()=>ui.arm2=null,3000);toast('Нажмите ещё раз, чтобы выйти: партия не сохранится');return}
  clearTimeout(ui.arm2);ui.arm2=null;ui.token++;Engine.stop();clockStop();ui.fresh=true;location.hash='home'}
Object.assign(U,{cfg,LV,LVN,BOTN,STN,SETS,TRAILS,SKINS,pieceSVG,botAvatar,botName,tcLabel:fmtTC,openAnalysis:toAnalysis,saveCfg,badgeSVG,CLS,loadGame:U.loadGame,reviewAll,exportPgn,getMode:()=>ui.mode,__t:{get G(){return G},ui,renderAll}});

/* ---------- настройки ---------- */
function syncCfg(){$$('[data-cfg]').forEach(b=>b.setAttribute('aria-pressed',!!cfg[b.dataset.cfg]));
  const v=$('#volR');if(v){v.value=Math.round(cfg.vol*100);v.style.setProperty('--p',v.value+'%')}
  U.onCfg&&U.onCfg()}
U.setCfg=(k,v)=>{cfg[k]=v;saveCfg();syncCfg();if(k==='skin'){applySkin();renderPlayers();if(G)renderAll();return}
  if(k==='trailStyle'||k==='trailMode'||k==='trail')ui.trailKey='';if(k==='ring'||k==='ringStyle'||k==='badges'||k==='trailStyle')ui.badgeKey='';
  if(k==='sound'&&v)Sfx.click();
  if(G){renderAll({pieces:false});if((k==='arrows'||k==='evalbar')&&v&&!curLines.length&&!ui.over)refreshLines(true)}};
U.toggleCfg=k=>U.setCfg(k,!cfg[k]);
U.applySet=id=>{const st=SETS.find(x=>x.id===id);if(!st)return;U.setBoard&&U.setBoard(st.board);cfg.set=id;U.setCfg('trailStyle',st.trail);U.setCfg('skin',st.skin)};

/* ---------- инициализация (после app.js: он строит боковое меню и настройки) ---------- */
function init(){
  boardEl=$('#board');if(!boardEl||typeof Chess==='undefined'){toast('Не загрузился chess.js');return}
  boardEl.insertAdjacentHTML('beforeend','<div class="bdgs" id="bdgs"></div><div class="pcs" id="pcs"></div><svg class="ov" id="trail" viewBox="0 0 800 800"></svg><svg class="ov" id="ov" viewBox="0 0 800 800"></svg>');
  bdgEl=$('#bdgs');pcsEl=$('#pcs');trailEl=$('#trail');ovEl=$('#ov');applySkin();setupFX();G=newState();ui.over=true;buildBoard();
  const tip=$('#tip');if(tip)tip.textContent=TIPS[new Date().getDate()%TIPS.length];
  syncCfg();renderPlayers();renderAll();
  const setSt=()=>status();Engine.ready.then(setSt);Engine.onMode=setSt;
  boardEl.addEventListener('pointerdown',onDown);addEventListener('pointermove',onMove);addEventListener('pointerup',onUp);addEventListener('pointercancel',onUp);
  const mv=e=>{const s=e.target.closest('[data-ply]');if(s)setView(+s.dataset.ply)};$('#moves').addEventListener('click',mv);$('#msIn').addEventListener('click',mv);
  $('#promoBox').addEventListener('click',e=>{const b=e.target.closest('[data-p]');if(b)closePromo(b.dataset.p)});
  $('#promoM').addEventListener('click',e=>{if(e.target.id==='promoM')closePromo(null)});
  $('#resM').addEventListener('click',e=>{if(e.target.id==='resM')closeM('resM')});
  document.addEventListener('input',e=>{if(e.target.id==='volR'){cfg.vol=e.target.value/100;Sfx.setVol(cfg.vol);saveCfg()}});
  const A={flip:()=>U.flip(),undo,draw,resign,hint,pgn:exportPgn,first:()=>setView(0),prev:()=>setView(G.view-1),next:()=>setView(G.view+1),last:()=>setView(G.recs.length),
    'review-all':reviewAll,rematch:()=>{closeM('resM');begin()},newgame:()=>{closeM('resM');ui.fresh=true;location.hash='home'},'to-analysis':()=>toAnalysis(),retry:retryStale,pause,'keys-all':()=>renderKeys(true),
    settings:()=>U.openSettings&&U.openSettings(),engine:()=>U.openSheet&&U.openSheet('engSheet'),'analysis-menu':()=>U.openAnalysisMenu&&U.openAnalysisMenu()};
  document.addEventListener('click',e=>{
    const a=e.target.closest('[data-act]');if(a){const f=A[a.dataset.act];f&&f()}
    const k=e.target.closest('[data-key]');if(k)toAnalysis(+k.dataset.key);
    if(e.target.closest('[data-gback]'))goBack()});
  document.addEventListener('keydown',e=>{if(/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)&&e.target.type!=='range')return;
    if(e.key==='ArrowLeft')setView(G.view-1);else if(e.key==='ArrowRight')setView(G.view+1);else if(e.key==='Home')setView(0);else if(e.key==='End')setView(G.recs.length);
    else if(e.key==='f'||e.key==='а')U.flip();else if(e.key==='Escape'){if(ui.promo)closePromo(null);else{closeM('resM');ui.pre=null;ui.hintShow=false;renderSquares();renderArrow()}}});
  U.onRoute(location.hash.slice(1));
}
document.addEventListener('DOMContentLoaded',init);
})();
