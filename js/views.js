// 生活者向けの各画面
import { PRODUCTS, TYPES, USERS, ACTORS, BONUS, SYSTEM, APP_VERSION } from './data.js';
import {
  S, save, fmt, activeCoupons, coupon, typeKey, dateLabel, timeLabel, transfer, makeLink, recommend,
  setUser, setPref, resetAll, getImage, markSeen, decode, claim,
} from './store.js';
import { $, $$, esc, icon, avatar, nameOf, tile, thumb, mascot, dueText, typeTag, condText, ptText, toast, sheet, closeSheet, haptic } from './ui.js';

export const go = h => { location.hash = h; };

/* ---------- 共通：クーポンカード ---------- */
function couponCard(c) {
  const p = PRODUCTS[c.key], due = dueText(c);
  const friend = c.from !== SYSTEM;
  const steps = c.type === 'mileage' && typeKey(c) === 'mileage'
    ? `<span class="steps">${Array.from({ length: c.need }, (_, i) => `<i class="${i < (c.count || 0) ? 'on' : ''}"></i>`).join('')}</span>` : '';
  return `<a class="cp ${c.fresh ? 'fresh' : ''}" href="#/coupon/${c.id}">
    <span class="cp-img">${thumb(c.key)}${friend ? `<span class="cp-from">${avatar(c.from, 18)}${esc(nameOf(c.from, c))}から</span>` : ''}${c.fresh ? '<span class="cp-new">NEW</span>' : ''}</span>
    <span class="cp-body">
      ${typeTag(c)}
      <span class="cp-name">${esc(p.name)} <small>${esc(p.size)}</small></span>
      ${condText(c) ? `<span class="cp-cond">${esc(condText(c))}</span>` : ''}${steps}
      <span class="cp-foot"><span class="cp-val">${ptText(c.pt, '', 'pt還元')}</span><span class="due ${due.soon ? 'soon' : ''}">${due.t}</span></span>
    </span>
  </a>`;
}

