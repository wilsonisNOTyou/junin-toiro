// 2面「月夜の森」のしかけが、思ったとおりに働くか。だれなら通れて、どれくらい余裕があるか
const SIM = require("../js/sim.js"),
  { teamOf } = require("./explore.js");
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
// 区間 seg の x マス目(高さ y)に立たせて始める
function at(seg, x, y, o = {}) {
  const S = SIM.create({ stage: o.stage ?? 1, team: teamOf(o.team || "pink,blue") }),
    g = S.L.segs.find(s => s.name === seg);
  Object.assign(S, { x: g.x + x, y: g.base + y, front: g.x + x, n: o.gems || 0 });
  S.safe = { x: S.x, y: S.y };
  S.trail = S.trail.map(p => ({ ...p, x: S.x, y: S.y }));
  if (o.foes === false) S.foes = [];
  if (!o.star && S.ch.silver) S.ch.silver.star = false;
  if (o.who && S.order[0] !== o.who) {
    SIM.step(S, { swap: SIM.CAST[o.who] });
    S.cool = 0;
  } else if (o.who === "red") {
    // うしろで力をためてから、先頭に出す
    SIM.step(S, { swap: "A" });
    S.ch.red.charge = 1;
    S.cool = 0;
    SIM.step(S, { swap: "S" });
  }
  S.ev.length = 0;
  S.g = g;
  S.log = [];
  return S;
}
// f(S, i) が返すボタンで進める。until が真になったら成功
function run(S, f, until, max = 400) {
  for (let i = 0; i < max; i++) {
    SIM.step(S, f(S, i) || {});
    for (const e of S.ev) S.log.push(e.k);
    S.ev.length = 0;
    if (S.lost) return false;
    if (until(S)) return i / 60;
  }
  return false;
}
const right = () => ({ right: true }),
  rate = (list, f) => {
    const n = list.filter(f).length;
    return [n, `${n}/${list.length}`];
  },
  range = (a, b, d) => Array.from({ length: Math.round((b - a) / d) + 1 }, (_, i) => a + i * d);

