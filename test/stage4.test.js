// 4面「10人の合唱」のしかけが、思ったとおりに働くか。
// node test/stage4.test.js [関門の番号(0〜5)] … 番号を書くと、その関門を10人で調べるところだけ。書かなければ、しかけのほうを調べる
const SIM = require("../js/sim.js"),
  { explore } = require("./explore.js"),
  { K } = SIM;
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
const ALL = Object.keys(SIM.CAST),
  part = id => SIM.CAST[id],
  // その子を入れた4人。ほかの3人は、はじめに決めた子
  teamWith = (ids, base = ["white", "green", "silver", "brown"]) => base.map(b => ids.find(id => part(id) === part(b)) || b);
// 区間 seg の x マス目(高さ y)に、who を先頭にして立たせる
function at(seg, x, y, o = {}) {
  const S = SIM.create({ stage: 3, team: o.team || teamWith([o.who].filter(Boolean), o.base) }),
    g = S.L.segs.find(s => s.name === seg);
  Object.assign(S, { x: g.x + x, y: g.base + y, from: g.base + y, front: g.x + x, n: o.gems || 0, beat: o.beat || 0, ward: o.ward || 0 });
  S.safe = { x: S.x, y: S.y };
  S.trail = S.trail.map(p => ({ ...p, x: S.x, y: S.y }));
  S.cp = S.L.bells.filter(b => b.x < S.x - 1).length - 1;
  S.meets = S.meets.map(m => ({ ...m, x: m.x < S.x && !o.meets ? 1e9 : m.x })); // 前の合流は、しなかったことに
  if (o.foes === false) S.foes = [];
  if (o.who) S.order = [o.who, ...S.order.filter(id => id !== o.who)];
  S.g = g;
  S.log = [];
  return S;
}
// f(S, i) が返すボタンで進める。until が真になったら、かかった秒を返す
function run(S, f, until, max = 900) {
  for (let i = 0; i < max; i++) {
    SIM.step(S, f(S, i) || {});
    for (const e of S.ev) S.log.push(e);
    S.ev.length = 0;
    if (until(S, i)) return i / 60;
  }
  return false;
}
const range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d),
  got = (S, k) => S.log.filter(e => e.k === k),
  // 跳んで、少しあとにもう一度押す(技を出す)
  hop =
    (n = 14, o = {}) =>
    (S, i) => ({ ...o, jump: i === 0 || i === n, held: i < n + 6 });

// ---- 関門: だれなら通れるか ----
const GATES = [
  ["いばらの庭", 2, 0, 0, q => q.x > 44, ["red", "pink", "white"]],
  ["とげの谷", 6, 0, 3, q => q.x > 31 && q.y > -0.1, ["black", "navy", "brown"]],
  ["風の門", 5, 0, 3, q => q.x > 24 && q.y < 2, ["green", "yellow", "silver"]],
  ["星と花のがけ", 8, 0, 6, q => q.x > 21 && q.y > 8.9, ["silver", "blue"]],
  ["くずれるいばら橋", 6, 0, 3, q => q.x > 44 && q.y > -0.1, ["red", "pink", "white"]],
  ["バスの空", 2, 0, 3, q => q.x > 42 && q.y > 7.9, ["black", "navy", "brown"]],
];
if (process.argv[2]) {
  const [seg, x, y, gems, ok, can] = GATES[process.argv[2]],
    pass = [];
  for (const who of ALL) {
    // レッドは、うしろで力をためられるように、動きの技がないイエローと2人で
    const red = who === "red",
      S = at(seg, x, y, { who: red ? "yellow" : who, gems, team: red ? ["red", "yellow", "silver", "brown"] : null });
    if (red) S.order = ["yellow", "red", "silver", "brown"];
    const seeds = can.includes(who) ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3];
    if (
      seeds.some(
        seed =>
          explore(S, {
            seed,
            tries: 10000,
            back: 60,
            parts: red ? ["S", "A"] : [part(who)],
            allow: q => (red ? (q.order[0] === "red" || q.order[0] === "yellow") && !q.hand : q.order[0] === who),
            until: q => q.ground && ok({ x: q.x - S.g.x, y: q.y - S.g.base }),
          }).ok,
      )
    )
      pass.push(who);
  }
  say(
    pass.sort().join() === can.slice().sort().join(),
    `${seg}: 1人で通れるのは ${pass}`,
    pass.length === can.length ? "" : `(思っていたのは ${can})`,
  );
  process.exit(bad ? 1 : 0);
}

