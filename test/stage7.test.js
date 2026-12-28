// 7面「さかさまの湖」のしかけが、思ったとおりに働くか。
// node test/stage7.test.js [関門の番号] [solo か、ソプラノの名前] … 番号を書くと、その関門を、1人ずつ10人と、36通りの隊で調べる(solo なら10人だけ、名前なら、その子のいる12通りの隊だけ)。
// 番号を書かなければ、しかけのほうを、小さな地図で調べる
const SIM = require("../js/sim.js"),
  LEVEL = require("../js/level.js"),
  { explore } = require("./explore.js"),
  { K } = SIM,
  { DEEP } = LEVEL;
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
const ALL = Object.keys(SIM.CAST),
  part = id => SIM.CAST[id],
  teamWith = (...ids) => ["red", "green", "silver", "black"].map(b => ids.find(id => part(id) === part(b)) || b),
  BPM = 120;
// ---- 関門: 1人だけで通れるのはだれか。4人の声をつなげば、だれの隊でも通れること。昼と夜、どちらの湖を通ってもよい ----
const GATES = [
  ["湖の入口", 16, q => q.x > 38, ALL],
  ["月の階段", 26, q => q.x > 49, ALL],
  ["水切りの道", 4, q => q.x > 53, ALL],
  ["はすの水門", 6, q => q.x > 34, ALL],
  ["霧の段々", 4, q => q.x > 46, ALL],
  ["はねる雑音", 4, q => q.x > 50, ALL],
  ["うずの瀬", 4, q => q.x > 52, ALL],
  ["段々の池", 4, q => q.x > 37 && q.y > 8.9, ALL],
  ["水門のリレー", 4, q => q.x > 51, ALL],
  ["昼の道と夜の道", 6, q => q.x > 50, ALL],
  ["いばらの岸", 3, q => q.x > 33, ["pink", "white"]],
  ["いばらの岸", 37, q => q.x > 46, ["green", "yellow", "silver", "blue", "navy"]], // 水門
  ["われる岩の池", 3, q => q.x > 46, ["black", "navy", "brown"]],
  // 大波に追われながら。半分ずつ
  ["大波の湖", 4, q => q.x > 54, ALL],
  ["大波の湖", 48, q => q.x > 105, ALL],
];
if (process.argv[2]) {
  const [seg, x, ok, can] = GATES[process.argv[2]],
    only = process.argv[3];
  const at = team => {
    const S = SIM.create({ stage: 6, team }),
      g = S.L.segs.find(s => s.name === seg);
    Object.assign(S, { x: g.x + x, y: 0, from: 0, front: g.x + x, g });
    S.safe = { x: S.x, y: S.y };
    S.cp = S.L.bells.filter(b => b.x < S.x - 1).length - 1;
    return S;
  };
  const goal = S => q => q.ground && ok({ x: q.x - S.g.x, y: S.L.from(q.y) }, q),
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
  const good = pass.slice().sort().join() === can.slice().sort().join();
  if (!only || only === "solo")
    say(good, `${seg}: 1人で通れるのは ${pass.length === ALL.length ? "10人みんな" : pass}`, good ? "" : `(思っていたのは ${can})`);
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

// しかけだけの小さな地図。day と night は、どちらも、水面が高さ -1 の段
const make = (day, night, o = {}, p = {}) => {
  const S = SIM.create({
    stage: {
      key: "mini7",
      name: "小さな湖",
      theme: "lake",
      song: 0,
      bpm: BPM,
      lake: true,
      guests: [],
      goal: 0,
      parts: [{ name: "小さな湖", base: 0, trees: "_", petals: ["#fff"], map: day, night, ...p }],
    },
    team: o.team || teamWith(o.who),
    roster: ALL,
  });
  if (o.who) S.order = [o.who, ...S.order.filter(id => id !== o.who)];
  if (o.x) Object.assign(S, { x: o.x, front: o.x });
  if (o.y !== undefined) S.y = S.from = o.y;
  S.safe = { x: S.x, y: S.y };
  S.log = [];
  return S;
};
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
  got = (S, k) => S.log.filter(e => e.k === k),
  side = S => S.L.side(S.y),
  high = S => S.L.from(S.y),
  row = (y, s) => `\n ${String(y).padStart(2)}|${s}`,
  // 岸 a マス、水 b マス、岸。over: { 高さ: 段の字 }
  lake = (a, b, w, over = {}) => {
    let m = "";
    for (let y = 12; y >= 0; y--) m += row(y, (over[y] ?? (y || over.at ? "" : "..@")).padEnd(w, "."));
    return m + row(-1, over[-1] || "#".repeat(a) + "W".repeat(b) + "#".repeat(w - a - b));
  };

// ---- 水面 ----
{
  const res = {};
  for (const id of ALL) {
    const S = make(lake(6, 20, 32), lake(6, 20, 32, { at: 1 }), { who: id, x: 5 }),
      tops = [];
    let top = 0;
    run(S, () => ({ right: S.x < 9 }), S => got(S, "dive").length > 0); // prettier-ignore
    const from = S.t;
    // 何も押さずに、その場で4回
    run(S, S => { if (S.ev.length) return {}; top = Math.max(top, high(S)); return {}; }, S => { const n = got(S, "dive").length; if (n > tops.length + 1) (tops.push(top), (top = 0)); return n >= 5; }); // prettier-ignore
    res[id] = [
      ...tops.map(t => t.toFixed(1)),
      ((S.t - from) / 4 / 60).toFixed(2),
      got(S, "dive")
        .map(e => e.side)
        .join(""),
    ];
  }
  say(
    ALL.every(id => res[id].join() === res.red.join()) && res.red.at(-1) === "10101",
    "水面に落ちると、むこうの湖の同じ所から飛び出す。だれでも、いつも同じ高さ",
    `高さ ${res.red.slice(0, 4).join(" ")}・1回 ${res.red[4]} 秒・行き先 ${res.red[5]}`,
  );
  say(Math.abs(res.red[4] - 1) < 0.05, "1回が、ちょうど2拍(1秒)");
}
{
  // 走りながら。列の子も、少しおくれて、同じ所から飛びこむ
  const S = make(lake(6, 20, 40), lake(6, 20, 40, { at: 1 }), { team: ["red", "green", "silver", "black"], x: 3 });
  let split = 0,
    worst = 0,
    was = null;
  run(
    S,
    () => ({ right: true }),
    S => {
      const sides = S.order.map(id => S.L.side(S.ch[id].y));
      if (new Set(sides).size > 1) split++;
      if (was) S.order.forEach((id, i) => { const q = S.ch[id], d = Math.abs(S.L.from(q.y) - S.L.from(was[i])); if (d > worst) worst = d; }); // prettier-ignore
      was = S.order.map(id => S.ch[id].y);
      return S.x > 34;
    },
  );
  say(
    S.x > 34 && !S.lost && split > 30,
    "走ってわたると、列の子も、1人ずつ、同じ所から飛びこむ",
    `飛びこんだ回数 ${got(S, "dive").length}・1コマで動いた高さは、いちばん大きくて ${worst.toFixed(2)}`,
  );
  say(worst < 0.8, "列の子が、まん中の、何もない所を通ることはない");
}
{
  // のぼっている間は技が出ない。てっぺんの近くからは出る。飛びこむと、2回目のジャンプは、またできる
  const S = make(lake(6, 20, 32), lake(6, 20, 32, { at: 1 }), { who: "green", x: 5 });
  go(S, 8.5);
  run(S, () => ({}), S => got(S, "dive").length > 1); // prettier-ignore
  run(S, (S, i) => ({ jump: i === 5, held: true }), (S, i) => i > 8); // prettier-ignore
  const none = got(S, "trade").length;
  run(S, S => ({ jump: S.vy < 0.5 && !got(S, "trade").length, held: true }), S => got(S, "dive").length > 2); // prettier-ignore
  const one = got(S, "trade").length;
  S.log.length = 0;
  run(S, S => ({ jump: S.vy < 0.5 && !got(S, "trade").length, held: true }), S => got(S, "dive").length > 0); // prettier-ignore
  say(none === 0 && one === 1 && got(S, "trade").length === 1, "飛び出して、のぼっている間は、技が出ない。飛びこむたびに、技はもどる");
}
{
  const S = make(lake(6, 20, 32), lake(6, 20, 32, { at: 1 }), { who: "black", x: 5 });
  let top = 0;
  go(S, 8.5);
  run(S, () => ({}), S => got(S, "dive").length > 1); // prettier-ignore
  run(S, S => ({ jump: S.vy < 0.5 && !got(S, "hover").length }), S => got(S, "dive").some(e => e.big)); // prettier-ignore
  run(S, () => ({}), S => ((top = Math.max(top, high(S))), S.vy < 0)); // prettier-ignore
  say(top > 8.4 && top < 9.2, "ブラックは、踏みつけで飛びこむと、深くもぐって、高く飛び出す", top.toFixed(1));
}
{
  const m = { "-1": "######UUUUUU##########" };
  const S = make(lake(6, 6, 22, m), lake(6, 6, 22, { ...m, at: 1 }), { who: "red", x: 4 });
  run(S, () => ({ right: S.x < 8 }), S => S.lost > 0); // prettier-ignore
  wait(S, 60);
  say(S.lost === 1 && side(S) === 0 && S.y === 0 && S.x < 6, "うずに落ちると、はぐれて、もとの岸へもどる");
}
{
  // 泡の子は、いっしょに、むこうへうつる
  const S = make(lake(6, 20, 32), lake(6, 20, 32, { at: 1 }), { who: "red", x: 4 });
  const c = S.ch.silver;
  Object.assign(c, { state: "bubble", t: 60, x: 6, y: 2 });
  S.order = S.order.filter(id => id !== "silver");
  go(S, 9);
  run(S, () => ({}), () => c.state !== "bubble", 900); // prettier-ignore
  say(c.state !== "bubble", "はぐれた子の泡も、いっしょに、むこうの湖へついてくる");
}
// ---- 映っている足場 ----
{
  const g = { 3: "..........&&&&" },
    day = lake(6, 20, 32),
    night = lake(6, 20, 32, { ...g, at: 1 }),
    S = make(day, night, { who: "red", x: 5 });
  say(S.L.hidden.length === 4 && S.L.hidden.every(h => S.L.side(h.y) === 0), "夜の足場は、昼の湖では、かくれた足場になる");
  run(S, () => ({ right: S.x < 10.7 }), S => S.ground && S.x > 9, 300); // prettier-ignore
  say(side(S) === 1 && high(S) === 4, "夜の湖では、本物で、のれる", `高さ ${high(S)}`);
  const T = make(day, night, { who: "pink", x: 5 });
  run(T, () => ({ right: T.x < 8.4, jump: !T.ground && T.vy < 0.5 }), S => S.found.size > 1 && side(S) === 0, 600); // prettier-ignore
  say(T.found.size > 0, "ピンクが近くへ来ると、昼の湖でも見つかる", `${T.found.size}`);
}
// ---- はすの葉 ----
{
  const top = "".padEnd(20, "."),
    d = lake(6, 14, 40, { 0: "..@......llll" }),
    gate = { 0: ".........llll".padEnd(26, ".") + "HH", 1: "".padEnd(26, ".") + "HH", 2: "".padEnd(26, ".") + "HH" },
    n = lake(6, 14, 40, { ...gate, at: 1 });
  const S = make(d, n, { who: "red", x: 5 });
  run(S, () => ({ right: S.x < 11, jump: S.x > 5.4 && S.ground && S.x < 6.5, held: true }), S => S.leaf > 0, 300); // prettier-ignore
  const t = run(S, () => ({}), S => S.pads[0].p === 1, 300); // prettier-ignore
  say(
    S.pads[0].side === 0 && Math.abs(S.pads[0].h[0]) < 1e-9 && S.pads[0].h[1] === K.leafUp && high(S) === 0,
    "はすの葉は、のるとしずんで、むこうの葉が上がる",
    `${t.toFixed(2)} 秒・昼 ${S.pads[0].h[0]} 夜 ${S.pads[0].h[1]}`,
  );
  say(S.helps[0].open > 0, "葉がしずんでいる間は、むこうの湖の水門があいている");
  wait(S, 200);
  say(S.helps[0].open > 0, "のりつづけていれば、ずっとあいている");
  run(S, () => ({ right: true }), S => S.leaf === 0); // prettier-ignore
  const shut = run(S, () => ({ right: S.x < 14.5 }), S => !S.helps[0].open, 900); // prettier-ignore
  say(Math.abs(shut - K.leafHold / 2) < 0.6, "おりると、すこしの間だけ、そのまま", `${shut.toFixed(1)} 秒`);
  {
    // 上がった葉は、のってもしずまない。もどるときに、いっしょに下りて、こんどは、こちらがしずむ
    const U = make(d, n, { who: "red", x: 11 });
    U.y = 1;
    run(U, () => ({}), S => S.pads[0].p === 1, 300); // prettier-ignore
    run(U, () => ({ right: U.x < 13.8 }), S => side(S) === 1); // prettier-ignore
    run(U, () => ({ left: U.x > 12 }), S => S.leaf > 0, 120); // prettier-ignore
    const on = [side(U), high(U)];
    wait(U, 60);
    say(
      on.join() === `1,${K.leafUp}` && high(U) === K.leafUp,
      "上がった葉には、水面から飛び出して、すぐにのれる。のっても、しばらくはしずまない",
      `高さ ${on[1]}`,
    );
    const down = run(U, () => ({}), S => S.pads[0].side === 1 && S.pads[0].p === 1, 600); // prettier-ignore
    say(down > 0 && high(U) === 0, "時間がたつと下りて、こんどは、こちらがしずむ", `${down.toFixed(1)} 秒あと`);
  }
  // ブラウンが石にした雑音が、重しになる
  const d2 = lake(6, 14, 40, { 0: ".........llll", 2: "..........w", 12: "@" }),
    T = make(d2, n, { who: "brown", x: 5 });
  T.foes[0].stone = 300;
  wait(T, 60);
  say(T.pads[0].p === 1 && T.foes[0].y < 0.2, "石になった雑音は、葉の上に落ちて、重しになる", `高さ ${T.foes[0].y.toFixed(2)}`);
  wait(T, 280);
  say(T.helps[0].open === 0 || T.pads[0].hold > 0, "石がとけると、葉はもどる");
}
// ---- 水面をはねる雑音 ----
{
  const S = make(lake(6, 20, 32, { 0: "..@.......J" }), lake(6, 20, 32, { at: 1 }), { who: "red", x: 3 }),
    f = S.foes[0],
    seen = [];
  let top = 0;
  run(S, () => ({}), S => { const s = S.L.side(f.y + 1); if (seen.at(-1)?.[0] !== s) seen.push([s, S.t]); top = Math.max(top, S.L.from(f.y)); return S.t > 480; }, 500); // prettier-ignore
  const gaps = seen.slice(2).map((q, i) => q[1] - seen[i + 1][1]);
  say(
    gaps.length > 4 && gaps.every(d => Math.abs(d - 60) < 2) && top > 2.9,
    "水面をはねる雑音は、2拍ごとに、昼と夜の湖へ、かわるがわる飛び出す",
    `${gaps}・高さ ${top.toFixed(1)}`,
  );
}
// ---- イエローの手 ----
{
  const S = make(lake(6, 20, 32), lake(6, 20, 32, { 1: ".........oo", at: 1 }), { who: "yellow", x: 5.5 });
  S.face = 1;
  wait(S, 5);
  const to = S.aim;
  let first = true;
  run(S, S => { const j = !S.hand && (S.ground || S.vy < 3); return { jump: j && S.t % 12 === 0, held: true }; }, S => S.gems.some(g => g.off), 200); // prettier-ignore
  say(to?.k === "gem" && S.gems.some(g => g.off) && side(S) === 0, "イエローの手は、水面をこえて、むこうの湖のかけらにとどく");
}
// ---- 大波 ----
{
  const wide = 100,
    shore = lake(6, 20, wide),
    sea = (o = {}) => make(shore, lake(6, 20, wide, { at: 1 }), { who: "white", x: 28, ...o }, { hunt: [30, 90] });
  {
    const S = sea();
    wait(S, 60);
    const calm = !S.hunt;
    go(S, 31);
    say(calm && S.hunt && S.x - S.hunt.x > K.huntFrom - 1.5, "岸をはなれるまでは来ない。はなれると、うしろに大波が立ち上がる");
    const t = run(S, () => ({}), S => S.lost > 0); // prettier-ignore
    say(t > 3 && t < 6, "立ち止まっていると、追いつかれて、1人はぐれる", `${t.toFixed(1)} 秒`);
    const at = S.hunt.x;
    wait(S, 30);
    say(S.hunt.x < at - K.huntBack + 1.5 && S.phase === "play", "ぶつけると、波は、いちど引く", `${(at - S.hunt.x).toFixed(1)} マス`);
    const again = run(S, () => ({}), S => S.lost > 1); // prettier-ignore
    say(again > 2, "つづけてぶつかるまでに、動く間がある", `${again.toFixed(1)} 秒`);
  }
  {
    const S = sea();
    S.ward = 1;
    go(S, 31);
    run(S, () => ({}), S => got(S, "guard").length > 0); // prettier-ignore
    say(!S.lost && !S.ward && got(S, "guard").length === 1, "ホワイトの守りがあれば、1回は、はね返せる");
  }
  {
    // ずっと走らなくてもよい。走る速さの6割でも、つかまらない
    const res = [1, 0.8, 0.6, 0.4].map(v => {
      const S = sea();
      let near = 99;
      run(S, S => ({ right: (S.t % 60) / 60 < v }), S => (S.hunt && !S.hunt.over && (near = Math.min(near, S.x - S.hunt.x)), S.x > 92 || S.lost > 0), 3000); // prettier-ignore
      return [v, S.lost, near.toFixed(1), S.hunt.over > 0];
    });
    say(
      res.slice(0, 3).every(q => !q[1] && q[3]),
      "走る速さの6割でも、つかまらずに、むこう岸に着く。着くと、波は消える",
      res.map(q => q.join(":")).join(" "),
    );
    say(+res[0][2] < 13, "まっすぐ走っても、引きはなしすぎない(いつも、うしろに見えている)", `いちばん近いとき ${res[0][2]} マス`);
  }
  {
    // 昼と夜の、どちらにいても、同じ所を追ってくる。落ちて、もとの岸へもどっても、波の中にはならない
    const S = make(lake(6, 6, 60, { "-1": "#".repeat(24) + "UUUUUU" + "#".repeat(30) }), lake(6, 6, 60, { at: 1, "-1": "#".repeat(24) + "UUUUUU" + "#".repeat(30) }), { who: "red", x: 8 }, { hunt: [10, 55] }); // prettier-ignore
    run(S, () => ({ right: true }), S => S.lost > 0); // prettier-ignore
    say(
      S.x - S.hunt.x >= K.huntGap - 0.5,
      "うずに落ちて、もとの岸へもどっても、すぐには波にのまれない",
      `${(S.x - S.hunt.x).toFixed(1)} マス`,
    );
  }
}
process.exit(bad ? 1 : 0);
