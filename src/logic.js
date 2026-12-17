// Pure Block Blast logic (testable in Node)
export const N=8;
export const SHAPES=[
 [[0,0]],[[0,0],[0,1]],[[0,0],[1,0]],[[0,0],[0,1],[0,2]],[[0,0],[1,0],[2,0]],
 [[0,0],[0,1],[0,2],[0,3]],[[0,0],[1,0],[2,0],[3,0]],[[0,0],[0,1],[0,2],[0,3],[0,4]],[[0,0],[1,0],[2,0],[3,0],[4,0]],
 [[0,0],[0,1],[1,0],[1,1]],[[0,0],[0,1],[0,2],[1,0],[1,1],[1,2]],[[0,0],[0,1],[1,0],[1,1],[2,0],[2,1]],
 [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]],
 [[0,0],[1,0],[1,1]],[[0,1],[1,0],[1,1]],[[0,0],[0,1],[1,1]],[[0,0],[0,1],[1,0]],
 [[0,0],[1,0],[2,0],[2,1]],[[0,0],[0,1],[0,2],[1,0]],[[0,0],[1,0],[1,1],[1,2]],[[0,2],[1,0],[1,1],[1,2]],
 [[0,1],[1,0],[1,1],[1,2]],[[0,0],[0,1],[0,2],[1,1]],[[0,0],[1,0],[1,1],[2,0]],[[0,1],[1,0],[1,1],[2,1]],
 [[0,0],[0,1],[1,1],[1,2]],[[0,1],[0,2],[1,0],[1,1]],[[0,0],[1,0],[1,1],[2,1]],[[0,1],[1,0],[1,1],[2,0]],
];
export const COLORS=['#ff5d73','#ffb340','#3ddc84','#38b6ff','#a06bff','#ff7ac8','#ffe14d','#2ee6c8'];
export function emptyBoard(){return Array.from({length:N},()=>Array(N).fill(0));}
export function canPlace(b,shape,r,c){return shape.every(([dr,dc])=>{const R=r+dr,C=c+dc;return R>=0&&R<N&&C>=0&&C<N&&!b[R][C];});}
export function anyPlacement(b,shape){for(let r=0;r<N;r++)for(let c=0;c<N;c++)if(canPlace(b,shape,r,c))return true;return false;}
export function place(b,shape,r,c,color){const nb=b.map(row=>row.slice());shape.forEach(([dr,dc])=>nb[r+dr][c+dc]=color);return nb;}
export function clearLines(b){const rows=[],cols=[];
 for(let r=0;r<N;r++)if(b[r].every(v=>v))rows.push(r);
 for(let c=0;c<N;c++)if(b.every(row=>row[c]))cols.push(c);
 const nb=b.map(row=>row.slice());rows.forEach(r=>nb[r].fill(0));cols.forEach(c=>nb.forEach(row=>row[c]=0));
 return{board:nb,lines:rows.length+cols.length,rows,cols};}
export function scoreFor(cells,lines,combo){let s=cells;if(lines)s+=lines*10+(lines>1?(lines-1)*20:0)+combo*10;return s;}
export function randomPiece(rng=Math.random){const shape=SHAPES[Math.floor(rng()*SHAPES.length)];return{shape,color:1+Math.floor(rng()*COLORS.length)};}
export function isGameOver(b,pieces){return pieces.filter(Boolean).every(p=>!anyPlacement(b,p.shape));}
