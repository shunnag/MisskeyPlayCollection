import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Interpreter, Parser, utils, values } from '@syuilo/aiscript';

const program = Parser.parse(readFileSync(new URL('../main.is', import.meta.url), 'utf8'));
const key = 'nyapond-logbook-v2';
const oldKey = 'nyapond-logbook-v1';
const playUrl = 'https://misskey.io/play/auacf2ecfho301li';
const cache = 'nyapond-water-v1';
const sample = ['NYAPOND/1', '2026-12-03', 'blobcat', 'fugu', 'blobpudding', 'taiyaki',
  'sakura', 'silver_ingot', 'blobcat_swim', 'ai_wave'].join('\n');
function props(tree) {
  if (tree.type === 'arr') return tree.value.flatMap(props);
  if (tree.value.get('hidden')?.value) return [];
  const children = tree.value.get('children') ?? tree.value.get('buttons');
  return children ? [tree, ...props(children)] : [tree];
}
async function open(store = {}, raw = null, catalog = [], fetched = null, save = true) {
  const history = [];
  const dialogs = [];
  const confirmations = [];
  let answer = false;
  let current;
  let root;
  let midnightTimer;
  const refresh = () => {
    current = props(root);
    if (save) history.push(current.map(v => v.value.get('text')?.value ?? '').join('\n'));
  };
  const host = {
    THIS_URL: values.STR(playUrl),
    CUSTOM_EMOJIS: utils.jsToVal(catalog),
    'Mk:load': values.FN_NATIVE(([name]) => utils.jsToVal(store[name.value] ?? null)),
    'Mk:save': values.FN_NATIVE(([name, value]) => {
      if (save) store[name.value] = utils.valToJs(value);
      return values.NULL;
    }),
    'Mk:dialog': values.FN_NATIVE(([title, body, kind]) => {
      dialogs.push({title: title.value, body: body.value, kind: kind.value, savedVisit: store[key]?.visits});
      return values.NULL;
    }),
    'Mk:confirm': values.FN_NATIVE(([title, body]) => {
      confirmations.push({title: title.value, body: body.value});
      return values.BOOL(answer);
    }),
    'Mk:api': values.FN_NATIVE(([route, params]) => {
      if (route.value === 'emojis') {
        const entries = fetched ?? catalog;
        return entries.length ? utils.jsToVal({emojis:entries}) : values.ERROR('request_failed');
      }
      assert.equal(route.value, 'pages/show');
      assert.deepEqual(utils.valToJs(params), {username: 'shunnag_sub', name: 'nyanpuppu-fishing-tide'});
      const feed = typeof raw === 'function' ? raw() : raw;
      return feed === null ? values.ERROR('request_failed') : utils.jsToVal({content: [{}, {type:'text', text:feed}]});
    }),
    'Ui:render': values.FN_NATIVE(([tree]) => {
      root = tree;
      refresh();
      return values.NULL;
    }),
  };
  for (const name of ['text', 'mfm', 'container', 'folder', 'buttons', 'button', 'select', 'textarea', 'textInput', 'postFormButton']) {
    host['Ui:C:' + name] = values.FN_NATIVE(([def]) => {
      if (['mfm','container','folder','buttons','button','select'].includes(name)) {
        def.value.set('update',values.FN_NATIVE(([changes]) => {
          for (const [key,value] of changes.value) def.value.set(key,value);
          if (root) refresh();
          return values.NULL;
        }));
      }
      return def;
    });
  }
  const vm = new Interpreter(host, {irqRate: 0});
  // Keep the next midnight callback on the game's clock, independent of the Node process clock.
  vm.vars['Async:timeout'].value = values.FN_NATIVE(([delay,callback]) => {
    const handle = {delay:delay.value,callback};
    midnightTimer = handle;
    return values.FN_NATIVE(() => {
      if (midnightTimer === handle) midnightTimer = undefined;
      return values.NULL;
    });
  });
  await vm.exec(program);
  const invoke = (name, ...args) => vm.execFnSimple(vm.scope.get(name), args);
  const button = label => {
    const found = current.find(v => v.value.get('onClick') && v.value.get('text').value.startsWith(label));
    assert.ok(found, '画面上のボタン ' + label);
    return found.value;
  };
  const baitPicker = () => current.find(w => w.value.get('label')?.value === '🍮 餌を替える')?.value;
  return {
    history, dialogs, confirmations, store, button, invoke,
    midnightDelay: () => midnightTimer?.delay,
    fireMidnight: () => vm.execFnSimple(midnightTimer.callback,[]),
    folder: () => current.find(w => w.value.get('title')?.value === '🎣 今の装備').value,
    baitPicker, selectBait: tier => vm.execFnSimple(baitPicker().get('onChange'), [values.STR(String(tier))]),
    titleHeading: () => current.find(w => w.value.get('text')?.value.includes('釣りにゃぷ日誌')).value,
    confirm: value => { answer = value; },
    code: () => current.find(w => w.value.get('label')?.value === 'コピーして保管するコード').value.get('default').value,
    paste: text => vm.execFnSimple(current.find(w => w.value.has('onInput')).value.get('onInput'), [values.STR(text)]),
    draft: () => current.find(widget => widget.value.has('form'))?.value.get('form').value.get('text').value,
    bookSize: () => vm.scope.get('log').value.get('book').value.size,
    field: name => utils.valToJs(vm.scope.get('log').value.get(name)),
    state: name => utils.valToJs(vm.scope.get(name)),
    sticker: index => vm.execFnSimple(current.find(w=>w.value.has('onClickEv')).value.get('onClickEv'),[values.STR('s'+index)]),
    log: () => utils.valToJs(vm.scope.get('log')),
    click: label => vm.execFnSimple(button(label).get('onClick'), []),
    call: async (name,...args) => utils.valToJs(await invoke(name,...args.map(utils.jsToVal))),
    async roll(method, rolls) {
      const draw = values.FN_NATIVE(([min,max]) => {
        const n = rolls.shift();
        assert.ok(min.value <= n && n <= max.value, n + ' outside ' + [min.value,max.value]);
        return values.NUM(n);
      });
      const haul = utils.valToJs(await invoke('roll', values.NUM(method), draw));
      assert.equal(rolls.length, 0);
      return haul;
    },
  };
}

test('public feed, offline and malformed replacements preserve the last good tide', async () => {
  const store = {};
  const game = await open(store, sample);
  assert.equal(store[cache], sample);
  for (const bad of [null, '', sample.replace('blobcat\n', '$[x2\n'), sample.replace('NYAPOND/1','NYAPOND/9')]) {
    const g = await open(store, bad);
    assert.equal(store[cache], sample);
    await g.click('コレクション');
    assert.deepEqual(g.state('pools')[0],['blobcat']);
  }
  assert.equal(await game.call('decodeFeed', sample.slice(0, -12)), null);
  const local = await open();
  await local.click('コレクション');
  assert.deepEqual(local.state('pools'),local.state('homePools'));
});

const cheeks = 'meow_googlycheeks';
const words = ['チーク','ほっぺ','hoppe','てれ','tere','にぇんにょん','nyennyon'];
const testCatalog = [{name: cheeks, aliases: JSON.stringify(words)}, {name: 'rain_boots', aliases: ['長靴','ながぐつ']}];
const caught = (name, size, section = 0) => ({name, section, icon: ':' + name + ':', size, pay: 4});
const knownTackle = (worn, coins = 0) => ({coins, turns: 3, owned: [...worn], worn: [...worn], book: {}});
const dayMs = 86_400_000;

test('both casts consume one stamina, show exhaustion and reopen across JST midnight on the pond', async t => {
  let now=Date.parse('2026-12-03T23:59:55+09:00');
  t.mock.method(Date,'now',()=>now);
  const previous=(await open({},sample)).log();
  delete previous.spent;
  delete previous.drinks;
  const g=await open({[key]:previous},sample);
  assert.equal(await g.call('staminaLeft'),10);
  const views = Array(6).fill('}]|sdnif",0:"level",0:"egats"{').join(',');
  const old = 'NYAF3.96fe356b.]]'+views+'[,][,}{,}{,1-,0,09702,]+,+,]1,1,1,1,1,1,1[,+[,]*,*,*,]0,0,0,0,0,0,0[,][[,*,*,16,97[';
  const imported = await g.call('unpackLog',old);
  assert.deepEqual([imported.coins,imported.turns,imported.spent,imported.drinks],[79,61,0,0]);
  await g.click('釣りをする');
  const draw=values.FN_NATIVE(([a])=>a);
  for (let i=0;i<8;i++) await g.invoke('land',await g.invoke('castHaul',values.NUM(0),draw));
  await g.click('投げる');
  await g.click('落とす');
  const last=g.log();
  assert.equal(last.spent,10);
  assert.equal(last.turns,10);
  assert.match(g.history.at(-1),/疲れて竿を振れないにゃ/);
  assert.match(g.history.at(-1),/:ablob_hotmelt:/);
  assert.doesNotMatch(g.history.at(-1),/\n投げる\n/);
  for (const method of [0,1]) await g.call('fish',method);
  assert.deepEqual(g.log(),last);
  assert.equal((await open(g.store,sample)).field('spent'),10);
  assert.equal(g.midnightDelay(),5000);
  now+=5000;
  await g.fireMidnight();
  assert.match(g.history.at(-1),/体力 10\/10/);
  assert.doesNotMatch(g.history.at(-1),/疲れて竿を振れない/);
  assert.equal(g.log().visits,last.visits);
  await g.click('落とす');
  assert.equal(g.log().spent,1);
  assert.equal(g.log().visits,last.visits+1);
});

test('owned strength levels grant permanent capacity and a failed sea lookup is free',async () => {
  const seed=(await open({[oldKey]:knownTackle([2,5,0,0,0],100000)},sample)).log();
  seed.levels[0]=[50,59,10,100,100];
  seed.worn[0]=0;
  seed.spent=10;
  const g=await open({[key]:seed},sample);
  assert.equal(await g.call('staminaLeft'),1);
  await g.call('train',0,2,10,1);
  assert.equal(await g.call('staminaLeft'),2);
  await g.call('equip',0,2);
  assert.equal(await g.call('staminaLeft'),2);
  const draw=values.FN_NATIVE(([lo,hi])=>hi);
  const haul=await g.invoke('castHaul',values.NUM(1),draw);
  assert.equal(haul.value.get('section').value,-1);
  assert.equal(g.field('spent'),10);
  seed.owned[0]=4;
  seed.levels[0].fill(100);
  assert.equal(await g.call('staminaCap',seed),50);
});

test('recovery drinks sell only at zero stamina, square the NP price and keep same-day backup and shop state',async t => {
  let now=Date.parse('2026-12-03T23:59:55+09:00');
  t.mock.method(Date,'now',()=>now);
  const seed=(await open({},sample)).log();
  seed.coins=50000000000;
  const g=await open({[key]:seed},sample);
  await g.call('openShop');
  assert.doesNotMatch(g.history.at(-1),/回復薬を飲む/);
  const draw=values.FN_NATIVE(([lo])=>lo);
  const cast = async () => g.invoke('land',await g.invoke('castHaul',values.NUM(0),draw));
  for (const [bought,price] of [2,4,16,256,65536,4294967296].entries()) {
    for (let i=0;i<9;i++) await cast();
    await g.call('shop');
    assert.equal(await g.call('staminaLeft'),1);
    assert.doesNotMatch(g.history.at(-1),/回復薬を飲む/);
    const before=g.log();
    assert.equal(await g.call('drink',price),false);
    assert.deepEqual(g.log(),before);
    await cast();
    await g.call('shop');
    assert.ok(g.button('回復薬').get('text').value.includes(price+' NP'));
    if (bought) assert.equal(await g.call('drink',2),false);
    const balance=g.field('coins');
    await g.click('回復薬');
    assert.equal(g.field('coins'),balance-price*10);
    assert.equal(g.field('drinks'),bought+1);
    assert.equal(await g.call('staminaLeft'),10);
    assert.match(g.history.at(-1),/体力が全回復したにゃ！.*:blobcat_beer_drinking:/s);
    assert.doesNotMatch(g.history.at(-1),/回復薬を飲む/);
    assert.equal(await g.call('drink',price),false);
  }
  const packed=await g.call('packLog',g.log());
  const restored=await open({[key]:await g.call('unpackLog',packed)},sample);
  assert.equal(restored.field('drinks'),6);
  assert.equal(restored.field('spent'),0);
  for (let i=0;i<10;i++) await cast();
  await g.call('shop');
  assert.match(g.button('回復薬').get('text').value,/2⁶⁴/);
  assert.equal(g.button('回復薬').get('disabled').value,true);
  now+=5000;
  await g.fireMidnight();
  assert.doesNotMatch(g.history.at(-1),/回復薬を飲む/);
  assert.equal(await g.call('drinkPrice'),2);
  const poor=await open({[key]:{...seed,day:g.field('day')+1,spent:10,drinks:1,coins:39}},sample);
  await poor.click('釣りをする');
  assert.match(poor.history.at(-1),/:blob_mu:/);
  await poor.click('強化');
  assert.equal(poor.button('回復薬').get('disabled').value,true);
  assert.equal(await poor.call('drink',4),false);
  assert.equal(poor.field('coins'),39);
});

