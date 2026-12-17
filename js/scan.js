// レシートの撮影 → 文字認識 → 照合 → ポイント確定
import { PRODUCTS, TYPES, USERS, BONUS } from './data.js';
import { S, fmt, activeCoupons, evaluate, commitReceipt, putImage } from './store.js';
import { loadBitmap, prepare, thumbnail, hashBlob, recognize, parseReceipt, sampleReceipt, warmUp } from './ocr.js';
import { $, $$, esc, icon, tile, typeTag, condText, avatar, mascot, toast, haptic, countUp } from './ui.js';
import { recommendSheet, go } from './views.js';

const layer = () => $('#layer');
let stream = null, session = 0;

function open(html, cls) {
  const el = layer();
  el.className = 'layer ' + cls;
  el.innerHTML = html;
  el.hidden = false;
  document.body.classList.add('noscroll');
  return el;
}
export function closeLayer() {
  session++;
  stopStream();
  const el = layer();
  el.hidden = true; el.innerHTML = ''; el.className = 'layer';
  document.body.classList.remove('noscroll');
  window.dispatchEvent(new Event('tb:render'));
}
function stopStream() { stream?.getTracks().forEach(t => t.stop()); stream = null; }

function pickFile(capture) {
  const input = document.createElement('input');
  input.type = 'file'; input.accept = 'image/*';
  if (capture) input.capture = 'environment';
  input.onchange = () => input.files[0] && handlePhoto(input.files[0]);
  input.click();
}

/* ---------- 撮影 ---------- */
export async function startScan() {
  const token = ++session;
  warmUp();
  const el = open(`
    <div class="cam">
      <video playsinline muted autoplay></video>
      <div class="cam-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <div class="cam-top">
        <button class="round dark" data-x aria-label="閉じる">${icon('close')}</button>
        <span>レシートを撮影</span>
        <button class="round dark" id="torch" aria-label="ライト" hidden>${icon('bolt')}</button>
      </div>
      <p class="cam-hint" id="camHint">カメラを準備しています</p>
      <div class="cam-bottom">
        <button class="cam-side" id="gal" aria-label="写真を選ぶ">${icon('image')}<span>写真</span></button>
        <button class="shutter" id="shot" aria-label="撮影" disabled><span></span></button>
        <button class="cam-side" id="smp" aria-label="サンプルレシートで試す">${icon('receipt')}<span>サンプル</span></button>
      </div>
    </div>`, 'is-cam');
  $('[data-x]', el).onclick = closeLayer;
  $('#gal', el).onclick = () => pickFile(false);
  $('#smp', el).onclick = runSample;
  const video = $('video', el);
  if (!navigator.mediaDevices?.getUserMedia) return cameraFallback(el);
  try {
    const st = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false,
    });
    if (token !== session) { st.getTracks().forEach(t => t.stop()); return; }
    stream = st;
    video.srcObject = st;
    await video.play();
    $('#camHint', el).textContent = 'レシート全体を枠に合わせてください';
    const shot = $('#shot', el);
    shot.disabled = false;
    shot.onclick = () => capture(video, $('.cam-frame', el));
    const track = st.getVideoTracks()[0];
    const caps = track.getCapabilities?.() || {};
    if (caps.torch) {
      const t = $('#torch', el); let on = false; t.hidden = false;
      t.onclick = () => { on = !on; track.applyConstraints({ advanced: [{ torch: on }] }).catch(() => {}); t.classList.toggle('on', on); };
    }
  } catch {
    if (token === session) cameraFallback(el);
  }
}

function cameraFallback(el) {
  $('#camHint', el).innerHTML = 'この画面ではカメラを起動できませんでした。<br>端末のカメラで撮るか、写真を選んでください。';
  const shot = $('#shot', el);
  shot.disabled = false;
  shot.onclick = () => pickFile(true);
}

