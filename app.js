'use strict';

const THEMES = {
  light: {bg: '#ffffff', ink: '#1a1a1a', soft: '#5c5c5c', grid: '#e7e7e7', axis: '#c2c2c2', blue: '#257de0', orange: '#f47230', aqua: '#00a383', band: '#257de02e', steps: ['#b5d4f4', '#6fabe6', '#257de0', '#0c447c'], kinds: ['#00a383', '#7fd6c2', '#c9ccd1', '#f47230']},
  dark: {bg: '#161616', ink: '#efefef', soft: '#a8a8a8', grid: '#303030', axis: '#4a4a4a', blue: '#4b9bf0', orange: '#ea6f30', aqua: '#00b092', band: '#4b9bf040', steps: ['#1f4c7d', '#2f74bd', '#6fabe6', '#c4dcf6'], kinds: ['#00b092', '#1d6b5c', '#55585e', '#ea6f30']}
};
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const SOURCE = 'Source: VRCatalogue Open Data (CC BY 4.0) to October 2026; Booth for November, December and the free/paid checks';
const PRICE_SOURCE = 'Source: VRCatalogue Open Data (CC BY 4.0) to October 2026; Booth for November and December';
const ALL = 'All categories';
const FREE_TITLE = 'About one in six new assets is free';
const KINDS_TITLE = 'About a third of free assets have an optional tip version';
const FONT = 'system-ui, "Segoe UI", sans-serif';
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
const count = n => Number(n).toLocaleString('en-US');
const yen = n => '¥' + count(Math.round(n));
const percent = n => Math.round(n) + '%';
const monthName = m => MONTHS[+m.slice(5) - 1] + ' ' + m.slice(0, 4);

function parseCsv(text) {
  const [head, ...lines] = text.trim().split(/\r?\n/).map(l => l.split(','));
  return lines.map(l => Object.fromEntries(head.map((h, i) => [h, l[i] === '' || l[i] === undefined ? null : isNaN(l[i]) || h === 'month' ? l[i] : Number(l[i])])));
}

/* Browsers block reading the CSV files when the page is opened straight from a folder. */
function loadLocalCopy() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'data/local-copy.js';
    script.onload = resolve;
    script.onerror = () => reject(new Error('local-copy.js is missing'));
    document.head.append(script);
  });
}

async function load(name) {
  if (window.LOCAL_DATA) return parseCsv(window.LOCAL_DATA[name]);
  const r = await fetch('data/' + name + '.csv');
  if (!r.ok) throw new Error(name + '.csv: ' + r.status);
  return parseCsv(await r.text());
}

