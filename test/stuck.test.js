/* どこへ行っても詰まないか。
   (1) 探検家が行けた場所から、ばらばらに選んで、そこから次の鐘まで行けるかを見る
   (2) でたらめに押し続けて(はぐれたり、全滅したりする)、こわれないことと、そのあと次の鐘まで行けることを見る
   node test/stuck.test.js 面 入れかえる子(pink,blue など) [鐘1つあたりの場所の数] [でたらめの回数] [でたらめの種のはじめ] */
const SIM = require("../js/sim.js"),
  { explore, clone, teamOf } = require("./explore.js");
const stage = +process.argv[2] || 0,
  team = teamOf(process.argv[3]),
  K = +(process.argv[4] ?? 4),
  N = +(process.argv[5] ?? 8),
  FROM = +(process.argv[6] ?? 1),
  start = Date.now();
let bad = 0,
  tried = 0;
const next = S => {
  const i = S.cp + 1;
  return q => q.cp >= i || q.phase === "goal"; // さいごの鐘を、とびこえてしまったときは、ゴールまで
};
// 落ちている途中なら、立つまで待つ。4人ともはぐれたら、鐘からやり直す
const settle = S => {
  for (let i = 0; i < 300 && !(S.ground && !S.freeze) && S.phase === "play"; i++) SIM.step(S, {});
  if (S.phase === "over") SIM.retry(S);
};
// 見つからないときは、探し方を変えて、もっと長く探す
const look = (S, until) => [30000, 30000, 150000, 300000].some((tries, i) => explore(S, { tries, seed: i + 1, until }).ok);
const reach = (S, until) => {
  if (look(S, until)) return true;
  // 探検家は1人もはぐれずに探すので、雑音の目の前からは進めない。ぶつかるしかないときは、ぶつかったあとから探す
  // 大波に追われているときは、のまれるまで待つ
  const T = clone(S),
    wait = S.hunt && !S.hunt.over ? 240 : 30;
  for (let i = 0; i < wait && T.lost === S.lost; i++) SIM.step(T, {});
  if (T.lost === S.lost) return false;
  settle(T);
  return look(T, until);
};
const where = S => `${S.L.segs.find(q => S.x < q.x + q.w)?.name} x=${S.x.toFixed(1)} y=${S.y.toFixed(1)} 先頭=${S.order} かけら${S.n}`;
// (1)
let S = SIM.create({ stage, team });
for (let i = 0; K && i <= S.L.bells.length; i++) {
  const until = next(S),
    all = explore(S, { tries: 5000, seed: 7 + i, until: () => false, allow: q => !until(q) }).list.filter(c => c.S.ground && !c.gone);
  // 横の場所でならべて、まんべんなく選ぶ
  all.sort((a, b) => a.S.x - b.S.x || a.S.y - b.S.y);
  for (let k = 0; k < K && all.length; k++) {
    const c = all[Math.floor(((k + 0.5) / K) * all.length)];
    tried++;
    if (!reach(c.S, until)) {
      bad++;
      console.log("× 次の鐘まで行けない:", where(c.S));
    }
  }
  // 見つからないときは、探し方を変えて、もっと長く探す
  let r = null;
  for (const [i, tries] of [60000, 60000, 200000].entries()) if (!r?.ok) r = explore(S, { tries, seed: i + 1, until });
  if (!r.ok) {
    bad++;
    console.log("× 通れない:", where(S));
    break;
  }
  S = clone(S);
  for (const I of r.path) SIM.step(S, I);
}
// (2)
let lost = 0,
  over = 0;
for (let seed = FROM; seed < FROM + N; seed++) {
  let s = seed * 7919;
  const R = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const S = SIM.create({ stage, team }),
    b = seed % (S.L.bells.length + 1);
  if (b) {
    S.cp = b - 1;
    SIM.retry(S);
  }
  let I = {},
    left = 0,
    ok = true;
  for (let i = 0; i < 60 * 40 && S.phase !== "goal" && ok; i++) {
    if (left-- <= 0) {
      left = 4 + R() * 40;
      I = { right: R() < 0.62, left: R() < 0.25, held: R() < 0.6, swap: R() < 0.3 ? "SATB"[Math.floor(R() * 4)] : null };
    }
    SIM.step(S, { ...I, jump: R() < 0.06 });
    I.swap = null;
    S.ev.length = 0;
    const bub = Object.values(S.ch).filter(c => c.state === "bubble").length;
    if (![S.x, S.y, S.vx, S.vy, ...Object.values(S.ch).flatMap(c => [c.x, c.y])].every(Number.isFinite))
      ok = !!console.log("× 数字がこわれた", seed, i);
    else if (S.order.length + bub !== 4 || new Set(S.order).size !== S.order.length)
      ok = !!console.log("× 人数が合わない", seed, i, S.order, bub);
    else if (
      S.phase === "play" &&
      [-0.3, 0.3].some(dx => [0.3, 1.2].some(dy => SIM.solid(SIM.type(S, Math.floor(S.x + dx), Math.floor(S.y + dy)))))
    )
      ok = !!console.log("× 壁の中", seed, i, where(S));
    if (S.phase === "over") {
      over++;
      SIM.retry(S);
    }
  }
  settle(S);
  lost += S.lost;
  tried++;
  if (!ok) bad++;
  else if (S.phase !== "goal" && !reach(S, next(S))) {
    bad++;
    console.log(`× でたらめのあと、次の鐘まで行けない(種${seed}):`, where(S));
  }
}
console.log(
  `${bad ? "×" : "○"} ${S.L.stage.name} / ${team}: ${tried}か所から次の鐘まで。行けなかった ${bad}(でたらめ ${N}回・はぐれた ${lost}・全滅 ${over}) ${((Date.now() - start) / 1000).toFixed(0)}秒`,
);
process.exit(bad ? 1 : 0);
