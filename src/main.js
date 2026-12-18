import {N,COLORS,emptyBoard,canPlace,place,clearLines,scoreFor,randomPiece,isGameOver,anyPlacement} from './logic.js';
import {TOTAL_LEVELS,PROGRESS_KEY,LEVELS,levelDef,goalText,goalMet,goalProgress,starsFor,coinReward,levelBoard,freshProgress,sanitizeProgress,isUnlocked,totalStars,applyWin} from './levels.js';
import {audio} from './audio.js';
import {initAds,adsOnScreen,showRewarded,rewardedReady,onAdsChange,noteRaceFinished,maybeShowInterstitial} from './ads.js';

import('@capacitor/status-bar').then(({StatusBar,Style})=>{StatusBar.setOverlaysWebView({overlay:false});StatusBar.setStyle({style:Style.Dark});StatusBar.setBackgroundColor({color:'#140B33'});}).catch(()=>{});
initAds(); // startup init — Sheru lesson: must be in startup path
adsOnScreen('menu');
document.addEventListener('visibilitychange',()=>document.hidden?audio.silence('hidden'):audio.unsilence('hidden'));
addEventListener('pagehide',()=>audio.silence('hidden'));
addEventListener('blur',()=>audio.silence('hidden'));
addEventListener('focus',()=>audio.unsilence('hidden'));

const $=id=>document.getElementById(id);
let vibration=localStorage.getItem('bb-vibration')!=='0';
let hapticsPlugin=null;
import('@capacitor/haptics').then(m=>{hapticsPlugin=m.Haptics;}).catch(()=>{});
function buzz(ms=12){if(!vibration)return;
 try{if(hapticsPlugin)hapticsPlugin.impact({style:ms>25?'MEDIUM':'LIGHT'});else if(navigator.vibrate)navigator.vibrate(ms);}catch(e){}}
document.addEventListener('pointerdown',e=>{
 if(e.target.closest('.btn,.iconbtn,.lvl:not(.locked)'))buzz(10);},true);
let board=emptyBoard(),pieces=[],score=0,combo=0,revived=false;
let mode='endless',curDef=null,movesLeft=0,linesCleared=0,levelRevived=false,finishCounted=false;
let best=+localStorage.getItem('bb-best')||0,coins=+localStorage.getItem('bb-coins')||0;
let progress=freshProgress();
try{progress=sanitizeProgress(JSON.parse(localStorage.getItem(PROGRESS_KEY)));}catch(e){}
const boardEl=$('board'),trayEl=$('tray'),ghost=$('dragGhost');
const cells=[];
for(let i=0;i<N*N;i++){const d=document.createElement('div');d.className='cell';boardEl.appendChild(d);cells.push(d);}

function save(){localStorage.setItem('bb-best',best);localStorage.setItem('bb-coins',coins);
 localStorage.setItem(PROGRESS_KEY,JSON.stringify(progress));}