/* ---------- ホーム ---------- */
const FILTERS = [['all', 'すべて'], ['soon', 'もうすぐ期限'], ['friend', '友だちから'], ['new', 'はじめての方限定']];
export function home() {
  const s = S(), u = s.user;
  let list = activeCoupons(u);
  const all = list.length;
  if (s.filter === 'soon') list = list.filter(c => dueText(c).soon);
  if (s.filter === 'friend') list = list.filter(c => c.via === 'share' || c.via === 'recommend');
  if (s.filter === 'new') list = list.filter(c => TYPES[typeKey(c)].group === 'new');
  const month = new Date(); month.setDate(1); month.setHours(0, 0, 0, 0);
  const gained = s.ledger.filter(l => l.who === u && l.ts >= month.getTime()).reduce((a, l) => a + l.n, 0);
  const potential = activeCoupons(u).reduce((a, c) => a + c.pt, 0);
  const unread = activeCoupons(u).filter(c => c.fresh).length;
  const html = `
  <header class="bar">
    <a class="brand" href="#/" aria-label="トクバディ ホーム"><img src="img/mark-green.png" alt=""><span>トクバディ</span></a>
    <span class="bar-r">
      <button class="iconbtn" id="bell" aria-label="お知らせ${unread ? `（${unread}件）` : ''}">${icon('bell')}${unread ? '<i class="dot"></i>' : ''}</button>
      <a href="#/me" aria-label="${esc(USERS[u].name)}のマイページ">${avatar(u, 32)}</a>
    </span>
  </header>
  <div class="stack">
    <a class="card ptcard" href="#/history/points">
      <span class="ptcard-row"><span class="ptcard-l">保有ポイント</span><span class="ptcard-v">${ptText(s.points[u])}${icon('chev', 'dim')}</span></span>
      <span class="ptcard-sub">今月の獲得 <b>${fmt(gained)}pt</b><span class="sep"></span>クーポンで最大 <b>${fmt(potential)}pt</b></span>
    </a>
    <nav class="band" aria-label="よく使う操作">
      <button data-go="scan">${icon('camera')}<span>レシートを撮る</span></button>
      <a href="#/share">${icon('gift')}<span>おすそわけ</span></a>
      <a href="#/history">${icon('receipt')}<span>レシート履歴</span></a>
      <button data-go="guide">${icon('help')}<span>使い方</span></button>
    </nav>
    <section class="card">
      <div class="sec-head">
        <h1>使えるクーポン<span class="count">${all}枚</span></h1>
        <label class="sort"><select id="sortSel" aria-label="並び順">
          <option value="due">期限が近い順</option><option value="pt">ポイントが多い順</option><option value="new">届いた順</option>
        </select>${icon('sort')}</label>
      </div>
      <div class="chips" role="tablist">${FILTERS.map(([k, l]) => `<button role="tab" class="chip ${s.filter === k ? 'on' : ''}" aria-selected="${s.filter === k}" data-filter="${k}">${l}</button>`).join('')}</div>
      <div class="cps">${list.length ? list.map(couponCard).join('') : emptyCoupons(all)}</div>
    </section>
  </div>`;
  return {
    html, tab: 'home',
    mount(root) {
      const sel = $('#sortSel', root); sel.value = s.sort;
      sel.onchange = () => setPref('sort', sel.value);
      $$('[data-filter]', root).forEach(b => (b.onclick = () => setPref('filter', b.dataset.filter)));
      $('[data-go=scan]', root).onclick = () => window.dispatchEvent(new CustomEvent('tb:scan'));
      $('[data-go=guide]', root).onclick = guideSheet;
      $('#bell', root).onclick = noticeSheet;
      const fresh = activeCoupons(u).filter(c => c.fresh);
      if (fresh.length && document.getElementById('layer').hidden) {
        const f = fresh[0];
        toast(f.via === 'issue' ? `新しいクーポンが届きました：${PRODUCTS[f.key].name}` : `${nameOf(f.from, f)}から「${PRODUCTS[f.key].name}」が届きました`);
        setTimeout(() => markSeen(fresh), 4000);
      }
    },
  };
}
function emptyCoupons(all) {
  return `<div class="empty">${mascot('sleep', 96)}<p class="empty-t">${all ? '条件に合うクーポンはありません' : '使えるクーポンはありません'}</p><p>新しいクーポンや、友だちからのおすそわけが届くと、ここに表示されます。</p></div>`;
}
function noticeSheet() {
  const s = S();
  const list = s.coupons.filter(c => c.owner === s.user).sort((a, b) => b.at - a.at).slice(0, 8);
  sheet(`<h2 class="sh-t">お知らせ</h2><div class="rows">${list.map(c => `<a class="row" href="#/coupon/${c.id}" data-close>${thumb(c.key, 'xs')}<span class="row-main"><b>${c.via === 'issue' ? '新しいクーポンが届きました' : `${esc(nameOf(c.from, c))}からクーポンが届きました`}</b><small>${esc(PRODUCTS[c.key].name)} ・ ${timeLabel(c.at)}</small></span>${c.fresh ? '<i class="dot static"></i>' : ''}</a>`).join('')}</div>`, { label: 'お知らせ' });
}
export function guideSheet() {
  sheet(`<div class="guide">${mascot('smile', 84)}<h2 class="sh-t c">トクバディの使い方</h2></div>
    <ol class="ob-steps">
      <li><b>1</b><div><strong>クーポンを確かめる</strong><span>対象の商品と期限は、クーポンを開くと確かめられます。</span></div></li>
      <li><b>2</b><div><strong>お店で買って、レシートを撮る</strong><span>対象商品を自動で読み取り、ポイントが入ります。</span></div></li>
      <li><b>3</b><div><strong>使わないクーポンは友だちへ</strong><span>友だちが使うと、あなたにも ${BONUS}pt が入ります。</span></div></li>
    </ol><button class="btn primary wide" data-close>閉じる</button>`, { label: '使い方' });
}

