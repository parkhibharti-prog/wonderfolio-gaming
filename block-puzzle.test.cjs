const assert=require('node:assert/strict');const B=require('./block-puzzle.js');
let b=B.empty();assert.equal(b.length,10);assert(b.every(r=>r.length===10&&r.every(v=>v===0)));
const line=[[0,0],[1,0],[2,0]];assert(B.canPlace(b,line,0,0));b=B.place(b,line,0,0);assert.equal(b[0][0],1);assert.equal(b[0][2],1);assert.equal(B.canPlace(b,line,0,0),false);
b=B.empty();for(let x=0;x<10;x++)b[0][x]=1;for(let y=0;y<10;y++)b[y][9]=1;
const cleared=B.clearLines(b);assert.equal(cleared.rows,1);assert.equal(cleared.cols,1);assert.equal(cleared.cleared,2);assert(cleared.board.every(r=>r.every(v=>v===0)));
assert(B.hasAnyMove(B.empty(),[line]));const full=Array.from({length:10},()=>Array(10).fill(1));assert.equal(B.hasAnyMove(full,[line]),false);
for(const s of B.SHAPES){assert(s.length>0);assert(B.canPlace(B.empty(),s,0,0));}
console.log('PASS: block puzzle placement, boundaries, row/column clearing, move detection and shape checks');
