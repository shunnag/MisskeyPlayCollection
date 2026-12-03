"""釣りにゃぷ日誌の潮見表をMisskeyのPageで配信する。"""
import argparse
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import re
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import NAMESPACE_URL, uuid5
from zoneinfo import ZoneInfo

ORIGIN = "https://misskey.io"
OWNER = "shunnag_sub"
SLUG = "nyanpuppu-fishing-tide"
TITLE = "釣りにゃぷ日誌　桟橋の潮見表"
MARK = "釣りにゃぷ日誌・桟橋の潮見表"
LEGACY_MARK = "にゃんぷっぷ〜の釣り堀・桟橋の潮見表"
BASIC = "blobcat blobcatuwu blobcataww blobcatboopblush blobcat_hatena blobcat_lookingyou blobcat_ozigi blobcat_yay".split()
FISH = "fugu crab eel sacabambaspis clione axolotl_thumbsup orca sea_anemone isogintyaku rainbowshark real_sawagani blobfish kuzira_kun".split()
RESIDENTS = [
    BASIC[:4], FISH[:4], ["blobpudding", "blobpudding_happy", "blobcappa_happybirthday"],
    ["taiyaki", "ajifly", "chikuwa", "sijimi"], ["sakura", "clover", "ohana_nemophila"],
    ["flyingdisc", "pepper_mill", "silver_ingot"], ["blobcat_fishing", "blobcat_swim", "meowblush"],
    ["ai_wave", "smiling_ai", "murakamisan_parasol"],
]
LIMITS = (6, 8, 12, 12, 16, 16, 24, 24)
NAME = re.compile(r"[A-Za-z0-9_]{1,100}\Z")


def habitat(name, category):
    if name in BASIC:
        return 0
    if name in FISH:
        return 1
    root = category.split(" / ")[0]
    if root in ("005 Blob", "Animals"):
        return 2
    if category.startswith(("Materials / Foods", "Materials / Drinks")):
        return 3
    if category == "Materials / Nature":
        return 4
    if root == "Objects" and name != "rain_boots":
        return 5
    if root in ("006 Blobcat", "007 BlobCatMeow"):
        return 6
    if root in ("000 Misskey.io Original", "001 Misskey", "002 Ai", "003 村上さん"):
        return 7
    return None


def build_feed(emojis, day):
    pools = [set() for _ in LIMITS]
    for emoji in emojis:
        name = emoji.get("name")
        category = emoji.get("category")
        if not isinstance(name, str) or not NAME.fullmatch(name) or not isinstance(category, str):
            continue
        if emoji.get("isSensitive") or emoji.get("roleIdsThatCanBeUsedThisEmojiAsReaction"):
            continue
        index = habitat(name, category)
        if index is not None:
            pools[index].add(name)
    lines = ["NYAPOND/1", day]
    for index, pool in enumerate(pools):
        if not pool:
            raise ValueError(f"水域 {index + 1} の候補が空です。公開前に停止しました。")
        residents = [name for name in RESIDENTS[index] if name in pool]
        guests = sorted(pool.difference(residents), key=lambda n: hashlib.sha256(f"{day}/{n}".encode()).digest())
        lines.append(" ".join((residents + guests)[:LIMITS[index]]))
    return "\n".join(lines)


def blocks(feed):
    day = feed.splitlines()[1]
    intro = f"{MARK}\n{day} の放流記録。各行は浅い順に、足元・沖の魚影です。"
    return [{"type": "text", "id": str(uuid5(NAMESPACE_URL, f"{SLUG}/{i}")), "text": s}
            for i, s in enumerate((intro, feed))]


class APIError(RuntimeError):
    def __init__(self, endpoint, status, code):
        super().__init__(f"{endpoint}: HTTP {status} ({code})")
        self.code = code


def api(endpoint, data, token=None):
    headers = {"Content-Type": "application/json", "User-Agent": "Nyapond/1.0"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = Request(f"{ORIGIN}/api/{endpoint}", json.dumps(data).encode(), headers)
    try:
        with urlopen(req, timeout=45) as response:
            body = response.read(16 * 1024 * 1024 + 1)
    except HTTPError as err:
        try:
            code = json.loads(err.read(4096))["error"]["code"]
        except (ValueError, KeyError, TypeError):
            code = "HTTP_ERROR"
        raise APIError(endpoint, err.code, code) from None
    if len(body) > 16 * 1024 * 1024:
        raise ValueError(f"{endpoint}: 応答が上限を超えました")
    return json.loads(body) if body else None


def check_page(page):
    if (page.get("name") != SLUG or page.get("user", {}).get("username") != OWNER
            or page["user"].get("host") is not None or page.get("visibility", "public") != "public"
            or not page.get("id") or not page.get("content")
            or page["content"][0].get("text", "").partition("\n")[0] not in (MARK, LEGACY_MARK)):
        raise ValueError("Pageの所有者・公開範囲・専用の見出しを確認できません。")


def publish(feed, token, call=api):
    lookup = {"name": SLUG, "username": OWNER}
    content = blocks(feed)
    try:
        page = call("pages/show", lookup)
    except APIError as err:
        if err.code != "NO_SUCH_PAGE":
            raise
        # Only automatic creation needs read:account. Existing Pages need write:pages alone.
        me = call("i", {}, token)
        if me.get("username") != OWNER or me.get("host") is not None:
            raise ValueError(f"トークンは @{OWNER} のものを指定してください。")
        page = call("pages/create", {"name": SLUG, "title": TITLE, "content": content,
                                    "variables": [], "script": "", "visibility": "public"}, token)
    check_page(page)
    if page.get("title") != TITLE or page["content"] != content:
        call("pages/update", {"pageId": page["id"], "title": TITLE, "content": content}, token)
    public = call("pages/show", lookup)
    check_page(public)
    if public["id"] != page["id"] or public.get("title") != TITLE or public["content"] != content:
        raise ValueError("匿名で読み直したPageと今回の潮見表が一致しません。")
    return public["id"]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, help="保存した api/emojis JSON で試す")
    parser.add_argument("--preview", action="store_true", help="配信せずに本文を標準出力へ")
    args = parser.parse_args()
    if args.catalog and not args.preview:
        parser.error("--catalog は --preview と組み合わせてください")
    catalog = json.loads(args.catalog.read_text()) if args.catalog else api("emojis", {})
    day = datetime.now(ZoneInfo("Asia/Tokyo")).date().isoformat()
    feed = build_feed(catalog["emojis"], day)
    if args.preview:
        print(feed)
    else:
        path = Path(os.environ["CREDENTIALS_DIRECTORY"]) / "misskey-token"
        token = path.read_text().strip()
        if not token:
            raise ValueError("Pages用トークンが空です")
        page_id = publish(feed, token)
        print(f"{day} {sum(len(line.split()) for line in feed.splitlines()[2:])}種 配信確認済み Page {page_id}")


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, KeyError) as exc:
        sys.exit(str(exc))
