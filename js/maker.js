// メーカー管理画面：配布・利用・おすそわけの集計（ベースラインのデモ値 ＋ この端末での操作）
import { PRODUCTS, TYPES, makerBaseline, dayKey } from './data.js';
import { S, fmt, timeLabel, dateLabel } from './store.js';
import { $$, esc, icon, tile } from './ui.js';

let focus = 'all';
const base = makerBaseline();
const TYPE_RATE = { recommend: 46, share: 41, repeat: 34, mileage: 27, trial: 21, switch: 16, comeback: 12, set: 9 };

function series() {
  const keys = focus === 'all' ? Object.keys(PRODUCTS) : [focus];
  const days = base.map(d => {
    const r = { day: d.day, issued: 0, shared: 0, recommended: 0, direct: 0, via: 0, fresh: 0, local: 0 };
    keys.forEach(k => { for (const f of ['issued', 'shared', 'recommended', 'direct', 'via', 'fresh']) r[f] += d.by[k][f]; });
    return r;
  });
  const byDay = new Map(days.map(d => [d.day, d]));
  for (const e of S().events) {
    if (focus !== 'all' && e.key !== focus) continue;
    const d = byDay.get(dayKey(new Date(e.ts)));
    if (!d) continue;
    if (e.kind === 'issue') d.issued++;
    if (e.kind === 'share') d.shared++;
    if (e.kind === 'recommend') d.recommended++;
    if (e.kind === 'redeem') { (e.via === 'share' || e.via === 'recommend') ? d.via++ : d.direct++; if (e.fresh) d.fresh++; }
    if (e.kind !== 'receipt') d.local++;
  }
  return days;
}

