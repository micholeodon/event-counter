"""City -> IANA timezone search with typo tolerance.

Data: app/data/cities.tsv.gz built by scripts/build_cities.py from GeoNames
(cities with population >= 15000). Matching is case/diacritic-insensitive and
covers alternate names (e.g. "Warszawa", "Lizbona", "Nowy Jork").
"""

import gzip
import math
import re
import unicodedata
from functools import lru_cache
from pathlib import Path

from rapidfuzz import process
from rapidfuzz.distance import DamerauLevenshtein

DATA_FILE = Path(__file__).parent / "data" / "cities.tsv.gz"
FOLD = str.maketrans({"ł": "l", "ø": "o", "æ": "ae", "œ": "oe", "ß": "ss", "đ": "d", "ı": "i", "þ": "th"})


def norm(s: str) -> str:
    s = s.lower().translate(FOLD)
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


class _Index:
    def __init__(self) -> None:
        self.cities: list[tuple[str, str, str, int]] = []  # name, country, tz, pop
        self.keys: list[str] = []  # normalized searchable names
        self.owner: list[int] = []  # keys[i] belongs to cities[owner[i]]
        self.primary: list[bool] = []
        with gzip.open(DATA_FILE, "rt", encoding="utf-8") as f:
            for line in f:
                name, cc, tz, pop, alts = line.rstrip("\n").split("\t")
                idx = len(self.cities)
                self.cities.append((name, cc, tz, int(pop)))
                main = norm(name)
                self._add(main, idx, True)
                for a in alts.split("|") if alts else ():
                    if a != main:
                        self._add(a, idx, False)

    def _add(self, key: str, idx: int, primary: bool) -> None:
        if key:
            self.keys.append(key)
            self.owner.append(idx)
            self.primary.append(primary)


@lru_cache(maxsize=1)
def _index() -> _Index:
    return _Index()


def _max_typos(n: int) -> int:
    return 0 if n <= 2 else 1 if n <= 5 else 2 if n <= 9 else 3


def search(query: str, limit: int = 8) -> list[dict]:
    q = norm(query)
    if not q:
        return []
    ix = _index()
    best: dict[int, float] = {}

    def hit(key_i: int, score: float) -> None:
        c = ix.owner[key_i]
        if not ix.primary[key_i]:
            score -= 3  # prefer official names on ties
        if score > best.get(c, -1):
            best[c] = score

    # Exact / prefix / word-prefix matches.
    wq = " " + q
    for i, k in enumerate(ix.keys):
        if k.startswith(q):
            hit(i, 100 if len(k) == len(q) else 85)
        elif wq in " " + k:
            hit(i, 70)

    # Typo-tolerant: compare against full name and against same-length prefix.
    d = _max_typos(len(q))
    if d:
        for _, dist, i in process.extract(q, ix.keys, scorer=DamerauLevenshtein.distance,
                                          score_cutoff=d, limit=None):
            hit(i, 75 - 12 * dist)
        heads = [k[: len(q)] for k in ix.keys]
        for _, dist, i in process.extract(q, heads, scorer=DamerauLevenshtein.distance,
                                          score_cutoff=d, limit=None):
            if dist:
                hit(i, 65 - 12 * dist)

    def rank(c: int) -> float:
        return best[c] + 4 * math.log10(max(ix.cities[c][3], 1))

    out = []
    for c in sorted(best, key=rank, reverse=True)[:limit]:
        name, cc, tz, pop = ix.cities[c]
        out.append({"name": name, "country": cc, "tz": tz, "population": pop})
    return out
