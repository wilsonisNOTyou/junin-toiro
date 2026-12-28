/* 道を教えなくても、でたらめに動きながら通り方を見つける「探検家」。押し方は、人がキーで押せるものだけを使う。
   行けた場所(マス・先頭の子・技の残り)を覚えておき、そこから何度でもやり直して、先へ先へと広げる。
   1人もはぐれずに goal まで行ける押し方を見つけて返す。面や編成が増えても、書きかえずに使える */
const SIM = require("../js/sim.js"),
  { STEP, FRAIL } = require("../js/level.js");

const AHEAD = 0.2, // 先へ進むことを、どれだけ大事にするか
  LATE = 120; // こだまのおくれ(コマ)。こだまの面は、4拍がちょうど2秒
// こだまの面の、先頭の子の記録。こだまに要る分だけを持っていく(まねする雑音が動いている間は、もっと前まで)
const past = S => S.past.slice(S.foes.some(f => f.type === "M" && !f.dead && (f.on || Math.abs(f.x0 - S.x) < 12)) ? 0 : -LATE - 5);
const clone = S => {
  const c = { ...S, ev: [], safe: { ...S.safe }, order: S.order.slice(), slot: S.slot.slice(), ch: {} };
  for (const k in S.ch) c.ch[k] = { ...S.ch[k] };
  c.trail = S.solo ? S.trail : S.trail.map(p => ({ ...p }));
  for (const k of [
    "gems",
    "foes",
    "treasures",
    "helps",
    "flowers",
    "owls",
    "wards",
    "chimes",
    "twins",
    "calls",
    "meets",
    "pads",
    "posts",
    "dims",
  ])
    c[k] = S[k].map(q => ({ ...q }));
  for (const q of c.meets) q.ids = q.ids.slice();
  for (const k of ["briars", "friends", "team", "guests", "ice", "thaw", "crew", "roster"]) c[k] = S[k].slice();
  c.past = past(S);
  c.seats = { ...S.seats };
  for (const k of ["pals", "bench"]) c[k] = Object.fromEntries(Object.entries(S[k]).map(([id, q]) => [id, { ...q }]));
  for (const k of ["hand", "hand2"]) if (S[k]) c[k] = { ...S[k], to: { ...S[k].to } };
  c.broken = new Set(S.broken);
  c.found = new Set(S.found);
  c.crumble = new Map([...S.crumble].map(([k, v]) => [k, { ...v }]));
  return c;
};
// 近くにいるおばけの手助けが、どこまで進んだか
const near = S => S.helps.find(h => !h.open && !h.self && !SIM.away(S, "yellow") && Math.abs(h.x - S.x) < SIM.K.shyFar);
// 拍で出たり消えたりする足場や、風の出る管の近くでは、いま何拍目かも覚えておく
const beat = S =>
  S.L.ticks.some(x => Math.abs(x - S.x) < 10) || S.L.pipes.some(q => Math.abs(q.x - S.x) < 9) ? ((Math.floor(S.beat) % 8) + 8) % 8 : "";
// 三拍子の階段の近くでは、3小節(9拍)のうちの、何拍目か(もう、ずっと上までのぼったあとは、覚えない)
const waltz = S =>
  S.L.panes.some(q => q.t >= STEP && q.t < FRAIL && Math.abs(q.x - S.x) < 9 && S.y - q.y < 3 && q.y - S.y < 7)
    ? "w" + (((Math.floor(S.beat * 2) % 18) + 18) % 18)
    : "";