test('pond equipment folds away and the bait picker equips only available bait without consuming it', async () => {
  const start = await open({[oldKey]:knownTackle([1,1,1,1,3])}, sample);
  const saved = start.log();
  saved.stock[4] = [0,1,0,7,0];
  for (const [slot,level] of [5,29,31,60].entries()) saved.levels[slot][1] = level;
  const g = await open({[key]:saved}, sample);
  await g.click('釣りをする');
  assert.equal(g.folder().get('opened').value,false);
  const summary = () => g.folder().get('children').value[0].value.get('text').value;
  for (const label of ['両手もち Lv.5','柳ののべ竿 Lv.29','木綿の糸 Lv.31','銀の小針 Lv.60','焼きプリン ×7']) {
    assert.ok(summary().includes(label));
  }
  assert.equal(g.baitPicker().get('default').value,'3');
  assert.deepEqual(utils.valToJs(g.baitPicker().get('items')).map(i=>i.text),['餌なし','パンくず ×1','焼きプリン ×7']);
  for (const [tier,expected] of [[2,3],[1,1],[0,0],[3,3]]) {
    await g.selectBait(tier);
    assert.equal(g.field('worn')[4],expected);
    assert.equal(g.baitPicker().get('default').value,String(expected));
    assert.deepEqual(g.field('stock')[4],saved.stock[4]);
  }
  assert.doesNotMatch(summary(), /焼きプリン Lv/);
  assert.equal((await open(g.store,sample)).field('worn')[4],3);
});

test('simultaneous breakage and empty bait offer carried gear or the exact shop shelf, once per cast', async () => {
  const start = await open({[oldKey]:knownTackle([1,2,2,2,2],1000)},sample);
  const saved = start.log();
  for (const slot of [1,2,3,4]) {
    saved.worn[slot]=1;
    saved.stock[slot][1]=1;
  }
  const g = await open({[key]:saved},sample);
  await g.click('釣りをする');
  await g.click('投げる');
  const after = g.log();
  assert.equal(after.turns,saved.turns+1);
  assert.deepEqual(after.worn,[1,0,0,0,0]);
  assert.ok(g.draft());
  assert.match(g.history.at(-1),/次の釣り竿はどうする/);
  await g.call('fish',0);
  assert.deepEqual(g.log(),after);
  await g.click('カワセミ竿 Lv.');
  assert.match(g.history.at(-1),/次の糸はどうする/);
  await g.click('道具屋へ');
  assert.match(g.history.at(-1),/木綿の糸　Lv.1\/100.*破損/);
  await g.click('釣り場へ');
  assert.match(g.history.at(-1),/次の糸はどうする/);
  await g.click('道具屋へ');
  await g.click('買い直す');
  assert.match(g.history.at(-1),/次の針はどうする/);
  await g.click('曲げクリップ Lv.');
  assert.match(g.history.at(-1),/パンくずを使い切った！.*\n次の餌はどうする/s);
  await g.click('煮干し ×');
  assert.deepEqual(g.log().worn,[1,2,1,0,2]);
  assert.equal(g.field('stock')[2][1],50);
  assert.equal(g.field('coins'),after.coins-3);
  assert.equal(g.field('turns'),after.turns);
  assert.equal(g.baitPicker().get('default').value,'2');
  assert.deepEqual((await open(g.store,sample)).log(),g.log());
});

test('the last bait on a drop opens its shop, with a free way to keep fishing', async () => {
  const start = await open({[oldKey]:knownTackle([0,0,0,0,1])},sample);
  const saved = start.log();
  saved.stock[4][1]=1;
  const g = await open({[key]:saved},sample);
  await g.click('釣りをする');
  await g.click('落とす');
  await g.click('道具屋へ');
  assert.match(g.history.at(-1),/パンくず.*残り 0個/);
  assert.equal(g.button('パンくず ×0　✓').get('primary').value,true);
  assert.equal(g.button('からっぽ').get('primary').value,false);
  await g.click('釣り場へ');
  await g.click('餌なしで続ける');
  assert.ok(g.button('落とす'));
  assert.equal(g.baitPicker(),undefined);
  await g.click('🍮 餌を買う');
  assert.match(g.history.at(-1),/パンくず.*残り 0個/);
  assert.ok(g.button('パンくずを10個買う'));
});

test('the bait shelf marks the empty bait being bought while another bait is equipped', async () => {
  const start = await open({[oldKey]:knownTackle([0,0,0,0,3],100)},sample);
  const saved = start.log();
  saved.worn[4]=2;
  saved.stock[4]=[0,0,6,0,0];
  const g = await open({[key]:saved},sample);
  await g.click('釣りをする');
  const atPond = g.log();
  await g.click('強化');
  for (const name of ['パンくず','焼きプリン']) {
    await g.click(name+' ×0');
    assert.equal(g.button(name+' ×0　✓').get('primary').value,true);
    assert.equal(g.button('煮干し ×6　使用中').get('primary').value,false);
    assert.equal(g.button(name+'を10個買う').get('primary').value,true);
    assert.equal(g.button('＋ 星砂こんぺい糖').get('primary').value,false);
    assert.equal(g.history.at(-1).split('✓').length-1,1);
    assert.deepEqual(g.log(),atPond);
  }
  await g.click('焼きプリンを10個買う');
  assert.deepEqual(g.field('stock')[4],[0,0,6,10,0]);
  assert.equal(g.field('worn')[4],3);
  assert.equal(g.field('coins'),saved.coins-16);
  assert.equal(g.button('焼きプリン ×10　✓').get('primary').value,true);
  assert.doesNotMatch(g.history.at(-1),/煮干し ×6　使用中/);
});

test('the journal title grows ornaments with training, including stowed or broken tackle', async () => {
  const fresh=await open();
  const title='釣りにゃぷ日誌';
  assert.equal(fresh.titleHeading().get('size').value,1.25);
  assert.equal(fresh.titleHeading().get('text').value,title);
  const star='$[fg.color=C99540 ✦]';
  for (const [slot,level,left,right,accent] of [
    [0,2,':sakura:',':sakura:',''], [1,25,':sakura:',':blobcat_swim:',''],
    [2,50,':sakura:',':blobcat_swim:',star], [3,75,':meteor_falling:',':blobcat_swim:',star],
    [1,100,':meteor_falling:',':blobcat_king:',star],
  ]) {
    const saved=fresh.log();
    saved.owned[slot]=1;
    saved.levels[slot][1]=level-1;
    saved.coins=100_000;
    const g=await open({[key]:saved});
    const previous=g.titleHeading().get('text').value;
    await g.call('train',slot,1,level-1,1);
    await g.click('釣り場へ');
    await g.click('タイトルへ');
    const expected=accent+left+' '+title+' '+right+accent;
    assert.notEqual(previous,expected);
    assert.equal(g.titleHeading().get('text').value,expected);
    assert.equal((await open(g.store)).titleHeading().get('text').value,expected);
  }
});

test('casting and dropping keep the controls above the catch through every animation frame', async () => {
  const g=await open({[oldKey]:knownTackle([1,5,1,1,1])},sample,testCatalog);
  await g.click('釣りをする');
  const background=await g.call('backdrop',5);
  const folder=g.folder();
  const picker=g.baitPicker();
  for (const button of ['投げる','落とす']) {
    const start=g.history.length;
    await g.click(button);
    const frames=g.history.slice(start);
    assert.ok(frames.some(s=>s.includes(button==='投げる'?'rotate.deg=-25':'position.y=-0.4')));
    assert.ok(frames.some(s=>s.includes('bounce.speed=0.7s') && s.includes('scale.x=1.8,y=1.8')));
    for (const s of frames) {
      assert.ok(s.includes(background+'\n$[position.x=-4.5,y=-6.2 $[x2 '));
      const water=s.split('\n$[position.x=2,y=-6 ')[1].split('</center>')[0];
      assert.ok(water.endsWith(':rainbowshark:]') && !water.includes('$[x2 '));
      assert.ok(!s.includes('$[tada'));
      assert.match(s,/投げる\n落とす\n強化/);
      if (s.includes('自慢する')) assert.ok(s.indexOf('タイトルへ')<s.indexOf('自慢する'));
    }
    assert.equal(g.folder(),folder);
    assert.equal(g.baitPicker(),picker);
  }
});

test('first cast, named bait, mirrored tags and deliberate sharing from either screen', async () => {
  const g = await open({}, sample, testCatalog);
  assert.match(g.history.at(-1), /釣りにゃぷ日誌.*\nにゃんぷっぷ〜、今日はなに釣る？/);
  assert.doesNotMatch(g.history.at(-1), /来場印|1\/7/);
  await g.click('コレクション');
  assert.match(g.history.at(-1), /0種/);
  assert.equal(g.draft(), undefined);
  await g.click('釣り場へ');
  await g.click('強化');
  assert.equal(g.button('＋ パンくず').get('disabled').value,true);
  await g.click('釣り場へ');
  const first = g.click('投げる');
  await new Promise(resolve => setTimeout(resolve, 40));
  await g.call('fish',1);
  await first;
  assert.deepEqual([g.log().coins,g.log().turns,g.log().stock[4][1]], [1,1,0]);
  assert.match(g.history.at(-1), /桟橋の長靴/);
  assert.match(g.history.at(-1), /タグ：長靴, ながぐつ/);
  assert.ok(g.history.some(s => s.includes('rotate.deg=-25')));
  assert.ok(g.history.some(s => s.includes('bounce.speed=0.45s :rain_boots:')));
  assert.ok(g.history.some(s => s.includes('x2 :rain_boots:') && s.includes('長靴、釣れたにゃ！') && s.includes(':blobcat_kirakira:')));
  assert.ok(g.draft().includes(':rain_boots:') && g.draft().endsWith('#釣りにゃぷ日誌 ' + playUrl));
  for (let i=0;i<2;i++) await g.call('land',await g.roll(0,[]));
  await g.click('強化');
  await g.click('＋ パンくず');
  assert.equal(g.log().stock[4][1],10);
  await g.click('釣り場へ');
  await g.call('land', caught(cheeks,23));
  await g.call('pond');
  assert.ok(g.history.at(-1).includes('タグ：' + words.join(', ')));
  assert.match(g.draft(), /meow_googlycheeks: が釣れた！　23 cm/);
  await g.call('land', caught(cheeks,9,1));
  await g.click('コレクション');
  assert.doesNotMatch(g.history.at(-1),/落とし釣り|投げ釣り/);
  assert.ok(g.history.at(-1).includes('タグ：' + words.join(', ')));
  assert.match(g.draft(), /×2　最大 23 cm/);
  assert.ok(g.draft().endsWith('#釣りにゃぷ日誌 ' + playUrl));
  await g.sticker(1);
  assert.match(g.draft(), /:rain_boots:/);
  await g.click('釣り場へ');
  await g.click('強化');
  await g.click('からっぽ');
  await g.click('釣り場へ');
  await g.click('落とす');
  assert.ok(g.history.some(s => s.includes('position.y=-0.4')));
  assert.equal(g.log().stock[4][1],8);
  const again = await open(g.store,sample,testCatalog);
  assert.equal(again.log().visits,0);
  assert.equal(again.log().worn[4],0);
});

