import test from 'node:test';
import assert from 'node:assert/strict';
import { utils, values } from '@syuilo/aiscript';
import { open, source } from './host.mjs';
import { lineTables } from '../tools/line-tables.mjs';
import { initialBoard, movesFor, apply, solve, lineOfPlay } from './reference.mjs';

const sorted = arr => [...arr].sort((a, b) => a - b);
const empties = board => board.filter(x => !x).length;
const margin = board => board.reduce((a, b) => a + b, 0);
const N = values.NUM;

test('すべての直線表・序盤譜の全着手とPlayの文字数制限', async () => {
  const h = await open();
  assert(source.length <= 65536);
  for (const [name, str] of Object.entries(lineTables())) {
    assert.deepEqual(h.state(name), [...str].map(c => c.charCodeAt(0)));
  }
  const entries = h.state('openingBook').split('/').slice(1);
  assert.equal(entries.length, 1197);
  assert.equal(new Set(entries.map(s => s.slice(0, 8))).size, entries.length);
  for (const entry of entries) {
    const board = [];
    for (const c of entry.slice(0, 8)) {
      let digits = c.charCodeAt(0) - 16700 + 3280;
      for (let i = 0; i < 8; i++) { board.push(digits % 3 - 1); digits = Math.floor(digits / 3); }
    }
    const side = empties(board) % 2 ? -1 : 1;
    assert(movesFor(board, side).some(m => m.sq === entry.charCodeAt(8) - 9312));
  }
});

test('独立した座標走査と16対局の全局面で両色の合法手・反転・差分更新が一致', async () => {
  const { vm } = await open();
  const run = (name, ...args) => vm.execFnSync(vm.scope.get(name), args);
  for (let seed = 1; seed <= 16; seed++) {
    for (const { board, side } of lineOfPlay(seed)) {
      const pos = run('position', utils.jsToVal(board));
      for (const turn of [side, -side]) {
        const moves = movesFor(board, turn);
        assert.deepEqual(sorted(utils.valToJs(run('legal', pos, N(turn)))), moves.map(m => m.sq));
        assert.equal(utils.valToJs(run('canMove', pos, N(turn))), !!moves.length);
        if (!moves.length) continue;
        const m = moves[(seed + empties(board)) % moves.length];
        assert.deepEqual(sorted(utils.valToJs(run('flips', pos.value.get('cells'), N(turn), N(m.sq)))), sorted(m.flips));
        const child = run('placed', pos, N(turn), N(m.sq));
        const expected = run('position', utils.jsToVal(apply(board, turn, m)));
        assert.deepEqual(utils.valToJs(child), utils.valToJs(expected));
      }
    }
  }
});

test('4通りの初手の対称性、下位レベルの自力読み、譜外の局面', async () => {
  const h = await open();
  const levels = h.state('levels');
  const mappedReplies = [];
  for (const m of movesFor(initialBoard(), 1)) {
    const b = apply(initialBoard(), 1, m), pos = await h.call('position', b);
    const legal = movesFor(b, -1).map(x => x.sq);
    const r = await h.call('choose', pos, -1, legal, levels[4], h.state('session'));
    assert.equal(r.book, true);
    assert(legal.includes(r.sq));
    const symmetry = h.state('symmetries').find(t => t[m.sq] === 19);
    mappedReplies.push(symmetry[r.sq]);
    const weak = await h.call('choose', pos, -1, legal, levels[0], h.state('session'));
    assert.equal(weak.depth, 1);
    assert(!weak.book);
  }
  assert.equal(new Set(mappedReplies).size, 1);
  const late = lineOfPlay(10)[12];
  assert.equal(await h.call('openingMove', await h.call('position', late.board), late.side,
    movesFor(late.board, late.side).map(x => x.sq)), null);
});

test('深さ3の全幅minimaxとαβ探索の評価値・最善手が一致', async () => {
  const h = await open();
  const run = (name, ...args) => h.vm.execFnSync(h.vm.scope.get(name), args);
  function minimax(board, side, depth, passed) {
    const moves = movesFor(board, side);
    if (!moves.length) {
      if (!passed) return -minimax(board, -side, depth, true);
      const score = side * margin(board);
      return score + Math.sign(score) * 10000;
    }
    if (depth === 0) return side * run('estimate', run('position', utils.jsToVal(board))).value;
    return Math.max(...moves.map(m => -minimax(apply(board, side, m), -side, depth - 1, false)));
  }
  for (const [seed, ply] of [[8, 5], [19, 29], [537, 45]]) {
    const { board, side } = lineOfPlay(seed)[ply], moves = movesFor(board, side);
    const scores = moves.map(m => -minimax(apply(board, side, m), -side, 2, false));
    const r = await h.call('choose', await h.call('position', board), side, moves.map(m => m.sq),
      { depth: 3, ending: 0, ms: 30000 }, h.state('session'));
    assert.equal(r.depth, 3);
    assert.equal(r.score, Math.max(...scores));
    assert.equal(scores[moves.findIndex(m => m.sq === r.sq)], r.score);
  }
});

