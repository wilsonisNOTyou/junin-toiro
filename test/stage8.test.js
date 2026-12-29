// 8面「音のない城」のしかけが、思ったとおりに働くか。
// node test/stage8.test.js [room 番号 | window 名前 | back 名前 | out 番号 | way 番号 | door post・call・chime | stuck 番号 | wild 番号] … 書けば、そこを探検家で調べる
//   room: 2人の部屋を、その2人なら通れて、1人だけでは通れないこと
//   window: 10の窓へ、その子がいれば(ほかにはレッドだけでも)入れること
//   back: 窓に入れないまま、とびらの前の鐘まで来ても、左へもどって、その子を窓に入れられること
//   out: どの窓に入ったあとでも、のこった1人が先へ進めること
//   way: 部屋の外の区間
//   door: 10の窓と、静けさの波のとびらは、10人いても、あけずには(上をこえても)通れないこと
//   stuck: 番号の鐘から、探検家が行けた場所をばらばらに選んで、そこから次の鐘(さいごは、ゴール)まで行けること
//   wild: でたらめに40秒押し続けても、こわれず、そのあと次の鐘まで行けること(番号は、種のはじめ。4つずつ)
// 書かなければ、しかけのほうを、じかに調べる
const SIM = require("../js/sim.js"),
  { explore } = require("./explore.js"),
  { CAST, K } = SIM;
let bad = 0;
const say = (ok, name, note = "") => {
  if (!ok) bad++;
  console.log(`${ok ? "○" : "×"} ${name}${note ? "  " + note : ""}`);
};
const make = () => SIM.create({ stage: 7 }),
  L = make().L,
  seg = name => L.segs.find(q => q.name === name),
  FOUND = ["red", ...L.meets.flatMap(m => m.ids)], // 見つかる順
  HALL = [seg("十の窓"), seg("十の窓のつづき")],
  door = q => [q.a - 0.5, L.segs.find(s => q.a - 2 < s.x + s.w).base]; // 部屋の入口
// (x, y) から始める。そこまでに会える子は、みんないる。gone: もう窓に入った子
function at(x, y, { gone = [], lead } = {}) {
  const S = make(),
    b = S.L.segs.find(q => x < q.x + q.w).base;
  for (const m of S.meets) m.got = m.x < x;
  S.crew = FOUND.slice(0, Math.max(1, 2 * S.meets.filter(m => m.got).length)).filter(id => !gone.includes(id));
  for (const q of S.posts) if (gone.includes(q.id)) q.on = 1;
  if (S.posts.every(q => q.on)) for (const h of S.helps) if (h.by === "post") h.open = 1; // 9人とも入ったら、とびらは開いている
  Object.assign(S, { x, y: y ?? b, from: y ?? b, front: x, room: -9 });
  S.safe = { x: S.x, y: S.y };
  S.cp = S.L.bells.filter(q => q.x < x).length - 1;
  SIM.step(S, {});
  S.ev.length = 0;
  if (lead) S.order.sort((a, b) => (b === lead) - (a === lead));
  return S;
}
const run = (S, n, I = {}) => {
  const ev = [];
  for (let i = 0; i < n; i++) {
    SIM.step(S, typeof I === "function" ? I(S, i) : I);
    ev.push(...S.ev.splice(0));
  }
  return ev;
};
const search = (S, o, seeds = 3, tries = 40000) => {
  let r;
  for (let seed = 1; seed <= seeds && !r?.ok; seed++) r = explore(S, { seed, tries, back: 80, ...o });
  return r;
};
const time = r => (r.ok ? (r.path.length / 60).toFixed(1) + "秒" : "進めたのは x=" + r.far.toFixed(1));
const partsOf = ids => [...new Set(ids.map(id => CAST[id]))];

