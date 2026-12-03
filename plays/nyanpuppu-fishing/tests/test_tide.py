import copy
from pathlib import Path
import sys
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "vps"))
import tide


def catalog():
    categories = ["006 Blobcat", "Animals", "005 Blob", "Materials / Foods", "Materials / Nature",
                  "Objects", "007 BlobCatMeow", "002 Ai"]
    rows = []
    for i, names in enumerate(tide.RESIDENTS):
        rows.extend({"name": n, "category": categories[i]} for n in names)
    rows.extend({"name": f"guest_{i}", "category": "Objects"} for i in range(80))
    return rows


class Pages:
    def __init__(self):
        self.page = None
        self.calls = []
        self.account = tide.OWNER

    def __call__(self, endpoint, data, token=None):
        self.calls.append(endpoint)
        if endpoint == "pages/show":
            assert token is None
            assert data == {"username": tide.OWNER, "name": tide.SLUG}
            if self.page is None:
                raise tide.APIError(endpoint, 400, "NO_SUCH_PAGE")
            return copy.deepcopy(self.page)
        assert token == "test-only"
        if endpoint == "i":
            return {"username": self.account, "host": None}
        if endpoint == "pages/create":
            self.page = {**data, "id": "page1", "user": {"username": self.account, "host": None}}
            return copy.deepcopy(self.page)
        assert endpoint == "pages/update"
        assert set(data) == {"pageId", "title", "content"}
        assert data["pageId"] == self.page["id"]
        self.page["content"] = data["content"]
        self.page["title"] = data["title"]


class TideTests(unittest.TestCase):
    def test_habitats_and_rotation(self):
        rows = catalog() + [
            {"name": "suspicious", "category": "Letters / Japanese"},
            {"name": "bait]oops", "category": "Animals"}, {"name": "rain_boots", "category": "Objects"},
            {"name": "hidden", "category": "005 Blob", "isSensitive": True},
        ]
        today = tide.build_feed(rows, "2026-12-03")
        self.assertEqual(today, tide.build_feed(list(reversed(rows)) + rows[:2], "2026-12-03"))
        self.assertNotEqual(today, tide.build_feed(rows, "2026-12-04"))
        banks = [s.split() for s in today.splitlines()[2:]]
        for bank, residents, cap in zip(banks, tide.RESIDENTS, tide.LIMITS, strict=True):
            self.assertEqual(bank[:len(residents)], residents)
            self.assertLessEqual(len(bank), cap)
            self.assertEqual(len(bank), len(set(bank)))
        for name in ["suspicious", "bait]oops", "rain_boots", "hidden"]:
            self.assertNotIn(name, today)
        with self.assertRaises(ValueError):
            tide.build_feed([], "2026-12-03")

    def test_create_update_retry_and_owner(self):
        page = Pages()
        first = tide.build_feed(catalog(), "2026-12-03")
        self.assertEqual(tide.publish(first, "test-only", page), "page1")
        self.assertEqual(page.calls, ["pages/show", "i", "pages/create", "pages/show"])
        page.calls.clear()
        tide.publish(first, "test-only", page)
        self.assertEqual(page.calls, ["pages/show", "pages/show"])
        second = tide.build_feed(catalog(), "2026-12-04")
        tide.publish(second, "test-only", page)
        self.assertEqual(page.calls[-3:], ["pages/show", "pages/update", "pages/show"])
        page.page["content"][0]["text"] = "別の作品"
        with self.assertRaises(ValueError):
            tide.publish(first, "test-only", page)
        self.assertEqual(page.calls[-1], "pages/show")
        fresh = Pages()
        fresh.account = "another"
        with self.assertRaises(ValueError):
            tide.publish(first, "test-only", fresh)
        self.assertNotIn("pages/create", fresh.calls)

    def test_transport_failure_does_not_create_page(self):
        calls = []
        def offline(endpoint, data):
            calls.append(endpoint)
            raise tide.APIError(endpoint, 503, "UNAVAILABLE")
        with self.assertRaises(tide.APIError):
            tide.publish(
                tide.build_feed(catalog(), "2026-12-03"), "test-only", offline)
        self.assertEqual(calls, ["pages/show"])

    def test_rename_existing_page_without_changing_its_id_or_feed(self):
        page = Pages()
        feed = tide.build_feed(catalog(), "2026-12-03")
        page_id = tide.publish(feed, "test-only", page)
        for old_marker in (tide.LEGACY_MARK, tide.MARK):
            page.page["title"] = "旧題"
            page.page["content"][0]["text"] = page.page["content"][0]["text"].replace(tide.MARK, old_marker)
            page.calls.clear()
            self.assertEqual(tide.publish(feed, "test-only", page), page_id)
            self.assertEqual(page.calls, ["pages/show", "pages/update", "pages/show"])
            self.assertEqual(page.page["title"], tide.TITLE)
            self.assertEqual(page.page["content"], tide.blocks(feed))


if __name__ == "__main__":
    unittest.main()
