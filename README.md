# VRChat assets on Booth

How many 3D assets for VRChat are released on [Booth](https://booth.pm) each month, how many are free, and what the rest cost. May 2018 to 28 December 2026, for all assets or one category at a time.

**Live page:** <https://mocchikon.github.io/booth-vrchat-stats/>

A static page with no build step. Everything runs in the visitor's browser. To look at it on your computer, open `index.html`; an internet connection is needed for the chart library.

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

This reads the dataset and `raw/`, and writes `data/` again.

### `raw/`

Items are identified by Booth item ID. Titles, option names, images and shop names are not included.

| File | Contents |
|---|---|
| `zero_yen_check.csv` | 2,200 random items the dataset lists at ¥0 (275 per year, 2018 and 2019 together) and what each one is |
| `booth_free_counts.csv` | All only-free items on Booth, counted per half-year and more finely from July 2026 |
| `booth_free_by_category.csv` | The same items counted per category, to October 2026 |
| `nov_dec_prices.csv` | Prices of 9,103 of the 22,185 items released in November and December 2026, from list pages spread evenly over both months |
| `nov_dec_sample.csv` | 1,202 random items from the same months with all their options checked |
| `booth_counts.csv` | Items released in November and December 2026 per Booth category, and how many are only free. `only_free_basis` says whether every item was read or the number comes from a list position |
| `list_positions.csv` | Where in Booth's newest-first lists each date was found. The counts are differences between these positions |

The `group` column:

| Value | Meaning |
|---|---|
| `only_free` | Every option is ¥0 |
| `free_with_tip` | Free, plus paid options that only support the creator |
| `partly_free` | A ¥0 version exists, but a paid version has more in it |
| `price_changed` | ¥0 in the dataset, but only paid options when checked |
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
| `zero_yen_option` | Items whose cheapest option is ¥0 in the dataset. Not available after October 2026 |
| `price_p25_jpy`, `price_median_jpy`, `price_p75_jpy` | Quartiles of the cheapest option, for items without a ¥0 option |
| `priced_items` | Number of items behind the prices |
| `under_500_pct`, `from_500_pct`, `from_1000_pct`, `from_2000_pct` | Share of those items under ¥500, ¥500–999, ¥1,000–1,999 and ¥2,000 or more |
| `count_basis`, `price_basis` | `dataset`, `booth_count` or `booth_sample` |

Prices are blank until a category has at least 20 priced items in every later month.

### `data/yearly.csv`

Share of each year's items by kind. `price_changed` counts as paid. `free_low_pct` and `free_high_pct` are the 95% sampling range for only free plus free with a tip. It does not cover the limits listed below. `items_checked` is the number of items checked on Booth.

## Method

- **To October 2026:** all items in the dataset's 3D and VRoid categories. 99.99% of the dataset carries the `VRChat` tag.
- **November and December 2026:** counted on Booth per category, from the position where each month starts in the newest-first list of items tagged VRChat. December runs to the end of the 28th.
- **Free or paid, to October 2026:** the dataset stores only the cheapest option of each item. Only-free items were all counted with Booth's ¥0 filter (`booth_free_counts.csv`), and adjusted for removed and adult items. They are spread over months and categories by scaling to two sets of full counts in turn, per period (`booth_free_counts.csv`) and per category (`booth_free_by_category.csv`). How the other ¥0 items split comes from that year's checks in `zero_yen_check.csv`, adjusted per category. 2026 is split at 22 April, because the dataset recorded older items around that date and newer ones on their release day. As a cross-check, the random items gave an only-free share within 3 points of the full count in most years and within 8 in all of them.
- **Free or paid, November and December 2026:** only-free items are counted with Booth's ¥0 filter. Tip versions are added at the rates found in `nov_dec_sample.csv`, which depend on the price: 24% of items listed at up to ¥100, 4% at ¥101–499 and under 1% above that.
- **Prices:** exact to October 2026. November and December come from every third list page of large categories and more of small ones, weighted by category size. List pages show the cheapest paid option and hide free versions, so each price is weighted by how often `nov_dec_sample.csv` found no ¥0 option at that price level.

## Limits

- The free share falls from 16% in October 2026 to 12% in November. Only-free items, counted the same way on Booth, went from 10.8% to 9.3%, and to 10.3% in December. The rest of the drop is in tip versions, which rest on small samples: 49 tip items in the 2026 check, 30 in the November and December sample.
- For a single category, the free share of a month can be off by several points. Booth's lists show 342 only-free props from 2 September to October 2026, where the estimate gives about 250.
- Resampling whole list pages puts the November and December price bands within about 2 to 3 points for all categories, 4 to 10 for single ones, and up to 18 for characters. The overall median stays at ¥500. For characters it ranges from ¥500 to ¥3,000 in November and ¥1,500 to ¥2,500 in December.
- Items released before 22 April 2026 have the price recorded around that date. Items from then to October 2026 have their release-day price, often a launch discount: of 27 rechecked in December, 10 had become more expensive, 16 were the same and 1 was cheaper. November and December 2026 were read on 29 December, during the Christmas sales. Nothing shows whether an item was on sale.
- Items with any ¥0 option have no other price in the dataset. Leaving them out drops about 7% of paid items to October 2026, and about 11% in 2026.
- A few shops upload many items at once. In October 2026, 28 shops with 30 or more items each made 22% of all new items.
- For outfits sold as single-avatar versions and a full pack, the price is the single version.
- November and December 2026 leave out adult items (1–2%) and items removed since. Counted the same way, October 2026 came out about 7% below the dataset (7,531 against 8,089), so the growth from October to November is a little understated.
- Month boundaries on Booth are partly interpolated inside a list page, so the count of a month can be off by a few items.
- Early years are probably too low, because items deleted before the dataset was started in 2026 are likely missing.
- Until 2020 about two thirds of all items were filed under 3D Models (Other). Part of the later growth of other categories comes from sellers using more specific ones. In early 2024 many sellers moved small items from Clothing to Accessories and Textures.

## Credit and licence

The files in `data/`, and the item IDs, categories and release months in `raw/zero_yen_check.csv`, are derived from **VRCatalogue Open Data** by VRCatalogue, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: filtered to 3D categories, counted by month and combined with counts and checks made on Booth. If you reuse them, keep this credit.

Unofficial. Not affiliated with or endorsed by Booth, pixiv, VRChat or VRCatalogue.
