# 今日は何日？

今日の日付を表示します

[Misskey.ioで「今日は何日？」を遊ぶ](https://misskey.io/play/au8w9p5m3vsj02ho)

<details>
<summary>作品の仕組み・設置方法・動作確認（ネタバレあり）</summary>

> 今日は 8月32日です
>
> プールじまいのかんばんに「もう一回」と小さく書いてあった。

Playを開くと、終わらない8月の日付と、こどもの夏休みの日記が一行ずつ出ます。8月はのびのび遊んだ記録です。秋からは、まわりの景色や自分のノートに、小さな違和感が残りはじめます。

## 日付と日記

日付は日記の上に大きく中央に表示され、日本時間の午前0時に切り替わります。9月1日は8月32日、9月2日は8月33日。次の7月31日は、途中に2月29日があれば8月366日、それ以外は8月365日です。8月1日に開くとまた8月1日に戻り、その日だけ日付のまわりに星がきらめきます。

同じ日、同じMisskeyアカウントなら別の端末で開いても同じ一言を読めます。ログアウト中の読者には共通の日替わりの一言が出ます。日記の下の「投稿」を押すと、同じ日付と一言、タグ `#今日は何日？`、このPlayへのリンクが入った投稿画面が開きます。

## Pagesの配信

Play本体は `@shunnag@misskey.io` が公開し、日記600文は `@shunnag_sub@misskey.io` の9冊のPageから配信しています。8月は28文。9月から7月までは各月の1〜15日と16日〜月末で26文ずつ用意しています。Playは起動時に今日の1冊を読み、該当する節から1文を選びます。[Play本体](main.is) · [日記の原稿](pages/)

| 日記帳 | 期間 | 内容 |
| --- | --- | --- |
| [第1冊](https://misskey.io/@shunnag_sub/pages/endless-august-01-sunflowers) | 8月 | 砂のトンネル、プール、夏祭り |
| [第2冊](https://misskey.io/@shunnag_sub/pages/endless-august-02-extra-days) | 9月〜10月前半 | 夏休みのおまけ、秋が混じる町 |
| [第3冊](https://misskey.io/@shunnag_sub/pages/endless-august-03-long-shadows) | 10月後半〜11月 | 帰り道、影、まどガラス |
| [第4冊](https://misskey.io/@shunnag_sub/pages/endless-august-04-snow-globe) | 12月〜1月前半 | 雪の中の夏、家族の席、お正月 |
| [第5冊](https://misskey.io/@shunnag_sub/pages/endless-august-05-spare-days) | 1月後半〜2月 | 少しちがう思い出、対になる物 |
| [第6冊](https://misskey.io/@shunnag_sub/pages/endless-august-06-roll-call) | 3月〜4月前半 | 出席、卒業式、新しい教室 |
| [第7冊](https://misskey.io/@shunnag_sub/pages/endless-august-07-pencil-marks) | 4月後半〜5月 | 通学路、えんぴつの跡、余白の返事 |
| [第8冊](https://misskey.io/@shunnag_sub/pages/endless-august-08-faint-writing) | 6月 | 二重の字、となりの行 |
| [第9冊](https://misskey.io/@shunnag_sub/pages/endless-august-09-back-cover) | 7月 | 消えかけた日付、一まい目のしみ |

各Pageの本文はテキストブロック1個です。`# 9月前半` のような見出しの下に、1行につき日記を1文ずつ置きます。文章は該当する見出しの下に追記すると、そのまま抽選に加わります。

別のアカウントで設置するときは、Pagesの「ページの作成」を開き、ページURLの末尾を `endless-august-` と原稿のファイル名（拡張子を除く）の組み合わせにします。たとえば1冊目は `endless-august-01-sunflowers` です。「コンテンツ」のテキストに原稿を丸ごと貼り、公開で保存します。9冊そろったら、Play本体の `pageOwner` を自分のユーザー名に変えてPlayの作成画面に貼り付けます。[Misskey.ioのPage作成画面](https://misskey.io/pages/new) · [Play作成画面](https://misskey.io/play/new)

## 動作確認

2026年12月2日、Misskey.io（2026.7.0-io.3f-22a9ee8e21）で9冊の公開本文を原稿と照合しました。公開Playを開くと「今日は 8月124日です」と12月前半の日記が表示され、同じアカウントで開き直して同じ文が出ることを確認しました。

ローカルのAiScript 1.2.1で検証しました。1999・2023・2024・2099年の8月1日から翌8月1日まで全日を順に開き、日付と取得したPage・節を照合しました。日本時間の深夜、同じユーザーの再表示、ゲスト、Page取得失敗からの再試行、600文の重複も確認できます。

```sh
cd tests
npm ci
npm test
```

</details>
