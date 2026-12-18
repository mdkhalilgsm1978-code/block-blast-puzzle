import {N,COLORS,emptyBoard,canPlace,place,clearLines,scoreFor,randomPiece,isGameOver,anyPlacement} from './logic.js';
import {audio} from './audio.js';
import {initAds,adsOnScreen,showRewarded,rewardedReady,onAdsChange,noteRaceFinished,maybeShowInterstitial} from './ads.js';

initAds(); // startup init — Sheru lesson: must be in startup path
adsOnScreen('game');
document.addEventListener('visibilitychange',()=>document.hidden?audio.silence('hidden'):audio.unsilence('hidden'));
addEventListener('pagehide',()=>audio.silence('hidden'));
addEventListener('blur',()=>audio.silence('hidden'));
addEventListener('focus',()=>audio.unsilence('hidden'));

const $=id=>document.getElementById(id);
let board=emptyBoard(),pieces=[],score=0,combo=0,revived=false,games=0;
let best=+localStorage.getItem('bb-best')||0,coins=+localStorage.getItem('bb-coins')||0;
const boardEl=$('board'),trayEl=$('tray'),ghost=$('dragGhost');
const cells=[];
for(let i=0;i<N*N;i++){const d=document.createElement('div');d.className='cell';boardEl.appendChild(d);cells.push(d);}

function save(){localStorage.setItem('bb-best',best);localStorage.setItem('bb-coins',coins);}
function render(){
 board.forEach((row,r)=>row.forEach((v,c)=>{const el=cells[r*N+c];el.className='cell'+(v?' filled':'');el.style.background=v?COLORS[v-1]:'';}));
 $('score').textContent=score;$('best').textContent=best;$('coins').textContent=coins;
 $('combo').textContent=combo>1?`🔥 COMBO x${combo}`:'';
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
 combo=res.lines?combo+1:0;
 const gained=scoreFor(p.shape.length,res.lines,combo);score+=gained;
 if(res.lines){audio.clear(res.lines);floater(`+${gained}${res.lines>1?' 💥x'+res.lines:''}`);}
 if(score>best)best=score;
 if(pieces.every(x=>!x))pieces=[randomPiece(),randomPiece(),randomPiece()];
 save();render();
 if(isGameOver(board,pieces))gameOver();}
function floater(t){const f=document.createElement('div');f.className='floater';f.textContent=t;$('floaters').appendChild(f);setTimeout(()=>f.remove(),1000);}
function newGame(){board=emptyBoard();score=0;combo=0;revived=false;
 pieces=[randomPiece(),randomPiece(),randomPiece()];
 $('over').classList.add('hidden');render();}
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
 if(!$('over').classList.contains('hidden')&&!revived)$('revive').disabled=!r;}
onAdsChange(updateAdButtons);
$('freeCoins').onclick=async()=>{audio.init();if(await showRewarded(false)){coins+=100;save();render();audio.coin();floater('+100 COINS');}};
$('revive').onclick=revive;
$('again').onclick=async()=>{await maybeShowInterstitial();newGame();};
$('newGame').onclick=()=>{audio.init();audio.startMusic();newGame();};
function syncMute(){$('mute').classList.toggle('off',audio.muted);$('soundToggle').textContent='Sound: '+(audio.muted?'OFF':'ON');}
$('mute').onclick=()=>{audio.toggleMute();syncMute();};syncMute();
$('settingsBtn').onclick=()=>$('settings').classList.remove('hidden');
$('closeSettings').onclick=()=>$('settings').classList.add('hidden');
$('soundToggle').onclick=()=>{audio.toggleMute();syncMute();};
$('playBtn').onclick=()=>{audio.init();audio.startMusic();$('menu').classList.add('hidden');};
$('menuFree').onclick=async()=>{audio.init();if(await showRewarded(false)){coins+=100;save();render();audio.coin();}};
addEventListener('pointerdown',()=>{audio.init();audio.startMusic();},{once:true});
newGame();
