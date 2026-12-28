/* 仲間の交代と、詰まらないための決まり。
   (1) 先頭の子の声部をもう一度押すと、同じ声部の次の子に代わる。10人は、いつも1人ずつ
   (2) とげの雑音は、消しても4秒でまたわく(足場がなくなって、進めなくなることはない)
   (3) はぐれた子の泡は、走り続けていても、立ち止まっていても、かならずもどってくる
   (4) 道の途中で手を貸す子は、隊にいるときは、そこにはいない。そのかわり、自分で手を貸せる
   (5) はぐれたままゴールしても、歌のおわりには、舞台にもどる
   (6) 今の4人では越えられない所の札は、代わる子を教える */
require("../js/words.js");
const SIM = require("../js/sim.js"),
  { teamOf } = require("./explore.js"),
  { K, CAST, TEAM } = SIM,
  ALL = Object.keys(CAST);
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
const run = (S, I, n = 1, f) => {
  const got = [];
  for (let i = 0; i < n; i++) {
    SIM.step(S, typeof I === "function" ? I(i) : { ...I, swap: i ? null : I.swap });
    got.push(...S.ev);
    S.ev.length = 0;
    if (f?.(i)) break;
  }
  return got;
};
const press = (S, p) => run(S, { swap: p }, K.swap + 2);
// 10人(か、使える全員)が、ちょうど1か所ずつにいるか。声部も合っているか
const wrong = (S, all) => {
  const here = [...Object.keys(S.ch), ...Object.keys(S.pals), ...Object.keys(S.bench)],
    line = SIM.line(S),
    q = [];
  if (here.length !== new Set(here).size || new Set(here).size !== all) q.push("人数 " + here);
  if (S.team.join() !== [..."SATB"].map(p => Object.values(S.ch).find(c => c.part === p)?.id).join()) q.push("4人 " + S.team);
  if (line.length !== new Set(line).size || line.some(id => SIM.child(S, id).state !== "line")) q.push("行列 " + line);
  if (S.friends.some(id => !S.pals[id])) q.push("友だち " + S.friends);
  if (S.meets.some(m => !m.got && m.ids.some(id => S.pals[id]?.state !== "wait"))) q.push("待つ子");
  if (S.guests.some(id => S.ch[id])) q.push("ゴールの子 " + S.guests);
  const who = Object.values(S.seats);
  if (who.length !== new Set(who).size) q.push("歌の席 " + who);
  for (const p of "SATB") if (!S.meets.length && S.seats[p] !== S.team["SATB".indexOf(p)]) q.push("席 " + p);
  return q.join(" / ");
};
// 平らな道だけの、ためしの面
const flat = (rows, w = 200) => ({
  name: "ためし",
  theme: "day",
  song: 0,
  bpm: 120,
  guests: [],
  goal: 0,
  parts: [
    {
      name: "ためし",
      base: 0,
      map: "\n" + [...rows, "#".repeat(w)].map((r, i) => `${rows.length - 1 - i}|${r.padEnd(w, ".")}`).join("\n"),
    },
  ],
});