// ひびの橋の近くでは、割れはじめてから、どれだけたったか
const frail = S => {
  if (!S.crumble.size || !S.L.panes.some(q => q.t === FRAIL && S.x > q.x - 4 && S.x < q.x + q.w + 4)) return "";
  return "r" + Math.floor(Math.max(...[...S.crumble.values()].map(c => c.t)) / 12);
};
// 消えている、字のついた雑音(またわくまでは、ふんで進めない)
const gaps = S => S.foes.filter(f => f.part && f.dead && Math.abs(f.x - S.x) < 9).map(f => f.i).join("-"); // prettier-ignore
// 石になっている雑音。近くにあるものだけを、残りの時間といっしょに覚える
const stones = S => S.foes.filter(f => f.stone && !f.dead && Math.abs(f.x - S.x) < 8).map(f => f.i + (f.stone > 60 ? "a" : "b"));
// どの鈴が鳴っているかと、はじめに鳴らした鈴が、あとどれくらいで消えるか
const bells = S => {
  const on = S.chimes.filter(q => q.on && !S.helps[q.i].open);
  return on.length ? on.map(q => q.part).join("") + Math.ceil(Math.min(...on.map(q => q.on)) / 80) : "";
};
// 歌い返しが、どこまで進んだか(歌い返せた字の数。雑音が歌った分も、少しだけ数える)
const sung = S =>
  S.calls.reduce(
    (n, q) => n + q.rows.slice(0, q.row).flat().join("").length + (q.cols ? q.cols.reduce((a, o) => a + o.n, 0) : q.n) + q.shown * 0.1,
    0,
  );
// 輪唱の歌い返しで、いま返ってくるこだまを、あとどれだけ待つか
const canon = S =>
  S.calls
    .flatMap(q =>
      q.cols && q.rows[q.row]
        ? q.cols.map((o, c) => o.n + (o.n && o.n < q.rows[q.row][c].length ? ":" + Math.floor((S.beat - o.t) * 2) : ""))
        : [],
    ) // prettier-ignore
    .join();
// 輪唱で、いま歌うとよい声部。こだまがひびいていれば、つぎの字。何もひびいていなければ、まだ歌っていない列の、はじめの字
const cue = (S, q) => {
  // 静けさの波では、まだ足していない声
  if (q.tide) return q.wave && [...q.rows[q.row]].find(c => !q.wave.got.includes(c));
  if (!q.cols) return q.rows[q.row][q.n];
  const row = q.rows[q.row],
    age = o => S.beat - o.t,
    ready = q.cols.findIndex((o, c) => o.n && o.n < row[c].length && age(o) >= SIM.K.late - SIM.K.soon),
    first = q.cols.findIndex(o => !o.n);
  return ready >= 0 ? row[ready][q.cols[ready].n] : row[first]?.[0];
};
// こだまの面: 先頭の子がふんだボタンや、鳴らした鈴を、こだまが、いつもう一度さわるか
const soon = (S, t) => (t && S.t - t < LATE + 45 ? Math.floor((S.t - t) / 15) : "");
const plates = S =>
  S.helps.map(h => (h.by !== "press" || Math.abs(h.x - S.x) > 24 ? "" : h.kept ? "k" : soon(S, h.t1))).join("") +
  S.twins.map(q => (Math.abs(q.x - S.x) > 24 ? "" : S.helps[q.i].open ? "k" : soon(S, q.t1))).join("");
// すぐ下(か同じ所)に、のれるこだまがいるか。いれば、あとどれだけ、そこにいるか
const back = S => {
  const e = S.echo;
  if (!e?.firm || Math.abs(e.x - S.x) > 1.2 || S.y < e.y - 0.1 || S.y > e.y + 4.5) return "";
  let n = 0;
  for (let i = S.past.length - LATE; i < S.past.length && S.past[i].firm && Math.abs(S.past[i].x - e.x) < 0.5; i += 5) n++;
  return "e" + Math.ceil(n / 6);
};
// はすの葉が、どちらへ、どれだけしずんでいて、あとどれくらいで、もどるか
const lily = S =>
  S.pads.map(q => (Math.abs(q.x - S.x) > 24 || !q.p ? "" : (q.side ? "n" : "d") + Math.ceil(q.p * 3) + Math.ceil(q.hold / 40))).join();
// 水面をはねる雑音の近くでは、2小節のうちの、どこか
const leap = S =>
  S.foes.some(f => (f.type === "J" || f.type === "K") && !f.dead && Math.abs(f.x - S.x) < 7) ? "j" + (Math.floor(S.beat * 2) & 7) : "";
