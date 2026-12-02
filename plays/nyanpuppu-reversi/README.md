# にゃんぷっぷ〜リバーシ

向かいの席に座るのは、Misskey.ioのにゃんぷっぷ〜。首をかしげる「はてな」から、9手先まで読む「王さま」まで、5人から対戦相手を選べる8×8のリバーシです。5人の着手を支えるのは、AiScriptで実装した思考エンジン **Sumire（菫）** です。[Play本体](main.is) · [思考エンジン「Sumire」は次の一手をどう選ぶか](engine.md)

## 遊び方

1. 「対戦するにゃんぷっぷ〜」を選ぶと、その相手が顔を見せます。「黒で対局」または「白で対局」を押します。黒が先手です。
2. 盤面の **➕** を押すと、そのマスに石を置き、はさんだ相手の石を全方向で返します。「座標で打つ」を開くと、同じ手をボタンで選べます。左上がA1です。
3. 打てる場所がない側は自動でパスします。両者とも打てなくなると終局です。盤に残った石を数え、同数なら引き分けです。

「待った」は直前の**自分が打つ前**に戻します。相手が考えている途中でも使えます。「対局設定に戻る」で色やレベルを選び直せます。盤面は開いている間だけ保持します。

## 対戦するにゃんぷっぷ〜

2026年12月2日にMisskey.ioのカスタム絵文字一覧と登録タグを確認して選びました。「はてな」「釣り人」などはこのPlayでの呼び名です。絵文字名を押すと元の絵柄を見られます。[Misskey.ioのカスタム絵文字一覧](https://misskey.io/about#emojis) · [登録名とタグ](https://misskey.io/api/emojis)

| レベル・相手 | あなたの手を待つ姿 | 考えている姿 | 探索上限 | 読み切りに挑む空き数 | 一手の予算 |
| --- | --- | --- | ---: | ---: | ---: |
| <img src="https://misskey.io/emoji/blobcat_hatena.webp" height="36" alt=""> 1 はてな | 首をかしげる [`blobcat_hatena`](https://misskey.io/emoji/blobcat_hatena.webp) | 一手ひらめく [`blobcat_pikopiko`](https://misskey.io/emoji/blobcat_pikopiko.webp) | 1手 | 2マス | 0.25秒 |
| <img src="https://misskey.io/emoji/blobcat_fishing.webp" height="36" alt=""> 2 釣り人 | 糸を垂らす [`blobcat_fishing`](https://misskey.io/emoji/blobcat_fishing.webp) | あなたの手元をじっと見る [`blobcat_lookingyou`](https://misskey.io/emoji/blobcat_lookingyou.webp) | 2手 | 4マス | 0.70秒 |
| <img src="https://misskey.io/emoji/ablobcat_reading.webp" height="36" alt=""> 3 本読み | 本をめくる [`ablobcat_reading`](https://misskey.io/emoji/ablobcat_reading.webp) | 難しいページを読む [`ablobcat_difficult`](https://misskey.io/emoji/ablobcat_difficult.webp) | 4手 | 6マス | 2.20秒 |
| <img src="https://misskey.io/emoji/blobcat_detective.webp" height="36" alt=""> 4 探偵 | 次の手掛かりを待つ [`blobcat_detective`](https://misskey.io/emoji/blobcat_detective.webp) | 石のつながりを推理する [`blobcatthinking`](https://misskey.io/emoji/blobcatthinking.webp) | 6手 | 8マス | 4.20秒 |
| <img src="https://misskey.io/emoji/blobcat_king.webp" height="36" alt=""> 5 王さま | 王冠をかぶって待つ [`blobcat_king`](https://misskey.io/emoji/blobcat_king.webp) | 「ほう」と先を読む [`blobcat_thinkowo`](https://misskey.io/emoji/blobcat_thinkowo.webp) | 9手 | 10マス | 8.50秒 |

相手がパスすると心配顔で手番を譲ります。終局後は、あなたが勝つとおじぎ、相手が勝つと万歳、引き分けならお茶をどうぞ。対局中は盤の上に相手の顔と名前、盤の下に直前の着手と読みの深さが出ます。

合法手が一つなら即答します。Lv.4・5は序盤譜のある局面でもすぐに打ちます。実際の読みの深さは候補手の数と端末の速さで変わります。「終局まで読了」と表示した手には、双方が最善を尽くしたときの最終石差が付きます。正の値なら対戦相手がリードします。

## 結果をノートする

終局後に「結果と盤面をノートする」を押すと、Misskeyの投稿フォームが開きます。下書きには今回の勝敗、相手のレベル、自分の色、黒・白の石数、石差、両者を合わせた着手数、自分が取った角の数が入ります。投稿プレビューとノートでは、最終盤面の8行に緑の背景が付きます。左上がA1で、空きマスは🟩です。Play上では末尾に作品のURLも入ります。本文を編集し、公開範囲を選んで投稿できます。

Lv.5「王さま」に勝つと、王さま自身がおじぎをして、石差に合わせた言葉で勝者をたたえます。金縁の表彰枠にはきらめくトロフィーと、クラッカーを鳴らすにゃんぷっぷ〜。祝福のMFMとカスタム絵文字は結果のノートにも入ります。[Misskey.ioのクラッカー絵文字](https://misskey.io/notes/aomyi8cynunn012b) · [Misskey.ioの祝賀リアクション](https://misskey.io/notes/au5jj9uoznug4v3j)

## Misskeyで動かす

AiScript 1.2.1用です。Playの作成画面でタイトルに「にゃんぷっぷ〜リバーシ」と入力し、スクリプト欄に、バージョン行から末尾の `menu()` まで `main.is` 全文を貼り付けてください。補助ファイルのアップロードやAPI権限の指定は不要です。スクラッチパッドでも同じコードを試せます。[ソース全文](main.is) · [Misskey.ioのPlay作成画面](https://misskey.io/play/new) · [スクラッチパッド](https://misskey.io/scratchpad)

## 動作確認

Node.js 22以降で再検証できます。2026年12月2日にAiScript 1.2.1で、黒番・白番、盤タップと座標ボタン、待った、思考中の画面切替、終局までの一局を検証しました。Misskey 2026.11.1のUI登録・MFM描画コードを使ったローカル検証でも、盤面の4つの初手、タップからの序盤譜応答、待った、白を選んだときの黒D3を確認しました。ルールと終盤の最善手は別実装で照合しています。[計測条件と結果](engine.md#実測)

5人それぞれについて、選択時の顔、待機中、思考中、応手の後に表示される絵文字と名前を検証しています。結果投稿は、両方の持ち色、勝ち・負け・引き分け、空きのある終局を含む7局面で、投稿本文の8行から復元した盤と対局データの64マスを照合しました。Misskey 2026.11.1の投稿フォーム部品とMFMパーサーでも、Lv.5の祝辞、絵文字、ハッシュタグ、Playへのリンクを確認しました。

```sh
cd plays/nyanpuppu-reversi/tests
npm ci
npm test
node bench.mjs
```

Misskey上での確認は、黒で始めて初期の候補がC4・D3・E6・F5の4個であること、D3の着手でD4が黒に返り、相手の応手後に「待った」で初期盤面に戻ることを確認します。白で始めると相手が先に打ちます。対局を終えた時点の黒石・白石を画面上の集計と照合できます。
