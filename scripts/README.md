# サポートスクリプト

複数の作品で使う素材変換やデータ生成などのツールをここに置きます。特定の作品だけで使うツールは `plays/<作品名>/scripts/` に置くと、作品と一緒に変更履歴をたどれます。

ツールを追加するときは、実行環境、リポジトリのルートから実行するコマンド、入力と出力の例をここに記載してください。

## にゃんぷっぷーとあそぼう！

- iPhoneのSafariで原作を遊んでいた方は、フォーク版の共有メニューからショートカットを実行すると、同じiPhoneに残っている育成データをコピーできます。[iPhoneの手順とスクリプト](../plays/nyanpuppu/safari-shortcuts.md)
- 管理者向けの `python3 plays/nyanpuppu/scripts/backup-page.py` は、原作のデータPageを取得し、保存したJSONファイルのパスを表示します。[データPageのバックアップ手順](../plays/nyanpuppu/maintenance.md#データpageのバックアップと移行)