function capture(video, frame) {
  const vw = video.videoWidth, vh = video.videoHeight;
  if (!vw) return;
  haptic(15);
  // object-fit: cover を考慮して、枠の範囲を映像の座標に直す
  const vr = video.getBoundingClientRect(), fr = frame.getBoundingClientRect();
  const k = Math.max(vr.width / vw, vr.height / vh);
  const ox = (vr.width - vw * k) / 2, oy = (vr.height - vh * k) / 2;
  const m = 0.06;
  let sx = (fr.left - vr.left - ox) / k, sy = (fr.top - vr.top - oy) / k;
  let sw = fr.width / k, sh = fr.height / k;
  sx -= sw * m; sy -= sh * m; sw *= 1 + 2 * m; sh *= 1 + 2 * m;
  sx = Math.max(0, sx); sy = Math.max(0, sy); sw = Math.min(vw - sx, sw); sh = Math.min(vh - sy, sh);
  const c = document.createElement('canvas');
  c.width = Math.round(sw); c.height = Math.round(sh);
  c.getContext('2d').drawImage(video, sx, sy, sw, sh, 0, 0, c.width, c.height);
  layer().classList.add('flash');
  c.toBlob(b => b && handlePhoto(b), 'image/jpeg', 0.92);
}

async function runSample() {
  // 手持ちのクーポンの対象商品を2つ含むレシートを描いて、実際に読み取る
  const keys = [...new Set(activeCoupons().map(c => c.key))].slice(0, 2);
  const blob = await sampleReceipt(keys.length ? keys : ['yog']);
  handlePhoto(blob, true);
}

/* ---------- 読み取り ---------- */
async function handlePhoto(blob, sample = false) {
  const token = ++session;
  stopStream();
  if (!blob.type.startsWith('image/') || blob.size > 30 * 1024 * 1024) return message('画像を読み込めません', 'JPEGやPNGの画像（30MB以下）を選んでください。');
  const url = URL.createObjectURL(blob);
  const el = open(`
    <div class="proc">
      <div class="proc-img"><img src="${url}" alt="撮影したレシート"><span class="sweep"></span></div>
      <div class="proc-foot">
        <p class="proc-t" id="pt">画像を補正しています</p>
        <div class="bar-line"><span id="pb"></span></div>
        <p class="proc-s" id="ps">写真はこのスマホの中だけで処理します</p>
        <button class="btn text light" data-x>キャンセル</button>
      </div>
    </div>`, 'is-proc');
  $('[data-x]', el).onclick = closeLayer;
  const set = (t, r, sub) => {
    if (token !== session) return;
    $('#pt', el).textContent = t;
    $('#pb', el).style.width = Math.round(r * 100) + '%';
    if (sub) $('#ps', el).textContent = sub;
  };
  try {
    const id = await hashBlob(blob);
    if (S().receipts.some(r => r.id === id)) return message('登録済みのレシートです', '同じ写真はもう一度登録できません。', true);
    const bmp = await loadBitmap(blob);
    const canvas = prepare(bmp);
    const thumb = await thumbnail(bmp);
    set('画像を補正しています', 0.08);
    let raw = '', failed = false;
    try {
      raw = await recognize(canvas, (stage, r) => {
        if (stage === 'load') set('読み取りの準備をしています', 0.1 + r * 0.25, '初回のみ約10MBを読み込みます');
        else set(`文字を読み取っています ${Math.round(r * 100)}%`, 0.35 + r * 0.6, '写真はこのスマホの中だけで処理します');
      });
    } catch { failed = true; }
    if (token !== session) return;
    set('対象商品を照合しています', 1);
    const parsed = parseReceipt(raw);
    await new Promise(r => setTimeout(r, 350));
    if (token !== session) return;
    result({ id, blob: thumb || blob, url, parsed, failed, sample });
  } catch {
    if (token === session) message('画像を読み込めません', '別の写真を選ぶか、もう一度撮影してください。', true);
  }
}

function message(title, text, retry = false) {
  const el = open(`
    <div class="msg">
      <h2>${esc(title)}</h2><p>${esc(text)}</p>
      ${retry ? `<button class="btn primary wide" id="again">${icon('camera')}もう一度撮る</button>` : ''}
      <button class="btn text wide" data-x>閉じる</button>
    </div>`, 'is-sheetlike');
  $('[data-x]', el).onclick = closeLayer;
  $('#again', el)?.addEventListener('click', startScan);
}