const [, , what, which] = process.argv;
if (what === "room") {
  const q = L.rooms[which],
    end = s => s.ground && s.x > q.b + 1,
    from = lead => at(...door(q), { lead });
  const r = search(from(), { parts: partsOf(q.ids), until: end });
  say(r.ok, `${q.ids.join("と")}の部屋を、2人なら通れる`, time(r));
  for (const id of q.ids) {
    const S = from();
    run(S, 40, { right: true });
    if (S.order[0] !== id) S.order.reverse();
    const one = search(S, { parts: [], allow: s => s.order[0] === id, until: end }, 2, 15000);
    say(!one.ok, `${id}だけでは通れない`, time(one));
  }
} else if (what === "back") {
  const q = L.posts.find(q => q.id === which),
    bell = L.bells.at(-1),
    S = at(bell.x, bell.y, { gone: FOUND.filter(id => id !== which && id !== "red"), lead: "red" }),
    r = search(S, { left: true, parts: partsOf(["red", which]), until: s => s.posts.some(o => o.id === which && o.on) });
  say(r.ok, `とびらの前の鐘から、${which}の窓へもどれる`, time(r));
} else if (what === "window") {
  const q = L.posts.find(q => q.id === which),
    g = L.segs.find(s => q.x < s.x + s.w),
    S = at(g.x + 1.5, undefined, { gone: FOUND.filter(id => id !== which && id !== "red"), lead: "red" }),
    r = search(S, { parts: partsOf(["red", which]), allow: s => s.x < q.x + 16, until: s => s.posts.some(o => o.id === which && o.on) });
  say(r.ok, `${which}の窓へ、${which}がいれば入れる`, time(r));
} else if (what === "out") {
  const q = L.posts[which],
    first = +which < 5,
    S = at(q.x, q.y, { gone: FOUND.slice(1), lead: "red" });
  // その窓に入るために、もう開けたはずの所は、開けておく
  if (q.id === "yellow") for (const h of S.helps) if (h.by === "cord") h.open = 99;
  if (q.id === "white") S.briars = S.briars.map(() => 99);
  if (q.id === "black") for (let x = Math.floor(q.x) - 8; x < q.x + 8; x++) S.broken.add(x + "," + (HALL[0].base - 1));
  const to = first ? HALL[1].x + 1 : HALL[1].x + 69,
    r = search(S, { parts: ["S"], until: s => s.ground && s.x > to });
  say(r.ok, `${q.id}の窓から、1人でも先へ行ける`, time(r));
} else if (what === "way") {
  const name = ["城の門", "2人の廊下", "4人の広間", "6人の回廊", "8人の回廊", "大階段", "さいごの廊下", "10人の舞台"][which],
    g = seg(name),
    n = L.segs[L.segs.indexOf(g) + 1],
    alone = which > 5,
    S = at(g.x + (which > 0 ? 0.5 : 3.5), undefined, alone ? { gone: FOUND.slice(1) } : {}),
    r = search(S, { until: s => (n ? s.ground && s.x > n.x + 0.5 && s.meets.every(m => m.got || m.x > n.x) : s.phase === "goal") });
  say(r.ok, `「${name}」を通れる(${S.crew.length}人)`, time(r));
} else if (what === "door") {
  // だれも窓に入らず、鈴も鳴らさず、歌いもせずに、とびらのむこうへ行けないか(花・ジャンプ・はばたきを重ねて、上からも)
  const i = L.helps.findIndex(h => h.by === which),
    x = Math.min(...L.helps[i].tiles.map(t => t.x)),
    r = search(at(x - 7), { allow: s => !s.helps[i].open && s.x > x - 16, until: s => s.x > x + 1 }, 2, 20000);
  say(!r.ok, `${which}のとびらは、あけずには、こえられない`, time(r));
} else if (what === "stuck" || what === "wild") {
  const { bells } = L,
    next = S => (S.cp + 1 >= bells.length ? q => q.phase === "goal" : q => q.cp > S.cp),
    where = S =>
      `${L.segs.find(q => S.x < q.x + q.w)?.name} x=${S.x.toFixed(1)} y=${S.y.toFixed(1)} 先頭=${S.order} いる子=${S.crew.length}`,
    // 鐘 i から。さいごの鐘は、10の窓のとびらの前。もう9人が窓に入っている(まだのときは、back で調べる)
    from = i => (i < 0 ? make() : at(bells[i].x + 0.5, bells[i].y, i === bells.length - 1 ? { gone: FOUND.slice(1) } : {})),
    settle = S => {
      for (let i = 0; i < 300 && !(S.ground && !S.freeze) && S.phase === "play"; i++) SIM.step(S, {});
      if (S.phase === "over") SIM.retry(S);
    },
    // 見つからないときは、ぶつかるしかない所かもしれないので、少し待ってから、もう一度
    reach = S => {
      if (search(S, { until: next(S) }, 3, 60000).ok) return true;
      const T = require("./explore.js").clone(S);
      for (let i = 0; i < 60; i++) SIM.step(T, {});
      settle(T);
      return search(T, { until: next(T) }, 3, 150000).ok;
    };
  if (what === "stuck") {
    const S = from(+which - 1),
      done = next(S),
      all = explore(S, { tries: 5000, seed: 7 + +which, until: () => false, allow: q => !done(q) }).list.filter(c => c.S.ground && !c.gone);
    all.sort((a, b) => a.S.x - b.S.x || a.S.y - b.S.y);
    const N = 6,
      bads = [];
    for (let k = 0; k < N; k++) {
      const c = all[Math.floor(((k + 0.5) / N) * all.length)];
      if (!reach(c.S)) bads.push(where(c.S));
    }
    say(!bads.length, `${+which ? which + "つめの鐘" : "はじめ"}のあと、どこからでも先へ行ける(${N}か所)`, bads.join(" / "));
  } else
    for (let seed = +which; seed < +which + 4; seed++) {
      let s = seed * 7919,
        I = {},
        left = 0,
        wrong = "",
        over = 0;
      const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
        S = from((seed % (bells.length + 1)) - 1);
      for (let i = 0; i < 60 * 40 && S.phase !== "goal" && !wrong; i++) {
        if (left-- <= 0) {
          left = 4 + R() * 40;
          I = { right: R() < 0.62, left: R() < 0.25, held: R() < 0.6, swap: R() < 0.3 ? "SATB"[Math.floor(R() * 4)] : null };
        }
        SIM.step(S, { ...I, jump: R() < 0.06 });
        I.swap = null;
        S.ev.length = 0;
        const on = S.posts.filter(q => q.on).length,
          met = Math.max(1, 2 * S.meets.filter(m => m.got).length),
          line = SIM.line(S);
        if (![S.x, S.y, S.vx, S.vy].every(Number.isFinite)) wrong = "数字がこわれた";
        else if (S.crew.length + on !== met) wrong = `人数が合わない いる子${S.crew.length} 窓${on} 会えた子${met}`;
        else if (new Set(line).size !== line.length || partsOf(S.order).length !== S.order.length)
          wrong = "列に、同じ子か、同じ声部がいる " + line;
        else if (
          S.phase === "play" &&
          [-0.3, 0.3].some(dx => [0.3, 1.2].some(dy => SIM.solid(SIM.type(S, Math.floor(S.x + dx), Math.floor(S.y + dy)))))
        )
          wrong = "壁の中";
        if (S.phase === "over") (over++, SIM.retry(S));
        if (wrong) wrong += ` ${i}コマめ ${where(S)}`;
      }
      settle(S);
      if (!wrong && S.phase === "play" && !(S.cp + 1 >= bells.length && S.posts.some(q => !q.on)) && !reach(S))
        wrong = "次の鐘まで行けない " + where(S);
      say(!wrong, `でたらめに押しても、こわれない(種 ${seed})`, wrong || `${where(S)} やり直し${over}`);
    }
} else {
  // ---- 1人から10人へ ----
  let S = make();
  say(S.order.join() === "red" && S.crew.length === 1 && !S.friends.length, "はじめは、レッド1人だけ");
  say(FOUND.length === 10 && new Set(FOUND).size === 10, "10人とも、どこかで見つかる", FOUND.join(" "));
  const sizes = L.meets.map(m => {
    const s = at(m.x - 2);
    run(s, 40, { right: true });
    return s.crew.length;
  });
  say(sizes.join() === "2,4,6,8,10", "見つけるたびに、2人、4人、6人、8人、10人とふえる", sizes.join());
  say(Object.values(S.seats).sort().join() === FOUND.slice().sort().join(), "10人とも、歌う席が1つずつある");
  S = at(seg("4人の広間").x + 2);
  say(S.order.length === 4 && !S.friends.length && partsOf(S.order).length === 4, "4人のときは、4つの声が1人ずつ", S.order.join(" "));
  S = at(seg("大階段").x + 2);
  say(S.order.length === 4 && S.friends.length === 6 && SIM.full(S), "10人のときは、4人のうしろに6人がつく");

  // ---- 2人の部屋 ----
  for (const q of L.rooms) {
    S = at(...door(q));
    const all = S.crew.length;
    run(S, 30, { right: true });
    const wait = Object.values(S.pals).filter(c => c.state === "wait" && S.crew.includes(c.id));
    const inside = S.order.slice().sort().join() === q.ids.slice().sort().join() && wait.length === all - 2 && wait.every(c => c.x > q.b);
    run(S, 50, { left: true });
    say(inside && S.order.length + S.friends.length === all, `${q.ids.join("と")}の部屋に入ると2人になり、出ると、また${all}人`);
  }
  S = at(...door(L.rooms[4]));
  run(S, 30, { right: true });
  const two = S.order.length;
  S.y = -50;
  const over = run(S, 300, {}).length;
  say(two === 2 && over > 0, "部屋の中では、2人だけが先頭になれる", S.roster.join(" "));
  S = at(...door(L.rooms[1]));
  run(S, 60, { right: true });
  SIM.retry(S);
  say(S.crew.length === 4 && [2, 4].includes(S.order.length), "鐘からやり直しても、4人とも、いる", `先頭のほうに${S.order.length}人`);

  // ---- 1人のときは、はぐれない ----
  S = at(20);
  S.y = -40;
  const ev = run(S, 30);
  say(S.phase === "play" && !S.lost && ev.some(e => e.k === "slip" && e.fell), "1人のときに落ちても、足場にもどるだけ");

  // ---- かくれたひび ----
  const hole = L.rooms[2].a + 12,
    top = seg("かくれた床").base + 13;
  S = at(...door(L.rooms[2]));
  const seen = SIM.type(S, hole, top);
  S.found.add(hole + "," + top);
  const crack = SIM.type(S, hole, top);
  say(seen !== crack && SIM.solid(seen) && SIM.solid(crack), "見つけるまでは、ただの床。見つけると、ひびが見える");

  // ---- 消えているあかり ----
  const lamp = L.dims.reduce((a, q) => (q.y < a.y ? q : a));
  S = at(lamp.x - 3, lamp.y, { lead: "yellow" });
  if (S.order[0] !== "yellow") SIM.step(S, { swap: "A" });
  const before = S.dims.filter(q => q.on).length;
  run(S, 400, (s, i) => ({ jump: [0, 20].includes(i % 90) }));
  say(before === 0 && S.dims.some(q => q.on), "イエローの手で、消えているあかりがつく", S.dims.map(q => +q.on).join(""));
  S.order.sort((a, b) => (b === "silver") - (a === "silver"));
  Object.assign(S, { x: lamp.x, y: lamp.y, vy: 0, vx: 0, ground: true });
  S.ch.silver.star = false;
  run(S, 5);
  say(S.ch.silver.star, "ついたあかりのそばで、シルバーの特大ジャンプがもどる");

  // ---- 10の窓 ----
  const w = L.posts[0],
    spot = id => {
      const s = at(HALL[0].x + 1, undefined, { lead: id });
      if (s.order[0] !== id) SIM.step(s, { swap: CAST[id] });
      Object.assign(s, { x: w.x, y: w.y, vy: 0, vx: 0, ground: true, from: w.y });
      return s;
    };
  S = spot("red");
  run(S, 30);
  say(!S.posts[0].on && S.crew.length === 10, "ちがう子が前に立っても、窓は、そのまま");
  S = spot("brown");
  run(S, 3);
  const c = SIM.child(S, "brown") || S.pals.brown;
  say(
    S.posts[0].on && S.crew.length === 9 && c.state === "post" && S.order[0] !== "brown",
    "その子が立つと、窓に入って、先頭は次の子に",
    S.order[0],
  );
  S = at(HALL[1].x + 40, undefined, { gone: FOUND.filter(id => !["red", "navy", "pink"].includes(id)) });
  const gate = S.helps.findIndex(h => h.by === "post");
  for (const id of ["navy", "pink"]) {
    const q = S.posts.find(q => q.id === id);
    S.order.sort((a, b) => (b === id) - (a === id));
    if (S.order[0] !== id) SIM.step(S, { swap: CAST[id] });
    if (id === "pink") say(!S.helps[gate].open, "1つでものこっていると、とびらは開かない");
    Object.assign(S, { x: q.x, y: q.y, vy: 0, vx: 0, ground: true, from: q.y });
    run(S, 30);
  }
  say(
    S.helps[gate].open > 0 && S.order.join() === "red" && S.crew.length === 1,
    "9つそろうと、とびらが開いて、レッド1人になる",
    S.order.join(),
  );

  // 10人の歌で消えた、とげの雑音も、人数がへれば、またわく(ブラウンが、さいごにのこっても、石にのって、窓へ行ける)
  S = at(HALL[0].x + 1);
  const thorn = S.foes.find(f => f.type === "X" && f.x > HALL[0].x && f.x < w.x);
  run(S, 200, (_, i) => ({ right: i < 30 }));
  const sungOut = thorn.dead && thorn.by === "song";
  S = at(HALL[0].x + 1, undefined, { gone: FOUND.filter(id => !["red", "brown"].includes(id)) });
  const left = S.foes.find(f => f.type === "X" && f.x > HALL[0].x && f.x < w.x);
  Object.assign(left, { dead: true, gone: 0, by: "song" });
  run(S, 60 * 20);
  say(sungOut && !left.dead, "歌で消えた、とげの雑音は、人数がへると、またわく");

  // ---- 静けさの波 ----
  const g = seg("さいごの廊下"),
    call = s => s.calls[0];
  const wave = (keys, x = 25) => {
    const s = at(g.x + x, undefined, { gone: FOUND.slice(1) });
    let k = 0;
    const got = run(s, 60 * 9, (q, i) => (call(q).wave && k < keys.length && i % 20 === 0 ? { swap: keys[k++] } : {}));
    return { s, got, n: name => got.filter(e => e.k === name).length };
  };
  const lack = call(S).rows[0];
  let r = wave([lack]);
  say(call(r.s).row >= 1 && r.n("chord") === 1 && r.n("swamp") <= 1, "足りない声を足すと、波が和音になって、すりぬける");
  r = wave([]);
  say(
    call(r.s).row === 0 && r.n("swamp") > 0 && !r.s.lost && r.s.x < g.x + 24,
    "足さないと、おしもどされる。はぐれはしない",
    `x が ${(r.s.x - g.x - 25).toFixed(1)}`,
  );
  r = wave(["S", "T", "B"].filter(p => !lack.includes(p)));
  say(r.n("wrong") > 0 && r.n("chord") === 0 && !r.s.lost, "もう鳴っている声では、足したことにならない。罰もない", `${r.n("wrong")}回`);
  // とびらのすぐ前に立っていても、声の数だけ、待ってくれる
  const waits = call(S).rows.map((row, i) => {
    const q = at(g.x + 44, undefined, { gone: FOUND.slice(1) });
    Object.assign(call(q), { row: i });
    let t = 0;
    while (!call(q).wave) run(q, 1);
    while (call(q).wave) (run(q, 1), t++);
    return t / 60;
  });
  say(
    waits.every((t, i) => t >= K.tideWait + K.tideEach * call(S).rows[i].length - 0.1),
    "すぐ前に立っていても、波がとどくまでに、歌う間がある",
    waits.map(t => t.toFixed(1)).join("・") + " 秒",
  );
  say(call(S).rows.length === 5 && call(S).rows.at(-1).length === 4, "波は5つ。さいごは、4つの声ぜんぶ", call(S).rows.join(" "));
}
process.exit(bad ? 1 : 0);
