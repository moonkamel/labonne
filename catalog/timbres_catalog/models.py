"""Objets validés du pipeline."""
from __future__ import annotations

from pydantic import BaseModel, Field, HttpUrl, field_validator


class Candidate(BaseModel):
    """Fichier repéré dans une catégorie « <année> stamps of <pays> »."""

    title: str                     # « File:… »
    country: str                   # clé de pays (config.COUNTRIES)
    year: int
    category: str


class FilePage(BaseModel):
    """Ce qu'on lit sur la page d'un fichier Commons."""

    title: str
    licenses: list[str]
    author: str | None = None
    description_en: str | None = None
    date: str | None = None
    categories: list[str] = Field(default_factory=list)
    width: int | None = None
    height: int | None = None
    original_url: str | None = None
    # Champs « InfoField » des imports Colnect (on ne garde que les champs fiables).
    info: dict[str, str] = Field(default_factory=dict)


class CatalogStamp(BaseModel):
    """Timbre prêt à être importé dans Philadex."""

    slug: str = Field(pattern=r"^[a-z0-9-]+$")
    commons_title: str
    country_key: str
    country: str
    year: int = Field(ge=1840, le=2030)
    name: str = Field(min_length=2, max_length=90)
    face_value: str
    issued_on: str | None = None
    emission: str | None = None
    series: str | None = None
    catalog_ref: str | None = None
    themes: list[str] = Field(min_length=1)
    cote_eur: float = Field(gt=0)
    cote_estimated: bool = True
    image_url: HttpUrl
    image_author: str
    image_license: str
    source_url: HttpUrl
    history: str = Field(min_length=60, max_length=700)
    source: str
    album: str
    region: str | None = None

    @field_validator("name")
    @classmethod
    def no_extension(cls, v: str) -> str:
        if v.lower().endswith((".jpg", ".jpeg", ".png", ".svg", ".gif")):
            raise ValueError("nom avec extension de fichier")
        return v
