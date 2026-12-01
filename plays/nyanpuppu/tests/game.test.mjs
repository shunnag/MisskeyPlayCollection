import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setImmediate } from 'node:timers/promises';
import test from 'node:test';
import { runInNewContext } from 'node:vm';
import { Interpreter, Parser, utils, values } from '@syuilo/aiscript';

const source = readFileSync(new URL('../main.is', import.meta.url), 'utf8');
const program = Parser.parse(source);
const startTime = 1796040000000;
const legacyCode = '17319,212687,598320,2945426,-1,42300,0,216,20000,520,0,637,0,0,0,6336,114,2772,617224';
const currentCode = '17319,763171,74790,12422014,-1,4500,0,336,14000,200,0,532,0,0,0,6633,534,252,12344480';
const expressions = 'sad oko love yada want aww punch pray eat drink baby sleep nui e present brush'.split(' ');
const settings = {
  nyanpuppu: Object.fromEntries(expressions.map(name => [name, ':' + name + ':'])),
  tutorialTitle: ['初回', '説明'],
  tutorialText: ['ようこそ', '##GetName() の育て方'],
  loveText: [{ lv: -30, text: 'いっしょに遊ぼう' }],
  saveCodeNotice: 'コードを控えてください',
  noEntryNotice: '未入力',
  deleteCaution: ['確認1', '確認2'],
};
const news = [{ key: 123, title: '手紙', text: ['##GetName() へ'] }];
const block = data => ({ type: 'text', text: JSON.stringify(data) });
const publicPage = { content: [block(settings), block(news)] };

// Play 本体をそのまま起動し、登録された UI コールバック経由で操作する。
// 通信・端末の保存領域・UI・時計はテスト用ホストが提供する。
async function launch(t, { stored = {}, page = publicPage, now = startTime } = {}) {
  t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now });
  const widgets = new Map();
  const ids = new Map();
  const dialogs = [];
  const answers = [];
  const inputs = [];
  let roots = [];
  const { FN_NATIVE, OBJ, NULL } = values;
  const { jsToVal, valToJs } = utils;
  const env = {
    THIS_URL: jsToVal('https://misskey.io/play/test'),
    'Mk:api': FN_NATIVE(([endpoint, args]) => {
      assert.equal(endpoint.value, 'pages/show');
      assert.deepEqual(valToJs(args), { username: 'ruruke', name: '1706593351064' });
      return jsToVal(page);
    }),
    'Mk:load': FN_NATIVE(([key]) => jsToVal(stored[key.value] ?? null)),
    'Mk:save': FN_NATIVE(([key, data]) => {
      stored[key.value] = valToJs(data);
      return NULL;
    }),
    'Mk:confirm': FN_NATIVE(() => jsToVal(answers.shift() ?? true)),
    'Mk:dialog': FN_NATIVE(args => {
      dialogs.push(args.map(valToJs));
      return NULL;
    }),
    'Ui:render': FN_NATIVE(([children]) => {
      roots = children.value;
      return NULL;
    }),
    'Ui:get': FN_NATIVE(([key]) => ids.get(key.value) ?? NULL),
  };
  for (const type of ['container', 'mfm', 'button', 'buttons', 'textInput', 'postFormButton']) {
    env['Ui:C:' + type] = FN_NATIVE(([definition, id]) => {
      const props = new Map(definition.value);
      const widget = OBJ(new Map([['update', FN_NATIVE(([patch]) => {
        for (const [key, value] of patch.value) props.set(key, value);
        return NULL;
      })]]));
      widgets.set(widget, props);
      if (id) ids.set(id.value, widget);
      return widget;
    });
  }
  const vm = new Interpreter(env, { irqRate: 0, in: async () => inputs.shift() ?? '' });
  t.after(() => vm.abort());
  const invoke = (fn, args = []) => vm.execFn(fn, args.map(jsToVal));
  function button(label) {
    for (const props of [...widgets.values()].reverse()) {
      if (props.get('text')?.value === label) return props;
      for (const item of props.get('buttons')?.value ?? []) {
        if (item.value.get('text')?.value === label) return item.value;
      }
    }
    assert.fail('Missing button: ' + label);
  }
  await vm.exec(program);
  return {
    stored, dialogs, answers, inputs, button,
    click: label => invoke(button(label).get('onClick')),
    event: (id, event) => invoke(widgets.get(ids.get(id)).get('onClickEv'), [event]),
    text: id => widgets.get(ids.get(id)).get('text').value,
    post: () => valToJs(widgets.get(ids.get('postButton')).get('form')),
    message: () => widgets.get(roots[0]).get('text')?.value,
    enterName: name => invoke([...widgets.values()].find(p => p.has('onInput')).get('onInput'), [name]),
    async advance(ms) {
      t.mock.timers.tick(ms);
      await setImmediate();
    },
  };
}

