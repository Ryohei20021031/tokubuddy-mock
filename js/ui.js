// 画面部品：アイコン・商品タイル・アバター・トースト・ボトムシート
import { PRODUCTS, USERS, TYPES, TAGS } from './data.js';
import { fmt, typeKey, today, dateLabel } from './store.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const P = {
  home: '<path d="M3.5 10.2 12 3.5l8.5 6.7V20a.5.5 0 0 1-.5.5h-5.2v-6.2H9.2v6.2H4a.5.5 0 0 1-.5-.5Z"/>',
  homeOn: '<path d="M3.5 10.2 12 3.5l8.5 6.7V20a.5.5 0 0 1-.5.5h-5.2v-6.2H9.2v6.2H4a.5.5 0 0 1-.5-.5Z" fill="currentColor"/>',
  receipt: '<path d="M5.5 3h13v18l-2.2-1.4L14.2 21 12 19.6 9.8 21l-2.1-1.4L5.5 21Z"/><path d="M9 8h6M9 11.5h6M9 15h3.5"/>',
  receiptOn: '<path d="M5.5 3h13v18l-2.2-1.4L14.2 21 12 19.6 9.8 21l-2.1-1.4L5.5 21Z" fill="currentColor"/><path d="M9 8h6M9 11.5h6M9 15h3.5" stroke="#fff"/>',
  gift: '<path d="M4 11h16v9.5H4zM3 7.5h18V11H3zM12 7.5v13"/><path d="M12 7.5C10.5 4 7 3.6 6.7 5.6 6.4 7.4 9.6 7.5 12 7.5Zm0 0c1.5-3.5 5-3.9 5.3-1.9.3 1.8-2.9 1.9-5.3 1.9Z"/>',
  giftOn: '<path d="M4 11h16v9.5H4zM3 7.5h18V11H3z" fill="currentColor"/><path d="M12 7.5v13" stroke="#fff"/><path d="M12 7.5C10.5 4 7 3.6 6.7 5.6 6.4 7.4 9.6 7.5 12 7.5Zm0 0c1.5-3.5 5-3.9 5.3-1.9.3 1.8-2.9 1.9-5.3 1.9Z"/>',
  user: '<circle cx="12" cy="8.2" r="4"/><path d="M4 20.5c.8-4.2 4-6.3 8-6.3s7.2 2.1 8 6.3"/>',
  userOn: '<circle cx="12" cy="8.2" r="4" fill="currentColor"/><path d="M4 20.5c.8-4.2 4-6.3 8-6.3s7.2 2.1 8 6.3Z" fill="currentColor"/>',
  camera: '<path d="M3 8.5A1.5 1.5 0 0 1 4.5 7h2.8L9 4.5h6L16.7 7h2.8A1.5 1.5 0 0 1 21 8.5V18a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18Z"/><circle cx="12" cy="13" r="3.6"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chev: '<path d="m9.5 6 6 6-6 6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.6l-1.2 1.2"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1.2-1.2"/>',
  image: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/><circle cx="9" cy="9" r="1.6"/><path d="m4 17 4.5-4.5 4 4 2.5-2.5 5 5"/>',
  bolt: '<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6Z"/>',
  chart: '<path d="M4 20V4M4 20h16"/><path d="M8.5 16v-4.5M13 16V8M17.5 16v-6"/>',
  download: '<path d="M12 4v11M7 10.5l5 5 5-5M4.5 20h15"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4.5V9H9"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5M12 7.6v.4"/>',
  share: '<path d="M12 3.5v12M7.5 8 12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="1.5"/><path d="M15.5 8.5v-3A1.5 1.5 0 0 0 14 4H5.5A1.5 1.5 0 0 0 4 5.5V14a1.5 1.5 0 0 0 1.5 1.5h3"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.2"/><path d="M10.5 18.5h3"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
  bell: '<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15Z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  help: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6M12 16.8v.2"/>',
  sort: '<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>',
};
export const icon = (k, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[k] || ''}</svg>`;

const FACE = {
  A: { bg: '#d9eadf', shirt: '#2e6b57', hair: '#4a2f24', hairD: 'M13 28Q11.5 8 24 8.5 36.5 8 35 28h-2.6Q33 16 24 15.6 15 16 15.6 28Z' },
  B: { bg: '#f6dcd3', shirt: '#c8553d', hair: '#5a3426', hairD: 'M12 36Q10 8 24 8T36 36h-3Q34 18 27.5 15.2 22 19.5 15 19.5q-.8 7 0 16.5Z' },
  C: { bg: '#dbe4f2', shirt: '#3d6aa8', hair: '#2f2b28', hairD: 'M14 20Q14 8.5 24 8.5T34 20q-3-6.4-10-6.2-7-.2-10 6.2Z', glasses: true },
};
export function avatar(u, size = 36) {
  const f = FACE[u];
  if (!f) return `<span class="av av-maker" style="--s:${size}px">${mascot('smile', size * 0.8)}</span>`;
  return `<span class="av" style="--s:${size}px" aria-hidden="true"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="${f.bg}"/>
    <path d="M7 50Q7 34.5 24 34.5T41 50Z" fill="${f.shirt}"/><rect x="21" y="28" width="6" height="7.5" rx="3" fill="#efc6a4"/>
    <ellipse cx="24" cy="21.5" rx="9.6" ry="10.6" fill="#f7d8bd"/><path d="${f.hairD}" fill="${f.hair}"/>
    <circle cx="20.4" cy="22.6" r="1.25" fill="#3a2a22"/><circle cx="27.6" cy="22.6" r="1.25" fill="#3a2a22"/>
    <path d="M21.8 27q2.2 1.8 4.4 0" stroke="#b0573f" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    ${f.glasses ? '<g fill="none" stroke="#2f2b28" stroke-width="1.1"><circle cx="20.4" cy="22.4" r="3.3"/><circle cx="27.6" cy="22.4" r="3.3"/><path d="M23.7 22.4h.6"/></g>' : ''}</svg></span>`;
}
export const nameOf = (u, c) => USERS[u]?.name || c?.fromName || 'お友だち';

// マスコット「バディ」：ロゴのクーポン券に顔をつけたもの
export function mascot(mood = 'smile', size = 64) {
  const face = {
    smile: '<circle cx="39" cy="38" r="3.6"/><circle cx="61" cy="38" r="3.6"/><path d="M37 49q13 11 26 0" fill="none" stroke="#fff" stroke-width="4.6" stroke-linecap="round"/>',
    happy: '<path d="M34 39q5-6.5 10 0M56 39q5-6.5 10 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M35 47q15 15 30 0Z" fill="#fff"/>',
    sleep: '<path d="M34 39q5 4 10 0M56 39q5 4 10 0" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/><path d="M45 51h10" stroke="#fff" stroke-width="4" stroke-linecap="round"/>',
    wow: '<circle cx="39" cy="37" r="4.6"/><circle cx="61" cy="37" r="4.6"/><circle cx="40.4" cy="35.6" r="1.4" fill="#0e6e50"/><circle cx="62.4" cy="35.6" r="1.4" fill="#0e6e50"/><ellipse cx="50" cy="51" rx="5" ry="5.6"/>',
  }[mood];
  const extra = {
    happy: '<path d="M88 6l2.2 6.3 6.3 2.2-6.3 2.2L88 23l-2.2-6.3-6.3-2.2 6.3-2.2Z" fill="#f2b33d"/><path d="M9 64l1.5 4 4 1.5-4 1.5L9 75l-1.5-4-4-1.5 4-1.5Z" fill="#f2b33d"/><circle cx="94" cy="44" r="2.4" fill="#e7765a"/>',
    sleep: '<text x="80" y="18" font-family="Arial" font-weight="700" font-size="13" fill="#9aa3a0">z</text><text x="89" y="9" font-family="Arial" font-weight="700" font-size="9" fill="#b9c0bd">z</text>',
    wow: '<path d="M86 10l2 5.6 5.6 2-5.6 2L86 25l-2-5.4-5.6-2 5.6-2Z" fill="#f2b33d"/>',
  }[mood] || '';
  return `<svg class="mascot" width="${size}" height="${size * 0.86}" viewBox="0 0 100 86" aria-hidden="true">
    <g transform="rotate(-11 50 44)"><path d="M18 14H82q9 0 9 9v12a9 9 0 0 0 0 18v12q0 9-9 9H18q-9 0-9-9V53a9 9 0 0 0 0-18V23q0-9 9-9Z" fill="#0e6e50"/>
    <g fill="#fff">${face}</g></g>${extra}</svg>`;
}

// 商品画像（img/products/*.png を差し替えれば実際の写真になる）
export function thumb(key, cls = '') {
  const p = PRODUCTS[key];
  return `<span class="thumb-p ${cls}"><img src="img/products/${key}.png" alt="${esc(p.name)}" loading="lazy" decoding="async"></span>`;
}
export const tile = thumb;

export function dueText(c) {
  const left = c.until - today();
  if (left <= 0) return { t: '今日まで', soon: true };
  if (left <= 3) return { t: `あと${left}日`, soon: true };
  return { t: `${dateLabel(c.until)}まで`, soon: false };
}

export function typeTag(c) {
  const g = TYPES[typeKey(c)].group;
  return g ? `<span class="tag tag-${g}">${TAGS[g]}</span>` : '';
}
// 生活者向けの条件（「2回目以降の購入で」など）
export function condText(c) {
  const k = typeKey(c);
  if (c.type === 'set' && k === 'set') return `${c.set.filter(x => x !== c.key).map(x => PRODUCTS[x].name).join('・')}と一緒に買うと`;
  if (c.type === 'mileage' && k === 'mileage') return `${c.need}回の購入で（いま${c.count || 0}回）`;
  return ['trial', 'share', 'recommend'].includes(k) ? '' : TYPES[k].cond; // タグと重なるものは出さない
}

export function ptText(n, cls = '', unit = 'pt') { return `<span class="pt ${cls}"><span class="num">${fmt(n)}</span><span class="unit">${unit}</span></span>`; }

/* ---------- トースト ---------- */
let toastT;
export function toast(msg) {
  const el = $('#toast');
  el.innerHTML = `${mascot('wow', 26)}<span>${esc(msg)}</span>`;
  el.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('on'), 2600);
}

/* ---------- ボトムシート ---------- */
let sheetClose = null;
export function sheet(html, { onClose, label = '' } = {}) {
  const root = $('#sheet');
  closeSheet(true);
  root.innerHTML = `<div class="sheet-bg" data-close></div><section class="sheet-panel" role="dialog" aria-modal="true" aria-label="${esc(label)}"><div class="grip"></div>${html}</section>`;
  root.hidden = false;
  document.body.classList.add('noscroll');
  requestAnimationFrame(() => root.classList.add('open'));
  sheetClose = onClose || null;
  const panel = $('.sheet-panel', root);
  // 下方向のスワイプで閉じる
  let y0 = null, dy = 0;
  panel.addEventListener('touchstart', e => { if (panel.scrollTop <= 0) { y0 = e.touches[0].clientY; dy = 0; } }, { passive: true });
  panel.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    panel.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  panel.addEventListener('touchend', () => {
    if (y0 == null) return;
    panel.style.transform = '';
    if (dy > 90) closeSheet();
    y0 = null;
  });
  setTimeout(() => panel.focus?.(), 50);
  return panel;
}
export function closeSheet(silent = false) {
  const root = $('#sheet');
  if (root.hidden) return;
  root.classList.remove('open');
  document.body.classList.remove('noscroll');
  const fn = sheetClose; sheetClose = null;
  const done = () => { root.hidden = true; root.innerHTML = ''; };
  if (silent) done(); else setTimeout(done, 220);
  if (!silent && fn) fn();
}
document.addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

export function haptic(ms = 8) { try { navigator.vibrate?.(ms); } catch {} }

export function countUp(el, from, to, ms = 700) {
  const t0 = performance.now();
  const step = t => {
    const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
    el.textContent = fmt(Math.round(from + (to - from) * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
