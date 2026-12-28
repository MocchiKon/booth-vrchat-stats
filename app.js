'use strict';

const THEMES = {
  light: {bg: '#ffffff', ink: '#1a1a1a', soft: '#5c5c5c', grid: '#e7e7e7', axis: '#c2c2c2', blue: '#257de0', orange: '#f47230', aqua: '#00a383', band: '#257de02e', steps: ['#b5d4f4', '#6fabe6', '#257de0', '#0c447c']},
  dark: {bg: '#161616', ink: '#efefef', soft: '#a8a8a8', grid: '#303030', axis: '#4a4a4a', blue: '#4b9bf0', orange: '#ea6f30', aqua: '#00b092', band: '#4b9bf040', steps: ['#1f4c7d', '#2f74bd', '#6fabe6', '#c4dcf6']}
};
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const SOURCE = 'Source: VRCatalogue Open Data (CC BY 4.0) to October 2026; Booth for November, December and free counts';
const SAMPLE_SOURCE = 'Source: VRCatalogue Open Data (CC BY 4.0) to October 2026; Booth samples for November and December';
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

/* Each view: rows, columns for the table and CSV, series, and how to label them. */
function defineCharts(monthly, yearly) {
  const priced = monthly.filter(r => r.priced_items);
  const share = (r, k) => 100 * r[k] / r.priced_items;
  const flag = r => r.all_basis.endsWith('dec') ? ' (to 28 Dec)' : '';
  const byMonth = {label: r => monthName(r.month), key: 'month', partial: r => r.all_basis.endsWith('dec')};
  const byYear = {label: r => String(r.year), key: 'year', partial: r => /^to /.test(r.coverage || '')};
  const paidFree = [
    {name: 'Paid', color: 'orange', value: r => r.released_paid},
    {name: 'Free', color: 'aqua', value: r => r.released_free, dash: [2, 3]}
  ];
  return [
    {
      id: 'releases', title: 'December 2026 is the busiest month so far', sub: '3D assets for VRChat released on Booth',
      note: 'Hollow point: the month is not finished (counted to 28 December).', source: SOURCE,
      views: [
        {name: 'Per month', ...byMonth, rows: monthly, columns: ['month', 'released_all', 'all_basis'], format: count, title: r => monthName(r.month) + flag(r), series: [{name: 'Released', color: 'blue', value: r => r.released_all}]},
        {name: 'Running total', ...byMonth, rows: monthly, columns: ['month', 'released_to_date', 'all_basis'], format: count, title: r => monthName(r.month) + flag(r), series: [{name: 'Total', color: 'blue', value: r => r.released_to_date}]}
      ]
    },
    {
      id: 'paid-free', title: 'About one in ten new assets is free', sub: 'Paid and free 3D assets for VRChat released on Booth',
      note: 'Free counts for single months before October 2026 are estimates. 2018 starts in May. Hollow points: counted to 28 December.', source: SOURCE,
      views: [
        {name: 'Per month', ...byMonth, rows: monthly, columns: ['month', 'released_paid', 'released_free', 'free_basis'], format: count, title: r => monthName(r.month) + flag(r) + (r.free_basis === 'estimate' ? ' (free: estimate)' : ''), series: paidFree},
        {name: 'Per year', ...byYear, rows: yearly, columns: ['year', 'released_paid', 'released_free', 'free_share_pct', 'coverage'], format: count, title: r => r.year + (r.coverage ? ' (' + r.coverage + ')' : ''), series: paidFree, dots: true}
      ]
    },
    {
      id: 'price', title: 'The typical price has stayed at ¥500', sub: 'Price in yen of paid assets, by the month they were released',
      note: 'The shaded area holds the middle half of prices. November and December 2026 are samples.', source: SAMPLE_SOURCE,
      views: [{name: 'Per month', ...byMonth, rows: priced, columns: ['month', 'price_p25_jpy', 'price_median_jpy', 'price_p75_jpy', 'priced_items', 'price_basis'], format: yen, title: r => monthName(r.month) + (r.price_basis === 'booth_sample' ? ' (sample)' : ''), range: true, series: [
        {name: '25% cost less than', end: '25% below', value: r => r.price_p25_jpy, edge: true},
        {name: '25% cost more than', end: '25% above', value: r => r.price_p75_jpy, edge: true},
        {name: 'Median', color: 'blue', value: r => r.price_median_jpy}
      ]}]
    },
    {
      id: 'price-bands', title: 'Cheaper assets took a bigger share from mid-2024', sub: 'Share of each month’s new paid assets by price',
      note: 'Right of the dashed line, November and December 2026 are samples and can be off by several points.', source: SAMPLE_SOURCE,
      views: [{name: 'Per month', ...byMonth, rows: priced, columns: ['month', 'priced_under_500', 'priced_500_999', 'priced_1000_1999', 'priced_2000_plus', 'priced_items', 'price_basis'], format: percent, title: r => monthName(r.month) + (r.price_basis === 'booth_sample' ? ' (sample)' : ''), stacked: true, series: [
        {name: 'Under ¥500', value: r => share(r, 'priced_under_500')},
        {name: '¥500–999', value: r => share(r, 'priced_500_999')},
        {name: '¥1,000–1,999', value: r => share(r, 'priced_1000_1999')},
        {name: '¥2,000 or more', value: r => share(r, 'priced_2000_plus')}
      ]}]
    }
  ];
}

