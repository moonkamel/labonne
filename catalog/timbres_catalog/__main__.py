"""CLI : python -m timbres_catalog [harvest|enrich|export|all] [--countries urss,inde]"""
from __future__ import annotations

import argparse
import logging
from collections import Counter
from pathlib import Path

from .http import PoliteClient
from .pipeline import Store, countries_by_keys, enrich, export, harvest

ROOT = Path(__file__).resolve().parent.parent
SERVER_JSON = ROOT.parent / "server" / "prisma" / "data" / "catalog.json"


def main(argv: list[str] | None = None) -> None:
    ap = argparse.ArgumentParser(prog="timbres-catalog", description="Catalogue de timbres depuis Wikimedia Commons")
    ap.add_argument("step", choices=["harvest", "enrich", "export", "all"])
    ap.add_argument("--countries", help="clés de pays séparées par des virgules (défaut : toutes)")
    ap.add_argument("--data", type=Path, default=ROOT / "data", help="dossier d'état (reprenable)")
    ap.add_argument("--max-requests", type=int, help="arrêter l'enrichissement après N requêtes")
    ap.add_argument("--no-server", action="store_true", help="ne pas écrire server/prisma/data/catalog.json")
    args = ap.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    countries = countries_by_keys(args.countries.split(",") if args.countries else None)
    store = Store(args.data)
    client = PoliteClient()

    if args.step in ("harvest", "all"):
        harvest(client, store, countries)
    if args.step in ("enrich", "all"):
        enrich(client, store, countries, args.max_requests)
    if args.step in ("export", "all"):
        rows = export(store, args.data, None if args.no_server else SERVER_JSON, countries)
        counts = Counter(r["country"] for r in rows)
        print(f"{len(rows)} timbres exportés : " + ", ".join(f"{k} {v}" for k, v in counts.most_common()))
    print(f"requêtes HTTP : {client.requests_made}")


if __name__ == "__main__":
    main()
