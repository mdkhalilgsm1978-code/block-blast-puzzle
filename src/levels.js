// Pure level definitions + progression (testable in Node, no DOM/localStorage here)
import {N,emptyBoard} from './logic.js';

export const TOTAL_LEVELS=50;
export const PROGRESS_KEY='bb-levels-v1';

// Deterministic RNG so every install sees the same 50 levels / prefilled boards
function mulberry(seed){let a=seed>>>0;return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

const round10=v=>Math.round(v/10)*10;

/**
 * Level shape:
 *  n            1..50
 *  type         'score' | 'lines' | 'both'  (rotates every level)
 *  targetScore  0 when not a goal
 *  targetLines  0 when not a goal (rows+columns blasted)
 *  moves        placements allowed
 *  prefillRows  partially-filled rows seeded at the bottom (0 early, up to 3 late)
 *  boss         every 10th level: bigger goal, extra moves
 * Targets calibrated from greedy-play simulation of logic.js scoring
 * (~220 pts / 6 lines in 20 moves, ~350 / 10 in 40), so early levels are
 * comfortably winnable and level 50 needs genuinely good play.
 */
export function levelDef(n){
  n=Math.max(1,Math.min(TOTAL_LEVELS,Math.floor(n)||1));
  const tier=Math.floor((n-1)/10);              // 0..4
  const boss=n%10===0;
  const type=n%3===1?'score':n%3===2?'lines':'both';
  let targetScore=round10(100+(n-1)*4);         // 100 .. 300
  let targetLines=3+Math.floor((n-1)/8);        // 3 .. 9
  if(type==='both'){targetScore=round10(targetScore*0.75);targetLines=Math.max(2,targetLines-2);}
  if(type==='score')targetLines=0;
  if(type==='lines')targetScore=0;
  const moves=22+tier*3+(boss?5:0);             // 22 .. 39
  const prefillRows=n<=10?0:Math.min(3,Math.floor((n-1)/15)); // prefill clogs the board, keep it gentle
  return{n,type,targetScore,targetLines,moves,prefillRows,boss};
}
export const LEVELS=Array.from({length:TOTAL_LEVELS},(_,i)=>levelDef(i+1));

export function goalText(def){
  const parts=[];
  if(def.targetScore)parts.push(`Score ${def.targetScore}`);
  if(def.targetLines)parts.push(`Blast ${def.targetLines} lines`);
  return parts.join(' + ')+` in ${def.moves} moves`;
}
export function goalMet(def,score,lines){
  return (!def.targetScore||score>=def.targetScore)&&(!def.targetLines||lines>=def.targetLines);
}
// 0..1 progress toward the goal (for the progress bar); 'both' = the slower half
export function goalProgress(def,score,lines){
  const ratios=[];
  if(def.targetScore)ratios.push(score/def.targetScore);
  if(def.targetLines)ratios.push(lines/def.targetLines);
  return ratios.length?Math.min(1,Math.min(...ratios)):1;
}
// Win as soon as the goal is met; stars reward finishing with moves to spare.
export function starsFor(def,score,lines,movesLeft){
  if(!goalMet(def,score,lines))return 0;
  const spare=def.moves?movesLeft/def.moves:0;
  return spare>=0.35?3:spare>=0.15?2:1;
}
export function coinReward(firstClear,stars){return firstClear?30+stars*10:10;}

// Seeded starting board: prefillRows partial rows at the bottom, each with
// 2-4 gaps so early line blasts are set up but nothing starts complete.
export function levelBoard(def){
  const board=emptyBoard();
  const rng=mulberry(1000+def.n*97);
  for(let i=0;i<def.prefillRows;i++){
    const r=N-1-i,gaps=2+Math.floor(rng()*3),gapCols=new Set();
    while(gapCols.size<gaps)gapCols.add(Math.floor(rng()*N));
    for(let c=0;c<N;c++)if(!gapCols.has(c))board[r][c]=1+Math.floor(rng()*8);
  }
  return board;
}

/* ---------------- progression (saved by caller to localStorage) ---------------- */
export function freshProgress(){return{unlocked:1,stars:{},best:{}};}
export function sanitizeProgress(raw){
  const p=freshProgress();
  if(!raw||typeof raw!=='object')return p;
  p.unlocked=Math.max(1,Math.min(TOTAL_LEVELS,Math.floor(raw.unlocked)||1));
  for(const src of['stars','best']){
    if(raw[src]&&typeof raw[src]==='object')
      for(const[k,v]of Object.entries(raw[src])){
        const n=+k;if(n>=1&&n<=TOTAL_LEVELS&&Number.isFinite(+v))
          p[src][n]=src==='stars'?Math.max(0,Math.min(3,Math.floor(+v))):Math.max(0,Math.floor(+v));
      }
  }
  // Never lock a level the player has already earned stars on
  for(const k of Object.keys(p.stars))if(p.stars[k]>0)p.unlocked=Math.max(p.unlocked,Math.min(TOTAL_LEVELS,+k+1));
  return p;
}
export function isUnlocked(progress,n){return n>=1&&n<=TOTAL_LEVELS&&n<=progress.unlocked;}
export function totalStars(progress){return Object.values(progress.stars).reduce((a,b)=>a+b,0);}
// Returns {progress, firstClear}; input progress is not mutated.
export function applyWin(progress,def,stars,score){
  const p=sanitizeProgress(JSON.parse(JSON.stringify(progress||freshProgress())));
  const firstClear=!(p.stars[def.n]>0);
  p.stars[def.n]=Math.max(p.stars[def.n]||0,stars);
  p.best[def.n]=Math.max(p.best[def.n]||0,score);
  p.unlocked=Math.max(p.unlocked,Math.min(TOTAL_LEVELS,def.n+1));
  return{progress:p,firstClear};
}
