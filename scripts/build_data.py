"""Rebuild data/monthly.csv, data/yearly.csv and data/local-copy.js.

    pip install duckdb
    python scripts/build_data.py path/to/items.parquet

items.parquet: https://huggingface.co/datasets/vrcatalogue/vrcatalogue-open-data/tree/main/data
The checks made on Booth are read from raw/.
"""
import csv
import json
import sys
from collections import defaultdict
from math import sqrt
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
ALL = "All categories"
GROUPS = {
    "Clothing": ["3D Clothing", "3D Hair", "3D Shoes"],
    "Textures": ["3D Textures"],
    "Props": ["3D Props"],
    "Accessories": ["3D Accessories"],
    "Characters": ["3D Characters"],
    "Worlds": ["3D Environments / World"],
    "Tools": ["3D Tools & Systems"],
    "Other": ["3D Models (Other)", "3D Motion & Animation", "VRoid"],
}
GROUP_OF = {c: g for g, cs in GROUPS.items() for c in cs}
FREE = {"only_free", "free_with_tip"}
KINDS = ["only_free", "free_with_tip", "partly_free", "paid"]
KIND_OF = {"only_free": "only_free", "free_with_tip": "free_with_tip", "partly_free": "partly_free", "price_changed": "paid", "paid": "paid"}
LAUNCH = "2026-04-22"  # items released from this day on were recorded on their release day, older ones all at once in April 2026
MIN_ITEMS = 20  # a category's price series starts once every later month has this many paid items
HIDDEN_ZERO_BANDS = [(1, 101), (101, 500), (500, 1000), (1000, float("inf"))]
BANDS = [(0, 500), (500, 1000), (1000, 2000), (2000, float("inf"))]


