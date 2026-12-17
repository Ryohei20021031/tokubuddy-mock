// 状態の保存（localStorage）と画像の保存（IndexedDB）、クーポンの操作。
import { STORE_KEY, BONUS, PRODUCTS, ACTORS, SYSTEM, USERS, initialState, dayKey } from './data.js';

let state = load();
const listeners = new Set();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && s.v === 1 && Array.isArray(s.coupons)) return s;
  } catch {}
  return initialState();
}
export const S = () => state;
export function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch {}
  listeners.forEach(fn => fn());
}
export function onChange(fn) { listeners.add(fn); }
export function resetAll() {
  const keep = state.onboarded;
  state = initialState();
  state.onboarded = keep;
  save();
  return idbClear();
}
// 別タブでの変更を反映（表示中のユーザーは保つ）
window.addEventListener('storage', e => {
  if (e.key !== STORE_KEY || !e.newValue) return;
  const user = state.user;
  state = load(); state.user = user;
  listeners.forEach(fn => fn());
});

/* ---------- IndexedDB（レシート画像） ---------- */
let dbp;
function db() {
  if (!('indexedDB' in window)) return Promise.reject(new Error('no idb'));
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open('tokubuddy-mock', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('images');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('images', mode);
    const out = fn(t.objectStore('images'));
    t.oncomplete = () => res(out?.result);
    t.onerror = () => rej(t.error);
  });
}
export const putImage = (id, blob) => tx('readwrite', s => s.put(blob, id)).catch(() => {});
export const getImage = id => tx('readonly', s => s.get(id)).catch(() => null);
const idbClear = () => tx('readwrite', s => s.clear()).catch(() => {});

/* ---------- 参照 ---------- */
export const today = () => dayKey();
export const fmt = n => Number(n).toLocaleString('ja-JP');
export function dateLabel(day, withYear = false) {
  const d = new Date(day * 86400000);
  return (withYear ? d.getUTCFullYear() + '/' : '') + (d.getUTCMonth() + 1) + '/' + d.getUTCDate();
}
export function timeLabel(ts) {
  const d = new Date(ts);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
export function activeCoupons(user = state.user) {
  const t = today();
  const list = state.coupons.filter(c => c.owner === user && c.status === 'active' && c.until >= t);
  const by = state.sort === 'pt' ? (a, b) => b.pt - a.pt || a.until - b.until
    : state.sort === 'new' ? (a, b) => b.at - a.at
    : (a, b) => a.until - b.until || b.pt - a.pt;
  return list.sort(by);
}
export const coupon = id => state.coupons.find(c => c.id === Number(id));
export const typeKey = c => (c.via === 'share' || c.via === 'recommend') ? c.via : c.type;

function event(kind, extra) {
  state.events.push({ ts: Date.now(), kind, user: state.user, ...extra });
  if (state.events.length > 2000) state.events.splice(0, state.events.length - 2000);
}

/* ---------- 操作 ---------- */
export function setUser(u) { if (ACTORS.includes(u)) { state.user = u; save(); } }

// 端末内のデモユーザーにおすそわけ
export function transfer(id, to) {
  const c = coupon(id);
  if (!c || c.owner !== state.user || c.status !== 'active' || !ACTORS.includes(to) || to === state.user) return null;
  const from = state.user;
  Object.assign(c, { owner: to, from, via: 'share', at: Date.now(), fresh: true });
  event('share', { key: c.key, type: c.type, from, to });
  save();
  return c;
}

// リンクでおすそわけ（別の端末へ）
export function makeLink(id) {
  const c = coupon(id);
  if (!c || c.owner !== state.user || c.status !== 'active') return null;
  const token = crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
  const payload = { i: token, k: c.key, t: c.type, p: c.pt, u: c.until, f: state.user, n: USERS_NAME(state.user), s: c.set, m: c.need };
  c.status = 'linked';
  state.links.unshift({ token, couponId: c.id, from: state.user, at: Date.now() });
  event('share', { key: c.key, type: c.type, from: state.user, to: 'link' });
  save();
  return encode(payload);
}
const USERS_NAME = k => USERS[k]?.name ?? 'お友だち';
export function encode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let bin = ''; bytes.forEach(b => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function decode(str) {
  try {
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
    const obj = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, ch => ch.charCodeAt(0))));
    if (!obj || !PRODUCTS[obj.k] || typeof obj.p !== 'number') return null;
    return obj;
  } catch { return null; }
}
export function claim(p) {
  if (state.claimed.includes(p.i)) return { error: 'claimed' };
  if (p.u < today()) return { error: 'expired' };
  const fromLocal = ACTORS.includes(p.f) && p.f !== state.user ? p.f : null;
  const c = {
    id: ++state.seq, key: p.k, type: p.t, owner: state.user, from: fromLocal || 'X', fromName: p.n,
    via: 'share', pt: p.p, until: p.u, status: 'active', at: Date.now(), fresh: true,
    ...(p.s ? { set: p.s } : {}), ...(p.m ? { need: p.m, count: 0 } : {}),
  };
  // 同じ端末で開いたときは、元のクーポンを受け取った側へ移す
  const link = state.links.find(l => l.token === p.i);
  if (link) { const o = coupon(link.couponId); if (o) o.status = 'given'; link.to = state.user; }
  state.coupons.push(c);
  state.claimed.push(p.i);
  save();
  return { coupon: c };
}

