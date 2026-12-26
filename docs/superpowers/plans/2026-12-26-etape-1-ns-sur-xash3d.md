# Étape 1 : NS sur Xash3D, plan de réalisation

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prouver que NS 3.3b9, sans changement visuel, se joue sur Xash3D comme sur la version Steam.

**Architecture:** Les bibliothèques officielles de NS tournent telles quelles sur un Xash3D compilé à une version fixée. Un kit Windows assemble le tout à partir du Half-Life du joueur. Une version de test de la bibliothèque serveur, compilée à part, enregistre les mouvements sur les deux moteurs pour les comparer.

**Tech Stack:** Xash3D FWGS (C, Waf), NS (C++11, Make, 32 bits), Bash, PowerShell 5.1, Python 3 avec pytest et Pester 5, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-26-ns-remastered-design.md`

## Global Constraints

- NS : commit `4736cdcc53f1c55b1b10361e391f1a18cdc7fe6b` (tag `v3.3b9`).
- Archive NS : `https://github.com/ENSL/NS/releases/download/v3.3b9/ns_v33b9_full.zip`, 229319698 octets, SHA-256 `5fcde859156f613f6cd968ac614b089b2059280582f71d7f23bb989c1f8d0fe1`.
- Xash3D : commit `2ff75a9b7d9e5afc5c7f9593fc3ca6f89c6d4df4`. Ne pas utiliser la version `continuous`, qui change sans cesse.
- Tout en 32 bits x86.
- Toute modification du code de NS est un fichier dans `patches/`, avec sa justification dans `patches/README.md`.
- Aucun fichier de Half-Life, de NS ou binaire compilé n'est ajouté au dépôt.
- Aucune version publique : les paquets restent des artefacts privés.
- L'installation Steam du joueur est lue, jamais modifiée.

## Review Focus

1. Half-Life installé dans une autre bibliothèque Steam ou un chemin avec espaces et accents : le kit le trouve ou accepte `-HalfLifePath` (tâche 3).
2. Half-Life absent ou NS manquant dans le dossier : message clair, rien de créé à moitié (tâche 3).
3. Téléchargement interrompu ou corrompu : empreinte refusée, nouvel essai possible (tâche 1).
4. Relance du kit par-dessus une installation existante : `config.cfg` du joueur conservé (tâche 3).
5. Trajectoires de longueurs différentes ou vides : la comparaison échoue au lieu de réussir par défaut (tâche 5).

## Fichiers

| Fichier | Rôle |
|---|---|
| `versions.env` | Versions et empreintes, seule source de vérité |
| `scripts/fetch.sh` | Télécharge et vérifie NS et Xash3D dans `work/` (ignoré par Git) |
| `scripts/build-xash.sh` | Compile Xash3D pour Linux |
| `scripts/smoke-server.sh` | Partie de bots sans écran, verdict automatique |
| `kit/Install-NSR.ps1` | Assemble une installation jouable sous Windows |
| `.github/workflows/build.yml` | Compile pour Windows et Linux, lance les tests |
| `patches/movetrace.patch` | Enregistreur de mouvements, version de test seulement |
| `tools/movecompare.py` | Compare deux enregistrements |
| `docs/etape-1-test-joueur.md` | Protocole de test sur PC |
| `docs/etape-1-resultats.md` | Résultats et décision |

---

### Task 1: Sources vérifiées

**Files:** Create `versions.env`, `scripts/fetch.sh`, `.gitignore`; Test `tests/test_fetch.py`

