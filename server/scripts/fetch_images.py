#!/usr/bin/env python3
"""
Télécharge les numérisations Wikimedia Commons choisies pour chaque timbre.

    python3 scripts/fetch_images.py            # depuis server/

- Entrée : scripts/image-choices.json ({slug: "File:Nom.jpg"}).
- Sortie : public/stamps/<slug>.jpg|png et prisma/data/images.json (auteur, licence, source).
- Ensuite : npm run db:seed (ou npx tsx prisma/seed.ts) pour que les cartes utilisent les images.

Les timbres déjà présents dans images.json sont ignorés : le script peut être relancé
plusieurs fois. Wikimedia limite fortement le débit (HTTP 429) : on demande des vignettes
de tailles standard (250/330/500 px) et on espace les requêtes.
"""
import hashlib, html, json, os, re, subprocess, sys, time, urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CHOICES = os.path.join(ROOT, 'scripts', 'image-choices.json')
OUTDIR = os.path.join(ROOT, 'public', 'stamps')
CREDITS = os.path.join(ROOT, 'prisma', 'data', 'images.json')
UA = 'TimbresMastersImageFetcher/0.1 (educational stamp-collecting game; https://github.com/moonkamel/labonne)'
U = r'(?:_|&#95;)'  # les « _ » des classes MediaWiki sont encodés en &#95;


def get(url, path=None, tries=3):
    for attempt in range(tries):
        args = ['curl', '-s', '-L', '-A', UA, '-w', '%{http_code}', '-o', path or '-', url]
        out = subprocess.run(args, capture_output=True).stdout
        code = out.decode() if path else out[-3:].decode()
        if code == '200':
            return True if path else out[:-3]
        time.sleep(20 * (attempt + 1))
    if path and os.path.exists(path):
        os.remove(path)
    return None


def text(fragment):
    return html.unescape(re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', fragment))).strip()


def credits_from(page):
    page = re.sub(r'<style.*?</style>', '', page, flags=re.S)
    lics = []
    for m in re.finditer(r'class="licensetpl' + U + r'short"[^>]*>(.*?)</span>', page, re.S):
        t = text(m.group(1))
        if t and t not in lics:
            lics.append(t)
    aut = re.search(r'id="fileinfotpl' + U + r'aut"[^>]*>.*?</td>\s*<td[^>]*>(.*?)</td>', page, re.S)
    author = text(aut.group(1)) if aut else ''
    author = re.sub(r'\s*(Date of birth|Description|Link back to Creator|wikidata:|Authority file|Alternative names).*', '', author)
    author = re.sub(r'(Unknown author\s*)+', 'Auteur inconnu', author).strip(' .;,')[:90] or 'Auteur inconnu'
    return ' / '.join(lics[:2]) or 'voir la page', author


def main():
    choices = json.load(open(CHOICES))
    credits = json.load(open(CREDITS)) if os.path.exists(CREDITS) else {}
    os.makedirs(OUTDIR, exist_ok=True)
    todo = {s: t for s, t in choices.items() if s not in credits or not os.path.exists(os.path.join(OUTDIR, credits[s]['file']))}
    print(f'{len(todo)} image(s) à télécharger')
    for slug, title in todo.items():
        name = title.split(':', 1)[1].replace(' ', '_')
        page_url = 'https://commons.wikimedia.org/wiki/File:' + urllib.parse.quote(name)
        page = get(page_url)
        if not page:
            print('page indisponible :', slug, file=sys.stderr)
            continue
        page = page.decode('utf8', 'replace')
        lic, author = credits_from(page)
        w = re.search(r'data-file-width="(\d+)"', page)
        w = int(w.group(1)) if w else 0
        h = hashlib.md5(name.encode()).hexdigest()
        q = urllib.parse.quote(name)
        ext = os.path.splitext(name)[1].lower()
        size = 500 if w > 500 else 330 if w > 330 else 250 if w > 250 else 0
        if ext in ('.svg', '.tif', '.tiff'):
            size = size or 250
            url = f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{size}px-{q}' + ('.png' if ext == '.svg' else '.jpg')
            ext = '.png' if ext == '.svg' else '.jpg'
        elif size:
            url = f'https://upload.wikimedia.org/wikipedia/commons/thumb/{h[0]}/{h[:2]}/{q}/{size}px-{q}'
        else:
            url = f'https://upload.wikimedia.org/wikipedia/commons/{h[0]}/{h[:2]}/{q}'
        fn = slug + ('.png' if ext == '.png' else '.jpg')
        if not get(url, os.path.join(OUTDIR, fn)):
            print('image indisponible (réessayez plus tard) :', slug, file=sys.stderr)
            time.sleep(30)
            continue
        credits[slug] = {'file': fn, 'author': author, 'license': lic, 'source': page_url, 'commonsTitle': title}
        json.dump(dict(sorted(credits.items())), open(CREDITS, 'w'), indent=1, ensure_ascii=False)
        print('✔', slug, '|', lic, '|', author)
        time.sleep(8)


if __name__ == '__main__':
    main()