// ---- (1) ----
{
  const S = SIM.create({ stage: 0, roster: ALL });
  run(S, {}, 30);
  const seen = [];
  for (let i = 0; i < 4; i++) {
    seen.push(S.order[0]);
    press(S, "S");
  }
  say(seen.join() === "red,pink,white,red" && !wrong(S, 10), "ソプラノを4回押すと、レッド → ピンク → ホワイト → レッド", wrong(S, 10));
  press(S, "B");
  const a = S.order[0];
  press(S, "B");
  say(a === "black" && S.order[0] === "navy" && S.ch.navy && !S.ch.black, "バスは、1回目で先頭へ、2回目で次の子へ");
  const T = SIM.create({ stage: 0 });
  run(T, {}, 30);
  const e = press(T, "S");
  say(T.order[0] === "red" && !e.some(q => q.k === "swap"), "仲間がまだいない声部は、もう一度押しても、そのまま");
  // 空中で代わっても、いきおいはそのまま
  const A = SIM.create({ stage: 0, roster: ALL });
  run(A, {}, 30);
  run(A, i => ({ right: true, jump: i === 0, held: true }), 14);
  const v = A.vy,
    x = A.x;
  run(A, { right: true, held: true, swap: "S" });
  say(
    A.order[0] === "pink" && !A.ground && Math.abs(A.vy - v) < 1 && Math.abs(A.x - x) < 0.3 && A.ch.pink.x === A.x,
    "空中でも代われる(先頭の場所といきおいは、そのまま)",
  );
}
{
  // 4面: 道の途中で待つ子とも、もう行列にいる子とも代われる
  const S = SIM.create({ stage: 3, team: teamOf("white,yellow,blue,brown"), roster: ALL });
  run(S, {}, 30);
  const m = S.meets.find(m => m.ids.includes("red")),
    seat = { ...S.seats },
    at = S.pals.red.x;
  press(S, "S");
  say(
    S.order[0] === "red" && m.ids.includes("white") && S.pals.white.x === at && S.pals.white.state === "wait" && !wrong(S, 10),
    "4面: 待っている子と代わると、かわりにその場所で待つ",
    wrong(S, 10),
  );
  const s = Object.keys(seat).find(p => seat[p] === "red");
  say(S.seats.S === "red" && S.seats[s] === "white", "4面: 歌の席も、2人の間で入れかわる");
  // 3つの合流を、ぜんぶすませる
  for (const m of S.meets) {
    Object.assign(S, { x: m.x, y: m.y, vx: 0, vy: 0, inv: 999 });
    run(S, {}, 5);
  }
  say(SIM.line(S).length === 10 && !wrong(S, 10), "4面: 10人そろう", wrong(S, 10));
  run(S, { left: true }, 120);
  run(S, {}, 10);
  const who = { ...S.seats },
    i = S.friends.indexOf("white"),
    w = S.pals.white.x;
  press(S, "S");
  while (S.order[0] !== "white") press(S, "S");
  say(S.friends.length === 6 && i >= 0 && !wrong(S, 10), "4面: 行列の子とは、場所を交代する", wrong(S, 10));
  say(JSON.stringify(who) === JSON.stringify(S.seats) && Math.abs(w - S.x) > 1, "4面: もう歌っている2人なら、歌の席はそのまま");
}
{
  // でたらめに押しても、だれも消えたり、ふえたりしない
  let n = 0,
    swaps = 0,
    note = "";
  for (let no = 0; no < 4 && !note; no++)
    for (let seed = 1; seed <= 12 && !note; seed++) {
      let s = seed * 7919 + no;
      const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
        S = SIM.create({ stage: no, team: teamOf(["", "pink,yellow", "white,blue,navy", "brown"][seed % 4]), roster: ALL });
      if (seed % 3) {
        S.cp = seed % S.L.bells.length;
        SIM.retry(S);
      }
      let I = {};
      for (let i = 0; i < 60 * 40 && S.phase !== "goal" && !note; i++) {
        if (i % 17 === 0) I = { right: R() < 0.65, left: R() < 0.2, held: R() < 0.6 };
        run(S, { ...I, jump: R() < 0.06, swap: R() < 0.05 ? "SATB"[Math.floor(R() * 4)] : null }).forEach(
          e => e.k === "swap" && e.from && swaps++,
        );
        note = wrong(S, 10);
        if (![S.x, S.y, ...Object.values(S.ch).flatMap(c => [c.x, c.y])].every(Number.isFinite)) note = "数字がこわれた";
        if (note) note += ` 面${no + 1} 種${seed} ${i}コマ`;
        if (S.phase === "over") SIM.retry(S);
      }
      n++;
    }
  say(!note && swaps > 100, `でたらめに押しつづけても、10人は1人ずつ(${n}回・代わった ${swaps}回)`, note);
}

// ---- (2) ----
{
  const S = SIM.create({ stage: flat(["@..............X"]) }),
    f = S.foes[0];
  S.ward = 1;
  S.x = f.x - 3;
  S.y = f.y;
  S.vy = 0;
  const kill = run(S, { right: true }, 60, () => f.dead),
    n = S.n;
  say(f.dead && kill.some(e => e.k === "pop" && e.by === "ward"), "とげの雑音は、守りでさわると消える");
  S.x = f.x;
  run(S, {}, K.regrow * 2);
  const wait = f.dead;
  S.x = f.x - 6;
  const e = run(S, {}, K.regrow, () => !f.dead);
  say(wait && !f.dead && e.some(q => q.k === "regrow"), "4秒でまたわく。先頭の子がすぐそばにいる間は、待っている");
  S.ward = 1;
  S.inv = 0;
  S.x = f.x - 1.2;
  S.y = f.y;
  run(S, { right: true }, 60, () => f.dead);
  say(f.dead && S.n === n, "2回目からは、かけらは出ない");
}
{
  const S = SIM.create({ stage: 3, team: teamOf("white,blue,navy"), roster: ALL }),
    f = S.foes.find(f => f.type === "X");
  for (const m of S.meets) {
    Object.assign(S, { x: m.x, y: m.y, inv: 999 });
    run(S, {}, 5);
  }
  Object.assign(S, { x: f.x - 4, y: f.y, vy: 0, inv: 999 });
  run(S, {}, 60, () => f.dead);
  const by = f.by;
  Object.assign(S, { x: S.meets[2].x, y: S.meets[2].y, vy: 0 });
  run(S, {}, K.regrow * 2);
  say(by === "song" && f.dead, "10人の歌で消えた雑音は、もうわかない");
}

