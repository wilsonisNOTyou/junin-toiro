// 6面「こだまの谷」のしかけが、思ったとおりに働くか。
// node test/stage6.test.js [関門の番号] [solo か、ソプラノの名前] … 番号を書くと、その関門を、1人ずつ10人と、36通りの隊で調べる(solo なら10人だけ、名前なら、その子のいる12通りの隊だけ)。
// 番号を書かなければ、しかけのほうを、小さな地図で調べる
const SIM = require("../js/sim.js"),
  LEVEL = require("../js/level.js"),
  { explore } = require("./explore.js"),
  { K } = SIM;
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
const ALL = Object.keys(SIM.CAST),
  part = id => SIM.CAST[id],
  teamWith = (...ids) => ["red", "green", "silver", "black"].map(b => ids.find(id => part(id) === part(b)) || b),
  BPM = LEVEL.STAGES[5].bpm,
  LATE = (K.late * 3600) / BPM;
// ---- 関門: 1人だけで通れるのはだれか。4人の声をつなげば、だれの隊でも通れること ----
const GATES = [
  ["雪の谷の入口", 17, 0, q => q.x > 38, ALL],
  ["氷の並木", 2, 0, q => q.x > 53, ALL],
  ["こだまの背中", 3, 0, q => q.x > 58 && q.y > 5.9 && q.y < 6.1, ALL],
  ["左右の鈴", 4, 0, q => q.x > 31, ALL],
  ["厚い氷の湖", 3, 0, q => q.x > 43 && q.y > -0.1, ALL], // 上の道
  ["厚い氷の湖", 6, 0, (q, S) => S.ice[0] < 0 && q.y < -4, ["black"]], // とても硬い氷を割って、下の道
  ["まねする雑音", 4, 0, q => q.x > 57, ALL],
  ["水晶のほら穴", 22, -6, q => q.x > 47, ALL],
  ["いちばん高いがけ", 9, 0, q => q.x > 25 && q.y > 9.9, ["blue"], ["silver"]], // シルバーは、ほかの子がこだまの背中にのってから代わる
  ["オーロラのとび石", 1, 0, q => q.x > 38, ALL],
  ["追いかける輪唱", 4, 0, q => q.x > 65 && q.y > 5.9, ALL],
  ["オーロラの橋", 2, 0, q => q.x > 49, ALL],
  ["雪の結晶の歌い返し", 4, 0, q => q.x > 32, []], // 4人の声がいる
  ["いばらの雪道", 3, 0, q => q.x > 30, ["pink", "white", "blue"]], // いばら(ブルーは、こだまの種で、もう1段のびる花で)
  ["いばらの雪道", 31, 0, q => q.x > 47, ["green", "yellow", "blue", "navy"], ["silver", "red"]], // 上がった橋。レッドとシルバーは、力がたまっていれば
  ["ひびわれた谷", 3, 0, q => q.x > 46, ["black", "navy", "brown", "green", "silver"]], // バスの谷(グリーンとシルバーは、谷の底からも上がれる)
];
if (process.argv[2]) {
  const [seg, x, y, ok, can, luck = []] = GATES[process.argv[2]], // luck: 1人では、まず通れないが、探検家なら見つけることのある子
    only = process.argv[3];
  const at = team => {
    const S = SIM.create({ stage: 5, team }),
      g = S.L.segs.find(s => s.name === seg);
    Object.assign(S, { x: g.x + x, y: g.base + y, from: g.base + y, front: g.x + x });
    S.safe = { x: S.x, y: S.y };
    S.cp = S.L.bells.filter(b => b.x < S.x - 1).length - 1;
    S.g = g;
    return S;
  };
  const goal = S => q => q.ground && ok({ x: q.x - S.g.x, y: q.y - S.g.base }, q),
    pass = [];
  for (const who of only && only !== "solo" ? [] : ALL) {
    const S = at(teamWith(who));
    S.order = [who, ...S.order.filter(id => id !== who)];
    if (
      (can.includes(who) ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2]).some(
        seed =>
          explore(S, {
            seed,
            tries: can.includes(who) ? 20000 : 9000,
            back: 60,
            parts: [part(who)],
            allow: q => q.order[0] === who,
            until: goal(S),
          }).ok,
      )
    )
      pass.push(who);
  }
  const fair = pass.filter(id => can.includes(id) || !luck.includes(id)).sort(),
    good = fair.join() === can.slice().sort().join();
  if (!only || only === "solo") say(good, `${seg}: 1人で通れるのは ${fair}`, good ? "" : `(思っていたのは ${can})`);
  if (only === "solo") process.exit(bad ? 1 : 0);
  // どの4人でも。途中で、るすばんの子に代わらなくても通れるか
  const stuck = [];
  for (const s of only ? [only] : ["red", "pink", "white"])
    for (const a of ["green", "yellow"])
      for (const t of ["silver", "blue"])
        for (const b of ["black", "navy", "brown"]) {
          const S = at([s, a, t, b]);
          if (![1, 2, 3, 4, 5, 6, 7, 8].some(seed => explore(S, { seed, tries: seed < 5 ? 12000 : 25000, back: 60, until: goal(S) }).ok))
            stuck.push([s, a, t, b].join("+"));
        }
  if (stuck.length) bad++;
  console.log(
    `${stuck.length ? "×" : "○"} ${seg}: ${only ? only + " のいる12" : "36"}通りの隊のうち、代わらずに通れないのは ${stuck.length}  ${stuck.join(" ")}`,
  );
  process.exit(bad ? 1 : 0);
}

