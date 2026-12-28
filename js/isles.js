/* 空の面だけの、動かない大きな物。遠くにうかぶ島、雲の海、坂のうしろの大きなオルガン、空の音楽堂。
   見た目だけで、当たりの決まりには関係しない。足もとの島は world.js が作る */
(function (g) {
  const { hash, Builder, WHITE } = g.VOXEL;
  // 10人の声の色を、虹の外がわからの順に並べたもの。遠くの虹・虹の橋・音楽堂の旗に使う
  const BOW = [
    ["red", "#ff6464"],
    ["brown", "#f9a45c"],
    ["yellow", "#ffdb4e"],
    ["green", "#4fd38c"],
    ["blue", "#5b9dff"],
    ["navy", "#7381ea"],
    ["black", "#cf86c6"],
    ["pink", "#ff9fd0"],
    ["silver", "#c9d6f6"],
    ["white", "#ffffff"],
  ];

  // ---- 遠くの島 ----
  function island(b, x, y, z, w, kind, n) {
    const d = w * 0.62,
      box = (dx, dy, dz, ...r) => b.box(x + dx, y + dy, z + dz, ...r);
    box(0, -0.55, 0, w, 0.55, d, "grassM", WHITE, { low: 0.8 });
    let k = 0.96,
      at = -0.55;
    for (let i = 0; i < 5; i++) {
      const h = 0.7 + hash(n, i, 301) * 0.7;
      at -= h;
      box((hash(n, i, 302) - 0.5) * w * (1 - k) * 0.6, at, 0, w * k, h, d * k, "soilM", i ? "#d9d0ee" : WHITE, { low: 0.76, under: true });
      k *= 0.62 + hash(n, i, 303) * 0.18;
    }
    const tree = (dx, dz, s, l) => {
      box(dx, 0, dz, 0.3 * s, 1.2 * s, 0.3 * s, "bark", WHITE, { low: 0.6 });
      box(dx, 0.9 * s, dz, 1.7 * s, 0.9 * s, 1.5 * s, l, WHITE, { low: 0.72, under: true });
      box(dx + 0.1 * s, 1.75 * s, dz, 1.1 * s, 0.6 * s, 1 * s, l, WHITE, { low: 0.8 });
    };
    const leaf = i => ["leafW", "leafL", "leafP", "grassM"][Math.floor(hash(n, i, 304) * 4)];
    if (kind === 0 || kind === 3)
      for (let i = 0; i < 2 + (w > 6); i++) tree((i - 0.8) * w * 0.27, -0.3 + (i % 2) * 0.7, 0.9 + hash(n, i, 305) * 0.5, leaf(i));
    if (kind === 1) {
      // 白い柱の、小さなお堂
      box(0, 0, 0, 3.4, 0.3, 2.2, "slabM");
      for (const dx of [-1.35, -0.45, 0.45, 1.35]) box(dx, 0.3, 0.7, 0.32, 2.1, 0.32, "plain", "#f4eefc", { low: 0.7 });
      box(0, 0.3, -0.5, 2.9, 2.1, 0.4, "plain", "#cfc4e4", { low: 0.7 });
      box(0, 2.4, 0, 3.6, 0.36, 2.4, "gold", WHITE, { low: 0.75, under: true });
      box(0, 2.76, 0, 2.7, 0.4, 1.8, "plain", "#f4eefc");
      box(0, 3.16, 0, 1.5, 0.36, 1.1, "plain", "#f4eefc");
      tree(w * 0.36, 0.1, 0.8, leaf(9));
    }
    if (kind === 2) {
      // 鐘のある塔
      box(-0.4, 0, 0, 1.7, 3.4, 1.5, "brickM", WHITE, { low: 0.7 });
      for (const dx of [-1, 0.2]) box(dx, 3.4, 0, 0.34, 1.2, 1.2, "plain", "#f4eefc", { low: 0.7 });
      box(-0.4, 3.55, 0, 0.62, 0.7, 0.62, "gold", WHITE, { em: 0.2, under: true });
      box(-0.4, 4.6, 0, 2, 0.3, 1.8, "gold", WHITE, { under: true });
      for (let i = 0; i < 4; i++) box(-0.4, 4.9 + i * 0.42, 0, 1.7 - i * 0.42, 0.44, 1.5 - i * 0.38, "plain", "#6d8fe0", { low: 0.8 });
      tree(w * 0.33, 0, 0.9, leaf(9));
    }
    if (kind === 3) {
      // 島から落ちる、細い滝
      const fx = -w * 0.3;
      box(fx, -0.5, d / 2 - 0.1, 1.05, 0.56, 0.5, "plain", "#c6ecff", { em: 0.35 });
      for (let i = 0; i < 7; i++) box(fx + (hash(n, i, 306) - 0.5) * 0.2, -1.5 - i, d / 2 + 0.14, 0.95 - i * 0.09, 1.02, 0.14, "plain", i % 2 ? "#dff5ff" : "#aee0fb", { low: 0.95, em: 0.3 }); // prettier-ignore
    }
    if (kind === 4) {
      // 小さなオルガン
      for (let i = -3; i <= 3; i++) box(i * 0.56, 0, 0, 0.5, 4.2 - Math.abs(i) * 0.75, 0.5, i % 2 ? "pipeS" : "pipeG", WHITE, { low: 0.7 });
      box(0, 0, 0.4, 4.3, 0.9, 0.5, "plain", "#f4eefc", { low: 0.75 });
      box(0, 0.9, 0.4, 4.5, 0.18, 0.6, "gold");
    }
  }
  // 返すのは、島をいくつかずつまとめた形の並び。path(x) は、その場所の道の高さ
  function islands(x0, x1, path, skip) {
    const out = [];
    let b = null,
      n = 0,
      end = -1e9;
    for (let x = x0; x < x1; x += 6.5 + hash(n, 311) * 5) {
      n++;
      if (x > end) {
        out.push((b = new Builder()));
        end = x + 70;
      }
      const z = -14.5 - hash(n, 312) * 17,
        w = 4 + hash(n, 313) * 5.5 + (z < -24 ? 2 : 0),
        y = path(x) - 2.5 + hash(n, 314) * 11;
      if (skip(x, z)) continue;
      island(b, x, y, z, w, Math.floor(hash(n, 315) * 5), n);
    }
    return out.filter(q => q.n);
  }

  // ---- 雲。まるい山をいくつか重ねた形を、ドットの段にする ----
  // hills は [まん中, 半径] の並び。x0 から x1 まで、q ずつの幅で高さを出し、同じ高さは1つの箱にまとめる
  function billow(b, hills, x0, x1, y, z, q, depth, light, shadow) {
    const top = x => {
      let h = 0;
      for (const [c, r] of hills) if (Math.abs(x - c) < r) h = Math.max(h, Math.sqrt(r * r - (x - c) * (x - c)) * 0.82);
      return Math.round(h / q) * q;
    };
    for (let x = x0; x < x1 - 1e-6;) {
      const h = top(x + q / 2);
      let e = x + q;
      while (e < x1 - 1e-6 && top(e + q / 2) === h) e += q;
      if (h > 0) {
        const mid = (x + e) / 2,
          under = Math.round((h * 0.42) / q) * q;
        if (under > 0) b.box(mid, y, z, e - x, under, depth, "plain", shadow, { low: 0.97, em: 0.14, under: true });
        b.box(mid, y + under, z, e - x, h - under, depth, "plain", light, { low: 0.98, em: 0.14, under: true });
      }
      x = e;
    }
  }
  // 道の高さに合わせて、上にも下にもうかぶ雲
  function clouds(b, x0, x1, path) {
    for (let x = x0, n = 0; x < x1; x += 4.2, n++) {
      const low = n % 2, // 1つおきに、足もとの雲
        w = 3.4 + hash(n, 321) * 4,
        z = low ? -10.5 - hash(n, 322) * 8 : -13 - hash(n, 322) * 18,
        y = path(x) + (low ? -6.5 - hash(n, 323) * 4 : 0.5 + hash(n, 323) * 11),
        hills = Array.from({ length: 4 }, (_, i) => [
          x + (i - 1.5) * w * 0.22 + (hash(n, i, 324) - 0.5) * 0.6,
          w * (0.16 + hash(n, i, 325) * 0.16),
        ]);
      billow(b, hills, x - w / 2, x + w / 2, y, z, 0.25, 1.6, "#ffffff", low ? "#e2ecfb" : "#dce9fb");
    }
  }
  // 雲の海。カメラについてくる(遠いほど、ゆっくり動いて見える)
  function sea(b) {
    for (const [z, top, r, light, shadow] of [
      [-68, -4, 5, "#e4effd", "#cfe1f8"],
      [-55, -8.5, 4.4, "#eff6ff", "#d9e7fa"],
      [-43, -12.5, 3.8, "#ffffff", "#e4eefc"],
    ]) {
      const hills = [];
      for (let x = -96, n = 0; x < 260; n++) {
        const k = r * (0.55 + hash(n, Math.round(-z), 331) * 0.75);
        hills.push([x, k]);
        x += k * (0.95 + hash(n, Math.round(-z), 332) * 0.5);
      }
      for (let x = -96; x < 260; x += 40) {
        const near = hills.filter(([c, k]) => c + k > x && c - k < x + 40);
        billow(b, near, x, x + 40, top, z, 0.5, 3, light, shadow);
      }
      b.box(82, top - 34, z, 356, 34.4, 3, "plain", shadow, { low: 1, em: 0.14 });
    }
  }

  // ---- 坂のうしろの、大きなオルガン。x0〜x1 に、右ほど高い管が並ぶ ----
  function organ(b, x0, x1, y0, y1) {
    const z = -12,
      n = Math.floor((x1 - x0) / 1.5),
      c = "#d8d0f0"; // 手前の、風の出る管とまちがえないように、うすい色
    for (let i = 0; i < n; i++) {
      const x = x0 + 0.75 + i * 1.5,
        k = i / (n - 1),
        tower = i % 7 === 3, // ところどころに、太くて高い管
        w = tower ? 1.7 : 1.16,
        top = y0 + (y1 - y0) * (0.26 + 0.74 * k) + (tower ? 3 : Math.abs((i % 7) - 3) * -0.7),
        mouth = y0 + 3 + ((i * 3) % 7) * 0.9 + k * 6;
      b.box(x, y0 - 4, z - (i % 2) * 0.5, w, top - y0 + 4, w, i % 2 ? "pipeS" : "pipeG", c, { low: 0.72 });
      b.box(x, top, z - (i % 2) * 0.5, w + 0.24, 0.4, w + 0.24, "gold", c, { low: 0.8, under: true });
      b.box(x, mouth, z + w / 2 - (i % 2) * 0.5, w * 0.7, 0.5, 0.12, "plain", "#7d74a8", { low: 1 });
      b.box(x, mouth - 0.3, z + w / 2 - (i % 2) * 0.5, w * 0.9, 0.3, 0.2, "gold", c);
    }
    // 台と、うけの島
    const mid = (x0 + x1) / 2,
      w = x1 - x0;
    b.box(mid, y0 - 1, z + 1, w + 2, 3.2, 2.4, "brickM", c, { low: 0.75 });
    b.box(mid, y0 + 2.2, z + 1, w + 2.6, 0.4, 2.8, "gold", c, { low: 0.8, under: true });
    let k = 1.06,
      y = y0 - 1;
    for (let i = 0; i < 6; i++) {
      y -= 1.4;
      b.box(mid, y, z, w * k + 3, 1.4, 7 * k, i ? "soilM" : "sideM", c, { top: "grassM", low: 0.75, under: true });
      k *= 0.76;
    }
  }

  // ---- 空の音楽堂。cx は舞台のまん中、y は床の高さ ----
  const HALL = 8.3; // まん中から、左右の柱まで
  function hall(b, cx, y) {
    // うしろの大きなオルガン。まん中は低くして、空の虹を見せる
    for (let i = 0; i < 23; i++) {
      const x = cx + (i - 11) * 0.78,
        k = Math.abs(i - 11) / 11,
        top = 2.6 + k * k * 5.4 + (i % 2) * 0.35;
      b.box(x, y, -3.9 - (i % 2) * 0.34, 0.66, top, 0.66, i % 2 ? "pipeS" : "pipeG", WHITE, { low: 0.66 });
      b.box(x, y + top, -3.9 - (i % 2) * 0.34, 0.8, 0.2, 0.8, "gold", WHITE, { under: true, em: 0.1 });
      b.box(x, y + 1.7 + ((i * 3) % 5) * 0.12, -3.56 - (i % 2) * 0.34, 0.44, 0.24, 0.1, "plain", "#5d4a72", { low: 1 });
    }
    b.box(cx, y, -3.3, HALL * 2 - 0.8, 1.5, 0.9, "brickM", WHITE, { top: "slabM", low: 0.7 });
    b.box(cx, y + 1.5, -3.2, HALL * 2 - 0.6, 0.16, 1.1, "gold", WHITE, { em: 0.1 });
    frame(b, cx, y);
  }
  // 舞台の、ひな壇と、左右の柱と、10色の旗と、足もとのあかり。城の舞台でも使う
  function frame(b, cx, y, { trim = "trimM", slab = "slabM", high = 0 } = {}) {
    // うしろの列が立つ、ひな壇
    b.box(cx, y, -1.75, 14.4, 1.35, 1.5, trim, WHITE, { top: "stage", low: 0.7 });
    b.box(cx, y + 1.26, -1.02, 14.5, 0.12, 0.1, "gold", WHITE, { em: 0.1 });
    // 白い柱と、金のかざり
    for (const d of [-1, 1]) {
      const x = cx + d * HALL;
      b.box(x, y - 1, -2.2, 1.5, 0.6, 1.5, slab, WHITE, { low: 0.8 });
      b.box(x, y - 0.4, -2.2, 1.24, 0.3, 1.24, "gold", WHITE);
      b.box(x, y - 0.1, -2.2, 0.92, 7.6 + high, 0.92, "plain", "#f7f2ff", { low: 0.72 });
      for (const q of [-0.3, 0, 0.3]) b.box(x + q, y, -1.72, 0.1, 7.4 + high, 0.06, "plain", "#d5cae8", { low: 0.8 });
      b.box(x, y + 7.5 + high, -2.2, 1.3, 0.34, 1.3, "gold", WHITE, { under: true });
      b.box(x, y + 7.84 + high, -2.2, 1.6, 0.4, 1.6, slab, WHITE, { under: true });
      b.box(x, y + 8.24 + high, -2.2, 0.6, 0.6, 0.6, "gold", WHITE, { em: 0.25 });
    }
    // 10色の旗。柱から柱へ、ゆるく垂れる
    for (let i = 0; i <= 40; i++) {
      const u = i / 20 - 1,
        x = cx + u * (HALL - 0.4),
        h = y + 5.9 + high + u * u * 1.6;
      b.box(x, h, -2.1, 0.42, 0.07, 0.07, "plain", "#fff3d8", { em: 0.2 });
      if (i % 4 !== 2) continue;
      const c = BOW[(i - 2) / 4][1];
      for (let k = 0; k < 4; k++)
        b.box(x, h - 0.26 - k * 0.24, -2.1, 1.1 - k * 0.28, 0.25, 0.08, "plain", c, { low: 0.92, em: 0.16, under: true });
    }
    for (let i = 0; i < 17; i++) b.box(cx + i - 8, y, 2.72, 0.3, 0.24, 0.24, "gold", "#fff3c0", { low: 1, em: 0.8 });
  }
  g.ISLES = { BOW, HALL, islands, clouds, sea, organ, hall, frame };
})(globalThis);
