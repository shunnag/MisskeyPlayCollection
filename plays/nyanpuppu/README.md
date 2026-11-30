# にゃんぷっぷーとあそぼう！

にゃんぷっぷーに名前をつけて、なでたり、ごはんや水をあげたりして育てる Misskey Play です。原作の公開者は `@ruruke@misskey.io` で、作品には「代理で運用しております」と記載されています。[Misskey.io の原作](https://misskey.io/play/9p3itbedgcal048f)

このスクリプトは、瑠々華さんの「にゃんぷっぷーとあそぼう！」をフォークしたものです。権利は瑠々華さん（@ruruke）に帰属します。[瑠々華さんのプロフィール](https://misskey.io/@ruruke)

## 使い方

1. [Misskey.io のフォーク版](https://misskey.io/play/au7fq2u07vby0dj6)を開きます。自分で設置する場合は、[main.is](main.is) の先頭行 `/// @ 1.2.1` を含む全文を Play 編集画面のスクリプト欄に貼り付けます。
2. 初めて遊ぶときは名前を入力して「決定」を押します。「あそび」「ごはん」「おみず」を選んでにゃんぷっぷーをクリックするとお世話ができます。盤面をクリックすると、その位置まで追いかけてきます。
3. 育成状態は同じブラウザーの同じ Play に保存されます。別の Play や端末へ移すときは、元の作品で「引継ぎコード」を発行し、移行先の初期画面で「引継ぎデータの読み込み」を選びます。

## 原作が起動しないときのデータ引継ぎ

原作で `Syntax error` が出ても、**遊んでいた端末・ブラウザー・プロファイルにセーブが残っていれば**、作者の操作や引継ぎコードなしで、育てていたにゃんぷっぷーを引き継げます。原作とフォークはどちらも `https://misskey.io` のローカルストレージを使い、Play ID ごとに別のキーへ保存します。[Misskey の Play ID の扱い](https://github.com/misskey-dev/misskey/blob/develop/packages/frontend/src/pages/flash/flash.vue) · [Misskey.io の保存処理](https://github.com/MisskeyIO/misskey/blob/main/packages/frontend/src/aiscript/api.ts)

### 1. セーブのあるブラウザーで保存場所を開く

普段のウインドウで原作を遊んでいた方は、**同じプロファイルの通常ウインドウ**を使ってください。新しく開いたシークレット／プライベートウインドウには通常ウインドウのログイン状態やセーブは引き継がれず、そこで同じアカウントにログインしても育てていたにゃんぷっぷーは表示されません。

通常ウインドウで原作やフォークを実行中なら、そのタブを閉じてから[フォーク版](https://misskey.io/play/au7fq2u07vby0dj6)を開き、**「Play」を押す前の画面**で次の操作をします。原作をプライベートモードで遊び、そのセーブがまだ開いているタブにある場合は、**そのタブを閉じずに**同じタブでフォークのURLへ移動してください。

| デスクトップブラウザー | ローカルストレージの開き方 | 新しい行の作り方 |
| --- | --- | --- |
| Google Chrome | ページを右クリック →「検証」→「アプリケーション」→「ローカル ストレージ」→ `https://misskey.io` | 表の空白部分をダブルクリック。[Chrome 公式ガイド](https://developer.chrome.com/docs/devtools/storage/localstorage?hl=ja) |
| Firefox | ページを右クリック →「調査」→「ストレージ」→「ローカルストレージ」→ `https://misskey.io`。コンテナータブで遊んでいた場合は同じコンテナーを使います。 | 表の「＋」を押し、できた行の名前と値をダブルクリックして編集。[Firefox 公式ガイド](https://firefox-source-docs.mozilla.org/devtools-user/storage_inspector/local_storage_session_storage/index.html) |
| Safari（Mac） | Safari →「設定」→「詳細」で「Webデベロッパ用の機能を表示」をオン。「開発」→「Webインスペクタを表示」→「ストレージ」→「ローカルストレージ」→ `misskey.io` | 表の末尾の空行をダブルクリック。[Apple の開発メニューガイド](https://support.apple.com/ja-jp/guide/safari/sfri20948/mac) · [表の編集方法](https://developer.apple.com/library/archive/documentation/AppleApplications/Conceptual/Safari_Developer_Guide/ResourcesandtheDOM/ResourcesandtheDOM.html) |

### 2. 原作の値を控え、フォークのキーにコピーする

| 保存項目 | 読み取り元（原作） | 書き込み先（フォーク） |
| --- | --- | --- |
| 名前・育成値・花・NP | `aiscript:flash:9p3itbedgcal048f:parameter` | `aiscript:flash:au7fq2u07vby0dj6:parameter` |
| 初期設定を済ませた印 | `aiscript:flash:9p3itbedgcal048f:tutorial` | `aiscript:flash:au7fq2u07vby0dj6:tutorial` |

1. 表で原作の ID `9p3itbedgcal048f` を探します。`parameter` の**値のセル**をダブルクリックし、セル内を全選択してコピーし、Esc で編集を閉じます。手元のプレーンテキストファイルに控え、先頭の `{` から末尾の `}` まであり、`"name"` がにゃんぷっぷーにつけた名前（おまかせなら空文字）であることを確認します。`tutorial` の値も控えます。通常は `true` です。
2. フォーク側に同名の項目があれば、上書きするとフォークでの育成記録が原作のセーブに置き換わります。先にその2つの値も「フォーク移行前」と分かる別のファイルに控えてください。元に戻すときは、この控えをフォーク側の同じ2行に書き戻せます。
3. 検索フィルターを外し、上表の**書き込み先**のキーを使います。すでにある行は値だけを編集し、ない行は新しく作ります。`parameter` に原作の値を丸ごと貼り付け、次に `tutorial` へ `true`（半角、引用符なし）を入力します。各値を Enter で確定し、2行ともフォークの ID になっていることを確認します。原作側のキーと値はそのまま残します。
4. フォークのページを再読み込みし、「Play」を押します。育成画面で名前・花・NPを確認できたら、「引継ぎコード」を発行して手元に保管できます。長期間遊んでいなかった場合は、再開時の時間経過で満腹度や親密度が変わります。

**名前をつける初期画面が出たら**、「決定」を押す前にページを再読み込みし、移行先の2行のキーと値を見直してください。原作の `parameter` が見つからない、または値が `null` のときは、移行先に書き込まず、以前使った端末やプロファイル、手元の引継ぎコードを確認してください。サイトデータを消去していて控えもない場合、Misskey.io にログインし直してもセーブは復元できません。

## 互換性

貼り付けられた旧コードを AiScript 0.19.0 で解析すると、食べ物を選ぶ `case 0 =>` で構文エラーになります。この版は先頭行で AiScript 1.2.1 を指定し、ごはんを4種類から直接抽選します。引継ぎコードは 0.19.0 と 1.2.1 の両方の乱数方式に対応し、保存には原作と同じ `parameter` と `tutorial` キーを使います。[Misskey.io の依存バージョン](https://github.com/MisskeyIO/misskey/blob/main/pnpm-lock.yaml) · [AiScript の変更履歴](https://github.com/aiscript-dev/aiscript/blob/master/CHANGELOG.md)

表情・説明書・お知らせは、起動時に原作の公開 Page から取得します。ブロックの順序が変わった場合や、セクションに移った場合も内容から識別します。必要なデータを読み取れないときは、保存データを書き換える前にメッセージを表示します。[原作のデータ Page](https://misskey.io/@ruruke/pages/1706593351064)

## Misskey の更新に追従するとき

配布するファイルは `main.is` の1本で、ビルドは不要です。変更する機能に応じて次の箇所を確認してください。

| 変更の種類 | 確認する箇所 |
| --- | --- |
| Page API・コンテンツの形式 | `readPage`、`collectPageBlocks`、`isGameData`。説明文の `##GetName()` などは公開 Page と共有する書式です。 |
| 育成・時間経過 | `applyCare` と `advanceIdle`。オンラインの1秒と、留守時間の3分の1を同じ計算に渡します。 |
| Play UI・MFM | `renderHome` で部品とイベントを登録し、`setText`、`renderCat` で表示を更新します。 |
| セーブ・引継ぎ | `defaults`、`storage`、`transferFields`。過去のコードを読むため、記録済みフィールドの並び順と乱数方式を保持します。 |
| タイマー | `start`、`tick`、`finish`。引継ぎやお別れで完了画面に移る際、育成・追従・反応・来客のタイマーを停止します。 |

## 回帰テスト

Node.js 22 以降で、リポジトリのルートから実行します。Misskey.io のアカウントは不要です。

```sh
npm --prefix plays/nyanpuppu/tests ci
npm --prefix plays/nyanpuppu/tests test
```

テストは公式 AiScript 処理系で `main.is` 全文を実行し、保存先・時計・Misskey API・UI をテスト用に置き換えます。AiScript の対象版を変更するときは、先頭のバージョン指定とテスト用 npm 依存を更新し、下記の引継ぎサンプルを両方確認してください。

## 動作確認

2026-12-01 に、ローカルの AiScript 1.2.1 と Misskey の UI 実装で、新規開始、説明書、お世話、追従、改名、保存・再開を確認しました。原作の発行処理を 0.19.0 と 1.2.1 で実行し、どちらのコードからも絵文字入りの名前と育成値を復元できました。改修前後の育成計算は、親密度、満腹度、経過時間、夏季の水分消費を組み合わせた 4,224 回の比較で一致しました。

README 記載の2組のキーを使ったローカルの移行テストでは、原作のテスト用セーブから「ミケ🐾」、42 NP、花6個を復元できました。原作の値の保持、フォーク側の移行前の値への書き戻し、`tutorial` をコピーし忘れた場合の初期画面も確認しました。

Misskey.io では原作のデータ Page とフォークの「Play」ボタンがある画面まで確認しました。3ブラウザーでの実データの移行は未検証です。

<details>
<summary>旧版の引継ぎを試すためのサンプル</summary>

新しいテスト用 Play の初期画面で次のコードを読み込み、リロードします。どちらも「ミケ🐾」、42 NP、花6個の同じ状態に戻れば成功です。

**AiScript 0.19.0 で発行**

```text
17319,212687,598320,2945426,-1,42300,0,216,20000,520,0,637,0,0,0,6336,114,2772,617224
```

**AiScript 1.2.1 で発行**

```text
17319,763171,74790,12422014,-1,4500,0,336,14000,200,0,532,0,0,0,6633,534,252,12344480
```

</details>
