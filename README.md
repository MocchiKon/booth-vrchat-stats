# VRChat assets on Booth

How many 3D assets for VRChat are released on [Booth](https://booth.pm) each month, how many are free, and what the rest cost. May 2018 to 28 December 2026, for all assets or one category at a time.

**Live page:** <https://mocchikon.github.io/booth-vrchat-stats/>

A static page with no build step. Everything runs in the visitor's browser. To look at it on your computer, open `index.html`; an internet connection is needed for the chart library.

## Sources

- **VRCatalogue dataset:** [VRCatalogue Open Data](https://huggingface.co/datasets/vrcatalogue/vrcatalogue-open-data), made by VRCatalogue. Used for everything up to October 2026.
- **Our checks on Booth:** counts and samples read from booth.pm in December 2026. Used for November and December 2026, and to find out which ¥0 items are really free.

"Our dataset" means both together: the files in `data/` and `raw/`.

## Files

| File | Contents |
|---|---|
| `index.html`, `app.js` | The page. The charts are drawn with Chart.js, loaded from cdnjs |
| `data/monthly.csv` | One row per month and category |
| `data/yearly.csv` | Kinds of free and paid assets per year, all categories together |
| `data/local-copy.js` | Copy of both CSV files, used only when `index.html` is opened from a folder |
| `raw/` | The checks made on Booth, item by item |
| `scripts/build_data.py` | Rebuilds everything in `data/` |

The charts and headline numbers read the CSV files. Chart titles, notes and method text are written in `app.js` and `index.html`, so check them when you update the data.

## Check or rebuild the numbers

1. Download [`items.parquet`](https://huggingface.co/datasets/vrcatalogue/vrcatalogue-open-data/blob/main/data/items.parquet) from VRCatalogue Open Data. It has the price, category and release date of about 216,000 Booth items.
2. Run `pip install duckdb`, then `python scripts/build_data.py path/to/items.parquet`.

This reads the VRCatalogue dataset and `raw/`, and writes `data/` again.

### `raw/`

Items are identified by Booth item ID. Titles, option names, images and shop names are not included.

| File | Contents |
|---|---|
| `zero_yen_check.csv` | 2,200 random items the VRCatalogue dataset lists at ¥0 (275 per year, 2018 and 2019 together) and what each one is |
| `booth_free_items.csv` | All 22,505 only-free items on Booth, from its ¥0 list on 29 December 2026 |
| `nov_dec_prices.csv` | Month, category and price of 22,242 of the 22,252 items released in November and December 2026, from Booth's list pages |
| `nov_dec_sample.csv` | 1,201 random items from the same months with all their options checked |
| `booth_counts.csv` | Items released in November and December 2026 per Booth category, and how many are only free. `released` is the difference between two rows of `month_starts.csv`. `items_read` is how many of them were found again on the list pages |
| `month_starts.csv` | How many items are newer than midnight, Japan time, at each month start, per Booth category and for all 3D items |
| `october_check.csv` | October 2026 counted both ways: items in the VRCatalogue dataset, and items in Booth's lists on 29 December |
| `list_positions.csv` | Log of the search for these positions, and for those of the only-free items |

The `group` column:

| Value | Meaning |
|---|---|
| `only_free` | Every option is ¥0 |
| `free_with_tip` | Free, plus paid options that only support the creator |
| `partly_free` | A ¥0 version exists, but a paid version has more in it |
| `price_changed` | ¥0 in the VRCatalogue dataset, but only paid options when checked |
| `paid` | You have to pay. Any ¥0 option is only a manual, licence, sample or similar |
| `removed` | No longer on Booth when checked |

Groups were assigned from the option names, by keyword and by hand where the keywords were unclear. All 1,160 items with both ¥0 and paid options were then labelled a second time without seeing the first labels: 97% agreed, and 23 were corrected.

Borderline cases: a trial version makes an item `paid`, even if the trial is usable. A tip version with any extra, such as a PSD file or a bonus texture, makes it `partly_free`, and so does a paid licence for commercial use. Extras mentioned only in the item description can be missed.

### `data/monthly.csv`

| Column | Meaning |
|---|---|
| `month` | Release month, Japan time |
| `category` | `All categories` or one category. Clothing includes hair and shoes. Other is 3D Models (Other), Motion & Animation and VRoid |
| `released`, `released_to_date` | Items released, and the running total since May 2018 |
| `free_estimate` | Items you can get in full for ¥0: `only_free` and `free_with_tip` |
| `paid_estimate` | The rest, including partly free items. Estimates are rounded one by one, so categories can differ from the total by 1 or 2 |
| `zero_yen_option` | Items whose cheapest option is ¥0 in the VRCatalogue dataset. Not available after October 2026 |
| `price_p25_jpy`, `price_median_jpy`, `price_p75_jpy` | Quartiles of the cheapest option, for items without a ¥0 option |
| `priced_items` | Number of items behind the prices |
| `under_500_pct`, `from_500_pct`, `from_1000_pct`, `from_2000_pct` | Share of those items under ¥500, ¥500–999, ¥1,000–1,999 and ¥2,000 or more |
| `count_basis`, `price_basis` | Where the number comes from: `vrcatalogue` (the VRCatalogue dataset), or `booth_count` or `booth_list` (read from Booth) |

Prices are blank until a category has at least 20 priced items in every later month.

### `data/yearly.csv`

Share of each year's items by kind. `price_changed` counts as paid. `free_low_pct` and `free_high_pct` are the 95% sampling range for only free plus free with a tip. It does not cover the limits listed below. `items_checked` is the number of items checked on Booth.

## Method

- **To October 2026:** all items in the 3D and VRoid categories of the VRCatalogue dataset. 99.99% of its items carry the `VRChat` tag.
- **November and December 2026:** counted on Booth per category, from the position where each month starts in the newest-first list of items tagged VRChat. The items around each midnight were read one by one to find the exact place. December runs to the end of the 28th. The categories add up to 9,404 and 12,848, the list of all 3D items gives 9,403 and 12,845.
- **Free or paid, to October 2026:** the VRCatalogue dataset stores only the cheapest option of each item. Booth's ¥0 list (`booth_free_items.csv`) names every only-free item, so these are counted per month and category, and adjusted for removed and adult items, which the list leaves out. How the other ¥0 items split comes from that year's checks in `zero_yen_check.csv`, adjusted per category. 2026 is split at 22 April, because the VRCatalogue dataset recorded older items around that date and newer ones on their release day. As a cross-check, all 1,046 non-adult items found to be only free by opening them are on Booth's list, and none of the others is.
- **Free or paid, November and December 2026:** only-free items are counted with Booth's ¥0 filter. Tip versions are added at the rates found in `nov_dec_sample.csv`, which depend on the price: 24% of items listed at up to ¥100, 4% at ¥101–499 and under 1% above that.
- **Prices:** all items without a ¥0 option. November and December come from Booth's list pages, which show the cheapest paid option and hide free versions. So each price is weighted by how often `nov_dec_sample.csv` found no ¥0 option at that price level. This moves the price bands by about 1 point or less.

## Why not every item was checked on Booth

- **Complete:** all releases, all only-free items, and the prices of items without a ¥0 option.
- **Sample:** what the other ¥0 items are, free with a tip or paid (2,200 checks), and how many of the November and December items have a ¥0 option (1,201 checks).
- **Why not all:** it would mean opening more than 20,000 further item pages. [Booth's guidelines](https://booth.pm/guidelines) allow collecting information with programs for analysis, but Booth can restrict it if it puts a heavy load on the servers. Booth also limits how fast its pages can be read: it refused requests at about 8 a second, so we stayed at about 3 or below. At that speed the rest would take hours.
- **Why a sample works:** the items were drawn at random, so they represent the rest. The error depends on the number of items checked, not on their share of the total. The free share of a year is within about 1 point (`free_low_pct` and `free_high_pct`).
- **Where it is not enough:** a single category in a single month, see below.

## Limits

- The free share falls from 15% in October 2026 to 12% in November. Only-free items, counted the same way on Booth, went from 10.8% to 9.3%, and to 10.4% in December. The rest of the drop is in tip versions, which rest on small samples: 49 tip items in the 2026 check, 30 in the November and December sample.
- For a single category, the free share of a month is within 2.5 points in half of all months since October 2021, and within 5 points in nine out of ten (95% range). Tools is the least exact: about 6 points in a typical month and up to 14.
- In the VRCatalogue dataset, items released before 22 April 2026 have the price recorded around that date, and items from then to October 2026 have their release-day price, often a launch discount: of 27 rechecked in December, 10 had become more expensive, 16 were the same and 1 was cheaper. November and December 2026 were read on 29 December, during the Christmas sales. Nothing shows whether an item was on sale.
- Items with any ¥0 option have no other price in the VRCatalogue dataset. Leaving them out drops about 7% of paid items to October 2026, and about 11% in 2026.
- A few shops upload many items at once. In October 2026, 28 shops with 30 or more items each made 22% of all new items; in September it was 5 shops and 5%. Without them, October is still 22% above September. The share in November and December is unknown.
- For outfits sold as single-avatar versions and a full pack, the price is the single version.
- November and December 2026 come from Booth's lists, which leave out adult items (1–2%), removed items and items that no longer carry the VRChat tag. Counted the same way, October 2026 has about 7,540 items instead of the 8,089 in the VRCatalogue dataset, 7% fewer. The gap is about 10% for accessories, textures and tools, and close to none for clothing and worlds. On Booth's own counts, releases grew 25% from October to November, not the 16% in our dataset. We did not adjust the numbers for this.
- The lists move while they are read, so a category's November or December count can be off by about 3 items.
- Months before 22 April 2026 are too low, early years most, because items deleted before then are missing. How many is unknown. If items had always been deleted as often as from April to December 2026, about a third of 2019 to 2021 and 15% of 2024 would be missing, and releases would have grown about 8 times from 2019 to 2025 instead of 13. The running total is therefore a minimum.
- The VRCatalogue dataset also missed a few percent of items released in 2026: 13 of 360 found on Booth's list pages, and more on some pages.
- Until August 2021 more than half of all items were filed under 3D Models (Other): 53% that month, 34% in September and 10% in October. The jump in clothing, props, characters and worlds that autumn is mostly sellers using more specific categories. In early 2024 many sellers moved small items from Clothing to Accessories and Textures.

## Credit and licence

The files in `data/`, and the item IDs, categories and release months in `raw/zero_yen_check.csv`, are derived from **VRCatalogue Open Data** by VRCatalogue, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: filtered to 3D categories, counted by month and combined with counts and checks made on Booth. If you reuse them, keep this credit.

Unofficial. Not affiliated with or endorsed by Booth, pixiv, VRChat or VRCatalogue.
