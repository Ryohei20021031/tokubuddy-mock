// 画面の切り替え（ハッシュで管理）とタブバー
import { S, save, onChange } from './store.js';
import { home, couponView, history, receiptView, shareTab, me, onboarding, giftView, notFound, qrSvg } from './views.js';
import { maker } from './maker.js';
import { startScan, closeLayer } from './scan.js';
import { $, $$, icon, closeSheet } from './ui.js';

const view = $('#view');
let lastRoute = '';

function route() {
  const h = location.hash.replace(/^#\/?/, '').split('?')[0];
  const [a, b] = h.split('/');
  if (a === 'gift' && b) return giftView(b);
  if (!S().onboarded) return onboarding(() => { S().onboarded = true; save(); });
  switch (a || '') {
    case '': return home();
    case 'coupon': return couponView(b);
    case 'history': return history(b === 'points' ? 'points' : 'receipts');
    case 'receipt': return receiptView(b);
    case 'share': return shareTab();
    case 'me': return me();
    case 'maker': return maker();
    default: return notFound('ページが見つかりません');
  }
}

function render() {
  const r = route();
  const same = location.hash === lastRoute;
  const y = window.scrollY;
  view.innerHTML = r.html;
  document.body.dataset.view = (location.hash.replace(/^#\/?/, '').split('/')[0]) || 'home';
  document.body.classList.toggle('no-tab', !r.tab);
  view.className = 'view ' + (r.cls || '');
  $$('#tabs a[data-tab]').forEach(a => {
    const on = a.dataset.tab === r.tab;
    a.classList.toggle('on', on);
    a.setAttribute('aria-current', on ? 'page' : 'false');
    a.querySelector('.ic').innerHTML = icon(on ? a.dataset.icon + 'On' : a.dataset.icon);
  });
  r.mount?.(view);
  if (same) window.scrollTo(0, y);
  else { window.scrollTo(0, 0); view.animate?.([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  lastRoute = location.hash;
  const t = { home: 'ホーム', history: '履歴', share: 'おすそわけ', me: 'マイページ', maker: 'メーカー管理画面' }[document.body.dataset.view];
  document.title = t ? `${t}｜トクバディ` : 'トクバディ';
}

window.addEventListener('hashchange', () => { closeSheet(true); render(); });
window.addEventListener('tb:render', render);
window.addEventListener('tb:scan', () => startScan());
onChange(render);

$('#scanBtn').addEventListener('click', () => startScan());
// Androidの戻る操作で撮影画面を閉じる
window.addEventListener('popstate', () => { if (!$('#layer').hidden) closeLayer(); });

// パソコンで開いたとき：スマホで開くためのQRコード
const qrBox = $('#deskQr');
if (qrBox) qrBox.innerHTML = qrSvg(location.href.split('#')[0]);

render();
// ホーム画面のショートカット「レシートを撮る」から起動したとき
if (/[?&]scan=1/.test(location.hash + location.search) && S().onboarded) { history.replaceState(null, '', location.pathname + '#/'); startScan(); }

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