/* ---------- 照合結果 ---------- */
function result(rec) {
  const { parsed } = rec;
  const results = evaluate(parsed.matched);
  const redeem = results.filter(r => r.kind === 'redeem');
  const total = redeem.reduce((a, r) => a + r.pt, 0);
  const covered = new Set(results.map(r => r.c.key).concat(results.flatMap(r => r.c.set || [])));
  const orphan = parsed.matched.filter(k => !covered.has(k));
  const row = r => {
    const p = PRODUCTS[r.c.key];
    if (r.kind === 'redeem') return `<div class="row">${tile(r.c.key, 'xs')}<span class="row-main"><b>${esc(p.name)}</b><small>${typeTag(r.c)}${esc(r.c.type === 'set' ? 'セットで購入' : r.c.type === 'mileage' ? `${r.c.need}回目の購入` : condText(r.c) || 'クーポンを利用')}</small></span><span class="plus">+${fmt(r.pt)}<small>pt</small></span></div>`;
    if (r.kind === 'progress') return `<div class="row">${tile(r.c.key, 'xs')}<span class="row-main"><b>${esc(p.name)}</b><small>${r.c.need}回の購入のうち、${r.next}回目を記録</small></span><span class="zero">記録</span></div>`;
    return `<div class="row">${tile(r.c.key, 'xs')}<span class="row-main"><b>${r.c.set.map(k => esc(PRODUCTS[k].name)).join('＋')}</b><small>セット購入：${r.missing.map(k => esc(PRODUCTS[k].name)).join('・')}を一緒に買うと ${fmt(r.c.pt)}pt</small></span><span class="zero">あと${r.missing.length}点</span></div>`;
  };
  const head = rec.failed
    ? `<p class="warn">文字を読み取れませんでした。通信状況を確かめるか、下の「明細を修正」から商品名を入力してください。</p>`
    : '';
  const el = open(`
    <div class="res">
      <header class="bar"><button class="round flat" data-x aria-label="閉じる">${icon('close')}</button><h1 class="bar-t">読み取り結果</h1><span style="width:40px"></span></header>
      <div class="res-body">
        ${head}
        <div class="res-top">
          <div class="res-img" style="background-image:url(${rec.url})"></div>
          <div class="res-meta">
            <span class="label">${esc(parsed.store || '店舗名は読み取れませんでした')}</span>
            <span class="muted small">${parsed.date || '日付不明'}${parsed.total ? ` ・ 合計 ¥${fmt(parsed.total)}` : ''}${rec.sample ? ' ・ サンプル' : ''}</span>
            <div class="res-pt ${total ? '' : 'none'}"><span class="num">${total ? '+' + fmt(total) : '0'}</span><span class="unit">pt</span></div>
            <span class="muted small">${redeem.length ? `対象のクーポン ${redeem.length}枚` : '使えるクーポンはありませんでした'}</span>
          </div>
        </div>
        ${results.length ? `<h2 class="h2">照合したクーポン</h2><div class="rows">${results.map(row).join('')}</div>` : ''}
        ${orphan.length ? `<p class="muted small">${orphan.map(k => esc(PRODUCTS[k].name)).join('・')}は対象商品ですが、いま使えるクーポンがありません。</p>` : ''}
        <details class="raw" ${parsed.lines.length && parsed.lines.length < 9 ? 'open' : ''}>
          <summary>読み取った明細<span>${parsed.lines.length}行</span></summary>
          <ol class="lines">${parsed.lines.map(l => `<li class="${l.key ? 'hit' : ''}"><span>${esc(l.text)}</span>${l.key ? `<em>${icon('check')}対象</em>` : ''}</li>`).join('') || '<li><span class="muted">文字は見つかりませんでした</span></li>'}</ol>
        </details>
        <button class="btn text" id="fix">${icon('edit')}明細を修正</button>
      </div>
      <div class="dock">
        ${total || results.some(r => r.kind === 'progress')
          ? `<button class="btn primary wide" id="commit">${total ? `${fmt(total)}pt を受け取る` : '購入を記録する'}</button>`
          : `<button class="btn secondary" id="again">${icon('camera')}撮り直す</button><button class="btn primary" id="commit">レシートを保存</button>`}
      </div>
    </div>`, 'is-page');
  $('[data-x]', el).onclick = closeLayer;
  $('#again', el)?.addEventListener('click', startScan);
  $('#fix', el).onclick = () => editLines(rec);
  $('#commit', el).onclick = async () => {
    const out = commitReceipt({ id: rec.id, store: parsed.store, date: parsed.date, total: parsed.total, lines: parsed.lines, matched: parsed.matched, sample: rec.sample });
    if (out.error) return message('登録済みのレシートです', '同じ写真はもう一度登録できません。', true);
    await putImage(rec.id, rec.blob);
    haptic([10, 40, 10]);
    success(out);
  };
}

