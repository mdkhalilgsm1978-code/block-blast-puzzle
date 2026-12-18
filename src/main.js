import {N,COLORS,emptyBoard,canPlace,place,clearLines,scoreFor,randomPiece,isGameOver,anyPlacement} from './logic.js';
import {TOTAL_LEVELS,PROGRESS_KEY,LEVELS,levelDef,goalText,goalMet,goalProgress,starsFor,coinReward,levelBoard,freshProgress,sanitizeProgress,isUnlocked,totalStars,applyWin} from './levels.js';
import {audio} from './audio.js';
import {initAds,adsOnScreen,showRewarded,rewardedReady,onAdsChange,noteRaceFinished,maybeShowInterstitial} from './ads.js';

import('@capacitor/status-bar').then(({StatusBar,Style})=>{StatusBar.setOverlaysWebView({overlay:false});StatusBar.setStyle({style:Style.Dark});StatusBar.setBackgroundColor({color:'#24135f'});}).catch(()=>{});
initAds(); // startup init — Sheru lesson: must be in startup path
adsOnScreen('menu');
document.addEventListener('visibilitychange',()=>document.hidden?audio.silence('hidden'):audio.unsilence('hidden'));
addEventListener('pagehide',()=>audio.silence('hidden'));
addEventListener('blur',()=>audio.silence('hidden'));
addEventListener('focus',()=>audio.unsilence('hidden'));

const $=id=>document.getElementById(id);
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
  $('goalText').textContent=goalText(curDef);
  $('movesLeft').textContent=movesLeft+' moves';
  $('movesLeft').classList.toggle('low',movesLeft<=5);
  $('goalFill').style.width=Math.round(goalProgress(curDef,score,linesCleared)*100)+'%';
  $('goalScore').textContent=curDef.targetScore?`Score ${Math.min(score,curDef.targetScore)}/${curDef.targetScore}`:'';
  $('goalLines').textContent=curDef.targetLines?`Lines ${Math.min(linesCleared,curDef.targetLines)}/${curDef.targetLines}`:'';
 }
 $('newGameLabel').textContent=inLevel?'Restart':'New Game';
 $('menuProgress').textContent=`★ ${totalStars(progress)}/150 · Level ${progress.unlocked}`;
 trayEl.innerHTML='';
 pieces.forEach((p,i)=>{const slot=document.createElement('div');slot.className='slot';
  if(p){slot.appendChild(pieceEl(p,i));} trayEl.appendChild(slot);});
 updateAdButtons();
}
function pieceEl(p,idx,cell=26){
 const rows=Math.max(...p.shape.map(s=>s[0]))+1,cols=Math.max(...p.shape.map(s=>s[1]))+1;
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
function startDrag(e,idx){audio.init();audio.startMusic();const p=pieces[idx];if(!p)return;
 const cs=boardCellSize()-4;
 drag={idx,p,cs};
 ghost.innerHTML='';ghost.appendChild(pieceEl(p,null,cs));ghost.style.display='block';
 moveDrag(e);addEventListener('pointermove',moveDrag);addEventListener('pointerup',endDrag,{once:true});
 e.preventDefault();}
function dragAnchor(e){ // piece lifted above finger
 const cols=Math.max(...drag.p.shape.map(s=>s[1]))+1,rows=Math.max(...drag.p.shape.map(s=>s[0]))+1;
 const x=e.clientX-cols*drag.cs/2,y=e.clientY-rows*drag.cs-70;
 return{x,y};}
function moveDrag(e){if(!drag)return;const{x,y}=dragAnchor(e);
 ghost.style.left=x+'px';ghost.style.top=y+'px';
 clearPreview();
 const{r,c}=cellAt(x+drag.cs/2,y+drag.cs/2);drag.r=r;drag.c=c;
 const ok=canPlace(board,drag.p.shape,r,c);
 drag.p.shape.forEach(([dr,dc])=>{const R=r+dr,C=c+dc;
  if(R>=0&&R<N&&C>=0&&C<N)cells[R*N+C].classList.add(ok?'preview':'bad');});}
function clearPreview(){cells.forEach(el=>el.classList.remove('preview','bad'));}
function endDrag(){removeEventListener('pointermove',moveDrag);ghost.style.display='none';clearPreview();
 if(!drag)return;const{idx,p,r,c}=drag;drag=null;
 if(!canPlace(board,p.shape,r,c)){render();return;}
 board=place(board,p.shape,r,c,p.color);pieces[idx]=null;audio.place();
 const res=clearLines(board);board=res.board;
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
 }else if(isGameOver(board,pieces))gameOver();}