function returningPet(now, overrides = {}) {
  return {
    tutorial: true,
    parameter: { name: 'タマ', old: 60, hungry: 8, water: 8, prevLogin: now / 1000, ...overrides },
  };
}

test('Safariの復元処理は空のフォークだけにコピーし、既存セーブで再開できる', async t => {
  const shortcut = readFileSync(new URL('../scripts/restore-safari-save.js', import.meta.url), 'utf8');
  const original = 'aiscript:flash:9p3itbedgcal048f:parameter';
  const fork = 'aiscript:flash:au7fq2u07vby0dj6:';
  const url = 'https://misskey.io/play/au7fq2u07vby0dj6';
  const raw = JSON.stringify(returningPet(startTime, { name: 'ミケ🐾', np: 42 }).parameter);
  const entries = new Map([[original, raw]]);
  const localStorage = {
    getItem: key => entries.get(key) ?? null,
    setItem: (key, value) => entries.set(key, value),
  };
  function run(address = url, storage = localStorage) {
    let result;
    runInNewContext(shortcut, {
      location: new URL(address), localStorage: storage, completion: value => { result = value; },
    });
    return result;
  }

  assert.match(run('https://misskey.io/play/9p3itbedgcal048f'), /開始前/);
  assert.match(run(url.replace('misskey.io', 'example.com')), /開始前/);
  for (const invalid of [null, 'null', '{}', 'invalid JSON']) {
    entries.set(original, invalid);
    run();
    assert.equal(entries.size, 1);
  }
  entries.set(original, raw);
  const resident = JSON.stringify(returningPet(startTime).parameter);
  entries.set(fork + 'parameter', resident);
  assert.match(run(), /中止/);
  assert.equal(entries.get(fork + 'parameter'), resident);
  entries.delete(fork + 'parameter');

  const interrupted = {
    ...localStorage,
    setItem(key, value) {
      if (key === fork + 'tutorial') throw new Error('storage full');
      localStorage.setItem(key, value);
    },
  };
  assert.match(run(url, interrupted), /失敗/);
  assert.equal(entries.has(fork + 'tutorial'), false);
  assert.match(run(), /コピーしました/);
  assert.match(run(), /コピー済み/);
  assert.equal(entries.get(original), raw);
  assert.equal(entries.get(fork + 'parameter'), raw);
  const app = await launch(t, { stored: {
    parameter: JSON.parse(entries.get(fork + 'parameter')), tutorial: JSON.parse(entries.get(fork + 'tutorial')),
  } });
  assert.match(app.text('name'), /ミケ🐾/);
  assert.match(app.text('money'), /42 NP/);
});

