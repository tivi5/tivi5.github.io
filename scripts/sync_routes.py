"""Synchronize static route entry points from the canonical index.html."""
from pathlib import Path
import sys
root = Path(__file__).resolve().parents[1]
source = (root / "index.html").read_bytes()
for route in ("editions", "presidentielle", "presidentielle/candidats", "presidentielle/campagne", "presidentielle/verifications", "profil", "live"):
    path = root / route / "index.html"
    if "--check" in sys.argv:
        if not path.exists() or path.read_bytes() != source:
            raise SystemExit(f"Route désynchronisée: {path}")
    else:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(source)
print("Routes synchronisées.")
