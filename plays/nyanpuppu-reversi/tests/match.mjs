// Play the same off-book opening twice, swapping the CPU's color.
// The reference opponent looks one turn ahead for corners and reply mobility.
import { open } from './host.mjs';
import { apply, lineOfPlay, movesFor } from './reference.mjs';

const cpu = process.argv[2] === 'white' ? -1 : 1;
const h = await open({});
const opening = lineOfPlay(20261202)[12];
let { board, side } = opening, passed = false;
const plies = [];
function baseline(moves) {
  const ranked = moves.map(m => {
    const other = movesFor(apply(board, side, m), -side);
    const corner = i => [0, 7, 56, 63].includes(i);
    const value = 100 * Number(corner(m.sq)) - 80 * other.filter(n => corner(n.sq)).length
      - 6 * other.length + m.flips.length;
    return { m, value };
  });
  return ranked.sort((a, b) => b.value - a.value || a.m.sq - b.m.sq)[0].m;
}
while (true) {
  const moves = movesFor(board, side);
  if (!moves.length) {
    if (passed) break;
    passed = true;
  } else {
    let m;
    if (side === cpu) {
      const pos = await h.call('position', board);
      const r = await h.call('choose', pos, side, moves.map(x => x.sq), h.state('levels')[4], h.state('session'));
      m = moves.find(x => x.sq === r.sq);
      plies.push({ sq: r.sq, depth: r.depth, exact: r.exact, ms: r.ms });
    } else m = baseline(moves);
    board = apply(board, side, m);
    passed = false;
  }
  side = -side;
}
console.log(JSON.stringify({ cpu, black: board.filter(x => x === 1).length, white: board.filter(x => x === -1).length, plies }));