function starText(s){return '★'.repeat(s)+'☆'.repeat(3-s);}
function render(){
 board.forEach((row,r)=>row.forEach((v,c)=>{const el=cells[r*N+c];el.className='cell'+(v?' filled':'');el.style.background=v?COLORS[v-1]:'';}));
 $('score').textContent=score;$('best').textContent=best;$('coins').textContent=coins;
 $('combo').textContent=combo>1?`🔥 COMBO x${combo}`:'';
 // Level goal bar (hidden in endless)
 const inLevel=mode==='level'&&curDef;
 $('goalbar').classList.toggle('hidden',!inLevel);
 if(inLevel){
  $('goalTitle').textContent=(curDef.boss?'👑 LEVEL ':'LEVEL ')+curDef.n;
  const goalParts=[];
  if(curDef.targetScore)goalParts.push('Goal: '+curDef.targetScore+' points');
  if(curDef.targetLines)goalParts.push('Goal: Blast '+curDef.targetLines+' lines');
  $('goalText').textContent=goalParts.join(' · ');
  $('movesLeft').textContent=movesLeft+' moves left';
  $('movesLeft').classList.toggle('low',movesLeft<=5);
  $('goalFill').style.width=Math.round(goalProgress(curDef,score,linesCleared)*100)+'%';
  const progParts=[];
  if(curDef.targetScore)progParts.push(Math.min(score,curDef.targetScore)+'/'+curDef.targetScore);
  if(curDef.targetLines)progParts.push(Math.min(linesCleared,curDef.targetLines)+'/'+curDef.targetLines+' lines');
  $('goalProgressText').textContent=progParts.join(' · ');
 }
 $('newGameLabel').textContent=inLevel?'Restart':'New Game';
 $('menuProgress').textContent=`★ ${totalStars(progress)}/150 · Level ${progress.unlocked}`;
 trayEl.innerHTML='';
 pieces.forEach((p,i)=>{const slot=document.createElement('div');slot.className='slot';
  if(p){slot.appendChild(pieceEl(p,i));} trayEl.appendChild(slot);});
 updateAdButtons();
}
function pieceEl(p,idx,cell=null){
 const rows=Math.max(...p.shape.map(s=>s[0]))+1,cols=Math.max(...p.shape.map(s=>s[1]))+1;
 if(cell==null)cell=Math.min(26,Math.floor(88/Math.max(rows,cols))); // tray pieces always fit their slot
 const el=document.createElement('div');el.className='piece'+(anyPlacement(board,p.shape)?'':' dead');
 el.style.gridTemplateColumns=`repeat(${cols},${cell}px)`;
 const set=new Set(p.shape.map(s=>s.join(',')));
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const b=document.createElement('div');
  if(set.has(r+','+c)){b.className='b';b.style.background=COLORS[p.color-1];b.style.width=b.style.height=cell+'px';}
  else{b.className='e';b.style.width=b.style.height=cell+'px';}
  el.appendChild(b);}
 if(idx!=null)el.addEventListener('pointerdown',e=>startDrag(e,idx));
 return el;
}
function boardCellSize(){const r=boardEl.getBoundingClientRect();return (r.width-16-7*4)/8+4;}
function cellAt(x,y){const r=boardEl.getBoundingClientRect(),cs=boardCellSize();
 return{r:Math.floor((y-r.top-8)/cs),c:Math.floor((x-r.left-8)/cs)};}
let drag=null;
let animating=false;
function startDrag(e,idx){if(animating)return;audio.init();audio.startMusic();const p=pieces[idx];if(!p)return;
 const cs=boardCellSize()-4;
 drag={idx,p,cs};
 ghost.innerHTML='';ghost.appendChild(pieceEl(p,null,cs));ghost.style.display='block';
 moveDrag(e);addEventListener('pointermove',moveDrag);addEventListener('pointerup',endDrag,{once:true});
 e.preventDefault();}
function dragAnchor(e){ // piece lifted above finger
 const cols=Math.max(...drag.p.shape.map(s=>s[1]))+1,rows=Math.max(...drag.p.shape.map(s=>s[0]))+1;
 const x=e.clientX-cols*drag.cs/2,y=e.clientY-rows*drag.cs-60;
 return{x,y};}
function moveDrag(e){if(!drag)return;const{x,y}=dragAnchor(e);
 ghost.style.left=x+'px';ghost.style.top=y+'px';
 clearPreview();
 const{r,c}=cellAt(x+drag.cs/2,y+drag.cs/2);drag.r=r;drag.c=c;
 const ok=canPlace(board,drag.p.shape,r,c);
 drag.p.shape.forEach(([dr,dc])=>{const R=r+dr,C=c+dc;
  if(R>=0&&R<N&&C>=0&&C<N)cells[R*N+C].classList.add(ok?'preview':'bad');});
 if(ok){const sim=place(board,drag.p.shape,r,c,drag.p.color);
  for(let R=0;R<N;R++)if(sim[R].every(v=>v))for(let C=0;C<N;C++)cells[R*N+C].classList.add('willclear');
  for(let C=0;C<N;C++)if(sim.every(row=>row[C]))for(let R=0;R<N;R++)cells[R*N+C].classList.add('willclear');}}
