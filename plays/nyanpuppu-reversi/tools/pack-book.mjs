// Read opening-book.cpp's TSV from standard input, update only the marked block.
import { readFileSync, writeFileSync } from 'node:fs';

const records = readFileSync(0, 'utf8').trim().split('\n').map(line => {
  const [board, move] = line.split('\t');
  if (!/^[.BW]{64}$/.test(board) || !/^\d+$/.test(move) || +move >= 64 || board[+move] !== '.') {
    throw new Error('Invalid book entry');
  }
  const rows = Array.from({ length: 8 }, (_, row) => {
    let code = 16700;
    for (let x = 0; x < 8; x++) {
      const stone = board[row * 8 + x];
      code += (stone === 'B' ? 1 : stone === 'W' ? -1 : 0) * 3 ** x;
    }
    return code;
  });
  return '/' + String.fromCharCode(...rows, 9312 + +move);
});
const chunks = records.join('').match(/.{1,500}/gu);
const block = '// BEGIN OPENING BOOK (tools/opening-book.cpp → tools/pack-book.mjs)\n' +
  'let openingBook = [\n' + chunks.map(c => '  "' + c + '"').join('\n') + '\n].join("")\n// END OPENING BOOK';
const file = new URL('../main.is', import.meta.url);
const source = readFileSync(file, 'utf8').replace(/\/\/ BEGIN OPENING BOOK[^]*?\/\/ END OPENING BOOK/, block);
if (source.length > 65536) throw new Error('Misskey Play script exceeds 65536 characters');
writeFileSync(file, source);
console.log(records.length, 'positions,', source.length, 'characters');
