/* 能力が重なっていないか。10人に同じ課題をやらせて、下の表のとおりかを確かめる。
   どの2人をくらべても「その子にできて、もう1人にはできないこと」があれば、上位互換はいない。
   最後に、はねるきのこが、ジャンプの押し方で弱くならないことも確かめる
   node test/skill.test.js [調べる子(red,pink など。書かなければ全員)] */
const SIM = require("../js/sim.js"),
  LEVEL = require("../js/level.js"),
  { explore, teamOf } = require("./explore.js");
const who = process.argv[2]
  ? process.argv[2].split(",")
  : ["red", "pink", "white", "green", "yellow", "silver", "blue", "black", "navy", "brown"];
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};

// ---- 課題 ----
// rows は上の段から。いちばん下が高さ -1(床)
const stage = (rows, low = -1) => ({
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
        sky: true,
        map: "\n" + rows.map((s, i) => `${rows.length - 1 - i + low}|${s}`).join("\n"),
      },
    ],
  }),
  n = (c, k) => c.repeat(k),
  // 高さ h のがけ。床は c(# 土、= 石)
  cliff = (h, c) =>
    stage([...Array.from({ length: h }, (_, i) => (i === h - 1 ? ".@" + n(".", 10) : n(".", 12)) + n("=", 8)), n(c, 12) + n("=", 8)]),
  // はば w の谷。床は石
  gap = w => stage([".@" + n(".", 22 + w), n("=", 12) + n(".", w) + n("=", 12)]),
  up = h => q => q.ground && q.y > h - 0.01 && q.x > 12.2,
  over = w => q => q.ground && q.x > 12 + w && q.y > -0.01;
const TESTS = {
  石の上から4マスのがけ: [cliff(4, "="), up(4)],
  土の上から6マスのがけ: [cliff(6, "#"), up(6)],
  "6マスのがけを、2つつづけて": [
    stage([
      ...Array.from({ length: 6 }, () => n(".", 22) + n("=", 8)),
      ...Array.from({ length: 6 }, (_, i) => (i === 5 ? ".@" + n(".", 10) : n(".", 12)) + n("#", 10) + n("=", 8)),
      n("#", 22) + n("=", 8),
    ]),
    q => q.ground && q.y > 11.9,
  ],
  "9マスのがけ": [cliff(9, "="), up(9)],
  石の上から9マスの谷: [gap(9), over(9)],
  石の上から20マスの谷: [gap(20), over(20)],
  "30マスを、3秒で走る": [stage([".@" + n(".", 58), n("#", 60)]), q => q.x > 31.5, q => q.t < 180],
  "むこうのひもでしか、あかない門": [
    stage([
      ...Array.from({ length: 12 }, () => n(".", 12) + "=" + n(".", 11)),
      ...Array.from({ length: 2 }, () => n(".", 12) + "H" + n(".", 11)),
      ".@" + n(".", 10) + "H" + n(".", 5) + "!" + n(".", 5),
      n("=", 24),
    ]),
    q => q.x > 14,
  ],
  ひびの入った床の下: [
    stage([".@" + n(".", 18), "=====xxx" + n("=", 12), "=" + n(".", 18) + "=", "=" + n(".", 18) + "=", n("=", 20)], -4),
    q => q.y < -2.5,
  ],
  "いばらのかべを、長い間をあけて5つ": [
    stage([
      ...Array.from({ length: 2 }, () => n("=", 78)),
      ...Array.from({ length: 5 }, (_, i) => (i === 4 ? ".@" + n(".", 10) : n(".", 12)) + ("%" + n(".", 12)).repeat(5) + "."),
      n("=", 78),
    ]),
    q => q.x > 66,
  ],
  // とげの雑音(X)は、ふむといたい。石にすれば、のれる
  "とげの雑音をのぼって、12マスのがけ": [
    stage([
      n(".", 24) + n("=", 8),
      ...Array.from({ length: 12 }, (_, i) => {
        const y = 11 - i,
          x = { 1: 8, 3: 11, 5: 14, 7: 17, 9: 20 }[y],
          q = [...(y ? n(".", 24) : ".@" + n(".", 22))];
        if (x) q[x] = "X";
        return q.join("") + n("=", 8);
      }),
      n("=", 32),
    ]),
    q => q.ground && q.y > 11.9 && q.x > 24.2,
  ],
  かくれた宝: [stage([n(".", 20), ".@" + n(".", 10) + "*" + n(".", 7), n("#", 20)]), q => q.treasures[0].got],
};
// だれに、どれができるか
const CAN = {
  red: ["石の上から9マスの谷", "30マスを、3秒で走る"],
  pink: ["かくれた宝"],
  white: ["いばらのかべを、長い間をあけて5つ"],
  green: ["石の上から4マスのがけ", "石の上から9マスの谷"],
  yellow: ["むこうのひもでしか、あかない門"],
  silver: ["石の上から4マスのがけ", "土の上から6マスのがけ", "9マスのがけ"],
  blue: ["土の上から6マスのがけ", "6マスのがけを、2つつづけて"],
  black: ["ひびの入った床の下"],
  navy: ["石の上から9マスの谷", "石の上から20マスの谷"],
  brown: ["とげの雑音をのぼって、12マスのがけ"],
};
{
  const pair = [];
  for (const a in CAN)
    for (const b in CAN) if (a !== b && CAN[a].every(k => CAN[b].includes(k))) pair.push(`${a} にできることは、ぜんぶ ${b} にもできる`);
  say(!pair.length, "どの2人にも、その子だけができることがある", pair.join("、"));
}
for (const id of who) {
  const got = [];
  for (const [name, [map, until, allow = () => true]] of Object.entries(TESTS)) {
    const S = SIM.create({ stage: map, team: teamOf(id) });
    // その子だけで進む。レッドは、うしろで力をためておいて、先頭に出てからが本番(それまでは、光っていないシルバーが前)
    S.order = id === "red" ? ["silver", "red", "green", "black"] : [id, ...S.order.filter(q => q !== id)];
    if (id === "red") S.ch.silver.star = false;
    // 「できる」は1回見つかれば分かるので、見つかるまで、種を変えて何度も探す
    const seeds = CAN[id].includes(name) ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 3];
    const ok = seeds.some(
      seed =>
        explore(S, {
          until,
          seed,
          tries: 8000,
          back: 60,
          parts: [SIM.CAST[id]],
          allow: q => allow(q) && (id === "red" || q.order[0] === id),
        }).ok,
    );
    if (ok) got.push(name);
  }
  const more = got.filter(k => !CAN[id].includes(k)),
    less = CAN[id].filter(k => !got.includes(k));
  say(
    !more.length && !less.length,
    `${id}: ${got.join("・")}`,
    [more.length && "思ったよりできた: " + more, less.length && "できるはず: " + less].filter(Boolean).join("  "),
  );
}