test('postcards register only the six ponds actually entered and keep their visit order', async () => {
  const start = await open({[oldKey]:knownTackle([4,6,4,4,4])}, sample, testCatalog);
  const saved = start.log();
  saved.worn.fill(0);
  saved.turns=0;
  saved.visitedPlaces=[];
  const g = await open({[key]:saved},sample,testCatalog);
  const names = g.state('zones');
  await g.click('コレクション');
  await g.click('釣り場');
  assert.match(g.history.at(-1),/訪れた釣り場　0 \/ 6か所/);
  assert.ok(names.every(name=>!g.history.at(-1).includes(name)));
  assert.equal(g.draft(),undefined);
  await g.click('釣り場へ');
  const gearChanges = [[[4,1]],[[1,4]],[[0,4],[2,1]],[[2,3],[3,3]],[[1,5]]];
  for (const [i,changes] of gearChanges.entries()) {
    const entered = Array.from({length:i+1},(_,id)=>id);
    await g.click('強化');
    for (const [slot,tier] of changes) {
      await g.click(g.state('gear')[slot].name);
      await g.click(g.state('gear')[slot].items[tier]);
    }
    assert.deepEqual(g.field('visitedPlaces'),entered);
    await g.click('釣り場へ');
    assert.deepEqual(g.store[key].visitedPlaces,[...entered,i+1]);
  }
  const before = g.log();
  await g.click('コレクション');
  assert.deepEqual(g.state('shelf'),[0,1,2,3,4,5]);
  assert.match(g.history.at(-1),/星海　✓/);
  for (const [id,name] of names.entries()) {
    await g.click(name);
    assert.equal(g.button(name+'　✓').get('primary').value,true);
    assert.ok(g.history.at(-1).includes(await g.call('backdrop',id)));
    assert.ok(g.draft().includes(name) && g.draft().includes('6 / 6か所'));
  }
  await g.click('珍事件');
  await g.click('釣り場');
  await g.click('釣り場へ');
  assert.deepEqual(g.log(),before);
  assert.deepEqual((await open(g.store)).field('visitedPlaces'),before.visitedPlaces);
});

test('old logs and NYAF1 backups recover confirmed places without guessing from owned gear', async t => {
  t.mock.method(Date,'now',()=>Date.parse('2026-12-03T12:00:00+09:00'));
  const g = await open();
  // Written by the released NYAF1 encoder with a weekly shoal and a broken star rod.
  const old = 'NYAF1.6fab231c.]}]0~stoob_niar@,}{,0071,0,09702,]+,+,]1,1,1,1,1,1,1[,+[,]]0,0,0,3,0[,*,*,]0,0,062,571,001,06,0[,][[,*,]1,0,0,5,0[,02,001[';
  const decoded = await g.call('unpackLog',old);
  assert.deepEqual(decoded.visitedPlaces,[0,5]);
  const legacy={...decoded};
  delete legacy.visitedPlaces;
  const migrated=await open({[key]:legacy});
  assert.deepEqual(migrated.store[key],decoded);
  const shore=await open({[key]:{...legacy,shoalWeek:-1}});
  assert.deepEqual(shore.field('visitedPlaces'),[0]);
  await g.click('コレクション');
  await g.click('バックアップ・復元');
  await g.click('コードから復元');
  await g.paste(old);
  g.confirm(true);
  await g.click('内容を確認');
  await g.click('釣り場');
  assert.match(g.history.at(-1),/訪れた釣り場　2 \/ 6か所/);
  assert.ok(g.draft().includes('星海'));
  assert.doesNotMatch(g.history.at(-1),/ひげの浅瀬|ラムネの淵/);
});

test('each fishing spot reveals its four distinct postcards in order, even with max-level gear', async () => {
  const worn = [[0,0,0,0,0],[0,1,0,0,0],[1,1,1,1,1],[2,2,2,2,2],[3,3,3,3,3],[0,5,0,0,0]];
  const start = await open({[oldKey]:knownTackle([4,6,4,4,4])});
  let saved = start.log();
  saved.visitedPlaces = [];
  for (let tier=1; tier<saved.stock[4].length; tier++) saved.stock[4][tier] = 20;
  saved.levels.forEach(row => row.fill(100));
  const pictures = new Set();
  for (const [spot, loadout] of worn.entries()) {
    saved.worn = loadout;
    const g = await open({[key]:saved}, null, testCatalog);
    const cards = g.state('postcards')[spot];
    await g.click('釣りをする');
    for (const [stage, card] of cards.entries()) {
      const art = await g.call('backdrop',spot,stage);
      assert.ok(!pictures.has(art));
      pictures.add(art);
      assert.ok(g.history.at(-1).includes(art) && g.history.at(-1).includes(card[0]));
      await g.click('コレクション');
      await g.click('釣り場');
      assert.ok(g.draft().includes(card[0]) && g.draft().includes(card[1]));
      assert.ok(g.draft().includes('絵はがき '+(spot*4+stage+1)+' / 24枚'));
      if (stage > 0) {
        await g.click(cards[0][0]);
        assert.ok(g.history.at(-1).includes(await g.call('backdrop',spot,0)));
        assert.ok(g.draft().includes(cards[0][0]));
      }
      if (stage < 3) assert.ok(!g.history.at(-1).includes(cards[stage+1][0]));
      await g.click('釣り場へ');
      assert.equal(g.field('placeViews')[spot].stage,stage);
      if (stage === 3) break;
      const count = [1,3,5][stage];
      for (let i=0; i<count; i++) {
        const haul = spot === 0 ? {section:2,name:'rain_boots',size:0,pay:1,icon:':rain_boots:'} :
          spot === 5 ? {section:4,names:['fish_'+i],sizes:[24],tideWeek:0,pay:54} : caught('fish_'+i,24,i%2);
        await g.call('land',haul);
        if (spot !== 0 && i === 0 && stage > 0) {
          await g.call('land',haul);
          assert.deepEqual(g.field('placeViews')[spot].finds,['fish_0']);
        }
        if (i < count-1) {
          await g.call('pond');
          assert.equal(g.field('placeViews')[spot].stage,stage);
        }
      }
      await g.call('pond');
      assert.deepEqual(g.field('placeViews')[spot],{stage:stage+1,level:0,finds:[]});
    }
    saved = g.log();
  }
  assert.equal(pictures.size,24);
});

test('the level and catch gates both apply locally, including a last-bait cast and a large shoal', async () => {
  const start = await open({[oldKey]:knownTackle([0,5,0,0,1])});
  const saved = start.log();
  saved.worn[1] = 0;
  saved.stock[4][1] = 2;
  saved.levels[0][0] = 16; // 19/4, just below the first threshold
  const g = await open({[key]:saved});
  await g.click('釣りをする');
  await g.call('land',caught('clover',15));
  await g.call('pond');
  assert.deepEqual(g.field('placeViews')[1],{stage:0,level:4,finds:['clover']});
  const progress = g.log();
  progress.levels[0][0]++;
  const trained = await open({[key]:progress});
  await trained.click('釣りをする');
  assert.equal(trained.field('placeViews')[1].stage,0);
  await trained.call('land',caught('clover',18));
  await trained.call('pond');
  assert.equal(trained.field('worn')[4],0);
  assert.deepEqual(trained.field('placeViews')[1],{stage:0,level:5,finds:['clover']});
  assert.deepEqual(trained.field('placeViews')[0],{stage:0,level:0,finds:[]});
  const code = await trained.call('packLog',trained.log());
  const returned = await open({[key]:await trained.call('unpackLog',code)});
  await returned.click('釣りをする');
  await returned.click('強化');
  await returned.click('釣り竿');
  await returned.click('柳ののべ竿');
  await returned.click('釣り場へ');
  assert.deepEqual(returned.field('placeViews')[1],{stage:1,level:0,finds:[]});
  const seaSave = returned.log();
  seaSave.worn[1] = 5;
  seaSave.levels.forEach(row=>row.fill(100));
  const sea = await open({[key]:seaSave});
  await sea.click('釣りをする');
  await sea.call('land',{section:-1});
  assert.deepEqual(sea.field('placeViews')[5],{stage:0,level:0,finds:[]});
  const names = Array.from({length:32},(_,i)=>'catch_'+i);
  await sea.call('land',{section:4,names,sizes:names.map(()=>34),tideWeek:1,pay:60});
  await sea.call('pond');
  await sea.call('pond');
  assert.deepEqual(sea.field('placeViews')[5],{stage:1,level:0,finds:[]});
});

test('NYAF2 imports each visited base postcard without granting later scenery from old gear or catches', async () => {
  const g = await open();
  const old = 'NYAF2.ad2e009e.]]5,2,0[,}]0,21|stoob_niar@,}{,1-,0,09702,]]1,1,1,1,001[,]1,1,1,1,001[,]1,1,1,1,1,1,001[,]1,1,1,1,001[[,]*,*,*,]0,0,0,0,0,0,0[,][[,*,*,21,0[';
  const decoded = await g.call('unpackLog',old);
  assert.deepEqual(decoded.visitedPlaces,[0,2,5]);
  const local = {...decoded};
  delete local.placeViews;
  const migrated = await open({[key]:local});
  assert.deepEqual(migrated.log(), decoded);
  await migrated.click('釣りをする');
  assert.equal(migrated.field('placeViews')[0].stage,0);
  await migrated.click('落とす');
  assert.deepEqual(migrated.field('placeViews')[0],{stage:1,level:0,finds:[]});
  await migrated.click('コレクション');
  await migrated.click('釣り場');
  assert.match(migrated.draft(),/絵はがき 4 \/ 24枚/);
});

test('one album sticker is marked and its preview follows selection, pages and tabs', async () => {
  const entries=Array.from({length:13},(_,i)=>({name:'album_'+i,aliases:['札'+i]}));
  const g=await open({},sample,entries);
  await g.click('コレクション');
  assert.doesNotMatch(g.history.at(-1),/✓/);
  for (const [i,item] of entries.entries()) await g.call('land',caught(item.name,i+10));
  await g.call('land',{section:3,key:'E0',icon:':murakamisan_shock:',story:'桟橋の向こうで悲鳴',pay:0});
  await g.click('絵文字');
  function assertSelected(index,name) {
    const view=g.history.at(-1);
    assert.equal(view.split('✓').length-1,1);
    const cell=view.split('✓')[0].split('$[clickable.ev=').at(-1);
    assert.ok(cell.startsWith('s'+index+' ') && cell.includes('$[x2 :'+name+':]'));
    assert.ok(view.includes('$[x3 :'+name+':]'));
    assert.ok(g.draft().includes(':'+name+':'));
  }
  assertSelected(0,'album_12');
  assert.match(g.history.at(-1),/:fugu:　釣りにゃぷランク 2　<small>次まであと87種/);
  await g.sticker(4);
  assertSelected(4,'album_8');
  assert.match(g.history.at(-1),/タグ：札8/);
  await g.click('次の頁');
  assertSelected(0,'album_0');
  await g.click('前の頁');
  assertSelected(0,'album_12');
  await g.click('珍事件');
  assertSelected(0,'murakamisan_shock');
});

