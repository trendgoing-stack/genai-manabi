// 「さわってみよう」：しくみを確かめるための小さな模型。本物のモデルは動かさず、通信もしない。
// 解説のブロック { "type": "demo", "demo": "<id>" } から呼ぶ。id は DEMOS のキー（tools/validate-core.js の DEMO_IDS と合わせる）。
import { h, fill } from '../dom.js';

const pctText = (p) => (p >= 0.995 ? '100%' : p < 0.001 ? '0.1%未満' : `${(p * 100).toFixed(p < 0.1 ? 1 : 0)}%`);

/** 重み付きで1つ選ぶ @param {number[]} probs 合計1 */
function pick(probs) {
  let r = Math.random();
  for (let i = 0; i < probs.length; i++) {
    r -= probs[i];
    if (r < 0) return i;
  }
  return probs.length - 1;
}

/** 点数（ロジット）を温度つきで確率にする（ソフトマックス） */
function softmax(scores, temperature) {
  const m = Math.max(...scores);
  const e = scores.map((s) => Math.exp((s - m) / temperature));
  const sum = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / sum);
}

/** 候補と確率の棒グラフ。picked は選ばれた候補の位置、counts は回数（任意） */
function probBars(labels, probs, { picked = -1, counts = null } = {}) {
  return h(
    'ul',
    { class: 'demo-bars', 'aria-label': '候補と確率' },
    labels.map((label, i) =>
      h(
        'li',
        { class: 'demo-bar' + (i === picked ? ' is-picked' : '') },
        h('span', { class: 'demo-bar-label' }, label),
        h('span', { class: 'demo-bar-track', 'aria-hidden': 'true' }, h('span', { class: 'demo-bar-fill', style: `width:${Math.max(0.5, probs[i] * 100)}%` })),
        h('span', { class: 'demo-bar-value' }, pctText(probs[i]), counts ? h('span', { class: 'muted' }, `／${counts[i]}回`) : null),
      ),
    ),
  );
}

function slider(label, { min, max, step, value, format, onInput }) {
  const out = h('output', { class: 'demo-slider-value' }, format(value));
  const input = h('input', {
    type: 'range',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
    'aria-label': label,
    onInput: () => {
      out.textContent = format(Number(input.value));
      onInput(Number(input.value));
    },
  });
  return h('label', { class: 'demo-slider' }, h('span', null, label), input, out);
}

const tempWord = (t) => `${t.toFixed(1)}（${t <= 0.4 ? '低い：1位にかたよる' : t >= 1.4 ? '高い：ばらつく' : 'ふつう'}）`;

// ---- トークン分割 ----
// 模型の語彙：長い順に前から一致させる。語彙にない文字は1文字ずつに分ける（本物は学習データから語彙を作る）
const VOCAB = ['今日', '明日', '昨日', '天気', '晴れ', '曇り', '東京', '日本', '首都', '生成', 'AI', '人工', '知能', '言語', 'モデル', '学習', '文章', 'トークン', '予測', '確率', 'です', 'ます', 'でした', 'ました', 'こん', 'にち', 'ありがとう', 'ござい', 'する', 'した', 'して', 'いる', 'ない', 'から', 'まで', 'こと', 'もの', 'これ', 'それ', 'あれ', 'は', 'が', 'を', 'に', 'の', 'で', 'と', 'も', 'へ', 'や', 'か', 'ね', 'よ', 'な', '、', '。', 'the', 'ing', 'tion', 'un', 'er', 'ed', 'ly', 'token', 'model', 'learn', 'play', 'help', 'ful', 'is', 'a', ' '];
const VOCAB_SORTED = [...VOCAB].sort((a, b) => b.length - a.length);

function tokenize(text) {
  const out = [];
  let i = 0;
  while (i < text.length) {
    const hit = VOCAB_SORTED.find((v) => text.startsWith(v, i));
    if (hit) {
      out.push({ text: hit, id: 1000 + VOCAB.indexOf(hit), known: true });
      i += hit.length;
    } else {
      const ch = String.fromCodePoint(text.codePointAt(i));
      out.push({ text: ch, id: 5000 + text.codePointAt(i), known: false });
      i += ch.length;
    }
  }
  return out;
}