test('別のiPhoneの空のフォークに原作のファイルを読み込める', async t => {
  const exporter = readFileSync(new URL('../scripts/export-safari-save.js', import.meta.url), 'utf8');
  const importer = readFileSync(new URL('../scripts/restore-safari-save.js', import.meta.url), 'utf8');
  const originalId = '9p3itbedgcal048f';
  const forkId = 'au7fq2u07vby0dj6';
  const originalKey = 'aiscript:flash:' + originalId + ':parameter';
  const forkPrefix = 'aiscript:flash:' + forkId + ':';
  const raw = JSON.stringify(returningPet(startTime, { name: 'ミケ🐾', np: 42, flower: 6 }).parameter);
  let file;
  const from = {
    location: new URL('https://misskey.io/play/' + originalId),
    localStorage: { getItem(key) { assert.equal(key, originalKey); return raw; } },
    completion: value => { file = value; },
  };
  assert.throws(() => runInNewContext(exporter, { ...from, location: new URL('https://example.org/') }));
  runInNewContext(exporter, from);
  assert.equal(JSON.parse(file).parameter, raw);

  const destination = new Map();
  const storage = {
    getItem: key => destination.get(key) ?? null,
    setItem: (key, value) => destination.set(key, value),
  };
  function importFile(text) {
    // ショートカットがファイルをBase64にし、アクションの変数として挿入する。
    const encoded = Buffer.from(text, 'utf8').toString('base64');
    const action = importer.replace('`この端末`', '`' + encoded + '`');
    let result;
    runInNewContext(action, { location: new URL('https://misskey.io/play/' + forkId),
      localStorage: storage, atob, TextDecoder, completion: value => { result = value; } });
    return result;
  }
  for (const bad of ['invalid', '{}', JSON.stringify({ sourcePlay: forkId, parameter: raw })]) {
    importFile(bad);
    assert.equal(destination.size, 0);
  }
  destination.set(forkPrefix + 'parameter', 'existing');
  assert.match(importFile(file), /中止/);
  assert.equal(destination.get(forkPrefix + 'parameter'), 'existing');
  destination.clear();
  assert.match(importFile(file), /コピーしました/);
  assert.equal(destination.get(forkPrefix + 'parameter'), raw);
  const app = await launch(t, { stored: {
    parameter: JSON.parse(destination.get(forkPrefix + 'parameter')),
    tutorial: JSON.parse(destination.get(forkPrefix + 'tutorial')),
  } });
  assert.match(app.text('name'), /ミケ🐾/);
  assert.match(app.text('money'), /42 NP/);
  assert.equal(app.stored.parameter.flower, 6);
});

test('新規育成、3つのお世話、改名、共有、手紙、追従', async t => {
  const app = await launch(t);
  assert.equal(utils.getLangVersion(source), '1.2.1');
  assert.deepEqual(app.stored, {});
  await app.enterName('ミケ🐾');
  await app.click('決定');
  assert.match(app.dialogs.at(-1)[1], /ミケ🐾/);
  assert.equal(app.text('view').match(/clickable.ev=/g).length, 64);
  await app.event('nya', 'nya');
  assert.equal(app.stored.parameter.fun, 6);
  await app.advance(1000);
  await app.event('buttons', '1');
  await app.event('nya', 'nya');
  assert.ok([4, 8].includes(app.stored.parameter.hungry));
  await app.advance(1000);
  await app.event('buttons', '2');
  await app.event('nya', 'nya');
  assert.equal(app.stored.parameter.water, 4);
  await app.advance(1000);
  const prior = app.stored.parameter.friendly;
  await app.event('view', '7i7');
  for (let i = 0; i < 120 && app.stored.parameter.friendly === prior; i++) await app.advance(33);
  assert.equal(app.stored.parameter.friendly, prior + 4);
  app.inputs.push('にゃんぷっぷー🌸');
  await app.event('name', 'name');
  assert.match(app.post().text, /にゃんぷっぷー🌸/);
  assert.match(app.post().text, /https:\/\/misskey.io\/play\/test/);
  await app.event('mail', 'mail');
  assert.match(app.text('noticeText'), /にゃんぷっぷー🌸/);
  await app.event('noticeText', '0');
  assert.equal(app.stored['123'], true);
  assert.doesNotMatch(app.text('mail'), /ﾅﾝｶｷﾃﾙﾖ/);
  assert.equal(app.button('にゃんぽいんと引き出し').get('disabled').value, true);
});

