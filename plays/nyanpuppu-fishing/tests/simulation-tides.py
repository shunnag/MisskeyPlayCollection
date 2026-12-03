"""Generate the daily shore pools used before unlocking the ocean in the balance test."""
from datetime import date, timedelta
import json
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "vps"))
from tide import build_feed

catalog = json.loads(Path(sys.argv[1]).read_text())["emojis"]
first_day = date(2026, 12, 3)
print(json.dumps([build_feed(catalog, (first_day + timedelta(days=i)).isoformat())
                  for i in range(120)]))