function tokenizerDemo() {
  const result = h('div', { class: 'demo-tokens', 'aria-live': 'polite' });
  const info = h('p', { class: 'muted small' });
  const input = h('input', { type: 'text', class: 'input', value: '今日の東京の天気は晴れです。', maxlength: '60', 'aria-label': '分割する文章' });
  const draw = () => {
    const tokens = tokenize(input.value);
    fill(result, tokens.map((t, i) => h('span', { class: `demo-token is-c${i % 4}` + (t.known ? '' : ' is-unknown') }, h('span', { class: 'demo-token-text' }, t.text === ' ' ? '␣' : t.text), h('span', { class: 'demo-token-id' }, t.id))));
    info.textContent = input.value ? `${[...input.value].length}文字 → ${tokens.length}トークン。点線の枠は、語彙に無かったので1文字ずつに分けたもの。` : '文章を入力してください。';
  };
  input.addEventListener('input', draw);
  draw();
  const sample = (text) => h('button', { type: 'button', class: 'chip', onClick: () => { input.value = text; draw(); } }, text);
  return [
    h('p', null, '文章を入れると、トークンに分けて番号（ID）を付けます。'),
    input,
    h('div', { class: 'chips' }, sample('生成AIは文章を予測します'), sample('ありがとうございました'), sample('unhelpful learner')),
    result,
    info,
    h('p', { class: 'muted small' }, 'これは70語ほどの語彙しか持たない模型です。本物のトークナイザーは数万〜数十万の語彙を持ち、分け方や番号もモデルごとに違います。'),
  ];
}

// ---- 次のトークンを選ぶ（温度） ----
const NEXT = { context: '今日の天気は', labels: ['晴れ', '曇り', '雨', '良い', '雪', 'カレー'], scores: [3.2, 2.4, 2.1, 1.5, 0.6, -1.5] };

function samplingDemo() {
  let temperature = 1;
  let picked = -1;
  let counts = null;
  const bars = h('div');
  const result = h('p', { class: 'demo-result', 'aria-live': 'polite' });
  const draw = () => {
    const probs = softmax(NEXT.scores, temperature);
    fill(bars, probBars(NEXT.labels, probs, { picked, counts }));
    fill(result, picked >= 0 ? [NEXT.context, h('b', null, NEXT.labels[picked])] : counts ? '100回選んだ回数を、棒の右に表示しました。' : `「${NEXT.context}」の次に来るトークンを選びます。`);
  };
  draw();
  return [
    h('p', null, `「${NEXT.context}」の続きの候補に、モデルが付けた点数を確率に直したものです。温度を変えると、確率の差が変わります。`),
    slider('温度', { min: 0.1, max: 2, step: 0.1, value: temperature, format: tempWord, onInput: (v) => { temperature = v; picked = -1; counts = null; draw(); } }),
    bars,
    h(
      'div',
      { class: 'demo-actions' },
      h('button', { type: 'button', class: 'btn', onClick: () => { counts = null; picked = pick(softmax(NEXT.scores, temperature)); draw(); } }, '1つ選ぶ'),
      h('button', {
        type: 'button',
        class: 'btn',
        onClick: () => {
          const probs = softmax(NEXT.scores, temperature);
          counts = NEXT.labels.map(() => 0);
          for (let i = 0; i < 100; i++) counts[pick(probs)]++;
          picked = -1;
          draw();
        },
      }, '100回選ぶ'),
    ),
    result,
    h('p', { class: 'muted small' }, '候補と点数は説明用に作ったものです。本物のモデルは、語彙のすべてのトークン（数万以上）に点数を付けます。'),
  ];
}

// ---- 1つずつ足して文章にする（自己回帰） ----
// 模型：直前のトークンだけを見て、次の候補と確率を返す表（本物は、それまでの文章全体を見て計算する）
const SUBJECT = [['おじいさん', 0.5], ['おばあさん', 0.3], ['一匹の猫', 0.2]];
const AFTER_SUBJECT = [['が', 0.8], ['と', 0.2]];
const END = '（終わり）';
const CHAIN = {
  'むかしむかし': [['、', 0.9], ['の', 0.1]],
  'の': [['話です', 0.6], ['ことです', 0.4]],
  '、': [['あるところに', 0.5], ['小さな村に', 0.3], ['山のふもとに', 0.2]],
  'あるところに': SUBJECT,
  '小さな村に': SUBJECT,
  '山のふもとに': SUBJECT,
  'おじいさん': AFTER_SUBJECT,
  'おばあさん': AFTER_SUBJECT,
  '一匹の猫': AFTER_SUBJECT,
  'と': [['おばあさん', 0.4], ['おじいさん', 0.3], ['一匹の猫', 0.3]],
  'が': [['住んでいました', 0.6], ['暮らしていました', 0.3], ['踊っていました', 0.1]],
  '住んでいました': [['。', 1]],
  '暮らしていました': [['。', 1]],
  '踊っていました': [['。', 1]],
  '話です': [['。', 1]],
  'ことです': [['。', 1]],
  '。': [[END, 1]],
};
const MAX_TOKENS = 14;

