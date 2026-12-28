// 5面「夕やけのガラスの街」のしかけが、思ったとおりに働くか。
// node test/stage5.test.js [関門の番号(0〜13)] [ソプラノの名前] … 番号を書くと、その関門を10人で調べるところだけ(名前も書くと、その子のいる12通りの隊だけ)。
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
  BPM = LEVEL.STAGES[4].bpm;
// ---- 関門: 1人だけで通れるのはだれか。4人の声をつなげば、だれの隊でも通れること ----
const GATES = [
  ["ガラスの門", 8, 0, q => q.x > 25.5 && q.y > 5.9, ["green", "silver", "blue"]],
  ["声のリレー", 7, 0, q => q.x > 37 && q.y > -0.1, ["navy"]],
  ["はなれたガラス", 5, 0, q => q.x > 28 && q.y > -0.1, ["green", "yellow", "navy"]],
  ["ざわめきの広場", 5, 0, q => q.x > 30 && q.y > -0.1, ALL],
  ["声の井戸", 4, 0, q => q.x > 38 && q.y > -8.1, ALL.filter(id => part(id) !== "S")], // ソプラノのままでは、いちばん上のガラスからおりられない
  ["色のさす地下道", 4, 0, q => q.x > 37 && q.y > -0.1, ["green", "silver", "blue", "navy"]], // 遠くへとべる4人
  ["三拍子の階段", 2, 0, q => q.x > 29 && q.y > 12.9, ALL.filter(id => part(id) !== "B")], // 階段の字は S・A・T だけ
  ["三拍子の橋", 3, 0, q => q.x > 35 && q.y > -0.1, ALL.filter(id => part(id) !== "B" || id === "navy")], // 橋の字も S・A・T だけ
  ["ひびの橋", 5, 0, q => q.x > 29 && q.y > -0.1, ["red", "navy", "green", "silver", "blue"], ALL], // 走りぬける2人と、大きくとんで先へおりる3人。ほかの子は、1コマもむだなくとべたときだけ
  ["三拍子の谷", 3, 0, q => q.x > 22 && q.y > -0.1, ["navy", "pink"]], // 拍に合わせてはばたく子と、かくれた足場が見える子
  ["光の塔", 2, 0, q => q.x > 20 && q.y > 7.9, ["green", "silver", "black"]], // 1階から2階。シルバーは特大ジャンプ、ブラックはきのこを踏みつける
  ["光の塔", 22, 8, q => q.x < 21 && q.y > 16.9, ALL.filter(id => part(id) !== "B")], // 2階から3階は、三拍子のガラス
  ["光の塔", 10, 17, q => q.x > 16 && q.y > 25.9, ["silver"], [], 8], // 3階から上。下の階へもどる道は、探さない
  ["歌い返しの大窓", 4, 0, q => q.x > 31, []], // 4人の声がいる
];
if (process.argv[2]) {
  const [seg, x, y, ok, can, luck = [], back = 60] = GATES[process.argv[2]]; // luck: 人の手では、まず通れないが、探検家なら見つけることのある子
  const at = team => {
    const S = SIM.create({ stage: 4, team }),
      g = S.L.segs.find(s => s.name === seg);
    Object.assign(S, { x: g.x + x, y: g.base + y, from: g.base + y, front: g.x + x });
    S.safe = { x: S.x, y: S.y };
    S.cp = S.L.bells.filter(b => b.x < S.x - 1).length - 1;
    S.g = g;
    return S;
  };
  const goal = S => q => q.ground && ok({ x: q.x - S.g.x, y: q.y - S.g.base }),
    pass = [];
  for (const who of process.argv[3] ? [] : ALL) {
    // ガラスのない所では、レッドは、うしろで力をためられるように、動きの技がないイエローと2人で
    const red = who === "red" && ["ひびの橋", "三拍子の谷"].includes(seg),
      S = at(red ? ["red", "yellow", "silver", "brown"] : teamWith(who));
    S.order = red ? ["yellow", "red", "silver", "brown"] : [who, ...S.order.filter(id => id !== who)];
    if (
      (can.includes(who) ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2]).some(
        seed =>
          explore(S, {
            seed,
            tries: 9000,
            back,
            parts: red ? ["S", "A"] : [part(who)],
            allow: q => (red ? (q.order[0] === "red" || q.order[0] === "yellow") && !q.hand : q.order[0] === who),
            until: goal(S),
          }).ok,
      )
    )
      pass.push(who);
  }
  const fair = pass.filter(id => can.includes(id) || !luck.includes(id)).sort(),
    good = fair.join() === can.slice().sort().join();
  if (!process.argv[3]) say(good, `${seg}: 1人で通れるのは ${fair}`, good ? "" : `(思っていたのは ${can})`);
  // どの4人でも。途中で、るすばんの子に代わらなくても通れるか
  const stuck = [];
  for (const s of process.argv[3] ? [process.argv[3]] : ["red", "pink", "white"])
    for (const a of ["green", "yellow"])
      for (const t of ["silver", "blue"])
        for (const b of ["black", "navy", "brown"]) {
          const S = at([s, a, t, b]);
          if (![1, 2, 3, 4].some(seed => explore(S, { seed, tries: 12000, back, until: goal(S) }).ok)) stuck.push([s, a, t, b].join("+"));
        }
  console.log(
    `  ${seg}: ${process.argv[3] ? process.argv[3] + " のいる12" : "36"}通りの隊のうち、代わらずに通れないのは ${stuck.length}  ${stuck.join(" ")}`,
  );
  process.exit(bad ? 1 : 0);
}
// しかけだけの小さな地図
const mini = (map, o = {}) => ({
  key: "mini" + map.length,
  name: "小さな地図",
  theme: "dusk",
  song: 0,
  bpm: BPM,
  beats: 3,
  guests: [],
  goal: 0,
  parts: [{ name: "小さな地図", base: 0, sky: true, trees: "_", petals: ["#fff"], map, ...o }],
});
function make(map, o = {}) {
  const S = SIM.create({ stage: mini(map, { letters: o.letters, calls: o.calls }), team: o.team || teamWith(o.who), roster: ALL });
  if (o.who) S.order = [o.who, ...S.order.filter(id => id !== o.who)];
  if (o.x) Object.assign(S, { x: o.x, front: o.x });
  if (o.beat !== undefined) S.beat = o.beat;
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
const got = (S, k) => S.log.filter(e => e.k === k),
  row = (y, s) => `\n ${String(y).padStart(2)}|${s}`;

// ---- 声のガラス ----
{
  const map = row(3, "..........") + row(2, "..........") + row(1, "..@.......") + row(0, "GGGGGGGGGG") + row(-3, "##########"),
    who = {};
  for (const p of "SAEB")
    for (const id of ALL) {
      const S = make(map.replace(/G/g, p), { who: id });
      run(
        S,
        () => ({}),
        (S, i) => i > 60,
      );
      if (S.y === 1) (who[p] ||= []).push(id);
    }
  say(
    Object.entries(who).every(([p, ids]) => ids.join() === ALL.filter(id => part(id) === (p === "E" ? "T" : p)).join()),
    "声のガラスには、同じ字の子だけが、のれる",
    Object.entries(who)
      .map(([p, ids]) => `${p === "E" ? "T" : p}=${ids}`)
      .join("  "),
  );
}
const TWO = row(4, ".".repeat(24)) + row(1, "..@....................." + "") + row(0, "SSSSSS...AAAAAA...EEEEEE") + row(-4, "#".repeat(24));
{
  // 跳んでいる間に代わって、わたる
  const S = make(TWO, { who: "red" });
  let jumps = 0;
  const next = { S: "A", A: "T" };
  const t = run(
    S,
    S => {
      const p = SIM.lead(S).part,
        edge = S.ground && SIM.type(S, Math.floor(S.x + 0.5), Math.round(S.y) - 1) === 0,
        up = !S.ground && S.vy < 0;
      if (edge) jumps++;
      return { right: true, jump: edge, held: true, swap: up && next[p] && S.x > (p === "S" ? 6 : 15) ? next[p] : null };
    },
    S => S.x > 21 && S.ground,
  );
  say(t && S.y === 1 && !S.lost, "跳んでいる間に代わると、つぎの字のガラスにのれる", `${jumps}回跳んで、${t.toFixed(1)}秒`);
}
{
  const S = make(TWO, { who: "red" });
  run(
    S,
    (S, i) => ({ swap: i === 20 ? "A" : null }),
    (S, i) => i > 90,
  );
  say(S.y === -3 && !S.lost, "のったまま、ちがう字の子に代わると、すりぬけて、下の床におりる");
  const T = make(TWO, { who: "red" });
  run(
    T,
    (S, i) => ({ swap: i === 20 ? "A" : null, jump: i === 23, held: true }),
    (S, i) => i === 40,
  );
  say(T.y > 1.5, "代わったすぐあと(0.1秒まで)なら、まだ跳べる", `高さ ${(T.y - 1).toFixed(1)}`);
}
{
  // 着地のときに、代わるのが何コマおくれても、のせてもらえるか
  const late = [];
  for (let d = -20; d < 12; d++) {
    const S = make(TWO, { who: "red", x: 7.6 });
    Object.assign(S, { x: 10.5, y: 3.4, ground: false, vy: 0 });
    let hit = null;
    for (let i = 0; i < 90; i++) {
      if (hit === null && S.y < 1) hit = i;
      SIM.step(S, {});
    }
    const T = make(TWO, { who: "red" });
    Object.assign(T, { x: 10.5, y: 3.4, ground: false, vy: 0 });
    run(
      T,
      (S, i) => ({ swap: i === hit - 1 + d ? "A" : null }),
      (S, i) => i > 90,
    );
    if (T.y === 1) late.push(d);
  }
  say(
    late.length && late[0] === -20 && late.at(-1) >= 3 && late.at(-1) <= 5,
    "代わるのが少しおくれても、上にのせてもらえる",
    `着地の ${late.at(-1)} コマあとまで`,
  );
}

// ---- 三拍子の階段 ----
{
  const S = make(row(1, "..@.......") + row(0, "ssssssssss") + row(-3, "##########"), { who: "red" }),
    on = {};
  for (const p of "SATB") {
    const b = [];
    for (let q = 0; q < 9; q += 0.25) {
      S.beat = q;
      if (SIM.onStep(S, LEVEL.STEP, p)) b.push(q);
    }
    on[p] = b.length ? [b[0], b.at(-1), b.length] : null;
  }
  // S は 8拍目から(ひとまわりして)3.5拍まで、A は 2〜6.5、T は 5〜9.5
  say(
    on.S[2] === 18 && on.A.join() === "2,6.25,18" && on.T[2] === 18 && !on.B,
    "三拍子の階段は、1小節ごとに S→A→T。1拍前からのれて、半拍あとまでのっていられる",
    `A は ${on.A[0]}〜${on.A[1] + 0.25} 拍`,
  );
}
// 2マスずつ上がる階段。k 段目は、k 小節おくれて同じ字になる
const LETTERS = "sea",
  STAIRS = (() => {
    const w = 34,
      rows = Array.from({ length: 16 }, () => ".".repeat(w).split(""));
    for (let k = 0; k < 6; k++) for (let i = 0; i < 3; i++) rows[1 + k * 2][5 + k * 4 + i] = LETTERS[k % 3];
    for (let i = 29; i < w; i++) for (let y = 0; y < 13; y++) rows[y][i] = "#";
    rows[0][2] = "@";
    return (
      rows
        .map((r, y) => row(y, r.join("")))
        .reverse()
        .join("") + row(-1, "#".repeat(w))
    );
  })();
{
  // 同じ子のまま、1小節に1段ずつ。「3」で跳んで、つぎの段へ
  const S = make(STAIRS, { who: "pink", team: teamWith("pink"), beat: 1 });
  let k = -1;
  const steps = [];
  const t = run(
    S,
    S => {
      if (S.ground) k = S.y < 0.5 ? -1 : (Math.round(S.y) - 2) / 2;
      const next = k + 1 < 6 ? 6.5 + (k + 1) * 4 : 31,
        due = S.ground && SIM.count(S) >= 2.1 && SIM.count(S) < 2.4 && (k >= 0 || SIM.letter(S, LEVEL.STEP, 1) === "S"),
        d = (S.ground && !due ? (k < 0 ? 3.6 : 7.5 + k * 4) : next) - S.x; // 段の上では、右のはしで待つ
      if (due) steps.push(S.beat / 3);
      return { right: d > 0.2, left: d < -0.2, jump: due, held: true };
    },
    S => S.ground && S.x > 29 && S.y > 12,
    60 * 30,
  );
  say(
    t && steps.length === 7 && steps.at(-1) - steps[0] < 6.2,
    "階段は、同じ子のままでも、1小節に1段ずつのぼれる",
    `6段を ${t && t.toFixed(1)}秒`,
  );
}
{
  // どんどん代わって、速くのぼる
  const S = make(STAIRS, { who: "red", beat: 0 });
  let k = -1;
  const t = run(
    S,
    S => {
      const ty = Math.round(S.y) - 1;
      if (S.ground) k = S.y < 0.5 ? -1 : (ty - 1) / 2;
      const n = k + 1,
        x = n < 6 ? 6.5 + n * 4 : 31,
        d = x - S.x,
        t = n < 6 ? LEVEL.STEP + "sae".indexOf(LETTERS[n % 3]) : 0;
      // のっている間に字が変わったら、その字に代わる
      let swap = null;
      const here = k >= 0 && k < 6 ? LEVEL.STEP + "sae".indexOf(LETTERS[k % 3]) : 0;
      if (S.ground && here && SIM.count(S) >= 2 && SIM.lead(S).part !== SIM.letter(S, here, 1)) swap = SIM.letter(S, here, 1);
      if (!S.ground && t && S.vy < 4) {
        const p = SIM.count(S) >= 2 ? SIM.letter(S, t, 1) : SIM.letter(S, t);
        if (SIM.lead(S).part !== p) swap = p;
      }
      const e = (S.ground ? (k < 0 ? 3.6 : 7.6 + k * 4) : x) - S.x;
      return { right: e > 0.2, left: e < -0.2, jump: S.ground && !S.cool && e < 0.3, held: true, swap };
    },
    S => S.ground && S.x > 29 && S.y > 12,
    60 * 30,
  );
  say(t && t < 7, "どんどん代わると、小節を待たずに、もっと速くのぼれる", `6段を ${t && t.toFixed(1)}秒`);
}

// ---- 歌い返し ----
{
  const HALL = row(6, "............Q...............") + row(2, "......................H.....") + row(1, "......................H.....") + row(0, "....@.................H.....") + row(-1, "#".repeat(28)), // prettier-ignore
    calls = ["SAT", "BTAS"],
    sung = S => S.calls[0].shown === calls[S.calls[0].row]?.length,
    make1 = () => make(HALL, { who: "red", calls, beat: 0.4 }),
    // keys を、10コマおきに押していく
    tap = (S, keys) =>
      run(
        S,
        (S, i) => ({ swap: i % 10 === 0 ? keys[i / 10] : null }),
        (S, i) => i >= keys.length * 10,
      );
  {
    const S = make1();
    S.x = 11;
    S.log.length = 0;
    const at = [];
    run(S, () => (S.log.filter(e => e.k === "call").length > at.length && at.push(Math.floor(S.beat)), {}), sung);
    const read = got(S, "call").map(e => e.part).join(""); // prettier-ignore
    say(read === "SAT" && got(S, "call")[0].n === 0 && Math.floor(S.beat) === 5, "大きな雑音は、小節の頭から、1拍に1つずつ歌う", `${read} の3つ目は ${Math.floor(S.beat)} 拍目`); // prettier-ignore
    tap(S, "SAT");
    const one = got(S, "answer").length === 3 && got(S, "echo").length === 1 && !got(S, "wrong").length && S.calls[0].row === 1;
    say(one, "歌った順に押すと、歌い返せる。もう先頭の声部のキーも、数に入る");
    run(S, () => {}, sung);
    tap(S, "BTAS");
    const open = got(S, "open").length === 1;
    run(S, () => ({ right: true }), S => S.x > 25, 400); // prettier-ignore
    say(open && S.x > 25 && !S.lost, "みんな歌い返すと、とびらが開いて、先へ行ける");
  }
  {
    const S = make1();
    S.x = 11;
    run(S, () => {}, sung);
    tap(S, "SBSA");
    const q = S.calls[0];
    say(got(S, "wrong").length === 1 && q.n === 2 && q.row === 0 && sung(S), "まちがえても、その行のはじめから、すぐにやり直せる。字は、見えたまま"); // prettier-ignore
    tap(S, "SAT");
    say(q.row === 1, "とちゅうでも、はじめの字を押せば、はじめから数え直してもらえる");
    tap(S, "BT");
    say(!got(S, "wrong")[1] && !q.n, "つぎの行を歌いはじめる前に押しても、まちがいにはならない");
  }
  {
    const S = make1();
    S.x = 1;
    S.calls[0].x = 14;
    run(S, () => ({}), (S, i) => i > 400); // prettier-ignore
    const quiet = !got(S, "call").length;
    run(S, () => ({ right: true }), S => S.x > 23 || got(S, "call").length, 600); // prettier-ignore
    say(quiet && got(S, "call").length, "近づくまでは、歌いはじめない", `窓まで ${(14 - S.x).toFixed(0)}マスで歌いはじめた`);
    run(S, () => ({ right: true }), (S, i) => i > 300); // prettier-ignore
    say(S.x < 22, "歌い返すまでは、とびらが通せんぼする");
  }
}

// ---- ひびの橋 ----
const FRAIL = n =>
  row(3, ".".repeat(n + 16)) +
  row(0, "..@" + ".".repeat(n + 13)) +
  row(-1, "########" + "r".repeat(n) + "########") +
  row(-2, "########" + ".".repeat(n) + "########");
{
  const go = (who, n, o = {}) => {
    const S = make(FRAIL(n), { who, team: o.team });
    if (who === "red") {
      S.order = ["green", "red", "silver", "black"];
      return [
        S,
        run(
          S,
          (S, i) => ({ right: true, swap: i === 2 ? "S" : null, jump: o.jump?.(S), held: true }),
          S => S.lost || (S.x > n + 9 && S.ground),
        ),
      ];
    }
    // off は、最後に橋の上にいた所
    return [
      S,
      run(
        S,
        S => ({ right: true, jump: o.jump?.(S), held: true }),
        S => (S.ground && !S.lost && (S.off = S.x), S.lost || (S.x > n + 9 && S.ground)),
      ),
    ];
  };
  const [R] = go("red", 20),
    far = ALL.filter(id => id !== "red").map(id => {
      const [S] = go(id, 20);
      return [id, S.lost ? S.off - 8 : 99];
    });
  say(!R.lost, "ひびの橋(20マス)は、レッドの猛ダッシュなら、割れる前に走りぬけられる");
  say(
    far.every(([, x]) => x < 13),
    "ほかの子が走ると、とちゅうで追いつかれる",
    far.map(([id, x]) => `${id} ${x.toFixed(0)}`).join("、") + " マス",
  );
  // 落ちた橋は、しばらくすると、またかかる
  const [S] = go("pink", 20);
  const t = run(
    S,
    () => ({ left: S.x > 3 }),
    S => !S.crumble.size,
  );
  say(t && t < 6, "落ちた橋は、もとにもどる", `${t && t.toFixed(1)}秒`);
}

// ---- 字のついた雑音 ----
{
  const w = 22,
    map = row(6, ".".repeat(w)) + row(1, "..........f" + ".".repeat(w - 11)) + row(0, "..@" + ".".repeat(w - 3)) + row(-1, "#".repeat(w)),
    result = {};
  for (const hold of [true, false])
    for (const id of ALL) {
      const S = make(map, { who: id, letters: "A" });
      Object.assign(S, { x: 10.5, y: 4.2, ground: false, vy: -1 });
      let top = 0;
      run(
        S,
        () => ({ held: hold }),
        (S, i) => {
          if (got(S, "pop").length || got(S, "clang").length) top = Math.max(top, S.y - 1.8);
          return i > 45;
        },
      );
      (result[got(S, "pop").length ? "消した" : got(S, "clang").length ? "はね返った" : "?"] ||= []).push([id, top]);
      if (S.lost) result.lost = id;
    }
  const pop = result["消した"] || [],
    back = result["はね返った"] || [];
  say(
    pop.length === 4 && pop.every(([id]) => part(id) === "A") && back.length === 16 && !result.lost,
    "A の雑音をふんで消せるのは、アルトの子だけ。ほかの子は、はね返るだけで、はぐれない",
    `はねる高さ 同じ字 ${Math.min(...pop.map(q => q[1])).toFixed(1)}〜${Math.max(...pop.map(q => q[1])).toFixed(1)} / ちがう字 ${Math.min(...back.map(q => q[1])).toFixed(1)}〜${Math.max(...back.map(q => q[1])).toFixed(1)}`,
  );
  say(
    Math.max(...pop.map(q => q[1])) - Math.min(...pop.map(q => q[1])) < 0.3,
    "ジャンプのボタンを押していても、いなくても、同じだけはねる",
  );
}
{
  // 4マスおきの雑音を、代わりながら続けてふんで、谷をわたる。消えた雑音は、またわく
  const map =
      row(6, ".".repeat(38)) +
      row(1, "..........f...f...f...................") +
      row(0, "..@" + ".".repeat(35)) +
      row(-1, "########" + ".".repeat(14) + "################") +
      row(-2, "########" + ".".repeat(14) + "################"),
    S = make(map, { who: "red", letters: "SAT" }),
    order = "SAT";
  let n = 0;
  const t = run(
    S,
    S => {
      n = got(S, "pop").length;
      const want = order[Math.min(n, 2)],
        f = S.foes.find(f => !f.dead && f.x > S.x - 0.3),
        d = f && !S.ground ? f.x - S.x : 9;
      return {
        right: S.ground || !f || d > 0.05,
        jump: S.ground && S.x > 6.6 && S.x < 9,
        held: true,
        swap: SIM.lead(S).part !== want ? want : null,
      };
    },
    S => S.lost || (S.ground && S.x > 21.6),
  );
  n = got(S, "pop").length;
  say(t && !S.lost && n === 3, "S・A・T の雑音を、代わりながら続けてふむと、谷をわたれる", `${t && t.toFixed(1)}秒 ${n}つ`);
  run(
    S,
    () => ({}),
    (S, i) => i > K.regrow + 10,
  );
  say(S.foes.every(f => !f.dead) && S.popped === 3 && S.n === 3, "うかんでいる字つきの雑音は、消えても、4秒でまたわく(かけらは、1回だけ)");
}
{
  // 技とのかかわり: レッドの猛ダッシュ・ブラックの踏みつけ・ホワイトの守り・ブラウンのにらみ・イエローの手
  const flat = (c, letters, who, o = {}) =>
    make(row(5, ".".repeat(30)) + row(0, `..@.......${c}` + ".".repeat(19)) + row(-1, "#".repeat(30)), { who, letters, ...o });
  const R = flat("w", "B", "green", { team: ["red", "green", "silver", "black"] });
  run(
    R,
    (S, i) => ({ right: true, swap: i === 2 ? "S" : null }),
    S => S.x > 16 || S.lost,
  );
  say(!R.lost && R.log.some(e => e.k === "pop" && e.by === "dash"), "レッドの猛ダッシュは、字がちがっても、はじきとばす");
  for (const [letters, ok] of [
    ["B", true],
    ["S", false],
  ]) {
    const S = flat("w", letters, "black", { team: teamWith("black") });
    S.foes[0].vx = 0;
    Object.assign(S, { x: 8.9, y: 4, ground: false, vy: 0 });
    run(
      S,
      (S, i) => ({ jump: i === 0 }),
      (S, i) => i > 70,
    );
    say(S.foes[0].dead === ok, `ブラックの踏みつけのひびきは、${letters} の雑音${ok ? "を消す" : "には、とどかない"}`);
  }
  const W = flat("w", "B", "white", { team: teamWith("white") });
  W.ward = 1;
  run(
    W,
    () => ({ right: true }),
    S => S.x > 14 || S.lost,
  );
  say(!W.lost && W.ward === 0, "ホワイトの守りは、字がちがっても、1回ふせぐ");
  const B = flat("f", "S", "brown", { team: teamWith("brown") });
  Object.assign(B.foes[0], { x: 7.5, y0: 0 });
  run(
    B,
    (S, i) => ({ jump: i === 60 || i === 74, held: i < 80 }),
    (S, i) => i > 90,
  );
  say(B.foes[0].stone > 0, "ブラウンがにらむと、字がちがっても、石になる");
}
process.exit(bad ? 1 : 0);