test('album drafts share distinct current emoji species or incidents from the selected tab', async () => {
  const catalog=[{name:cheeks},{name:'fugu'},{name:'rain_boots'}];
  const g=await open({},sample,[],catalog);
  await g.call('land',caught(cheeks,21));
  await g.call('land',caught(cheeks,12));
  await g.call('land',caught('retired',18));
  await g.click('コレクション');
  await g.sticker(1);
  assert.ok(g.draft().includes(':'+cheeks+':　×2　最大 21 cm'));
  const progress='絵文字収集率　1 / 3種（33.333%）';
  assert.match(g.history.at(-1),/:blobcat_fishing:　釣りにゃぷランク 1　<small>次まであと8種/);
  assert.ok(g.draft().includes(progress) && g.history.at(-1).includes(progress));
  for (const name of ['fugu','rain_boots']) await g.call('land',caught(name,14));
  await g.click('絵文字');
  assert.ok(g.draft().includes('絵文字収集率　3 / 3種（100%）'));
  for (let i=0;i<2;i++) await g.call('land',{section:3,key:'E0',icon:':murakamisan_shock:',story:'桟橋の向こうで悲鳴',pay:0});
  await g.click('珍事件');
  assert.ok(g.draft().includes('珍事件収集率　1 / 22種（4.545%）'));
  assert.doesNotMatch(g.draft(),/絵文字収集率/);
  const offline=await open(g.store,sample);
  await offline.click('コレクション');
  assert.ok(offline.draft().includes('絵文字の記録　4種'));
  assert.doesNotMatch(offline.draft(),/%|NaN/);
});

test('50–500 use lifetimes, bait packs, switching and replacing exhausted tools', async () => {
  const g = await open({[oldKey]:knownTackle([1,1,1,1,1],500)},sample,testCatalog);
  assert.equal(g.log().stock[4][1],20);
  const gear = g.state('gear');
  for (const part of gear.slice(1,4)) for (const uses of part.uses.slice(1)) assert.ok(uses >= 50 && uses <= 500);
  await g.call('land', {section:-1});
  assert.deepEqual(g.log().stock.map(row=>row[1]), [undefined,60,50,50,20]);
  await g.call('land',await g.roll(1,[1,0]));
  assert.deepEqual(g.log().stock.map(row=>row[1]), [undefined,59,49,49,19]);
  await g.call('openShop');
  await g.click('釣り竿');
  await g.click('竹ざお');
  const boot = {section:2, name:'rain_boots', icon:':rain_boots:', size:0, pay:1};
  for (let i=0; i<49; i++) await g.call('land',boot);
  assert.deepEqual(g.log().worn,[1,0,0,0,0]);
  assert.equal(g.log().stock[1][1],59);
  await g.click('柳ののべ竿');
  for (let i=0;i<59;i++) await g.call('land',boot);
  assert.equal(g.log().worn[1],0);
  await g.click('柳ののべ竿');
  assert.match(g.history.at(-1),/破損/);
  await g.click('買い直す');
  assert.equal(g.log().worn[1],1);
  assert.equal(g.log().stock[1][1],60);
  await g.click('強化');
  await g.click('餌');
  await g.click('パンくず');
  await g.click('パンくずを10個買う');
  await g.click('パンくずを10個買う');
  assert.equal(g.log().stock[4][1],20);
  await g.click('＋ 煮干し');
  assert.equal(g.log().stock[4][2],10);
  assert.match(g.history.at(-1),/残り 10個/);
  assert.doesNotMatch(g.history.at(-1),/Lv\.|育てる/);
  const balance = g.log().coins;
  await g.call('buy',4,2,true);
  await g.call('buy',4,4,false);
  assert.equal(g.log().coins,balance);
});

test('rod, line and hook retain their individual levels after breaking, reopening and rebuying', async () => {
  const g=await open({[oldKey]:knownTackle([0,1,1,1,0],5000)},sample,testCatalog);
  const slots=['釣り竿','糸','針'];
  const names=['柳ののべ竿','木綿の糸','銀の小針'];
  await g.call('openShop');
  for (const [i,slot] of slots.entries()) {
    await g.click(slot);
    for (let next=2;next<=i+2;next++) await g.click('Lv.'+next+'に育てる');
  }
  const boot={section:2,name:'rain_boots',icon:':rain_boots:',size:0,pay:1};
  for (let i=0;i<60;i++) await g.call('land',boot);
  assert.deepEqual(g.field('worn').slice(1,4),[0,0,0]);
  for (let slot=1;slot<=3;slot++) assert.equal(g.field('stock')[slot][1],0);
  const again=await open(g.store,sample,testCatalog);
  await again.call('openShop');
  for (const [i,slot] of slots.entries()) {
    await again.click(slot);
    await again.click(names[i]);
    assert.match(again.history.at(-1),/破損/);
    await again.click('買い直す');
    assert.ok(again.history.at(-1).includes(names[i]+'　Lv.'+(i+2)+'/100'));
    assert.equal(again.field('stock')[i+1][1],again.state('gear')[i+1].uses[1]);
    assert.equal(again.field('worn')[i+1],1);
  }
});

test('both fishing buttons show wear before each tool breaks and only broken items can be replaced', async () => {
  const start=await open({[oldKey]:knownTackle([0,2,2,2,1],1000)},sample,testCatalog);
  const saved=start.log();
  const gear=start.state('gear');
  for (const slot of [1,2,3]) {
    saved.worn[slot]=1;
    saved.stock[slot][1]=7;
    saved.stock[slot][2]=0;
  }
  const g=await open({[key]:saved},sample,testCatalog);
  const boot={section:2,name:'rain_boots',icon:':rain_boots:',size:0,pay:1};
  for (const slot of [1,2,3]) {
    await g.call('setRack',slot);
    assert.doesNotMatch(g.history.at(-1),/買い直す|買い足す/);
    const before=g.log();
    await g.call('buy',slot,1,false);
    assert.deepEqual(g.log(),before);
    await g.click(gear[slot].items[2]);
    assert.match(g.history.at(-1),/買い直す/);
    await g.click(gear[slot].items[1]);
  }
  await g.call('land',boot); // six uses left
  assert.equal(g.state('notice'),'');
  await g.click('釣り場へ');
  await g.click('落とす');
  for (const hint of ['ミシッ','毛羽立って','丸くなって']) {
    assert.ok(g.history.at(-2).includes(hint) && g.history.at(-1).includes(hint));
  }
  await g.call('land',boot);
  await g.call('land',boot);
  await g.click('投げる');
  for (const hint of ['ひび','ちぎれそう','ぐにゃっと']) {
    assert.ok(g.history.at(-2).includes(hint) && g.history.at(-1).includes(hint));
  }
  await g.call('land',boot);
  for (const slot of [1,2,3]) {
    const before=g.log();
    await g.call('buy',slot,1,false);
    assert.deepEqual(g.log(),before);
  }
  await g.call('land',boot);
  for (const slot of [1,2,3]) {
    assert.ok(g.state('replacements').some(item=>item.slot===slot && item.tier===1));
    assert.equal(g.field('worn')[slot],0);
  }
  const again=await open(g.store,sample,testCatalog);
  for (const slot of [1,2,3]) {
    await again.call('setRack',slot);
    await again.click(gear[slot].items[1]);
    const price=gear[slot].refills[1];
    const balance=again.field('coins');
    await again.click('買い直す');
    await again.call('buy',slot,1,false);
    assert.equal(again.field('stock')[slot][1],gear[slot].uses[1]);
    assert.equal(again.field('coins'),balance-price);
    assert.doesNotMatch(again.history.at(-1),/買い直す/);
  }
  await again.call('land',boot);
  assert.equal(again.state('notice'),'');
});

test('previously bought spares are used before replacement and repair removes wear hints', async () => {
  const start=await open({[oldKey]:knownTackle([0,1,1,1,0],100)},sample,testCatalog);
  const saved=start.log();
  const slots=[1,2,3];
  const gear=start.state('gear');
  for (const slot of slots) saved.stock[slot][1]=gear[slot].uses[1]+2;
  const g=await open({[key]:saved},sample,testCatalog);
  await g.call('useTackle');
  assert.match(g.state('notice'),/ひび/);
  await g.call('useTackle');
  for (const slot of slots) {
    assert.ok(g.state('replacements').some(item=>item.slot===slot && item.tier===1));
    assert.equal(g.field('worn')[slot],1);
    assert.equal(g.field('stock')[slot][1],gear[slot].uses[1]);
    assert.equal(await g.call('canRefill',slot,1),false);
  }
  await g.call('repairTackle');
  assert.equal(g.state('notice'),'');
  const before=g.log();
  for (const slot of slots) await g.call('buy',slot,1,false);
  assert.deepEqual(g.log(),before);
});

test('the next named item needs its own predecessor at Lv.50, including from an older save', async () => {
  const start=await open({[oldKey]:knownTackle([1,1,1,1,1],50000)}, sample);
  const saved=start.log();
  for (const row of saved.levels) {
    row[0]=100;
    row[1]=49;
  }
  const g=await open({[key]:saved}, sample);
  const gear=g.state('gear');
  for (const [slot,item] of gear.slice(0,4).entries()) {
    await g.call('setRack',slot);
    await g.click(item.items[0]);
    assert.ok(g.history.at(-1).includes('🔒 '+item.items[2]+'　·　'+item.items[1]+' Lv.50で入荷'));
    const before=g.log();
    await g.call('buy',slot,2,true);
    assert.deepEqual(g.log(),before);
    await g.click(item.items[1]);
    await g.click('Lv.50に育てる');
    await g.click(item.items[0]);
    const balance=g.field('coins');
    await g.click('＋ '+item.items[2]);
    await g.call('buy',slot,2,true);
    assert.equal(balance-g.field('coins'),item.costs[1]);
    assert.equal(g.field('worn')[slot],2);
    assert.equal(g.field('levels')[slot][2],1);
    assert.ok(g.history.at(-1).includes(item.items[2]+' Lv.50で入荷'));
  }
  const resumed=await open(g.store,sample);
  assert.deepEqual(resumed.log(),g.log());
  await resumed.call('setRack',4);
  await resumed.click('＋ 煮干し');
  assert.equal(resumed.field('stock')[4][2],10);
  const fresh=await open();
  await fresh.call('setRack',1);
  assert.ok(fresh.history.at(-1).includes('竹ざお Lv.50で入荷'));
});

test('old bait training is refunded once without changing tackle, bait stock or catches', async () => {
  const original=await open({[oldKey]:knownTackle([1,1,1,1,4],100)},sample,testCatalog);
  const saved=original.log();
  saved.levels[1][1]=37;
  saved.levels.push([2,12,1,100,4]);
  saved.stock[4][3]=0;
  saved.book['e/seen']=[2,41];
  const expected={...saved,levels:saved.levels.slice(0,4),coins:saved.coins+6+397+124575+31};
  const store={[key]:saved};
  const migrated=await open(store,sample,testCatalog);
  assert.deepEqual(migrated.log(),expected);
  assert.deepEqual(store[key],expected);
  await migrated.call('train',4,1,1,1);
  assert.deepEqual(migrated.log(),expected);
  assert.deepEqual((await open(store,sample,testCatalog)).log(),expected);
});

test('JST midnight, skipped visits, seventh stamp, and weekly school reset on Monday', async t => {
  const sunday = Date.parse('2026-12-06T23:59:59+09:00');
  const now = t.mock.method(Date,'now',()=>sunday);
  const g = await open({},sample,testCatalog);
  assert.deepEqual([g.dialogs.length,g.store[key].day,g.log().visits,g.log().owned[4],g.log().stock[4][1]], [0,await g.call('japanDay'),0,0,0]);
  assert.equal((await open(g.store)).dialogs.length,0);
  assert.deepEqual(await g.call('unpackLog',await g.call('packLog',g.log())),g.log());
  const sundayWeek = await g.call('week',await g.call('japanDay'));
  now.mock.mockImplementation(()=>sunday+1000);
  await g.click('釣りをする');
  assert.equal(g.log().visits,1);
  assert.deepEqual([g.dialogs[0].title,g.dialogs[0].kind,g.dialogs[0].savedVisit],['ログインボーナス','success',1]);
  assert.match(g.dialogs[0].body,/パンくず ×10/);
  assert.equal((await open(g.store)).dialogs.length,0);
  assert.equal(await g.call('week',await g.call('japanDay')),sundayWeek+1);
  for (let visit=2;visit<=7;visit++) {
    now.mock.mockImplementation(()=>sunday+dayMs*(visit+2));
    await g.call('title');
  }
  assert.deepEqual([g.log().visits,g.log().stock[4][1],g.log().coins],[7,80,50]);
  assert.doesNotMatch(g.history.at(-1) + JSON.stringify(g.dialogs), /来場印|[1-7]\/7/);
  assert.equal(g.dialogs.length,7);
  assert.match(g.dialogs.at(-1).body,/:syuilo_mama:.*\n.*しゅいろママが道具を直してくれた！/);
  const again = await open(g.store);
  await again.call('checkIn');
  now.mock.mockImplementation(()=>sunday);
  await again.call('checkIn');
  assert.equal(again.log().visits,7);
  assert.equal(again.log().stock[4][1],80);
  assert.equal(again.dialogs.length,0);
});

