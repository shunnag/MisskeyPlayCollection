# にゃんぷっぷーとあそぼう！

にゃんぷっぷーに名前をつけて、なでたり、ごはんや水をあげたりして育てる Misskey Play です。[Misskey.io でフォーク版を開く](https://misskey.io/play/au7fq2u07vby0dj6)

このスクリプトは瑠々華さん（@ruruke）の作品をフォークしたものです。権利は瑠々華さん（@ruruke）に帰属します。原作には「代理で運用しております」と記載されています。[原作のPlay](https://misskey.io/play/9p3itbedgcal048f) · [瑠々華さんのプロフィール](https://misskey.io/@ruruke)

<a id="原作が起動しないときのデータ引継ぎ"></a>

## 原作の育成データをフォーク版に引き継ぐ

**原作が起動しなくても、遊んでいたブラウザーにセーブが残っていれば、同じ端末でにゃんぷっぷーのお世話を再開できます。** Misskey.io はPlayごとに保存先を分けています。原作の「Play」を押したり引継ぎコードを発行したりする必要はなく、原作の記録をフォーク版の保存先へコピーします。

原作で使っていたブラウザーとプロファイルで、**フォーク版のタイトル画面**を開きます。ホーム画面に追加したMisskeyで遊んでいた方はそのWebアプリを使ってください。プライベートタブにだけ記録がある場合は、そのタブを閉じずにフォーク版へ移動します。[フォーク版を開く](https://misskey.io/play/au7fq2u07vby0dj6)

| 原作で遊んでいた環境 | 手順 |
| --- | --- |
| パソコンのChrome・Firefox・Safari | [パソコンでフォーク版に引き継ぐ](#パソコンでフォーク版に引き継ぐ) |
| スマホのブラウザー・ホーム画面のWebアプリ | [スマホでフォーク版に引き継ぐ](#スマホでフォーク版に引き継ぐ) |

<a id="パソコンからの移行"></a>

## パソコンでフォーク版に引き継ぐ

1. フォーク版のタイトル画面で「Play」を押す前に、下表の操作で `https://misskey.io` のローカルストレージを開きます。Firefoxのコンテナータブで遊んでいた場合は、同じコンテナーを使います。
2. 開いた表の中で、[原作の2項目をフォーク版にコピー](#copy-play-save)します。フォーク版が別のタブで動いている場合は、コピー前にそのタブをタイトル画面に戻して自動保存を止めてください。
3. フォーク版を再読み込みして「Play」を押し、育てていたにゃんぷっぷーの名前とNPを確認します。

| ブラウザー | ローカルストレージを開く | 新しいキーを追加する |
| --- | --- | --- |
| Chrome | 右クリック →「検証」→「アプリケーション」→「ローカル ストレージ」→ `https://misskey.io` | 表の空白部分をダブルクリック。[Chromeの操作ガイド](https://developer.chrome.com/docs/devtools/storage/localstorage?hl=ja) |
| Firefox | 右クリック →「調査」→「ストレージ」→「ローカルストレージ」→ `https://misskey.io` | 「＋」を押し、追加した行の名前と値をダブルクリックして編集。[Firefoxの操作ガイド](https://firefox-source-docs.mozilla.org/devtools-user/storage_inspector/local_storage_session_storage/index.html) |
| Safari（Mac） | Safariの「設定」→「詳細」でWebデベロッパ用の機能を表示。「開発」→「Webインスペクタを表示」→「ストレージ」→「ローカルストレージ」→ `misskey.io` | 表の末尾の空行をダブルクリック。[Safariの開発メニュー](https://support.apple.com/ja-jp/guide/safari/sfri20948/mac) · [表の編集方法](https://developer.apple.com/library/archive/documentation/AppleApplications/Conceptual/Safari_Developer_Guide/ResourcesandtheDOM/ResourcesandtheDOM.html) |

<a id="スマートフォンで引き継ぐ"></a>
<a id="iphoneのsafariだけでコピーする"></a>

<a id="スマホからスマホへの移行"></a>

## スマホでフォーク版に引き継ぐ

**iPhoneのSafariで遊んでいた方**は、同じSafariでフォーク版を開き、共有メニューからショートカットを1回実行します。「コピーしました」と表示されたらページを再読み込みし、「Play」を押して名前とNPを確認します。フォーク側に別の育成記録があると、ショートカットはコピーを中止します。[Safariのショートカットを作って実行する手順](safari-shortcuts.md)

**AndroidのChrome・Firefox、iPhoneのホーム画面のWebアプリなどで遊んでいた方**は、パソコンをUSBでつなぎ、スマホ内の記録をコピーします。パソコンはスマホの保存項目を画面に表示して編集するために使います。

1. スマホでフォーク版のタイトル画面を開いたまま、下表に従って接続します。パソコンの開発ツールで、そのスマホのMisskey.ioのタブまたはWebアプリを選びます。
2. 開いたローカルストレージ内で、[原作の2項目をフォーク版にコピー](#copy-play-save)します。
3. スマホでフォーク版を再読み込みして「Play」を押し、にゃんぷっぷーの名前とNPを確認します。

<a id="usb-inspect"></a>
<a id="パソコンからスマートフォンのセーブを取り出す"></a>

### USBでスマホの保存先を開く

データ通信対応のケーブルを使い、端末側で接続を許可します。接続後は対象のタブのローカルストレージから `https://misskey.io` を選びます。

| スマホのブラウザー | 接続に使うパソコンと操作 |
| --- | --- |
| Android・Chrome | Androidの開発者向けオプションで「USBデバッグ」をオン。パソコンのChromeで `chrome://inspect/#devices` →「Discover USB devices」→ 対象タブの「inspect」。[Googleの手順](https://developer.chrome.com/docs/devtools/remote-debugging/) |
| Android・Firefox | Androidの「USBデバッグ」とFirefoxの「USB経由でリモートデバッグ」をオン。パソコンのFirefoxで `about:debugging` →「セットアップ」でUSBデバイスを有効にし、端末に接続して対象タブの「調査」。[Mozillaの手順](https://firefox-source-docs.mozilla.org/devtools-user/about_colon_debugging/index.html) |
| iPhone・Safari／ホーム画面のWebアプリ | iPhoneの「設定」→「アプリ」→「Safari」→「詳細」で「Webインスペクタ」をオン。MacのSafariで「開発」→ iPhone名 → 対象のタブまたはWebアプリ。[Appleの手順](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios) |
| iPhone・Chrome | iOS 16.4以降・Chrome 115以降では、Chromeの「設定」→「コンテンツの設定」で「Web Inspector」をオンにしてChromeを再起動し、MacのSafariの「開発」からiPhoneのChromeタブを選択。プライベートタブしか残っていない場合は、再起動で記録を失う可能性があります。[Googleの手順](https://developer.chrome.com/blog/debugging-chrome-on-ios) |

iPhoneのFirefoxなどのアプリは、Macの「開発」メニューにそのアプリの対象タブが表示される場合に利用できます。USB接続を使った移行はスマホ実機で未検証です。[Appleのアプリ内コンテンツの説明](https://developer.apple.com/documentation/safari-developer-tools/inspecting-ios)

<a id="copy-play-save"></a>

## コピーする2つの保存項目

**読み取り元（原作）**

- 名前・育成値・花・NP　`aiscript:flash:9p3itbedgcal048f:parameter`
- 初期設定を済ませた印　`aiscript:flash:9p3itbedgcal048f:tutorial`

**書き込み先（フォーク版）**

- 名前・育成値・花・NP　`aiscript:flash:au7fq2u07vby0dj6:parameter`
- 初期設定を済ませた印　`aiscript:flash:au7fq2u07vby0dj6:tutorial`

1. **原作の値を控える。** 原作の `parameter` の値をダブルクリックし、セルの中で全選択してコピーし、Escで編集を閉じます。プレーンテキストに保存し、先頭の `{` から末尾の `}` まであり、`"name"` がつけた名前（未入力なら空文字）であることを確認します。`tutorial` の値も控えます。通常は `true` です。
2. **フォーク側に記録があれば先に保管する。** 上書きするとフォークでの育成記録が原作の状態に置き換わります。フォーク側の2項目を別のファイルに控えておくと、同じキーに書き戻せます。
3. **フォークの2行に書き込む。** 上の書き込み先のキーを使い、ある行は値を編集し、ない行は追加します。まず `parameter` に原作の値を全文貼り付け、次に `tutorial` に `true`（半角・引用符なし）を入力します。各値をEnterで確定します。原作の行を残したまま、移行先に2行そろえば完了です。

**見つからないとき**は、元の端末・ブラウザー・プロファイルを確認してください。原作の `parameter` がどこにも残っておらず、控えもない場合、ログインだけでの復元はできません。移行後に名前をつける初期画面が出たら、「決定」を押す前にフォークの2つのキーと値を見直してください。長期間遊んでいなかった場合、再開時に満腹度や親密度は時間経過で変わります。

<details>
<summary>別のスマホでフォーク版を遊びたいとき（補足）</summary>

iPhoneのSafari同士なら、原作のセーブをファイルで渡せます。[別のiPhoneで再開する手順](safari-shortcuts.md#別のiphoneで再開する場合)

USBを使う場合は、原作で遊んだ端末から上の2項目を控え、再開したいスマホでフォーク版のタイトル画面を開きます。そのスマホをパソコンに接続し、控えた値をフォーク版のキーに書き込んでください。

</details>

## はじめて遊ぶ方へ

フォーク版で「Play」を押し、名前を入力して「決定」を選びます。「あそび」「ごはん」「おみず」を選んでにゃんぷっぷーに触れるとお世話ができます。盤面に触れると、その場所まで追いかけてきます。

<a id="データpageのバックアップと移行"></a>

## 作品の管理

[開発・運用ガイド](maintenance.md)に、Playの設置、原作のデータPageのバックアップ、AiScriptの互換性、回帰テストをまとめています。
