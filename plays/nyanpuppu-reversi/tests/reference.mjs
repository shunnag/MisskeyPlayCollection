// Independent row/column rules and exhaustive minimax for small endgame oracles.
export function initialBoard() {
  const board = Array(64).fill(0);
  board[27] = board[36] = -1;
  board[28] = board[35] = 1;
  return board;
}

export function movesFor(board, side) {
  const moves = [];
  for (let sq = 0; sq < 64; sq++) {
    if (board[sq]) continue;
    const flips = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        let x = sq % 8 + dx, y = (sq >> 3) + dy;
        const ray = [];
        while (x >= 0 && x < 8 && y >= 0 && y < 8) {
          const i = y * 8 + x;
          if (board[i] !== -side) {
            if (board[i] === side) flips.push(...ray);
            break;
          }
          ray.push(i);
          x += dx;
          y += dy;
        }
      }
    }
    if (flips.length) moves.push({ sq, flips });
  }
  return moves;
}

export function apply(board, side, move) {
  const child = board.slice();
  for (const i of [move.sq, ...move.flips]) child[i] = side;
  return child;
}

export function solve(board, side, passed = false) {
  const moves = movesFor(board, side);
  if (moves.length) return Math.max(...moves.map(m => -solve(apply(board, side, m), -side)));
  return passed ? board.reduce((a, b) => a + b, 0) * side : -solve(board, -side, true);
}

export function lineOfPlay(seed) {
  let board = initialBoard(), side = 1, passed = false;
  const states = [];
  for (;;) {
    states.push({ board, side });
    const moves = movesFor(board, side);
    if (moves.length) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      board = apply(board, side, moves[Math.floor((seed / 2 ** 32) * moves.length)]);
    } else if (passed) break;
    passed = !moves.length;
    side = -side;
  }
  return states;
}