test('seventh stamp repairs every acquired tackle tier and awards the best bait ever obtained', async t => {
  let date = Date.parse('2026-12-03T12:00:00+09:00');
  t.mock.method(Date,'now',()=>date);
  const g = await open({[oldKey]:knownTackle([1,3,2,1,4])},sample,testCatalog);
  const saved = g.store[key];
  saved.visits = 5;
  saved.worn = [1,1,0,0,1];
  saved.stock[1] = [0,61,100,0,0,0,0];
  saved.stock[2] = [0,1,89,0,0];
  saved.stock[3] = [0,49,0,0,0];
  saved.stock[4] = [0,3,2,1,0];
  date += dayMs;
  const next = await open(g.store,sample,testCatalog);
  assert.match(next.dialogs[0].body,/星砂こんぺい糖 ×10/);
  assert.deepEqual(next.log().stock[4],[0,3,2,1,10]);
  assert.deepEqual(next.log().stock[1],saved.stock[1]);
  date += dayMs;
  await next.click('コレクション');
  assert.deepEqual(next.log().stock.slice(1),[
    [0,120,100,175,0,0,0], [0,50,90,0,0], [0,50,0,0,0], [0,3,2,1,30],
  ]);
  assert.deepEqual(next.log().worn,saved.worn);
  assert.match(next.dialogs[1].body,/星砂こんぺい糖 ×20.*20\.0/);
  await next.call('checkIn');
  const resumed = await open(next.store,sample,testCatalog);
  assert.equal(resumed.dialogs.length,0);
  assert.deepEqual(resumed.log(),next.log());
});

test('landing scenes feature the actual catch, shoal or mishap', async () => {
  const g = await open({},sample,testCatalog);
  await g.click('釣りをする');
  await g.call('reelIn',1,caught(cheeks,23));
  assert.match(g.history.at(-1),/釣れたにゃ〜！.*:meow_googlycheeks:.*23 cm/s);
  await g.call('reelIn',5,{section:4,names:[cheeks,'rain_boots'],sizes:[23,26],fresh:true,tideWeek:1,pay:56});
  assert.match(g.history.at(-1),/meow_googlycheeks:\s+:rain_boots:.*大漁だにゃ〜！/s);
  await g.call('reelIn',1,await g.roll(1,[1,0]));
  assert.match(g.history.at(-1),/あれれっ！？.*:blobcat_shocking:.*:murakamisan_shock:/s);
  assert.equal(g.log().turns,3);
});

test('water and failure boundaries, stable incident IDs and unified missing-species hook',async () => {
  for (const [zone,worn] of [[0,[0,0,0,0,0]],[1,[0,1,0,0,0]],[2,[1,2,1,0,1]],[3,[2,3,2,1,2]],[4,[4,4,4,4,4]]]) {
    const g = await open({[oldKey]:knownTackle(worn)},sample);
    assert.equal(await g.call('zone'),zone);
    const rate = [44,31,19,10,4][worn[1]];
    const entries = g.state('legends');
    const eligible = entries.map((event,id)=>({event,id})).filter(({event})=>event.min<=zone && (!event.needsBait || worn[4]>0));
    const incidents = [];
    for (const [index,{event,id}] of eligible.entries()) {
      const haul = await g.roll(1,[rate,index]);
      assert.equal(haul.key,'E'+id);
      assert.equal(haul.name,event.title);
      assert.equal(haul.icon,event.icon);
      assert.equal(haul.story,event.text);
      incidents.push(haul);
    }
    if (!zone) {
      for(let i=0;i<3;i++) assert.equal((await g.roll(1,[1,i])).key,'E'+i);
      assert.equal((await g.roll(1,[rate+1])).section,2);
    } else {
      for(const method of [0,1]) {
        const haul = await g.roll(method,[...(method?[rate+1]:[]),100,...(method && zone>=2?[100]:[]),1,0,15]);
        assert.equal(haul.name,sample.split('\n')[2+(zone-1)*2+method]);
      }
    }
    for (const haul of incidents) await g.call('land',haul);
    await g.call('showTab',1);
    assert.ok(g.draft().includes(eligible.at(-1).event.title));
    const copy = await g.call('unpackLog',await g.call('packLog',g.log()));
    assert.deepEqual(Object.keys(copy.events),eligible.map(({id})=>'E'+id));
  }
  const g = await open({[oldKey]:knownTackle([4,4,4,4,4])},sample.replace('blobcat_swim\n','blobcat_swim meowblush\n'));
  await g.call('land',caught('blobcat_swim',32,1));
  assert.equal((await g.roll(0,[2])).section,2);
  const haul = await g.roll(0,[3,80,0,124]);
  assert.deepEqual([haul.name,haul.size,haul.pay],['meowblush',124,68]);
});

test('eight new incidents share and restore alongside all fourteen collected before the update', async () => {
  const oldJournal = (await open({[oldKey]:knownTackle([0,5,0,0,1])}, sample)).log();
  const oldEvents = Object.fromEntries(Array.from({length:14},(_,i)=>['E'+i,i+1]));
  oldJournal.events = {...oldEvents};
  const g = await open({[key]:oldJournal},sample);
  const icons = ['blobcats_drive','mochitakochan_shiranpuri','shiki_iine_to_renote_doujioshi','murakamisan_hai',
    'rv_blobcat_telephone','blobcat_wind_chime','murakamisan_breathing_murakamisan_recursion','blobcat_constellation'];
  await g.click('釣りをする');
  assert.equal(await g.call('currentPlace',await g.call('zone')),5);
  for (const [i,icon] of icons.entries()) {
    const haul = await g.roll(1,[2,14+i]);
    assert.deepEqual([haul.key,haul.icon,haul.pay],['E'+(14+i),':'+icon+':',0]);
    await g.call('land',haul);
    await g.call('showCatch');
    assert.ok(g.history.at(-1).includes(haul.icon) && g.history.at(-1).includes(haul.story));
    assert.ok(g.draft().includes(haul.icon+' '+haul.story));
  }
  await g.call('showTab',1);
  assert.ok(g.draft().includes('珍事件収集率　22 / 22種（100%）'));
  for (const [i,icon] of icons.toReversed().entries()) {
    await g.sticker(i);
    assert.ok(g.draft().includes(':'+icon+':'));
  }
  const restored = await g.call('unpackLog',await g.call('packLog',g.log()));
  assert.deepEqual(restored.events,{...oldEvents,...Object.fromEntries(icons.map((_,i)=>['E'+(14+i),1]))});
});

test('the fugu reaction in an incident respects its own sensitive flag',async () => {
  const g = await open({[oldKey]:knownTackle([0,1,0,0,0])},sample,
    [{name:'reaction'},{name:'fugu',isSensitive:true}]);
  const index = g.state('legends').filter(e=>e.min<=1).findIndex(e=>e.title==='重すぎるリアクション');
  const haul = await g.roll(1,[1,index]);
  assert.equal(haul.icon,':reaction:');
  assert.match(haul.story,/🐡/);
  assert.doesNotMatch(haul.story,/:fugu:/);
});

test('resuming, retired emojis, last missing shortcode, weekly shoal, offline retry', async t => {
  let today = Date.parse('2026-12-06T12:00:00+09:00');
  t.mock.method(Date,'now',()=>today);
  const catalog = Array.from({length:38},(_,i)=>({name:'letter_'+i}));
  catalog.push({name:'__proto__'}, {name:'xx'.repeat(59)}, {name:'rain_boots'});
  const store = {[oldKey]:knownTackle([2,5,2,3,4])};
  const g = await open(store,sample,[],catalog);
  await g.call('land',caught('letter_1',22));
  const cast = async (game, amount, ordinary = false) => {
    const haul = await game.roll(1,[100,100,...(ordinary ? [1] : []),...Array(amount).fill(0),...Array(amount).fill(25)]);
    await game.call('land',haul);
    return haul;
  };
  const first = await cast(g,8);
  assert.equal(new Set(first.names).size,8);
  assert.ok(!first.names.includes('letter_1'));
  await g.call('pond');
  assert.ok(g.draft().includes(':'+first.names[0]+':'));
  await g.click('次の魚影');
  assert.ok(g.draft().includes(':'+first.names[1]+':'));
  assert.ok(g.history.at(-1).includes('ショートコード：:'+first.names[1]+':'));
  await g.click('前の魚影');
  assert.ok(g.draft().includes(':'+first.names[0]+':'));
  await cast(g,1,true);
  store[key].owned[1]=6;
  store[key].worn[1]=6;
  store[key].stock[1][6]=500;
  const again=await open(store,sample,[...catalog].reverse());
  await cast(again,1,true);
  today += dayMs;
  await cast(again,30);
  assert.equal(await again.call('seaProgress'),'41 / 41');
  const later = await open(store,sample,[...catalog.slice(1),{name:'new_release'}]);
  await later.click('コレクション');
  assert.match(later.history.at(-1),/40 \/ 41種/);
  assert.ok(later.draft().includes('絵文字収集率　40 / 41種（97.561%）'));
  assert.deepEqual((await cast(later,1,true)).names,['new_release']);
  await cast(later,1);
  assert.doesNotMatch(later.state('result'),/初発見/);
  await later.click('絵文字');
  await later.click('最後');
  assert.match(later.draft(),/:/);
  const offline=await open({[oldKey]:knownTackle([2,6,2,3,4])});
  const snapshot=offline.log();
  await offline.call('land',await offline.roll(1,[100,100]));
  assert.deepEqual(offline.log(),snapshot);
  assert.equal(offline.state('lastBoast'),'');
});

test('sensitive catches require all 22 named levels and the last bait, including for repeats and shoals', async () => {
  const catalog = [
    {name:'plain',category:'Animals'},
    {name:'explicit_false',isSensitive:false,category:'Animals'},
    {name:'hidden',isSensitive:true,category:'Animals'},
    {name:'old_hidden',isSensitive:true,category:'Letters / Japanese'},
  ];
  const stripped = catalog.map(({name,category})=>({name,category}));
  const feed = sample.replace('fugu\n','removed hidden plain\n');
  const base = await open({[oldKey]:knownTackle([4,6,4,4,4],100000)},feed,stripped,catalog);
  const save = base.log();
  save.levels.forEach(row=>row.fill(100));
  save.levels[2][0]=99;
  save.book={'e/old_hidden':[1,27]};
  const g = await open({[key]:save},feed,stripped,catalog);
  assert.deepEqual(await g.call('coastBank',1,1),['plain','explicit_false']);
  assert.deepEqual(await g.call('coastBank',2,1,true),[]);
  await g.call('showTab',0);
  assert.equal(await g.call('seaProgress'),'1 / 4');
  assert.deepEqual(g.state('seaNames'),['plain','explicit_false']);
  const shoal=await g.roll(1,[100,100,1,0,24,25]);
  assert.deepEqual(shoal.names,['explicit_false','plain']);
  await g.call('land',shoal);
  assert.equal(await g.call('seaProgress'),'3 / 4');
  assert.doesNotMatch(g.state('result'),/コンプリート/);
  const repeat=await g.roll(1,[100,100,1,25]);
  assert.deepEqual(repeat.names,['explicit_false']);
  await g.call('land',repeat);
  await g.call('showTab',0);
  assert.match(g.draft(),/3 \/ 4種（75%）/);
  const price=await g.call('trainingPrice',99,1,2,0);
  const coins=g.field('coins');
  await g.call('train',2,0,99,1);
  assert.equal(g.field('coins'),coins-price);
  const last=await g.roll(1,[100,100,1,0,25]);
  assert.deepEqual(last.names,['hidden']);
  await g.call('land',last);
  assert.match(g.state('result'),/コンプリート/);
  assert.deepEqual(g.field('book')['e/old_hidden'],[1,27]);
  const max=g.log();
  max.owned[4]=3;
  max.worn[4]=0;
  max.stock[4][4]=0;
  max.stock[1][5]=0;
  max.book={};
  const bait=await open({[key]:max},feed,stripped,catalog);
  await bait.call('prepareSea');
  assert.deepEqual(bait.state('seaNames'),['plain','explicit_false']);
  await bait.call('buy',4,4,true);
  await bait.call('prepareSea');
  assert.deepEqual(bait.state('seaNames'),catalog.map(e=>e.name));
  assert.equal(await bait.call('allGearMax'),true);
  const unlocked = await open(bait.store,feed,stripped,catalog);
  await unlocked.call('prepareSea');
  const backup=await g.call('packLog',save);
  unlocked.confirm(true);
  await unlocked.call('importLog');
  await unlocked.paste(backup);
  await unlocked.click('内容を確認');
  assert.deepEqual(unlocked.state('seaNames'),['plain','explicit_false']);
});