function clearPreview(){cells.forEach(el=>el.classList.remove('preview','bad','willclear'));}
function endDrag(){removeEventListener('pointermove',moveDrag);ghost.style.display='none';clearPreview();
 if(!drag||animating)return;const{idx,p,r,c}=drag;drag=null;
 if(!canPlace(board,p.shape,r,c)){render();return;}
 board=place(board,p.shape,r,c,p.color);pieces[idx]=null;audio.place();buzz(14);
 const res=clearLines(board);
 const finish=()=>{
  board=res.board;
  combo=res.lines?combo+1:0;linesCleared+=res.lines;
  const gained=scoreFor(p.shape.length,res.lines,combo);score+=gained;
  if(res.lines){audio.clear(res.lines);floater(`+${gained}${res.lines>1?' 💥x'+res.lines:''}`);}
  if(mode==='endless'&&score>best)best=score;
  if(mode==='level')movesLeft=Math.max(0,movesLeft-1);
  if(pieces.every(x=>!x))pieces=[randomPiece(),randomPiece(),randomPiece()];
  save();render();
  if(mode==='level'){
   if(goalMet(curDef,score,linesCleared))return levelWin();
   if(movesLeft<=0)return levelFail('Out of moves!');
   if(isGameOver(board,pieces))return levelFail('No space for your blocks!');
  }else if(isGameOver(board,pieces))gameOver();};
 if(!res.lines){finish();return;}
 // flash + particles + combo word + shake, then apply the clear
 animating=true;render();
 const clearCells=new Set();
 res.rows.forEach(R=>{for(let C=0;C<N;C++)clearCells.add(R*N+C);});
 res.cols.forEach(C=>{for(let R=0;R<N;R++)clearCells.add(R*N+C);});
 clearCells.forEach(i=>cells[i].classList.add('clearing'));
 spawnParticles(clearCells);
 const power=res.lines+combo;
 const word=power>=6?'Marvelous!':power>=5?'Amazing!':power>=4?'Awesome!':power>=3?'Great!':power>=2?'Wow!':'Good!';floater(word,'comboWord');if(word!=='Good!')audio.voice(word.slice(0,-1).toLowerCase());
 buzz(res.lines>1?45:25);
 if(res.lines>1||combo>=2){const w=$('boardWrap');w.classList.remove('shake');void w.offsetWidth;w.classList.add('shake');}
 setTimeout(()=>{animating=false;finish();},260);}
function spawnParticles(clearCells){
 const wrap=$('particles'),br=boardEl.getBoundingClientRect(),wr=$('boardWrap').getBoundingClientRect();
 const list=[...clearCells].filter((_,i)=>i%2===0).slice(0,28);
 list.forEach(i=>{const cr=cells[i].getBoundingClientRect();
  for(let k=0;k<2;k++){const s=document.createElement('span');s.className='particle';
   const v=board[Math.floor(i/N)][i%N];
   s.style.background=v?COLORS[v-1]:'#FFD54A';
   s.style.left=(cr.left-wr.left+cr.width/2-4)+'px';
   s.style.top=(cr.top-wr.top+cr.height/2-4)+'px';
   s.style.setProperty('--dx',(Math.random()*130-65)+'px');
   s.style.setProperty('--dy',(Math.random()*-120-10)+'px');
   wrap.appendChild(s);setTimeout(()=>s.remove(),700);}});}
function floater(t,cls=''){const f=document.createElement('div');f.className='floater '+cls;f.textContent=t;$('floaters').appendChild(f);setTimeout(()=>f.remove(),1000);}

/* ---------------- screens / modes ---------------- */
const OVERLAY_IDS=['over','win','fail','levels','menu','settings'];
/* v1.3.1 overlap fix: while ANY overlay (home/levels/settings/popup) is
   open the game screen is removed from display entirely, so it can never
   show through behind a menu. Called after every overlay show/hide. */
function syncScreenState(){
 const anyOpen=OVERLAY_IDS.some(id=>!$(id).classList.contains('hidden'));
 document.body.classList.toggle('overlay-open',anyOpen);
 $('app').classList.toggle('hidden',anyOpen);
 if(anyOpen){ghost.style.display='none';clearPreview();}
}
function showOverlay(id){$(id).classList.remove('hidden');syncScreenState();}
function hideOverlays(){OVERLAY_IDS.forEach(id=>$(id).classList.add('hidden'));syncScreenState();}
function showMenu(){hideOverlays();showOverlay('menu');adsOnScreen('menu');render();}
function startEndless(){mode='endless';curDef=null;board=emptyBoard();score=0;combo=0;revived=false;linesCleared=0;
 pieces=[randomPiece(),randomPiece(),randomPiece()];
 hideOverlays();adsOnScreen('game');render();}