**Interfaces:** Produces `scripts/fetch.sh [ns|xash|all]`, qui remplit `work/ns/` (contenu du dossier `ns` de l'archive) et `work/xash/` (sous-modules compris). Variables : `NS_COMMIT`, `NS_ZIP_URL`, `NS_ZIP_SHA256`, `XASH_COMMIT`.

- [ ] **Step 1: Écrire les tests.** Ils passent une archive locale par `NS_ZIP_URL=file://…` et `WORK_DIR`.
  - `test_bad_checksum_fails` : code de retour non nul, `work/ns` absent, archive supprimée.
  - `test_retry_after_failure` : le second appel avec la bonne archive réussit.
  - `test_good_archive` : `work/ns/liblist.gam` existe.
- [ ] **Step 2: Lancer** `python3 -m pytest tests/test_fetch.py -v`. Attendu : échec, script absent.
- [ ] **Step 3: Écrire `fetch.sh`** : téléchargement dans un fichier temporaire, vérification, puis extraction et renommage.
- [ ] **Step 4: Relancer les tests** (attendu : 3 réussites), puis `scripts/fetch.sh all`. Attendu : `work/ns/dlls/ns.dll`, `work/ns/dlls/ns.so`, et `git -C work/xash rev-parse HEAD` égal à `XASH_COMMIT`.
- [ ] **Step 5: Commit** « Sources vérifiées de NS et Xash3D ».

### Task 2: Xash3D compilé pour Linux et Windows

**Files:** Create `scripts/build-xash.sh`, `.github/workflows/build.yml`

**Interfaces:** Consumes `work/xash`. Produces `out/xash-linux/` et l'artefact `xash-win32`, qui contient `xash3d.exe`.

- [ ] **Step 1: Écrire `build-xash.sh`** : `./waf configure`, `build`, `install --destdir=out/xash-linux`, en 32 bits, options par défaut.
- [ ] **Step 2: Le lancer.** Attendu : `file` affiche `ELF 32-bit` pour l'exécutable et les modules de rendu.
- [ ] **Step 3: Écrire `build.yml`** : tâches `linux` (ubuntu-24.04) et `windows` (windows-latest, SDL2 à une version fixée), déclenchées par `push`. Les artefacts sont gardés 14 jours.
- [ ] **Step 4: Pousser.** Attendu : les deux tâches réussissent et `xash-win32` est téléchargeable.
- [ ] **Step 5: Commit** « Compilation de Xash3D ».

**Règle de décision :** si NS plante dans la tâche 3 ou 4 en lisant les structures du moteur, recompiler avec `--enable-hl25-extended-structs`, car NS 3.3b9 vise Half-Life 25e anniversaire. Noter le résultat dans `docs/etape-1-resultats.md`.

### Task 3: Kit Windows et premier test sur PC

**Files:** Create `kit/Install-NSR.ps1`, `kit/Lancer-NSR.cmd`, `docs/etape-1-test-joueur.md`; Test `tests/Install-NSR.Tests.ps1`

**Interfaces:** Consumes `xash-win32`. Produces `Install-NSR.ps1 [-HalfLifePath <string>] [-NsZip <string>] [-Destination <string>]`. Destination par défaut : `%LOCALAPPDATA%\NSRemastered`.

- [ ] **Step 1: Écrire les tests Pester** avec de faux dossiers Steam.
  - `trouve Half-Life dans une seconde bibliothèque` : lit `libraryfolders.vdf`, chemin `D:\Jeux vidéo\Steam`.
  - `échoue proprement sans Half-Life` : message contenant `-HalfLifePath`, destination non créée.
  - `échoue proprement si l'archive NS est mauvaise` : destination non créée.
  - `conserve config.cfg à la relance` : contenu inchangé.
  - `ne modifie pas le dossier Steam` : même liste de fichiers et mêmes dates avant et après.
- [ ] **Step 2: Lancer** `Invoke-Pester tests` dans la tâche `windows`. Attendu : échec, script absent.
- [ ] **Step 3: Écrire le kit** : copie `valve`, extrait `ns`, ajoute Xash3D. Le lanceur exécute `xash3d.exe -game ns -bugcomp always_textinput -log -dev 1`.
- [ ] **Step 4: Relancer.** Attendu : 5 réussites.
- [ ] **Step 5: Écrire le protocole joueur**, avec une case oui/non et une place pour une capture par ligne : menu, choix d'équipe, chat, vue commandant, construction, évolution alien, partie complète contre des bots sur `ns_eclipse`, second joueur. Noter aussi où trouver `engine.log`.
- [ ] **Step 6: Commit** « Kit Windows », puis **remettre le kit au porteur du projet**.

**Arrêt :** attendre le premier retour du joueur. Si le menu ou la carte ne se charge pas, diagnostiquer avant de continuer.

### Task 4: Partie de bots automatique sous Linux

**Files:** Create `scripts/smoke-server.sh`; Test `tests/test_smoke_verdict.py`

**Interfaces:** Consumes `out/xash-linux`, `work/ns`, et `HL_VALVE_DIR` (dossier `valve` fourni par le joueur ou par le serveur dédié officiel). Produces `smoke-server.sh [--minutes N] [--map NOM]` et `scripts/smoke_verdict.py <log>`.

- [ ] **Step 1: Écrire les tests** de `smoke_verdict.py` sur des journaux d'exemple : `test_crash_log_fails`, `test_empty_log_fails`, `test_no_bots_fails`, `test_clean_log_passes`.
- [ ] **Step 2: Lancer** `python3 -m pytest tests/test_smoke_verdict.py -v`. Attendu : échec.
- [ ] **Step 3: Écrire les deux scripts.** Le serveur démarre avec `-dedicated -game ns +map ns_eclipse +maxplayers 16`, `mp_botsenabled 1`, `mp_botautomode 1`, `mp_botusemapdefaults 0`, `mp_botminplayers 12`.
- [ ] **Step 4: Tests, puis partie réelle** : `smoke-server.sh --minutes 1` pendant la mise au point, puis une fois `--minutes 30`. Attendu : aucun plantage et 12 bots connectés.
- [ ] **Step 5: Commit** « Partie de bots automatique ».

Sans `HL_VALVE_DIR`, le script s'arrête avec un message. Il n'annonce jamais une réussite.

### Task 5: Comparaison des mouvements

**Files:** Create `patches/movetrace.patch`, `patches/README.md`, `scripts/build-movetrace.sh`, `tools/movecompare.py`; Test `tests/test_movecompare.py`

**Interfaces:** Produces `out/movetrace/ns.so`, qui écrit `movetrace.csv` (`scenario,tick,x,y,z,vx,vy,vz,onground`), et `movecompare.py <reference.csv> <candidat.csv>` (code 0 si conforme).

Seuils, choisis pour ce plan : écart de position maximal **0,1 unité** et écart de vitesse maximal **0,1 unité/s**, sur 10 secondes par scénario.

- [ ] **Step 1: Écrire les tests** : `test_identical_passes`, `test_position_drift_fails` (0,11 unité), `test_speed_drift_fails` (0,11 unité/s), `test_length_mismatch_fails`, `test_empty_fails`, `test_missing_scenario_fails`.
- [ ] **Step 2: Lancer** `python3 -m pytest tests/test_movecompare.py -v`. Attendu : échec.
- [ ] **Step 3: Écrire `movecompare.py`** et obtenir 6 réussites.
- [ ] **Step 4: Écrire le patch**, entièrement sous `#ifdef NSR_MOVETRACE`. Un faux joueur (`pfnCreateFakeClient`) reçoit des commandes fixes de 10 ms par `pfnRunPlayerMove`. L'état est noté à la fin de `PM_Move` (`pm_shared/pm_shared.cpp`). Scénarios : `marine_course`, `marine_saut`, `marine_bunnyhop`, `skulk_course`, `skulk_mur`, `skulk_bond`, depuis des positions fixes de `ns_eclipse`.
- [ ] **Step 5: Vérifier la neutralité** : sans `NSR_MOVETRACE`, le fichier objet de `pm_shared.cpp` est identique avec et sans le patch, hors informations de débogage.
- [ ] **Step 6: Enregistrer** deux fois sur le serveur dédié officiel de Half-Life, puis une fois sur Xash3D, avec le même `ns.so`. Comparer d'abord les deux références entre elles : si elles diffèrent, corriger le test avant toute conclusion sur Xash3D.
- [ ] **Step 7: Commit** « Comparaison des mouvements ».

### Task 6: Bilan et décision

**Files:** Create `docs/etape-1-resultats.md`; Modify `README.md`

- [ ] **Step 1: Remplir un tableau** avec chaque critère du cadrage, le résultat, la preuve (journal, capture, comparaison) et la personne qui l'a constaté.
- [ ] **Step 2: Marquer « non vérifié »** tout critère sans preuve.
- [ ] **Step 3: Proposer** continuer, corriger ou arrêter. Le porteur du projet décide.
- [ ] **Step 4: Commit** « Bilan de l'étape 1 ».

## Ce dont le plan dépend

| Besoin | Pour | Qui |
|---|---|---|
| Accès au dépôt `ns-remastered` | Tâche 2, étape 4 et suivantes | Porteur du projet |
| PC Windows avec Half-Life à jour | Tâche 3 | Porteur du projet |
| Dossier `valve` et serveur dédié officiel sous Linux | Tâches 4 et 5 | Téléchargement Steam à autoriser, ou fichiers fournis |
| Un second joueur, 15 minutes | Tâche 3 | Porteur du projet |
