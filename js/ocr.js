// レシート画像の補正・文字認識（Tesseract.js、日本語）・明細の解析と商品照合。
// 認識はすべて端末内で行い、画像は外部に送信しない。
import { PRODUCTS, OTHER_ITEMS, STORES } from './data.js';

const abs = p => new URL(p, document.baseURI).href;
let workerP = null;
let progressCb = null;

function loadScript(src) {
  return new Promise((res, rej) => {
    if (window.Tesseract) return res();
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = () => rej(new Error('script'));
    document.head.appendChild(s);
  });
}

export function ocrReady() { return !!workerP; }

function worker() {
  workerP ??= (async () => {
    await loadScript(abs('vendor/tesseract/tesseract.min.js'));
    const w = await window.Tesseract.createWorker('jpn', 1, {
      workerPath: abs('vendor/tesseract/worker.min.js'),
      corePath: abs('vendor/tesseract/core/'),
      langPath: abs('vendor/lang'),
      logger: m => progressCb && progressCb(m),
    });
    await w.setParameters({ tessedit_pageseg_mode: '6', preserve_interword_spaces: '1' });
    return w;
  })().catch(e => { workerP = null; throw e; });
  return workerP;
}
// 撮影画面を開いた時点で読み込みを始めておく
export function warmUp() { worker().catch(() => {}); }

/* ---------- 画像の読み込みと補正 ---------- */
export async function loadBitmap(blob) {
  if ('createImageBitmap' in window) {
    try { return await createImageBitmap(blob, { imageOrientation: 'from-image' }); } catch {}
  }
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image(); img.src = url; await img.decode(); return img;
  } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

function canvasOf(src, maxSide) {
  const w0 = src.width, h0 = src.height;
  const k = Math.min(1, maxSide / Math.max(w0, h0));
  const c = document.createElement('canvas');
  c.width = Math.round(w0 * k); c.height = Math.round(h0 * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return c;
}

// 認識用：グレースケール化してコントラストを広げる
export function prepare(src) {
  const c = canvasOf(src, 1800);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  const im = ctx.getImageData(0, 0, c.width, c.height), d = im.data;
  const hist = new Uint32Array(256);
  for (let i = 0; i < d.length; i += 4) {
    const y = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
    d[i] = y; hist[y]++;
  }
  const total = d.length / 4;
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255; lo++) { acc += hist[lo]; if (acc > total * 0.02) break; }
  acc = 0;
  for (; hi > 0; hi--) { acc += hist[hi]; if (acc > total * 0.02) break; }
  const span = Math.max(40, hi - lo);
  for (let i = 0; i < d.length; i += 4) {
    let v = ((d[i] - lo) * 255) / span;
    v = v < 0 ? 0 : v > 255 ? 255 : v;
    d[i] = d[i + 1] = d[i + 2] = v;
  }
  ctx.putImageData(im, 0, 0);
  return c;
}

export function thumbnail(src) {
  const c = canvasOf(src, 900);
  return new Promise(res => c.toBlob(b => res(b), 'image/jpeg', 0.78));
}

export async function hashBlob(blob) {
  const buf = await blob.arrayBuffer();
  if (crypto?.subtle) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    return 'r-' + Array.from(h.slice(0, 12), b => b.toString(16).padStart(2, '0')).join('');
  }
  let h = 2166136261;
  for (const b of new Uint8Array(buf)) h = Math.imul(h ^ b, 16777619);
  return 'r-' + buf.byteLength + '-' + (h >>> 0).toString(16);
}

/* ---------- 文字認識 ---------- */
// onStage(stage, ratio)  stage: 'load' | 'read'
export async function recognize(canvas, onStage) {
  progressCb = m => {
    if (m.status === 'recognizing text') onStage('read', m.progress || 0);
    else if (/loading|initializ/.test(m.status || '')) onStage('load', m.progress || 0);
  };
  try {
    const w = await worker();
    onStage('read', 0);
    const { data } = await w.recognize(canvas);
    return data.text || '';
  } finally { progressCb = null; }
}

/* ---------- 明細の解析 ---------- */
const squash = s => s.normalize('NFKC').replace(/[\s　]+/g, '').replace(/[ー－―‐-]/g, 'ー');