// しかけだけの小さな地図
const mini = (map, o = {}) => ({
  key: "mini" + map.length,
  name: "小さな地図",
  theme: "dawn",
  song: 0,
  bpm: BPM,
  echo: true,
  guests: [],
  goal: 0,
  parts: [{ name: "小さな地図", base: 0, sky: true, trees: "_", petals: ["#fff"], map, ...o }],
});
function make(map, o = {}, part) {
  const S = SIM.create({ stage: mini(map, part), team: o.team || teamWith(o.who), roster: ALL });
  if (o.who) S.order = [o.who, ...S.order.filter(id => id !== o.who)];
  if (o.x) Object.assign(S, { x: o.x, front: o.x });
  if (o.y) S.y = S.from = o.y;
  S.safe = { x: S.x, y: S.y };
  S.log = [];
  return S;
}
// f(S, i) が返すボタンで進める。until が真になったら、かかった秒を返す
function run(S, f, until, max = 900) {
  for (let i = 0; i < max; i++) {
    SIM.step(S, f(S, i) || {});
    for (const e of S.ev) S.log.push(e);
    S.ev.length = 0;
    if (until(S, i)) return (i + 1) / 60;
  }
  return false;
}
const wait = (S, n) => run(S, () => ({}), (S, i) => i >= n - 1), // prettier-ignore
  go = (S, x, n = S.lost) => run(S, () => ({ [x > S.x ? "right" : "left"]: true }), S => Math.abs(S.x - x) < 0.12 || S.lost > n, 900), // prettier-ignore
  // その場でとぶ。apex で、もう1回押す(技)
  hop = (S, apex) => run(S, (S, i) => ({ jump: i === 0 || (apex && S.vy < 1 && !S.hop && (S.hop = true)), held: true }), (S, i) => i > 4 && S.ground, 200), // prettier-ignore
  got = (S, k) => S.log.filter(e => e.k === k),
  row = (y, s) => `\n ${String(y).padStart(2)}|${s}`;
const flat = (w, s = "") => row(12, ".".repeat(w)) + row(0, (s || "..@").padEnd(w, ".")) + row(-1, "#".repeat(w));