test('mastering the final item gives the same practice price for single and bulk training in that slot', async () => {
  const base=await open({[oldKey]:knownTackle([4,6,4,4,4],100000)});
  const save=base.log();
  save.levels[1][6]=99;
  save.levels[1][0]=90;
  const g=await open({[key]:save});
  const normal=await g.call('trainingPrice',90,10,1,0);
  await g.call('train',1,6,99,1);
  assert.equal(await g.call('trainingPrice',90,10,2,0),normal);
  const reduced=await g.call('trainingPrice',90,10,1,0);
  assert.ok(reduced>=normal/10 && reduced<normal/10+10);
  const singles=await Promise.all(Array.from({length:10},(_,i)=>g.call('trainingPrice',90+i,1,1,0)));
  assert.equal(reduced,singles.reduce((a,b)=>a+b,0));
  await g.call('setRack',1,0);
  assert.match(g.button('Lv.91に育てる').get('text').value,/おさらい価格/);
  const before=g.field('coins');
  await g.click('Lv.100まで育てる');
  assert.equal(g.field('levels')[1][0],100);
  assert.equal(before-g.field('coins'),reduced);
});

test('unverified feed names stay out while offline and a newly flagged boot or mishap uses a plain icon', async () => {
  const feed=sample.replace('fugu\n','offline_stranger fugu\n');
  const store={[oldKey]:knownTackle([0,1,0,0,0])};
  const offline=await open(store,feed,[{name:'offline_stranger',category:'Animals'}],[]);
  assert.ok(!(await offline.call('coastBank',1,1)).includes('offline_stranger'));
  const catalog=[{name:'rain_boots',isSensitive:true},{name:'murakamisan_shock',isSensitive:true}];
  const g=await open(store,feed,catalog,[]);
  const boot=await g.roll(0,[1]);
  assert.equal(boot.icon,'🥾');
  await g.call('land',boot);
  assert.deepEqual(g.field('book'),{});
  assert.equal((await g.roll(1,[1,0])).icon,'💥');
  await g.call('prepareSea');
  assert.deepEqual(g.state('seaNames'),[]);
  assert.equal(await g.call('seaProgress'),'0 / 2');
});

test('each named item grows independently through 100 levels, at increasing prices', async () => {
  const base = await open({[oldKey]:knownTackle([4,6,4,4,4],5_000_000)},sample,testCatalog);
  const previous = base.store[key];
  delete previous.levels;
  const g = await open({[key]:previous},sample,testCatalog);
  assert.deepEqual(g.log().book,previous.book);
  const rows = g.field('levels');
  assert.equal(rows.flat().length,22);
  assert.ok(rows.flat().every(n=>n===1));
  const costs = g.state('trainingCosts');
  const prices = costs.slice(1).map((n,i)=>n-costs[i]);
  assert.ok(prices.every((p,i)=>p>0 && (i===0 || p>=prices[i-1])));
  assert.ok(prices[9]<prices[39] && prices[39]<prices[49] && prices[49]<prices[98]);
  await g.call('openShop');
  await g.click('釣り竿');
  await g.click('竹ざお');
  await g.click('Lv.2に育てる');
  const staleBalance = g.field('coins');
  await g.call('train',1,0,1,1);
  assert.equal(g.field('coins'),staleBalance);
  await g.click('Lv.12まで育てる');
  assert.equal(g.log().levels[1][0],12);
  assert.equal(g.log().levels[1][6],1);
  assert.equal(previous.coins-g.field('coins'),costs[11]);
  await g.click('銀河の大漁竿');
  const equipped = g.field('worn');
  let chance = await g.call('priorityRate',equipped);
  assert.equal(chance,6000);
  for (const [slot,tier] of equipped.slice(0,4).entries()) {
    await g.call('train',slot,tier,1,1);
    assert.equal(await g.call('priorityRate',equipped),chance+10);
    let level=2;
    while (level<100) {
      const count = Math.min(10,100-level);
      await g.call('train',slot,tier,level,count);
      level+=count;
    }
    chance += 10*99;
    assert.equal(await g.call('priorityRate',equipped),chance);
  }
  const completeBalance = g.field('coins');
  await g.call('train',1,6,100,1);
  assert.equal(g.field('coins'),completeBalance);
  const resumed=await open(g.store);
  assert.equal(await resumed.call('priorityRate',equipped),9960);
  assert.deepEqual(resumed.field('levels'),g.field('levels'));
  const broke=await open();
  await broke.call('train',0,0,1,1);
  await broke.call('train',1,6,1,1);
  assert.ok(broke.field('levels').flat().every(n=>n===1));
});

test('training changes actual nearshore and deep draws; first-find NP is paid once per species', async () => {
  const data={[oldKey]:knownTackle([4,6,4,4,4],200)};
  const g=await open(data,sample.replace('blobcat_swim\n','seen new\n'),[{name:'seen'},{name:'new'}]);
  const initial=g.field('coins');
  await g.call('land',caught('seen',13));
  assert.equal(g.field('coins'),initial+4+36);
  assert.match(g.state('result'),/初発見 \+3\.6 NP/);
  assert.equal((await g.roll(0,[100,6001,0,25])).name,'seen');
  await g.call('train',0,4,1,1);
  assert.equal((await g.roll(0,[100,6001,0,25])).name,'new');
  await g.call('land',caught('seen',16,1));
  assert.doesNotMatch(g.state('result'),/初発見/);
  data[key].shoalWeek=await g.call('week',await g.call('japanDay'));
  const sea=await open(data,sample,[{name:'seen'},{name:'new'}]);
  const repeat=await sea.roll(1,[100,100,6011,0,25]);
  assert.deepEqual(repeat.names,['seen']);
  await sea.call('land',repeat);
  const fresh=await sea.roll(1,[100,100,6010,0,25]);
  assert.deepEqual(fresh.names,['new']);
  const start=sea.field('coins');
  await sea.call('land',fresh);
  assert.equal(sea.field('coins'),start+fresh.pay+25);
  const another=await open(sea.store,sample,[{name:'seen'},{name:'new'},{name:'next'},{name:'another'}]);
  const mixed={section:4,names:['seen','next','another','next'],sizes:[20,30,40,42],tideWeek:1,pay:62};
  const before=another.field('coins');
  await another.call('land',mixed);
  assert.equal(another.field('coins'),before+62+50);
  await another.call('land',mixed);
  assert.doesNotMatch(another.state('result'),/初発見/);
});

test('measure new catches in a half-collected shore pool at three loadout levels', async () => {
  const source=await open({[oldKey]:knownTackle([4,4,4,4,4])},sample,testCatalog);
  await source.call('land',caught('seen_a',20));
  await source.call('land',caught('seen_b',20));
  const feed=sample.replace('blobcat_swim\n','seen_a seen_b new_a new_b\n');
  for (const [level,expected] of [[1,0.80],[50,0.898],[100,0.998]]) {
    const saved=source.log();
    saved.worn.slice(0,4).forEach((tier,slot)=>{saved.levels[slot][tier]=level;});
    const entries = ['seen_a','seen_b','new_a','new_b'].map(name=>({name}));
    const g=await open({[key]:saved},feed,entries,null,false);
    let seed=11927;
    const draw=values.FN_NATIVE(([a,b])=>{
      seed=seed*48271%2147483647;
      if (a.value===1 && b.value===100) return values.NUM(100); // Condition on an emoji bite.
      return values.NUM(a.value+Math.floor((seed/2147483647)*(b.value-a.value+1)));
    });
    const casts=8192;
    let discovered=0;
    for (let i=0;i<casts;i++) {
      const haul=await g.invoke('roll',values.NUM(0),draw);
      if (haul.value.get('name').value.startsWith('new_')) discovered++;
    }
    assert.ok(Math.abs(discovered/casts-expected)<0.016);
    console.log('DISCOVERY',level,discovered,casts);
  }
});

const firstDay = Date.parse('2026-12-03T12:00:00+09:00');

test('message bottles are a separate midgame cast catch, rotate at JST midnight and use the normal collection', async t => {
  let now=Date.parse('2026-12-03T23:59:59+09:00');
  t.mock.method(Date,'now',()=>now);
  const categories=['Letters / Japanese / 挨拶','Letters / Japanese','Letters / Latin'];
  const catalog=categories.flatMap((category,i)=>Array.from({length:100},(_,j)=>({
    name:'word_'+i+'_'+j,category,aliases:['ことば'+j]
  })));
  catalog.push({name:'blocked',category:categories[0],isSensitive:true},
    {name:'role_only',category:categories[0],roleIdsThatCanBeUsedThisEmojiAsReaction:['role']},
    {name:'bad=name',category:categories[1]},
    {name:'blobcat',category:'006 Blobcat'}, {name:'fugu',category:'Animals / Fish'},
    ...sample.split('\n').slice(4).map(name=>({name})));
  const feed=sample.replace('blobcat\nfugu','blobcat word_0_5\nfugu word_1_1');
  const shallow=await open({[oldKey]:knownTackle([0,1,0,0,0])},feed,catalog);
  assert.deepEqual(await shallow.call('coastBank',1,0),['blobcat']);
  assert.deepEqual(await shallow.call('coastBank',1,1),['fugu']);
  assert.deepEqual(await shallow.call('coastBank',1,1,true),[]);
  const loadouts=[[1,2,1,0,1],[2,3,2,1,2],[4,4,4,4,4]];
  for (const [i,equipment] of loadouts.entries()) {
    const z=i+2, threshold=[15,22,30][i];
    const g=await open({[oldKey]:knownTackle(equipment)},feed,catalog);
    const words=await g.call('coastBank',z,1,true);
    assert.ok(words.length>0 && words.every(n=>n.startsWith('word_'+i+'_')));
    assert.ok((await g.call('coastBank',z,0)).every(n=>!n.startsWith('word_')));
    const catchWord=await g.roll(1,[100,100,threshold,10000,0,15]);
    const picture=await g.roll(1,[100,100,threshold+1,10000,0,15]);
    assert.equal(catchWord.name,words[0]);
    assert.equal(catchWord.wordCatch,true);
    assert.equal(picture.wordCatch,false);
    assert.ok(!words.includes(picture.name));
    await g.call('land',catchWord);
    await g.call('pond');
    assert.deepEqual(g.field('book')['e/'+words[0]],[1,15]);
    assert.match(g.state('result'),/ことばの小瓶.*初発見/s);
    assert.ok(g.draft().includes(':'+words[0]+':') && g.draft().includes('ことばの小瓶'));
    assert.match(g.state('lastTags'),/タグ：ことば/);
    const other=await open(g.store,feed,[...catalog].reverse());
    assert.deepEqual(await other.call('coastBank',z,1,true),words);
    assert.ok(!((await g.roll(0,[100,10000,0,15])).wordCatch));
    now+=1_000;
    assert.notDeepEqual(await g.call('coastBank',z,1,true),words);
    now-=1_000;
  }
  const offline=await open({[oldKey]:knownTackle(loadouts[0])});
  assert.equal((await offline.roll(1,[100,100,15,10000,0,15])).name,'ohayoo');
});