/* Titles state the finding for all categories together; a single category gets a neutral title. */
function defineCharts(monthly, yearly, category) {
  const all = category === ALL, about = all ? '' : category + ': ';
  const rows = monthly.filter(r => r.category === category), priced = rows.filter(r => r.priced_items);
  const partial = r => r.month === '2026-12';
  const flag = r => partial(r) ? ' (to 28 Dec)' : '';
  const fromBooth = r => r.price_basis === 'booth_list';
  const byMonth = {name: 'Per month', label: r => monthName(r.month), key: 'month', partial};
  const releases = {...byMonth, rows, format: count, title: r => monthName(r.month) + flag(r)};
  // A share needs enough items to mean something: start once every later month has at least 20.
  const steady = rows.slice(rows.findLastIndex(r => r.released < 20) + 1);
  const moved = ['Clothing', 'Accessories', 'Textures'].includes(category) ? ' In early 2024 many sellers moved small items from Clothing to Accessories and Textures.' : '';
  const refiled = ['Clothing', 'Props', 'Characters', 'Worlds', 'Other'].includes(category) ? ' In autumn 2021 many items moved from Other to more specific categories.' : '';
  // How much lower Booth's own count for October 2026 is than the VRCatalogue dataset's (raw/october_check.csv).
  const gap = {[ALL]: 7, Textures: 10, Accessories: 10, Tools: 11, Characters: 7, Props: 6, Other: 4, Clothing: 2}[category];
  const step = 'Dashed line: from November 2026 the numbers come from Booth itself' + (gap ? ' and run about ' + gap + '% lower than before.' : '.');
  const counted = r => r.count_basis === 'booth_count';
  const total = {name: 'Total', color: 'blue', value: r => r.released_to_date};
  const charts = [
    {
      id: 'releases', title: all ? 'December 2026 is the busiest month so far' : about + 'assets released', sub: 'New 3D assets for VRChat on Booth',
      note: 'Hollow point: only 28 of December’s 31 days are counted. ' + step + (all ? ' In October 2026, 28 shops with 30 or more new items each made 22% of the total; in September it was 5 shops and 5%.' : ' One shop uploading many items can move a single month.' + refiled + moved), source: SOURCE,
      views: [
        {...releases, mark: counted, columns: ['month', 'category', 'released', 'count_basis'], series: [{name: 'Released', color: 'blue', value: r => r.released}]},
        {...releases, name: 'Running total', mark: counted, heading: all ? 'More than 220,000 assets released since May 2018' : '', columns: ['month', 'category', 'released_to_date', 'count_basis'], series: [total]}
      ]
    },
    {
      id: 'paid-free', title: all ? FREE_TITLE : about + 'free and paid', sub: 'New assets you can get for free, with or without an optional tip, and assets where all or part costs money',
      note: 'Estimated from full counts and random checks on Booth. ' + (all ? 'Only-free assets, counted the same way, went from 10.8% in October to 9.3% in November and 10.4% in December. The rest of the drop is in tip versions, which rest on small samples.' : category === 'Tools' ? 'Tools has few items in most months, so a month’s free share can be off by 6 points or more.' : 'For a single category, the free share of a month is usually within 2 to 4 points.') + ' Dashed line: from November 2026 the numbers come from Booth itself. Hollow points: counted to 28 December.', source: SOURCE,
      views: [
        {...releases, mark: counted, columns: ['month', 'category', 'paid_estimate', 'free_estimate', 'released', 'count_basis'], title: r => monthName(r.month) + flag(r) + ', estimate', series: [
          {name: 'Paid', color: 'orange', value: r => r.paid_estimate}, {name: 'Free', color: 'aqua', value: r => r.free_estimate, dash: [2, 3]}]},
        {...releases, name: 'Free share', rows: steady, mark: counted, format: percent, columns: ['month', 'category', 'free_estimate', 'released', 'count_basis'], title: r => monthName(r.month) + flag(r) + ', estimate', series: [
          {name: 'Free', color: 'aqua', value: r => 100 * r.free_estimate / r.released}]}
      ]
    },
    {
      id: 'price', title: all ? 'The middle price is still around ¥500' : about + 'typical price', sub: 'Price in yen of the cheapest paid option, by the month assets were released',
      note: 'The shaded area holds the middle half of prices. Dashed line: from November 2026 the prices come from Booth itself.' + (all ? '' : ' Months with few items jump around more.') + (category === 'Clothing' ? moved + ' That is why its price seems to rise.' : ''), source: PRICE_SOURCE,
      views: [{...byMonth, rows: priced, columns: ['month', 'category', 'price_p25_jpy', 'price_median_jpy', 'price_p75_jpy', 'priced_items', 'price_basis'], format: yen, title: r => monthName(r.month) + flag(r), range: true, mark: fromBooth, series: [
        {name: '25% cost this or less', end: '25% up to', value: r => r.price_p25_jpy, edge: true},
        {name: '25% cost this or more', end: '25% from', value: r => r.price_p75_jpy, edge: true},
        {name: 'Median', color: 'blue', value: r => r.price_median_jpy}
      ]}]
    },
    {
      id: 'price-bands', title: all ? 'A smaller share of assets costs ¥1,000 or more since mid-2024' : about + 'price bands', sub: 'Share of each month’s new paid assets by price of the cheapest paid option',
      note: 'Dashed line: from November 2026 the prices come from Booth itself.' + (all ? '' : ' Months with few items jump around more.'), source: PRICE_SOURCE,
      views: [{...byMonth, rows: priced, columns: ['month', 'category', 'under_500_pct', 'from_500_pct', 'from_1000_pct', 'from_2000_pct', 'priced_items', 'price_basis'], format: percent, title: r => monthName(r.month) + flag(r), stacked: true, palette: 'steps', mark: fromBooth, series: [
        {name: 'Under ¥500', value: r => r.under_500_pct},
        {name: '¥500–999', value: r => r.from_500_pct},
        {name: '¥1,000–1,999', value: r => r.from_1000_pct},
        {name: '¥2,000 or more', value: r => r.from_2000_pct}
      ]}]
    }
  ];
  if (all) charts.splice(2, 0, {
    id: 'kinds-of-free', title: KINDS_TITLE, sub: 'Share of each year’s new assets, all categories together',
    note: 'Estimated from full counts and random checks on Booth; the table has the margins of error. Partly free: a smaller version is ¥0, the full one costs money. 2018 starts in May, 2026 ends on 28 December.', source: SOURCE,
    views: [{name: 'Per year', rows: yearly, label: r => String(r.year), key: 'year', partial: () => false, format: percent, title: r => r.year + ', estimate', stacked: true, bars: true, palette: 'kinds',
      columns: ['year', 'released', 'only_free_pct', 'free_with_tip_pct', 'partly_free_pct', 'paid_pct', 'free_low_pct', 'free_high_pct', 'items_checked'], series: [
        {name: 'Only free', value: r => r.only_free_pct},
        {name: 'Free, optional tip', value: r => r.free_with_tip_pct},
        {name: 'Partly free', value: r => r.partly_free_pct},
        {name: 'Paid', value: r => r.paid_pct}
      ]}]
  });
  return charts;
}

