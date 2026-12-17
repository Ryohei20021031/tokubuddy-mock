// 商品・クーポン種別・デモユーザーなどの固定データ。商品・人物はすべて架空。

export const APP_VERSION = '1.1.0';
export const STORE_KEY = 'tokubuddy-mock-v1';
export const BONUS = 25; // おすそわけ・おすすめしたクーポンが使われたときに贈り主へ入るポイント

export const PRODUCTS = {
  yog:   { brand: 'MORU',    name: 'なめらかヨーグルト', size: '400g',  cat: 'ヨーグルト',   price: 198, pt: 80,  color: '#1F4E96' },
  tea:   { brand: 'SUI',     name: '香ばし麦茶',         size: '600ml', cat: '麦茶',         price: 138, pt: 60,  color: '#B56F17' },
  sauce: { brand: 'TOMATO+', name: '完熟トマトソース',   size: '280g',  cat: 'パスタソース', price: 298, pt: 100, color: '#C7361D' },
  soap:  { brand: 'LINO',    name: '泡ハンドソープ',     size: '250ml', cat: 'ハンドソープ', price: 398, pt: 120, color: '#14735F' },
  gran:  { brand: 'HARE',    name: 'ナッツグラノーラ',   size: '350g',  cat: 'グラノーラ',   price: 448, pt: 90,  color: '#5B4280' },
  soup:  { brand: 'NOKO',    name: 'かぼちゃポタージュ', size: '150g',  cat: 'スープ',       price: 258, pt: 70,  color: '#CF7F12' },
};

// 販促の目的に応じた8種類。share / recommend は生活者どうしの受け渡しで生まれる。
export const TYPES = {
  // label：メーカー向けの分類名（管理画面だけで使う）／ cond：生活者に見せる条件 ／ note：詳細画面の説明
  trial:     { label: 'トライアル', group: 'new',    cond: 'はじめて購入する方',     note: 'この商品をはじめて購入する方に向けたクーポンです。' },
  switch:    { label: 'スイッチ',   group: 'new',    cond: 'ほかの商品から乗りかえる方', note: 'ふだん使っている商品から、この商品に乗りかえる方に向けたクーポンです。' },
  repeat:    { label: 'リピート',   group: null,     cond: '2回目以降の購入で',      note: '前回の購入ありがとうございます。2回目以降の購入にも使えます。' },
  comeback:  { label: 'カムバック', group: null,     cond: '久しぶりに購入する方',   note: 'しばらく購入のなかった方に向けたクーポンです。' },
  set:       { label: 'セット購入', group: null,     cond: '一緒に買うと',          note: '対象の商品をすべて同じレシートで購入すると、ポイントが入ります。' },
  mileage:   { label: 'マイレージ', group: null,     cond: '購入回数に応じて',       note: '期間中に決まった回数を購入すると、まとめてポイントが入ります。' },
  share:     { label: 'おすそわけ', group: 'friend', cond: '友だちから届いたクーポン', note: '友だちから譲られたクーポンです。使うと、贈ってくれた人にもポイントが入ります。' },
  recommend: { label: 'おすすめ',   group: 'friend', cond: '友だちのおすすめ',       note: 'この商品を使った友だちからのおすすめです。使うと、すすめてくれた人にもポイントが入ります。' },
};
export const TAGS = { new: 'はじめての方限定', friend: '友だちから' };

export const USERS = {
  A: { name: 'はるさん', short: 'は', color: '#2E6B57' },
  B: { name: 'みおさん', short: 'み', color: '#C8553D' },
  C: { name: 'そらさん', short: 'そ', color: '#3D6AA8' },
};
export const ACTORS = ['A', 'B', 'C'];
export const SYSTEM = 'D'; // メーカーからの配布

// レシートに載る対象外商品（サンプルレシート用）
export const OTHER_ITEMS = [
  ['食パン 6枚切', 168], ['たまご 10個入', 278], ['バナナ', 158], ['牛乳 1000ml', 228],
  ['豆腐 3個パック', 98], ['キャベツ', 198], ['ティッシュ 5箱', 348],
];

export const STORES = ['まちかどマート 駅前店', 'まちかどマート 本町店', 'フレッシュいちば 中央店'];

export const dayKey = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);

export function initialState() {
  const d = dayKey();
  let id = 0;
  const c = (owner, key, type, days, extra = {}) => ({
    id: ++id, key, type, owner, from: SYSTEM, via: 'issue', pt: extra.pt ?? PRODUCTS[key].pt,
    until: d + days, status: 'active', at: Date.now() - (20 - id) * 3600e3, ...extra,
  });
  const coupons = [
    c('A', 'yog', 'trial', 2),
    c('A', 'sauce', 'trial', 6, { from: 'B', via: 'share' }),
    c('A', 'tea', 'comeback', 5),
    c('A', 'soap', 'switch', 9),
    c('A', 'gran', 'set', 12, { set: ['gran', 'yog'], pt: 150 }),
    c('A', 'soup', 'mileage', 20, { need: 3, count: 1, pt: 200 }),
    c('B', 'tea', 'repeat', 7, { pt: 40 }),
    c('B', 'soap', 'trial', 10),
    c('B', 'yog', 'trial', 4, { from: 'C', via: 'recommend' }),
    c('C', 'gran', 'trial', 8),
    c('C', 'sauce', 'switch', 11),
    c('C', 'soup', 'trial', 3),
  ];
  return {
    v: 1, user: 'A', seq: id, onboarded: false,
    points: { A: 1240, B: 680, C: 520 },
    coupons, ledger: [], receipts: [], events: [], links: [], claimed: [],
    sort: 'due', filter: 'all',
  };
}

// メーカー管理画面のベースライン（直近14日の全体値）。決まった種から毎回同じ値を作る。
export function makerBaseline() {
  let s = 20261217;
  const rnd = () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6D2B79F5 | 0, ((s ^ (s >>> 7)) >>> 0) / 4294967296));
  const days = [];
  const today = dayKey();
  const keys = Object.keys(PRODUCTS);
  for (let i = 13; i >= 0; i--) {
    const day = today - i;
    const row = { day, by: {} };
    keys.forEach((k, j) => {
      const base = [210, 160, 120, 95, 130, 105][j];
      const wave = 1 + 0.25 * Math.sin((13 - i + j) / 2.1);
      const issued = Math.round(base * wave * (0.85 + rnd() * 0.3));
      const shared = Math.round(issued * (0.14 + rnd() * 0.06));
      const recommended = Math.round(issued * (0.06 + rnd() * 0.04));
      const direct = Math.round(issued * (0.17 + rnd() * 0.05));
      const via = Math.round((shared + recommended) * (0.42 + rnd() * 0.12));
      const fresh = Math.round(direct * 0.38 + via * 0.71);
      row.by[k] = { issued, shared, recommended, direct, via, fresh };
    });
    days.push(row);
  }
  return days;
}