test('終盤24問の最善手と最終石差を独立した全探索と突き合わせる', async t => {
  const h = await open(process.env.SUMIRE_REALTIME === '1' ? {} : { irqRate: 0 });
  let weakOptimal = 0, greedyOptimal = 0, checked = 0;
  for (let seed = 1; checked < 24; seed++) {
    const { board, side } = lineOfPlay(seed).find(s => empties(s.board) === 6);
    const moves = movesFor(board, side);
    if (moves.length < 2) continue;
    const scores = moves.map(m => -solve(apply(board, side, m), -side));
    const best = Math.max(...scores);
    const greedy = moves.reduce((a, b) => a.flips.length >= b.flips.length ? a : b);
    if (scores[moves.indexOf(greedy)] === best) greedyOptimal++;
    const pos = await h.call('position', board);
    const args = [pos, side, moves.map(m => m.sq)];
    for (const index of [0, 4]) {
      const r = await h.call('choose', ...args, h.state('levels')[index], h.state('session'));
      const value = scores[moves.findIndex(m => m.sq === r.sq)];
      if (index === 0) { weakOptimal += Number(value === best); continue; }
      assert(r.exact);
      assert(r.score === best);
      assert(value === best);
      assert.equal(r.depth, 6);
    }
    checked++;
  }
  t.diagnostic(`最善手を選んだ局面数 / 24　最多反転 ${greedyOptimal}、Lv.1 ${weakOptimal}、Lv.5 ${checked}`);
});

test('八方向を同時に反転する手、盤に空きが残る終局、引き分け', async () => {
  const h = await open();
  const board = Array(64).fill(0), sq = 27;
  for (const d of [-9, -8, -7, -1, 1, 7, 8, 9]) { board[sq + d] = -1; board[sq + 2 * d] = 1; }
  assert.equal((await h.call('flips', board, 1, sq)).length, 8);
  for (const cells of [Array(63).fill(1).concat(0), Array(32).fill(-1).concat(Array(32).fill(1))]) {
    const pos = await h.call('position', cells);
    const g = { pos, side: -1, moves: [], last: null, notice: '', reading: '', over: false };
    await h.call('settle', g, h.state('session'));
    const text = h.screen().value[1].value.get('text').value;
    assert(text.includes(margin(cells) ? 'あなたの勝ち' : '引き分け'));
  }
});

const prop = (obj, key) => obj.value.get(key);
function buttons(h) {
  const result = new Map();
  function walk(widget) {
    if (prop(widget, 'buttons')) {
      for (const button of prop(widget, 'buttons').value) result.set(prop(button, 'text').value, prop(button, 'onClick'));
    }
    if (prop(widget, 'children')) prop(widget, 'children').value.forEach(walk);
  }
  h.screen().value.forEach(walk);
  return result;
}
const click = (h, name) => h.vm.execFnSimple(buttons(h).get(name), []);
const postForm = h => h.screen().value.find(w => prop(w, 'form'));

test('5人の顔見せ、待機、思考、着手後の表情が選んだ相手に対応する', async () => {
  const faces = ['blobcat_hatena', 'blobcat_fishing', 'ablobcat_reading', 'blobcat_detective', 'blobcat_king'];
  const thinking = ['blobcat_pikopiko', 'blobcat_lookingyou', 'ablobcat_difficult', 'blobcatthinking', 'blobcat_thinkowo'];
  const frames = [];
  const h = await open(undefined, undefined, ui => frames.push(prop(ui.value[0], 'text')?.value));
  for (const [i, face] of faces.entries()) {
    const top = () => prop(h.screen().value[0], 'text').value;
    const p = h.state('levels')[i];
    await h.vm.execFnSimple(prop(h.screen().value[1], 'onChange'), [values.STR(String(i))]);
    const preview = prop(h.screen().value[0], 'children').value[1];
    assert(prop(preview, 'text').value.includes(':' + face + ':'));
    await click(h, '黒で対局');
    assert(top().includes('Lv.' + (i + 1) + ' ' + p.name));
    assert(top().includes(':' + face + ':') && top().includes(p.wait));
    frames.length = 0;
    await click(h, 'D3');
    assert.equal(frames.length, 2);
    assert(frames[0].includes(':' + thinking[i] + ':') && frames[0].includes(p.clue));
    assert(frames[0].includes(':' + face + ':'));
    assert(top().includes(p.wait) && !top().includes(':' + thinking[i] + ':'));
    await click(h, '対局設定に戻る');
  }
});

