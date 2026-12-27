#!/usr/bin/env python3
"""Dit si une partie de bots s'est bien passée, d'après le journal de smoke-server.sh. Code 0 : oui, 1 : non."""
import re, sys

WANTED_BOTS = 12
FATAL = re.compile(r"Crash: signal|Host_Error|Sys_Error|Segmentation fault|\*\*\* stack smashing|corrupted", re.I)

def problems(text):
    out = [f"erreur fatale : {l.strip()[:150]}" for l in text.splitlines() if FATAL.search(l)][:5]
    end = re.search(r"^NSR-SMOKE: exit=(-?\d+) seconds=(\d+) wanted=(\d+)", text, re.M)
    if not end: out.append("le journal n'a pas de fin : l'essai a été interrompu")
    else:
        code, seconds, wanted = map(int, end.groups())
        if code: out.append(f"le serveur s'est arrêté avec le code {code}")
        if seconds < wanted: out.append(f"le serveur s'est arrêté après {seconds} s au lieu de {wanted} s")
    # un bloc par commande « status » ; on regarde le dernier
    blocks = re.split(r"^.*\bmap {5}: ", text, flags=re.M)[1:]
    bots = len(re.findall(r'^.*#\s*\d+ "\[BOT\]', blocks[-1], re.M)) if blocks else 0
    if bots < WANTED_BOTS: out.append(f"{bots} bots en jeu à la fin au lieu de {WANTED_BOTS}")
    return out, bots, len(blocks)

if __name__ == "__main__":
    found, bots, checks = problems(re.sub(r"\x1b\[[0-9;]*m", "", open(sys.argv[1], errors="replace").read()))
    print("\n".join(found) if found else f"Partie réussie : {bots} bots en jeu, {checks} contrôles, aucune erreur fatale.")
    sys.exit(bool(found))
