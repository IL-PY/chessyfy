#!/usr/bin/env python3
"""Build the Chessyfy puzzle database from the Lichess puzzle database (CC0).

Usage:
    python scripts/build_puzzles.py [path/to/lichess_db_puzzle.csv.zst]

Outputs:
    server/data/puzzles.json          50 000 puzzles for the Railway API
    frontend/public/data/puzzles-lite.json  ~1500 puzzles used as an offline fallback
"""

from __future__ import annotations

import csv
import io
import json
import os
import random
import sys
import time
from collections import Counter, defaultdict
from pathlib import Path

try:
    import zstandard as zstd
except ImportError:  # pragma: no cover
    sys.exit("Install zstandard first: python -m pip install zstandard")

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ARCHIVE = ROOT / ".cache" / "lichess_db_puzzle.csv.zst"
SERVER_OUT = ROOT / "server" / "data" / "puzzles.json"
LITE_OUT = ROOT / "frontend" / "public" / "data" / "puzzles-lite.json"

TARGET_TOTAL = 50_000
TARGET_LITE = 1500
GROUP_QUOTA = 700
LITE_GROUP_QUOTA = 60

# Keep in sync with frontend/src/data/puzzleThemes.ts
THEME_GROUPS: dict[str, set[str]] = {
    "mate1": {"mateIn1", "oneMove"},
    "mate2": {"mateIn2"},
    "mate3": {"mateIn3", "mateIn4", "mateIn5"},
    "fork": {"fork"},
    "pin": {"pin"},
    "discovered": {"discoveredAttack", "xRayAttack", "doubleCheck"},
    "deflection": {"deflection", "attraction", "decoy"},
    "sacrifice": {"sacrifice"},
    "quiet": {"quietMove", "defensiveMove", "zugzwang"},
    "backrank": {"backRankMate"},
    "smothered": {"smotheredMate"},
    "promotion": {"promotion", "underPromotion", "advancedPawn"},
    "endgame": {
        "endgame", "pawnEndgame", "rookEndgame", "queenEndgame",
        "bishopEndgame", "knightEndgame", "pawnlessEndgame", "queenRookEndgame",
    },
    "opening": {"opening"},
    "attack": {"kingsideAttack", "queensideAttack", "exposedKing", "attackingF2F7"},
    "defender": {
        "capturingDefender", "removingTheDefender", "trappedPiece",
        "hangingPiece", "interference", "clearance", "intermezzo",
    },
    "skewer": {"skewer"},
    "trapped": {"trappedPiece", "hangingPiece"},
    "intermezzo": {"intermezzo"},
    "discovered-check": {"discoveredCheck"},
    "defense": {"defensiveMove"},
    "mate-patterns": {
        "operaMate", "pillsburysMate", "epauletteMate", "arabianMate",
        "anastasiaMate", "bodenMate", "cornerMate", "hookMate", "swallowstailMate",
    },
    "special": {"enPassant", "castling", "underPromotion"},
}

MIN_RATING = 600
MAX_RATING = 2800
MAX_DEVIATION = 110
MIN_POPULARITY = 70
MIN_PLAYS = 50