// 使った商品を友だちにすすめる（相手に新しいクーポンが届く）
export function recommend(key, to) {
  if (!ACTORS.includes(to) || to === state.user || !PRODUCTS[key]) return null;
  const c = {
    id: ++state.seq, key, type: 'trial', owner: to, from: state.user, via: 'recommend',
    pt: PRODUCTS[key].pt, until: today() + 14, status: 'active', at: Date.now(), fresh: true,
  };
  state.coupons.push(c);
  event('recommend', { key, type: 'trial', from: state.user, to });
  save();
  return c;
}

/* ---------- レシートの照合と確定 ---------- */
// 照合できた商品キーから、使えるクーポンを判定する（保存はしない）
export function evaluate(matchedKeys, user = state.user) {
  const keys = new Set(matchedKeys);
  const results = [];
  for (const c of activeCoupons(user)) {
    if (c.type === 'set') {
      const ok = c.set.every(k => keys.has(k));
      if (ok) results.push({ c, kind: 'redeem', pt: c.pt });
      else if (c.set.some(k => keys.has(k))) results.push({ c, kind: 'partial', pt: 0, missing: c.set.filter(k => !keys.has(k)) });
    } else if (c.type === 'mileage') {
      if (keys.has(c.key)) {
        const next = (c.count || 0) + 1;
        results.push({ c, kind: next >= c.need ? 'redeem' : 'progress', pt: next >= c.need ? c.pt : 0, next });
      }
    } else if (keys.has(c.key)) {
      results.push({ c, kind: 'redeem', pt: c.pt });
    }
  }
  return results;
}

export function commitReceipt(rec) {
  if (state.receipts.some(r => r.id === rec.id)) return { error: 'duplicate' };
  const user = state.user, now = Date.now();
  const results = evaluate(rec.matched, user);
  const bought = new Set(state.receipts.filter(r => r.user === user).flatMap(r => r.matched));
  const credits = {}, issued = [];
  let total = 0;
  const add = (who, n, kind, c) => {
    state.points[who] = (state.points[who] || 0) + n;
    state.ledger.unshift({ who, n, kind, key: c.key, type: typeKey(c), couponId: c.id, other: kind === 'bonus' ? user : c.from, ts: now, receipt: rec.id });
  };
  for (const r of results) {
    const c = r.c;
    if (r.kind === 'progress') { c.count = r.next; continue; }
    if (r.kind !== 'redeem') continue;
    if (c.type === 'mileage') c.count = c.need;
    c.status = 'used'; c.usedAt = now;
    add(user, r.pt, 'purchase', c);
    total += r.pt;
    const viaFriend = (c.via === 'share' || c.via === 'recommend') && ACTORS.includes(c.from) && c.from !== user;
    if (viaFriend) { add(c.from, BONUS, 'bonus', c); credits[c.from] = (credits[c.from] || 0) + BONUS; }
    event('redeem', { key: c.key, type: c.type, via: c.via, from: c.from, pt: r.pt, fresh: !bought.has(c.key) });
    // トライアルを使った人には、次回用のリピートクーポンを届ける
    if (c.type === 'trial' || c.type === 'switch') {
      const n = {
        id: ++state.seq, key: c.key, type: 'repeat', owner: user, from: SYSTEM, via: 'issue',
        pt: Math.round(PRODUCTS[c.key].pt * 0.5 / 10) * 10, until: today() + 21, status: 'active', at: now + 1, fresh: true,
      };
      state.coupons.push(n); issued.push(n);
      event('issue', { key: n.key, type: 'repeat' });
    }
  }
  state.receipts.unshift({
    id: rec.id, user, ts: now, store: rec.store, date: rec.date, total: rec.total,
    lines: rec.lines, matched: rec.matched, pts: total, sample: !!rec.sample,
  });
  event('receipt', { pt: total, items: rec.matched.length });
  save();
  return { results, total, credits, issued, balance: state.points[user] };
}
export function markSeen(list) { let ch = false; list.forEach(c => { if (c.fresh) { c.fresh = false; ch = true; } }); if (ch) save(); }
export function setPref(k, v) { state[k] = v; save(); }
