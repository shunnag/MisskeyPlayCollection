import { performance } from 'node:perf_hooks';
import { open } from './host.mjs';
import { lineOfPlay, movesFor } from './reference.mjs';

const start = performance.now();
const host = await open({});
console.log('起動 ms', Math.round(performance.now() - start));
const line = lineOfPlay(20261202);
const levels = host.state('levels');
for (const [empty, indexes] of [[40, [0, 1, 2, 3, 4]], [8, [4]], [6, [4]]]) {
  const { board, side } = line.find(s => s.board.filter(x => !x).length === empty);
  const pos = await host.call('position', board);
  const moves = movesFor(board, side).map(m => m.sq);
  for (const i of indexes) {
    const result = await host.call('choose', pos, side, moves, levels[i], host.state('session'));
    console.log({ empty, level: i + 1, ...result });
  }
}
