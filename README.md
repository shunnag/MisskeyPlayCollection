# Misskey Play Collection

Misskey.io 向けの Play と、その制作に使うサポートスクリプトをまとめています。

- [作品一覧](plays/) — 各作品の遊び方、AiScript ソース、Misskey.io で遊べるリンクを掲載します。
- [釣りにゃぷ日誌](plays/nyanpuppu-fishing/) — にゃんぷっぷ〜、今日はなに釣る？　桜の桟橋から絵文字を釣り集める日誌です。[Misskey.ioで遊ぶ](https://misskey.io/play/auacf2ecfho301li)
- [にゃんぷっぷ〜リバーシ](plays/nyanpuppu-reversi/) — Misskey.ioの5人のにゃんぷっぷ〜と対局できます。[思考エンジン「Sumire」の開発記事](plays/nyanpuppu-reversi/engine.md)
- 「にゃんぷっぷーとあそぼう！」の原作が起動しないときは、遊んでいた端末に残っている育成データをフォーク版に引き継げます。[パソコンでの手順](plays/nyanpuppu/#パソコンでフォーク版に引き継ぐ) · [スマホでの手順](plays/nyanpuppu/#スマホでフォーク版に引き継ぐ)
- [サポートスクリプト](scripts/) — 素材の変換や動作確認など、開発時に使うツールを置きます。
- [作品のひな形](templates/play/) — 新しい作品用の `main.is` と説明書をまとめています。

## 作品を追加する

1. 作品ごとに短い英小文字のフォルダ名を付けます。たとえば `daily-draw` を追加する場合は、リポジトリのルートで次を実行します。

   ```sh
   cp -R templates/play plays/daily-draw
   ```

2. `main.is` に Play のコード全文を置き、同じフォルダの `README.md` にタイトル、説明、遊び方を書きます。画像やスクリーンショットは、その作品の `assets/` にまとめます。
3. Misskey.io の Play 作成画面でタイトルと説明を入力し、スクリプト欄に `main.is` の全文を貼り付けます。作品を動かして確認したら、作品の README に確認日と結果を残し、作品一覧に追加します。[Misskey.io の Play 作成画面](https://misskey.io/play/new)

## 過去の作品を取り込むとき

元のコードに AiScript のバージョン指定（`/// @ …`）があれば、その行も含めてコピーします。Misskey ではこの指定が旧版の互換動作に使われる場合があります。Misskey.io のスクラッチパッドで現在の実行環境を調べるには `<: Core:v` を実行します。[Misskey の互換動作の説明](https://misskey-hub.net/ja/blog/2025-08-31-release/) · [AiScript の使い方](https://misskey-hub.net/ja/docs/for-developers/aiscript/)