function startLevel(n){
 if(!isUnlocked(progress,n))return;
 mode='level';curDef=levelDef(n);board=levelBoard(curDef);
 score=0;combo=0;linesCleared=0;movesLeft=curDef.moves;levelRevived=false;finishCounted=false;
 pieces=[randomPiece(),randomPiece(),randomPiece()];
 hideOverlays();adsOnScreen('game');render();
 floater('LEVEL '+n);}
function renderLevelGrid(){
 $('levelsStars').textContent=totalStars(progress);
 const grid=$('levelGrid');grid.innerHTML='';
 LEVELS.forEach(def=>{
  const unlocked=isUnlocked(progress,def.n),stars=progress.stars[def.n]||0;
  const b=document.createElement('button');
  const current=def.n===progress.unlocked;
  b.className='lvl'+(unlocked?'':' locked')+(def.boss?' boss':def.n%5===0?' special':'')+(current?' current next':'');
  b.disabled=!unlocked;
  b.title=unlocked?`Level ${def.n}: ${goalText(def)}`:`Level ${def.n} locked`;
  b.innerHTML=unlocked
   ?`<b>${def.boss?'👑':def.n%5===0?'★':''}${def.n}</b><small class="lvlStars">${starText(stars)}</small>`
   :`<b>🔒</b><small>${def.n}</small>`;
  if(unlocked)b.onclick=()=>{audio.init();audio.startMusic();startLevel(def.n);};
  grid.appendChild(b);});
 const next=grid.querySelector('.lvl.next');if(next)setTimeout(()=>next.scrollIntoView({block:'center'}),50);
}
function showLevels(){hideOverlays();renderLevelGrid();showOverlay('levels');adsOnScreen('levels');render();}

/* ---------------- win / fail / game over ---------------- */
function countFinish(){if(!finishCounted){finishCounted=true;noteRaceFinished();}}
function levelWin(){
 const stars=starsFor(curDef,score,linesCleared,movesLeft);
 const res=applyWin(progress,curDef,stars,score);progress=res.progress;
 const reward=coinReward(res.firstClear,stars);coins+=reward;save();
 audio.coin();setTimeout(()=>audio.clear(3),150);
 $('winTitle').textContent=curDef.n===TOTAL_LEVELS?'🏆 ALL LEVELS DONE!':'LEVEL '+curDef.n+' COMPLETE!';
 $('winStars').innerHTML=[1,2,3].map(i=>`<span class="winStar${i<=stars?' on':''}" style="animation-delay:${i*0.25}s">★</span>`).join('');
 $('winInfo').innerHTML=`Score <b>${score}</b> · Lines <b>${linesCleared}</b> · Moves left <b>${movesLeft}</b><br>+<b>${reward}</b> coins`;
 $('nextLevel').innerHTML=curDef.n===TOTAL_LEVELS?'<img src="/assets/icon-crown.webp">Levels':'<img src="/assets/icon-play.webp">Next Level '+(curDef.n+1);
 countFinish();showOverlay('win');render();}
function levelFail(reason){
 audio.over();countFinish();
 $('failInfo').innerHTML=`${reason}<br>Goal: <b>${goalText(curDef)}</b><br>Score <b>${score}</b> · Lines <b>${linesCleared}</b>`;
 $('failRevive').disabled=levelRevived;
 $('failRevive').innerHTML=levelRevived?'REVIVE USED':'<img src="/assets/icon-heart.webp">+5 MOVES — Watch Ad';
 showOverlay('fail');updateAdButtons();}
async function levelRevive(){if(levelRevived)return;
 if(!rewardedReady()){floater('Ad loading…');return;}
 if(await showRewarded(false)){levelRevived=true;movesLeft+=5;
  for(let r=N-3;r<N;r++)board[r].fill(0);
  if(isGameOver(board,pieces))pieces=[randomPiece(),randomPiece(),randomPiece()];
  $('fail').classList.add('hidden');syncScreenState();render();floater('❤️ +5 MOVES!');}}
function gameOver(){audio.over();noteRaceFinished();
 $('finalScore').textContent=score;$('finalBest').textContent=best;
 $('revive').disabled=revived;$('revive').innerHTML=revived?'REVIVE USED':'<img src="/assets/icon-heart.webp">REVIVE — Watch Ad';
 showOverlay('over');updateAdButtons();}
