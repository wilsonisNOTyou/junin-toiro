// でたらめに押し続けても、こわれないか・詰まないか。最後に自動プレイへ渡して、ゴールできるかまで見る
const SIM = require("../js/sim.js"),
  makeBot = require("./bot.js");
let bad = 0,
  games = 0,
  goals = 0,
  overs = 0,
  lost = 0;
const N = +process.argv[2] || 150;
for (let seed = 1; seed <= N; seed++) {
  let s = seed * 7919;
  const R = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const S = SIM.create(),
    bot = makeBot(SIM, S.L, { sky: seed % 2 ? "green" : "" });
  games++;
  let I = {},
    left = 0,
    far = 0,
    since = 0;
  // はじめる場所もばらばらに
  const b = [null, ...S.L.bells][seed % 5];
  if (b) {
    S.cp = S.L.bells.indexOf(b);
    SIM.retry(S);
  }
  for (let i = 0; i < 60 * 150 && S.phase !== "goal"; i++) {
    const wild = i < 60 * 40;
    let J;
    if (wild) {
      if (left-- <= 0) {
        left = 4 + R() * 40;
        I = { right: R() < 0.62, left: R() < 0.25, held: R() < 0.6, swap: R() < 0.3 ? "SATB"[Math.floor(R() * 4)] : null };
      }
      J = { ...I, jump: R() < 0.05 };
    } else J = bot(S);
    SIM.step(S, J);
    I.swap = null;
    S.ev.length = 0;
    const bub = Object.values(S.ch).filter(c => c.state === "bubble").length,
      x = S.x;
    if (![S.x, S.y, S.vx, S.vy, ...Object.values(S.ch).flatMap(c => [c.x, c.y])].every(Number.isFinite)) {
      console.log("数字がこわれた", seed, i);
      bad++;
      break;
    }
    if (S.order.length + bub !== 4 || new Set(S.order).size !== S.order.length) {
      console.log("人数が合わない", seed, i, S.order, bub);
      bad++;
      break;
    }
    if (S.phase === "play") {
      let inn = 0;
      for (const dx of [-0.3, 0.3])
        for (const dy of [0.3, 1.2]) if (SIM.solid(SIM.type(S, Math.floor(x + dx), Math.floor(S.y + dy)))) inn++;
      if (inn) {
        console.log("壁の中", seed, i, x.toFixed(2), S.y.toFixed(2));
        bad++;
        break;
      }
    }
    if (S.phase === "over") {
      overs++;
      SIM.retry(S);
    }
    if (!wild) {
      if (x > far + 0.5) {
        far = x;
        since = 0;
      } else since++;
    } else far = x;
  }
  lost += S.lost;
  if (S.phase === "goal") goals++;
  else console.log(`ゴールできず: 種${seed} x=${S.x.toFixed(1)} y=${S.y.toFixed(1)} 先頭=${S.order} かけら${S.n}`);
}
console.log(`${games}回 / こわれた ${bad} / ゴール ${goals} / はぐれた計 ${lost} / 全滅 ${overs}`);
process.exit(bad ? 1 : 0);