/* ---------- クーポン詳細 ---------- */
export function couponView(id) {
  const c = coupon(id), s = S();
  if (!c || c.owner !== s.user) return notFound('このクーポンは表示できません');
  const p = PRODUCTS[c.key], tk = typeKey(c), due = dueText(c);
  const friend = c.from !== SYSTEM;
  const rows = [
    ['対象商品', `${esc(p.name)} ${esc(p.size)}`],
    ['条件', esc(c.type === 'set' ? `${c.set.map(k => PRODUCTS[k].name).join('と')}を同じレシートで購入` : c.type === 'mileage' ? `期間中に${c.need}回購入（いま${c.count || 0}回）` : TYPES[tk].cond)],
    ['有効期限', `${dateLabel(c.until, true)} 23:59まで`],
    ['使い方', 'お店で購入し、レシートを撮影'],
    ...(friend ? [['届いた相手', esc(nameOf(c.from, c))]] : []),
  ];
  const html = `
  <div class="pd-hero">
    <img src="img/products/${c.key}.png" alt="${esc(p.name)}">
    <a class="round back" href="#/" aria-label="戻る">${icon('back')}</a>
  </div>
  <section class="pd">
    <div class="pd-top">${typeTag(c)}<span class="due ${due.soon ? 'soon' : ''}">${c.status === 'active' ? due.t : c.status === 'used' ? '使用済み' : '譲渡済み'}</span></div>
    <h1 class="pd-name">${esc(p.name)}</h1>
    <p class="pd-sub">${esc(p.brand)} ・ ${esc(p.size)} ・ 参考価格 ${fmt(p.price)}円</p>
    <div class="pd-val">${ptText(c.pt, 'hero')}<span>還元</span></div>
    ${c.type === 'mileage' && tk === 'mileage' ? `<div class="meter"><span style="width:${((c.count || 0) / c.need) * 100}%"></span></div><p class="muted small">あと${c.need - (c.count || 0)}回の購入で ${c.pt}pt が入ります</p>` : ''}
    <p class="pd-note">${TYPES[tk].note}</p>
    ${friend && USERS[c.from] ? `<div class="notice friend">${avatar(c.from, 28)}<span>このクーポンを使うと、${esc(nameOf(c.from))}にも ${BONUS}pt が入ります。</span></div>` : ''}
    <dl class="spec">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
  </section>
  ${c.status === 'active' ? `<div class="dock">
    <button class="btn secondary" data-act="give">${icon('gift')}おすそわけ</button>
    <button class="btn primary" data-act="scan">${icon('camera')}レシートを撮る</button>
  </div>` : ''}`;
  return {
    html, tab: null, cls: 'no-tab white',
    mount(root) {
      $('[data-act=give]', root)?.addEventListener('click', () => giveSheet(c.id));
      $('[data-act=scan]', root)?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('tb:scan')));
    },
  };
}

/* ---------- おすそわけのシート ---------- */
export function giveSheet(id) {
  const c = coupon(id), s = S();
  if (!c) return;
  const p = PRODUCTS[c.key];
  let pick = null;
  const others = ACTORS.filter(k => k !== s.user);
  const panel = sheet(`
    <h2 class="sh-t">おすそわけ</h2>
    <div class="mini">${thumb(c.key, 'sm')}<div><b>${esc(p.name)}</b><span>${fmt(c.pt)}pt還元 ・ ${dueText(c).t}</span></div></div>
    <p class="sh-lead">誰に贈りますか。相手がこのクーポンを使うと、あなたに <b>${BONUS}pt</b> が入ります。</p>
    <div class="pick">${others.map(k => `<button class="pick-row" data-to="${k}" aria-pressed="false">${avatar(k, 40)}<span>${esc(USERS[k].name)}<small>デモユーザー</small></span><i class="radio"></i></button>`).join('')}
      <button class="pick-row" data-to="link" aria-pressed="false"><span class="av av-line" style="--s:40px">${icon('link')}</span><span>リンクで送る<small>LINEやメッセージで、別のスマホに</small></span><i class="radio"></i></button>
    </div>
    <button class="btn primary wide" id="giveGo" disabled>贈る相手を選んでください</button>`, { label: 'おすそわけ' });
  $$('.pick-row', panel).forEach(b => b.addEventListener('click', () => {
    pick = b.dataset.to;
    $$('.pick-row', panel).forEach(x => x.setAttribute('aria-pressed', x === b));
    const btn = $('#giveGo', panel);
    btn.disabled = false;
    btn.textContent = pick === 'link' ? 'リンクを作成する' : `${USERS[pick].name}に贈る`;
    haptic(5);
  }));
  $('#giveGo', panel).addEventListener('click', () => {
    if (pick === 'link') return linkSheet(makeLink(c.id), c.key);
    const done = transfer(c.id, pick);
    if (!done) return;
    haptic(12);
    sheet(`
      <div class="done">
        <div class="pair">${avatar(S().user, 52)}${mascot('happy', 70)}${avatar(pick, 52)}</div>
        <h2 class="sh-t c">${esc(USERS[pick].name)}に贈りました</h2>
        <p class="sh-lead c">「${esc(p.name)}」のクーポンが${esc(USERS[pick].name)}に届きました。使われると、あなたに ${BONUS}pt が入ります。</p>
      </div>
      <button class="btn primary wide" data-close>閉じる</button>
      <button class="btn text wide" id="asOther">${esc(USERS[pick].name)}の画面で確かめる</button>`, { label: '贈りました', onClose: () => go('#/') });
    $('#asOther').onclick = () => { closeSheet(true); setUser(pick); go('#/'); toast(`${USERS[pick].name}の画面に切り替えました`); };
  });
}