test('training and switching tackle change the actual cast bank in the same water', async () => {
  const entries = ['fugu','mackerel','kusahugu','bora','extra_fish'].map(name=>({name,category:'Animals / Fish'}));
  const more=Array.from({length:12},(_,i)=>'shore_'+i);
  entries.push(...more.map(name=>({name,category:'Animals'})));
  entries.push({name:'blobcat'}, {name:'rain_boots',category:'Objects'}, {name:'letters',category:'Letters / Japanese'},
    {name:'sensitive',category:'Animals',isSensitive:true},
    {name:'restricted',category:'Animals',roleIdsThatCanBeUsedThisEmojiAsReaction:['role']}, entries[1]);
  let feed=sample;
  const g=await open({[oldKey]:knownTackle([0,1,0,0,1],5000)},()=>feed,entries);
  await g.click('釣りをする');
  const starter=await g.call('coastBank',1,1);
  assert.equal(starter.length,9);
  await g.click('強化');
  await g.click('釣り竿');
  await g.click('Lv.2に育てる');
  await g.click('釣り場へ');
  assert.match(g.history.at(-1),/投げ釣りの魚影　\*\*10種/);
  const trained=await g.call('coastBank',1,1);
  assert.deepEqual(trained.slice(0,-1),starter);
  const newCatch=await g.roll(1,[100,100,10000,trained.length-1,15]);
  await g.call('land',newCatch);
  assert.equal(newCatch.name,trained.at(-1));
  assert.deepEqual(g.field('book')['e/'+newCatch.name],[1,15]);
  assert.match(g.state('result'),/初発見 \+0\.5 NP/);
  assert.equal((await g.roll(0,[100,10000,0,15])).name,'blobcat');
  // A fresh rod in the same named water loses this trained rod's extra species.
  await g.click('強化');
  await g.click('竹ざお');
  assert.equal(await g.call('zone'),1);
  assert.deepEqual(await g.call('coastBank',1,1),starter);
  await g.click('柳ののべ竿');
  assert.deepEqual(await g.call('coastBank',1,1),trained);
  const saved=g.log();
  saved.levels.forEach(row=>row.fill(100));
  const high=await open({[key]:saved},()=>feed,[...entries].reverse());
  assert.deepEqual((await high.call('coastBank',1,1)).sort(),['bora','extra_fish','fugu','kusahugu','mackerel',...more].sort());
  feed=sample.replace('fugu\n','mackerel fugu mackerel\n');
  await high.call('readTide');
  assert.deepEqual((await high.call('coastBank',1,1)).slice(0,2),['mackerel','fugu']);
  assert.equal((await high.call('coastBank',1,1)).length,5+more.length);
  const offline=await open({[key]:saved});
  assert.ok((await offline.call('coastBank',1,1)).includes('mackerel'));
  const fetched=await open({[key]:saved},()=>feed,[],entries);
  assert.deepEqual(await fetched.call('coastBank',1,1),await high.call('coastBank',1,1));
});

test('same-day midgame casting gains species throughout the numeric levels in all four waters', async t => {
  t.mock.method(Date,'now',()=>firstDay);
  const path=process.env.NYAPOND_TEST_CATALOG;
  const groups=['Animals','Materials / Foods','Objects','002 Ai','006 Blobcat','005 Blob','007 BlobCatMeow','Letters / Japanese / 挨拶','Letters / Japanese','Letters / English'];
  const catalog=path ? JSON.parse(readFileSync(path,'utf8')).emojis :
    [...sample.split('\n').slice(2).map(name=>({name})),
      ...groups.flatMap((category,z)=>Array.from({length:230},(_,i)=>({name:'guest_'+z+'_'+i,category})))];
  const feed=path ? JSON.parse(execFileSync('python3',['-B',fileURLToPath(new URL('simulation-tides.py',import.meta.url)),path],{encoding:'utf8'}))[0] : sample;
  const original=await open({[oldKey]:knownTackle([1,2,1,0,1])},feed,catalog);
  const daily=original.state('pools');
  let previous=Array.from({length:11},()=>[]);
  const trials=[];
  for (const level of [1,10,25,50,100]) {
    const saved=original.log();
    saved.worn.slice(0,4).forEach((tier,slot)=>{saved.levels[slot][tier]=level;});
    // Fixed equipment, same day and random seed for each run.
    for (const slot of [1,2,4]) saved.stock[slot][saved.worn[slot]]=150;
    const g=await open({[key]:saved},feed,level===50?[...catalog].reverse():catalog,null,false);
    const banks=[];
    for (const z of [1,2,3,4]) {
      for (const method of [0,1]) banks.push(await g.call('coastBank',z,method));
    }
    for (const z of [2,3,4]) banks.push(await g.call('coastBank',z,1,true));
    for (const [i,bank] of banks.entries()) {
      const base=daily[i]??[];
      assert.equal(bank.length,base.length+[6,8,12,16,18,24,24,32,12,28,56][i]+level-1+Math.ceil(3*(level-1)/6));
      assert.deepEqual(bank.slice(0,previous[i].length),previous[i]);
      assert.deepEqual(bank.slice(0,base.length),base);
      assert.equal(new Set(bank).size,bank.length);
    }
    previous=banks;
    let seed=73537;
    const draw=values.FN_NATIVE(([lo,hi])=>{
      seed=seed*48271%2147483647;
      return values.NUM(lo.value+Math.floor(seed/2147483647*(hi.value-lo.value+1)));
    });
    const found=new Set();
    let wordHits=0;
    for (let turn=0;turn<120;turn++) {
      const haul=await g.invoke('roll',values.NUM(1),draw);
      if (haul.value.get('section').value===1) {
        const name=haul.value.get('name').value;
        assert.ok(banks[3].includes(name)||banks[8].includes(name));
        if (banks[8].includes(name)) wordHits++;
        found.add(name);
      }
      await g.invoke('land',haul);
    }
    assert.ok(wordHits>0 && wordHits<40);
    trials.push(found.size);
    console.log('COAST',JSON.stringify({level,banks:banks.map(b=>b.length),inletSpeciesIn120Casts:found.size,wordHits}));
  }
  for (let i=1;i<trials.length;i++) assert.ok(trials[i]>trials[i-1]);
  assert.ok(trials.at(-1)>=trials[0]+25);
});

// The in-game economy, draw, repair, registration and leveling all run in the Play VM.
async function simulate({catalog, tides, castsPerDay, seed, invest, setDate, castBeforeSea = false}) {
  let day = 0;
  setDate(firstDay);
  const g = await open({},()=>tides[day % tides.length],catalog,null,false);
  let randomState = seed;
  const draw = values.FN_NATIVE(([a,b])=>{
    randomState = randomState * 48271 % 2147483647;
    return values.NUM(a.value + randomState % (b.value-a.value+1));
  });
  const gear = g.state('gear');
  const costs = g.state('trainingCosts');
  const unlockLevel=g.state('unlockLevel');
  const safeMissing = new Set(catalog.filter(e=>!e.isSensitive).map(e=>e.name));
  const sensitive = new Set(catalog.filter(e=>e.isSensitive).map(e=>e.name));
  const milestones = {};
  const minEquipped = () => {
    const levels=g.field('levels');
    return Math.min(...g.field('worn').slice(0,4).map((tier,slot)=>levels[slot][tier]));
  };
  let trainingBudget = 0;
  let bonusTotal = 0;
  let spending = 0;
  let potions = 0;
  let maxed = false;
  for (; day < 10000; day++) {
    setDate(firstDay+day*dayMs);
    await g.call('checkIn');
    if (day && g.field('worn')[1] < 5) await g.call('readTide');
    for (let cast=0; cast<castsPerDay; cast++) {
      let balance = g.field('coins');
      const stock = g.field('stock');
      const owned = g.field('owned');
      const worn = g.field('worn');
      for (let slot=1;slot<5;slot++) {
        const tier = owned[slot];
        if (!tier || worn[slot]===tier) continue;
        if (stock[slot][tier]>0) {
          await g.call('setRack',slot);
          await g.call('choose',slot,tier);
        } else if (balance>=gear[slot].refills[tier]) {
          await g.call('buy',slot,tier,false);
          balance -= gear[slot].refills[tier];
        }
      }
      const next = gear.map((g,slot)=>({slot, cost:g.costs[owned[slot]]}))
        .filter(x=>x.cost!==undefined).sort((a,b)=>a.cost-b.cost)[0];
      if (next) {
        const {slot,cost}=next;
        const tier=owned[slot];
        const lv=slot===4?null:g.field('levels')[slot][tier];
        if (lv===null || lv>=unlockLevel) {
          if (cost<=balance) {
            await g.call('buy',slot,tier+1,true);
            assert.equal(g.field('owned')[slot],tier+1);
            if (slot!==4) milestones.firstGear ??= day+1;
          }
        } else {
          let count=Math.min(10,unlockLevel-lv);
          while (count>0 && costs[lv+count-1]-costs[lv-1]>balance-3) count--;
          if (count) {
            await g.call('train',slot,tier,lv,count);
            spending+=costs[lv+count-1]-costs[lv-1];
          }
        }
      }
      const equipped=g.field('worn');
      if (!next && invest && !maxed && trainingBudget>=costs[1]) {
        const levels=g.field('levels');
        const top=owned.slice(0,4).map((tier,slot)=>({tier,slot,lv:levels[slot][tier]})).sort((a,b)=>a.lv-b.lv);
        const old=top[0].lv===100;
        const choice=old ? levels.flatMap((row,slot)=>row.map((lv,tier)=>({slot,tier,lv}))).find(x=>x.lv<100) : top[0];
        if (!choice) {
          maxed=true;
          milestones.max=day+1;
        } else {
          const {slot,tier,lv}=choice;
          let count=old ? Math.min(10,100-lv) : 1;
          const available=Math.min(g.field('coins')-30,old ? Infinity : trainingBudget);
          let price=await g.call('trainingPrice',lv,count,slot,tier);
          while (count>1 && price>available) price=await g.call('trainingPrice',lv,--count,slot,tier);
          if (price<=available) {
            await g.call('train',slot,tier,lv,count);
            assert.equal(g.field('levels')[slot][tier],lv+count);
            if (!old) trainingBudget -= price;
            spending += price;
          }
        }
      }
      const deep=equipped[1]>=5;
      if (await g.call('staminaLeft')===0) {
        const price=await g.call('drinkPrice');
        if (price>16 || !await g.call('drink',price)) break;
        potions++;
      }
      if (deep) milestones.sea ??= day+1;
      const before=g.field('coins');
      const haul=await g.invoke('castHaul',values.NUM(deep || castBeforeSea ? 1 : 0),draw);
      const section=haul.value.get('section').value;
      const names=section===4 ? haul.value.get('names').value.map(e=>e.value)
        : [0,1,2].includes(section) ? [haul.value.get('name').value] : [];
      for (const name of names) {
        safeMissing.delete(name);
        if (sensitive.has(name) && !milestones.firstSensitive) {
          assert.equal(await g.call('allGearMax'),true);
          milestones.firstSensitive=day+1;
        }
      }
      await g.invoke('land',haul);
      const income=g.field('coins')-before;
      bonusTotal+=income-haul.value.get('pay').value;
      if (!next) trainingBudget+=income*0.7;
      const found=g.bookSize();
      if (found>=1000) milestones.thousand ??= day+1;
      if (found>=catalog.length/2) milestones.half ??= day+1;
      if (!milestones.month && day===29 && cast===castsPerDay-1) milestones.month=[found,minEquipped()];
      if (safeMissing.size===0) milestones.safe ??= day+1;
      if (deep && (g.state('result').includes('コンプリート') || (!invest && !safeMissing.size))) {
        const log=g.log();
        const target=catalog.filter(e=>invest || !e.isSensitive);
        assert.ok(target.every(e=>log.book['e/'+e.name]?.[0]>=1));
        assert.ok(log.coins>=0 && log.stock.flat().every(n=>n>=0));
        assert.ok(Buffer.byteLength(JSON.stringify(log))<1024*1024);
        const again=await open({[key]:log},sample,catalog);
        await again.click('コレクション');
        assert.equal(await again.call('seaProgress'),target.length+' / '+catalog.length);
        await again.click('最後');
        assert.ok(again.draft().includes(playUrl));
        return {seed,castsPerDay,invest,days:day+1,...milestones,potions,level:minEquipped(),firstNP:bonusTotal/10,trainingNP:spending/10};
      }
    }
  }
  assert.fail('No completion after '+day+' days');
}