def stable_hash(value: str) -> int:
    """FNV-1a 64-bit — deterministic across Python versions."""
    h = 0xCBF29CE484222325
    for ch in value.encode("utf-8"):
        h ^= ch
        h = (h * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    return h


def make_puzzle(row: dict[str, str]) -> dict | None:
    try:
        pid = row["PuzzleId"].strip()
        fen = row["FEN"].strip()
        moves = row["Moves"].strip().split()
        rating = int(row["Rating"])
        deviation = int(row["RatingDeviation"])
        popularity = int(row["Popularity"])
        plays = int(row["NbPlays"])
    except (KeyError, ValueError):
        return None
    if not pid or not fen or len(moves) < 2 or len(moves) > 24:
        return None
    themes = [t for t in row.get("Themes", "").strip().split() if t]
    return {
        "id": pid,
        "fen": fen,
        "moves": moves,
        "rating": rating,
        "themes": themes,
        "popularity": popularity,
        "plays": plays,
    }


THEME_TO_GROUPS: dict[str, tuple[str, ...]] = {}
for _group, _themes in THEME_GROUPS.items():
    for _theme in _themes:
        THEME_TO_GROUPS.setdefault(_theme, ())
        THEME_TO_GROUPS[_theme] += (_group,)


def groups_for(themes: list[str]) -> set[str]:
    found: set[str] = set()
    for theme in themes:
        for group in THEME_TO_GROUPS.get(theme, ()):
            found.add(group)
    return found


def matches_group(puzzle: dict, group: str) -> bool:
    wanted = THEME_GROUPS[group]
    return any(theme in wanted for theme in puzzle["themes"])


def build(archive: Path) -> tuple[list[dict], dict]:
    started = time.time()
    rng = random.Random(20261219)

    reservoir: list[dict] = []
    seen_filtered = 0

    # Theme quotas are collected with deterministic sampling so every motif
    # (including rare ones like smothered mate) is represented in the API.
    buckets: dict[str, list[dict]] = defaultdict(list)
    bucket_cap = GROUP_QUOTA * 3

    raw_rows = 0
    quality_rows = 0
    wanted_themes = set(THEME_TO_GROUPS)

    dctx = zstd.ZstdDecompressor()
    with archive.open("rb") as fh:
        reader = io.TextIOWrapper(dctx.stream_reader(fh), encoding="utf-8", newline="")
        csv_reader = csv.DictReader(reader)
        for row in csv_reader:
            raw_rows += 1
            try:
                rating = int(row["Rating"])
                deviation = int(row["RatingDeviation"])
                popularity = int(row["Popularity"])
                plays = int(row["NbPlays"])
            except (KeyError, ValueError, TypeError):
                continue
            if not (MIN_RATING <= rating <= MAX_RATING):
                continue
            if deviation > MAX_DEVIATION or popularity < MIN_POPULARITY or plays < MIN_PLAYS:
                continue
            theme_str = row.get("Themes") or ""
            themes = [t for t in theme_str.split() if t]
            if not themes:
                continue
            quality_rows += 1

            # Only build the full puzzle dict when it is actually needed:
            # either for the reservoir or for a theme bucket that is not full yet.
            row_groups = groups_for(themes)
            need_bucket = any(len(buckets[g]) < bucket_cap for g in row_groups)
            replace_reservoir = len(reservoir) < TARGET_TOTAL
            if not replace_reservoir:
                replace_reservoir = rng.randrange(quality_rows) < TARGET_TOTAL
            if not need_bucket and not replace_reservoir:
                continue

            puzzle = make_puzzle(row)
            if puzzle is None:
                continue

            if replace_reservoir:
                if len(reservoir) < TARGET_TOTAL:
                    reservoir.append(puzzle)
                else:
                    j = rng.randrange(quality_rows)
                    if j < TARGET_TOTAL:
                        reservoir[j] = puzzle

            for group in row_groups:
                bucket = buckets[group]
                if len(bucket) < bucket_cap:
                    bucket.append(puzzle)

            if raw_rows % 1_000_000 == 0:
                print(f"  scanned {raw_rows:,} rows, kept {len(reservoir):,} in reservoir...", flush=True)

    print(f"Scanned {raw_rows:,} rows ({quality_rows:,} passed quality filters) in {time.time() - started:.1f}s", flush=True)

    selected: dict[str, dict] = {}

    # 1. Theme quotas.
    for group, bucket in buckets.items():
        bucket.sort(key=lambda p: stable_hash(p["id"]))
        for puzzle in bucket[:GROUP_QUOTA]:
            selected[puzzle["id"]] = puzzle
    print(f"Theme quota selection: {len(selected):,} puzzles", flush=True)

    # 2. Fill the rest with the unbiased reservoir.
    for puzzle in reservoir:
        if len(selected) >= TARGET_TOTAL:
            break
        selected.setdefault(puzzle["id"], puzzle)
    if len(selected) < TARGET_TOTAL:
        for bucket in buckets.values():
            for puzzle in bucket:
                if len(selected) >= TARGET_TOTAL:
                    break
                selected.setdefault(puzzle["id"], puzzle)

    puzzles = list(selected.values())
    puzzles.sort(key=lambda p: (p["rating"], stable_hash(p["id"])))
    print(f"Final selection: {len(puzzles):,} puzzles", flush=True)

    # 3. Build a compact offline fallback set with theme coverage.
    lite: dict[str, dict] = {}
    for group in THEME_GROUPS:
        pool = [p for p in puzzles if matches_group(p, group)]
        # spread across difficulty buckets
        spread = []
        per_rating = max(1, LITE_GROUP_QUOTA // 4)
        for lo, hi in ((0, 1199), (1200, 1499), (1500, 1799), (1800, 4000)):
            part = sorted(
                (p for p in pool if lo <= p["rating"] <= hi),
                key=lambda p: stable_hash("lite" + p["id"]),
            )[:per_rating]
            spread.extend(part)
        for puzzle in spread[:LITE_GROUP_QUOTA]:
            lite[puzzle["id"]] = puzzle
    # Fill with a deterministic spread over all puzzles.
    for puzzle in sorted(puzzles, key=lambda p: stable_hash("lite-fill" + p["id"])):
        if len(lite) >= TARGET_LITE:
            break
        lite.setdefault(puzzle["id"], puzzle)
    lite_list = sorted(lite.values(), key=lambda p: (p["rating"], p["id"]))

    stats = {
        "scanned": raw_rows,
        "quality": quality_rows,
        "total": len(puzzles),
        "lite": len(lite_list),
        "ratings": {
            "min": min(p["rating"] for p in puzzles),
            "max": max(p["rating"] for p in puzzles),
            "avg": round(sum(p["rating"] for p in puzzles) / len(puzzles)),
        },
        "levels": {
            "easy": sum(1 for p in puzzles if p["rating"] < 1200),
            "medium": sum(1 for p in puzzles if 1200 <= p["rating"] < 1600),
            "hard": sum(1 for p in puzzles if 1600 <= p["rating"] < 2000),
            "expert": sum(1 for p in puzzles if p["rating"] >= 2000),
        },
        "groups": {g: sum(1 for p in puzzles if matches_group(p, g)) for g in THEME_GROUPS},
        "elapsed": round(time.time() - started, 1),
    }
    return puzzles, lite_list, stats


def write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def main() -> None:
    archive = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_ARCHIVE
    if not archive.exists():
        sys.exit(f"Archive not found: {archive}\nDownload: https://database.lichess.org/lichess_db_puzzle.csv.zst")
    puzzles, lite, stats = build(archive)
    write_json(SERVER_OUT, puzzles)
    write_json(LITE_OUT, lite)
    write_json(ROOT / "server" / "data" / "puzzle-stats.json", stats)
    print(json.dumps(stats, ensure_ascii=False, indent=2))
    print(f"Server DB: {SERVER_OUT} ({SERVER_OUT.stat().st_size / 1024 / 1024:.2f} MB)")
    print(f"Lite DB:   {LITE_OUT} ({LITE_OUT.stat().st_size / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
