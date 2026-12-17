// 画面部品：アイコン・商品タイル・アバター・トースト・ボトムシート
import { PRODUCTS, USERS, TYPES } from './data.js';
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
  sort: '<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>',
};
export const icon = (k, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[k] || ''}</svg>`;

export function avatar(u, size = 36) {
  const p = USERS[u];
  if (!p) return `<span class="av av-maker" style="--s:${size}px"><img src="img/mark-white.png" alt=""></span>`;
  return `<span class="av" style="--s:${size}px;--c:${p.color}" aria-hidden="true">${p.short}</span>`;
}
export const nameOf = (u, c) => USERS[u]?.name || c?.fromName || 'お友だち';

export function tile(key, cls = '') {
  const p = PRODUCTS[key];
  return `<span class="tile ${p.brand.length > 5 ? 'long' : ''} ${cls}" style="--c:${p.color}" aria-hidden="true"><b>${esc(p.brand)}</b><small>${esc(p.cat)}</small></span>`;
}

export function dueText(c) {
  const left = c.until - today();
  if (left <= 0) return { t: '今日まで', soon: true };
  if (left <= 3) return { t: `あと${left}日`, soon: true };
  return { t: `${dateLabel(c.until)}まで`, soon: false };
}

export function typeTag(c) {
  const k = typeKey(c);
  return `<span class="tag ${k === 'share' || k === 'recommend' ? 'tag-friend' : ''}">${TYPES[k].label}</span>`;
}

export function ptText(n, cls = '') { return `<span class="pt ${cls}"><span class="num">${fmt(n)}</span><span class="unit">pt</span></span>`; }

/* ---------- トースト ---------- */
let toastT;
export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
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