/** 確率に温度をかける（p^(1/T) を合計1に直す） */
function withTemperature(cands, temperature) {
  const w = cands.map(([, p]) => Math.pow(p, 1 / temperature));
  const sum = w.reduce((a, b) => a + b, 0);
  return w.map((x) => x / sum);
}

function generateDemo() {
  let temperature = 1;
  let tokens = ['むかしむかし'];
  let done = false;
  const text = h('p', { class: 'demo-text', 'aria-live': 'polite' });
  const bars = h('div');
  const status = h('p', { class: 'muted small' });
  const stepBtn = h('button', { type: 'button', class: 'btn primary' }, '次のトークンを足す');
  const allBtn = h('button', { type: 'button', class: 'btn' }, '最後まで');

  const step = () => {
    if (done) return false;
    const cands = CHAIN[tokens[tokens.length - 1]];
    const next = cands[pick(withTemperature(cands, temperature))][0];
    if (next === END || tokens.length >= MAX_TOKENS) done = true;
    else tokens.push(next);
    return !done;
  };
  const draw = () => {
    fill(text, tokens.map((t, i) => h('span', { class: `demo-token is-c${i % 4}` + (i === tokens.length - 1 && i ? ' is-new' : '') }, t)));
    const cands = CHAIN[tokens[tokens.length - 1]];
    if (done) {
      fill(bars);
      status.textContent = tokens.length >= MAX_TOKENS ? `長さの上限（${MAX_TOKENS}トークン）に達したので止めました。` : `「終わり」を表すトークンが選ばれたので、ここで止まります（${tokens.length}トークン）。`;
    } else {
      fill(bars, h('p', { class: 'small' }, h('b', null, `「${tokens[tokens.length - 1]}」の次の候補`)), probBars(cands.map(([t]) => t), withTemperature(cands, temperature)));
      status.textContent = '確率に従って1つ選び、文章の末尾に足します。足したら、もう一度候補を計算します。';
    }
    stepBtn.disabled = done;
    allBtn.disabled = done;
  };
  stepBtn.addEventListener('click', () => { step(); draw(); });
  allBtn.addEventListener('click', () => { while (step()); draw(); });
  draw();
  return [
    h('p', null, '「むかしむかし」に続く文章を、トークンを1つずつ足して作ります。'),
    slider('温度', { min: 0.2, max: 2, step: 0.1, value: temperature, format: tempWord, onInput: (v) => { temperature = v; draw(); } }),
    text,
    bars,
    h('div', { class: 'demo-actions' }, stepBtn, allBtn, h('button', { type: 'button', class: 'btn', onClick: () => { tokens = ['むかしむかし']; done = false; draw(); } }, 'やり直す')),
    status,
    h('p', { class: 'muted small' }, 'この模型は直前のトークンしか見ていません。本物のモデルは、それまでの文章全体を見て次の候補を計算します。'),
  ];
}

/** SVG の要素を作る（h() は HTML 用なので別に持つ） */
function svg(tag, attrs, ...children) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs ?? {})) if (v != null) el.setAttribute(k, String(v));
  for (const c of children.flat()) if (c != null) el.append(c);
  return el;
}

// ---- 言葉の地図（埋め込み） ----
// 模型：言葉を2つの数（横・縦の位置）で表したもの。本物の埋め込みは数百〜数千個の数を使い、位置は学習で決まる
const WORDS = [
  ['犬', 20, 22, 0], ['猫', 27, 29, 0], ['うさぎ', 15, 33, 0], ['ライオン', 31, 17, 0],
  ['りんご', 71, 23, 1], ['みかん', 79, 28, 1], ['パン', 67, 34, 1], ['カレー', 77, 39, 1],
  ['車', 24, 73, 2], ['電車', 31, 80, 2], ['自転車', 16, 81, 2], ['飛行機', 35, 68, 2],
  ['晴れ', 73, 72, 3], ['雨', 80, 78, 3], ['雪', 86, 71, 3], ['曇り', 71, 85, 3],
];