// ---- ホワイトの明かり ----
{
  const S = at("いばらの庭", 4, 0, { who: "white", foes: false }),
    lit = [];
  run(
    S,
    (S, i) => ({ jump: S.ground || i % 12 === 0, held: true }),
    (S, i) => ((lit[i] = S.ward), i > 600),
  );
  const t = [1, 2, 3].map(n => lit.indexOf(n) / 60);
  say(
    S.ward === 3 && t[1] - t[0] >= 2 && t[1] - t[0] < 3 && t[2] - t[1] >= 2 && t[2] - t[1] < 3,
    "ホワイト: 空中でもう一度押すと、守りが1つともる。次は2秒あとで、3つまで",
    t.map(v => v.toFixed(1) + "秒").join("、"),
  );
  run(
    S,
    (S, i) => ({ swap: i === 0 ? "A" : null }),
    (S, i) => i > 1800,
  );
  say(S.ward === 3 && S.order[0] === "green", "守りは、入れかえても、30秒たっても消えない");
  run(
    S,
    () => ({ right: true }),
    S => S.x > S.g.x + 21,
  );
  say(
    S.ward === 2 && got(S, "flower").length === 1 && !S.lost,
    "守りがあれば、グリーンが先頭でも、いばらを花にかえて通れる",
    `のこり${S.ward}`,
  );
}
{
  const S = at("いばらの庭", 10, 0, { who: "green", foes: false });
  run(
    S,
    () => ({ right: true }),
    S => S.lost,
  );
  const x = S.x - S.g.x;
  say(
    S.lost === 1 && x < 15 && got(S, "prick").length === 1,
    "守りがないと、いばらにさわった子がはぐれて、手前にもどる",
    `x=${x.toFixed(1)}`,
  );
  run(
    S,
    () => ({ right: true }),
    (S, i) => i > 85,
  );
  say(S.lost === 1, "もどされたすぐあとに、もう一度さわっても、つづけてはぐれることはない");
}
// ---- いばらと、レッドの猛ダッシュ ----
{
  const n = range(4, 14, 1).filter(x => {
    const S = at("いばらの庭", x, 0, { who: "red", foes: false });
    S.order = ["green", "red", "silver", "brown"];
    return (
      run(
        S,
        (S, i) => ({ right: true, swap: i === 0 ? "S" : null }),
        S => S.x > S.g.x + 21,
        200,
      ) && !S.lost
    );
  }).length;
  say(n === 11, "レッド: 猛ダッシュの間は、いばらをはじきとばす", `${n}/11`);
}
// ---- ブラウンのにらみと、とげの雑音 ----
{
  const S = at("とげの谷", 12.4, 0, { who: "brown" });
  run(S, hop(), (S, i) => i > 30);
  const e = got(S, "scowl")[0],
    near = S.foes.filter(f => f.stone).length;
  say(e && e.r === 7 && near === 1, "ブラウン: 空中でもう一度押すと、7マスまでの雑音が石になる", `${near}つ`);
  const f = S.foes.find(f => f.stone) || S.foes[0],
    y = f.y;
  const t = run(
    S,
    () => ({}),
    () => !f.stone,
  );
  say(Math.abs(t + 0.5 - 3) < 0.3 && Math.abs(f.y - y) < 0.1, "石は3秒でとける。その間は動かない", `${(t + 0.5).toFixed(1)}秒`);
}
{
  const S = at("とげの谷", 5, 0, { who: "brown", foes: false }),
    up = [];
  run(
    S,
    () => ({}),
    (S, i) => ((up[i] = S.ch.brown.might), i > 60 * 14),
  );
  say(
    up.at(-1) === 3,
    "ブラウン: 先頭にいると、8拍ごとに力がたまる。3まで",
    [1, 2, 3].map(n => (up.indexOf(n) / 60).toFixed(1) + "秒").join("、"),
  );
  say(SIM.glareOf(S) === 10, "力がたまると、にらみが10マスまでとどく");
  const T = at("いばらの庭", 14, 0, { who: "brown", foes: false });
  T.ch.brown.might = 3;
  run(
    T,
    () => ({ right: true }),
    S => S.lost,
  );
  say(T.ch.brown.might === 0, "はぐれると、力ははじめから");
}
{
  // とげの雑音に、上からのる。ふつうの子はぶつかり、ブラックの踏みつけなら消える
  const drop = (who, o = {}) => {
    const S = at("とげの谷", 17.5, 3, { who, ward: o.ward });
    S.ground = false;
    S.coy = 0;
    if (o.calm) for (const f of S.foes) f.calm = 200;
    if (o.stone) for (const f of S.foes) f.stone = 200;
    run(
      S,
      (S, i) => ({ jump: !!o.press && i === 1 }),
      (S, i) => S.lost || S.popped || (o.stone && S.ground) || i > 60,
    );
    return S;
  };
  say(drop("green").lost === 1, "とげの雑音は、ふんでも消えない。ふんだ子がはぐれる");
  say(drop("black", { press: true }).popped === 1, "ブラックの踏みつけなら、消える");
  const w = drop("green", { ward: 1 });
  say(w.popped === 1 && !w.lost && w.ward === 0, "守りがあれば、1つ使って消す");
  say(!drop("green", { calm: true }).lost, "イエローがしずめた間は、さわってもぶつからない");
  const st = drop("green", { stone: true });
  say(st.ground && !st.lost && !st.popped, "石になっている間は、上に立てる");
}
// ---- オルガンの風 ----
{
  const miss = [];
  for (const who of ALL)
    for (const beat of range(0, 7.5, 0.5)) {
      const S = at("朝の島", 17, 0, { who, beat });
      const t = run(
        S,
        S => ({ right: S.x < S.g.x + 20.4 }),
        S => S.y > S.g.base + 6.3,
        600,
      );
      if (t === false || t > 5.2) miss.push(who + beat);
    }
  say(!miss.length, "オルガンの風: だれでも、どの拍から待っても、5秒までに上へ運ばれる", miss.join());
}
{
  const S = at("オルガンの坂", 3, 0),
    [p, q] = [false, true].map(late => S.L.pipes.find(p => p.late === late)),
    on = range(0, 7.9, 0.1).map(b => ((S.beat = b), [SIM.blowing(S, p), SIM.blowing(S, q)]));
  say(on.every(([a, b]) => a !== b) && on.filter(o => o[0]).length === 40, "2組の管は、4拍ずつ、かわりばんこにふく");
}
// ---- 四つの鈴の門 ----
// plan: どこから、だれを先頭にするか
function ring(team, plan, o = {}) {
  const S = at("四つの鈴の門", 2, 0, { team, foes: false, gems: 0 });
  let hold = 0;
  const t = run(
    S,
    S => {
      const x = S.x - S.g.x,
        y = S.y - S.g.base,
        want = plan.filter(q => x >= q[0]).at(-1)[1],
        I = { right: !(o.wait && x > 16 && S.t < o.wait * 60) };
      if (part(S.order[0]) !== want && !S.cool) I.swap = want;
      if (
        S.ground &&
        hold <= 0 &&
        [
          [10, 1],
          [15, 3],
          [20, 5],
        ].some(([a, h]) => x > a && x < a + 1.7 && y < h)
      )
        hold = 20 + (I.jump = 1);
      if (hold-- > 0) I.held = true;
      return I;
    },
    S => S.helps.some(h => h.by === "chime" && h.open),
    1200,
  );
  return { S, t };
}
{
  const good = [
      [0, "B"],
      [9.2, "T"],
      [15.4, "A"],
      [20.4, "S"],
    ],
    // シルバーの特大ジャンプは、鈴を飛びこすので、光を使ったあとで調べる
    all = [
      ["white", "green", "blue", "brown"],
      ["red", "yellow", "blue", "black"],
      ["pink", "green", "blue", "navy"],
      ["white", "yellow", "blue", "navy"],
    ];
  const res = all.map(team => ring(team, good)),
    t = res.map(r => {
      const c = got(r.S, "chime");
      return r.t && c.length === 4;
    });
  say(t.every(Boolean), "四つの鈴: 声の合う子で順に鳴らすと、門があく", res.map(r => r.t && r.t.toFixed(1) + "秒").join("、"));
  const w = ring(all[0], [
    [0, "B"],
    [9.2, "T"],
    [15.4, "T"],
    [20.4, "S"],
  ]);
  say(w.t === false && got(w.S, "clunk").length > 0, "声の合わない子がさわると、ひびかない音がして、門はあかない");
  const slow = ring(all[0], good, { wait: 14 });
  say(slow.t === false && got(slow.S, "hushed").length > 0, "8秒たつと、鈴のひびきが消える");
}
// ---- 途中で加わる子 ----
{
  const S = at("星と花のがけ", 30, 9, { team: ["red", "yellow", "blue", "black"], foes: false, meets: true });
  const right = () => ({ right: true });
  run(S, right, S => S.friends.length);
  say(
    SIM.line(S).length === 6 && S.friends.slice().sort().join() === "green,silver",
    "1つめの合流: アルトとテナーの、るすばんの子が加わる",
    S.friends.join(),
  );
  // 合流のあとで1人はぐれて、もどってくる
  const before = S.order[0];
  S.foes = [{ x: S.x + 2, y: S.y, x0: S.x + 2, y0: S.y, type: "z", vx: 0, vy: 0, i: 0, dead: false, calm: 0, stone: 0, lag: 0, p: 0 }];
  run(S, right, S => S.lost);
  S.foes = [];
  say(!S.order.includes(before) && S.friends.length === 2, "はぐれるのは、先頭の4人だけ。加わった子は、列にのこる");
  run(
    S,
    () => ({}),
    S => S.order.length === 4,
    1200,
  );
  say(
    S.order.at(-1) === before && SIM.line(S).slice(4).join() === S.friends.join(),
    "もどってきた子は、加わった子の前にならぶ",
    SIM.line(S).join(),
  );
  SIM.retry(S);
  run(
    S,
    () => ({}),
    (S, i) => i > 40,
  );
  say(SIM.line(S).length === 6, "鐘からやり直しても、加わった子はついてくる");
}
{
  // 10人そろったあと: 橋がかかり、雑音が歌で消え、舞台に並ぶ
  const S = at("虹の橋", 1, 0, { meets: true });
  S.meets.forEach(m => (m.x = Math.min(m.x, S.g.x + 6)));
  const T = S.L.segs.at(-1);
  const t = run(
    S,
    S => ({ right: true, jump: S.ground && S.x > T.x + 26, held: true }),
    S => S.phase === "goal",
    3600,
  );
  say(
    t !== false && !S.lost && SIM.line(S).length === 10,
    "10人そろうと、虹の橋がかかって、歩いて舞台まで行ける",
    `${t && t.toFixed(0)}秒`,
  );
  const song = got(S, "pop").filter(e => e.by === "song").length;
  say(song === S.foes.filter(f => f.x0 > S.g.x).length, "道の雑音は、近づくだけで、歌で消える", `${song}`);
  run(
    S,
    () => ({}),
    (S, i) => i > 90,
  );
  const G = S.L.goal,
    P = SIM.line(S).map(id => SIM.child(S, id)),
    front = P.filter(c => Math.abs(c.y - G.y) < 0.01).length,
    gap = Math.min(...P.flatMap((a, i) => P.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y))));
  say(
    front === 4 && P.length - front === 6 && gap > 1.1,
    "舞台では、前に4人、うしろのひな壇に6人",
    `いちばん近い2人の間 ${gap.toFixed(1)}`,
  );
}
{
  // 合流の所を、高く飛びこしても、加わる
  const S = at("星と花のがけ", 37, 9, { meets: true });
  Object.assign(S, { y: S.y + 6, vx: 6, vy: 6, ground: false, coy: 0 });
  run(
    S,
    () => ({ right: true }),
    S => S.ground,
  );
  say(S.x > S.g.x + 41 && S.friends.length === 2, "合流の所を飛びこしても、ちゃんと加わる");
}
console.log(bad ? `思ったのと違うところ: ${bad}` : "すべて思ったとおり");
process.exit(bad ? 1 : 0);
