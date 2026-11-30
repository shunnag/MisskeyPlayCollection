# サポートスクリプト

複数の作品で使う素材変換やデータ生成などのツールをここに置きます。特定の作品だけで使うツールは `plays/<作品名>/scripts/` に置くと、作品と一緒に変更履歴をたどれます。

ツールを追加するときは、実行環境、リポジトリのルートから実行するコマンド、入力と出力の例をここに記載してください。

- にゃんぷっぷーの原作Pageをバックアップするには、`python3 plays/nyanpuppu/scripts/backup-page.py` を実行します。保存先のJSONファイル名が表示されます。[バックアップと移行の手順](../plays/nyanpuppu/#データpageのバックアップと移行)
- iPhoneのSafariで原作の育成セーブを空のフォークへ移すには、ショートカットで `plays/nyanpuppu/scripts/restore-safari-save.js` を実行します。コピー結果が端末に表示されます。[iPhoneの手順](../plays/nyanpuppu/#iphoneのsafariだけでコピーする)
