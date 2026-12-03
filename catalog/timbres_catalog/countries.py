"""Pays de Commons (« Stamps of X by year ») → clé, nom français, complément « de … », région.

Les clés des pays déjà présents dans config.COUNTRIES sont conservées (urss, inde…) pour
que les fiches existantes gardent le même identifiant.
"""
from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass

EU, AF, AS, AM, OC, MO = "europe", "afrique", "asie", "ameriques", "oceanie", "monde"
REGION_NAMES = {EU: "Europe", AF: "Afrique", AS: "Asie & Moyen-Orient", AM: "Amériques", OC: "Océanie", MO: "Monde"}


@dataclass(frozen=True)
class MassCountry:
    en: str            # nom tel qu'il apparaît dans « Stamps of {en} by year »
    key: str
    name_fr: str
    de: str            # « de France », « du Brésil », « des États-Unis », « d'Inde »
    region: str


# en: (nom français, complément « de … », région[, clé imposée])
_RAW: dict[str, tuple] = {
    "Abkhazia": ("Abkhazie", "d'Abkhazie", EU),
    "Afghanistan": ("Afghanistan", "d'Afghanistan", AS),
    "Albania": ("Albanie", "d'Albanie", EU),
    "Algeria": ("Algérie", "d'Algérie", AF, "algerie"),
    "Angola": ("Angola", "d'Angola", AF),
    "Argentina": ("Argentine", "d'Argentine", AM),
    "Armenia": ("Arménie", "d'Arménie", AS),
    "Ascension Island": ("Île de l'Ascension", "de l'île de l'Ascension", AF),
    "Australia": ("Australie", "d'Australie", OC),
    "Austria": ("Autriche", "d'Autriche", EU),
    "Austria-Hungary": ("Autriche-Hongrie", "d'Autriche-Hongrie", EU),
    "Azerbaijan": ("Azerbaïdjan", "d'Azerbaïdjan", AS),
    "Barbados": ("Barbade", "de la Barbade", AM),
    "Belarus": ("Biélorussie", "de Biélorussie", EU, "bielorussie"),
    "Belgium": ("Belgique", "de Belgique", EU),
    "Belize": ("Belize", "du Belize", AM),
    "Bermuda": ("Bermudes", "des Bermudes", AM),
    "Bolivia": ("Bolivie", "de Bolivie", AM),
    "Bosnia and Herzegovina": ("Bosnie-Herzégovine", "de Bosnie-Herzégovine", EU),
    "Botswana": ("Botswana", "du Botswana", AF),
    "Brazil": ("Brésil", "du Brésil", AM, "bresil"),
    "Brunei": ("Brunei", "du Brunei", AS),
    "Bulgaria": ("Bulgarie", "de Bulgarie", EU),
    "Burundi": ("Burundi", "du Burundi", AF),
    "Canada": ("Canada", "du Canada", AM),
    "Cape Verde": ("Cap-Vert", "du Cap-Vert", AF),
    "Chile": ("Chili", "du Chili", AM),
    "China": ("Chine", "de Chine", AS),
    "Colombia": ("Colombie", "de Colombie", AM),
    "Costa Rica": ("Costa Rica", "du Costa Rica", AM),
    "Cuba": ("Cuba", "de Cuba", AM),
    "Czechoslovakia": ("Tchécoslovaquie", "de Tchécoslovaquie", EU),
    "the Czech Republic": ("République tchèque", "de République tchèque", EU),
    "Denmark": ("Danemark", "du Danemark", EU),
    "East Timor": ("Timor oriental", "du Timor oriental", AS),
    "Ecuador": ("Équateur", "de l'Équateur", AM),
    "Egypt": ("Égypte", "d'Égypte", AF),
    "El Salvador": ("Salvador", "du Salvador", AM),
    "Equatorial Guinea": ("Guinée équatoriale", "de Guinée équatoriale", AF),
    "Eritrea": ("Érythrée", "d'Érythrée", AF),
    "Estonia": ("Estonie", "d'Estonie", EU),
    "Ethiopia": ("Éthiopie", "d'Éthiopie", AF),
    "Finland": ("Finlande", "de Finlande", EU),
    "France": ("France", "de France", EU),
    "French Guiana": ("Guyane", "de Guyane", AM),
    "Gabon": ("Gabon", "du Gabon", AF),
    "Georgia (country)": ("Géorgie", "de Géorgie", AS),
    "Germany": ("Allemagne", "d'Allemagne", EU),
    "the German Democratic Republic": ("RDA", "de RDA", EU, "rda"),
    "Gibraltar": ("Gibraltar", "de Gibraltar", EU),
    "Greece": ("Grèce", "de Grèce", EU),
    "Greenland": ("Groenland", "du Groenland", AM),
    "Grenada": ("Grenade", "de la Grenade", AM),
    "Guadeloupe": ("Guadeloupe", "de Guadeloupe", AM),
    "Guatemala": ("Guatemala", "du Guatemala", AM),
    "Guinea": ("Guinée", "de Guinée", AF),
    "Guinea-Bissau": ("Guinée-Bissau", "de Guinée-Bissau", AF),
    "Guyana": ("Guyana", "du Guyana", AM),
    "Hong Kong": ("Hong Kong", "de Hong Kong", AS),
    "Hungary": ("Hongrie", "de Hongrie", EU, "hongrie"),
    "Iceland": ("Islande", "d'Islande", EU),
    "India": ("Inde", "d'Inde", AS, "inde"),
    "Indonesia": ("Indonésie", "d'Indonésie", AS, "indonesie"),
    "Iran": ("Iran", "d'Iran", AS),
    "Iraq": ("Irak", "d'Irak", AS),
    "Ireland": ("Irlande", "d'Irlande", EU),
    "Israel": ("Israël", "d'Israël", AS, "israel"),
    "Italy": ("Italie", "d'Italie", EU),
    "Ivory Coast": ("Côte d'Ivoire", "de Côte d'Ivoire", AF),
    "Jamaica": ("Jamaïque", "de la Jamaïque", AM),
    "Japan": ("Japon", "du Japon", AS),
    "Kazakhstan": ("Kazakhstan", "du Kazakhstan", AS),
    "Kenya": ("Kenya", "du Kenya", AF),
    "Korea": ("Corée", "de Corée", AS),
    "Kuwait": ("Koweït", "du Koweït", AS),
    "Kyrgyzstan": ("Kirghizistan", "du Kirghizistan", AS),
    "Latvia": ("Lettonie", "de Lettonie", EU),
    "Lebanon": ("Liban", "du Liban", AS),
    "Lesotho": ("Lesotho", "du Lesotho", AF),
    "Libya": ("Libye", "de Libye", AF),
    "Liechtenstein": ("Liechtenstein", "du Liechtenstein", EU),
    "Lithuania": ("Lituanie", "de Lituanie", EU),
    "Litwa Srodkowa": ("Lituanie centrale", "de Lituanie centrale", EU),
    "Luxembourg": ("Luxembourg", "du Luxembourg", EU),
    "Macau": ("Macao", "de Macao", AS),
    "Madagascar": ("Madagascar", "de Madagascar", AF),
    "Malaysia": ("Malaisie", "de Malaisie", AS),
    "Malta": ("Malte", "de Malte", EU),
    "Manchukuo": ("Mandchoukouo", "du Mandchoukouo", AS),
    "Mauritania": ("Mauritanie", "de Mauritanie", AF),
    "Mauritius": ("Maurice", "de Maurice", AF),
    "Mexico": ("Mexique", "du Mexique", AM),
    "Moldova": ("Moldavie", "de Moldavie", EU, "moldavie"),
    "Monaco": ("Monaco", "de Monaco", EU),
    "Mongolia": ("Mongolie", "de Mongolie", AS),
    "Montenegro": ("Monténégro", "du Monténégro", EU),
    "Morocco": ("Maroc", "du Maroc", AF),
    "Mozambique": ("Mozambique", "du Mozambique", AF),
    "Nepal": ("Népal", "du Népal", AS),
    "New Caledonia": ("Nouvelle-Calédonie", "de Nouvelle-Calédonie", OC),
    "New Zealand": ("Nouvelle-Zélande", "de Nouvelle-Zélande", OC),
    "Nicaragua": ("Nicaragua", "du Nicaragua", AM),
    "Nigeria": ("Nigeria", "du Nigeria", AF),
    "Niue": ("Niue", "de Niue", OC),
    "North Korea": ("Corée du Nord", "de Corée du Nord", AS),
    "North Macedonia": ("Macédoine du Nord", "de Macédoine du Nord", EU),
    "Norway": ("Norvège", "de Norvège", EU),
    "Oman": ("Oman", "d'Oman", AS),
    "Pakistan": ("Pakistan", "du Pakistan", AS),
    "Palestine": ("Palestine", "de Palestine", AS),
    "Panama": ("Panama", "du Panama", AM),
    "Papua New Guinea": ("Papouasie-Nouvelle-Guinée", "de Papouasie-Nouvelle-Guinée", OC),
    "Paraguay": ("Paraguay", "du Paraguay", AM),
    "Peru": ("Pérou", "du Pérou", AM, "perou"),
    "Poland": ("Pologne", "de Pologne", EU),
    "Portugal": ("Portugal", "du Portugal", EU),
    "Puerto Rico": ("Porto Rico", "de Porto Rico", AM),
    "Romania": ("Roumanie", "de Roumanie", EU),
    "Russia": ("Russie", "de Russie", EU),
    "Rwanda": ("Rwanda", "du Rwanda", AF),
    "Saint Lucia": ("Sainte-Lucie", "de Sainte-Lucie", AM),
    "Saint Pierre and Miquelon": ("Saint-Pierre-et-Miquelon", "de Saint-Pierre-et-Miquelon", AM),
    "Samoa": ("Samoa", "des Samoa", OC),
    "San Marino": ("Saint-Marin", "de Saint-Marin", EU),
    "Serbia": ("Serbie", "de Serbie", EU),
    "Seychelles": ("Seychelles", "des Seychelles", AF),
    "Slovakia": ("Slovaquie", "de Slovaquie", EU),
    "Slovenia": ("Slovénie", "de Slovénie", EU),
    "Somalia": ("Somalie", "de Somalie", AF),
    "South Africa": ("Afrique du Sud", "d'Afrique du Sud", AF),
    "South Korea": ("Corée du Sud", "de Corée du Sud", AS),
    "Spain": ("Espagne", "d'Espagne", EU),
    "Sudan": ("Soudan", "du Soudan", AF),
    "Suriname": ("Suriname", "du Suriname", AM),
    "Sweden": ("Suède", "de Suède", EU),
    "Switzerland": ("Suisse", "de Suisse", EU),
    "Syria": ("Syrie", "de Syrie", AS),
    "São Tomé and Príncipe": ("Sao Tomé-et-Principe", "de Sao Tomé-et-Principe", AF),
    "Taiwan": ("Taïwan", "de Taïwan", AS),
    "Tajikistan": ("Tadjikistan", "du Tadjikistan", AS),
    "Tanzania": ("Tanzanie", "de Tanzanie", AF),
    "Thailand": ("Thaïlande", "de Thaïlande", AS),
    "Togo": ("Togo", "du Togo", AF),
    "Transnistria": ("Transnistrie", "de Transnistrie", EU),
    "Trinidad and Tobago": ("Trinité-et-Tobago", "de Trinité-et-Tobago", AM),
    "Tunisia": ("Tunisie", "de Tunisie", AF),
    "Turkey": ("Turquie", "de Turquie", AS),
    "Turkmenistan": ("Turkménistan", "du Turkménistan", AS),
    "Tuva": ("Touva", "de Touva", AS),
    "Uganda": ("Ouganda", "d'Ouganda", AF),
    "Ukraine": ("Ukraine", "d'Ukraine", EU),
    "Uruguay": ("Uruguay", "d'Uruguay", AM),
    "Uzbekistan": ("Ouzbékistan", "d'Ouzbékistan", AS),
    "Vanuatu": ("Vanuatu", "du Vanuatu", OC),
    "Venezuela": ("Venezuela", "du Venezuela", AM),
    "Vietnam": ("Viêt Nam", "du Viêt Nam", AS),
    "Wallis and Futuna Islands": ("Wallis-et-Futuna", "de Wallis-et-Futuna", OC),
    "Yemen": ("Yémen", "du Yémen", AS),
    "Yugoslavia": ("Yougoslavie", "de Yougoslavie", EU),
    "the Austrian Empire": ("Empire d'Autriche", "de l'Empire d'Autriche", EU),
    "the Bahamas": ("Bahamas", "des Bahamas", AM),
    "the Belgian Congo": ("Congo belge", "du Congo belge", AF),
    "the British Empire": ("Empire britannique", "de l'Empire britannique", MO),
    "the Canal Zone": ("Zone du canal de Panama", "de la zone du canal de Panama", AM),
    "the Central African Republic": ("Centrafrique", "de Centrafrique", AF),
    "the Cook Islands": ("Îles Cook", "des îles Cook", OC),
    "the Democratic Republic of the Congo": ("RD Congo", "de RD Congo", AF),
    "the Falkland Islands": ("Îles Malouines", "des îles Malouines", AM),
    "the Faroe Islands": ("Îles Féroé", "des îles Féroé", EU),
    "the Free City of Danzig": ("Ville libre de Dantzig", "de la ville libre de Dantzig", EU),
    "the French Empire": ("Empire français", "de l'Empire français", EU),
    "the French colonies": ("Colonies françaises", "des colonies françaises", MO),
    "the Gambia": ("Gambie", "de Gambie", AF),
    "the Isle of Man": ("Île de Man", "de l'île de Man", EU),
    "the Marshall Islands": ("Îles Marshall", "des îles Marshall", OC),
    "the Netherlands": ("Pays-Bas", "des Pays-Bas", EU),
    "the New Hebrides": ("Nouvelles-Hébrides", "des Nouvelles-Hébrides", OC),
    "the Philippines": ("Philippines", "des Philippines", AS),
    "the Pitcairn Islands": ("Îles Pitcairn", "des îles Pitcairn", OC),
    "the Republic of Artsakh": ("Haut-Karabagh", "du Haut-Karabagh", AS),
    "the Solomon Islands": ("Îles Salomon", "des îles Salomon", OC),
    "the Soviet Union": ("URSS", "d'URSS", EU, "urss"),
    "the United Arab Emirates": ("Émirats arabes unis", "des Émirats arabes unis", AS),
    "the United Kingdom": ("Royaume-Uni", "du Royaume-Uni", EU),
    "the United Nations": ("Nations unies", "des Nations unies", MO),
    "the United States": ("États-Unis", "des États-Unis", AM),
}

# Pays absents de « Stamps by year by country » mais à essayer quand même.
EXTRA_BY_YEAR = ["Cuba", "Czechoslovakia", "the Czech Republic", "the German Democratic Republic", "Mongolia", "Vietnam"]


def slugify(text: str) -> str:
    t = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", t).strip("-")


def country_for(en: str) -> MassCountry:
    raw = _RAW.get(en)
    if raw is None:      # pays inconnu de la table : nom anglais conservé
        name = re.sub(r"^the ", "", en)
        return MassCountry(en, slugify(name), name, f"de « {name} »", MO)
    fr, de, region, *key = raw
    return MassCountry(en, key[0] if key else slugify(fr), fr, de, region)


def region_of_country_fr(name_fr: str) -> str | None:
    for raw in _RAW.values():
        if raw[0] == name_fr:
            return raw[2]
    return None