function editLines(rec) {
  const el = open(`
    <div class="res">
      <header class="bar"><button class="round flat" id="back" aria-label="戻る">${icon('back')}</button><h1 class="bar-t">明細を修正</h1><span style="width:40px"></span></header>
      <div class="res-body">
        <p class="muted small">商品名を1行に1つずつ入力してください。対象商品は名前の一部が違っていても照合します。</p>
        <textarea id="ta" rows="10">${esc(rec.parsed.lines.map(l => l.text).join('\n'))}</textarea>
        <div class="hints">${Object.values(PRODUCTS).map(p => `<button class="chip" data-add="${esc(p.name)} ${esc(p.size)}">${esc(p.name)}</button>`).join('')}</div>
      </div>
      <div class="dock"><button class="btn primary wide" id="re">この明細で照合する</button></div>
    </div>`, 'is-page');
  const ta = $('#ta', el);
  $$('[data-add]', el).forEach(b => (b.onclick = () => { ta.value = (ta.value.trim() + '\n' + b.dataset.add).trim(); haptic(4); }));
  $('#back', el).onclick = () => result(rec);
  $('#re', el).onclick = () => {
    const p = parseReceipt(ta.value);
    rec.parsed = { ...p, store: p.store || rec.parsed.store, date: rec.parsed.date || p.date, total: rec.parsed.total || p.total };
    rec.failed = false;
    result(rec);
  };
}

function success(out) {
  const u = S().user;
  const used = out.results.filter(r => r.kind === 'redeem');
  const keys = [...new Set(used.map(r => r.c.key))];
  const credits = Object.entries(out.credits);
  const el = open(`
    <div class="res ok">
      <div class="res-body center">
        ${mascot(out.total ? 'happy' : 'smile', 132)}
        <p class="ok-l">${out.total ? 'ポイントを受け取りました' : 'レシートを保存しました'}</p>
        ${out.total ? `<div class="ok-pt">+${fmt(out.total)}<small>pt</small></div>` : ''}
        <div class="ok-bal"><span>保有ポイント</span><b><span id="bal">${fmt(out.balance - out.total)}</span>pt</b></div>
        ${credits.map(([who, n]) => `<div class="notice friend">${avatar(who, 28)}<span>${esc(USERS[who].name)}にも ${n}pt が入りました</span></div>`).join('')}
        ${out.issued.map(c => `<div class="notice">${tile(c.key, 'xxs')}<span>次回も使えるクーポン（${esc(PRODUCTS[c.key].name)} ${c.pt}pt還元）が届きました</span></div>`).join('')}
        ${keys.length ? `<h2 class="h2 l">気に入った商品を、友だちにすすめる</h2><div class="rows">${keys.map(k => `<div class="row">${tile(k, 'xs')}<span class="row-main"><b>${esc(PRODUCTS[k].name)}</b><small>友だちが買うと、あなたに ${BONUS}pt</small></span><button class="btn sm" data-rec="${k}">すすめる</button></div>`).join('')}</div>` : ''}
      </div>
      <div class="dock"><button class="btn primary wide" id="home">ホームに戻る</button></div>
    </div>`, 'is-page');
  if (out.total) setTimeout(() => countUp($('#bal', el), out.balance - out.total, out.balance, 900), 250);
  $('#home', el).onclick = () => { closeLayer(); go('#/'); };
  $$('[data-rec]', el).forEach(b => (b.onclick = () => recommendSheet(b.dataset.rec, () => { b.disabled = true; b.textContent = '送信済み'; })));
}