export function linkSheet(token, key) {
  if (!token) return;
  const url = new URL(`#/gift/${token}`, location.href.split('#')[0]).href;
  const qr = qrSvg(url);
  const panel = sheet(`
    <h2 class="sh-t">リンクを作成しました</h2>
    <p class="sh-lead">相手がこのリンクを開くと「${esc(PRODUCTS[key].name)}」のクーポンを受け取れます。リンクは1回だけ使えます。</p>
    <div class="qr">${qr}</div>
    <div class="linkbox"><input readonly value="${esc(url)}" aria-label="共有リンク"></div>
    <div class="row2">
      <button class="btn secondary" id="cp">${icon('copy')}コピー</button>
      <button class="btn primary" id="sh">${icon('share')}共有</button>
    </div>`, { label: 'リンクを作成しました', onClose: () => go('#/share') });
  $('#cp', panel).onclick = async () => {
    try { await navigator.clipboard.writeText(url); toast('リンクをコピーしました'); }
    catch { $('input', panel).select(); document.execCommand('copy'); toast('リンクをコピーしました'); }
  };
  $('#sh', panel).onclick = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'トクバディ', text: `「${PRODUCTS[key].name}」のクーポンをおすそわけします`, url }); } catch {} }
    else $('#cp', panel).click();
  };
}

export function qrSvg(text) {
  if (!window.qrcode) return '';
  const q = window.qrcode(0, 'M');
  q.addData(unescape(encodeURIComponent(text)));
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
}

/* ---------- 友だちにすすめる ---------- */
export function recommendSheet(key, after) {
  const s = S(), p = PRODUCTS[key];
  const others = ACTORS.filter(k => k !== s.user);
  const panel = sheet(`
    <h2 class="sh-t">友だちにすすめる</h2>
    <div class="mini">${thumb(key, 'sm')}<div><b>${esc(p.name)}</b><span>相手に ${p.pt}pt還元のクーポンが届きます</span></div></div>
    <p class="sh-lead">相手がそのクーポンで購入すると、あなたに <b>${BONUS}pt</b> が入ります。</p>
    <div class="pick">${others.map(k => `<button class="pick-row" data-to="${k}">${avatar(k, 40)}<span>${esc(USERS[k].name)}<small>デモユーザー</small></span>${icon('chev', 'dim')}</button>`).join('')}</div>`, { label: '友だちにすすめる' });
  $$('.pick-row', panel).forEach(b => b.addEventListener('click', () => {
    const c = recommend(key, b.dataset.to);
    if (!c) return;
    haptic(12); closeSheet(true);
    toast(`${USERS[b.dataset.to].name}に「${p.name}」をすすめました`);
    after?.();
  }));
}