// ---- はねるきのこ ----
{
  const L = LEVEL.build(1),
    g = L.segs.find(s => s.name === "きのこのわたり"),
    X = Array.from({ length: g.w }, (_, i) => g.x + i).find(x => L.at(x, 9) === LEVEL.MUSH) + 1;
  // きのこに上からのって、はねたあと t コマ目にジャンプを押す(null なら押さない)。hold は、押したままにするか
  const hop = (id, t, hold) => {
    const S = SIM.create({ stage: 1, team: teamOf(id) });
    S.order = [id, ...S.order.filter(q => q !== id)];
    S.foes = [];
    Object.assign(S, { x: X, y: 12, vx: 6, vy: -5, ground: false, coy: 0 });
    let at = -1,
      top = 0,
      x0 = 0;
    for (let i = 0; i < 300; i++) {
      const k = at < 0 ? -1 : i - at;
      SIM.step(S, { right: true, jump: t !== null && k === t, held: t === null ? hold : k >= t });
      const again = S.ev.filter(e => e.k === "spring").length;
      S.ev.length = 0;
      if (again && at < 0) {
        at = i;
        x0 = S.x;
        continue;
      }
      if (at < 0) continue;
      top = Math.max(top, S.y - 10);
      if (again || S.y < 10 || (S.ground && i > at + 5)) break;
    }
    return { top, far: S.x - x0 };
  };
  for (const id of who) {
    const free = hop(id, null, false),
      worse = [];
    for (const [name, q] of [
      ["押しっぱなし", hop(id, null, true)],
      ["はねた直後", hop(id, 3)],
      ["のぼる途中", hop(id, 15)],
      ["もう少しで、てっぺん", hop(id, 24)],
    ])
      if (q.top < free.top - 0.05 || q.far < free.far - 0.3) worse.push(`${name} 高さ${q.top.toFixed(1)} 距離${q.far.toFixed(1)}`);
    say(
      !worse.length && free.top > 4.5,
      `きのこ: ${id} は、いつ押しても、押さないときより弱くならない`,
      `高さ${free.top.toFixed(1)} 距離${free.far.toFixed(1)} ${worse.join("、")}`,
    );
  }
}
console.log(bad ? `思ったのと違うところ: ${bad}` : "すべて思ったとおり");
process.exit(bad ? 1 : 0);