function draw(canvas, view, theme, wide, extra = {}) {
  const T = THEMES[theme], rows = view.rows, last = rows.length - 1;
  const color = (s, i) => view.stacked ? T.steps[i] : T[s.color];
  const datasets = view.series.map((s, i) => {
    const data = rows.map(s.value);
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
      if (view.stacked) {
        const active = c.tooltip && c.tooltip.getActiveElements();
        if (active && active.length) line(c, active[0].element.x, T.ink, []);
        const first = rows.findIndex(r => r.price_basis === 'booth_sample');
        if (first > 0) line(c, (c.scales.x.getPixelForValue(first - 1) + c.scales.x.getPixelForValue(first)) / 2, T.ink, [4, 3]);
      }
      if (!wide) return;
      g.save();
      g.font = '500 13px ' + FONT; g.textBaseline = 'middle'; g.fillStyle = T.ink;
      let sum = 0;
      view.series.forEach((s, i) => {
        const v = s.value(rows[last]);
        const y = view.stacked ? c.scales.y.getPixelForValue(sum + v / 2) : c.scales.y.getPixelForValue(v);
        sum += v;
        g.fillText((view.series.length > 1 ? (s.end || s.name) + ' ' : '') + view.format(v), a.right + 11, y);
      });
      g.restore();
    }
  };
  const tick = view.key === 'year' ? (_, i) => wide || i % 2 === 0 ? String(rows[i].year) : null
    : (_, i) => rows[i].month.endsWith('-01') && (wide || +rows[i].month.slice(0, 4) % 2 === 0) ? rows[i].month.slice(0, 4) : null;
  const font = {family: FONT, size: 13};
  return new Chart(canvas, {
    type: 'line',
    data: {labels: rows.map(view.label), datasets},
    plugins: [overlay],
    options: {
      responsive: true, maintainAspectRatio: false, animation: false, ...extra,
      layout: {padding: {top: 10, right: wide ? (view.stacked ? 158 : view.range ? 136 : 100) : 10}},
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
        x: {grid: {display: false}, border: {color: T.axis}, ticks: {autoSkip: false, maxRotation: 0, color: T.soft, font, callback: tick}},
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

const fileName = (chart, view) => 'booth-vrchat-' + chart.id + (chart.views.length > 1 ? '-' + view.name.toLowerCase().replace(/ /g, '-') : '');

/* Always exported on white, at twice the size, with title and source. */
function renderPng(chart, view) {
  const W = 1000, H = 560, T = THEMES.light, box = document.createElement('div');
  box.style.cssText = 'position:absolute;left:-9999px;top:0;width:936px;height:400px';
  const canvas = document.createElement('canvas');
  box.append(canvas); document.body.append(box);
  const c = draw(canvas, view, 'light', true, {responsive: false, devicePixelRatio: 2});
  c.resize(936, 400);
  const out = document.createElement('canvas');
  out.width = W * 2; out.height = H * 2;
  const g = out.getContext('2d');
  g.scale(2, 2); g.fillStyle = T.bg; g.fillRect(0, 0, W, H);
  g.fillStyle = T.ink; g.font = '600 22px ' + FONT; g.fillText(chart.title, 32, 46);
  g.fillStyle = T.soft; g.font = '14px ' + FONT; g.fillText(chart.sub + (chart.views.length > 1 ? ', ' + view.name.toLowerCase() : ''), 32, 70);
  g.drawImage(canvas, 32, 88, 936, 400);
  g.font = '12px ' + FONT; g.fillText(chart.note, 32, 516); g.fillText(chart.source, 32, 536);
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
  return view.series.map((s, i) => el('span', {}, view.stacked ? mark(T.steps[i], 12) : mark(s.dash ? `repeating-linear-gradient(90deg,${T[s.color]} 0 3px,transparent 3px 6px)` : T[s.color], 2), s.name));
}

function mount(chart) {
  let view = chart.views[0], live = null, wide = null;
  const canvas = el('canvas'), plot = el('div', {className: 'plot'}, canvas), keys = el('div', {className: 'legend'}), table = el('div', {className: 'scroll', tabIndex: 0});
  canvas.setAttribute('role', 'img');
  table.setAttribute('role', 'region'); table.setAttribute('aria-label', 'Data table: ' + chart.title);
  const switches = chart.views.length > 1 ? chart.views.map(v => el('button', {type: 'button', textContent: v.name, onclick: () => { view = v; render(); }})) : [];
  const details = el('details', {}, el('summary', {textContent: 'Show the data as a table'}), table);
  const section = el('section', {id: chart.id},
    el('h2', {textContent: chart.title}), el('p', {className: 'sub', textContent: chart.sub}),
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
    const first = view.rows[0], last = view.rows.at(-1);
    const read = r => view.title(r) + ': ' + view.series.map(s => s.name + ' ' + view.format(s.value(r))).join(', ');
    canvas.setAttribute('aria-label', chart.sub + '. ' + read(first) + '. ' + read(last) + '. Every value is in the table below.');
    const head = el('tr', {}, ...view.columns.map(c => el('th', {scope: 'col', textContent: c.replace(/_/g, ' ')})));
    const body = view.rows.toReversed().map(r => el('tr', {}, ...view.columns.map(c => el('td', {textContent: r[c] === null ? '' : typeof r[c] === 'number' && c !== 'year' ? count(r[c]) : String(r[c]).replace(/_/g, ' ')}))));
    table.replaceChildren(el('table', {}, el('thead', {}, head), el('tbody', {}, ...body)));
  }
  render();
  new ResizeObserver(() => { if (plot.clientWidth > 620 !== wide) render(); }).observe(plot);
  darkQuery.addEventListener('change', render);
}

function facts(monthly, yearly) {
  const m = monthly.at(-1), y = yearly.at(-1);
  const items = [['Assets released since May 2018', count(m.released_to_date)], ['Released in ' + monthName(m.month) + ', to the 28th', count(m.released_all)], ['Free in ' + y.year, percent(y.free_share_pct)], ['Median price, ' + monthName(m.month), yen(m.price_median_jpy)]];
  document.getElementById('facts').append(...items.map(([k, v]) => el('div', {}, el('dt', {textContent: k}), el('dd', {textContent: v}))));
}

(location.protocol === 'file:' ? loadLocalCopy() : Promise.resolve()).then(() => Promise.all([load('monthly'), load('yearly')])).then(([monthly, yearly]) => {
  facts(monthly, yearly);
  defineCharts(monthly, yearly).forEach(mount);
}).catch(error => {
  const box = document.getElementById('error');
  box.hidden = false;
  box.textContent = 'The charts could not be loaded. The data files can still be downloaded above.';
  console.error(error);
});