// 音のない城: いっしょにいる子、色のもどった窓、ついたあかり、静けさの波が、どこまで来ているか
const castle = S => {
  const w = S.calls.find(q => q.wave)?.wave;
  return [
    S.crew.length,
    S.posts.map(q => +!!q.on).join(""),
    S.dims.map(q => +q.on).join(""),
    w ? w.got.length + ":" + Math.floor((w.x - S.x) / 2) : "",
  ].join();
};
const key = S => {
  const h = near(S);
  return [
    Math.floor(S.x),
    Math.floor(S.y),
    S.order[0],
    S.ground ? "g" : S.vy > 0 ? "u" : "d",
    S.air2 ? 1 : 0,
    S.pound ? 1 : 0,
    S.ch.silver?.star ? 1 : 0,
    S.dashT > 60 ? 2 : S.dashT ? 1 : 0,
    S.ch.red && S.order[0] !== "red" ? Math.floor(S.ch.red.charge * 5) : "",
    h ? Math.floor(h.t / 12) : "",
    beat(S),
    S.boing ? 1 : 0,
    S.rest ? 1 : 0,
    S.hand?.to.k === "cord" ? 1 : "",
    S.ward,
    S.order[0] === "white" ? Math.ceil(S.kindle / 30) : "",
    S.order[0] === "brown" ? [S.scowl > 30 ? 2 : S.scowl ? 1 : 0, S.ch.brown.might, ...stones(S)].join("") : "",
    S.briars.filter(b => b).length,
    bells(S),
    sung(S) || "",
    canon(S),
    waltz(S),
    frail(S),
    gaps(S),
    S.friends.length,
    S.helps.filter(h => h.open).length,
    S.broken.size,
    S.flowers
      .map(f => (Math.abs(f.x - S.x) < 6 ? `${Math.round(f.x / 2)}:${f.h < f.H ? "" : Math.round(f.y)}${f.H > 5 ? "t" : ""}` : ""))
      .join(),
    ...(S.crew.length ? [castle(S)] : []),
    ...(S.L.deep ? [lily(S), leap(S), S.hunt && !S.hunt.over ? "h" + Math.floor((S.x - S.hunt.x) / 3) : ""] : []),
    ...(S.L.stage.echo ? [plates(S), back(S), S.ice.join(), S.foes.some(f => f.type === "M" && f.on && !f.dead) ? "m" : ""] : []),
  ].join(" ");
};
const area = S => S.L.segs.find(q => S.x < q.x + q.w) || S.L.segs.at(-1);
const rung = S => S.chimes.filter(q => q.on || S.helps[q.i].open).length;
// どれだけ先へ進んだか。塔をのぼる所では、横の場所のかわりに高さで見る
const progress = S => {
  const g = area(S),
    h = near(S);
  return (g.tower ? g.x + 3 + Math.max(0, S.y - g.base) : S.x) + (h ? h.t * 0.12 : 0) + rung(S) * 8 + sung(S) * 3; // 鳴っている鈴や、歌い返せた字が多いほど、先
};
// from から探検する。until(S) が真になったら成功。見つけた押し方(1コマごとの入力)を返す。left なら、右のかわりに左をめざす
function explore(
  from,
  { until = S => S.phase === "goal", tries = 200000, seed = 1, parts, allow = () => true, back = 40, left = false } = {},
) {
  let s = (seed * 2654435761) >>> 0;
  const gain = left ? S => -S.x : progress;
  const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296,
    any = L => L[Math.floor(R() * L.length)];
  const first = clone(from);
  first.solo = true;
  const cells = new Map(),
    zones = new Map(), // あたり(4マス四方)ごとに、何回探したか
    list = [];
  const add = (S, prev, acts, n) => {
    const k = key(S),
      old = cells.get(k);
    if (old && n >= old.n - 8) return old;
    if (old) old.gone = true; // もっと早い行き方が見つかった(前の行き方は、そこから先の道のために残しておく)
    const zone = `${S.x >> 2} ${S.y >> 2} ${S.order[0]} ${beat(S)} ${rung(S)}`,
      c = { S, prev, acts, n, seen: 0, held: !!acts.at(-1)?.held, x: gain(S), zone: zones.get(zone) || { n: 0 } }; // held: ジャンプを押したままか
    zones.set(zone, c.zone);
    cells.set(k, c);
    list.push(c);
    return c;
  };
  // 落ちて戻った直後の、動けない間は待つ
  const rest = [];
  while (first.freeze > 0) {
    rest.push({});
    SIM.step(first, {});
    first.ev.length = 0;
  }
  add(first, null, rest, rest.length);
  let far = gain(from),
    pool = list;
  const hurt = S => S.lost + S.slips,
    lost = hurt(from);
  for (let i = 0; i < tries; i++) {
    if (i % 400 === 0) pool = list.filter(c => !c.gone && c.x > far - back);
    // 先にある所ほど、まだあまり探していない所ほど、えらばれやすい。行き止まりに、いつまでもこだわらないように
    let c = null,
      best = -1e9;
    for (let k = 0; k < 8; k++) {
      const q = pool[Math.floor(R() * pool.length)],
        v = q.x * AHEAD - Math.log(1 + q.zone.n) - q.seen * 0.2 + R();
      if (v > best) {
        best = v;
        c = q;
      }
    }
    c.seen++;
    c.zone.n++;
    let S = clone(c.S),
      prev = c,
      n = c.n,
      on = c.held,
      acts = []; // prev からの押し方
    const ahead = area(S).tower ? 0.42 : 0.74, // 右へ行く割合。塔では、左右を同じくらい
      side = () => (R() < ahead ? 1 : R() < (ahead < 0.5 ? 0.75 : 0.6) ? -1 : 0) * (left ? -1 : 1);
    let dir = side();
    for (let m = 0; m < 5; m++) {
      if (R() < 0.3) dir = side();
      // 拍で出たり消えたりする足場の近くでは、ときどき、じっと待つ
      // こだまの面では、こだまが来るのを待ったり、同じほうへ走りつづけたりすることもある
      const late = S.L.stage.echo && S.ground && R() < 0.2 ? (R() < 0.6 ? "stay" : "run") : "",
        wait = late === "stay" || (S.ground && (beat(S) !== "" || waltz(S)) && R() < 0.25);
      if (wait) dir = 0;
      const len = late ? 20 + Math.floor(R() * 120) : wait ? 15 + Math.floor(R() * 40) : 3 + Math.floor(R() * (S.ground ? 14 : 10)),
        jump = !wait && !late && R() < 0.45,
        held = jump ? R() < 0.85 : on && R() < 0.75, // 押しなおさずに「押したまま」にはできない
        ring = S.chimes.find(q => !q.on && !S.helps[q.i].open && Math.abs(q.x - S.x) < 3 && Math.abs(q.y - S.y) < 4),
        call = S.calls.find(q => !S.helps[q.i].open && (q.cols ? q.shown : q.n < q.shown) && Math.abs(q.x - S.x) < SIM.K.callNear),
        tune = ring?.part || (call && cue(S, call)),
        swap = tune && R() < 0.3 ? tune : R() < 0.12 ? any(parts || S.team.map(i => SIM.CAST[i])) : null, // 鈴や大きな雑音の前では、その声部の子を試す
        from = acts.length;
      on = held;
      let dead = false,
        done = false;
      for (let f = 0; f < len; f++) {
        const I = { left: dir < 0, right: dir > 0, jump: jump && f === 0, held, swap: f === 0 ? swap : null };
        SIM.step(S, I);
        S.ev.length = 0;
        for (const h of S.helps) if (h.who === "lead") h.t1 = S.t;
        for (const q of S.twins) if (q.by === "lead") q.t1 = S.t;
        acts.push(I);
        if (hurt(S) > lost || S.phase === "over" || !allow(S)) {
          dead = true;
          break;
        }
        if (until(S)) {
          done = true;
          break;
        }
      }
      if (dead) break;
      n += acts.length - from;
      if (done) {
        const path = [acts];
        for (let q = prev; q; q = q.prev) path.push(q.acts);
        return { ok: true, path: path.reverse().flat(), tries: i, cells: cells.size };
      }
      const at = add(S, prev, acts, n);
      if (at === prev) continue; // まだ、同じ場所の中
      if (at.S !== S) break; // もう知っている場所
      if (at.x > far) far = at.x;
      prev = at;
      acts = [];
      S = clone(S);
    }
  }
  return { ok: false, far, tries, cells: cells.size, list };
}
// 鐘から鐘へ、1区間ずつ探してつなぐ。どの区間で何回かかったかも返す。見つからないときは、種を変えて5回まで探す。
// 鐘にさわった瞬間に、もう雑音をよけられない所にいた(1歩も動けない)ときは、前の区間を、別の種で探しなおす
function route(from, o = {}) {
  const { bells, posts } = from.L,
    // 音のない城では、10の窓にも、1人ずつ、左から順に入っていく
    marks = [
      ...bells.map((q, i) => ({ x: q.x, name: i + 1 + "つめの鐘", ok: S => S.cp >= i })).slice(from.cp + 1),
      ...posts
        .map((q, i) => ({ x: q.x, name: q.id + "の窓", ok: S => S.posts[i].on > 0, allow: S => S.x < q.x + 6 }))
        .filter((q, i) => !from.posts[i].on),
    ].sort((a, b) => a.x - b.x),
    goals = [...marks, { name: "ゴール", ok: S => S.phase === "goal" }],
    legs = [], // 区間ごとの { to, ok, tries, far, S 着いたときの様子, path }
    flat = () => legs.flatMap(q => q.path || []);
  for (let i = 0, back = 0; i < goals.length; i++) {
    const m = goals[i],
      start = i ? legs[i - 1].S : from;
    let r,
      all = 0;
    for (let k = 0; k < 5 && !r?.ok && !(r?.cells < 4); k++) {
      r = explore(start, {
        tries: 30000 + k * 20000,
        ...o,
        seed: (o.seed || 1) + (k + back) * 101,
        until: m.ok,
        ...(m.allow && { allow: m.allow }),
      });
      all += r.tries;
    }
    legs[i] = { to: m.name, ok: r.ok, tries: all, far: r.far };
    if (!r.ok) {
      if (r.cells >= 4 || !i || ++back > 5) return { ok: false, legs, path: flat() };
      legs.length = i - 1;
      i -= 2;
      continue;
    }
    const S = clone(start);
    for (const I of r.path) {
      SIM.step(S, I);
      S.ev.length = 0;
    }
    legs[i].S = S;
    legs[i].path = r.path;
  }
  return { ok: true, legs, path: flat(), S: legs.at(-1).S };
}
module.exports = { explore, route, clone, key };

