// 自動プレイで最初から最後まで通せるか。道を変えて3通り
const SIM = require("../js/sim.js"),
  makeBot = require("./bot.js");
let bad = 0;
for (const o of [
  { name: "ふつうの道" },
  { name: "空をグリーンで", sky: "green" },
  { name: "寄り道(上の足場と床の下)", star: true, hole: true },
]) {
  const S = SIM.create(),
    bot = makeBot(SIM, S.L, o),
    log = {};
  let far = 0,
    stuck = 0,
    why = "";
  for (let i = 0; i < 60 * 240 && S.phase !== "goal"; i++) {
    SIM.step(S, bot(S));
    for (const e of S.ev) {
      log[e.k] = (log[e.k] || 0) + 1;
      if (e.k === "lost") why += ` ${e.id}@${S.x.toFixed(1)}`;
    }
    S.ev.length = 0;
    if (S.x > far + 0.5) {
      far = S.x;
      stuck = 0;
    } else if (++stuck > 60 * 12) break;
    if (S.phase === "over") SIM.retry(S);
  }
  const ok = S.phase === "goal";
  if (!ok) bad++;
  console.log(
    `${ok ? "○" : "×"} ${o.name}: ${ok ? "ゴール" : "止まった x=" + S.x.toFixed(1) + " y=" + S.y.toFixed(1) + " " + S.order}  時間 ${(S.time / 60).toFixed(0)}秒  声 ${S.order.length}/4  はぐれた ${S.lost}回${why}  かけら ${S.n}/${S.L.total}  つぶした ${S.popped}`,
  );
}
process.exit(bad ? 1 : 0);
