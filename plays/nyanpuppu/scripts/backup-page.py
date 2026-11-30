"""にゃんぷっぷーの原作 Page を取得し、復元に使う本文と設定を保存する。"""

import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import Request, urlopen


SOURCE = {"username": "ruruke", "name": "1706593351064"}
BACKUPS = Path(__file__).resolve().parents[1] / "backups"


def snapshot(page):
    if page["user"]["username"] != SOURCE["username"] or page["name"] != SOURCE["name"]:
        raise ValueError("取得した Page の作者または URL 名が異なります")
    if not isinstance(page["content"], list) or not page["content"]:
        raise ValueError("取得した Page に本文ブロックがありません")
    required = ("id", "name", "title", "content", "variables", "script")
    optional = ("createdAt", "updatedAt", "summary", "font", "alignCenter",
                "hideTitleWhenPinned", "eyeCatchingImageId", "visibility")
    return {
        "sourceUrl": "https://misskey.io/@ruruke/pages/1706593351064",
        "user": {"username": SOURCE["username"]},
        **{field: page[field] for field in required},
        **{field: page[field] for field in optional if field in page},
    }


def main():
    request = Request(
        "https://misskey.io/api/pages/show",
        data=json.dumps(SOURCE).encode("utf-8"),
        headers={"Content-Type": "application/json"},
    )
    with urlopen(request, timeout=20) as response:
        data = snapshot(json.load(response))

    contents = json.dumps(data, ensure_ascii=False, indent=2) + "\n"
    BACKUPS.mkdir(exist_ok=True)
    timestamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    path = BACKUPS / f"nyanpuppu-page-{timestamp}.json"
    with path.open("x", encoding="utf-8") as output:
        output.write(contents)
    print(path)


if __name__ == "__main__":
    try:
        main()
    except (OSError, KeyError, TypeError, ValueError) as error:
        sys.exit(f"Page をバックアップできませんでした。{error}")
