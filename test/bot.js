/* 1面を自動で遊ぶ人。画面なしの確認(clear.test.js、monkey.test.js)と、ブラウザでの確認で使う。
   はじめの4人(レッド・グリーン・シルバー・ブラック)のときだけ。ほかの面や編成は explore.js で調べる。
   makeBot(SIM, L) は「今の状態 → 押すボタン」を返す関数を作る */
(function (g) {
  function makeBot(SIM, L, o = {}) {
    const seg = n => L.segs.find(s => s.name === n),
      R = seg("レッドの谷"),
      C = seg("ブラックのほら穴"),
      G = seg("グリーンのがけ"),
      V = seg("シルバーの塔"),
      K = seg("空の道");
    let back = false,
      hold = 0,
      wait = 0,
      plan = "",
      air = 0,
      star = o.star;
    const firm = (S, x, y) => {
      const t = SIM.type(S, Math.floor(x), y);
      return SIM.solid(t) || t === 4 || t === 5;
    };
    return S => {
      const I = { left: false, right: true, jump: false, held: false, swap: null },
        x = S.x,
        ty = Math.round(S.y) - 1,
        who = S.order[0];
      const go = p => {
        const c = Object.values(S.ch).find(c => c.part === p);
        if (who !== c.id && S.ch[c.id].state === "line") {
          I.swap = p;
          return false;
        }
        return who === c.id;
      };
      const jump = (n = 26) => {
        I.jump = I.held = true;
        hold = n;
        air = 0;
      };
      air = S.ground ? 0 : air + 1;
      if (hold > 0) {
        hold--;
        I.held = true;
      }
      const near = (a, b) => x >= a && x < b,
        edge = S.ground && !firm(S, x + 0.42 + (S.vx / 60) * 1.5, ty) && !firm(S, x + 0.42 + (S.vx / 60) * 1.5, ty - 1);
      const wall = S.ground && [0, 1].some(k => SIM.solid(SIM.type(S, Math.floor(x + 0.42 + 0.9), ty + 1 + k)));
      const foe = S.foes.find(f => !f.dead && f.x > x - 0.3 && f.x - x < 2.5 && Math.abs(f.y - S.y) < 1.4);
      // 泡の子がいたら、近くに来たときに跳んで拾う
      const bub = Object.values(S.ch)
        .filter(c => c.state === "bubble" && c.t > 50)
        .sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x))[0];
      if (
        bub &&
        S.ground &&
        Math.abs(bub.x - x) < 1.1 &&
        bub.y > S.y + 0.6 &&
        bub.y < S.y + 3.2 &&
        firm(S, x + 1.2, ty) &&
        firm(S, x - 1.2, ty)
      ) {
        jump(16);
        I.right = false;
        return I;
      }
      if (bub && !S.ground && Math.abs(bub.x - x) < 1.6 && Math.abs(S.vx) < 2) {
        I.right = bub.x > x + 0.2;
        I.left = bub.x < x - 0.2;
        return I;
      }
      // レッドの谷の底に落ちたら、左の段から戻る
      if (x > R.x + 7.5 && x < R.x + 15 && S.y < -0.5 && (S.ground || back)) {
        back = true;
        I.right = false;
        I.left = true;
        if (S.ground && x < R.x + (S.y < -3 ? 11.6 : 9.6)) jump(24);
        return I;
      }
      if (back) {
        if (x < R.x + 2 && S.ground && S.ch.red.charge >= 1) back = false;
        else {
          if (who === "red") go("A");
          I.right = x < R.x + 1;
          I.left = x > R.x + 1.6;
          return I;
        }
      }
      // しかけの手前で、だれを先頭にするか
      if (near(R.x - 6, R.x + 4)) {
        if (who === "red" && x < R.x + 2) go("A");
      }
      if (near(R.x + 4, R.x + 8.2) && S.ch.red.charge > 0.9) go("S");
      if (near(C.x + 1, C.x + 10) && S.y > -1) {
        go("B");
        if (S.ground && x > C.x + 5.6 && who === "black") jump(10);
        if (!S.ground && who === "black" && air > 12 && !S.pound && x > C.x + 5) I.jump = true;
        if (x > C.x + 6.6) I.right = false;
        if (x > C.x + 7.4) I.left = true;
        return I;
      }
      if (near(C.x + 8, C.x + 14) && S.y < -2) go("S");
      if (near(G.x + 7, G.x + 16.2) && S.y < -2) {
        go("A");
        if (S.ground && who === "green" && x > G.x + 14.4) jump(24);
        if (!S.ground && S.vy < 1.5 && !S.air2 && x > G.x + 13) {
          I.jump = I.held = true;
          hold = 24;
        }
        return I;
      }
      if (near(V.x + 8, V.x + 15.2) && S.y < 4.9) {
        if (x < V.x + 10 || !S.ch.silver.star) {
          go("T");
          if (!S.ch.silver.star && S.ground) {
            I.right = x < V.x + 10.3;
            I.left = x > V.x + 10.7;
          }
          return I;
        }
        go("T");
        if (S.ground && who === "silver" && x > V.x + 13.6) jump(60);
        return I;
      }
      if (near(K.x + 1, K.x + 20)) go("A");
      if (near(K.x + 20.5, K.x + 25.6) && !S.ground && !(who === "red" && S.dash > 0) && !(o.sky === "green" && who === "green")) {
        I.right = false;
        I.left = x > K.x + 22;
        return I;
      }
      if (near(K.x + 20.5, K.x + 25.6)) {
        if (
          o.sky === "green" && S.ch.green.state === "line"
            ? go("A")
            : S.ch.red.state === "line" && (who === "red" ? S.dash > 0.55 : S.ch.red.charge > 0.9)
              ? go("S")
              : (who === "red" && go("T"), (I.right = false), (I.left = x > K.x + 22), false)
        ) {
        }
        if (edge) jump(40);
        return I;
      }
      if (o.sky === "green" && near(K.x + 26, K.x + 32) && who === "green" && !S.ground && S.vy < 0.5 && !S.air2) {
        I.jump = I.held = true;
        hold = 24;
        return I;
      }
      if (o.star && near(K.x + 36, K.x + 46)) {
        if (S.y > 12) star = false;
        if (star) {
          go("T");
          if (S.ground && x > K.x + 41 && S.ch.silver.star && who === "silver") jump(60);
        }
      }
      if (o.hole && !S.broken.has(K.x + 47 + ",4") && near(K.x + 45, K.x + 49) && S.y > 4 && S.y < 8) {
        go("B");
        if (S.ground && x > K.x + 45.5 && who === "black") jump(10);
        if (!S.ground && who === "black" && air > 12 && !S.pound) I.jump = true;
        if (x > K.x + 47.3) I.right = false;
        return I;
      }
      if (near(K.x + 44, K.x + 51) && S.y < 5) {
        I.right = x < K.x + 48.4;
        I.left = x > K.x + 48.6;
        if (S.ground && Math.abs(x - K.x - 48.5) < 0.5 && S.y < 3.2) jump(30);
        else if (S.ground && S.y > 3 && S.y < 5) {
          I.right = true;
          jump(30);
        }
        if (!S.ground) I.right = S.y > 4.2 || x < K.x + 48.4;
        return I;
      }
      if (S.ground) {
        if (edge) jump();
        else if (wall) jump();
        else if (foe && foe.type === "w" && foe.x - x < 1.9 && !(who === "red" && S.dash > 0.4)) jump(9);
        else if (foe && foe.type === "f" && foe.x - x < 2.4 && foe.y < S.y + 1.9 && foe.y > S.y - 0.5) {
          I.right = false;
          I.left = S.vx > 1;
        }
      }
      return I;
    };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = makeBot;
  else g.makeBot = makeBot;
})(typeof globalThis !== "undefined" ? globalThis : this);