test('終局ノートに勝敗・今回の成績・盤面がそろい、最高難度の勝利だけを表彰する', async () => {
  const playUrl = 'https://example.com/play/nyanpuppu-test';
  const shutout = Array(63).fill(-1).concat(0);
  const cases = [
    [4, 1, lineOfPlay(36).at(-1).board, 'わずか2枚差'],
    [4, -1, lineOfPlay(1).at(-1).board, '見事な打ち回し'],
    [4, -1, shutout, '一枚も残らない'],
    [4, -1, lineOfPlay(36).at(-1).board, null],
    [4, 1, lineOfPlay(15).at(-1).board, null],
    [3, 1, lineOfPlay(58).at(-1).board, null],
    [0, -1, lineOfPlay(57).at(-1).board, null],
  ];
  for (const [level, human, cells, celebration] of cases) {
    const h = await open(undefined, playUrl);
    await h.vm.execFnSimple(prop(h.screen().value[1], 'onChange'), [values.STR(String(level))]);
    await click(h, human === 1 ? '黒で対局' : '白で対局');
    assert(!postForm(h));
    const pos = await h.call('position', cells);
    await h.call('settle', { pos, side: -human, moves: [], last: null, notice: '', reading: '', over: false }, h.state('session'));
    const button = postForm(h);
    assert.equal(prop(button, 'text').value, '結果と盤面をノートする');
    const note = prop(prop(button, 'form'), 'text').value;
    const score = margin(cells) * human;
    assert(note.includes(`Lv.${level + 1} ${h.state('levels')[level].name}に${human === 1 ? '黒' : '白'}番で挑戦`));
    assert(note.includes('結果は' + (score > 0 ? '勝ち' : score < 0 ? '負け' : '引き分け') + '！'));
    assert(note.includes(`⚫ 黒 ${cells.filter(x => x === 1).length}　⚪ 白 ${cells.filter(x => x === -1).length}`));
    const corners = [0, 7, 56, 63].filter(i => cells[i] === human).length;
    assert(note.includes(`${Math.abs(score)}枚差　｜　${60 - empties(cells)}手で終局　｜　自分の角 ${corners}/4`));
    const boardBlock = note.match(/^\$\[bg\.color=508D6C ([⚪⚫🟩 \n]+)\]\n#にゃんぷっぷリバーシ/mu);
    assert(boardBlock, '盤面だけを緑の背景で囲む');
    const rows = boardBlock[1].split('\n').map(row => row.split(' '));
    assert.equal(rows.length, 8);
    assert(rows.every(row => row.length === 8));
    assert.deepEqual(rows.flat(), cells.map(v => v === 1 ? '⚫' : v === -1 ? '⚪' : '🟩'));
    assert(note.startsWith(h.state('levels')[level].face + ' にゃんぷっぷ〜リバーシ'));
    assert(note.endsWith('#にゃんぷっぷリバーシ\n' + playUrl));
    const banner = h.screen().value[2];
    if (celebration) {
      const text = prop(prop(banner, 'children').value[0], 'text').value;
      assert(note.includes(text));
      for (const part of [celebration, '$[sparkle', '$[tada', ':blobcat_cracker:', ':igyo:']) assert(text.includes(part));
    } else {
      assert(!note.includes('王さま」撃破'));
      assert(!prop(banner, 'children'));
      assert(prop(banner, 'text').value.includes(score > 0 ? ':blobcat_ozigi:' : score < 0 ? ':blobcat_yay:' : ':blobcat_otyanome:'));
    }
  }
});

test('画面から白・黒の開始、盤タップと座標ボタン、待った、古い入力の破棄', async () => {
  const h = await open();
  await h.vm.execFnSimple(prop(h.screen().value[1], 'onChange'), [values.STR('0')]);
  await click(h, '白で対局');
  assert.equal(h.state('human'), -1);
  assert.equal(h.state('game').pos.empty, 59);
  await click(h, '対局設定に戻る');
  await click(h, '黒で対局');
  const stale = buttons(h).get('D3');
  const mfm = prop(h.screen().value[2], 'children').value[0];
  assert.equal((prop(mfm, 'text').value.match(/clickable\.ev=/g) ?? []).length, 4);
  await h.vm.execFnSimple(prop(mfm, 'onClickEv'), [values.STR('p0')]);
  assert.equal(h.state('game').pos.empty, 60);
  await h.vm.execFnSimple(prop(mfm, 'onClickEv'), [values.STR('p19')]);
  assert.equal(h.state('game').pos.empty, 58);
  await h.vm.execFnSimple(stale, []);
  assert.equal(h.state('game').pos.empty, 58);
  await click(h, '待った');
  assert.deepEqual(h.state('game').pos.cells, initialBoard());
  const thinking = click(h, 'C4');
  while (!prop(h.screen().value[1], 'text').value.includes('考えています')) {
    await new Promise(resolve => setTimeout(resolve, 1));
  }
  await click(h, '対局設定に戻る');
  await thinking;
  assert.equal(h.state('game'), null);
  assert(buttons(h).has('黒で対局'));
});

test('画面の座標だけで終局まで対局し、最終石数を照合', async () => {
  const h = await open();
  await h.vm.execFnSimple(prop(h.screen().value[1], 'onChange'), [values.STR('0')]);
  await click(h, '黒で対局');
  for (let n = 0; !h.state('game').over; n++) {
    assert(n < 60);
    const g = h.state('game');
    assert.equal(g.side, 1);
    const m = movesFor(g.pos.cells, 1)[0];
    await click(h, 'ABCDEFGH'[m.sq % 8] + (1 + (m.sq >> 3)));
  }
  const { cells } = h.state('game').pos;
  assert.equal(movesFor(cells, 1).length + movesFor(cells, -1).length, 0);
  const text = prop(h.screen().value[1], 'text').value;
  assert(text.includes('黒 ' + cells.filter(x => x === 1).length));
  assert(text.includes('白 ' + cells.filter(x => x === -1).length));
  const draft = prop(prop(postForm(h), 'form'), 'text').value;
  assert(draft.endsWith('#にゃんぷっぷリバーシ')); // スクラッチパッドにはTHIS_URLがない。
  await click(h, '待った');
  assert(!h.state('game').over);
  assert(!postForm(h));
});

test('強制パスのあと同じ側が着手し、期限を迎えた探索は合法手を返す', async () => {
  const h = await open();
  const st = Array.from({ length: 20 }, (_, i) => lineOfPlay(i + 1)).flat()
    .find(s => s.side === -1 && !movesFor(s.board, -1).length && movesFor(s.board, 1).length);
  const pos = await h.call('position', st.board);
  await h.call('settle', { pos, side: -1, last: null, notice: '', reading: '', over: false }, h.state('session'));
  assert(h.screen().value.some(w => prop(w, 'text')?.value?.includes('白はパス')));
  assert(prop(h.screen().value[0], 'text').value.includes(':blobcat_shinpai:'));
  const initial = await h.call('initial');
  const legal = await h.call('legal', initial, 1);
  const forced = [legal[0]];
  assert((await h.call('choose', initial, 1, forced, h.state('levels')[4], h.state('session'))).only);
  const timeout = await h.call('choose', initial, 1, legal, { depth: 5, ending: 0, ms: 0 }, h.state('session'));
  assert(legal.includes(timeout.sq));
  assert.equal(timeout.depth, 0);
  assert.equal(timeout.exact, false);
});

test('深い反復の途中で期限が来ても直前の完了結果を保つ', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const h = await open({ irqRate: 300, irqSleep: async () => { t.mock.timers.tick(2); } });
  const {board, side} = lineOfPlay(20261202)[20];
  const pos = await h.call('position', board);
  const args = [pos, side, movesFor(board, side).map(m => m.sq)];
  const reference = await h.call('choose', ...args, { depth: 1, ms: 30000, ending: 0 }, h.state('session'));
  const capped = await h.call('choose', ...args, { depth: 4, ms: reference.ms + 100, ending: 0 }, h.state('session'));
  assert(capped.nodes > reference.nodes, JSON.stringify({ reference, capped }));
  assert.equal(capped.depth, 1);
  assert.equal(capped.score, reference.score);
  assert.equal(capped.sq, reference.sq);
});

test('実行器が思考を進めている途中の待ったで新しい盤を保持する', async () => {
  const h = await open({});
  await click(h, '黒で対局');
  const thinking = click(h, 'D3');
  while (!prop(h.screen().value[1], 'text').value.includes('考えています')) {
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  const before = h.vm.stepCount;
  while (h.vm.stepCount < before + 4000) await new Promise(resolve => setTimeout(resolve, 5));
  assert(prop(h.screen().value[1], 'text').value.includes('考えています'));
  await click(h, '待った');
  await thinking;
  assert.deepEqual(h.state('game').pos.cells, initialBoard());
  assert.equal(h.state('ready'), true);
});