/* ---------- 履歴 ---------- */
export function history(mode = 'receipts') {
  const s = S(), u = s.user;
  const recs = s.receipts.filter(r => r.user === u);
  const led = s.ledger.filter(l => l.who === u);
  const body = mode === 'points'
    ? (led.length ? `<div class="rows">${led.map(l => {
        const p = PRODUCTS[l.key];
        const what = l.kind === 'bonus' ? `${esc(nameOf(l.other))}があなたのクーポンを使いました` : 'クーポンを使って購入';
        return `<div class="row">${tile(l.key, 'xs')}<span class="row-main"><b>${esc(p.name)}</b><small>${timeLabel(l.ts)} ・ ${what}</small></span><span class="plus">+${fmt(l.n)}<small>pt</small></span></div>`;
      }).join('')}</div>` : `<div class="empty">${mascot('sleep', 96)}<p class="empty-t">まだポイントの履歴はありません</p><p>クーポンの対象商品を買って、レシートを撮ると記録されます。</p></div>`)
    : (recs.length ? `<div class="rows">${recs.map(r => `
        <a class="row" href="#/receipt/${r.id}"><span class="thumb" data-img="${r.id}"></span>
          <span class="row-main"><b>${esc(r.store || 'レシート')}</b><small>${timeLabel(r.ts)} ・ 対象 ${r.matched.length}点${r.sample ? ' ・ サンプル' : ''}</small></span>
          <span class="${r.pts ? 'plus' : 'zero'}">${r.pts ? '+' + fmt(r.pts) + '<small>pt</small>' : '対象なし'}</span></a>`).join('')}</div>`
      : `<div class="empty">${mascot('sleep', 96)}<p class="empty-t">まだレシートはありません</p><p>撮影したレシートと読み取った明細が、ここに保存されます。</p><button class="btn primary" data-act="scan">${icon('camera')}レシートを撮る</button></div>`);
  const html = `
  <header class="bar"><h1 class="bar-t">履歴</h1></header>
  <div class="seg" role="tablist">
    <a role="tab" href="#/history" class="${mode !== 'points' ? 'on' : ''}" aria-selected="${mode !== 'points'}">レシート<span>${recs.length}</span></a>
    <a role="tab" href="#/history/points" class="${mode === 'points' ? 'on' : ''}" aria-selected="${mode === 'points'}">ポイント<span>${led.length}</span></a>
  </div>
  <section class="sec">${body}</section>`;
  return {
    html, tab: 'history',
    mount(root) {
      $('[data-act=scan]', root)?.addEventListener('click', () => window.dispatchEvent(new CustomEvent('tb:scan')));
      $$('[data-img]', root).forEach(async el => {
        const b = await getImage(el.dataset.img);
        if (b) { const url = URL.createObjectURL(b); el.style.backgroundImage = `url(${url})`; }
      });
    },
  };
}

export function receiptView(id) {
  const r = S().receipts.find(x => x.id === id);
  if (!r) return notFound('このレシートは見つかりません');
  const html = `
  <header class="bar"><a class="round flat" href="#/history" aria-label="戻る">${icon('back')}</a><h1 class="bar-t">レシート</h1><span style="width:40px"></span></header>
  <section class="sec">
    <div class="rc-img" id="rcImg"></div>
    <div class="rc-sum">
      <div><span class="label">店舗</span><b>${esc(r.store || '読み取れませんでした')}</b></div>
      <div><span class="label">登録</span><b>${timeLabel(r.ts)}</b></div>
      <div><span class="label">合計</span><b>${r.total ? '¥' + fmt(r.total) : '—'}</b></div>
      <div><span class="label">獲得</span><b class="g">+${fmt(r.pts)}pt</b></div>
    </div>
    <h2 class="h2">読み取った明細</h2>
    <ol class="lines">${r.lines.map(l => `<li class="${l.key ? 'hit' : ''}"><span>${esc(l.text)}</span>${l.key ? `<em>${icon('check')}対象</em>` : ''}</li>`).join('')}</ol>
  </section>`;
  return {
    html, tab: 'history', cls: 'no-tab',
    async mount(root) {
      const b = await getImage(r.id);
      const box = $('#rcImg', root);
      if (b) box.innerHTML = `<img alt="登録したレシート" src="${URL.createObjectURL(b)}">`;
      else box.remove();
    },
  };
}