// 編集距離による部分一致（needle が hay のどこかに近い形で含まれるか）。0〜1
function fuzzyContains(hay, needle) {
  const n = needle.length, m = hay.length;
  if (!n || !m) return 0;
  let prev = new Array(m + 1).fill(0), cur = new Array(m + 1);
  for (let i = 1; i <= n; i++) {
    cur[0] = i;
    for (let j = 1; j <= m; j++) {
      const cost = needle[i - 1] === hay[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, cur] = [cur, prev];
  }
  return 1 - Math.min(...prev) / n;
}

export function matchLine(text) {
  const t = squash(text);
  if (t.length < 3) return null;
  let best = null, score = 0;
  for (const [k, p] of Object.entries(PRODUCTS)) {
    const s = fuzzyContains(t, squash(p.name));
    if (s > score) { score = s; best = k; }
  }
  return score >= 0.75 ? best : null;
}

function priceOf(text) {
  const t = text.normalize('NFKC');
  const m = t.match(/[¥\\￥]?\s*([0-9][0-9,.]{1,6})\s*(?:円|[*※外内軽]?)\s*$/);
  if (!m) return null;
  const v = Number(m[1].replace(/[,.]/g, ''));
  return Number.isFinite(v) && v > 0 && v < 1000000 ? v : null;
}

export function parseReceipt(raw) {
  const lines = raw.split(/\r?\n/).map(s => s.replace(/\s{2,}/g, ' ').trim()).filter(s => squash(s).length > 1);
  const out = [];
  let store = '', date = '', total = null;
  for (const text of lines) {
    const t = squash(text);
    if (!store && /[\u3040-\u30ff\u4e00-\u9fff]{2,}/.test(t) && !/\d{2,}/.test(t)) store = text.replace(/\s+/g, ' ');
    const dm = t.match(/(20\d{2})[\/年.ー](\d{1,2})[\/月.ー](\d{1,2})/);
    if (dm && !date) date = `${dm[1]}/${Number(dm[2])}/${Number(dm[3])}`;
    if (/合計|お買上|総額/.test(t) && !/小計/.test(t)) { const v = priceOf(text); if (v) total = v; }
    out.push({ text, key: matchLine(text), price: priceOf(text) });
  }
  const matched = [...new Set(out.map(l => l.key).filter(Boolean))];
  return { lines: out, matched, store, date, total };
}

/* ---------- サンプルレシート（実際に文字認識にかける画像を描く） ---------- */
export async function sampleReceipt(keys) {
  const pick = OTHER_ITEMS.slice().sort(() => Math.random() - 0.5).slice(0, 2);
  const items = [
    ...keys.map(k => [`${PRODUCTS[k].name} ${PRODUCTS[k].size}`, PRODUCTS[k].price]),
    ...pick,
  ].sort(() => Math.random() - 0.5);
  const sub = items.reduce((a, [, p]) => a + p, 0);
  const tax = Math.floor(sub * 0.08);
  const now = new Date();
  const store = STORES[Math.floor(Math.random() * STORES.length)];
  const W = 760, lh = 54;
  const rows = 12 + items.length;
  const H = 120 + rows * lh + 80;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const x = c.getContext('2d');
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, W, H);
  x.fillStyle = '#151515';
  const font = (s, w = 500) => `${w} ${s}px "Hiragino Sans","Hiragino Kaku Gothic ProN","Noto Sans JP","Noto Sans CJK JP","Yu Gothic",Meiryo,sans-serif`;
  let y = 96;
  x.textAlign = 'center';
  x.font = font(40, 700); x.fillText(store, W / 2, y); y += lh;
  x.font = font(26); x.fillText('TEL 03-0000-0000', W / 2, y); y += lh;
  x.textAlign = 'left';
  const pad = 56;
  const d = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  x.font = font(28); x.fillText(d, pad, y); x.textAlign = 'right'; x.fillText('レジ02', W - pad, y); y += lh;
  const rule = () => { x.fillRect(pad, y - 30, W - pad * 2, 2); y += lh * 0.5; };
  rule();
  x.font = font(32);
  for (const [n, p] of items) {
    x.textAlign = 'left'; x.fillText(n, pad, y);
    x.textAlign = 'right'; x.fillText(`¥${p.toLocaleString('ja-JP')}`, W - pad, y);
    y += lh;
  }
  rule();
  const sum = (label, v, size = 32, w = 500) => {
    x.font = font(size, w);
    x.textAlign = 'left'; x.fillText(label, pad, y);
    x.textAlign = 'right'; x.fillText(`¥${v.toLocaleString('ja-JP')}`, W - pad, y); y += lh;
  };
  sum('小計', sub);
  sum('消費税等 8%', tax);
  sum('合計', sub + tax, 40, 700);
  sum('お預り', Math.ceil((sub + tax) / 1000) * 1000);
  sum('お釣り', Math.ceil((sub + tax) / 1000) * 1000 - sub - tax);
  // 紙の端のギザギザ
  x.fillStyle = '#0b0b0c';
  for (let i = 0; i < W; i += 20) { x.beginPath(); x.moveTo(i, H); x.lineTo(i + 10, H - 10); x.lineTo(i + 20, H); x.fill(); }
  return new Promise(res => c.toBlob(b => res(b), 'image/png'));
}
