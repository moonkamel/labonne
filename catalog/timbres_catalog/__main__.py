"""CLI : python -m timbres_catalog [harvest|enrich|export|all] [--countries urss,inde]

Collecte massive (≈ 100 000 timbres, plusieurs dizaines d'heures, reprenable) :
    python -m timbres_catalog mass                 # tout, par cycles, export régulier
    python -m timbres_catalog mass --phase status  # où en est-on ?

Enrichissement Colnect (identifiants dans catalog/.env, voir colnect.py) :
    python -m timbres_catalog colnect --phase probe   # vérifie la clé, liste les champs
    python -m timbres_catalog colnect                 # lit les fiches, écrit data/colnect/overlay.json
"""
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
    ap.add_argument("step", choices=["harvest", "enrich", "export", "all", "mass", "colnect"])
    ap.add_argument("--phase", default="all", choices=["all", "discover", "list", "enrich", "export", "status", "probe", "sync", "overlay", "images"],
                    help="collecte massive ou Colnect : étape")
    ap.add_argument("--target", type=int, default=100_000, help="collecte massive : nombre de timbres visé")
    ap.add_argument("--interval", type=float, default=1.0, help="collecte massive : secondes entre deux requêtes")
    ap.add_argument("--countries", help="clés de pays séparées par des virgules (défaut : toutes)")
    ap.add_argument("--data", type=Path, default=ROOT / "data", help="dossier d'état (reprenable)")
    ap.add_argument("--max-requests", type=int, help="arrêter l'enrichissement après N requêtes")
    ap.add_argument("--sample-id", type=int, default=248750, help="Colnect : fiche d'exemple pour --phase probe")
    ap.add_argument("--no-server", action="store_true", help="ne pas écrire server/prisma/data/catalog.json")
    args = ap.parse_args(argv)

    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(message)s", datefmt="%H:%M:%S")
    if args.step == "mass":
        run_mass(args)
        return
    if args.step == "colnect":
        run_colnect(args)
        return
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


def run_mass(args) -> None:
    import json
    import sys

    for stream in (sys.stdout, sys.stderr):      # console Windows : pas d'erreur sur un caractère exotique
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")

    from . import mass

    store = mass.MassStore(args.data / "mass")
    client = PoliteClient(min_interval=args.interval)
    phase = args.phase
    if phase == "status":
        print(json.dumps(mass.status(store), ensure_ascii=False, indent=1))
        return
    if phase in ("discover", "all"):
        mass.discover(client, store)
    if phase == "list":
        mass.list_files(client, store, args.max_requests)
    if phase == "enrich":
        mass.enrich(client, store, args.target, args.max_requests)
    if phase == "all":
        # Cycles listage / enrichissement : le jeu peut importer des timbres dès les premières heures.
        while True:
            before = client.requests_made
            mass.list_files(client, store, max_requests=600)
            mass.enrich(client, store, args.target, max_requests=1500)
            stats = mass.export(store)
            print(json.dumps(mass.status(store), ensure_ascii=False))
            if stats["stamps"] >= args.target or client.requests_made == before:
                break
    if phase == "export":
        print(mass.export(store))
    print(f"requêtes HTTP : {client.requests_made}")


def run_colnect(args) -> None:
    import json
    import sys

    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace")

    from . import colnect

    logging.getLogger("httpx").setLevel(logging.WARNING)      # une ligne par requête : trop bavard

    store = colnect.ColnectStore(args.data / "colnect")
    stamps = colnect.read_catalog_stamps(SERVER_JSON, args.data / "mass" / "catalog-full.jsonl.gz")
    if args.phase == "status":
        print(json.dumps(colnect.status(store, stamps), ensure_ascii=False, indent=1))
        return
    try:
        creds = colnect.load_credentials(ROOT / ".env")
        client = colnect.ColnectClient(creds, args.data / "colnect" / "cache", min_interval=args.interval)
        if args.phase == "probe":
            print(json.dumps(colnect.probe(client, store, args.sample_id), ensure_ascii=False, indent=1))
        if args.phase == "images":
            print(json.dumps(colnect.find_edited_images(client, store), ensure_ascii=False, indent=1))
        if args.phase in ("sync", "all"):
            n = colnect.sync(client, store, colnect.wanted_ids(stamps), args.max_requests)
            print(f"{n} fiches Colnect lues")
        if args.phase in ("overlay", "sync", "all"):
            overlay = colnect.build_overlay(client, store)
            print(f"{len(overlay)} timbres enrichis -> {store.overlay_file}")
            print(json.dumps(colnect.status(store, stamps), ensure_ascii=False, indent=1))
    except colnect.ColnectError as e:
        sys.exit(f"Colnect : {e}")
    print(f"requêtes Colnect : {client.requests_made} ; quota : {client.quota or 'non annoncé'}")


if __name__ == "__main__":
    main()