// "pink,blue" → その子を入れた4人。声部がかぶる子と入れかえる
const teamOf = (s = "") => SIM.TEAM.map(id => s.split(",").find(q => q && SIM.CAST[q] === SIM.CAST[id]) || id);
module.exports.teamOf = teamOf;

// node test/explore.js 面 入れかえる子(pink,blue など) [種] [all] … はじめから終わりまでの通り方を探して、本番と同じ動きでなぞり直す。
// all を付けると、途中で、同じ声部のだれとでも代わってよい(付けなければ、はじめの4人だけ)
if (require.main === module) {
  const [stage, who, seed] = process.argv.slice(2).filter(a => a !== "all"),
    team = teamOf(who),
    roster = process.argv.includes("all") ? Object.keys(SIM.CAST) : team,
    make = () => SIM.create({ stage: +stage || 0, team, roster }),
    t = Date.now(),
    r = route(make(), { seed: +seed || 1 }),
    T = make();
  for (const I of r.path) SIM.step(T, I);
  const ok = r.ok && T.phase === "goal" && !T.lost && !T.slips;
  console.log(
    `${ok ? "○" : "×"} ${T.L.stage.name} / ${team}: ${ok ? (r.path.length / 60).toFixed(0) + "秒でゴール 宝" + T.rare : "止まった x=" + r.legs.at(-1).far}  区間ごとの試した回数 ${r.legs.map(l => l.tries).join(" ")}  (${(Date.now() - t) / 1000}秒)`,
  );
  process.exit(ok ? 0 : 1);
}
