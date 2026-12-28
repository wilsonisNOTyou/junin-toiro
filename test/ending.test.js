// エンディングの帰り道のテスト。 node test/ending.test.js
// 10人が、壁や床にうまらず、とぎれずに歩けるか。場面・ソロ・言葉の時刻が、曲と合っているか
const E = require("../js/ending.js"),
  SIM = require("../js/sim.js"),
  Q = require("../js/song.js").END;
let n = 0,
  bad = 0;
const ok = (name, v, more = "") => {
  n++;
  if (!v) bad++;
  if (!v) console.log("×", name, more);
};
E.SCENES.forEach((q, i) => {
  const S = E.stateOf(i);
  ok(
    `場面${i + 1}: 雑音がいない`,
    S.foes.every(f => f.dead),
  );
  ok(`場面${i + 1}: 助ける子が、のこっていない`, Object.keys(S.ch).length === 10 && !S.guests.length);
  if (q.stage) return;
  const at = E.trail(S, i),
    name = S.L.stage.name;
  let deep = 0,
    jump = 0,
    gap = 0,
    far = 0;
  E.LINE.forEach((id, k) => {
    let was = null;
    for (let f = -36; f <= E.LEG * 60 + 36; f++) {
      const x = E.leadAt(i, i * E.LEG + f / 60) + k * E.GAP,
        p = at(x);
      if (x < 0.5 || x > S.L.w - 0.5) far++;
      // 足もとから頭までのまん中が、かたい物の中に入っていないか
      for (const h of [0.15, 0.8, 1.5]) if (SIM.solid(SIM.type(S, Math.floor(x), Math.floor(p.y + h)))) deep++;
      // 地面にいる間は、足の下に床があるか
      if (p.g) {
        const t = SIM.type(S, Math.floor(x), Math.round(p.y) - 1);
        if (!SIM.solid(t) && !SIM.oneway(t)) gap++;
      }
      if (was !== null) jump = Math.max(jump, Math.abs(p.y - was));
      was = p.y;
    }
  });
  ok(`${name}: 壁や床に、うまらない`, !deep, deep);
  ok(`${name}: 歩いている足の下に、床がある`, !gap, gap);
  ok(`${name}: 1コマで、大きく動かない`, jump < 0.3, jump.toFixed(2));
  ok(`${name}: 面の外に出ない`, !far, far);
});
ok("場面は8つと、舞台", E.SCENES.length === 9 && new Set(E.SCENES.map(q => q.no)).size === 9);
ok("場面は、小節の頭でかわる", Number.isInteger(E.LEG / Q.bar));
ok("ソロは10人が1回ずつ", new Set(E.SOLOS.map(q => q.id)).size === 10 && E.SOLOS.length === 10);
for (const q of E.SOLOS) {
  const own = Object.entries(SIM.choirOf(SIM.TEAM)).find(([, id]) => id === q.id)[0];
  ok(
    `${q.id}のソロの間、その子が歌っている`,
    Q.part(own).some(e => e.t >= q.from - 0.01 && e.t < q.from + 1.3),
    own,
  );
}
ok("おわりは、曲の中", E.END < Q.length && E.LAST < E.END);
console.log(`${n}こ中 × ${bad}`);
process.exit(bad ? 1 : 0);
