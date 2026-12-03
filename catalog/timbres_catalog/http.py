"""Client HTTP poli : respecte robots.txt, espace les requêtes, recule sur 429/5xx."""
from __future__ import annotations

import time
import urllib.robotparser
from urllib.parse import urlparse

import requests

from .config import COMMONS, MIN_INTERVAL, USER_AGENT


class RobotsDisallowed(Exception):
    pass


class PoliteClient:
    def __init__(self, min_interval: float = MIN_INTERVAL, max_retries: int = 4, sleep=time.sleep):
        self.session = requests.Session()
        self.session.headers["User-Agent"] = USER_AGENT
        self.min_interval = min_interval
        self.max_retries = max_retries
        self.sleep = sleep
        self._last = 0.0
        self._robots: dict[str, urllib.robotparser.RobotFileParser] = {}
        self.requests_made = 0

    def _robot(self, url: str) -> urllib.robotparser.RobotFileParser:
        host = urlparse(url).netloc
        if host not in self._robots:
            rp = urllib.robotparser.RobotFileParser()
            r = self.session.get(f"https://{host}/robots.txt", timeout=30)
            rp.parse(r.text.splitlines() if r.ok else [])
            self._robots[host] = rp
        return self._robots[host]

    def allowed(self, url: str) -> bool:
        return self._robot(url).can_fetch(USER_AGENT, url)

    def get(self, url: str) -> requests.Response | None:
        """GET respectueux. Renvoie None pour une page absente (404)."""
        if not self.allowed(url):
            raise RobotsDisallowed(url)
        for attempt in range(self.max_retries + 1):
            wait = self.min_interval - (time.monotonic() - self._last)
            if wait > 0:
                self.sleep(wait)
            self._last = time.monotonic()
            self.requests_made += 1
            try:
                r = self.session.get(url, timeout=60)
            except requests.RequestException:
                self.sleep(15 * (attempt + 1))
                continue
            if r.status_code == 404:
                return None
            if r.status_code == 200:
                return r
            if r.status_code in (429, 500, 502, 503, 504):
                retry_after = r.headers.get("Retry-After", "")
                self.sleep(int(retry_after) if retry_after.isdigit() else 30 * 2**attempt)
                continue
            r.raise_for_status()
        raise RuntimeError(f"Abandon après {self.max_retries + 1} tentatives : {url}")


def wiki_url(page: str) -> str:
    """URL /wiki/… (chemin autorisé par robots.txt, contrairement à /w/index.php et à l'API)."""
    return f"{COMMONS}/wiki/{requests.utils.quote(page.replace(' ', '_'), safe=':/()_,-.')}"
