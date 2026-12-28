// 3面「夜明けの時計塔」のしかけが、思ったとおりに働くか。だれなら通れて、どれくらい余裕があるか
const SIM = require("../js/sim.js"),
  { teamOf } = require("./explore.js");
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
const ALL = ["red", "pink", "green", "yellow", "silver", "blue", "black", "navy"];
// 区間 seg の x マス目(高さ y)に、who を先頭にして立たせる
function at(seg, x, y, o = {}) {
  const S = SIM.create({ stage: 2, team: teamOf(o.team || o.who || "") }),
    g = S.L.segs.find(s => s.name === seg);
  Object.assign(S, { x: g.x + x, y: g.base + y, from: g.base + y, front: g.x + x, n: o.gems || 0, beat: o.beat || 0 });
  S.safe = { x: S.x, y: S.y };
  S.trail = S.trail.map(p => ({ ...p, x: S.x, y: S.y }));
  if (o.foes === false) S.foes = [];
  if (S.ch.silver) S.ch.silver.star = !!o.star;
  if (o.who === "red" && !o.tired) {
    // うしろで力をためてから、先頭に出す
    S.order = [S.order[1], "red", ...S.order.slice(2)];
    SIM.step(S, { swap: "S" });
  } else if (o.who) S.order = [o.who, ...S.order.filter(id => id !== o.who)];
  if (o.tired && S.ch.red) S.ch.red.charge = S.dashT = 0; // レッドが、力を使いきったあと
  S.ev.length = 0;
  S.g = g;
  S.log = [];
  return S;
}
// f(S, i) が返すボタンで進める。until が真になったら、かかった秒を返す
function run(S, f, until, max = 900) {
  for (let i = 0; i < max; i++) {
    SIM.step(S, f(S, i) || {});
    for (const e of S.ev) S.log.push(e.k);
    S.ev.length = 0;
    if (S.lost) return false;
    if (until(S)) return i / 60;
  }
  return false;
}
const range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d),
  rate = (list, f) => {
    const n = list.filter(f).length;
    return [n, `${n}/${list.length}`];
  },
  beat8 = S => ((S.beat % 8) + 8) % 8,
  sec = t => `${t && t.toFixed(1)}秒`;
// 足場 list(左はし a、右はし b、上の高さ y、t: チク "t" か タク "u" か 地面 "#")を順にとびうつる。
// 足場の先に立って、着くころに次の足場が出ているのを待ってから跳ぶ
function hop(S, list) {
  let k = 0;
  const G = S.g,
    on = q => S.ground && S.x > G.x + q.a - 0.4 && S.x < G.x + q.b + 0.4 && Math.abs(S.y - G.base - q.y) < 0.2,
    // 今から t 秒あとに、足場 q が出てから何拍たっているか
    phase = (q, t) => (((S.beat + (t * S.L.stage.bpm) / 60 + (q.t === "u" ? 4 : 0)) % 8) + 8) % 8;
  return () => {
    if (list[k + 1] && on(list[k + 1])) k++;
    const C = list[k],
      N = list[k + 1];
    if (!N) return {};
    const d = Math.sign(N.a + N.b - C.a - C.b) || 1,
      slow = S.order[0] === "black";
    if (!S.ground) {
      const mid = G.x + (d > 0 ? N.a + 0.7 : N.b - 0.7);
      return { held: true, right: S.x < mid - 0.1, left: S.x > mid + 0.1 };
    }
    if (!on(C)) k = Math.max(0, k - 1); // 落ちたら、1つ前から
    const off = G.x + (d > 0 ? C.b - 0.1 : C.a + 0.1) - S.x;
    if (Math.abs(off) > 0.2) return { right: off > 0, left: off < 0 };
    const v = slow ? SIM.K.heavyJump : SIM.K.jump,
      air = v / 30 + Math.sqrt((v * v) / 60 - (N.y - C.y)) / Math.sqrt(20), // 跳んでから、次の足場に着くまで(秒)
      p = phase(N, air);
    if (N.t !== "#" && (p < 0.1 || p > 4)) return {};
    return { jump: true, held: true, right: d > 0, left: d < 0 };
  };
}