function floater(t){const f=document.createElement('div');f.className='floater';f.textContent=t;$('floaters').appendChild(f);setTimeout(()=>f.remove(),1000);}

/* ---------------- screens / modes ---------------- */
function hideOverlays(){['over','win','fail','levels','menu','settings'].forEach(id=>$(id).classList.add('hidden'));}
function showMenu(){hideOverlays();$('menu').classList.remove('hidden');adsOnScreen('menu');render();}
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
  b.className='lvl'+(unlocked?'':' locked')+(def.boss?' boss':'')+(def.n===progress.unlocked&&!stars?' next':'');
  b.disabled=!unlocked;
  b.title=unlocked?`Level ${def.n}: ${goalText(def)}`:`Level ${def.n} locked`;
  b.innerHTML=unlocked
   ?`<b>${def.boss?'👑':''}${def.n}</b><small class="lvlStars">${starText(stars)}</small>`
   :`<b>🔒</b><small>${def.n}</small>`;
  if(unlocked)b.onclick=()=>{audio.init();audio.startMusic();startLevel(def.n);};
  grid.appendChild(b);});
 const next=grid.querySelector('.lvl.next');if(next)setTimeout(()=>next.scrollIntoView({block:'center'}),50);
}
function showLevels(){hideOverlays();renderLevelGrid();$('levels').classList.remove('hidden');adsOnScreen('levels');render();}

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
 countFinish();$('win').classList.remove('hidden');render();}
function levelFail(reason){
 audio.over();countFinish();
 $('failInfo').innerHTML=`${reason}<br>Goal: <b>${goalText(curDef)}</b><br>Score <b>${score}</b> · Lines <b>${linesCleared}</b>`;
 $('failRevive').disabled=levelRevived;
 $('failRevive').innerHTML=levelRevived?'REVIVE USED':'<img src="/assets/icon-heart.webp">+5 MOVES — Watch Ad';
 $('fail').classList.remove('hidden');updateAdButtons();}
async function levelRevive(){if(levelRevived)return;
 if(!rewardedReady()){floater('Ad loading…');return;}
 if(await showRewarded(false)){levelRevived=true;movesLeft+=5;
  for(let r=N-3;r<N;r++)board[r].fill(0);
  if(isGameOver(board,pieces))pieces=[randomPiece(),randomPiece(),randomPiece()];
  $('fail').classList.add('hidden');render();floater('❤️ +5 MOVES!');}}
function gameOver(){audio.over();noteRaceFinished();
 $('finalScore').textContent=score;$('finalBest').textContent=best;
 $('revive').disabled=revived;$('revive').innerHTML=revived?'REVIVE USED':'<img src="/assets/icon-heart.webp">REVIVE — Watch Ad';
 $('over').classList.remove('hidden');updateAdButtons();}
async function revive(){if(revived)return;
 if(!rewardedReady()){floater('Ad loading…');return;}
 if(await showRewarded(false)){revived=true;
  // clear a 3x3-ish space: remove bottom 3 rows so play can continue
  for(let r=N-3;r<N;r++)board[r].fill(0);
  if(isGameOver(board,pieces))pieces=[randomPiece(),randomPiece(),randomPiece()];
  $('over').classList.add('hidden');render();floater('❤️ REVIVED!');}}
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
$('failLevels').onclick=showLevels;
$('nextLevel').onclick=async()=>{await maybeShowInterstitial();
 curDef.n<TOTAL_LEVELS?startLevel(curDef.n+1):showLevels();};
$('winReplay').onclick=async()=>{await maybeShowInterstitial();startLevel(curDef.n);};
$('failRetry').onclick=async()=>{await maybeShowInterstitial();startLevel(curDef.n);};
function syncMute(){$('mute').classList.toggle('off',audio.muted);$('soundToggle').textContent='Sound: '+(audio.muted?'OFF':'ON');}
$('mute').onclick=()=>{audio.toggleMute();syncMute();};syncMute();
$('settingsBtn').onclick=()=>$('settings').classList.remove('hidden');
$('closeSettings').onclick=()=>$('settings').classList.add('hidden');
$('soundToggle').onclick=()=>{audio.toggleMute();syncMute();};
$('playBtn').onclick=()=>{audio.init();audio.startMusic();
 // Resume an endless run in progress; otherwise start fresh
 if(mode==='endless'&&score>0&&!isGameOver(board,pieces)){hideOverlays();adsOnScreen('game');render();}
 else startEndless();};
$('menuFree').onclick=async()=>{audio.init();if(await showRewarded(false)){coins+=100;save();render();audio.coin();render();}};
addEventListener('pointerdown',()=>{audio.init();audio.startMusic();},{once:true});
startEndless();showMenu();
