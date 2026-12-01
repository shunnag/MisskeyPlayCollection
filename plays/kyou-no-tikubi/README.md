# 今日の乳首

名前かタグに「tikubi」「chikubi」「乳首」を含むカスタム絵文字を日替わりで集めるPlayです。「あつめた乳首」でコレクションを開き、「なでる」でその日の絵文字をなでられます。

| 版 | 使い方 |
| --- | --- |
| [単体版](standalone.is) | Playのスクリプト欄に貼り付けると、そのサーバーの絵文字を検索します。VPS移行時に使用していたカテゴリキャッシュ版 `01_current_user_baseline_category_cache.txt` です。 |
| [Pages＋VPS版 1.0.1](main.is) | VPSで候補を抽出し、公開Misskey PageからPlayに配信します。配布物の手順で候補Pageを用意し、Playに貼り付けるコードの `FEED_PAGE_ID` にそのPageのIDを設定してください。 |

2026年9月2日の配布物には、Play本体、候補配信プログラム、テスト、導入・運用手順が入っています。展開後は `README.md` と `docs/VPS_DEPLOYMENT.md` を参照してください。単体方式の初版からv5.3実験版までの途中版も収録しています。[1.0.1 配布物](kyou-no-tikubi-pages-1.0.1.tar.gz) · [途中版のソース](history/)

2026年12月2日、ローカルのAiScript 1.2.1で、単体版は対象絵文字が1件と0件の両方を確認しました。Pages版はPage ID未設定時の案内と、テスト用のPage・絵文字API応答で抽選結果が出ることを確認しました。実際のVPSからの配信とMisskey上での動作は未確認です。
