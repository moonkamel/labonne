"""Réglages du catalogue : pays et catégories Commons, quotas, licences acceptées."""
from __future__ import annotations

import re
from dataclasses import dataclass

COMMONS = "https://commons.wikimedia.org"
USER_AGENT = "PhiladexCatalogBuilder/0.1 (educational stamp-collecting game; https://github.com/moonkamel/labonne)"

# Intervalle minimal entre deux requêtes (secondes). Commons tolère bien plus, on reste très en dessous.
MIN_INTERVAL = 2.5

# Année de référence pour l'estimation de cote.
REFERENCE_YEAR = 2026


@dataclass(frozen=True)
class Country:
    key: str            # identifiant court (slug)
    name_fr: str        # nom affiché dans le jeu
    article: str        # « le Brésil », « l'Inde »… pour les fiches
    category: str       # modèle de catégorie Commons, {year} remplacé par l'année
    years: range        # années explorées
    quota: int          # nombre de timbres visés
    album: str          # slug d'album dans le jeu
    album_name: str
    de: str = ""        # « de Hongrie », « du Brésil » (collecte massive, quand article est vide)


COUNTRIES: list[Country] = [
    Country("urss", "URSS", "l'URSS", "{year} all stamps of the Soviet Union", range(1923, 1992), 130, "cat-urss", "Union soviétique"),
    Country("inde", "Inde", "l'Inde", "{year} stamps of India", range(1900, 2011), 110, "cat-inde", "Inde"),
    Country("hongrie", "Hongrie", "la Hongrie", "{year} stamps of Hungary", range(1900, 1991), 100, "cat-hongrie", "Hongrie"),
    Country("bresil", "Brésil", "le Brésil", "{year} postage stamps of Brazil", range(1900, 2001), 100, "cat-bresil", "Brésil"),
    Country("indonesie", "Indonésie", "l'Indonésie", "{year} stamps of Indonesia", range(1949, 2016), 90, "cat-indonesie", "Indonésie"),
    Country("rda", "RDA", "la RDA", "{year} stamps of the German Democratic Republic", range(1949, 1991), 90, "cat-rda", "Allemagne de l'Est (RDA)"),
    Country("algerie", "Algérie", "l'Algérie", "{year} stamps of Algeria", range(1924, 1991), 70, "cat-algerie", "Algérie"),
    Country("bielorussie", "Biélorussie", "la Biélorussie", "{year} stamps of Belarus", range(1992, 2016), 70, "cat-bielorussie", "Biélorussie"),
    Country("israel", "Israël", "Israël", "{year} stamps of Israel", range(1948, 2001), 60, "cat-israel", "Israël"),
    Country("moldavie", "Moldavie", "la Moldavie", "{year} stamps of Moldova", range(1991, 2018), 60, "cat-moldavie", "Moldavie"),
    Country("perou", "Pérou", "le Pérou", "{year} stamps of Peru", range(1900, 2001), 50, "cat-perou", "Pérou"),
    Country("france", "France", "la France", "{year} stamps of France", range(1849, 1951), 40, "cat-france", "France (catalogue)"),
]

# Licences acceptées (texte court du modèle de licence Commons, comparé en minuscules).
FREE_LICENSE = re.compile(r"public domain|^pd\b|pdm|cc0|cc[ -]by(?:-sa)?[ -]\d|godl", re.I)

# Fichiers écartés : enveloppes, blocs, feuilles, versos, documents…
EXCLUDE_TITLE = re.compile(
    r"\b(fdc|first day|cover|envelope|enveloppe|block|bloc|sheet|feuille|souvenir|minisheet|booklet|carnet|postcard|"
    r"ganzsache|umschlag|briefumschlag|back|verso|reverse|specimen|proof|essay|essai|stationery|label|maximum card|"
    r"strip|pair|kleinbogen|zusammendruck|plate|carte postale|cartes postales|dessin|fac-similé|reproduction|photo|photograph|avenue|survolant)\b"
    # séries entières dans un seul fichier : « Stamp of Belarus 0260-0264 », « Stamp of Ukraine s1546–1549 »
    r"|(?:Belarus|Ukraine) s?\d+[a-z]?\s*[-–]"
    r"|\.(pdf|djvu|tiff?|webm|ogv)$",
    re.I,
)