test('simulate progression from a new save to a complete catalogue',async t=>{
  const path=process.env.NYAPOND_TEST_CATALOG;
  const catalog=path?JSON.parse(readFileSync(path,'utf8')).emojis
    :[...sample.split('\n').slice(2).map(name=>({name})),{name:'rain_boots'},
      ...Array.from({length:14414},(_,i)=>({name:'fish_'+i,isSensitive:i<281}))];
  const tides=path?JSON.parse(execFileSync('python3',['-B',fileURLToPath(new URL('simulation-tides.py',import.meta.url)),path],{encoding:'utf8'})):[sample];
  let now=firstDay;
  t.mock.method(Date,'now',()=>now);
  const setDate=value=>{now=value;};
  const seeds=(process.env.NYAPOND_SIM_SEEDS||'41027').split(',').map(Number);
  const report=[];
  for (const seed of seeds) {
    for (const castsPerDay of [5,15,38]) {
      for (const invest of (process.env.NYAPOND_SIM_COMPARE==='1'?[true,false]:[true])) {
        const run=await simulate({catalog,tides,castsPerDay,seed,invest,setDate,castBeforeSea:process.env.NYAPOND_SIM_CAST==='1'});
        console.log('SIM',JSON.stringify(run));
        if (invest) {
          assert.ok(340<=run.days && run.days<=1827);
          assert.ok(run.safe<=run.days && run.max<=run.days);
          assert.ok(run.sea<run.thousand && run.thousand<run.half && run.half<run.days);
          assert.ok(run.firstNP>0 && run.trainingNP>0);
        }
        report.push(run);
      }
    }
  }
  for (const control of report.filter(r=>!r.invest)) {
    const trained=report.find(r=>r.invest && r.seed===control.seed && r.castsPerDay===control.castsPerDay);
    assert.ok(trained.safe<control.safe);
  }
});

test('backup controls transfer the complete log across browsers only after confirmation', async () => {
  const catalog = [...testCatalog, {name:'fugu'}];
  const source = await open({[oldKey]:knownTackle([2,5,2,2,3],54321)},sample,catalog);
  const saved = source.log();
  Object.assign(saved, {turns: 731, visits: 7, shoalWeek: 1700, visitedPlaces: [0,3,5,2], events: {E6: 2, E0: 31},
    book: {'e/rain_boots':[14,0], ['e/'+cheeks]:[2,53], 'e/old_blobcat':[1,33]}});
  saved.stock[1][1] = 62;
  saved.stock[2][1] = 0;
  saved.stock[4][2] = 0;
  saved.levels[2][1] = 87;
  const original = await open({[key]:saved}, sample, catalog);
  await original.click('コレクション');
  await original.click('珍事件');
  await original.click('バックアップ・復元');
  await original.click('コードを書き出す');
  const code = original.code();
  assert.match(code, /^NYAF4\./);
  assert.ok(!code.includes('rain_boots') && !code.includes('54321'));
  assert.ok(code.length < JSON.stringify(saved).length);
  assert.deepEqual(original.store[key], saved);

  const dest = await open({[oldKey]:knownTackle([0,5,0,0,1],10)}, null, catalog);
  await dest.call('land', caught('fugu',17));
  await dest.click('コレクション');
  assert.ok(!dest.state('remaining').includes('fugu'));
  const before = dest.log();
  await dest.click('バックアップ・復元');
  await dest.click('コードから復元');
  for (const bad of ['', 'NYAP3.old.code', code.slice(0,-1), code.slice(0,-1)+'x']) {
    await dest.paste(bad);
    await dest.click('内容を確認');
    assert.equal(dest.dialogs.at(-1).kind, 'error');
    assert.equal(dest.confirmations.length, 0);
    assert.deepEqual(dest.store[key], before);
  }
  await dest.paste(' \n' + code.slice(0,70) + '\r\n' + code.slice(70) + '\n');
  await dest.click('内容を確認');
  assert.match(dest.confirmations.at(-1).body,/731投.*絵文字 3種.*5432\.1 NP/);
  assert.deepEqual(dest.store[key], before);
  dest.confirm(true);
  await dest.click('内容を確認');
  assert.deepEqual(dest.store[key], saved);
  assert.deepEqual(dest.log(), saved);
  assert.deepEqual(dest.state('remaining'), ['fugu']);
  assert.match(dest.draft(), /:old_blobcat:/);
  assert.equal(dest.dialogs.at(-1).kind, 'success');
  await dest.click('釣り場');
  assert.match(dest.history.at(-1),/長靴の桟橋\nプリンの入り江　✓\nラムネの淵\n星海\n/);
  assert.match(dest.draft(),/プリンの入り江・カスタードの朝/);
  assert.deepEqual(dest.field('visitedPlaces'),[0,3,5,2]);
  assert.deepEqual((await open(dest.store, null, catalog)).log(), saved);
});

test('reset requires the exact phrase and final approval, and an exported journal can be restored', async t => {
  t.mock.method(Date,'now',()=>firstDay);
  const store = {[oldKey]:knownTackle([4,6,4,4,4],54321)};
  const g = await open(store,sample,testCatalog);
  await g.click('釣りをする');
  await g.call('land',caught(cheeks,31));
  await g.call('land',await g.roll(1,[1,0]));
  await g.click('コレクション');
  await g.click('釣り場');
  const before = g.log();
  assert.ok(before.visitedPlaces.length && Object.keys(before.events).length);
  const finalButton = '初期化の最終確認へ';
  await g.click('バックアップ・復元');
  await g.click('日誌を初期化');
  assert.match(g.history.at(-1),/採集帳・釣り場・道具と育成・NP・来場記録/);
  for (const text of ['', '初期', '初期化する', '初期化 ']) {
    await g.paste(text);
    assert.equal(g.button(finalButton).get('disabled').value,true);
    await g.click(finalButton);
  }
  assert.equal(g.confirmations.length,0);
  await g.paste('初期化');
  await g.click('やめる');
  assert.deepEqual(store[key],before);
  await g.click('日誌を初期化');
  assert.equal(g.button(finalButton).get('disabled').value,true);
  await g.click('先にコードを書き出す');
  const backup = g.code();
  assert.deepEqual(await g.call('unpackLog',backup),before);
  await g.click('採集帳へ');
  await g.click('バックアップ・復元');
  await g.click('日誌を初期化');
  await g.paste('初期化');
  assert.equal(g.button(finalButton).get('disabled').value,false);
  await g.click(finalButton);
  assert.equal(g.confirmations.length,1);
  assert.match(g.confirmations[0].body,new RegExp(before.turns+'投.*絵文字 1種'));
  assert.deepEqual(store[key],before);
  await g.click('日誌を初期化');
  g.confirm(true);
  await g.paste('初期化');
  await Promise.all([g.click(finalButton),g.click(finalButton)]);
  assert.equal(g.confirmations.length,2);
  const first = (await open()).log();
  assert.deepEqual(store[key],first);
  assert.deepEqual(g.log(),first);
  assert.equal(g.state('lastBoast'),'');
  assert.match(g.history.at(-1),/釣りをする\nコレクション/);
  const resumed = await open(store,sample,testCatalog);
  assert.deepEqual(resumed.log(),first);
  assert.equal(resumed.dialogs.length,0);
  await resumed.click('釣りをする');
  assert.equal((await resumed.roll(1,[])).section,2);
  await resumed.click('コレクション');
  await resumed.click('バックアップ・復元');
  await resumed.click('コードから復元');
  await resumed.paste(backup);
  resumed.confirm(true);
  await resumed.click('内容を確認');
  assert.deepEqual(resumed.log(),before);
});

test('reset preserves a newer stored journal and reports a failed write', async () => {
  const store = {[oldKey]:knownTackle([1,1,1,1,1],1000)};
  const g = await open(store);
  const before = g.log();
  await g.click('コレクション');
  await g.click('バックアップ・復元');
  await g.click('日誌を初期化');
  await g.paste('初期化');
  g.confirm(true);
  const newer = {...before,coins:before.coins+1};
  store[key]=newer;
  await g.click('初期化の最終確認へ');
  assert.deepEqual(store[key],newer);
  assert.equal(g.dialogs.at(-1).kind,'warning');
  Object.defineProperty(store,key,{get:()=>before,set:()=>{}});
  await g.click('日誌を初期化');
  await g.paste('初期化');
  await g.click('初期化の最終確認へ');
  assert.equal(g.dialogs.at(-1).kind,'error');
  assert.deepEqual(g.log(),before);
  assert.deepEqual(store[key],before);
});

test('backup rejects malformed checksummed records and accepts empty and overdue logs', async () => {
  const g = await open();
  await g.click('コレクション');
  await g.click('バックアップ・復元');
  await g.click('コードを書き出す');
  assert.deepEqual(await g.call('unpackLog',g.code()),g.log());
  for (const change of [
    s=>s.visitedPlaces=[1,1], s=>s.visitedPlaces=[6], s=>s.visitedPlaces=[0.5], s=>s.visitedPlaces=null,
    s=>s.placeViews.pop(), s=>s.placeViews[0].stage=4, s=>s.placeViews[0].level=101,
    s=>s.placeViews[2].stage=1, s=>{s.visitedPlaces=[0]; s.placeViews[0]={stage:0,level:5,finds:['missing']};},
    s=>{s.visitedPlaces=[2]; s.book['e/fugu']=[2,7]; s.placeViews[2]={stage:1,level:50,finds:['fugu','fugu']};},
    s=>s.worn[1]=7, s=>s.stock.pop(), s=>s.stock[4][1]=-2,
    s=>s.spent=11, s=>s.spent=-1, s=>s.spent=0.5, s=>s.drinks=7, s=>s.drinks=-1,
    s=>s.levels[0][2]=101, s=>s.events.E99=1, s=>s.coins=0.5,
    s=>s.book['e/bad/name']=[1,2], s=>s.book['e/bad name']=[1,0],
    s=>s.book['e/a']=[0,1], s=>s.book['e/']=[1,0], s=>s.book['e/bad']=[1]
  ]) {
    const invalid=g.log();
    change(invalid);
    assert.equal(await g.call('unpackLog',await g.call('packLog',invalid)), null);
  }
  const yesterday=g.log();
  yesterday.day--;
  yesterday.visits=6;
  const code=await g.call('packLog',yesterday);
  await g.click('採集帳へ');
  await g.click('バックアップ・復元');
  await g.click('コードから復元');
  await g.paste(code);
  g.confirm(true);
  await g.click('内容を確認');
  assert.equal(g.log().visits,7);
  assert.equal(g.log().stock[4][1],yesterday.stock[4][1]+20);
  assert.equal((await open(g.store)).log().visits,7);
});

test('full-catalogue backup keeps every shortcode, catch order, counts and sizes', async () => {
  const path=process.env.NYAPOND_TEST_CATALOG;
  const names=path?JSON.parse(readFileSync(path,'utf8')).emojis.map(e=>e.name):
    Array.from({length:14423},(_,i)=>'blobcat_fish_'+i);
  const g=await open();
  const saved=g.log();
  for (const [i,name] of names.entries()) saved.book['e/'+name]=[i%11+1,i%110];
  saved.book['e/'+ 'older_'.repeat(25)] = [29,128];
  const code=await g.call('packLog',saved);
  const imported=await g.call('unpackLog',code);
  assert.ok(imported);
  assert.deepEqual(Object.entries(imported.book),Object.entries(saved.book));
  assert.deepEqual(imported,saved);
  const rawLength=JSON.stringify(saved).length;
  assert.ok(code.length < rawLength*0.8);
  console.log('BACKUP',names.length+'種',rawLength+' → '+code.length+'文字');
});