for (const [version, code] of [['0.19.0', legacyCode], ['1.2.1', currentCode]]) {
  test('引継ぎ ' + version + ' と不正入力時の保存保護', async t => {
    const app = await launch(t, { stored: returningPet(startTime) });
    app.inputs.push('broken');
    const before = structuredClone(app.stored);
    await app.click('データ引継ぎ');
    assert.deepEqual(app.stored, before);
    app.inputs.push(code);
    await app.click('データ引継ぎ');
    const pet = app.stored.parameter;
    assert.equal(pet.name, 'ミケ🐾');
    assert.equal(pet.old, 900);
    assert.equal(pet.shiny, 99);
    assert.equal(pet.flower, 6);
    assert.equal(pet.np, 42);
    assert.match(app.message(), /帰ってきました/);
    await app.advance(5000);
    assert.deepEqual(app.stored.parameter, pet);
  });
}

test('発行したコードから別の Play で再開できる', async t => {
  let code;
  await t.test('発行元', async t => {
    const app = await launch(t, { stored: returningPet(startTime, { name: 'ミケ🐾', np: 42 }) });
    await app.click('記録する');
    await app.click('引継ぎコード');
    code = app.message().split('\n')[0];
    assert.match(code, /^\d+,/);
    const saved = structuredClone(app.stored);
    await app.advance(3000);
    assert.deepEqual(app.stored, saved);
  });
  await t.test('移行先', async t => {
    const app = await launch(t);
    app.inputs.push(code);
    await app.click('引継ぎデータの読み込み');
    assert.equal(app.stored.parameter.name, 'ミケ🐾');
    assert.equal(app.stored.parameter.np, 42);
    assert.equal(app.stored.parameter.old, 60);
  });
});

test('寝ているにゃんぷっぷーを起こすと、1秒後に通常の表情に戻る', async t => {
  const app = await launch(t, { stored: returningPet(startTime) });
  for (let i = 0; i < 21; i++) await app.advance(1000);
  assert.match(app.text('nya'), /:sleep:/);
  await app.event('nya', 'nya');
  assert.match(app.text('nya'), /:e:/);
  await app.advance(1000);
  assert.match(app.text('nya'), /:blobcat:/);
});

test('旧セーブの補完、オフライン時間、確認の取消とお別れ', async t => {
  const stored = returningPet(startTime - 3600000, { friendly: 150, customField: 'keep' });
  const app = await launch(t, { stored });
  assert.equal(stored.parameter.customField, 'keep');
  assert.equal(stored.parameter.flower, 0);
  assert.equal(stored.parameter.sadness, 1200);
  assert.match(app.dialogs[0][1], /1時間0分/);
  app.answers.push(true, false);
  await app.click('お別れ');
  await app.advance(1000);
  assert.equal(stored.parameter.old, 61);
  await app.click('お別れ');
  await app.advance(2000);
  assert.equal(stored.parameter, null);
  assert.equal(stored.tutorial, null);
});

for (const [event, now] of [['抱きぬい', startTime + 1], ['贈り物', startTime + 4], ['来客', startTime + 11]]) {
  test(event, async t => {
    const app = await launch(t, { stored: returningPet(now, { friendly: 450 }), now });
    if (event === '来客') {
      assert.match(app.message(), /photobomb/);
      await app.advance(4000);
      assert.match(app.text('name'), /タマ/);
    } else if (event === '贈り物') {
      assert.match(app.text('nya'), /:present:/);
      await app.event('nya', 'nya');
      assert.equal(app.stored.parameter.flower, 1);
      assert.match(app.text('nya'), /:brush:/);
    } else {
      assert.match(app.text('nya'), /:nui:/);
    }
  });
}

test('Page の順番やセクションが変わってもゲームデータを見つける', async t => {
  const page = { content: [block(news), { type: 'section', children: [block(settings)] }] };
  const app = await launch(t, { page });
  assert.equal(app.dialogs[0][0], 'ようこそ');
});

test('不完全な Page を読んでもセーブを書き換えない', async t => {
  const stored = returningPet(startTime);
  const before = structuredClone(stored);
  await assert.rejects(launch(t, { stored, page: { content: [block({}), block(news)] } }));
  assert.deepEqual(stored, before);
});