async function revive(){if(revived)return;
 if(!rewardedReady()){floater('Ad loading…');return;}
 if(await showRewarded(false)){revived=true;
  // clear a 3x3-ish space: remove bottom 3 rows so play can continue
  for(let r=N-3;r<N;r++)board[r].fill(0);
  if(isGameOver(board,pieces))pieces=[randomPiece(),randomPiece(),randomPiece()];
  $('over').classList.add('hidden');syncScreenState();render();floater('❤️ REVIVED!');}}
function updateAdButtons(){const r=rewardedReady();
 $('freeCoins').disabled=!r;$('freeCoins').innerHTML=r?'<img src="/assets/icon-gift.webp">FREE +100':'FREE COINS…';
 if(!$('over').classList.contains('hidden')&&!revived)$('revive').disabled=!r;
 if(!$('fail').classList.contains('hidden')&&!levelRevived)$('failRevive').disabled=!r;}
onAdsChange(updateAdButtons);

/* ---------------- buttons ---------------- */
$('freeCoins').onclick=async()=>{audio.init();if(await showRewarded(false)){coins+=100;save();render();audio.coin();floater('+100 COINS');}};
$('revive').onclick=revive;
$('failRevive').onclick=levelRevive;
$('again').onclick=async()=>{await maybeShowInterstitial();startEndless();};
$('newGame').onclick=()=>{audio.init();audio.startMusic();mode==='level'&&curDef?startLevel(curDef.n):startEndless();};
$('homeBtn').onclick=showMenu;
$('overHome').onclick=showMenu;
$('settingsHome').onclick=showMenu;
$('levelsBtn').onclick=showLevels;
$('menuLevels').onclick=()=>{audio.init();audio.startMusic();showLevels();};
$('levelsBack').onclick=showMenu;
$('winLevels').onclick=showLevels;
$('winHome').onclick=showMenu;
$('failHome').onclick=showMenu;
$('failLevels').onclick=showLevels;
$('nextLevel').onclick=async()=>{await maybeShowInterstitial();
 curDef.n<TOTAL_LEVELS?startLevel(curDef.n+1):showLevels();};
$('winReplay').onclick=async()=>{await maybeShowInterstitial();startLevel(curDef.n);};
$('failRetry').onclick=async()=>{await maybeShowInterstitial();startLevel(curDef.n);};
function syncSettings(){
 $('mute').classList.toggle('off',audio.muted);
 $('menuMute').classList.toggle('off',audio.muted);
 $('soundToggle').innerHTML='<span>Sound: '+(audio.muted?'OFF':'ON')+'</span>';
 $('musicToggle').innerHTML='<span>Music: '+(audio.musicMuted?'OFF':'ON')+'</span>';
 $('vibrationToggle').innerHTML='<span>Vibration: '+(vibration?'ON':'OFF')+'</span>';}
$('mute').onclick=()=>{audio.toggleMute();syncSettings();};
$('menuMute').onclick=()=>{audio.init();audio.toggleMute();syncSettings();};
$('settingsBtn').onclick=()=>{syncSettings();showOverlay('settings');};
$('menuSettings').onclick=()=>{syncSettings();showOverlay('settings');};
$('closeSettings').onclick=()=>{$('settings').classList.add('hidden');syncScreenState();};
$('soundToggle').onclick=()=>{audio.toggleMute();syncSettings();};
$('musicToggle').onclick=()=>{audio.init();audio.toggleMusic();syncSettings();};
$('vibrationToggle').onclick=()=>{vibration=!vibration;localStorage.setItem('bb-vibration',vibration?'1':'0');syncSettings();buzz(20);};
syncSettings();
$('playBtn').onclick=()=>{audio.init();audio.startMusic();
 // Resume an endless run in progress; otherwise start fresh
 if(mode==='endless'&&score>0&&!isGameOver(board,pieces)){hideOverlays();adsOnScreen('game');render();}
 else startEndless();};
$('menuFree').onclick=async()=>{audio.init();if(await showRewarded(false)){coins+=100;save();render();audio.coin();render();}};
addEventListener('pointerdown',()=>{audio.init();audio.startMusic();},{once:true});
startEndless();showMenu();