// ---- ピンク: かくれた道 ----
for (const [seg, from, to] of [
  ["月夜の入口", 26, 39],
  ["月の谷", 7, 20],
  ["月の谷", 21, 34],
]) {
  const go = who => {
    const S = at(seg, from, 0, { who, foes: false, team: who === "silver" ? "pink" : "" });
    return run(S, right, S => S.ground && S.x > S.g.x + to && Math.abs(S.y - S.g.base) < 0.01);
  };
  say(go("pink") && !go("green") && !go("silver"), `${seg}: ピンクは歩くだけで渡れる。ほかの子は渡れない`);
}
{
  const S = at("月夜の入口", 26, 0, { who: "pink", foes: false });
  run(S, right, S => S.x > S.g.x + 33);
  SIM.step(S, { swap: "B" });
  say(run(S, right, S => S.x > S.g.x + 39 && S.y > -0.01) !== false, "見つけた道は、ほかの子に代わっても消えない");
}
// ---- レッド: 9マスの谷を、猛ダッシュでとびこえる ----
for (const [seg, edge] of [
  ["月夜の入口", 29],
  ["月の谷", 10],
  ["四つの声の山", 9],
]) {
  const [n, t] = rate(
    range(0, 8, 0.5).flatMap(run0 => range(0, 1.5, 0.25).map(early => [run0, early])),
    ([run0, early]) => {
      const S = at(seg, Math.max(1, edge - 0.5 - run0), 0, { team: "red,silver", who: "red", foes: false });
      let j = 0;
      return run(
        S,
        S => ({ right: true, held: true, jump: !j && S.ground && S.x >= S.g.x + edge + 0.2 - early && (j = 1) }),
        S => S.ground && S.x > S.g.x + edge + 9 && S.y > S.g.base - 0.01,
      );
    },
  );
  say(n > 60, `${seg}: レッドが9マスの谷をこえる`, `助走と踏みきりを変えて ${t}`);
}
{
  // 小島をはさんだ2つの谷を、1回の猛ダッシュで
  const S = at("月の谷", 6, 0, { team: "red,silver", who: "red", foes: false }),
    edge = S => (S.x > S.g.x + 9.4 && S.x < S.g.x + 12) || (S.x > S.g.x + 23.2 && S.x < S.g.x + 25);
  say(
    run(
      S,
      S => ({ right: true, held: true, jump: S.ground && edge(S) }),
      S => S.ground && S.x > S.g.x + 33,
    ) !== false,
    "月の谷: 2つの谷を、1回の猛ダッシュで続けてこえられる",
    `残り ${S.dashT}/${SIM.DASH}`,
  );
}
// ---- きのこ ----
for (const who of ["red", "green", "silver", "black"]) {
  const [n, t] = rate(range(4, 8, 0.25), x => {
    const S = at("きのこの森", 3, 0, { team: "red,silver", foes: false });
    if (who !== "red") SIM.step(S, { swap: SIM.CAST[who] });
    let j = 0;
    return run(
      S,
      S => ({ right: true, held: true, jump: !j && S.x > S.g.x + x && (j = 1) }),
      S => S.ground && S.y > S.g.base + 3.9,
    );
  });
  say(n > 4, `きのこで4マスのがけに上がる: ${who}`, `踏みきりの場所を変えて ${t}`);
}
{
  const [n, t] = rate(range(5.5, 8.3, 0.2), x => {
    const S = at("きのこのわたり", 2, 0, { team: "pink", foes: false });
    let j = 0;
    return run(
      S,
      S => ({ right: true, held: true, jump: !j && S.x > S.g.x + x && (j = 1) }),
      S => S.ground && S.x > S.g.x + 28,
    );
  });
  say(n > 5, "3本のきのこを、右を押したままわたれる", `踏みきりの場所を変えて ${t}`);
}
for (const [who, gems, want] of [
  ["black", 0, true],
  ["silver", 0, false],
  ["pink", 0, false],
]) {
  // きのこの上で1回はねて、落ちてくるときにもう一度ジャンプ(踏みつけ)
  const [n, t] = rate(
    range(8, 10.5, 0.25).flatMap(x => range(10, 60, 5).map(d => [x, d])),
    ([x, d]) => {
      const S = at("ブラックのきのこ", 6, 0, { who, gems, foes: false, team: who === "silver" ? "pink" : "" });
      let j = 0,
        up = 0,
        hit = 0;
      return run(
        S,
        (S, i) => {
          if (S.log.includes("spring") && !up) up = i;
          const on = Math.abs(S.x - S.g.x - 12) < 0.3,
            I = { right: up ? hit || S.x < S.g.x + 11.8 : true, held: true };
          if (!j && S.x > S.g.x + x) I.jump = !!(j = 1);
          if (up && !hit && i > up + d) I.jump = !!(hit = 1);
          if (hit && S.vy < 0 && !on) I.right = S.x < S.g.x + 12;
          return I;
        },
        S => S.ground && S.y > S.g.base + 7.9,
      );
    },
  );
  say(want ? n > 60 : !n, `8マスのがけ: ${who} は${want ? "踏みつけで上がれる" : "上がれない"}`, `押す時をずらして ${t}`);
}
// ---- はずかしがりのおばけ ----
{
  const S = at("だれかの気配", 16, 0, { foes: false }),
    t = run(S, right, S => S.x > S.g.x + 26);
  say(t !== false && t < 5, "とびらの前で押していると、うしろでおばけが開けてくれる", `${t && t.toFixed(1)}秒`);
}
{
  const S = at("だれかの気配", 17, 0, { foes: false });
  run(
    S,
    (S, i) => ({ left: i < 2 }),
    () => false,
    600,
  );
  say(!S.helps[0].open, "おばけのほうを見ている間は、開けてくれない");
}
{
  const S = at("おばけの橋", 7, 0, { foes: false });
  run(
    S,
    (S, i) => ({ right: i < 2 }),
    () => false,
    600,
  );
  say(!S.helps[1].open, "橋: むこう岸を見ている間は、下ろしてくれない");
  const t = run(
    S,
    (S, i) => (i < 2 ? { left: true } : S.helps[1].open > 60 ? { right: true } : {}),
    S => S.x > S.g.x + 23,
  );
  say(t !== false, "橋: うしろを向くと、下ろしてくれて渡れる", `${t && t.toFixed(1)}秒`);
}
// うしろを向いて2秒たつと出てきて、そのあとは、見られてもひもをひく。その前に見られたら、はじめから数えなおし
{
  const bridge = (turn, walk = 0) => {
    const S = at("おばけの橋", 9, 0, { foes: false }),
      log = [];
    for (let i = 0; i < 420; i++) {
      SIM.step(S, { left: i < 2 || (i < walk && i > 1), right: i === turn });
      for (const e of S.ev) if (e.k === "peek" || e.k === "open") log.push(e.k + i);
      S.ev.length = 0;
    }
    return log.join(" ");
  };
  const still = bridge(-1);
  say(/^peek1[12]\d open1[56]\d$/.test(still), "橋: うしろを向いて2秒で出てきて、すぐひもをひく", still);
  say(bridge(-1, 110) === still, "橋: うしろを向いたまま歩いても、2秒で出てくる", bridge(-1, 110));
  say(bridge(100) === "", "橋: 2秒たつ前にふりむくと、出てこない");
  say(bridge(130) === still, "橋: 出てきたあとなら、ふりむいても、橋を下ろしてくれる", bridge(130));
}
// ---- ブルー: 種をまいて、花にのる ----
// 右を押したまま: がけの手前で跳ぶ → press コマあとに種をまく → 花に乗って third コマたったら、もう一度跳ぶ
function climb(S, jumpAt, press, third) {
  let j = -1,
    p = -1,
    ride = -1,
    up = false;
  return (S, i) => {
    const I = { right: true, held: true, jump: false };
    if (j < 0) {
      if (S.ground && S.x > S.g.x + jumpAt) I.jump = !!(j = i || 1);
    } else if (p < 0) {
      if (i >= j + press && !S.ground) I.jump = !!(p = i);
    } else if (!up && S.ride) {
      if (ride < 0) ride = i;
      if (i >= ride + third) I.jump = up = true;
    }
    return I;
  };
}
for (const [seg, x, y, wall, top] of [
  ["花のがけ", 6, 0, 13, 6],
  ["花のがけ", 23, 0, 32, 6],
  ["四つの声の山", 33, 4, 43, 10],
]) {
  const [n, t] = rate(
    range(wall - 4, wall - 1.5, 0.5).flatMap(a => [6, 14, 22, 30, 38].flatMap(b => [2, 10, 24].map(c => [a, b, c]))),
    ([a, b, c]) => {
      const S = at(seg, x, y, { who: "blue", foes: false });
      return run(S, climb(S, a, b, c), S => S.ground && S.y > S.g.base + top - 0.01);
    },
  );
  say(n > 80, `${seg}: ブルーが6マスのがけを、花で上がる`, `押す時と場所を変えて ${t}`);
}
{
  const go = (seg, x, y) => {
    const S = at(seg, x, y, { who: "blue", foes: false });
    run(
      S,
      (S, i) => ({ held: true, jump: i === 2 || i === 16 }),
      () => false,
      60,
    );
    return S;
  };
  say(go("月の舞台", 34, 1).log.includes("dud"), "舞台の床では、花は育たない");
  say(go("月夜の入口", 34, -4).flowers.length === 1, "谷の底の土では、花が育つ");
  const S = go("月夜の入口", 2, 0),
    old = S.flowers[0];
  for (let k = 0; k < 3; k++) {
    // 少しずつ右へ動いて、4本目まで植える
    run(
      S,
      S => ({ right: true }),
      S => S.ground && !S.ride && S.x > S.g.x + 5 + k * 4,
    );
    run(
      S,
      (S, i) => ({ held: true, jump: i === 2 || i === 16 }),
      () => false,
      60,
    );
  }
  say(S.flowers.length === SIM.K.flowers && !S.flowers.includes(old), "4本目を植えると、いちばん古い花がしおれる", `${S.flowers.length}本`);
}
{
  // 9マスの谷(底に土がある): 底におりて、花で反対側へ上がる
  const S = at("月夜の入口", 26, 0, { who: "blue", foes: false }),
    t = run(S, climb(S, 35.5, 8, 6), S => S.ground && S.x > S.g.x + 38 && S.y > -0.01, 600);
  say(t !== false, "月夜の入口: ブルーは谷の底におりて、花で反対側へ上がれる", `${t && t.toFixed(1)}秒`);
}
// ---- ピンク: 見わたす ----
{
  const S = at("月夜の入口", 28, 0, { who: "pink", foes: false });
  run(
    S,
    () => ({}),
    () => false,
    5,
  );
  const before = S.found.size;
  run(
    S,
    (S, i) => ({ held: true, jump: i === 2 || i === 14 }),
    () => false,
    60,
  );
  say(
    before < 5 && S.found.size === 9,
    "ピンクが空中でもう一度ジャンプを押すと、谷のむこうまで見わたせる",
    `${before} → ${S.found.size}マス`,
  );
}
{
  const S = at("きのこの森", 18, 4, { who: "red", team: "red", foes: false });
  run(
    S,
    () => ({}),
    () => false,
    300,
  );
  const P = at("きのこの森", 24, 4, { who: "pink", foes: false });
  run(
    P,
    () => ({}),
    S => S.treasures[0].seen,
    30,
  );
  P.log.length = 0;
  run(
    P,
    () => ({}),
    () => false,
    300,
  );
  say(S.log.includes("hoot") && !P.log.includes("hoot"), "かくれた宝の近くでは、フクロウが鳴く。見つけたあとは鳴かない");
}
// ---- シルバー・グリーン ----
{
  const S = at("四つの声の山", 38, 4, { who: "silver", foes: false, team: "pink" });
  say(
    run(
      S,
      S => ({ right: true, held: true, jump: S.ground && S.ch.silver.star && S.x > S.g.x + 40 }),
      S => S.ground && S.y > S.g.base + 9.9,
    ) !== false,
    "山の6マスのがけ: シルバーの特大ジャンプ",
  );
}
{
  const S = at("四つの声の山", 26, 0, { who: "green", gems: 3, foes: false });
  let a = 0;
  say(
    run(
      S,
      S => ({ right: true, held: true, jump: (S.ground && S.x > S.g.x + 30.6) || (!S.ground && S.vy < 1 && !S.air2) }),
      S => S.ground && S.y > S.g.base + 3.9,
    ) !== false,
    "山の4マスのがけ: グリーンの2回目のジャンプ",
  );
}
console.log(bad ? `思ったのと違うところ: ${bad}` : "すべて思ったとおり");
process.exit(bad ? 1 : 0);
