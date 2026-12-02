import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { Interpreter, Parser, utils, values } from '@syuilo/aiscript';

const root = new URL('../', import.meta.url);
const playUrl = 'https://example.com/play/test-diary';
const program = Parser.parse(readFileSync(new URL('main.is', root), 'utf8'));
const pages = new Map();
for (const file of readdirSync(new URL('pages/', root))) {
  const text = readFileSync(new URL('pages/' + file, root), 'utf8');
  pages.set('endless-august-' + file.slice(0, -4), { content: [{ type: 'text', text }] });
}

function sectionsOf(page) {
  return [...page.content[0].text.matchAll(/^# (.+)\n([^#]+)/gm)].map(([, title, text]) => ({
    title, lines: text.trimEnd().split('\n'),
  }));
}

function sectionOf(date) {
  const month = Number(date.slice(5, 7));
  return month === 8 ? '8月' : month + '月' + (Number(date.slice(8)) <= 15 ? '前半' : '後半');
}

async function open(t, time, user = 'kid', fetchPage = name => pages.get(name)) {
  const calls = [];
  let screen;
  let loading;
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse(time) });
  const vm = new Interpreter({
    USER_ID: utils.jsToVal(user),
    THIS_URL: utils.jsToVal(playUrl),
    'Mk:api': values.FN_NATIVE(([endpoint, params]) => {
      loading = screen[1].value.get('text').value;
      assert.equal(endpoint.value, 'pages/show');
      const { username, name } = utils.valToJs(params);
      assert.equal(username, 'shunnag_sub');
      calls.push(name);
      const result = fetchPage(name);
      return result === undefined ? values.ERROR('request_failed') : utils.jsToVal(result);
    }),
    'Ui:C:mfm': values.FN_NATIVE(([props]) => props),
    'Ui:C:text': values.FN_NATIVE(([props]) => props),
    'Ui:C:container': values.FN_NATIVE(([props]) => props),
    'Ui:C:button': values.FN_NATIVE(([props]) => props),
    'Ui:C:postFormButton': values.FN_NATIVE(([props]) => props),
    'Ui:render': values.FN_NATIVE(([children]) => { screen = children.value; return values.NULL; }),
  }, { irqRate: 0 });
  await vm.exec(program);
  return {
    calls, loading, text: () => screen.map(widget => {
      const children = widget.value.get('children');
      return (children ? children.value[0] : widget).value.get('text').value;
    }),
    diaryAlignment: () => screen[1].value.get('align')?.value,
    diaryFont: () => screen[1].value.get('children').value[0].value.get('font')?.value,
    post: () => {
      const button = screen[1].value.get('children')?.value[1];
      return button ? utils.valToJs(button) : null;
    },
    retry: () => vm.execFnSimple(screen[2].value.get('onClick'), []),
    close() { vm.abort(); t.mock.timers.reset(); },
  };
}

test('配信用9冊・23段階に重複のない600文を収録', () => {
  const sections = [...pages.values()].flatMap(sectionsOf);
  assert.equal(pages.size, 9);
  assert.equal(new Set(sections.map(section => section.title)).size, 23);
  const lines = sections.flatMap(section => {
    const lines = section.lines;
    assert.equal(lines.length, section.title === '8月' ? 28 : 26);
    assert(lines.every(line => line && line === line.trim()));
    return lines;
  });
  assert.equal(lines.length, 600);
  assert.equal(new Set(lines).size, 600);
});

test('平年・うるう年・世紀年の全日で日付とPageの段階が一致', async t => {
  for (const year of [1999, 2023, 2024, 2099]) {
    const start = Date.UTC(year, 7, 1);
    const next = Date.UTC(year + 1, 7, 1);
    for (let utc = start, n = 1; utc <= next; utc += 86400000, n++) {
      const date = new Date(utc).toISOString().slice(0, 10);
      const app = await open(t, date + 'T00:00:00+09:00');
      try {
        const [heading, diary] = app.text();
        assert.equal(app.loading, '<center>:blobcat_drawing:</center>');
        assert.equal(app.diaryAlignment(), 'center', date);
        assert.equal(app.diaryFont(), 'serif', date);
        const augustDay = utc === next ? 1 : n;
        assert.match(heading, /^<center>今日は .* です<\/center>$/);
        assert(heading.includes('$[x2 **8月' + augustDay + '日**]'), date);
        assert.equal(heading.includes('$[sparkle '), date.endsWith('-08-01'), date);
        assert.equal(app.calls.length, 1);
        const section = sectionsOf(pages.get(app.calls[0])).find(block => block.title === sectionOf(date));
        assert(section?.lines.includes(diary), date);
        const postText = [heading, `<center>$[font.serif ${diary}]</center>`, '#今日は何日？', playUrl].join('\n');
        assert.deepEqual(app.post(), { text: '投稿', rounded: true, primary: true, form: { text: postText } });
      } finally { app.close(); }
    }
  }
});

test('JSTの深夜にリセットし、同日・同じ人では端末や時刻が変わっても同じ', async t => {
  async function read(time, user) {
    const app = await open(t, time, user);
    try { return app.text(); } finally { app.close(); }
  }
  assert.equal((await read('2024-07-31T14:59:59.999Z'))[0], '<center>今日は $[x2 **8月366日**] です</center>');
  const first = await read('2024-07-31T15:00:00Z', 'kid');
  assert.equal(first[0], '<center>今日は $[sparkle ✧ $[x2 **8月1日**] ✧] です</center>');
  assert.deepEqual(await read('2024-08-01T14:59:59.999Z', 'kid'), first);
  assert.deepEqual(await read('2024-08-01T00:00:00Z', null), await read('2024-08-01T01:00:00Z', null));
  const readers = new Set(), days = new Set();
  for (let i = 1; i <= 12; i++) {
    readers.add((await read('2024-08-01T00:00:00Z', 'reader-' + i))[1]);
    days.add((await read('2024-08-' + String(i).padStart(2, '0') + 'T00:00:00Z', 'kid'))[1]);
  }
  assert(readers.size > 1 && days.size > 1);
});

test('取得失敗・空の段階では日付を残し、再試行で今日の文を表示', async t => {
  for (const bad of [undefined, {}, { content: [] }, { content: [{ type: 'text', text: '# 9月前半\r\n \r\n# 9月後半\r\n別の段階' }] }]) {
    let recover = false;
    const app = await open(t, '2026-09-01T00:00:00+09:00', 'kid', name => recover ? pages.get(name) : bad);
    try {
      assert.equal(app.post(), null);
      assert.deepEqual(app.text(), ['<center>今日は $[x2 **8月32日**] です</center>', '今日の日記を読み込めませんでした。', 'もう一度開く']);
      recover = true;
      await app.retry();
      assert.equal(app.calls.length, 2);
      assert.equal(app.text().length, 2);
      assert(sectionsOf(pages.get(app.calls[1]))[0].lines.includes(app.text()[1]));
    } finally { app.close(); }
  }
});
