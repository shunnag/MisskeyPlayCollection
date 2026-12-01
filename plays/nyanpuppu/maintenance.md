# にゃんぷっぷーとあそぼう！の開発と運用

[作品のREADMEに戻る](README.md)

## Playを設置する

[main.is](main.is) の先頭行 `/// @ 1.2.1` を含む全文を、Misskey.io の Play 編集画面のスクリプト欄に貼り付けます。

## 互換性

貼り付けられた旧コードを AiScript 0.19.0 で解析すると、食べ物を選ぶ `case 0 =>` で構文エラーになります。この版は先頭行で AiScript 1.2.1 を指定し、ごはんを4種類から直接抽選します。引継ぎコードは 0.19.0 と 1.2.1 の両方の乱数方式に対応し、保存には原作と同じ `parameter` と `tutorial` キーを使います。[Misskey.io の依存バージョン](https://github.com/MisskeyIO/misskey/blob/main/pnpm-lock.yaml) · [AiScript の変更履歴](https://github.com/aiscript-dev/aiscript/blob/master/CHANGELOG.md)

表情・説明書・お知らせは、起動時に原作の公開 Page から取得します。ブロックの順序が変わった場合や、セクションに移った場合も内容から識別します。必要なデータを読み取れないときは、保存データを書き換える前にメッセージを表示します。[原作のデータ Page](https://misskey.io/@ruruke/pages/1706593351064)

## データPageのバックアップと移行

このPageには、にゃんぷっぷーの表情に使う絵文字名、親密度ごとのセリフ、育て方の説明、お知らせが入っています。育成セーブは各プレイヤーのブラウザーに保存されます。以下の作業は作品の管理者が一度行えば済みます。

### 手元にバックアップする

リポジトリのルートで次を実行します。Python 3 の標準ライブラリを使い、公開APIから原作の本文ブロックとPage設定を取得します。ログインやAPIトークンは不要です。[Misskey の pages/show](https://github.com/misskey-dev/misskey/blob/develop/packages/backend/src/server/api/endpoints/pages/show.ts)

```sh
python3 plays/nyanpuppu/scripts/backup-page.py
```

保存先は実行後に表示されます。`plays/nyanpuppu/backups/` に毎回別名のJSONができるので、手元のバックアップにも保管してください。このフォルダのJSONはGitの対象外です。2026-12-01 取得分はテキスト2ブロックで、表情20種、説明10項目、お知らせ9件を確認しました。カスタム絵文字の画像はMisskey.ioから表示されるため、JSONに入るのは絵文字名です。

### 自分のPageに移す

1. **作成用のデータを準備します。** 下の `backup` に実際のファイル名を指定します。`jq` はローカルで、本文ブロックを保持したまま、新しいPage用のJSONを表示します。原作へのリンクと権利表記を概要に入れています。

   ```sh
   backup='plays/nyanpuppu/backups/nyanpuppu-page-2026-12-01.json'
   jq '{title: "にゃんぷっぷーとあそぼう！ データ", name: "nyanpuppu-data",
        summary: ("原作 " + .sourceUrl + " ／ 権利は瑠々華さん（@ruruke）に帰属します。"),
        content, variables, script, font, alignCenter, hideTitleWhenPinned}' "$backup"
   ```

2. **自分のアカウントでPageを作ります。** Misskey.io の「APIコンソール」で Endpoint を `pages/create` にし、Params に手順1の出力を貼り付けます。「With credential」をオンにして「Send」を押すと自分のアカウントに新しいPageが作成されます。公開後に `https://misskey.io/@自分のユーザー名/pages/nyanpuppu-data` を開き、本文が表示されることを確認します。[Misskey.io のAPIコンソール](https://misskey.io/api-console) · [pages/create の仕様](https://github.com/misskey-dev/misskey/blob/develop/packages/backend/src/server/api/endpoints/pages/create.ts)
3. **公開中のフォークの参照先を切り替えます。** `main.is` の先頭付近にある `sourcePage` の `username` を自分のユーザー名（`@` なし）、`name` を新しいPageのURL末尾に変更します。**今のフォークのPlayを編集**して保存すれば、Play ID が保たれ、プレイヤーは同じセーブで再開できます。「育て方の説明を聞く」と郵便受けで表示を確認してください。元に戻すときは `{ username: 'ruruke', name: '1706593351064' }` を指定します。[フォーク版のPlay](https://misskey.io/play/au7fq2u07vby0dj6)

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

テストは公式 AiScript 処理系で `main.is` 全文を実行し、保存先・時計・Misskey API・UI をテスト用に置き換えます。AiScript の対象版を変更するときは、先頭のバージョン指定とテスト用 npm 依存を更新し、[回帰テスト](tests/game.test.mjs)の旧版と現行版の互換テストが両方通ることを確認してください。

## 動作確認

2026-12-01 に、ローカルの AiScript 1.2.1 と Misskey の UI 実装で、新規開始、説明書、お世話、追従、改名、保存・再開を確認しました。原作の発行処理を 0.19.0 と 1.2.1 で実行し、どちらのコードからも絵文字入りの名前と育成値を復元できました。改修前後の育成計算は、親密度、満腹度、経過時間、夏季の水分消費を組み合わせた 4,224 回の比較で一致しました。

[プレイヤー向け手順](README.md#copy-play-save)に記載した2組のキーを使ったローカルの移行テストでは、原作のテスト用セーブから「ミケ🐾」、42 NP、花6個を復元できました。原作の値の保持、フォーク側の移行前の値への書き戻し、`tutorial` をコピーし忘れた場合の初期画面も確認しました。

Misskey.io では原作のデータ Page とフォークの「Play」ボタンがある画面まで確認しました。PCの3ブラウザーとスマートフォン実機での移行は未検証です。
