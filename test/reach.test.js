// しかけごとに「だれなら通れるか」を総当たりで調べる。思ったとおりの子だけが通れることと、詰まないことを見る
const SIM = require("../js/sim.js"),
  L = require("../js/level.js").build();
const seg = n => L.segs.find(s => s.name === n);
// from から始めて、(x>=tx かつ y>=ty) に立てたら成功。jump をいろいろな場所で押す
function can(who, from, to, o = {}) {
  let ok = 0,
    n = 0;
  const part = SIM.CAST[who];
  for (let jx = o.j0; jx <= o.j1; jx += 0.25)
    for (const second of o.second || [0, 8, 14, 20, 26, 32, 38])
      for (const swapAt of who === "red" ? [0, 0.5, 1, 2, 3] : [0]) {
        const S = SIM.create();
        S.foes = [];
        S.gems = [];
        S.ch.silver.star = !!o.star;
        S.x = from.x;
        S.y = from.y;
        S.safe = { ...from };
        S.trail = S.trail.map(p => ({ ...p, x: from.x, y: from.y }));
        if (who !== "red") {
          SIM.step(S, { swap: part });
        } else {
          SIM.step(S, { swap: "A" });
          S.ch.red.charge = 1;
          S.cool = 0;
        }
        let jumped = 0,
          win = false;
        n++;
        for (let i = 0; i < 260 && S.phase === "play" && !S.lost; i++) {
          const I = { right: !(o.stop && S.x > o.stop && S.y < to.y), held: true };
          if (who === "red" && !S.did && S.x >= jx - swapAt * 2) {
            S.cool = 0;
            I.swap = "S";
            S.did = 1;
          }
          if (!jumped && S.ground && S.x >= jx) {
            I.jump = true;
            jumped = S.t;
          } else if (jumped && second && S.t === jumped + second) I.jump = true;
          else if (o.again && jumped && S.ground && S.t > jumped + 5 && S.x < to.x) {
            I.jump = true;
            jumped = S.t;
          }
          SIM.step(S, I);
          if (S.ground && S.x >= to.x && S.y >= to.y - 0.01) {
            win = true;
            break;
          }
        }
        if (win) ok++;
      }
  return [ok, n];
}
const ALL = ["red", "green", "silver", "black"],
  rows = [];
let bad = 0;
function row(name, want, f) {
  const r = {};
  for (const w of ALL) {
    const [a, b] = f(w);
    r[w] = `${a}/${b}`;
    const should = want.includes(w);
    if (should !== a > 0) {
      bad++;
      r[w] += " ←違う";
    }
  }
  rows.push({ しかけ: name, 通れるはず: want.join(","), ...r });
}
const v = seg("ふたつの谷").x;
row("3マスの谷", ALL, w => can(w, { x: v - 4, y: 0 }, { x: v + 8, y: 0 }, { j0: v + 2, j1: v + 5.3 }));
row("4マスの谷", ALL, w => can(w, { x: v + 8.6, y: 0 }, { x: v + 17, y: 0 }, { j0: v + 10, j1: v + 13.3 }));
const r = seg("レッドの谷").x;
row("レッドの谷", ["red", "green"], w => can(w, { x: r + 1, y: 0 }, { x: r + 15, y: 0 }, { j0: r + 4, j1: r + 8.3 }));
row("レッドの谷(底から左へ戻る)", ALL, w => {
  let ok = 0,
    n = 0;
  for (let j = r + 12.4; j >= r + 10.4; j -= 0.25) {
    n++;
    const S = SIM.create();
    S.foes = [];
    S.gems = [];
    S.ch.silver.star = false;
    S.x = r + 13;
    S.y = -4;
    S.safe = { x: S.x, y: -4 };
    SIM.step(S, { swap: SIM.CAST[w] });
    for (let i = 0; i < 400; i++) {
      SIM.step(S, { left: true, held: true, jump: S.ground && S.x <= j && i % 3 === 0 });
      if (S.ground && S.y >= 0) {
        ok++;
        break;
      }
    }
  }
  return [ok, n];
});
const b = seg("ブラックのほら穴").x;
row("山を越える(星あり)", ["silver"], w => can(w, { x: b + 8.5, y: 0 }, { x: b + 10, y: 6 }, { j0: b + 8.6, j1: b + 9.5, star: 1 }));
row("ひび割れを割る", ["black"], w => {
  let ok = 0,
    n = 0;
  for (let j = b + 3; j < b + 7; j += 0.25)
    for (const s of [6, 12, 18]) {
      n++;
      const S = SIM.create();
      S.foes = [];
      S.ch.silver.star = false;
      S.x = b + 2;
      S.y = 0;
      S.safe = { x: S.x, y: 0 };
      SIM.step(S, { swap: SIM.CAST[w] });
      let jt = 0;
      for (let i = 0; i < 200 && !S.lost; i++) {
        const I = { right: S.x < b + 6.4, held: true };
        if (!jt && S.x >= j) {
          I.jump = true;
          jt = i;
        } else if (jt && i === jt + s) I.jump = true;
        SIM.step(S, I);
        if (S.y < -4) {
          ok++;
          break;
        }
      }
    }
  return [ok, n];
});
const c = seg("グリーンのがけ");
row("4マスのがけ", ["green"], w => can(w, { x: c.x + 10, y: -5 }, { x: c.x + 16, y: -1 }, { j0: c.x + 12, j1: c.x + 15.5 }));
const t = seg("シルバーの塔");
row("6マスのがけ(星なし)", [], w => can(w, { x: t.x + 12.4, y: -1 }, { x: t.x + 15, y: 5 }, { j0: t.x + 12.5, j1: t.x + 14.5 }));
row("6マスのがけ(星あり)", ["silver"], w =>
  can(w, { x: t.x + 10, y: -1 }, { x: t.x + 15, y: 5 }, { j0: t.x + 11, j1: t.x + 14.5, star: 1 }),
);
const k = seg("空の道");
row("くずれる橋を走る", ALL, w => can(w, { x: k.x + 2, y: 5 }, { x: k.x + 16, y: 5 }, { j0: k.x + 60, j1: k.x + 60 }));
row("空の7マス", ["red", "green"], w => can(w, { x: k.x + 18, y: 5 }, { x: k.x + 32, y: 5 }, { j0: k.x + 21, j1: k.x + 25.3 }));
row("空の小島 3マスずつ", ALL, w => {
  let ok = 0,
    n = 0;
  for (let m = 0; m <= 0.8; m += 0.1) {
    n++;
    const S = SIM.create();
    S.foes = [];
    S.gems = [];
    S.ch.silver.star = false;
    S.x = k.x + 50;
    S.y = 5;
    S.safe = { x: S.x, y: 5 };
    SIM.step(S, { swap: SIM.CAST[w] });
    for (let i = 0; i < 700 && !S.lost; i++) {
      const edge = !SIM.solid(SIM.type(S, Math.floor(S.x + m - 0.3), Math.round(S.y) - 1));
      SIM.step(S, { right: true, held: true, jump: S.ground && edge });
      if (S.ground && S.x > k.x + 70.5) {
        ok++;
        break;
      }
    }
  }
  return [ok, n];
});
console.table(rows);
console.log(bad ? `思ったのと違うところ: ${bad}` : "すべて思ったとおり");
process.exit(bad ? 1 : 0);