// ---- (3) ----
{
  const wide = flat(["@"], 900),
    out = {};
  for (const [name, I] of [
    ["立ち止まる", () => ({})],
    ["走り続ける", () => ({ right: true })],
    ["走りながらはねる", i => ({ right: true, held: i % 50 < 25, jump: i % 50 === 0 })],
    ["行ったり来たり", i => ({ right: i % 180 < 90, left: i % 180 >= 90 })],
    ["猛ダッシュをくりかえす", i => ({ right: true, swap: i % 200 === 60 ? "S" : i % 200 === 199 ? "T" : null })],
  ]) {
    let worst = 0;
    for (let k = 0; k < 8; k++) {
      const S = SIM.create({ stage: wide });
      S.x = 60;
      run(S, {}, 5);
      S.order = ["green", "silver", "black"];
      Object.assign(S.ch.red, { state: "bubble", t: 0, vx: 5 * (k % 2 ? 1 : -1), vy: 7, p: k * 0.8, x: S.x, y: S.y });
      let i = 0;
      while (S.ch.red.state === "bubble" && i < 60 * 40) run(S, I(i++));
      worst = Math.max(worst, i / 60);
    }
    out[name] = +worst.toFixed(1);
  }
  say(
    Object.values(out).every(t => t < 14),
    "泡は、何をしていても、14秒以内にもどってくる",
    Object.entries(out)
      .map(([k, t]) => `${k} ${t}秒`)
      .join("・"),
  );
}

// ---- (4) ----
{
  const at = (no, team, x, y, face = 1) => {
    const S = SIM.create({ stage: no, team: teamOf(team), roster: ALL });
    S.foes = [];
    Object.assign(S, { x, y, safe: { x, y }, vx: 0, vy: 0, face });
    return S;
  };
  // 2面の橋(手前の岸から、そっぽを向く)
  const L = SIM.create({ stage: 1 }).L,
    i = L.helps.findIndex(h => h.bridge),
    h = L.helps[i],
    left = Math.min(...h.tiles.map(q => q.x)) - 1.2,
    y = h.y;
  const a = at(1, "", left, y, -1);
  run(a, {}, 400);
  say(a.helps[i].open > 0, "2面: 木のおばけが、橋を下ろしてくれる");
  const b = at(1, "yellow", left, y, -1);
  run(b, {}, 400);
  const none = b.helps[i].open === 0;
  press(b, "A");
  const e = run(b, k => ({ right: k < 2, held: true, jump: k === 5 || k === 20 }), 150);
  say(none && b.order[0] === "yellow" && b.helps[i].open > 0, "2面: イエローが隊にいるとおばけはいない。イエローの手が、同じひもをひける");
  press(b, "A");
  say(b.order[0] === "green" && !b.ch.yellow, "2面: グリーンに代えれば、おばけは木のうしろにもどる");
  // フクロウ
  const o = L.owls[0],
    q = L.treasures.reduce((p, c) => (Math.hypot(c.x - o.x, c.y - o.y) < Math.hypot(p.x - o.x, p.y - o.y) ? c : p)),
    hoot = team => run(at(1, team, q.x - 3, q.y), {}, 60).some(e => e.k === "hoot");
  say(hoot("") && !hoot("navy"), "2面: ネイビーが隊にいると、フクロウは鳴かない");
  // 見張りのブラウン
  const D = SIM.create({ stage: 2 }).L.dogs[0],
    glare = team => run(at(2, team, D.x - 4, D.y), {}, 600).some(e => e.k === "glare");
  say(glare("") && !glare("brown"), "3面: ブラウンが隊にいると、見張りのブラウンはいない");
}

// ---- (5) ----
{
  const S = SIM.create({ stage: 0 });
  S.foes = [];
  Object.assign(S, { x: S.L.goal.x - 5, y: S.L.goal.y, vx: 0, vy: 0, safe: { x: S.L.goal.x - 5, y: S.L.goal.y } });
  S.order = ["red", "green", "silver"];
  Object.assign(S.ch.black, { state: "bubble", t: 0, vx: 0, vy: 7, x: S.x, y: S.y });
  run(S, { right: true }, 240, () => S.phase === "goal");
  const gone = S.ch.black.state,
    e = run(S, {}, K.goalBack + 80);
  say(
    S.phase === "goal" && gone === "bubble" && e.some(q => q.k === "back") && S.order.length === 4 && !S.whole,
    "はぐれたままゴールしても、7秒で舞台にもどる(「4人そろって」の印は、つかない)",
  );
  say(
    Math.abs(S.ch.black.y - S.L.goal.y) < 0.01 && new Set(S.order.map(id => S.ch[id].x.toFixed(1))).size === 4,
    "もどった子も、舞台に、かさならずに立つ",
    S.order.map(id => (S.ch[id].x - S.L.goal.x).toFixed(1)).join(" "),
  );
}

// ---- (6) ----
{
  // 2面の最後のがけは、きのこにのって、グリーンの2回目のジャンプか、ブラックの踏みつけで越える
  const team = ["red", "yellow", "silver", "navy"],
    { L } = SIM.create({ stage: 1, team }),
    hill = L.segs.find(q => q.name === "四つの声の山"),
    s = L.signs.find(q => q.x > hill.x && q.id === 4),
    { who, html } = globalThis.WORDS.sign(1, s.id, team, { first: "red" });
  say(who.join() === "black" && html.includes("くり返し"), "2面: グリーンもブラックもいない隊には、最後のがけの札が、代わる子を教える");
}
console.log(bad ? `思ったのと違うところ: ${bad}` : "すべて思ったとおり");
process.exit(bad ? 1 : 0);