function chart(days) {
  const W = 340, H = 150, pad = 18, bw = (W - 8) / days.length;
  const max = Math.max(...days.map(d => d.direct + d.via)) * 1.12;
  const y = v => H - pad - (v / max) * (H - pad - 8);
  const bars = days.map((d, i) => {
    const x = 4 + i * bw + bw * 0.18, w = bw * 0.64;
    const y1 = y(d.direct), y2 = y(d.direct + d.via);
    return `<rect x="${x}" y="${y1}" width="${w}" height="${H - pad - y1}" class="b-direct"/><rect x="${x}" y="${y2}" width="${w}" height="${y1 - y2}" class="b-via"/>${d.local ? `<circle cx="${x + w / 2}" cy="${y2 - 6}" r="2.6" class="b-dot"/>` : ''}`;
  }).join('');
  const labels = days.map((d, i) => (i % 3 === 1 || i === days.length - 1) ? `<text x="${4 + i * bw + bw / 2}" y="${H - 3}" text-anchor="middle">${i === days.length - 1 ? '今日' : dateLabel(d.day)}</text>` : '').join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="直近14日のクーポン利用数">${bars}<line x1="0" x2="${W}" y1="${H - pad}" y2="${H - pad}" class="axis"/>${labels}</svg>`;
}

export function maker() {
  const days = series();
  const sum = f => days.reduce((a, d) => a + d[f], 0);
  const issued = sum('issued'), shared = sum('shared') + sum('recommended'), direct = sum('direct'), via = sum('via'), fresh = sum('fresh');
  const used = direct + via;
  const pct = (a, b) => b ? (a / b * 100).toFixed(1) : '0.0';
  const kpis = [
    ['配布', fmt(issued), '枚'],
    ['利用', fmt(used), '枚'],
    ['利用率', pct(used, issued), '%'],
    ['おすそわけ・おすすめ', fmt(shared), '件'],
    ['友だち経由の利用', pct(via, used), '%'],
    ['新規購入者', pct(fresh, used), '%'],
  ];
  const prodRows = Object.entries(PRODUCTS).map(([k, p]) => {
    const t = base.reduce((a, d) => { const b = d.by[k]; a.i += b.issued; a.u += b.direct + b.via; a.v += b.via; return a; }, { i: 0, u: 0, v: 0 });
    return { k, p, ...t };
  });
  const local = S().events.filter(e => e.kind !== 'receipt' && (focus === 'all' || e.key === focus)).slice(-8).reverse();
  const kindText = e => ({
    issue: 'クーポン配布', share: e.to === 'link' ? 'リンクでおすそわけ' : 'おすそわけ', recommend: 'おすすめ',
    redeem: `利用 ${e.via === 'share' ? '（おすそわけ経由）' : e.via === 'recommend' ? '（おすすめ経由）' : ''}`,
  }[e.kind] || e.kind);
  const html = `
  <header class="bar"><a class="round flat" href="#/me" aria-label="戻る">${icon('back')}</a><h1 class="bar-t">メーカー管理画面</h1><span style="width:40px"></span></header>
  <section class="mk-head">
    <span class="label">サンプルメーカー株式会社</span>
    <h2>直近14日の実績</h2>
    <p class="muted small">デモデータに、このスマホでの操作をリアルタイムに加えています。</p>
  </section>
  <div class="chips mk-chips">
    <button class="chip ${focus === 'all' ? 'on' : ''}" data-f="all">全商品</button>
    ${Object.entries(PRODUCTS).map(([k, p]) => `<button class="chip ${focus === k ? 'on' : ''}" data-f="${k}">${esc(p.name)}</button>`).join('')}
  </div>
  <section class="kpis">${kpis.map(([l, v, u]) => `<div><span class="label">${l}</span><b>${v}<small>${u}</small></b></div>`).join('')}</section>
  <section class="sec card">
    <div class="sec-head"><h2 class="h2">日別の利用数</h2><span class="legend"><i class="lg-direct"></i>直接<i class="lg-via"></i>友だち経由</span></div>
    ${chart(days)}
    ${days.some(d => d.local) ? '<p class="muted small"><i class="dotmark"></i>この端末での操作がある日</p>' : ''}
  </section>
  <section class="sec card">
    <h2 class="h2">配布から利用まで</h2>
    <div class="funnel">
      ${[['配布', issued], ['おすそわけ・おすすめ', shared], ['友だち経由の利用', via]].map(([l, v]) => `<div><span>${l}</span><div class="fbar"><i style="width:${Math.max(2, v / issued * 100)}%"></i></div><b>${fmt(v)}</b></div>`).join('')}
    </div>
    <p class="muted small">受け渡されたクーポンのうち ${pct(via, shared)}% が購入につながりました。</p>
  </section>
  <section class="sec card">
    <h2 class="h2">クーポン種類別の利用率</h2>
    <div class="hbars">${Object.entries(TYPE_RATE).map(([k, v]) => `<div class="${k === 'share' || k === 'recommend' ? 'hl' : ''}"><span>${TYPES[k].label}</span><div class="fbar"><i style="width:${v * 2}%"></i></div><b>${v}%</b></div>`).join('')}</div>
  </section>
  ${focus === 'all' ? `<section class="sec card">
    <h2 class="h2">商品別</h2>
    <div class="ptable"><div class="pt-h"><span>商品</span><span>配布</span><span>利用率</span><span>経由</span></div>
    ${prodRows.map(r => `<div>${tile(r.k, 'xxs')}<span class="pn">${esc(r.p.name)}</span><span>${fmt(r.i)}</span><span>${pct(r.u, r.i)}%</span><span>${pct(r.v, r.u)}%</span></div>`).join('')}</div>
  </section>` : ''}
  <section class="sec card">
    <h2 class="h2">この端末での最新の動き</h2>
    ${local.length ? `<ol class="feed">${local.map(e => `<li><time>${timeLabel(e.ts)}</time><span>${esc(PRODUCTS[e.key]?.name || '')}</span><em>${kindText(e)}${e.pt ? ` ・ ${e.pt}pt` : ''}</em></li>`).join('')}</ol>`
      : '<p class="muted small">まだ操作はありません。レシートの登録やおすそわけをすると、ここに表示されます。</p>'}
  </section>`;
  return {
    html, tab: null, cls: 'no-tab maker',
    mount(root) { $$('[data-f]', root).forEach(b => (b.onclick = () => { focus = b.dataset.f; window.dispatchEvent(new Event('tb:render')); })); },
  };
}
