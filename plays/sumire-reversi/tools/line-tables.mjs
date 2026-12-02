// Codes start at the all-white line. Empty = 1, black = 2 in ordinary ternary.
// A single legal-move table serves both players by negating the balanced code.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

function moves(line, side) {
  let mask = 0;
  for (let i = 0; i < line.length; i++) {
    if (line[i]) continue;
    for (const step of [-1, 1]) {
      let j = i + step;
      if (line[j] !== -side) continue;
      do { j += step; } while (line[j] === -side);
      if (line[j] === side) mask |= 1 << i;
    }
  }
  return mask;
}

function count(bits) {
  let n = 0;
  while (bits) { n++; bits &= bits - 1; }
  return n;
}

function endValue(line, edge) {
  // C-squares on an edge and X-squares on a main diagonal.
  const corner = line[0], neighbor = line[1];
  if (!corner) return -neighbor * (edge ? 16 : 52);
  if (!edge) return 0;
  let anchored = 1;
  while (line[anchored] === corner) anchored++;
  return corner * (65 + 8 * anchored);
}

export function lineTables() {
  const tables = { moveMask: '', innerValue: '', edgeValue: '', diagonalValue: '' };
  // Safe, single UTF-16 code units even for negative scores. No quoting/escapes.
  const encode = n => String.fromCharCode(0x3400 + n);
  for (let length = 1; length <= 8; length++) {
    for (let code = 0; code < 3 ** length; code++) {
      const line = Array.from({ length }, (_, i) => Math.floor(code / 3 ** i) % 3 - 1);
      const black = moves(line, 1);
      tables.moveMask += encode(black);
      if (length !== 8) continue;
      const white = moves(line, -1);
      let exposure = 0;
      for (let i = 0; i < 8; i++) {
        if (line[i - 1] === 0 || line[i + 1] === 0) exposure += line[i];
      }
      const mobility = 7 * (count(black) - count(white));
      const inner = mobility - 4 * exposure;
      const reversed = [...line].reverse();
      tables.innerValue += encode(inner);
      tables.edgeValue += encode(inner + endValue(line, true) + endValue(reversed, true));
      tables.diagonalValue += encode(inner + endValue(line, false) + endValue(reversed, false));
    }
  }
  return tables;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const file = new URL('../main.is', import.meta.url);
  const rows = Object.entries(lineTables()).map(([name, data]) => {
    const chunks = data.match(/.{1,128}/gu).map(s => '  "' + s + '"');
    return 'let ' + name + ' = [\n' + chunks.join('\n') + '\n].join("").to_charcode_arr()';
  });
  const source = readFileSync(file, 'utf8').replace(
    /\/\/ BEGIN LINE TABLES[^]*?\/\/ END LINE TABLES/,
    '// BEGIN LINE TABLES (tools/line-tables.mjs)\n' + rows.join('\n') + '\n// END LINE TABLES',
  );
  writeFileSync(file, source);
}