def read(name):
    with open(ROOT / "raw" / name, encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def write(name, rows):
    with open(ROOT / "data" / name, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, rows[0].keys(), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def year_group(month):
    return "2018–2019" if month < "2020" else month[:4]


def era(day):
    """Year of a release day, with 2026 split where the dataset changed how it recorded items."""
    return year_group(day) + (" from 22 April" if day >= LAUNCH else "")


def prices(pairs):
    """Quartiles and price bands from (price, weight) pairs."""
    pairs = sorted(pairs)
    total = sum(w for _, w in pairs)

    def quantile(q):
        run = 0
        for p, w in pairs:
            run += w
            if run >= q * total - 1e-9:
                return p

    shares = [100 * sum(w for p, w in pairs if lo <= p < hi) / total for lo, hi in BANDS]
    return [quantile(q) for q in (.25, .5, .75)], [round(s, 2) for s in shares]


def main(parquet):
    sys.stdout.reconfigure(errors="replace")  # some consoles cannot print every character
    db = duckdb.connect()
    db.execute("set TimeZone = 'UTC'")
    items = db.execute("""
        select strftime(cast(published_at as timestamp) + interval 9 hour, '%Y-%m-%d') as day, booth_category, price_jpy, is_adult, count(*)
        from read_parquet(?) where booth_category like '3D %' or booth_category = 'VRoid'
        group by all""", [parquet]).fetchall()

    released, zero, paid = defaultdict(int), defaultdict(int), defaultdict(list)
    zero_era, zero_all_ages = defaultdict(int), defaultdict(int)
    for day, cat, price, adult, n in items:
        m = day[:7]
        if m > "2026-10":  # the dataset ends a few hours into November, Japan time
            continue
        g = GROUP_OF[cat]
        released[m, g] += n
        if price == 0:
            zero[m, g] += n
            zero_era[m, era(day), g] += n
            zero_all_ages[m, era(day), g] += 0 if adult else n
        elif price:
            paid[m, g].append((price, n))
    months = sorted({m for m, _ in released})

    # How many of the dataset's zero-yen items are really free? Random items, checked on Booth.
    drawn_checks = read("zero_yen_check.csv")
    day_of = dict(db.execute("""
        select cast(item_id as varchar), strftime(cast(published_at as timestamp) + interval 9 hour, '%Y-%m-%d')
        from read_parquet(?) where price_jpy = 0""", [parquet]).fetchall())
    for r in drawn_checks:
        r["era"] = era(day_of[r["item_id"]])
    checks = [r for r in drawn_checks if r["group"] != "removed"]
    eras = sorted({r["era"] for r in checks})
    era_year = {r["era"]: r["sample_year"] for r in checks}
    years = sorted({r["sample_year"] for r in checks})
    found = {y: [r for r in checks if r["sample_year"] == y] for y in years}
    in_era = {e: [r for r in checks if r["era"] == e] for e in eras}
    still_listed = {e: len(in_era[e]) / sum(r["era"] == e for r in drawn_checks) for e in eras}
    # Only-free items were all counted on Booth, per period and per category. Booth leaves out removed and adult items,
    # so compare like with like. Start from each era's sample share and scale to both sets of counts in turn.
    cells = [k for k in zero_era if zero_era[k]]
    listed_zero = {k: zero_all_ages[k] * still_listed[k[1]] for k in cells}
    only = {k: listed_zero[k] * sum(r["group"] == "only_free" for r in in_era[k[1]]) / len(in_era[k[1]]) for k in cells}
    by_period = [([k for k in cells if r["from"] <= k[0] <= r["to"]], int(r["only_free"])) for r in read("booth_free_counts.csv")]
    by_category = [([k for k in cells if k[2] == r["category"]], int(r["only_free_to_october_2026"])) for r in read("booth_free_by_category.csv")]
    fit = sum(n for _, n in by_period) / sum(n for _, n in by_category)
    for _ in range(100):
        for ks, n in [(ks, n * fit) for ks, n in by_category] + by_period:
            scale = n / sum(only[k] for k in ks)
            for k in ks:
                only[k] = min(listed_zero[k], only[k] * scale)
    only = {k: zero_era[k] * only[k] / listed_zero[k] if listed_zero[k] else 0 for k in cells}
    # How the rest splits comes from each era's checks, tilted by category (shrunk, as some categories have few checks).
    rest = {e: [KIND_OF[r["group"]] for r in in_era[e] if r["group"] != "only_free"] for e in eras}
    rate = {e: {k: rest[e].count(k) / len(rest[e]) for k in KINDS[1:]} for e in eras}
    tilt = {}
    for g in GROUPS:
        rs = [r for r in checks if r["category"] == g and r["group"] != "only_free"]
        tilt[g] = (5 + sum(r["group"] == "free_with_tip" for r in rs)) / (5 + sum(rate[r["era"]]["free_with_tip"] for r in rs))
    free, kinds_year = defaultdict(float), {y: dict.fromkeys(KINDS, 0) for y in years}
    left = {e: sum(zero_era[k] - only[k] for k in cells if k[1] == e) for e in eras}
    for e in eras:
        ks = [k for k in cells if k[1] == e]
        scale = left[e] / sum((zero_era[k] - only[k]) * tilt[k[2]] for k in ks)
        for m, _, g in ks:
            k = m, e, g
            free[m, g] += only[k] + (zero_era[k] - only[k]) * min(1, rate[e]["free_with_tip"] * tilt[g] * scale)
            kinds_year[year_group(m)]["only_free"] += only[k]
        for x in KINDS[1:]:
            kinds_year[era_year[e]][x] += left[e] * rate[e][x]

    # November and December 2026: counted and sampled on Booth.
    late = read("booth_counts.csv")
    sample = [r for r in read("nov_dec_sample.csv") if r["group"] != "removed"]
    size = {(r["month"], r["booth_category"]): int(r["released"]) for r in late}
    drawn = defaultdict(int)
    for r in sample:
        drawn[r["month"], r["booth_category"]] += 1
    weight = lambda r: size[r["month"], r["booth_category"]] / drawn[r["month"], r["booth_category"]]
    late_months = sorted({r["month"] for r in late})
    # How often an item at a given list price has a free version or is free with a tip. The list pages show neither.
    band = lambda price: next(b for b in HIDDEN_ZERO_BANDS if b[0] <= price < b[1])
    seen, hidden, tipped, squares = (dict.fromkeys(HIDDEN_ZERO_BANDS, 0) for _ in range(4))
    for r in sample:
        if int(r["price_shown_jpy"]):
            b, w = band(int(r["price_shown_jpy"])), weight(r)
            seen[b] += w
            squares[b] += w * w
            hidden[b] += w * (r["has_zero_option"] == "yes")
            tipped[b] += w * (r["group"] == "free_with_tip")
    # Every item that is not only free is spread over the price levels found on the list pages of its category.
    listed = [r for r in read("nov_dec_prices.csv") if int(r["price_shown_jpy"])]
    pages = defaultdict(int)
    for r in listed:
        pages[r["month"], r["booth_category"]] += 1
    not_free = {(r["month"], r["booth_category"]): int(r["released"]) - int(r["only_free"]) for r in late}
    at_level = dict.fromkeys(HIDDEN_ZERO_BANDS, 0)
    for r in late:
        key = r["month"], GROUP_OF[r["booth_category"]]
        released[key] += int(r["released"])
        free[key] += int(r["only_free"])
    for r in listed:
        price, key = int(r["price_shown_jpy"]), (r["month"], r["booth_category"])
        w, b = not_free[key] / pages[key], band(price)
        at_level[b] += w
        free[r["month"], r["category"]] += w * tipped[b] / seen[b]
        paid[r["month"], r["category"]].append((price, w * (1 - hidden[b] / seen[b])))
    only_free = sum(int(r["only_free"]) for r in late)
    tips = sum(at_level[b] * tipped[b] / seen[b] for b in at_level)

    rows = []
    for g in [ALL, *GROUPS]:
        gs = list(GROUPS) if g == ALL else [g]
        total, block = 0, []
        for m in months + late_months:
            n = sum(released[m, x] for x in gs)
            f = round(sum(free[m, x] for x in gs))
            total += n
            pairs = [p for x in gs for p in paid[m, x]]
            count = len(pairs) if m in late_months else sum(w for _, w in pairs)
            quart, bands = prices(pairs) if pairs else ([""] * 3, [""] * 4)
            block.append({
                "month": m, "category": g, "released": n, "released_to_date": total, "free_estimate": f, "paid_estimate": n - f,
                "zero_yen_option": "" if m in late_months else sum(zero[m, x] for x in gs),
                "price_p25_jpy": quart[0], "price_median_jpy": quart[1], "price_p75_jpy": quart[2], "priced_items": count,
                "under_500_pct": bands[0], "from_500_pct": bands[1], "from_1000_pct": bands[2], "from_2000_pct": bands[3],
                "count_basis": "booth_count" if m in late_months else "dataset", "price_basis": "booth_sample" if m in late_months else "dataset"})
        start = max((i + 1 for i, r in enumerate(block) if r["priced_items"] < MIN_ITEMS), default=0)
        for r in block[:start]:
            for k in ("price_p25_jpy", "price_median_jpy", "price_p75_jpy", "priced_items", "under_500_pct", "from_500_pct", "from_1000_pct", "from_2000_pct", "price_basis"):
                r[k] = ""
        rows += block
    write("monthly.csv", rows)

    yearly = []
    for y in years:
        ms = [m for m in months if year_group(m) == y]
        n = sum(released[m, g] for m in ms for g in GROUPS)
        k = len(found[y])
        part = dict(kinds_year[y])
        part["paid"] += n - sum(part.values())
        # Only the split of the items that are not only free is sampled.
        variance = sum(left[e] ** 2 * rate[e]["free_with_tip"] * (1 - rate[e]["free_with_tip"]) / len(rest[e]) for e in eras if era_year[e] == y)
        if y == "2026":
            size_late = sum(size.values())
            for x in KINDS:
                part[x] += sum(weight(r) for r in sample if KIND_OF[r["group"]] == x)
            # Only-free items are counted, so only the tip versions carry sampling error.
            for x, counted in (("only_free", only_free), ("free_with_tip", tips)):
                part[x] += counted - sum(weight(r) for r in sample if r["group"] == x)
            part["paid"] = n + size_late - part["only_free"] - part["free_with_tip"] - part["partly_free"]
            for b in at_level:
                share_tipped = tipped[b] / seen[b]
                variance += at_level[b] ** 2 * share_tipped * (1 - share_tipped) * squares[b] / seen[b] ** 2
            n += size_late
            k += len(sample)
        share = {x: 100 * part[x] / n for x in KINDS}
        both, margin = share["only_free"] + share["free_with_tip"], 196 * sqrt(variance) / n
        yearly.append({"year": y, "released": n, **{x + "_pct": round(share[x], 1) for x in KINDS}, "free_low_pct": round(both - margin, 1), "free_high_pct": round(both + margin, 1), "items_checked": k})
    write("yearly.csv", yearly)

    copy = {n: (ROOT / "data" / f"{n}.csv").read_text(encoding="utf-8") for n in ("monthly", "yearly")}
    (ROOT / "data" / "local-copy.js").write_text("/* Copy of the CSV files, used only when index.html is opened straight from a folder. */\nwindow.LOCAL_DATA = " + json.dumps(copy, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")

    print("listed prices hiding a zero-yen option:", {f"from {b[0]}": round(hidden[b] / seen[b], 3) for b in HIDDEN_ZERO_BANDS})
    print("listed prices that are tips for a free item:", {f"from {b[0]}": round(tipped[b] / seen[b], 3) for b in HIDDEN_ZERO_BANDS})
    print("November and December: only free", only_free, "free with a tip", round(tips))

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