function draw(canvas, view, theme, wide, extra = {}) {
  const T = THEMES[theme], rows = view.rows, last = rows.length - 1;
  const color = (s, i) => view.stacked ? T[view.palette][i] : T[s.color];
  const datasets = view.series.map((s, i) => {
    const data = rows.map(s.value);
    if (view.bars) return {label: s.name, data, backgroundColor: color(s, i), borderColor: T.bg, borderWidth: {top: i === view.series.length - 1 ? 0 : 2}, borderSkipped: false, maxBarThickness: 56};
    if (view.stacked) return {label: s.name, data, backgroundColor: color(s, i), borderColor: T.bg, borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 0, fill: i ? '-1' : 'origin'};
    if (s.edge) return {label: s.name, data, borderWidth: 0, pointRadius: 0, pointHoverRadius: 0, backgroundColor: T.band, fill: i === 1 ? 0 : false};
    const open = i => i === last && view.partial(rows[i]);
    return {
      label: s.name, data, borderColor: color(s, i), borderWidth: 2, borderDash: s.dash || [], borderJoinStyle: 'round', fill: false, clip: false,
      pointRadius: rows.map((_, i) => i === last ? 4 : view.dots ? 3 : 0), pointHoverRadius: 5, pointBorderWidth: 2, pointBorderColor: color(s, i),
      pointBackgroundColor: rows.map((_, i) => open(i) ? T.bg : color(s, i))
    };
  });
  const overlay = {
    id: 'overlay',
    beforeDatasetsDraw(c) {
      const active = c.tooltip && c.tooltip.getActiveElements();
      if (!active || !active.length || view.stacked) return;
      line(c, active[0].element.x, T.axis, []);
    },
    afterDatasetsDraw(c) {
      const g = c.ctx, a = c.chartArea;
      const first = view.mark ? rows.findIndex(view.mark) : -1;
      if (first > 0) line(c, (c.scales.x.getPixelForValue(first - 1) + c.scales.x.getPixelForValue(first)) / 2, T.ink, [4, 3]);
      if (view.stacked) {
        const active = c.tooltip && c.tooltip.getActiveElements();
        if (active && active.length && !view.bars) line(c, active[0].element.x, T.ink, []);
      }
      if (view.bars) {
        g.save();
        g.font = '600 13px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        view.series.forEach((s, i) => c.getDatasetMeta(i).data.forEach((bar, j) => {
          const v = s.value(rows[j]);
          if (v < 5 || bar.width < 30) return;
          g.fillStyle = i === 1 && theme === 'light' ? '#0b3a30' : i === 0 && theme === 'dark' ? '#06241d' : i === 3 ? '#2b1204' : i === 2 && theme === 'light' ? '#1a1a1a' : '#ffffff';
          g.fillText(percent(v), bar.x, (bar.y + bar.base) / 2);
        }));
        g.restore();
      }
      if (!wide) return;
      g.save();
      g.font = '500 13px ' + FONT; g.textBaseline = 'middle'; g.fillStyle = T.ink;
      let sum = 0;
      if (view.bars) return g.restore();
      view.series.forEach((s, i) => {
        const v = s.value(rows[last]);
        const y = view.stacked ? c.scales.y.getPixelForValue(sum + v / 2) : c.scales.y.getPixelForValue(v);
        sum += v;
        g.fillText((view.series.length > 1 ? (s.end || s.name) + ' ' : '') + view.format(v), a.right + 11, y);
      });
      g.restore();
    }
  };
  const tick = view.key === 'year' ? (_, i) => wide || view.bars || i % 2 === 0 ? (wide ? String(rows[i].year) : String(rows[i].year).replace(/20(\d\d)/g, '$1').replace(/^/, '’')) : null
    : (_, i) => rows[i].month.endsWith('-01') && (wide || +rows[i].month.slice(0, 4) % 2 === 0) ? rows[i].month.slice(0, 4) : null;
  const font = {family: FONT, size: 13};
  return new Chart(canvas, {
    type: view.bars ? 'bar' : 'line',
    data: {labels: rows.map(view.label), datasets},
    plugins: [overlay],
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, ...extra,
      layout: {padding: {top: 10, right: wide && !view.bars ? (view.stacked ? 166 : view.range ? 136 : 100) : 10}},
      interaction: {mode: 'index', intersect: false},
      plugins: {
        legend: {display: false},
        tooltip: {
          titleFont: font, bodyFont: font, padding: 10, displayColors: view.series.length > 1 && !view.range, itemSort: (a, b) => view.stacked || view.range ? b.parsed.y - a.parsed.y : 0,
          callbacks: {
            title: items => view.title(rows[items[0].dataIndex]),
            label: i => ' ' + i.dataset.label + ': ' + view.format(i.raw),
            labelColor: i => ({borderColor: color(view.series[i.datasetIndex], i.datasetIndex), backgroundColor: color(view.series[i.datasetIndex], i.datasetIndex)})
          }
        }
      },
      scales: {
        x: {stacked: !!view.bars, grid: {display: false}, border: {color: T.axis}, ticks: {autoSkip: false, maxRotation: 0, color: T.soft, font, callback: tick}},
        y: {stacked: !!view.stacked, max: view.stacked ? 100 : undefined, beginAtZero: true, border: {display: false}, grid: {color: T.grid}, ticks: {maxTicksLimit: 7, color: T.soft, font, callback: view.format}}
      }
    }
  });
}