function embeddingDemo() {
  let selected = 1;
  const map = h('div', { class: 'demo-map' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': '言葉を選ぶ' });
  const result = h('div', { 'aria-live': 'polite' });
  const nearest = (i) =>
    WORDS.map((w, j) => ({ j, d: Math.hypot(w[1] - WORDS[i][1], w[2] - WORDS[i][2]) }))
      .filter((x) => x.j !== i)
      .sort((a, b) => a.d - b.d);
  const draw = () => {
    const [word, x, y] = WORDS[selected];
    const near = nearest(selected);
    const top = near.slice(0, 3);
    const far = near[near.length - 1];
    fill(
      map,
      svg(
        'svg',
        { viewBox: '0 0 100 100', role: 'img', 'aria-label': '言葉を点で表した地図。意味の近い言葉が近くに集まっている' },
        top.map(({ j }) => svg('line', { x1: x, y1: y, x2: WORDS[j][1], y2: WORDS[j][2], class: 'demo-map-line' })),
        WORDS.map(([w, wx, wy, group], j) => {
          const g = svg('g', { class: `demo-map-word is-g${group}` + (j === selected ? ' is-on' : top.some((t) => t.j === j) ? ' is-near' : '') }, svg('circle', { cx: wx, cy: wy, r: j === selected ? 2.4 : 1.6 }), svg('text', { x: wx, y: wy - 3.2, 'text-anchor': 'middle' }, w));
          g.addEventListener('click', () => { selected = j; draw(); });
          return g;
        }),
      ),
    );
    fill(chips, WORDS.map(([w], j) => h('button', { type: 'button', class: 'chip' + (j === selected ? ' is-on' : ''), 'aria-pressed': String(j === selected), onClick: () => { selected = j; draw(); } }, w)));
    fill(
      result,
      h('p', null, h('b', null, `「${word}」`), ` の位置は（${x}, ${y}）。近い言葉：`, top.map(({ j, d }, i) => [i ? '、' : '', h('b', null, WORDS[j][0]), `（距離${d.toFixed(0)}）`]), '。'),
      h('p', { class: 'muted small' }, `いちばん遠い言葉は「${WORDS[far.j][0]}」（距離${far.d.toFixed(0)}）。`),
    );
  };
  draw();
  return [
    h('p', null, '言葉を選ぶと、地図の上で近くにある言葉を3つ線で結びます。'),
    map,
    chips,
    result,
    h('p', { class: 'muted small' }, 'これは、言葉を2つの数で表した模型で、位置は説明用に手で決めました。本物の埋め込みは数百〜数千個の数を使い、位置は学習で決まります。'),
  ];
}

// ---- 坂を下って最小を探す（勾配降下） ----
// 模型：パラメータが1つだけのモデル。損失 = 0.5 × (w − 2)²、傾き = w − 2
const lossOf = (w) => 0.5 * (w - 2) ** 2;
const W_MIN = -4;
const W_MAX = 8;
const rateWord = (r) => `${r.toFixed(2)}（${r < 0.3 ? '小さい：少しずつ進む' : r <= 1 ? 'ほどよい' : r < 2 ? '大きい：谷を行ったり来たり' : '大きすぎ：谷に近づけない。さらに大きいと離れていく'}）`;

function descentDemo() {
  let rate = 0.2;
  let w = -3.5;
  let trail = [w];
  const chart = h('div', { class: 'demo-chart' });
  const status = h('p', { 'aria-live': 'polite' });
  const sx = (v) => ((v - W_MIN) / (W_MAX - W_MIN)) * 300;
  const sy = (loss) => 150 - (Math.min(loss, 18) / 18) * 135;
  const curve = Array.from({ length: 61 }, (_, i) => W_MIN + (i * (W_MAX - W_MIN)) / 60).map((v) => `${sx(v).toFixed(1)},${sy(lossOf(v)).toFixed(1)}`).join(' ');
  const inside = (v) => v >= W_MIN && v <= W_MAX;
  const draw = () => {
    fill(
      chart,
      svg(
        'svg',
        { viewBox: '0 0 300 170', role: 'img', 'aria-label': '横がパラメータの値、縦が損失の曲線。谷の底が損失の最小' },
        svg('line', { x1: 0, y1: 150, x2: 300, y2: 150, class: 'demo-axis' }),
        svg('polyline', { points: curve, class: 'demo-curve' }),
        svg('line', { x1: sx(2), y1: 150, x2: sx(2), y2: 156, class: 'demo-axis' }),
        svg('text', { x: sx(2), y: 167, 'text-anchor': 'middle', class: 'demo-chart-text' }, '損失が最小'),
        svg('text', { x: 4, y: 12, class: 'demo-chart-text' }, '損失 ↑'),
        svg('text', { x: 296, y: 145, 'text-anchor': 'end', class: 'demo-chart-text' }, 'パラメータ →'),
        trail.slice(-12, -1).filter(inside).map((v) => svg('circle', { cx: sx(v), cy: sy(lossOf(v)), r: 3, class: 'demo-trail' })),
        inside(w) ? svg('circle', { cx: sx(w), cy: sy(lossOf(w)), r: 6, class: 'demo-ball' }) : null,
      ),
    );
    const steps = trail.length - 1;
    status.textContent = !inside(w)
      ? `${steps}歩目で、図の外へ出てしまいました（損失 ${lossOf(w).toFixed(1)}）。学習率が大きすぎます。`
      : lossOf(w) < 0.005
        ? `${steps}歩で、ほぼ谷の底に着きました（損失 ${lossOf(w).toFixed(3)}）。`
        : `${steps}歩目：パラメータ ${w.toFixed(2)}、損失 ${lossOf(w).toFixed(2)}、傾き ${(w - 2).toFixed(2)}`;
  };
  const step = (n) => {
    for (let i = 0; i < n && Math.abs(w) < 1e6; i++) {
      w -= rate * (w - 2); // 傾きと反対の向きへ、学習率 × 傾き だけ動かす
      trail.push(w);
    }
    draw();
  };
  draw();
  return [
    h('p', null, '丸がいまのパラメータです。「1歩進む」で、坂の傾きを見て、下る向きへ動かします。'),
    slider('学習率', { min: 0.05, max: 2.2, step: 0.05, value: rate, format: rateWord, onInput: (v) => { rate = v; } }),
    chart,
    h(
      'div',
      { class: 'demo-actions' },
      h('button', { type: 'button', class: 'btn primary', onClick: () => step(1) }, '1歩進む'),
      h('button', { type: 'button', class: 'btn', onClick: () => step(10) }, '10歩進む'),
      h('button', { type: 'button', class: 'btn', onClick: () => { w = -3.5; trail = [w]; draw(); } }, 'やり直す'),
    ),
    status,
    h('p', { class: 'muted small' }, 'これはパラメータが1つだけの模型です。本物のモデルは、数十億以上のパラメータを同時に、同じ考え方で少しずつ動かします。'),
  ];
}

// ---- どの言葉に注目しているか（注意機構） ----
// 模型：重みは説明用に手で決めたもの。本物のモデルでは学習で決まり、層や頭（ヘッド）ごとに違う
const ATT_TOKENS = ['猫', 'が', '魚', 'を', '見つけ', 'た', '。', 'それ', 'は', 'とても', '大き', 'かった', '。'];
const ATT_WEIGHTS = {
  7: { 2: 0.62, 0: 0.14, 4: 0.1, 7: 0.08, 3: 0.06 },
  4: { 0: 0.38, 2: 0.36, 3: 0.1, 1: 0.08, 4: 0.08 },
  10: { 7: 0.4, 2: 0.3, 9: 0.15, 10: 0.08, 8: 0.07 },
  2: { 0: 0.5, 2: 0.3, 1: 0.2 },
};

function attentionDemo() {
  let selected = 7;
  const sentence = h('div', { class: 'demo-att' });
  const bars = h('div', { 'aria-live': 'polite' });
  const draw = () => {
    const weights = ATT_WEIGHTS[selected];
    fill(
      sentence,
      ATT_TOKENS.map((t, i) => {
        const wgt = weights[i] ?? 0;
        const style = wgt ? `background: color-mix(in srgb, var(--accent) ${Math.round(wgt * 100)}%, transparent);` + (wgt > 0.45 ? 'color: var(--accent-text);' : '') : null;
        const inner = [h('span', null, t), h('span', { class: 'demo-att-w' }, wgt ? `${Math.round(wgt * 100)}%` : ' ')];
        return i in ATT_WEIGHTS
          ? h('button', { type: 'button', class: 'demo-att-token is-button' + (i === selected ? ' is-on' : ''), style, 'aria-pressed': String(i === selected), onClick: () => { selected = i; draw(); } }, inner)
          : h('span', { class: 'demo-att-token' + (i > selected ? ' is-future' : ''), style }, inner);
      }),
    );
    const order = Object.entries(weights).sort((a, b) => b[1] - a[1]);
    fill(bars, h('p', { class: 'small' }, h('b', null, `「${ATT_TOKENS[selected]}」が参考にしている言葉`)), probBars(order.map(([i]) => (Number(i) === selected ? `${ATT_TOKENS[i]}（自分）` : ATT_TOKENS[i])), order.map(([, v]) => v)));
  };
  draw();
  return [
    h('p', null, '枠の付いた言葉を選ぶと、その言葉が、前にあるどの言葉をどれだけ参考にしているかを、色の濃さで示します。'),
    sentence,
    bars,
    h('p', { class: 'muted small' }, '重みは説明用に手で決めたものです。本物のモデルでは学習で決まり、層ごと・並行する注意ごとに違う重みになります。薄く表示した言葉は、選んだ言葉より後ろにあるので、参考にできません。'),
  ];
}

// ---- 会話がコンテキストウィンドウを埋めていく ----
// 模型：窓の大きさもトークン数も説明用。あふれたら古い発言から外す（実際の扱いは製品によって違う）
const CTX_CAP = 160;
const CTX_RESERVE = 30; // 応答のために空けておく分
const CTX_SYSTEM = 15;
const CTX_TURNS = [
  ['私の名前はハナです。来月、京都へ旅行します。', 14, 'ハナさん、こんにちは。京都旅行、いいですね。', 16],
  ['2泊3日で、おすすめの回り方は？', 10, '1日目は東山、2日目は嵐山、3日目は伏見がおすすめです。それぞれの見どころは…', 28],
  ['雨の日でも楽しめる場所は？', 9, '博物館や、屋根のある錦市場がおすすめです。ほかにも…', 22],
  ['お土産は何がいい？', 7, '八つ橋や、抹茶のお菓子が定番です。日持ちするものなら…', 20],
  ['ところで、私の名前を覚えていますか？', 11, null, 12],
];

function contextDemo() {
  let turns = 0;
  const bar = h('div', { class: 'demo-ctx-bar', role: 'img' });
  const usage = h('p', { class: 'small', 'aria-live': 'polite' });
  const log = h('ol', { class: 'demo-msgs' });
  const sendBtn = h('button', { type: 'button', class: 'btn primary' });
  // いま窓に入っている発言を計算する
  const compute = () => {
    const msgs = [];
    const used = () => CTX_SYSTEM + msgs.filter((m) => !m.dropped).reduce((n, m) => n + m.tokens, 0);
    for (let i = 0; i < turns; i++) {
      const [q, qt, a, at] = CTX_TURNS[i];
      msgs.push({ role: 'user', text: q, tokens: qt, turn: i });
      // 応答の分を空けて入りきらなければ、古い発言から外す
      for (const m of msgs) {
        if (used() <= CTX_CAP - CTX_RESERVE) break;
        if (!m.dropped && m !== msgs[msgs.length - 1]) m.dropped = true;
      }
      const nameVisible = !msgs[0].dropped;
      msgs.push({ role: 'assistant', text: a ?? (nameVisible ? 'はい、ハナさんですね。' : '申し訳ありません。お名前は、いま見えている会話の中にありません。'), tokens: at, turn: i });
    }
    return { msgs, used: used() };
  };
  const draw = () => {
    const { msgs, used } = compute();
    const seg = (cls, tokens, label) => h('span', { class: `demo-ctx-seg ${cls}`, style: `width:${(tokens / CTX_CAP) * 100}%`, title: label });
    fill(bar, seg('is-system', CTX_SYSTEM, 'システムプロンプト'), msgs.filter((m) => !m.dropped).map((m) => seg(`is-${m.role}`, m.tokens, m.text)));
    bar.setAttribute('aria-label', `コンテキストウィンドウの使用量 ${used} / ${CTX_CAP} トークン`);
    const dropped = msgs.filter((m) => m.dropped).length;
    usage.textContent = `使用 ${used} / ${CTX_CAP} トークン` + (dropped ? `。古い発言 ${dropped}件が窓に入りきらず、モデルには見えていません。` : '。');
    fill(
      log,
      h('li', { class: 'demo-msg is-system' }, h('span', { class: 'demo-msg-role' }, `システムプロンプト・${CTX_SYSTEM}`), 'あなたは親切な旅行の相談相手です。'),
      msgs.map((m) => h('li', { class: `demo-msg is-${m.role}` + (m.dropped ? ' is-dropped' : '') }, h('span', { class: 'demo-msg-role' }, `${m.role === 'user' ? '利用者' : 'AI'}・${m.tokens}${m.dropped ? '・窓の外' : ''}`), m.text)),
    );
    sendBtn.textContent = turns < CTX_TURNS.length ? `次の発言を送る（${turns + 1}/${CTX_TURNS.length}）` : '会話はここまで';
    sendBtn.disabled = turns >= CTX_TURNS.length;
  };
  sendBtn.addEventListener('click', () => { turns++; draw(); });
  draw();
  return [
    h('p', null, '発言を送るたびに、それまでの会話がすべて窓に入ります。最後の質問まで進めて、何が起こるかを確かめてください。'),
    bar,
    usage,
    log,
    h('div', { class: 'demo-actions' }, sendBtn, h('button', { type: 'button', class: 'btn', onClick: () => { turns = 0; draw(); } }, 'やり直す')),
    h('p', { class: 'muted small' }, '窓の大きさ（160トークン）と各発言のトークン数は説明用です。実際の窓はずっと大きく、あふれたときの扱い（古い発言を外す、要約する、エラーにする）は製品によって違います。'),
  ];
}

// ---- 質問に近い資料を選ぶ（RAG） ----
// 模型：近さの点数は説明用に手で決めたもの。本物は、質問と資料の埋め込み（ベクトル）の近さを計算する
const RAG_DOCS = ['開館時間：平日は9時から20時、土曜・日曜・祝日は17時まで。', '貸出：1人10冊まで借りられます。期間は2週間です。', '延長：次の予約が入っていなければ、1回だけ期間を延ばせます。', '駐車場：30台分あります。利用者は2時間まで無料です。', '学習室：予約制です。1回の利用は3時間までです。'];
const RAG_QUESTIONS = [
  ['日曜日は何時まで開いていますか？', [0.86, 0.22, 0.2, 0.38, 0.41]],
  ['借りた本を、もう少し長く読みたい', [0.25, 0.74, 0.81, 0.1, 0.3]],
  ['車で行っても大丈夫？', [0.35, 0.1, 0.08, 0.83, 0.2]],
];
const RAG_TOP = 2;

function retrievalDemo() {
  let selected = 1;
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': '質問を選ぶ' });
  const docs = h('ol', { class: 'demo-docs', 'aria-live': 'polite' });
  const prompt = h('pre', { class: 'demo-prompt', tabindex: '0' });
  const draw = () => {
    const [question, scores] = RAG_QUESTIONS[selected];
    const order = scores.map((s, i) => ({ s, i })).sort((a, b) => b.s - a.s);
    const top = order.slice(0, RAG_TOP);
    fill(chips, RAG_QUESTIONS.map(([q], i) => h('button', { type: 'button', class: 'chip' + (i === selected ? ' is-on' : ''), 'aria-pressed': String(i === selected), onClick: () => { selected = i; draw(); } }, q)));
    fill(
      docs,
      order.map(({ s, i }, rank) =>
        h(
          'li',
          { class: 'demo-doc' + (rank < RAG_TOP ? ' is-picked' : '') },
          h('span', { class: 'demo-doc-text' }, RAG_DOCS[i]),
          h('span', { class: 'demo-bar-track', 'aria-hidden': 'true' }, h('span', { class: 'demo-bar-fill', style: `width:${s * 100}%` })),
          h('span', { class: 'demo-bar-value' }, `近さ ${s.toFixed(2)}`, rank < RAG_TOP ? h('b', null, '　→ 渡す') : null),
        ),
      ),
    );
    prompt.textContent = ['次の資料だけをもとに、質問に答えてください。', '', ...top.map(({ i }, n) => `資料${n + 1}：${RAG_DOCS[i]}`), '', `質問：${question}`].join('\n');
  };
  draw();
  return [
    h('p', null, '図書館の利用案内（5つの資料）から、質問に近いものを2つ選んで、モデルへの入力に足します。質問を選んでください。'),
    chips,
    h('p', { class: 'small' }, h('b', null, '① 質問に近い順に並べる')),
    docs,
    h('p', { class: 'small' }, h('b', null, '② 上位2つを足して、モデルに渡す入力を作る')),
    prompt,
    h('p', { class: 'muted small' }, '近さの点数は説明用に手で決めたものです。本物は、質問と資料をそれぞれ埋め込み（ベクトル）にして、近さを計算します。2つ目の質問には「延長」という言葉が入っていませんが、意味が近いので見つかります。'),
  ];
}

// ---- ノイズから少しずつ絵にする（拡散モデル） ----
// 模型：12×12 の白黒の絵。完成の絵とノイズを混ぜる割合を変えているだけで、本物のようにノイズを予測してはいない
const DIFF_SIZE = 12;
const DIFF_STEPS = 8;
const DIFF_SHAPES = {
  'ハート': ['............', '............', '..###..###..', '.##########.', '.##########.', '.##########.', '..########..', '...######...', '....####....', '.....##.....', '............', '............'],
  '家': ['............', '.....##.....', '....####....', '...######...', '..########..', '.##########.', '..########..', '..##.##.##..', '..##.##.##..', '..########..', '..###..###..', '..###..###..'],
  '丸': ['............', '....####....', '..########..', '.##########.', '.##########.', '.##########.', '.##########.', '.##########.', '.##########.', '..########..', '....####....', '............'],
};

/** 種（シード）から決まる乱数。同じ種なら、同じノイズになる */
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function diffusionDemo() {
  let shape = 'ハート';
  let seed = 1;
  let step = 0;
  const canvas = h('canvas', { width: DIFF_SIZE, height: DIFF_SIZE, class: 'demo-canvas', role: 'img' });
  const status = h('p', { 'aria-live': 'polite' });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': '言葉で絵を指定する' });
  const nextBtn = h('button', { type: 'button', class: 'btn primary' }, 'ノイズを少し取り除く');
  const draw = () => {
    const rand = seededRandom(seed * 7919);
    // 最初のノイズによって、絵の位置が少し変わる（同じ言葉でも、ノイズが違えば違う絵になることの模型）
    const dx = Math.floor(rand() * 3) - 1;
    const dy = Math.floor(rand() * 3) - 1;
    const rows = DIFF_SHAPES[shape];
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(DIFF_SIZE, DIFF_SIZE);
    const mix = step / DIFF_STEPS;
    for (let y = 0; y < DIFF_SIZE; y++) {
      for (let x = 0; x < DIFF_SIZE; x++) {
        const on = rows[y - dy]?.[x - dx] === '#';
        const v = Math.round(mix * (on ? 240 : 35) + (1 - mix) * rand() * 255);
        img.data.set([v, v, v, 255], (y * DIFF_SIZE + x) * 4);
      }
    }
    ctx.putImageData(img, 0, 0);
    canvas.setAttribute('aria-label', step === DIFF_STEPS ? `「${shape}」の絵` : step === 0 ? 'ノイズだけの画像' : `ノイズの中から「${shape}」が現れかけている画像`);
    status.textContent = step === 0 ? `段階 0/${DIFF_STEPS}：ノイズだけの状態です。` : step < DIFF_STEPS ? `段階 ${step}/${DIFF_STEPS}：ノイズが減り、絵が現れてきました。` : `段階 ${step}/${DIFF_STEPS}：完成です。「ノイズを変える」で、同じ言葉から少し違う絵ができます。`;
    fill(chips, Object.keys(DIFF_SHAPES).map((name) => h('button', { type: 'button', class: 'chip' + (name === shape ? ' is-on' : ''), 'aria-pressed': String(name === shape), onClick: () => { shape = name; step = 0; draw(); } }, name)));
    nextBtn.disabled = step >= DIFF_STEPS;
  };
  nextBtn.addEventListener('click', () => { step++; draw(); });
  draw();
  return [
    h('p', null, '言葉を選び、「ノイズを少し取り除く」を何度か押して、ノイズだけの画像が絵になっていく様子を確かめてください。'),
    chips,
    canvas,
    h(
      'div',
      { class: 'demo-actions' },
      nextBtn,
      h('button', { type: 'button', class: 'btn', onClick: () => { step = DIFF_STEPS; draw(); } }, '最後まで'),
      h('button', { type: 'button', class: 'btn', onClick: () => { seed++; step = 0; draw(); } }, 'ノイズを変える'),
    ),
    status,
    h('p', { class: 'muted small' }, 'これは、完成の絵とノイズを混ぜる割合を変えているだけの模型です。本物の拡散モデルは、完成の絵を持っておらず、「この画像に含まれるノイズ」を予測して取り除くことを、くり返します。'),
  ];
}

const DEMOS = {
  diffusion: { title: 'ノイズから、少しずつ絵にする', render: diffusionDemo },
  context: { title: '会話が窓を埋めていく', render: contextDemo },
  retrieval: { title: '質問に近い資料を選んで渡す', render: retrievalDemo },
  tokenizer: { title: 'トークンに分けてみる', render: tokenizerDemo },
  sampling: { title: '温度を変えて、次のトークンを選ぶ', render: samplingDemo },
  generate: { title: '1つずつ足して文章を作る', render: generateDemo },
  embedding: { title: '言葉の地図で、近い言葉を探す', render: embeddingDemo },
  descent: { title: '坂を下って、損失の最小を探す', render: descentDemo },
  attention: { title: 'どの言葉に注目しているか', render: attentionDemo },
};

/** @param {{demo:string}} b */
export function renderDemo(b) {
  const d = DEMOS[b.demo];
  if (!d) return null;
  return h('section', { class: 'demo', 'aria-label': `さわってみよう：${d.title}` }, h('p', { class: 'demo-title' }, h('span', { class: 'demo-badge' }, 'さわってみよう'), d.title), d.render());
}