// ---- こだま ----
{
  // 走る・とぶ・代わる・谷に落ちてもどる。どれも、4拍おくれで、そのまま
  const w = 40,
    S = make(row(6, ".".repeat(w)) + row(0, "..@".padEnd(w, ".")) + row(-1, "##########...".padEnd(w, "#")), { who: "red" }),
    was = [];
  let worst = 0,
    ids = new Set();
  run(
    S,
    (S, i) => ({
      right: i % 200 < 160,
      left: i % 200 > 180,
      jump: i % 70 === 30,
      held: i % 70 < 60,
      swap: i % 90 === 50 ? "SATB"[(i / 90) & 3] : null,
    }),
    (S, i) => {
      if (S.echo) {
        const p = was[i - LATE];
        worst = Math.max(worst, Math.hypot(S.echo.x - p.x, S.echo.y - p.y));
        ids.add(S.echo.id);
      }
      was.push({ x: S.x, y: S.y });
      return S.phase !== "play";
    },
    1500,
  );
  say(
    worst === 0 && ids.size > 2 && S.lost > 0,
    "こだまは、先頭の子の動きを、4拍おくれて、そのままくり返す(代わったことも、落ちてもどったことも)",
    `${[...ids]}`,
  );
}
const WALL = h => {
  const w = 24;
  let m = row(14, ".".repeat(w));
  for (let y = h - 1; y >= 0; y--) m += row(y, (y ? "" : "..@").padEnd(12, ".") + "#".repeat(w - 12));
  return m + row(-1, "#".repeat(w));
};
// 壁の前で、4拍待つと、こだまがかさなる。その場でとんで背中にのり、もう1回とぶ
const climb = (S, last = "") => {
  go(S, 11.2);
  wait(S, LATE + 20);
  hop(S);
  const on = S.y;
  if (last) run(S, (S, i) => ({ swap: i === 0 ? last : null }), (S, i) => i > 1); // prettier-ignore
  run(S, (S, i) => ({ jump: i === 0, right: i > 8, held: true }), (S, i) => i > 6 && S.ground, 200); // prettier-ignore
  return on;
};
{
  const res = {};
  for (const id of ALL) {
    const S = make(WALL(3), { who: id });
    S.ch.silver && (S.ch.silver.star = false);
    const on = climb(S);
    res[id] = [on, S.x > 12 && S.y === 3];
  }
  say(
    ALL.every(id => res[id][0] === K.h && res[id][1]),
    "壁の前で4拍待つと、こだまがかさなる。背中にのって、もう1回とぶと、だれでも高さ3の壁をこえられる",
    ALL.filter(id => !res[id][1]).join(),
  );
  const S = make(WALL(3), { who: "red" });
  go(S, 11.2);
  hop(S);
  run(S, (S, i) => ({ jump: i === 0, right: i > 8, held: true }), (S, i) => i > 6 && S.ground, 200); // prettier-ignore
  say(S.x < 12, "待たないと、こえられない");
}
{
  // こだまの上に、こだまは重ならない(はてしなくのぼれない)
  const S = make(WALL(9), { who: "red" });
  go(S, 11.2);
  wait(S, LATE + 20);
  let top = 0;
  run(S, () => ({ jump: S.ground, held: true }), (S, i) => ((top = Math.max(top, S.y)), i > 1200), 1300); // prettier-ignore
  say(top < K.h + 2.7, "背中にのりつづけても、2人分より高くはのぼれない", `いちばん高くて ${top.toFixed(1)}`);
}
// ---- シルバーとブルーの、いちばん高いがけ(高さ10) ----
{
  const S = make(WALL(10), { team: ["red", "green", "silver", "black"], who: "red" });
  climb(S, "T");
  say(S.x > 12 && S.y === 10, "シルバーは、こだまの背中から、特大ジャンプで、高さ10のがけの上へ");
  const T = make(WALL(10), { who: "silver" });
  go(T, 11.2);
  run(T, (S, i) => ({ jump: i === 0, right: i > 8, held: true }), (S, i) => i > 6 && S.ground, 300); // prettier-ignore
  say(T.y < 1, "床からの特大ジャンプでは、とどかない");
}
{
  const S = make(WALL(10), { who: "blue" });
  go(S, 10.4);
  hop(S, true);
  run(S, () => ({}), S => S.flowers[0] && S.flowers[0].h >= K.bloom && S.ride, 200); // prettier-ignore
  const one = S.y;
  run(S, () => ({}), S => S.flowers[0].h >= K.bloom * 2, 200); // prettier-ignore
  const two = S.y;
  run(S, (S, i) => ({ jump: i === 0, right: i > 8, held: true }), (S, i) => i > 6 && S.ground, 200); // prettier-ignore
  say(one === 4 && two === 8 && S.x > 12 && S.y === 10, "ブルーの花は、こだまの種がとどくと、もう1段のびて、高さ8に。そこからとぶと、高さ10の上へ", `${one} → ${two}`); // prettier-ignore
}
// ---- 床のボタンと、とびら ----
const DOOR = (far, c = "H") =>
  row(6, "".padEnd(12 + far, ".") + "==".padEnd(10, ".")) +
  [5, 4, 3].map(y => row(y, "".padEnd(12 + far, ".") + "==".padEnd(10, "."))).join("") +
  [2, 1].map(y => row(y, "".padEnd(12 + far, ".") + c.repeat(2).padEnd(10, "."))).join("") +
  row(0, "..@......___".padEnd(12 + far, ".") + c.repeat(2).padEnd(10, ".")) +
  row(-1, "#".repeat(22 + far));
{
  const S = make(DOOR(9), { who: "pink" }),
    open = [];
  let was = false;
  const t = run(
    S,
    () => ({ right: true }),
    (S, i) => {
      const o = S.helps[0].open > 0;
      if (o !== was) open.push(i);
      was = o;
      return S.x > 25;
    },
    600,
  );
  say(t && open.length === 3 && !S.lost, "ボタンをふんで、とびらの前で待つと、4拍あとに、こだまがふんで、もう1回あく", `あいた・しまった・あいたコマ ${open}。${t && t.toFixed(1)}秒で通りぬけた`); // prettier-ignore
  wait(S, 400);
  say(S.helps[0].open > 300, "通りぬけたあとは、あいたまま");
}
{
  const pass = {};
  for (const id of ALL) {
    const S = make(DOOR(9), { who: id });
    run(S, () => ({ right: true }), S => S.x > 25, 420); // prettier-ignore
    pass[id] = S.x > 25;
  }
  say(ALL.every(id => pass[id]), "だれでも、右へ走りつづけるだけで、通れる(9マス先のとびら)"); // prettier-ignore
  // こだまがふむ前に着けるのは、レッドの猛ダッシュだけ
  const early = who => {
    const S = make(DOOR(9), { team: teamWith(who, "green"), who: "green" });
    run(S, (S, i) => ({ right: true, swap: i === 2 ? part(who) : null }), (S, i) => i > 115 || S.x > 22.5); // prettier-ignore
    return S.x > 22.5;
  };
  say(
    early("red") && !early("pink") && !early("blue"),
    "こだまを待たずに、自分でふんだボタンのとびらに間に合うのは、レッドの猛ダッシュだけ",
  );
  // とびらの中で止まっても、はさまれない
  const T = make(DOOR(9), { who: "pink" });
  run(T, () => ({ right: true }), S => S.x > 21.4, 600); // prettier-ignore
  wait(T, 300);
  say(T.helps[0].open > 300 && T.helps[0].kept, "とびらの中で立ち止まっても、はさまれない。いちど通りはじめたら、もうしまらない");
}
{
  // ボタンでかかる橋
  const w = 40,
    S = make(row(5, ".".repeat(w)) + row(0, "..@......___".padEnd(w, ".")) + row(-1, "####################++++++++############") + row(-2, "####################........############"), { who: "pink" }); // prettier-ignore
  run(S, () => ({ right: S.x < 19.3 || S.helps[0].open > 34 || S.x > 20 }), S => S.x > 30 || S.lost, 700); // prettier-ignore
  say(S.x > 30 && !S.lost, "ボタンでかかる橋も、わたっている間は、消えない");
}
{
  // 2つのボタンは、左から順に、2つのとびらを動かす
  const S = make(
    row(3, "..............=...............=.........") +
      row(2, "..............H...............H.........") +
      row(1, "..............H...............H.........") +
      row(0, "..@.__........H......___......H.........") +
      row(-1, "#".repeat(40)),
    { who: "pink" },
  );
  go(S, 5);
  wait(S, 2);
  const a = S.helps.map(h => h.open > 0).join();
  const t = run(S, () => ({ right: true }), S => S.x > 33, 700); // prettier-ignore
  say(a === "true,false" && t, "1つの区間の、2つのボタンと2つのとびらが、左から順に組になる");
}
{
  // 水晶のほら穴の、宝の部屋: 右のボタンをふんで、左へもどるだけ
  const out = ALL.filter(id => {
    const S = SIM.create({ stage: 5, team: teamWith(id) }),
      g = S.L.segs.find(s => s.name === "水晶のほら穴");
    S.order = [id, ...S.order.filter(q => q !== id)];
    Object.assign(S, { x: g.x + 14, y: g.base - 6, front: g.x + 14 });
    S.safe = { x: S.x, y: S.y };
    S.log = [];
    for (const f of S.foes) f.dead = true;
    let back = false;
    run(S, S => ({ [(back ||= S.x > g.x + 24) ? "left" : "right"]: true }), S => S.rare, 700); // prettier-ignore
    return !S.rare || S.lost;
  });
  say(!out.length, "右のボタンをふんで、すぐ左へもどると、だれでも、ほら穴の宝の部屋に入れる", out.join());
}
// ---- 左右の鈴 ----
const BELLS = row(4, "..........................==......") + row(3, "..........................==......") + row(2, "..........................HH......") + row(1, "..........................HH......") + row(0, "..@.....d...........d.....HH......") + row(-1, "#".repeat(34)); // prettier-ignore
{
  const ok = {};
  for (const id of ALL) {
    const S = make(BELLS, { who: id });
    go(S, 20.5);
    run(S, () => ({}), S => got(S, "open").length, 200); // prettier-ignore
    ok[id] = got(S, "open").length && got(S, "twin").some(e => e.by === "echo");
  }
  say(ALL.every(id => ok[id]), "左の鈴にさわって、右の鈴で待つと、4拍あとに、こだまが左を鳴らして、とびらがあく", ALL.filter(id => !ok[id]).join()); // prettier-ignore
  const S = make(BELLS, { team: ["red", "green", "silver", "black"], who: "green" });
  run(S, (S, i) => ({ right: true, swap: i === 2 ? "S" : null }), (S, i) => i > 110); // prettier-ignore
  say(!got(S, "open").length && S.x > 20, "猛ダッシュでも、1人で両方は、鳴らせない");
}
// ---- 音をすいこむ雪 ----
{
  // こだまがいなければ、だれも、はじめの段にのぼれない(ブルーの花も、グリーンのジャンプも、シルバーの特大ジャンプも出ない)
  const lone = { ...LEVEL.STAGES[5], key: "lone", echo: false },
    up = [];
  for (const who of ALL) {
    const S = SIM.create({ stage: lone, team: teamWith(who) }),
      g = S.L.segs.find(s => s.name === "こだまの背中");
    S.order = [who, ...S.order.filter(id => id !== who)];
    Object.assign(S, { x: g.x + 3, y: g.base, from: g.base, front: g.x + 3 });
    S.safe = { x: S.x, y: S.y };
    if ([1, 2].some(seed => explore(S, { seed, tries: 3000, parts: [part(who)], allow: q => q.order[0] === who, until: q => q.x > g.x + 14 && q.y >= g.base + 3 && q.ground }).ok)) up.push(who); // prettier-ignore
  }
  say(!up.length, "音をすいこむ雪の段は、こだまがいなければ、だれの技でも、のぼれない", up.join());
  // さいごの段: ボタンの上で4拍待ってからのぼる。こだまが、ボタンをふみながら、足場にもなる。ボタンの外からのぼると、とびらはしまっている
  const climber = (who, from) => {
      const S = SIM.create({ stage: 5, team: teamWith(who) }),
        g = S.L.segs.find(s => s.name === "こだまの背中"),
        y = g.base + 6;
      S.order = [who, ...S.order.filter(id => id !== who)];
      Object.assign(S, { x: g.x + 40, y, from: y, front: g.x + 40 });
      S.safe = { x: S.x, y };
      S.log = [];
      go(S, g.x + from);
      wait(S, LATE + 20);
      hop(S);
      run(S, (S, i) => ({ jump: i === 0, right: true, held: true }), (S, i) => i > 6 && S.x > g.x + 58, 170); // prettier-ignore
      return S.x > g.x + 58;
    },
    no = ALL.filter(who => !climber(who, 46.4));
  say(
    !no.length && !climber("pink", 49.2),
    "さいごの段は、ボタンの上で待ってからのぼると、とびらがあいている(だれでも)。ボタンの外からでは、しまっている",
    no.join(),
  );
  const SNOW = { still: [6, 30] },
    M = make(flat(40), { who: "green" }, SNOW);
  go(M, 10);
  M.log.length = 0;
  hop(M, true);
  say(got(M, "mute").length === 1 && !got(M, "trade").length, "その中で技のキーを押すと、「出ない」合図だけが出る");
  go(M, 34);
  M.hop = false;
  hop(M, true);
  say(got(M, "trade").length === 1 && got(M, "clear").length === 1, "雪をぬけると、また技が出る");
  const R = make(flat(60), { team: ["red", "green", "silver", "black"], who: "green" }, SNOW);
  run(R, (S, i) => ({ right: true, swap: i === 2 ? "S" : null }), S => S.x > 7); // prettier-ignore
  const left = R.ch.red.charge;
  say(!R.dashT && left > 0.4, "猛ダッシュのとちゅうで入ると、残りは、とっておける", left.toFixed(2));
}
// ---- とても硬い氷 ----
{
  const ICE = row(8, ".".repeat(20)) + row(0, "....@...............") + row(-1, "###IIII#############") + row(-2, "###IIII#############") + row(-6, "###....#############") + row(-7, "####################"), // prettier-ignore
    pound = S => run(S, (S, i) => ({ jump: i === 0 || i === 14, held: true }), (S, i) => i > 20 && S.ground && !S.pound && !S.lag, 200), // prettier-ignore
    // 割れるまで、f のとおりにくり返す。何回ふんだかを返す
    smash = (S, f) => {
      let n = 0;
      while (S.ice[0] >= 0 && n < 30) {
        f(S);
        n++;
      }
      return n;
    };
  const A = make(ICE, { who: "black" }),
    alone = smash(A, S => ((S.past = []), pound(S), (S.past = [])));
  say(alone === K.hard, "とても硬い氷は、自分だけでふむと、10回かかる", `${alone}回`);
  const S = make(ICE, { who: "black" }),
    from = S.t,
    n = smash(S, pound);
  run(S, () => ({}), S => S.ground && S.y < -2, 200); // prettier-ignore
  say(n <= 6 && S.y === -6 && !S.lost, "こだまも、いっしょにふんでくれるので、つづけてふめば、その半分くらい", `${n}回、${((S.t - from) / 60).toFixed(1)}秒`); // prettier-ignore
  const D = make(ICE, { who: "black" }),
    four = smash(D, S => {
      const t = S.t;
      pound(S);
      if (S.ice[0] >= 0) wait(S, LATE - (S.t - t));
    });
  say(
    four <= 4 && got(D, "chip").some(e => e.both),
    "4拍ごとに、こだまと同時にふむと、大きくひびが入って、いちばん少なくてすむ",
    `${four}回`,
  );
  const T = make(ICE, { who: "black" });
  pound(T);
  go(T, 9);
  T.past = []; // こだまを消して、ひびが消えるかを見る
  wait(T, K.chip + 10);
  say(got(T, "heal").length === 1 && T.ice[0] === 0, "ひびは、5秒ふまないと、もとにもどる");
  const U = make(ICE, { who: "red" });
  hop(U);
  wait(U, 200);
  say(U.ice[0] === 0 && U.y === 0, "ふつうにとびおりても、ひびは入らない");
}
// ---- 輪唱の歌い返し ----
{
  const HALL = row(6, "............Q...............") + row(2, "......................H.....") + row(1, "......................H.....") + row(0, "....@.................H.....") + row(-1, "#".repeat(28)), // prettier-ignore
    calls = [["SA"], ["SAT", "BTA"]],
    start = () => {
      const S = make(HALL, { who: "red" }, { calls });
      S.x = 11;
      return S;
    },
    shown = S => S.calls[0].shown === calls[S.calls[0].row]?.[0].length,
    sing = (S, p) => run(S, (S, i) => ({ swap: i ? null : p }), (S, i) => i >= 9), // prettier-ignore
    q = S => S.calls[0],
    // 列 c のこだまが返る拍の、d 拍あとまで待つ
    till = (S, c, d) => run(S, () => ({}), S => S.beat >= q(S).cols[c].t + K.late + d, 400); // prettier-ignore
  {
    const S = start();
    run(S, () => ({}), shown);
    sing(S, "S");
    sing(S, "A");
    const early = got(S, "early").length === 1 && !got(S, "wrong").length && q(S).cols[0].n === 0 && !S.lost;
    sing(S, "S");
    till(S, 0, 0);
    const rung = got(S, "ring").length;
    sing(S, "A");
    say(
      early && rung === 1 && q(S).row === 1,
      "歌った字は、4拍あとにこだまになって返る。つぎの字は、そこに重ねる。早すぎると、その列は、はじめから",
    );
    run(S, () => ({}), shown);
    // 2つの列を、いっしょに
    sing(S, "S");
    run(S, () => ({}), (S, i) => i > 20); // prettier-ignore
    sing(S, "B");
    for (const [c, p] of [[0, "A"], [1, "T"], [0, "T"], [1, "A"]]) till(S, c, 0), sing(S, p); // prettier-ignore
    const open = got(S, "open").length === 1 && !got(S, "fade").length;
    run(S, () => ({ right: true }), S => S.x > 25, 400); // prettier-ignore
    say(open && S.x > 25 && !S.lost, "2つの列を、かわるがわる重ねていくと、4つの声の輪唱になって、とびらが開く");
  }
  {
    // 出ている字を、左から順に連打するだけでは、いつまでも通れない
    const S = start();
    for (let i = 0; i < 90; i++) {
      const o = q(S),
        w = o.rows[o.row],
        c = w?.findIndex((r, k) => o.cols[k].n < r.length);
      if (w && shown(S)) sing(S, w[c][o.cols[c].n]);
      run(S, () => ({}), (S, i) => i > 10); // prettier-ignore
    }
    say(!got(S, "open").length && q(S).row === 0 && !S.lost, "字を順に連打するだけでは、輪唱にならない");
  }
  {
    const S = start();
    run(S, () => ({}), shown);
    sing(S, "S");
    till(S, 0, K.ring + 0.1);
    say(
      got(S, "fade").length === 1 && !q(S).cols[0].n && !S.lost,
      "重ねないまま、ひびきが消えると、その列は、はじめから。だれも、はぐれない",
    );
    sing(S, "B");
    say(got(S, "wrong").length === 1, "そこにない字は、まちがい");
    sing(S, "S");
    till(S, 0, -K.soon + 0.02);
    sing(S, "A");
    const a = q(S).row === 1;
    run(S, () => ({}), shown);
    for (const [c, f, ps] of [[0, "S", "AT"], [1, "B", "TA"]]) { sing(S, f); for (const p of ps) till(S, c, K.ring - 0.1), sing(S, p); } // prettier-ignore
    say(a && got(S, "open").length === 1, "重ねてよいのは、こだまが返る1拍前から、返って2拍あとまで。列を1つずつ、ゆっくりでもよい");
  }
}
// ---- まねする雑音 ----
const CHASE = (w = 60, s = "") => row(9, ".".repeat(w)) + row(0, (s || "b.@.....M").padEnd(w - 2, ".") + "b.") + row(-1, "#".repeat(w));
{
  const S = make(CHASE(60), { who: "pink", x: 5 });
  const M = S.foes[0];
  run(S, () => ({ right: S.x < 30 }), (S, i) => M.on && M.late >= 240 && i > 400, 900); // prettier-ignore
  const p = S.past[S.past.length - 1 - 240 + 1];
  say(got(S, "hatch").length === 1 && Math.abs(M.x - p.x) < 0.11 && !S.lost, "まねする雑音は、前を通ると出てきて、8拍おくれで、通った道をなぞる", `x=${M.x.toFixed(1)}`); // prettier-ignore
  const t = run(S, () => ({}), S => S.lost, 600); // prettier-ignore
  say(t, "8拍より長く止まっていると、追いつかれて、はぐれる", `${t && t.toFixed(1)}秒`);
  const left = S.lost;
  go(S, 58.5);
  say(S.lost === left && M.dead && got(S, "pop").some(e => e.by === "bell"), "走っていれば追いつかれない。先の鐘を鳴らすと、消える");
}
{
  const S = make(CHASE(60), { who: "pink", x: 5 });
  S.cp = 0;
  go(S, 16);
  go(S, 1.2);
  say(S.foes[0].on === 0 && !S.foes[0].dead && !S.lost && S.foes[0].x === S.foes[0].x0, "前の鐘にもどって鳴らすと、氷にもどる");
}
{
  const meet = (who, f, o = {}) => {
    const S = make(CHASE(60), { who, x: 5, ...o });
    o.first?.(S);
    go(S, 25);
    run(S, () => ({}), S => S.foes[0].x > S.x - (o.near || 3), 600); // prettier-ignore
    const late = S.foes[0].late;
    f(S);
    return [S, S.foes[0].late - late];
  };
  const [W, w] = meet("white", S => wait(S, 100), { first: S => (S.ward = 1) });
  say(!W.lost && !W.ward && w > 100, "ホワイトの守りの光は、1回はね返す。雑音は、さらに4拍おくれる", `${w}コマ`);
  const [P, p] = meet("pink", S => run(S, (S, i) => ({ jump: i === 0, held: true, left: i < 60 }), (S, i) => i > 80), { near: 7.5 }); // prettier-ignore
  say(!P.lost && got(P, "repel").some(e => e.by === "stomp"), "上からふむと、はね返せる", `${p}コマ`);
  const [B, b] = meet("brown", S => (run(S, (S, i) => ({ jump: i === 0 || i === 16, held: true }), (S, i) => i > 30), wait(S, 120))); // prettier-ignore
  say(!B.lost && B.foes[0].stone > 0 && b > 80, "ブラウンがにらむと、石になって止まる", `${b}コマ`);
  const [Y, y] = meet("yellow", S => (run(S, (S, i) => ({ jump: i === 0 || i === 16, held: true }), (S, i) => i > 60), wait(S, 200))); // prettier-ignore
  say(!Y.lost && Y.foes[0].calm > 0 && y > 150, "イエローの手がとどくと、しばらく、おとなしくなる", `${y}コマ`);
  const R = make(CHASE(60), { team: ["red", "green", "silver", "black"], who: "green", x: 5 });
  go(R, 25);
  run(R, () => ({}), S => S.foes[0].x > S.x - 4, 600); // prettier-ignore
  run(R, (S, i) => ({ left: true, swap: i === 0 ? "S" : null }), (S, i) => i > 30); // prettier-ignore
  say(!R.lost && got(R, "repel").some(e => e.by === "dash"), "レッドの猛ダッシュは、はじきとばす");
  const [H, h] = meet("pink", S => wait(S, 100));
  say(H.lost === 1 && h > 100, "ぶつかると1人はぐれるが、雑音もはね返って、つづけては、ぶつからない");
  say([W, P, R, H].every(S => got(S, "repel").length === 1), "はね返した合図は、1回につき1つだけ", [W, P, R, H].map(S => got(S, "repel").length).join()); // prettier-ignore
}
// ---- 技のくり返し ----
{
  const S = make(flat(30), { who: "white" });
  hop(S, true);
  const one = S.ward;
  wait(S, 100);
  say(one === 1 && S.ward === 2, "ホワイトが守りをともすと、こだまも、もう1つともす");
  const B = make(flat(40, "..@....w"), { who: "brown" });
  B.foes[0].vx = 0;
  hop(B, true);
  const s1 = B.foes[0].stone;
  wait(B, 110);
  say(s1 > 100 && B.foes[0].stone > s1 - 20, "ブラウンのにらみも、こだまがくり返す", `${s1} → ${B.foes[0].stone}`);
  const Y = make(flat(40, "..@....w.w"), { who: "yellow" });
  for (const f of Y.foes) f.vx = 0;
  hop(Y, true);
  wait(Y, 160);
  say(
    Y.foes.every(f => f.calm > 0),
    "イエローの手も、こだまがもう1回のばす。まだうるさい、もう1つの雑音へ",
  );
  const R = make(flat(60, "..@............"), { team: ["red", "green", "silver", "black"], who: "green" });
  run(R, (S, i) => ({ right: true, swap: i === 2 ? "S" : null }), (S, i) => i > 60); // prettier-ignore
  R.foes.push({ ...make(flat(9, "..@..w")).foes[0], x: 9, x0: 9, y: 0, y0: 0, vx: 0 });
  run(R, () => ({ right: true }), (S, i) => i > 90); // prettier-ignore
  say(R.foes[0].dead, "レッドの猛ダッシュのこだまも、雑音をはじきとばす");
  const T = make(row(8, ".".repeat(30)) + row(0, "..@.w".padEnd(30, ".")) + row(-1, "#".repeat(30)), { who: "black", x: 12 });
  T.foes[0].vx = 0;
  Object.assign(T.foes[0], { x: 13.5, y: 0, y0: 0, dead: true, gone: 0 });
  run(T, (S, i) => ({ jump: i === 0 || i === 18, held: true }), (S, i) => i > 20 && S.ground && !S.pound, 200); // prettier-ignore
  T.foes[0].dead = false;
  wait(T, LATE + 5);
  say(T.foes[0].dead, "ブラックの踏みつけのひびきも、こだまがくり返す");
}
// ---- やり直し ----
{
  const S = make(CHASE(60, "b.@.....M.........___........HH"), { who: "pink", x: 5 });
  S.cp = 0;
  go(S, 20);
  SIM.retry(S);
  say(!S.past.length && !S.echo && !S.foes[0].on && !S.helps[0].open, "鐘からやり直すと、こだまも、雑音も、とびらも、もとどおり");
  wait(S, LATE + 5);
  say(S.echo && S.echo.x === S.x, "4拍たつと、こだまがまた出てくる");
}
process.exit(bad ? 1 : 0);