// ---- チクタクの足場 ----
{
  const S = at("夜明けの街", 15, 0),
    [T, U] = [19, 25].map(x => S.g.x + x),
    on = range(0, 7.9, 0.1).map(b => ((S.beat = b), [!!SIM.type(S, T, -1), !!SIM.type(S, U, -1)]));
  const t = on.filter(q => q[0]).length,
    u = on.filter(q => q[1]).length,
    both = on.filter(q => q[0] && q[1]).length,
    none = on.filter(q => !q[0] && !q[1]).length;
  say(t === 50 && u === 50 && both === 20 && !none, "チクとタクは、8拍のうち5拍ずつ出る。入れかわる1拍だけ、両方出ている");
}
{
  const [n, t] = rate(
    ALL.flatMap(who => range(0, 7, 1).map(b => [who, b])),
    ([who, b]) => {
      const S = at("夜明けの街", 16, 0, { who, beat: b, foes: false, tired: true });
      return run(
        S,
        hop(S, [
          { a: 12, b: 19, y: 0, t: "#" },
          { a: 19.5, b: 22, y: 0, t: "t" },
          { a: 25, b: 28, y: 0, t: "u" },
          { a: 31, b: 40, y: 0, t: "#" },
        ]),
        S => S.ground && S.x > S.g.x + 31,
      );
    },
  );
  say(n === 64, "はじめのチクタクは、だれでも、どの拍からでもわたれる", t);
}
{
  const S = at("夜明けの街", 24, -4, { foes: false });
  say(
    run(
      S,
      S => ({ left: true, held: true, jump: S.ground && [20.8, 18.8].some(x => S.x > S.g.x + x && S.x < S.g.x + x + 1.2) }),
      S => S.ground && S.y > -0.01,
    ) !== false,
    "落ちても、左の段からもどれる",
  );
}
// ---- 石の門(グリーンか、イエロー) ----
{
  const over = who =>
    rate(
      range(12, 15.4, 0.2).flatMap(x => [14, 18, 22, 26, 30].map(d => [x, d])),
      ([x, d]) => {
        const S = at("石の門", 9, 0, { who, gems: 3, foes: false });
        let j = 0;
        return run(
          S,
          (S, i) => {
            const I = { right: true, held: true };
            if (!j && S.x > S.g.x + x) I.jump = !!(j = i || 1);
            else if (j && i === j + d) I.jump = true;
            return I;
          },
          S => S.x > S.g.x + 18.5,
          200,
        );
      },
    );
  const [g, gt] = over("green"),
    [b] = over("blue"),
    [n] = over("navy"),
    [r] = over("red");
  say(g > 20, "石の門: グリーンは、2回目のジャンプでとびこえる", `押す時と場所を変えて ${gt}`);
  say(!b && !n && !r, "石の門: ブルー(石の上では花が育たない)、ネイビー、レッドは、こえられない");
}
for (const [seg, from, stop, to] of [
  ["石の門", 9.5, 15, 20],
  ["はね橋", 7, 13, 24],
]) {
  const S = at(seg, from, 0, { who: "yellow", foes: false }),
    h = S.helps.find(h => h.x > S.x && h.x < S.x + 30),
    t = run(
      S,
      S => ({ right: S.x < S.g.x + stop || h.open > 40, held: true, jump: S.x > S.g.x + stop && !h.open && !S.hand && S.vy < 6 }),
      S => S.ground && S.x > S.g.x + to && S.y > S.g.base - 0.01,
      600,
    );
  say(t !== false, `${seg}: イエローの手が、むこうのひもをひいて、通れるようになる`, sec(t));
}
{
  const S = at("石の門", 12, 0, { who: "green", foes: false });
  run(
    S,
    () => ({}),
    () => false,
    600,
  );
  say(!S.helps[0].open, "石の門: 待っているだけでは、だれも開けてくれない");
}
{
  const [n, t] = rate(
    range(13, 14.4, 0.2).flatMap(x => [20, 24, 28, 32, 36].map(d => [x, d])),
    ([x, d]) => {
      const S = at("はね橋", 7, 0, { who: "green", gems: 3, foes: false });
      let j = 0;
      return run(
        S,
        (S, i) => ({ right: true, held: true, jump: (!j && S.x > S.g.x + x && !!(j = i || 1)) || (j && i === j + d) }),
        S => S.ground && S.x > S.g.x + 21,
        260,
      );
    },
  );
  say(n > 36, "はね橋: グリーンは、2回目のジャンプで7マスをとびこえる", `押す時と場所を変えて ${t}`);
}
// ---- 長い空・ばねの谷: ネイビー ----
// 拍にどれだけずれて押すかを変えて、はばたいて渡る
let seed = 1;
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
function fly(seg, edge, far, err, start) {
  const S = at(seg, edge - 5, 0, { who: "navy", foes: false, beat: start });
  let j = false,
    next = null;
  return run(
    S,
    S => {
      const I = { right: true, held: true };
      if (S.ground && S.x > S.g.x + edge - 0.5 && !j) {
        j = I.jump = true;
        next = Math.ceil(S.beat + 0.55) + err();
      } else if (j && !S.ground && S.beat >= next && S.x < S.g.x + far + 0.5) {
        I.jump = true;
        next = Math.round(next) + 1 + err();
      }
      return I;
    },
    S => S.ground && S.x > S.g.x + far && S.y > S.g.base - 0.01,
    500,
  );
}
for (const [seg, edge, far] of [
  ["長い空", 14, 28],
  ["ばねの谷", 13, 31],
]) {
  const B = 108 / 60,
    starts = range(0, 7.9, 0.1);
  const [a, ta] = rate(starts, s => fly(seg, edge, far, () => 0, s)),
    [b, tb] = rate(starts, s => fly(seg, edge, far, () => (rnd() - 0.5) * 0.2 * B, s)),
    [c, tc] = rate(starts, s => fly(seg, edge, far, () => 0.45, s));
  say(a === starts.length, `${seg}: ネイビーは、拍にぴったり合わせると、かならずわたれる`, ta);
  say(b > starts.length * 0.9, `${seg}: 0.1秒までのずれなら、わたれる`, tb);
  say(!c, `${seg}: 拍に合わせないと、わたれない`, tc);
}
for (const seg of ["長い空", "ばねの谷"]) {
  const edge = seg === "長い空" ? 14 : 13,
    far = seg === "長い空" ? 28 : 31,
    others = ALL.filter(w => w !== "navy").filter(who =>
      range(edge - 2, edge, 0.25).some(x =>
        [12, 18, 24, 30, 36].some(d => {
          const S = at(seg, edge - 6, 0, { who, gems: 9, star: true, foes: false });
          let j = 0;
          return run(
            S,
            (S, i) => ({ right: true, held: true, jump: (!j && S.x > S.g.x + x && !!(j = i || 1)) || (j && (i - j) % d === 0) }),
            S => S.ground && S.x > S.g.x + far && S.y > S.g.base - 0.01,
            300,
          );
        }),
      ),
    );
  say(!others.length, `${seg}: ほかの子は、1人ではとびこえられない`, others.join());
}
// ---- 長い空: ブラックは、床を割って下を通る ----
{
  const [n, t] = rate(
    range(8, 10, 0.25).flatMap(x => [10, 16, 22].map(d => [x, d])),
    ([x, d]) => {
      const S = at("長い空", 5, 0, { who: "black", foes: false });
      let j = 0;
      return run(
        S,
        (S, i) => {
          const I = { right: S.y < -8 || S.x < S.g.x + 9.5, held: true };
          if (!j && S.x > S.g.x + x - 1) I.jump = !!(j = i || 1);
          else if (j && i === j + d) I.jump = true;
          return I;
        },
        S => S.ground && S.x > S.g.x + 42 && S.y < -8.9,
      );
    },
  );
  say(n > 20, "長い空: ブラックは、床を割って、地下の道を通る", `押す時と場所を変えて ${t}`);
}
{
  const S = at("長い空", 24, -5, { who: "yellow", foes: false });
  say(
    run(
      S,
      S => ({ left: true, held: true, jump: S.ground && [18, 16, 14].some(x => S.x < S.g.x + x + 1.4 && S.x > S.g.x + x + 0.3) }),
      S => S.ground && S.y > -0.01,
    ) !== false,
    "長い空: 落ちても、左の段からもどれる",
  );
}
// ---- ばねの谷: ブラックは、ばねを踏みつけて上がる ----
for (const [who, want] of [
  ["black", true],
  ["red", false],
  ["green", false],
  ["blue", false],
]) {
  const [n, t] = rate(
    range(23.5, 26, 0.25).flatMap(x => range(12, 60, 4).map(d => [x, d])),
    ([x, d]) => {
      const S = at("ばねの谷", 22, -9, { who, gems: 9, foes: false });
      let j = 0,
        up = 0,
        hit = 0;
      return run(
        S,
        (S, i) => {
          if (S.log.includes("spring") && !up) up = i;
          const I = { right: up ? hit || S.x < S.g.x + 28.6 : true, held: true };
          if (!j && S.x > S.g.x + x) I.jump = !!(j = 1);
          if (up && !hit && i > up + d) I.jump = !!(hit = 1);
          if (hit && S.vy < 0 && Math.abs(S.x - S.g.x - 28) > 0.6) I.right = S.x < S.g.x + 28;
          return I;
        },
        S => S.ground && S.y > S.g.base - 0.01,
        500,
      );
    },
  );
  say(want ? n > 60 : !n, `ばねの谷: ${who} は、谷の底から${want ? "ばねを踏みつけて上がれる" : "上がれない"}`, `押す時をずらして ${t}`);
}
{
  const S = at("ばねの谷", 24, -9, { who: "pink", foes: false });
  say(
    run(
      S,
      S => ({ left: true, held: true, jump: S.ground && [21, 19, 17, 15, 13].some(x => S.x < S.g.x + x + 1.4 && S.x > S.g.x + x + 0.3) }),
      S => S.ground && S.y > S.g.base - 0.01,
    ) !== false,
    "ばねの谷: 落ちても、左の段からもどれる",
  );
}
// ---- チクタク橋(レッドか、ピンク) ----
{
  const dash = who =>
    rate(range(6, 9.5, 0.1), b => {
      const S = at("チクタク橋", 9, 0, { who, foes: false, beat: b });
      // 橋が出たら、かけだす
      return run(
        S,
        S => ({ right: beat8(S) < 3 && b > 6 ? true : S.x > S.g.x + 11, held: true, jump: S.x > S.g.x + 34 && S.ground }),
        S => S.ground && S.x > S.g.x + 35.5,
        360,
      );
    });
  const [r, rt] = dash("red"),
    [g] = dash("green"),
    [p] = dash("pink");
  say(r >= 20, "チクタク橋: レッドは、出ている間にかけぬける", `走りだす拍を変えて ${rt}`);
  say(!g && !p, "チクタク橋: ふつうの速さでは、まにあわない");
}
{
  const [n, t] = rate(range(0, 7, 1), b => {
    const S = at("チクタク橋", 8, 0, { who: "pink", foes: false, beat: b });
    return run(
      S,
      hop(S, [
        { a: 5, b: 11, y: 0, t: "#" },
        { a: 12, b: 15, y: 2, t: "#" },
        { a: 18, b: 22, y: 3, t: "#" },
        { a: 25, b: 29, y: 4, t: "#" },
        { a: 31, b: 33, y: 3, t: "#" },
        { a: 35, b: 44, y: 0, t: "#" },
      ]),
      S => S.ground && S.x > S.g.x + 35,
      900,
    );
  });
  say(n === 8, "チクタク橋: ピンクは、かくれた足場でわたれる", t);
}
// ---- 花壇のがけ(シルバーか、ブルー) ----
{
  const up = who =>
    rate(
      range(9.5, 13.3, 0.25).flatMap(x => [8, 14, 20, 26].flatMap(b => [4, 14].map(c => [x, b, c]))),
      ([x, b, c]) => {
        const S = at("花壇のがけ", 6, 0, { who, gems: 3, star: true, foes: false });
        let j = 0,
          p = 0,
          ride = 0,
          top = false;
        return run(
          S,
          (S, i) => {
            const I = { right: true, held: true };
            if (!j && S.x > S.g.x + x) I.jump = !!(j = i || 1);
            else if (j && !p && i === j + b) I.jump = !!(p = i);
            else if (S.ride && !top) {
              ride ||= i;
              if (i > ride + c) I.jump = top = true;
            }
            return I;
          },
          S => S.ground && S.y > S.g.base + 5.9,
          300,
        );
      },
    );
  const [s, st] = up("silver"),
    [b, bt] = up("blue"),
    rest = ["red", "green", "yellow", "black", "navy"].filter(w => up(w)[0]);
  say(s > 100, "花壇のがけ: シルバーの特大ジャンプ", st);
  say(b > 80, "花壇のがけ: ブルーの花", bt);
  say(!rest.length, "花壇のがけ: ほかの子は、上がれない", rest.join());
}
{
  const take = who => {
    const S = at("花壇のがけ", 21.5, 6, { who, star: true, foes: false });
    return run(
      S,
      (S, i) => ({ held: true, right: S.x < S.g.x + 22.5, jump: i === 20 || (who !== "silver" && i % 30 === 5) }),
      S => S.treasures[1].got,
      200,
    );
  };
  say(
    take("silver") !== false && take("yellow") !== false && !take("blue") && !take("green"),
    "高い所の宝は、シルバーのジャンプか、イエローの手がとどく",
  );
}
// ---- ブラウンの見張り ----
{
  const go = start => {
    const S = at("ブラウンの見張り", 12, 0, { who: "green", beat: start });
    return run(
      S,
      () => ({ right: true }),
      S => S.x > S.g.x + 20,
      200,
    );
  };
  const [n, t] = rate(range(4, 6, 0.25), go);
  say(n === 9, "ブラウンがにらんでいる間は、雑音のかべを通りぬけられる", t);
  say(!rate(range(0, 1.5, 0.25), go)[0], "にらんでいないときは、ぶつかる");
}
// ---- 拍の橋 ----
{
  const [n, t] = rate(
    ALL.flatMap(who => range(0.6, 1.6, 0.2).map(b => [who, b])),
    ([who, b]) => {
      const S = at("拍の橋", 9.5, 0, { who: who === "red" ? "pink" : who, foes: false, beat: b });
      return run(
        S,
        S => {
          const r = S.x - S.g.x,
            gap = [19.6, 31.6].some(x => r > x && r < x + 0.6);
          return {
            right: !gap || SIM.type(S, Math.floor(S.x) + 3, S.g.base - 1) !== 0 || !S.ground,
            held: true,
            jump: S.ground && gap && SIM.type(S, Math.floor(S.x) + 3, S.g.base - 1) !== 0,
          };
        },
        S => S.ground && S.x > S.g.x + 44.5,
        900,
      );
    },
  );
  say(n >= 42, "拍の橋: 出たらすぐに走りだせば、だれでもわたれる", t);
}
// ---- 時計塔 ----
{
  const climb = [
    { a: 4, b: 9.5, y: 0, t: "#" },
    { a: 10, b: 13, y: 2, t: "t" },
    { a: 15, b: 18, y: 4, t: "u" },
    { a: 20, b: 23, y: 6, t: "t" },
    { a: 25, b: 34, y: 8, t: "#" },
    { a: 20, b: 23, y: 10, t: "u" },
    { a: 15, b: 18, y: 12, t: "t" },
    { a: 10, b: 13, y: 14, t: "u" },
    { a: 15, b: 18, y: 16, t: "t" },
    { a: 20, b: 26, y: 18, t: "#" },
  ];
  // R1 へは、左から上がって、左へもどる
  const list = climb.map((q, i) => (i === 4 ? { ...q, b: 27 } : q));
  const [n, t] = rate(
    ALL.flatMap(who => range(0, 7, 1).map(b => [who, b])),
    ([who, b]) => {
      const S = at("夜明けの時計塔", 7, 0, { who, foes: false, beat: b, tired: true });
      return run(S, hop(S, list), S => S.ground && S.x > S.g.x + 20 && S.y > S.g.base + 17.9, 60 * 60);
    },
  );
  say(n === 64, "時計塔: だれでも、拍に合わせて中ほどまでのぼれる", t);
  const top = [
    { a: 31, b: 34, y: 22, t: "#" },
    { a: 26, b: 29, y: 24, t: "u" },
    { a: 31, b: 33.7, y: 26, t: "t" },
    { a: 34, b: 39, y: 28, t: "#" },
  ];
  const [m, u] = rate(
    ALL.flatMap(who => range(0, 7, 1).map(b => [who, b])),
    ([who, b]) => {
      const S = at("夜明けの時計塔", 23, 18, { who, foes: false, beat: b, tired: true });
      let f = null;
      return run(
        S,
        (S, i) => {
          if (S.ground && S.y > S.g.base + 21.9) f ||= hop(S, top);
          if (f) return f();
          // 助走して、ばねの上へ。はねたら右へ
          const up = S.log.includes("spring"),
            d = S.g.x + (up ? 32.4 : 28) - S.x;
          return { right: d > 0.1, left: d < -0.1, held: true, jump: S.ground && S.x > S.g.x + 25.6 && S.x < S.g.x + 26.8 };
        },
        S => S.ground && S.y > S.g.base + 27.9,
        60 * 40,
      );
    },
  );
  say(m === 64, "時計塔: ばねとチクタクで、てっぺんまでのぼれる", u);
}
{
  // 高い所から落ちても、下に床があれば、はぐれない
  const S = at("夜明けの時計塔", 9, 14, { who: "green", foes: false });
  S.safe = { x: S.x, y: S.y + 6 };
  say(
    run(
      S,
      () => ({}),
      S => S.ground && S.y < S.g.base + 0.1,
      200,
    ) !== false,
    "時計塔: 落ちても、はぐれずに下の床へおりるだけ",
  );
}
// ---- ホワイトの守り ----
{
  const S = at("白い光", 7, 0, { who: "green", foes: false });
  run(
    S,
    () => ({ right: true }),
    S => S.ward,
  );
  const f = { type: "w", x: S.x + 3, y: S.y, x0: S.x + 3, y0: S.y, vx: -1.4, vy: 0, i: 0, dead: false, awake: false, calm: 0, p: 0 };
  S.foes = [f];
  const hit = run(
    S,
    () => ({}),
    S => S.log.includes("guard"),
    300,
  );
  say(S.log.includes("ward") && hit !== false && !S.ward && f.dead && S.order.length === 4, "守りの光は、雑音とぶつかるのを1回だけ防ぐ");
}
{
  const S = at("チクタク橋", 9, 0, { who: "green", foes: false, beat: 6 });
  S.ward = 2;
  const ok = run(
    S,
    () => ({ right: !S.log.includes("guard") }),
    S => S.log.includes("guard") && S.ground && !S.freeze,
    400,
  );
  say(ok !== false && S.ward === 1 && S.order.length === 4 && S.x < S.g.x + 11, "守りの光があれば、谷に落ちても、はぐれずにもどれる");
}
// ---- イエローの手 ----
const lend = (S, until, max = 200) => run(S, (S, i) => ({ held: true, jump: i === 2 || i === 16 }), until, max);
{
  const S = at("白い光", 28, 0, { who: "yellow" }),
    k = S.foes.find(f => f.type === "k" && Math.abs(f.x - S.g.x - 31.5) < 1);
  S.foes = [k];
  lend(S, () => false, 60);
  say(S.log.includes("hush") && k.calm > 0, "イエロー: 雑音にふれると、しずかになる");
  const t = run(
    S,
    () => ({ right: true }),
    S => S.x > k.x + 1.5,
    200,
  );
  say(t !== false, "イエロー: しずかになった雑音は、さわってもぶつからない");
}
{
  const S = at("夜明けの街", 28.5, 0, { who: "yellow", foes: false, beat: 4 }),
    n = S.n;
  S.x = S.g.x + 33;
  S.y = 0;
  lend(S, () => false, 60);
  say(S.n >= n + 3, "イエロー: はなれたかけらを、まとめて取ってくる", `${S.n - n}こ`);
}
{
  const S = at("ブラウンの見張り", 8, 0, { who: "yellow", foes: false });
  const c = S.ch[S.order[1]];
  S.order.splice(1, 1);
  Object.assign(c, { state: "bubble", t: 60, x: S.x - 5, y: S.y + 3, vx: 0, vy: 0 });
  lend(S, S => S.order.length === 4, 90);
  say(S.order.length === 4, "イエロー: はぐれた子の手をひいて、連れもどす");
}
console.log(bad ? `思ったのと違うところ: ${bad}` : "すべて思ったとおり");
process.exit(bad ? 1 : 0);
