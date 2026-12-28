# VRChat assets on Booth

How many 3D assets for VRChat are released on [Booth](https://booth.pm) each month, how many are free, and what the rest cost. May 2018 to 28 December 2026.

A static page with four charts. No build step.

## Publish on GitHub Pages

1. Put the contents of this folder in the root of a repository.
2. Open **Settings → Pages**, choose **Deploy from a branch**, then your main branch and `/ (root)`.
3. The page appears at `https://<user>.github.io/<repository>/` after a minute or so.

Everything runs in the visitor's browser, so nothing needs to be installed. To look at the page on your computer, open `index.html`. An internet connection is needed for the chart library.

## Files

| File | Contents |
|---|---|
| `index.html`, `app.js` | The page. The charts are drawn with Chart.js, loaded from cdnjs |
| `data/monthly.csv` | One row per month |
| `data/yearly.csv` | One row per year |
| `data/local-copy.js` | Copy of both CSV files, used only when `index.html` is opened from a folder |

The charts and headline numbers read the CSV files. The chart titles, notes and method text are written in `app.js` and `index.html`, so check them when you update the data. The published page does not use `local-copy.js`.

### `monthly.csv`

| Column | Meaning |
|---|---|
| `month` | Release month, Japan time |
| `released_all` | 3D assets released |
| `released_paid` | `released_all` minus `released_free` |
| `released_free` | Assets that are entirely free |
| `released_to_date` | Running total since May 2018 |
| `price_p25_jpy`, `price_median_jpy`, `price_p75_jpy` | Quartiles of paid prices in yen. Blank for May and June 2018, which have only seven priced items |
| `priced_items` | Number of paid items behind the price columns |
| `priced_under_500` … `priced_2000_plus` | Those items by price band |
| `all_basis` | `dataset_count`, `booth_count` or `booth_count_to_28_dec` |
| `free_basis` | `estimate`, `booth_count` or `booth_count_to_28_dec` |
| `price_basis` | `dataset_full` (every priced item) or `booth_sample` |

### `yearly.csv`

`year`, `released_all`, `released_paid`, `released_free`, `free_share_pct`, and `coverage` for years that are not complete.

## Method

- **To October 2026:** [VRCatalogue Open Data](https://huggingface.co/datasets/vrcatalogue/vrcatalogue-open-data), 3D and VRoid categories only. 99.99% of the items in the dataset carry the `VRChat` tag.
- **November and December 2026:** counted on Booth from the position where each month starts in the newest-first list of 3D items tagged VRChat.
- **Free assets:** the dataset stores the cheapest option of each item, so it counts a paid asset with a ¥0 extra as free. Booth's own ¥0 filter does not. Free totals were therefore counted on Booth for each half-year, for July to September 2026, and for each month from October 2026. Other months are the dataset's monthly pattern scaled to those totals. In a test using yearly totals only, the first half of each year came out within 2.5% of the real count; October 2026 came out 6% too high.
- **Prices:** quartiles of the cheapest option of each paid asset. November and December 2026 are samples of 427 and 642 paid assets.

## Limits

- Prices are the ones recorded in 2026, not launch prices.
- To October 2026, paid assets with a ¥0 option are missing from the price columns, so `priced_items` is lower than `released_paid`.
- Counts made on Booth leave out adult items (1–2%) and items removed since. For October 2026 Booth shows about 7% fewer items than the dataset.
- Early years are probably too low, because items deleted before the dataset was started in 2026 are likely missing.

## Credit and licence

The data is derived from **VRCatalogue Open Data** by VRCatalogue, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Changes: filtered to 3D categories, counted by month and combined with counts from Booth. If you reuse the CSV files, keep this credit.

Unofficial. Not affiliated with or endorsed by Booth, pixiv, VRChat or VRCatalogue.