/* ---------- おすそわけ（タブ） ---------- */
export function shareTab() {
  const s = S(), u = s.user;
  const given = s.events.filter(e => e.kind === 'share' && e.from === u);
  const recos = s.events.filter(e => e.kind === 'recommend' && e.from === u);
  const bonus = s.ledger.filter(l => l.who === u && l.kind === 'bonus');
  const sent = s.coupons.filter(c => (c.from === u && c.owner !== u) || (s.links.some(l => l.couponId === c.id && l.from === u)));
  const got = s.coupons.filter(c => c.owner === u && (c.via === 'share' || c.via === 'recommend'));
  const mine = activeCoupons(u).filter(c => c.via === 'issue');
  const status = c => c.status === 'used' ? `<span class="st ok">使用済み・+${BONUS}pt</span>` : c.status === 'linked' ? '<span class="st">リンク送付済み</span>' : c.status === 'given' ? '<span class="st">受け取り済み</span>' : '<span class="st">未使用</span>';
  const html = `
  <header class="bar"><h1 class="bar-t">おすそわけ</h1></header>
  <section class="sec stat3">
    <div><b>${given.length + recos.length}</b><span>贈った・すすめた</span></div>
    <div><b>${bonus.length}</b><span>使われた</span></div>
    <div><b>${fmt(bonus.reduce((a, l) => a + l.n, 0))}<small>pt</small></b><span>もらったポイント</span></div>
  </section>
  <section class="how">${mascot('happy', 64)}
    <ol>
      <li><b>1</b><span>使わないクーポンを友だちに贈る</span></li>
      <li><b>2</b><span>友だちが買ってレシートを撮る</span></li>
      <li><b>3</b><span>あなたにも ${BONUS}pt が入る</span></li>
    </ol>
  </section>
  <section class="sec">
    <h2 class="h2">贈れるクーポン</h2>
    ${mine.length ? `<div class="rows">${mine.map(c => `<div class="row">${tile(c.key, 'xs')}<span class="row-main"><b>${esc(PRODUCTS[c.key].name)}</b><small>${c.pt}pt還元 ・ ${dueText(c).t}</small></span><button class="btn sm" data-give="${c.id}">贈る</button></div>`).join('')}</div>` : '<p class="muted">いま贈れるクーポンはありません。</p>'}
  </section>
  ${sent.length ? `<section class="sec"><h2 class="h2">贈ったクーポン</h2><div class="rows">${sent.map(c => `<div class="row">${tile(c.key, 'xs')}<span class="row-main"><b>${esc(PRODUCTS[c.key].name)}</b><small>${c.via === 'recommend' ? 'おすすめ' : 'おすそわけ'} ・ ${USERS[c.owner] && c.owner !== u ? esc(USERS[c.owner].name) + 'へ' : 'リンクで送付'}</small></span>${status(c)}</div>`).join('')}</div></section>` : ''}
  ${got.length ? `<section class="sec"><h2 class="h2">もらったクーポン</h2><div class="rows">${got.map(c => `<a class="row" href="${c.status === 'active' ? '#/coupon/' + c.id : '#/share'}">${tile(c.key, 'xs')}<span class="row-main"><b>${esc(PRODUCTS[c.key].name)}</b><small>${esc(nameOf(c.from, c))}から ・ ${c.via === 'recommend' ? 'おすすめ' : 'おすそわけ'}</small></span><span class="st ${c.status === 'used' ? 'ok' : ''}">${c.status === 'used' ? '使用済み' : c.status === 'active' ? dueText(c).t : '期限切れ'}</span></a>`).join('')}</div></section>` : ''}`;
  return {
    html, tab: 'share',
    mount(root) { $$('[data-give]', root).forEach(b => (b.onclick = () => giveSheet(b.dataset.give))); },
  };
}

/* ---------- マイページ ---------- */
let installEvt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;