function line(c, x, color, dash) {
  const g = c.ctx;
  g.save(); g.strokeStyle = color; g.lineWidth = 1; g.setLineDash(dash);
  g.beginPath(); g.moveTo(x, c.chartArea.top); g.lineTo(x, c.chartArea.bottom); g.stroke(); g.restore();
}

function save(href, name) {
  const a = document.createElement('a');
  a.href = href; a.download = name; document.body.append(a); a.click(); a.remove();
}

function saveCsv(chart, view) {
  const text = [view.columns.join(','), ...view.rows.map(r => view.columns.map(c => r[c] ?? '').join(','))].join('\n') + '\n';
  const url = URL.createObjectURL(new Blob([text], {type: 'text/csv'}));
  save(url, fileName(chart, view) + '.csv');
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const slug = text => text.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
const fileName = (chart, view) => 'booth-vrchat-' + chart.id + (chart.category === ALL ? '' : '-' + slug(chart.category)) + (chart.views.length > 1 ? '-' + slug(view.name) : '');

/* Always exported on white, at twice the size, with title and source. */
function renderPng(chart, view) {
  const W = 1000, T = THEMES.light, box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-9999px;top:0;width:936px;height:400px';
  const canvas = document.createElement('canvas');
  box.append(canvas); document.body.append(box);
  const c = draw(canvas, view, 'light', true, {responsive: false, devicePixelRatio: 2});
  c.resize(936, 400);
  const out = document.createElement('canvas'), g = out.getContext('2d');
  g.font = '12px ' + FONT;
  const lines = [''];
  for (const word of chart.note.split(' ')) {
    const longer = (lines.at(-1) + ' ' + word).trim();
    if (g.measureText(longer).width <= 936) lines[lines.length - 1] = longer; else lines.push(word);
  }
  const H = 542 + 18 * lines.length;
  out.width = W * 2; out.height = H * 2;
  g.scale(2, 2); g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = T.ink; g.font = '600 22px ' + FONT; g.fillText(view.heading || chart.title, 32, 46);
  g.fillStyle = T.soft; g.font = '14px ' + FONT; g.fillText(chart.sub + (chart.views.length > 1 ? ', ' + view.name.toLowerCase() : ''), 32, 70);
  g.drawImage(canvas, 32, 88, 936, 400);
  g.font = '12px ' + FONT; [...lines, chart.source].forEach((t, i) => g.fillText(t, 32, 516 + 18 * i));
  c.destroy(); box.remove();
  return out.toDataURL('image/png');
}

function el(tag, props = {}, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

function legend(view) {
  const T = THEMES[darkQuery.matches ? 'dark' : 'light'];
  if (view.series.length < 2) return [];
  const mark = (bg, h) => { const m = el('i'); m.style.cssText = `width:20px;height:${h}px;border-radius:2px;background:${bg}`; return m; };
  if (view.range) return [el('span', {}, mark(T.blue, 2), 'Median (middle price)'), el('span', {}, mark(T.band, 12), 'Middle half of prices')];
  return view.series.map((s, i) => el('span', {}, view.stacked ? mark(T[view.palette][i], 12) : mark(s.dash ? `repeating-linear-gradient(90deg,${T[s.color]} 0 3px,transparent 3px 6px)` : T[s.color], 2), s.name));
}

function mount(chart, start) {
  let view = chart.views[start] || chart.views[0], live = null, wide = null;
  const canvas = el('canvas'), plot = el('div', {className: 'plot'}, canvas), keys = el('div', {className: 'legend'}), table = el('div', {className: 'scroll', tabIndex: 0});
  canvas.setAttribute('role', 'img');
  table.setAttribute('role', 'region'); table.setAttribute('aria-label', 'Data table: ' + chart.title);
  const switches = chart.views.length > 1 ? chart.views.map(v => el('button', {type: 'button', textContent: v.name, onclick: () => { view = v; chosen[chart.id] = chart.views.indexOf(v); render(); }})) : [];
  const heading = el('h2'), details = el('details', {}, el('summary', {textContent: 'Show the data as a table'}), table);
  const section = el('section', {id: chart.id},
    heading, el('p', {className: 'sub', textContent: chart.sub}),
    el('div', {className: 'bar'}, el('div', {className: 'group'}, ...switches), el('div', {className: 'group'},
      el('button', {type: 'button', textContent: 'Download CSV', onclick: () => saveCsv(chart, view)}),
      el('button', {type: 'button', textContent: 'Save as PNG', onclick: () => save(renderPng(chart, view), fileName(chart, view) + '.png')}))),
    keys, plot, el('p', {className: 'note', textContent: chart.note}), details);
  document.getElementById('charts').append(section);

  function render() {
    wide = plot.clientWidth > 620;
    if (live) live.destroy();
    live = draw(canvas, view, darkQuery.matches ? 'dark' : 'light', wide);
    switches.forEach((b, i) => b.setAttribute('aria-pressed', chart.views[i] === view));
    keys.replaceChildren(...legend(view));
    heading.textContent = view.heading || chart.title;
    const first = view.rows[0], last = view.rows.at(-1);
    const read = r => view.title(r) + ': ' + view.series.map(s => s.name + ' ' + view.format(s.value(r))).join(', ');
    canvas.setAttribute('aria-label', chart.sub + '. ' + read(first) + '. ' + read(last) + '. Every value is in the table below.');
    const head = el('tr', {}, ...view.columns.map(c => el('th', {scope: 'col', textContent: c.replace(/_/g, ' ')})));
    const body = view.rows.toReversed().map(r => el('tr', {}, ...view.columns.map(c => el('td', {textContent: r[c] === null ? '' : typeof r[c] === 'number' && c !== 'year' ? count(r[c]) : String(r[c]).replace(/_/g, ' ')}))));
    table.replaceChildren(el('table', {}, el('thead', {}, head), el('tbody', {}, ...body)));
  }
  render();
  const observer = new ResizeObserver(() => { if (plot.clientWidth > 620 !== wide) render(); });
  observer.observe(plot);
  darkQuery.addEventListener('change', render);
  return () => { observer.disconnect(); darkQuery.removeEventListener('change', render); live.destroy(); };
}

function facts(rows, category) {
  const m = rows.at(-1), year = rows.filter(r => r.month.startsWith('2026')), sum = k => year.reduce((s, r) => s + r[k], 0);
  const items = [['Known releases since May 2018', count(m.released_to_date)], ['Released in Dec 2026, to the 28th', count(m.released)], ['Free in 2026 (estimate)', percent(100 * sum('free_estimate') / sum('released'))], ['Median paid price, Dec 2026', yen(m.price_median_jpy)]];
  document.getElementById('facts').replaceChildren(...items.map(([k, v]) => el('div', {}, el('dt', {textContent: k}), el('dd', {textContent: v}))));
}

const chosen = {};
let unmount = [];

function show(monthly, yearly, category) {
  unmount.forEach(f => f());
  document.getElementById('charts').replaceChildren();
  facts(monthly.filter(r => r.category === category), category);
  unmount = defineCharts(monthly, yearly, category).map(c => mount({...c, category}, chosen[c.id] || 0));
}

function setUpFilter(monthly, yearly) {
  const names = [...new Set(monthly.map(r => r.category))], select = document.getElementById('category');
  select.append(...names.map(n => el('option', {value: slug(n), textContent: n})));
  const find = id => names.find(n => slug(n) === id) || ALL;
  const apply = category => { select.value = slug(category); show(monthly, yearly, category); };
  select.onchange = () => {
    const category = find(select.value);
    history.replaceState(null, '', category === ALL ? location.pathname + location.search : '#' + slug(category));
    apply(category);
  };
  addEventListener('hashchange', () => {
    const id = location.hash.slice(1);
    if (!id || names.some(n => slug(n) === id)) apply(find(id)); // other links, such as #raw, keep the category
  });
  document.getElementById('filter').hidden = false;
  apply(find(location.hash.slice(1)));
}

(location.protocol === 'file:' ? loadLocalCopy() : Promise.resolve()).then(() => Promise.all([load('monthly'), load('yearly')])).then(([monthly, yearly]) => {
  setUpFilter(monthly, yearly);
}).catch(error => {
  const box = document.getElementById('error');
  box.hidden = false;
  box.textContent = 'The charts could not be loaded. The data files can still be downloaded above.';
  console.error(error);
});
