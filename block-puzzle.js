(function(root){
const SHAPES=[
 [[0,0]], [[0,0],[1,0]], [[0,0],[0,1]], [[0,0],[1,0],[0,1]], [[0,0],[1,0],[2,0]], [[0,0],[0,1],[0,2]],
 [[0,0],[1,0],[2,0],[1,1]], [[0,0],[1,0],[0,1],[1,1]], [[0,0],[1,0],[2,0],[0,1],[1,1],[2,1]],
 [[0,0],[0,1],[0,2],[1,2]], [[1,0],[0,1],[1,1],[2,1]], [[0,0],[1,0],[1,1],[2,1]]
];
const clone=b=>b.map(r=>r.slice());
function empty(){return Array.from({length:10},()=>Array(10).fill(0))}
function canPlace(board,shape,x,y){return shape.every(([dx,dy])=>{const xx=x+dx,yy=y+dy;return xx>=0&&xx<10&&yy>=0&&yy<10&&!board[yy][xx]})}
function place(board,shape,x,y){if(!canPlace(board,shape,x,y))return null;const next=clone(board);shape.forEach(([dx,dy])=>next[y+dy][x+dx]=1);return next}
function clearLines(board){const rows=[],cols=[];for(let y=0;y<10;y++)if(board[y].every(Boolean))rows.push(y);for(let x=0;x<10;x++)if(board.every(r=>r[x]))cols.push(x);const next=clone(board);rows.forEach(y=>next[y].fill(0));cols.forEach(x=>{for(let y=0;y<10;y++)next[y][x]=0});return {board:next,rows:rows.length,cols:cols.length,cleared:rows.length+cols.length}}
function hasAnyMove(board,shapes){return shapes.some(s=>{for(let y=0;y<10;y++)for(let x=0;x<10;x++)if(canPlace(board,s,x,y))return true;return false})}
function randomPieces(){return Array.from({length:3},()=>SHAPES[Math.floor(Math.random()*SHAPES.length)])}
function mount(){
 const rootEl=document.getElementById('block-puzzle');if(!rootEl)return;
 let board=empty(),pieces=randomPieces(),selected=-1,score=0,lines=0,over=false;
 let best=0;try{best=Number(localStorage.getItem('blockParadiseBest')||0)}catch{}
 const esc=s=>String(s);
 function render(){
  rootEl.innerHTML='<div class="bp-head"><div><p class="bp-kicker">WONDERFOLIO ARCADE · NEW GAME</p><h2>Block Puzzle Paradise</h2><p>Place blocks, clear full rows and columns, and beat your best score.</p></div><button id="bp-home" class="bp-quiet">← All games</button></div><div class="bp-stats"><div><b>'+score+'</b><span>Score</span></div><div><b>'+best+'</b><span>Best</span></div><div><b>'+lines+'</b><span>Lines cleared</span></div></div><div class="bp-layout"><div class="bp-board" role="grid" aria-label="10 by 10 block puzzle board">'+board.map((row,y)=>row.map((v,x)=>'<button class="bp-cell'+(v?' filled':'')+'" data-x="'+x+'" data-y="'+y+'" aria-label="Row '+(y+1)+', column '+(x+1)+(v?', filled':', empty')+'"></button>').join('')).join('')+'</div><aside class="bp-side"><h3>Choose a block</h3><p class="bp-help">Select a shape, then tap an empty board cell to place its top-left corner.</p><div class="bp-pieces">'+pieces.map((s,i)=>'<button class="bp-piece'+(selected===i?' chosen':'')+'" data-piece="'+i+'" '+(!s?'disabled':'')+' aria-label="Select block '+(i+1)+'">'+mini(s)+'</button>').join('')+'</div><p id="bp-message" class="bp-message" role="status">'+(over?'No more moves. Start a new round!':selected<0?'Pick one of the three blocks to begin.':'Now tap a position on the board.')+'</p><button id="bp-new" class="bp-primary">New game</button></aside></div><p class="bp-rules">Complete a full row or column to clear it. Clear multiple lines at once for a bigger bonus.</p>';
  rootEl.querySelector('#bp-home').onclick=()=>{rootEl.hidden=true;document.getElementById('home').hidden=false;window.scrollTo({top:0,behavior:'smooth'})};
  rootEl.querySelector('#bp-new').onclick=reset;
  rootEl.querySelectorAll('[data-piece]').forEach(b=>b.onclick=()=>{selected=Number(b.dataset.piece);render()});
  rootEl.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>attempt(Number(b.dataset.x),Number(b.dataset.y)));
 }
 function mini(shape){const w=Math.max(...shape.map(p=>p[0]))+1,h=Math.max(...shape.map(p=>p[1]))+1;let out='<span class="bp-mini" style="--w:'+w+';--h:'+h+'">';for(let y=0;y<h;y++)for(let x=0;x<w;x++)out+='<i class="'+(shape.some(p=>p[0]===x&&p[1]===y)?'on':'')+'"></i>';return out+'</span>'}
 function attempt(x,y){
  if(over||selected<0||!pieces[selected])return;
  const shape=pieces[selected];if(!canPlace(board,shape,x,y)){const msg=rootEl.querySelector('#bp-message');if(msg)msg.textContent='That block does not fit there. Try another spot.';return}
  board=place(board,shape,x,y);score+=shape.length*10;pieces[selected]=null;selected=-1;
  const result=clearLines(board);board=result.board;if(result.cleared){lines+=result.cleared;score+=result.cleared*100+(result.cleared>1?(result.cleared-1)*50:0)}
  if(pieces.every(p=>!p))pieces=randomPieces();
  if(!hasAnyMove(board,pieces.filter(Boolean)))over=true;
  if(score>best){best=score;try{localStorage.setItem('blockParadiseBest',String(best))}catch{}}
  render();
 }
 function reset(){board=empty();pieces=randomPieces();selected=-1;score=0;lines=0;over=false;render()}
 rootEl.hidden=false;document.getElementById('home').hidden=true;reset();rootEl.scrollIntoView({behavior:'smooth'});
}
const api={SHAPES,empty,canPlace,place,clearLines,hasAnyMove,mount};
if(typeof module!=='undefined')module.exports=api;root.BlockPuzzle=api;
})(typeof globalThis!=='undefined'?globalThis:this);