export function me() {
  const s = S(), u = s.user;
  const html = `
  <header class="bar"><h1 class="bar-t">マイページ</h1></header>
  <section class="sec me-card">
    ${avatar(u, 64)}
    <div><b>${esc(USERS[u].name)}</b><span>${ptText(s.points[u])}</span></div>
  </section>
  <section class="sec">
    <h2 class="h2">デモユーザーの切り替え</h2>
    <p class="muted small">同じスマホの中で3人を切り替えて、おすそわけの流れを確かめられます。</p>
    <div class="pick">${ACTORS.map(k => `<button class="pick-row" data-user="${k}" aria-pressed="${k === u}">${avatar(k, 40)}<span>${esc(USERS[k].name)}<small>${fmt(s.points[k])}pt ・ クーポン ${activeCoupons(k).length}枚</small></span><i class="radio"></i></button>`).join('')}</div>
  </section>
  <section class="sec flush">
    <div class="menu">
      <a href="#/maker">${icon('chart')}<span>メーカー管理画面<small>配布・利用・おすそわけの集計</small></span>${icon('chev', 'dim')}</a>
      ${standalone() ? '' : `<button id="install">${icon('phone')}<span>ホーム画面に追加<small>アプリのように起動できます</small></span>${icon('chev', 'dim')}</button>`}
      <button id="export">${icon('download')}<span>データを書き出す<small>レシート・ポイント・操作の記録（CSV）</small></span>${icon('chev', 'dim')}</button>
      <button id="guide">${icon('info')}<span>使い方</span>${icon('chev', 'dim')}</button>
      <button id="reset" class="danger">${icon('reset')}<span>デモを最初からやり直す</span></button>
    </div>
  </section>
  <p class="foot">トクバディ モック版 ${APP_VERSION}<br>操作デモです。商品・人物・ポイントは架空です。<br>レシートの写真と読み取り結果は、このスマホの中にだけ保存されます。</p>`;
  return {
    html, tab: 'me',
    mount(root) {
      $$('[data-user]', root).forEach(b => (b.onclick = () => { setUser(b.dataset.user); haptic(6); toast(`${USERS[b.dataset.user].name}に切り替えました`); }));
      $('#install', root)?.addEventListener('click', installSheet);
      $('#export', root).onclick = exportCsv;
      $('#guide', root).onclick = () => { s.onboarded = false; save(); };
      $('#reset', root).onclick = () => {
        const p = sheet(`<h2 class="sh-t">最初からやり直しますか</h2><p class="sh-lead">3人分のクーポン・ポイント・レシートの記録を消して、初期の状態に戻します。</p><button class="btn danger wide" id="yes">やり直す</button><button class="btn text wide" data-close>キャンセル</button>`, { label: '確認' });
        $('#yes', p).onclick = async () => { closeSheet(true); await resetAll(); go('#/'); toast('デモを初期の状態に戻しました'); };
      };
    },
  };
}

function installSheet() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
  if (installEvt) { installEvt.prompt(); installEvt.userChoice.finally(() => (installEvt = null)); return; }
  sheet(`<h2 class="sh-t">ホーム画面に追加</h2>
    <ol class="steps-list">${ios
      ? `<li><b>1</b><span>Safariの画面下の ${icon('share', 'inl')} 共有ボタンをタップ</span></li><li><b>2</b><span>「ホーム画面に追加」を選ぶ</span></li><li><b>3</b><span>右上の「追加」をタップ</span></li>`
      : `<li><b>1</b><span>ブラウザのメニュー（︙）を開く</span></li><li><b>2</b><span>「ホーム画面に追加」または「アプリをインストール」を選ぶ</span></li><li><b>3</b><span>ホーム画面のアイコンから起動</span></li>`}
    </ol><button class="btn primary wide" data-close>わかりました</button>`, { label: 'ホーム画面に追加' });
}

