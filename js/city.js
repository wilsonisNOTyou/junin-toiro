/* 夕やけの街だけの、動かない物。うしろに並ぶ塔、ステンドグラスの窓、遠くの街なみ、街灯、市場の店、
   のぼる「光の塔」と、「歌い返しの大窓」のある聖堂の壁。
   見た目だけで、当たりの決まりには関係しない。足もとの道と、道のうしろの屋根は world.js が作る */
(function (g) {
  const { hash, Builder, WHITE } = g.VOXEL;
  // 声部の色。声のガラスと、字の札にも使う(glass.js)
  const PART = { S: "#ff4f63", A: "#2fcf84", T: "#4b9dff", B: "#a678ff" },
    HUE = [...Object.values(PART), "#ffb03a", "#ff7ac0", "#ffe27a", "#58e0e0"],
    LEAD = "#3a2248", // 色ガラスをつなぐ、鉛のわく
    DEEP = 22, // 塔が、道からどこまで下へ続くか
    BIG = 5; // 歌い返しの大窓の半径

  // 手前の面だけの、色ガラスの1枚
  const shard = (b, x, y, z, w, h, c, em) => {
    b.em = em;
    b.face(
      [
        [x, y, z],
        [x + w, y, z],
        [x + w, y + h, z],
        [x, y + h, z],
      ],
      [0, 0, 1],
      "plain",
      c,
      [0.92, 0.92, 1, 1],
    );
    b.em = 0;
  };
  // 窓。cols × rows の小さな色ガラスを、左右が同じになるように並べる。上は、まるくする。x は横のまん中、y は下のはし
  function mosaic(b, x, y, z, cols, rows, s, seed, em) {
    const half = cols / 2;
    b.box(x, y - s * 0.6, z, cols * s + s * 1.2, rows * s + s * 1.2, 0.14, "plain", LEAD, { low: 1 });
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const cx = i - (cols - 1) / 2,
          top = rows - 1 - j; // 上から何段目か
        if (top < half - 0.5 && Math.abs(cx) > half * Math.sqrt(1 - ((half - 0.5 - top) / half) ** 2) + 0.1) continue;
        const c = HUE[Math.floor(hash(Math.abs(Math.round(cx * 2)), j, seed) * HUE.length)];
        shard(b, x + (cx - 0.43) * s, y + (j + 0.07) * s, z + 0.075, s * 0.86, s * 0.86, c, em * (0.7 + 0.5 * hash(i, j, seed + 5)));
      }
  }
  // まるい大きな窓。まん中から外へ、輪ごとに同じ色が8回くり返す
  function rose(b, x, y, z, r, s, seed, em) {
    const n = Math.floor(r / s);
    for (let j = -n; j <= n; j++) {
      // わくは、1段ずつの細長い箱で、まるく
      const w = Math.sqrt(Math.max(0, (n + 1.3) ** 2 - j * j)) * s * 2;
      b.box(x, y + (j - 0.5) * s, z, w, s, 0.14, "plain", LEAD, { low: 1, under: j === -n });
      for (let i = -n; i <= n; i++) {
        const d = Math.hypot(i, j);
        if (d > n + 0.3) continue;
        const ring = Math.floor((d / (n + 0.5)) * 6),
          t = Math.abs((((Math.atan2(j, i) / Math.PI) * 4 + 8.5) % 1) - 0.5), // 8つの花びらの、まん中からのずれ
          c = d < 1.3 ? "#ffe27a" : HUE[Math.floor(hash(ring, Math.floor(t * 4), seed) * HUE.length)];
        shard(b, x + (i - 0.43) * s, y + (j - 0.43) * s, z + 0.075, s * 0.86, s * 0.86, c, em * (0.75 + 0.4 * hash(i, j, seed + 5)));
      }
    }
  }
  // 塔。y0 から h の高さまでの壁に、窓と、とんがり屋根。low より下の窓は、かかない
  function tower(b, x, z, w, y0, h, seed, em, roof, low) {
    const d = w * 0.8,
      top = y0 + h;
    b.box(x, y0, z, w, h, d, "wallF", WHITE, { low: 0.4 });
    b.box(x, top, z, w + 0.5, 0.35, d + 0.5, "slabD", "#e8b8b0", { under: true });
    for (let i = 0; i < roof; i++) {
      const k = 1 - i / (roof + 0.4);
      b.box(x, top + 0.35 + i * 0.7, z, (w + 0.7) * k, 0.72, (d + 0.7) * k, "roofE", WHITE, { low: 0.75, under: !i });
    }
    b.box(x, top + 0.35 + roof * 0.7, z, 0.12, 0.9, 0.12, "gold");
    b.box(x, top + 1.2 + roof * 0.7, z, 0.34, 0.34, 0.34, "gold", WHITE, { under: true, em: 0.4 });
    const s = 0.24,
      cols = Math.min(7, Math.max(3, Math.floor((w * 0.5) / s)) | 1),
      n = Math.max(1, Math.floor(w / 3.4));
    for (let f = 0, y = top - 3.3; y > low; f++, y -= 4.2)
      for (let k = 0; k < n; k++) mosaic(b, x + (k - (n - 1) / 2) * 2.1, y, z + d / 2 + 0.02, cols, 10, s, seed + f * 3 + k, em);
  }
  // 道のうしろに並ぶ塔。path(x) は、その場所の道の高さ、open(x) は、舞台のうしろなど、空をあけておく所か。
  // 返すのは、塔をいくつかずつまとめた形の並び
  function towers(x0, x1, path, open) {
    const out = [];
    for (const [z, step, w, up, more, none] of [
      [-12.5, 12, 3.7, -2, 6, 0.4], // 近くの塔。屋根が見えるくらいの高さ
      [-19, 10, 4.2, 1.5, 7, 0.35],
      [-28, 7, 2.4, 2.5, 8, 0.25], // 遠くの、細い塔
    ]) {
      let b = null,
        end = -1e9;
      for (let x = x0, i = 0; x < x1; x += step * (0.75 + 0.5 * hash(i, step, 231)), i++) {
        const r = k => hash(i, Math.round(-z), 232 + k),
          base = path(x);
        if (r(0) < none || open(x, z)) continue;
        if (x > end) {
          out.push((b = new Builder()));
          end = x + 60;
        }
        const wide = w * (0.88 + 0.28 * r(1)),
          h = DEEP + up + more * r(2);
        tower(b, x, z - r(3) * 2.4, wide, base - DEEP, h, Math.floor(r(4) * 900), z < -25 ? 0.6 : 0.75, z < -25 ? 5 + Math.floor(r(5) * 3) : 4 + Math.floor(r(5) * 2), base - 11); // prettier-ignore
      }
    }
    return out.filter(b => b.n);
  }

  // 遠くの街なみ。カメラについてくる(遠いほど、ゆっくり動いて見える)
  function skyline(b, x0, x1, colors) {
    for (let x = x0, i = 0; x < x1; i++) {
      const r = k => hash(i, 241 + k),
        w = 3.6 + r(0) * 5,
        top = -13 + r(1) * r(1) * 13,
        z = -60 - r(2) * 8,
        c = colors[Math.floor(r(3) * colors.length)];
      b.box(x + w / 2, -70, z, w, top + 70, 4, "plain", c, { low: 1 });
      if (r(4) < 0.55) for (let k = 0; k < 4; k++) b.box(x + w / 2, top + k * 1.1, z, (w + 0.6) * (1 - k * 0.25), 1.12, 4 * (1 - k * 0.2), "plain", c, { low: 0.96 }); // prettier-ignore
      // 小さな窓あかり
      for (let k = 0; k < 7; k++)
        if (hash(i, k, 246) < 0.5)
          shard(b, x + w * (0.18 + 0.56 * hash(i, k, 247)), top - 1.6 - k * 1.5, z + 2.03, 0.42, 0.8, k % 3 ? "#ffd98a" : "#ffb0c8", 0.5);
      x += w * (0.62 + r(5) * 0.4);
    }
  }

  // 道ばたの街灯
  function lamp(b, x, y, z = -2.35) {
    const iron = "#3a2248",
      o = { under: true, back: true };
    b.box(x, y, z, 0.5, 0.3, 0.5, "plain", iron, { low: 0.8 });
    b.box(x, y + 0.3, z, 0.16, 2.9, 0.16, "plain", iron);
    b.box(x, y + 3.2, z, 0.7, 0.1, 0.7, "plain", iron, o);
    b.box(x, y + 3.3, z, 0.5, 0.7, 0.5, "plain", "#ffe0a0", { ...o, low: 1, em: 0.9 });
    b.box(x, y + 4, z, 0.8, 0.14, 0.8, "plain", iron, o);
    b.box(x, y + 4.14, z, 0.4, 0.14, 0.4, "plain", iron, o);
  }
  // 上がまるい、細長い窓。同じ色の帯が、上から下へうつっていく
  const PALE = { S: "#ff9a9a", A: "#8ff0bc", T: "#9cc8ff", B: "#d0b4ff" };
  function lancet(b, x, y, z, w, h, part, seed, em) {
    const s = 0.24,
      cols = Math.max(3, Math.round(w / s) | 1),
      rows = Math.round(h / s),
      half = cols / 2;
    // わくは、上へいくほど、せまく
    b.box(x, y - 0.16, z, (cols + 1.4) * s, (rows - half + 0.7) * s + 0.16, 0.14, "plain", LEAD, { low: 1, under: true });
    for (let i = 0; i < Math.ceil(half); i++) {
      const k = Math.sqrt(Math.max(0, 1 - ((i + 0.2) / half) ** 2));
      b.box(x, y + (rows - half + 0.6 + i) * s, z, (cols * k + 1.4) * s, s * 1.06, 0.14, "plain", LEAD, { low: 1 });
    }
    b.box(x, y - 0.42, z + 0.12, w + 0.9, 0.26, 0.5, "slabD", "#e8b8b0", { under: true });
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const cx = i - (cols - 1) / 2,
          top = rows - 1 - j;
        if (top < half - 0.5 && Math.abs(cx) > half * Math.sqrt(1 - ((half - 0.5 - top) / half) ** 2) + 0.1) continue;
        const ax = Math.abs(Math.round(cx * 2)),
          v = hash(ax, j, seed),
          rim = ax >= cols - 1 || !j,
          diamond = (ax / 2 + Math.abs(((j + seed) % 8) - 4)) % 4 < 1.1,
          c = rim ? "#ffd98a" : diamond ? PALE[part] : v < 0.16 ? "#ffb03a" : v < 0.28 ? "#ff7ac0" : PART[part];
        shard(b, x + (cx - 0.43) * s, y + (j + 0.07) * s, z + 0.075, s * 0.86, s * 0.86, c, em * (0.72 + 0.45 * hash(i, j, seed + 5)));
      }
  }
  // 壁。at(x) は、その場所の形をためる所。大きな壁は、かたまりごとに切って置く
  function wall(at, x0, x1, y0, y1, z, layer, color, o) {
    for (let x = x0; x < x1;) {
      const w = Math.min(x1 - x, 8 - (((x % 8) + 8) % 8));
      at(x + 0.01).box(x + w / 2, y0, z, w, y1 - y0, 1.2, layer, color, o);
      x += w;
    }
  }
  // とんがり屋根のついた、細い塔
  function spire(at, x, y0, y1, w, z, roof) {
    const b = at(x);
    b.box(x, y0, z, w, y1 - y0, w, "wallF", "#f0c8d8", { low: 0.55 });
    b.box(x, y1, z, w + 0.5, 0.35, w + 0.5, "slabD", "#e8b8b0", { under: true });
    for (let i = 0; i < roof; i++) {
      const k = 1 - i / (roof + 0.4);
      b.box(x, y1 + 0.35 + i * 0.8, z, (w + 0.7) * k, 0.82, (w + 0.7) * k, "roofE", WHITE, { low: 0.75, under: !i });
    }
    b.box(x, y1 + 0.35 + roof * 0.8, z, 0.14, 1, 0.14, "gold");
    b.box(x, y1 + 1.3 + roof * 0.8, z, 0.4, 0.4, 0.4, "gold", WHITE, { under: true, em: 0.4 });
  }
  // のぼる「光の塔」の、うしろの壁。階ごとに、高い窓が並ぶ。x は塔の左のはし、y は1階の床、h は上の床までの高さ。
  // 返すのは、窓からさす光の並び [横, 高さ, 幅, 長さ, 声部]
  function keep(at, x, y, h) {
    const a = x + 3,
      e = x + 40,
      z = -4,
      top = y + h + 9,
      rays = [];
    wall(at, a, e, y - 8, top, z, "wallF", "#e2b4cc", { low: 0.7 });
    const bays = [a + 0.5, a + 9.4, a + 18.3, a + 27.2, a + 36.1];
    for (const c of bays) {
      at(c).box(c, y - 8, z + 0.5, 1.3, h + 17.2, 0.9, "brickD", "#e8bccc", { low: 0.75 });
      at(c).box(c, top + 0.1, z + 0.5, 1.8, 0.6, 1.3, "slabD", "#f0c8c0", { under: true });
      for (const f of [8, 17, 26]) at(c).box(c, y + f - 0.6, z + 0.55, 1.7, 0.6, 1.1, "slabD", "#f0c8c0", { under: true });
    }
    // 階ごとの帯
    for (const f of [8, 17, 26])
      for (let i = 0; i < 4; i++)
        at(bays[i] + 4.4).box(bays[i] + 4.45, y + f - 0.4, z + 0.7, 7.6, 0.34, 0.3, "slabD", "#e0b0b8", { under: true });
    // 窓 [どの柱の間, 床からの高さ, 幅, 高さ, 声部]。上の階ほど、細長くて、明るい
    for (const [i, up, w, q, p] of [
      [0, 1.6, 2.8, 4.8, "B"],
      [1, 1.6, 2.8, 4.8, "T"],
      [2, 1.6, 2.8, 4.8, "A"],
      [0, 9.6, 3, 5.6, "T"],
      [2, 9.6, 3, 5.6, "S"],
      [3, 9.6, 3, 5.6, "A"],
      [0, 18.4, 3.2, 6.2, "A"],
      [1, 18.4, 3.2, 6.2, "S"],
      [2, 18.4, 3.2, 6.2, "T"],
      [3, 18.4, 3.2, 6.2, "B"],
      [0, 27.6, 2.6, 5.4, "S"],
      [1, 27.6, 2.6, 5.4, "A"],
      [2, 27.6, 2.6, 5.4, "T"],
      [3, 27.6, 2.6, 5.4, "B"],
    ]) {
      const c = bays[i] + 4.45;
      lancet(at(c), c, y + up, z + 0.68, w, q, p, i * 7 + Math.floor(up), 0.62 + up * 0.008);
      rays.push([c, y + up + 0.4, w, q - 0.4, p]);
    }
    // 2階のまん中は、まるい窓
    rose(at(bays[1] + 4.45), bays[1] + 4.45, y + 12.3, z + 0.68, 3, 0.24, 41, 0.72);
    // のこぎり形のてっぺん
    for (let c = a + 0.4; c < e; c += 1.6) at(c).box(c, top, z, 0.9, 0.9, 1.5, "brickD", "#e8bccc", { low: 0.8 });
    spire(at, a + 0.2, y - 8, top + 1, 3, z - 1.6, 7);
    return rays;
  }
  // 「歌い返しの大窓」のある、聖堂の壁。x は窓のまん中、y は床、cy は窓のまん中の高さ、r は窓の半径。
  // 窓そのもの(花びら)は、歌い返すたびに光るので、glass.js が作る
  function hall(at, x, y, cy, r) {
    const z = -4,
      a = x - 13.5,
      e = x + 10.6,
      top = y + 13.5;
    wall(at, a, e, y - 6, top, z, "wallF", "#e2b4cc", { low: 0.75 });
    // 屋根の形の、三角の壁
    for (let i = 0; i < 8; i++) {
      const w = 21 - i * 2.6;
      at(x).box(x - 1.4, top + i * 0.9, z, w, 0.92, 1.2, "wallF", "#e2b4cc", { low: 0.9 });
      for (const d of [-1, 1])
        at(x + (d * w) / 2).box(x - 1.4 + (d * w) / 2, top + i * 0.9 + 0.2, z + 0.1, 1.5, 0.9, 1.6, "slabD", "#f0c8c0", { under: true });
    }
    at(x).box(x - 1.4, top + 7.4, z, 0.2, 1.4, 0.2, "gold");
    at(x).box(x - 1.4, top + 8.6, z, 0.6, 0.6, 0.6, "gold", WHITE, { under: true, em: 0.4 });
    // 大窓のまわりの、石のわく
    const n = 40;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * Math.PI * 2,
        c = Math.cos(t) * (r + 0.5),
        s = Math.sin(t) * (r + 0.5);
      at(x + c).box(x + c, cy + s - 0.45, z + 0.75, 0.95, 0.9, 0.7, i % 2 ? "slabD" : "brickD", i % 2 ? "#ffd8c8" : "#f0c0c8", {
        under: true,
        back: false,
        low: 0.85,
      });
    }
    for (const [dx, p, k] of [
      [-10.4, "S", 61],
      [-7.6, "A", 67],
      [8.4, "T", 71],
    ])
      lancet(at(x + dx), x + dx, y + 2.2, z + 0.68, 1.7, 6.6, p, k, 0.66);
    for (const c of [a + 1.2, x - 6.1, x + 6.4]) {
      at(c).box(c, y - 6, z + 0.5, 1, top - y + 6, 0.8, "brickD", "#e8bccc", { low: 0.8 });
      at(c).box(c, top - 0.5, z + 0.5, 1.5, 0.5, 1.2, "slabD", "#f0c8c0", { under: true });
    }
    // 段のついた床と、敷物
    at(x).box(x, y, -2.7, 9, 0.3, 0.9, "slabD", "#f0c8c0");
    for (const [d, h, w] of [
      [-14.4, 19, 3.4],
      [13.4, 21, 3.2],
    ])
      spire(at, x + d, y - 6, y + h, w, z - 1.4, 8);
  }
  // 市場の店。日よけのガラス(x から w マス、下のはしが y)を支える柱と、品物の台。ground は道の高さ
  const GOODS = ["#ff8a5a", "#ffd34a", "#8fd06a", "#ff7a9a", "#c890ff", "#7ac0ff"];
  function stall(b, x, y, w, ground, seed) {
    const o = { under: true, back: true };
    for (const px of [x + 0.15, x + w - 0.15]) {
      b.box(px, ground, -1.62, 0.2, y - ground, 0.2, "bark");
      b.box(px, ground, 1.62, 0.13, y - ground, 0.13, "bark", WHITE, { low: 0.9 });
      b.box(px, y - 0.2, 0, 0.16, 0.16, 3.4, "bark", WHITE, o);
    }
    // 台と、かごの品物
    b.box(x + w / 2, ground, -2.2, w - 0.5, 0.95, 0.9, "bark", "#e0b8a0", { low: 0.6 });
    b.box(x + w / 2, ground + 0.95, -2.15, w - 0.3, 0.12, 1.1, "slabD", "#ffe0c8");
    for (let i = 0; i < w - 1; i++) {
      const cx = x + 0.95 + i * ((w - 1.9) / Math.max(1, w - 2)),
        c = GOODS[Math.floor(hash(i, seed, 251) * GOODS.length)],
        kind = hash(i, seed, 252);
      if (kind < 0.62) {
        b.box(cx, ground + 1.07, -2.1, 0.76, 0.3, 0.66, "bark", "#ffd8a0", { low: 0.7 });
        for (let k = 0; k < 5; k++)
          b.box(cx - 0.22 + (k % 3) * 0.22, ground + 1.32 + (k > 2 ? 0.17 : 0), -1.98 - (k % 2) * 0.2, 0.2, 0.2, 0.2, "plain", c, {
            low: 0.85,
          });
      } else {
        // びんや、小さな鐘
        b.box(cx, ground + 1.07, -2.1, 0.34, 0.52, 0.34, "plain", c, { low: 0.75, em: 0.12 });
        b.box(cx, ground + 1.59, -2.1, 0.16, 0.18, 0.16, "gold");
      }
    }
    // 軒の、小さなランプ
    for (const px of [x + 0.8, x + w - 0.8]) {
      b.box(px, y - 0.5, 1.45, 0.05, 0.5, 0.05, "plain", LEAD);
      b.box(px, y - 0.84, 1.45, 0.26, 0.34, 0.26, "plain", "#ffe0a0", { ...o, low: 1, em: 0.9 });
    }
  }
  // 地下室。x の列の、床 y から天井まで h マス。うしろの壁の柱と、つりランプ、すみに置いた樽や木箱
  function cellar(b, x, y, h) {
    const o = { under: true, back: true },
      n = ((x % 6) + 6) % 6,
      mid = x + 0.5;
    if (h > 14) return;
    if (!n) {
      b.box(mid, y, -1.86, 0.8, h, 0.4, "brickD", "#d8a0b0", { low: 0.7 });
      b.box(mid, y, -1.8, 1.05, 0.4, 0.6, "slabD", "#d8a8b0");
      b.box(mid, y + h - 0.45, -1.8, 1.15, 0.45, 0.6, "slabD", "#d8a8b0", { under: true });
      return;
    }
    if (n === 3) {
      const d = y + Math.min(h - 0.9, 3.4);
      b.box(mid, d + 0.4, -1.6, 0.05, y + h - d - 0.4, 0.05, "plain", LEAD);
      b.box(mid, d + 0.32, -1.6, 0.46, 0.1, 0.46, "plain", LEAD, o);
      b.box(mid, d, -1.6, 0.32, 0.34, 0.32, "plain", "#ffd98a", { ...o, low: 1, em: 1 });
      return;
    }
    const k = hash(x, y, 261);
    if (k < 0.3) {
      // 樽
      b.box(mid, y, -1.55, 0.66, 0.9, 0.62, "bark", "#ffd0a8", { low: 0.75 });
      for (const v of [0.14, 0.62]) b.box(mid, y + v, -1.55, 0.72, 0.1, 0.68, "plain", LEAD, { under: true });
    } else if (k < 0.5) {
      b.box(mid, y, -1.6, 0.8, 0.62, 0.6, "wood", "#e0b0a0", { low: 0.75 });
      if (k < 0.4) b.box(mid - 0.1, y + 0.62, -1.62, 0.5, 0.42, 0.44, "wood", "#f0c0a8", { low: 0.8 });
    }
  }
  // 街灯から街灯へわたした、明かりと旗のひも
  function garland(b, x0, x1, y, z, sag, seed) {
    const n = Math.round((x1 - x0) / 0.62);
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        x = x0 + (x1 - x0) * u,
        h = y - sag * 4 * u * (1 - u);
      if (i < n) b.box(x + 0.31, h - 0.03 - (sag * 2 * (1 - 2 * u)) / n, z, 0.64, 0.05, 0.05, "plain", LEAD, { low: 1 });
      if (i % 2)
        b.box(x, h - 0.26, z, 0.17, 0.22, 0.17, "plain", ["#ffe0a0", "#ffb8a0", "#ffd0e8"][i % 3], { low: 1, em: 0.95, under: true });
      else if (i && i < n) {
        const c = HUE[Math.floor(hash(i, seed, 255) * HUE.length)];
        b.box(x, h - 0.24, z, 0.34, 0.2, 0.05, "plain", c, { low: 0.95, em: 0.1 });
        b.box(x, h - 0.42, z, 0.18, 0.18, 0.05, "plain", c, { low: 0.95, em: 0.1 });
      }
    }
  }
  g.CITY = { PART, PALE, LEAD, BIG, shard, mosaic, rose, lancet, towers, skyline, lamp, keep, hall, stall, cellar, garland };
})(globalThis);
