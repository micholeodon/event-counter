"""Build app/data/cities.tsv.gz from GeoNames cities15000.txt.

Usage:
    curl -sSLO https://download.geonames.org/export/dump/cities15000.zip && unzip cities15000.zip
    python scripts/build_cities.py cities15000.txt app/data/cities.tsv.gz

Output: one city per line, sorted by population desc:
    name<TAB>country<TAB>timezone<TAB>population<TAB>alt1|alt2|...
Alternate names are Latin-script only, normalized (lowercase, no diacritics),
and kept only for bigger cities to bound file size.
"""
import gzip
import re
import sys
import unicodedata

ALT_MIN_POP = 50_000
FOLD = str.maketrans({"ł": "l", "ø": "o", "æ": "ae", "œ": "oe", "ß": "ss", "đ": "d", "ı": "i", "þ": "th"})


def norm(s: str) -> str:
    s = s.lower().translate(FOLD)
    s = unicodedata.normalize("NFD", s)
    s = "".join(c for c in s if not unicodedata.combining(c))
    s = re.sub(r"[^a-z0-9]+", " ", s).strip()
    return s


def main(src: str, dst: str) -> None:
    rows = []
    for line in open(src, encoding="utf-8"):
        f = line.rstrip("\n").split("\t")
        name, ascii_name, alts, cc, pop, tz, fclass = f[1], f[2], f[3], f[8], int(f[14] or 0), f[17], f[7]
        if not tz:
            continue
        main_n = norm(name)
        keep = []
        if pop >= ALT_MIN_POP:
            seen = {main_n}
            for a in [ascii_name] + alts.split(","):
                if not a or not re.fullmatch(r"[A-Za-zÀ-ɏḀ-ỿ' .\-]+", a):
                    continue
                n = norm(a)
                if len(n) < 3 or n in seen:
                    continue
                seen.add(n)
                keep.append(n)
        rows.append((pop, name, cc, tz, keep))
    rows.sort(key=lambda r: -r[0])
    with gzip.open(dst, "wt", encoding="utf-8") as out:
        for pop, name, cc, tz, keep in rows:
            out.write(f"{name}\t{cc}\t{tz}\t{pop}\t{'|'.join(keep)}\n")
    print(f"{len(rows)} cities -> {dst}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