function exportCsv() {
  const s = S();
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['種別', '日時', 'ユーザー', '商品', 'クーポン種別', '経路', 'ポイント', '詳細']];
  for (const e of s.events) rows.push([e.kind, new Date(e.ts).toLocaleString('ja-JP'), USERS[e.user]?.name, PRODUCTS[e.key]?.name || '', TYPES[e.type]?.label || '', e.via || e.to || '', e.pt ?? '', e.kind === 'receipt' ? `対象${e.items}点` : '']);
  rows.push([]);
  rows.push(['レシートID', '日時', 'ユーザー', '店舗', '合計', '対象商品', '獲得pt', '明細']);
  for (const r of s.receipts) rows.push([r.id, new Date(r.ts).toLocaleString('ja-JP'), USERS[r.user]?.name, r.store, r.total ?? '', r.matched.map(k => PRODUCTS[k].name).join(' / '), r.pts, r.lines.map(l => l.text).join(' | ')]);
  const csv = '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `tokubuddy-log-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  toast('CSVを書き出しました');
}

/* ---------- はじめての起動 ---------- */
export function onboarding(done) {
  const html = `
  <section class="ob">
    <div class="ob-mark">${mascot('wow', 120)}</div>
    <h1>レシートを撮るだけで、<br>ポイントがたまる。</h1>
    <p>メーカーから届くクーポンを、ふだんの買い物で。使わないクーポンは友だちに譲れます。</p>
    <ol class="ob-steps">
      <li><b>1</b><div><strong>撮る</strong><span>買い物のレシートを撮影</span></div></li>
      <li><b>2</b><div><strong>受け取る</strong><span>対象商品を読み取って、ポイントを還元</span></div></li>
      <li><b>3</b><div><strong>譲る</strong><span>使わないクーポンは友だちへ。使われるとあなたにも ${BONUS}pt</span></div></li>
    </ol>
    <button class="btn primary wide" id="obGo">はじめる</button>
    <p class="ob-fine">操作デモです。商品・人物・ポイントは架空です。</p>
  </section>`;
  return { html, tab: null, cls: 'no-tab', mount(root) { $('#obGo', root).onclick = done; } };
}

/* ---------- リンクで届いたクーポン ---------- */
export function giftView(token) {
  const p = decode(token);
  if (!p) return notFound('このリンクは使えません');
  const s = S(), prod = PRODUCTS[p.k];
  const used = s.claimed.includes(p.i);
  const html = `
  <div class="pd-hero">
    <img src="img/products/${p.k}.png" alt="${esc(prod.name)}">
    <a class="round back" href="#/" aria-label="閉じる">${icon('close')}</a>
  </div>
  <section class="pd">
    <p class="gift-from">${mascot('happy', 44)}<span>${esc(p.n)}から、クーポンのおすそわけが届きました</span></p>
    <div class="pd-top"><span class="tag tag-friend">友だちから</span><span class="due">${dateLabel(p.u, true)}まで</span></div>
    <h1 class="pd-name">${esc(prod.name)}</h1>
    <p class="pd-sub">${esc(prod.brand)} ・ ${esc(prod.size)}</p>
    <div class="pd-val">${ptText(p.p, 'hero')}<span>還元</span></div>
    <p class="pd-note">お店で対象商品を買ってレシートを撮ると、ポイントが入ります。${esc(p.n)}にも ${BONUS}pt が入ります。</p>
    <p class="muted small">受け取る人：${esc(USERS[s.user].name)}（デモユーザー）</p>
  </section>
  <div class="dock">${used ? '<button class="btn secondary wide" disabled>受け取り済みです</button>' : '<button class="btn primary wide" id="claim">クーポンを受け取る</button>'}</div>`;
  return {
    html, tab: null, cls: 'no-tab white',
    mount(root) {
      $('#claim', root)?.addEventListener('click', () => {
        const r = claim(p);
        if (r.error) return toast(r.error === 'expired' ? 'このクーポンは期限が切れています' : 'このクーポンは受け取り済みです');
        haptic(12); window.history.replaceState(null, '', '#/'); window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
    },
  };
}

export function notFound(msg) {
  return { html: `<header class="bar"><a class="round flat" href="#/" aria-label="戻る">${icon('back')}</a></header><div class="empty"><p class="empty-t">${esc(msg)}</p><a class="btn primary" href="#/">ホームへ</a></div>`, tab: null };
}
