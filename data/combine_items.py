"""Combine data/items_{1,2}.csv into data/items_combined.csv, applying evaluation verdicts.

KEEP   -> row copied unchanged
REVISE -> suggested_repair applied (hand-mapped below from the free-text repair)
other  -> row omitted (DROP / REJECT)
"""
import csv
import sys
from pathlib import Path

DATA = Path(__file__).parent / "data"
OUT_COLS = ["category", "difficulty"] + [f"item_{i}" for i in range(1, 6)]

# (source file number, id) -> list of (old item, new item)
REPAIRS = {
    (1, "3"): [("Independence", "Anonymity")],
    (1, "9"): [("Thunder", "Sleet")],
    (1, "15"): [("Freezer", "Glacier")],
    (1, "19"): [("Cambridge", "Copenhagen")],
    (1, "21"): [("Shooting Star", "Lightning")],
    (1, "25"): [("Lord of the Flies", "Brave New World")],
    (1, "27"): [("Motorhome", "Tent")],
    (1, "33"): [("Paddling Pool", "Fountain")],
    (1, "44"): [("The Aztecs", "Medieval England")],  # the repair's stated preference
    (1, "46"): [("Cerberus", "Dragon")],
    (1, "52"): [("Between a Rock and a Hard Place", "Juggling")],
    (1, "53"): [("Rounders", "Hockey")],
    (1, "55"): [("Black Mirror", "The Twilight Zone")],
    (1, "58"): [("Monocle", "Walking Stick")],
    (1, "64"): [("Istanbul", "Venice")],
    (1, "66"): [("Evolution", "Rusting")],
    (1, "68"): [("Cocoon", "Frogspawn")],
    (1, "69"): [("Charles Darwin", "Nikola Tesla")],
    (1, "72"): [("Gulliver's Travels", "Peter Pan")],
    (1, "74"): [("Gyroscope", "Ceiling Fan")],
    (1, "75"): [("Anticipation", "Surprise")],
    (1, "84"): [("Fitness Tracker", "Paper Map")],
    (1, "89"): [("Routine", "Superstition")],
    (1, "92"): [("The Enlightenment", "Digital Revolution")],
    (1, "93"): [("Negative", "Film Negative")],  # conditional Silhouette->Fingerprint not applied
    (1, "96"): [("Destiny", "Prophecy"), ("Chance", "Risk")],
    (1, "97"): [("Property Chain", "Diplomacy")],
    (2, "1"): [("Odin", "Loki")],
    (2, "2"): [("Hairbrush", "Mop")],
    (2, "4"): [("Daily Grind", "Corporate Ladder")],
    (2, "5"): [("Free Will", "Jinx")],
    (2, "7"): [("Little Red Riding Hood", "The Little Mermaid")],
    (2, "10"): [("Skunk", "Magpie")],
    (2, "11"): [("Sun", "Satellite")],
    (2, "14"): [("Atlantis", "Neverland")],
    (2, "19"): [("Jumper", "Pound")],
    (2, "28"): [("Jane Austen", "Roald Dahl"), ("Shakespeare", "William Shakespeare")],
    (2, "30"): [("Sliding Doors", "Multiple Choice")],
    (2, "33"): [("Static", "Momentum")],
    (2, "35"): [("Zero", "Midnight")],
    (2, "36"): [("Bat Out of Hell", "Highway to Hell")],
    (2, "39"): [("The Chronicles of Narnia", "Narnia"),
                ("Charlie and the Chocolate Factory", "Willy Wonka")],
    (2, "41"): [("Milk", "Wedding Dress")],
    (2, "42"): [("Metronome", "Dripping Tap")],
    (2, "46"): [("Pylon", "Church Spire")],
    (2, "49"): [("The Birds", "Jumanji")],
    (2, "57"): [("Sherlock", "EastEnders")],
    (2, "62"): [("Mermaid", "Mummy")],
    (2, "69"): [("Wheelbarrow", "Compost Heap")],
    (2, "70"): [("Table Tennis", "Dodgeball")],
    (2, "74"): [("Cat Among the Pigeons", "Red Herring")],
    (2, "85"): [("Planet Earth", "Russian Doll")],
    (2, "87"): [("Coastguard", "Bouncer")],
    (2, "93"): [("Bobble Hat", "Balaclava")],
    (2, "95"): [("Hourglass", "Golf Bunker")],
    (2, "99"): [("Tram", "Cable Car")],
}


def main() -> int:
    out_rows, used, errors = [], set(), []
    for n in (1, 2):
        with open(DATA / f"items_{n}.csv", newline="") as f:
            src = list(csv.DictReader(f))
        with open(DATA / f"items_{n}_evaluation.csv", newline="") as f:
            evals = {r["id"]: r for r in csv.DictReader(f)}

        for row in src:
            ev = evals.get(row["id"])
            if ev is None:
                errors.append(f"items_{n} id {row['id']}: no evaluation row")
                continue
            verdict = ev["verdict"].strip().upper()
            if verdict not in ("KEEP", "REVISE"):
                continue
            out = {c: row[c] for c in OUT_COLS}
            if verdict == "REVISE":
                key = (n, row["id"])
                if key not in REPAIRS:
                    errors.append(f"items_{n} id {row['id']}: REVISE with no mapped repair")
                    continue
                used.add(key)
                items = [out[f"item_{i}"] for i in range(1, 6)]
                for old, new in REPAIRS[key]:
                    if old not in items:
                        errors.append(f"items_{n} id {row['id']}: '{old}' not in {items}")
                    else:
                        items[items.index(old)] = new
                if len(set(items)) != 5:
                    errors.append(f"items_{n} id {row['id']}: duplicate items {items}")
                for i, item in enumerate(items, 1):
                    out[f"item_{i}"] = item
            out_rows.append(out)

    errors += [f"unused repair mapping {k}" for k in REPAIRS.keys() - used]
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1

    with open(DATA / "items_combined.csv", "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=OUT_COLS, quoting=csv.QUOTE_ALL)
        w.writeheader()
        w.writerows(out_rows)
    print(f"Wrote {len(out_rows)} rows to {DATA / 'items_combined.csv'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
