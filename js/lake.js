/* さかさまの湖の景色。昼の湖と夜の湖を、同じ形の岸から、べつべつに作る。
   どちらも、水面を高さ 0 として作り、夜のほうは、昼の DEEP マス下に置く(level.js の地図と同じ)。
   見た目だけで、当たりの決まりには関係しない。水面に映るむこうの湖は、view.js が描く */
(function (g) {
  const THREE = g.THREE,
    { hash, rng, Builder, material, WHITE } = g.VOXEL,
    LV = g.LEVEL,
    { EARTH, STONE, STAGE, WATER } = LV,
    SOLID = { under: true, back: true },
    CHUNK = 16,
    TALL = 14, // これより高い岩は、とびこせない岩壁
    LOW = -1,
    HIGH = 28,
    LEVEL = -0.3, // 水面の、見た目の高さ。岸は、これだけ水から出ている
    SHORE = -17, // むこう岸
    cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
  // 昼と夜の、模様と色
  const LOOKS = [
    {
      grass: "grass",
      side: "side",
      soil: "soil",
      clay: "clay",
      pebble: "pebble",
      rock: "wallM",
      rockTop: "grass",
      brick: "brick",
      slab: "slab",
      trim: "trim",
      curtain: "curtain",
      stem: "#4f9f43",
      leaf: "#7cc857",
      reed: ["#6fae4c", "#8cc45a", "#a8d468"],
      glow: 0,
      wood: ["leafG", "leafP", "leafY"],
      hill: ["#7fbf74", "#94cc80"],
      ridge: ["#7fa8d8", "#94b8e0"],
      fuji: ["#5f8fd8", "#6c9be0", "#7aa8e8"],
      snow: "#ffffff",
      cloud: "#ffffff",
    },
    {
      grass: "grassN",
      side: "sideN",
      soil: "soilN",
      clay: "clayN",
      pebble: "pebbleN",
      rock: "rockI",
      rockTop: "grassN",
      brick: "brick",
      slab: "slab",
      trim: "trimN",
      curtain: "curtainN",
      stem: "#2f8f7c",
      leaf: "#58c79c",
      reed: ["#3a7f96", "#4a98a8", "#62b4b8"],
      glow: 0.5,
      wood: ["leafT", "leafV", "leafN"],
      hill: ["#2c4c8c", "#34589a"],
      ridge: ["#2a3a80", "#324690"],
      fuji: ["#28387e", "#2f428c", "#384e9a"],
      snow: "#b8ccff",
      cloud: "#6a78c4",
    },
  ];

  function build(L) {
    const X0 = -30,
      X1 = L.w + 34,
      W = X1 - X0,
      stage = L.segs.find(s => s.stage),
      root = new THREE.Group(),
      parts = [],
      sides = [],
      solidM = material("tile", { life: -1 }),
      floraM = material("tile", { life: -1, grow: true });
    let stageX = stage.x;
    while (L.at(stageX, 0) !== STAGE) stageX++;
    let tris = 0;
    const lands = [0, 1].map(k => land(k)),
      topOf = (k, x) => lands[k].top[cl(x - X0, 0, W - 1)];

    function land(side) {
      const C = LOOKS[side],
        base = -side * L.deep,
        G = new THREE.Group(),
        R = rng(91), // 昼と夜で、同じ所に、同じ物を置く
        tile = (x, y) => (x < 0 || x >= L.w ? (y < (x < -9 ? 2 : 0) ? EARTH : 0) : y < -3 ? EARTH : L.at(x, y + base)),
        hard = t => t === EARTH || t === STONE || t === STAGE,
        top = [], // 岸の高さ。水の所は -1
        wall = []; // 岩壁か
      for (let x = X0; x < X1; x++) {
        let t = -1;
        for (let y = 0; y < HIGH && hard(tile(x, y)); y++) t = y;
        if (hard(tile(x, -1))) t++;
        wall.push(t > TALL);
        top.push(t);
      }
      const at = x => cl(x - X0, 0, W - 1),
        cliff = x => wall[at(x)],
        // そのマスに、何があるか。高い段の池は、手前と奥に、ふちを残す
        cell = (x, y, z) => {
          if (z < (cliff(x) ? -5 : -3) || z > 2 || y < LOW || y >= HIGH) return 0;
          const t = tile(x, y);
          if (t === WATER && y >= 0) return z === 2 || z === -3 ? STONE : 0;
          if (!hard(t)) return 0;
          if (cliff(x) && y > 1) {
            // 岩壁は、ところどころ、ひっこむ
            if (z === 2 && hash(x >> 1, y >> 1, 501) < 0.42) return 0;
            if (z === -5 && hash(x, y >> 2, 502) < 0.5) return 0;
          } else if (z === 2 && t === EARTH && !tile(x, y + 1) && hash(x >> 1, y, 5) < 0.2 && hash(x, 7) < 0.7) return 0; // 手前のふちを、すこし欠けさせる
          return cliff(x) ? 9 : t;
        };
      const chunks = [];
      for (let x = X0; x < X1; x += CHUNK) chunks.push({ x, solid: new Builder(), flora: new Builder() });
      const chunk = x => chunks[cl(Math.floor((x - X0) / CHUNK), 0, chunks.length - 1)];

      // ---- 岸と岩壁。すみの暗さは、まわりのブロックの数で決める ----
      const AO = [0.45, 0.64, 0.83, 1],
        DIRS = [
          [[0, 1, 0], [1, 0, 0], [0, 0, 1]],
          [[0, 0, 1], [1, 0, 0], [0, 1, 0]],
          [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
          [[1, 0, 0], [0, 0, 1], [0, 1, 0]],
          [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
        ]; // prettier-ignore
      const TURN = [
        [[0, 1], [1, 1], [1, 0], [0, 0]],
        [[0, 0], [1, 0], [1, 1], [0, 1]],
        [[0, 0], [1, 0], [1, 1], [0, 1]],
        [[1, 0], [0, 0], [0, 1], [1, 1]],
        [[0, 0], [1, 0], [1, 1], [0, 1]],
      ]; // prettier-ignore
      const put = (b, x, y, z, d, layer, color = WHITE, dim = 1) => {
        const [n, u, v] = DIRS[d],
          P = [],
          S = [];
        for (const [a, c] of TURN[d]) {
          const p = [0, 1, 2].map(i => [x, y, z][i] + (n[i] > 0 ? 1 : 0) + u[i] * a + v[i] * c);
          p[1] = Math.max(p[1], LEVEL - 0.04); // 水の下は作らない(むこう側から見たときに、じゃまになる)
          P.push(p);
          const su = a ? 1 : -1,
            sv = c ? 1 : -1,
            q = (i, j) => (cell(x + n[0] + u[0] * i + v[0] * j, y + n[1] + u[1] * i + v[1] * j, z + n[2] + u[2] * i + v[2] * j) ? 1 : 0),
            s1 = q(su, 0),
            s2 = q(0, sv);
          S.push(AO[s1 && s2 ? 0 : 3 - s1 - s2 - q(su, sv)] * dim);
        }
        b.face(P, n, layer, color, S);
      };
      for (let x = X0; x < X1; x++) {
        const b = chunk(x).solid,
          h = Math.max(1, top[at(x)] + 1);
        for (let y = LOW; y < Math.min(HIGH, h + 1); y++)
          for (let z = -5; z <= 2; z++) {
            const k = cell(x, y, z);
            if (!k) continue;
            const open = !cell(x, y + 1, z),
              soil = hash(x, y, z) < 0.2 ? C.pebble : (y + 60) % 4 === 0 ? C.clay : C.soil,
              face = k === 9 ? C.rock : k === STAGE ? C.trim : k === STONE ? C.brick : open ? C.side : soil,
              tint = k === 9 ? (side ? ["#c8d0f4", "#dfe4ff", "#b4bee8"] : ["#f0e4d0", "#fff6e6", "#dccfb8"])[Math.floor(hash(x, y, z, 503) * 3)] : WHITE; // prettier-ignore
            if (open)
              put(b, x, y, z, 0, k === 9 ? C.rockTop : k === STAGE ? "stage" : k === STONE ? C.slab : C.grass, WHITE, z < -3 ? 0.8 : 1);
            if (!cell(x, y, z + 1)) put(b, x, y, z, 1, face, tint, z === 2 ? 1 : 0.82);
            if (!cell(x - 1, y, z)) put(b, x, y, z, 2, face, tint, 0.9);
            if (!cell(x + 1, y, z)) put(b, x, y, z, 3, face, tint, 0.9);
            if (y > 0 && !cell(x, y - 1, z)) put(b, x, y, z, 4, face, tint, 0.7);
          }
      }

      // ---- 岩壁の、草と、つた ----
      for (let x = 0; x < L.w; x++) {
        if (!cliff(x)) continue;
        const b = chunk(x).solid;
        for (let y = 2; y < 20; y += 1 + Math.floor(hash(x, y, 504) * 4)) {
          if (hash(x, y, 505) > 0.42) continue;
          const z = cell(x, y, 2) ? 3 : 2;
          b.box(x + 0.5, y, z + 0.1, 1.1, 0.35, 0.5, C.grass, WHITE, SOLID);
          for (let i = 0; i < 3; i++)
            b.box(x + 0.2 + i * 0.3, y - 0.3 - hash(x, y, i) * 0.8, z + 0.2, 0.12, 0.4 + hash(x, y, i) * 0.8, 0.12, "plain", i % 2 ? C.leaf : C.stem); // prettier-ignore
        }
      }

      // ---- 岸の木。道のうしろに立つ ----
      const busy = [...L.bells, ...L.signs, ...L.lights].map(q => q.x),
        clearOf = (x, r) => !busy.some(q => Math.abs(q - x) < r) && Math.abs(x - L.goal.x) > 9,
        flat = (x, w) => {
          for (let i = -w; i <= w; i++) if (top[at(x + i)] !== top[at(x)] || cliff(x + i)) return false;
          return top[at(x)] >= 0;
        };
      function willow(b, x, y, z, s, leaf) {
        const box = (dx, dy, dz, w, h, d, l, c = WHITE) =>
          b.box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, l, c, { low: 0.72, under: true });
        box(0, -0.2, 0, 0.5, 2.7, 0.5, "bark");
        box(0.3, 2.2, 0, 0.36, 0.9, 0.36, "bark");
        box(0, 2.9, 0, 2.6, 0.9, 2, leaf);
        box(0.1, 3.7, 0, 1.7, 0.6, 1.4, leaf);
        // しだれた枝
        for (let i = 0; i < 9; i++) {
          const n = 0.8 + hash(x * 7, i, 511) * 1.3;
          box(-1.35 + i * 0.34, 3 - n, i % 2 ? 0.9 : 0.3, 0.2, n, 0.2, leaf);
        }
      }
      for (let x = 3; x < L.w - 32; x++) {
        if (hash(x, 512) > 0.2 || !flat(x, 2) || !clearOf(x, 3.4)) continue;
        willow(
          chunk(x).solid,
          x + 0.5,
          top[at(x)],
          -2.35,
          0.86 + hash(x, 513) * 0.2,
          C.wood[hash(x, 514) < 0.6 ? 0 : hash(x, 514) < 0.85 ? 1 : 2],
        );
        x += 6;
      }

      // ---- 草花と、水ぎわの葦。色がもどると、のびて咲く ----
      const blade = (x, y, z, h, w, c, em = 0) => {
        const b = chunk(x).flora;
        b.base = [x, y, 0.4];
        b.box(x, y, z, w, h, w, "plain", c, { low: 0.72, em });
      };
      const bloom = (x, y, z, c) => {
        const h = 0.3 + hash(x * 31, z * 17) * 0.4,
          b = chunk(x).flora;
        blade(x, y, z, h, 0.07, C.stem);
        for (const [dx, dy] of [[-0.1, 0], [0.1, 0], [0, 0.1], [0, -0.1]]) b.box(x + dx, y + h + dy, z, 0.12, 0.12, 0.1, "plain", c, { low: 0.92, em: C.glow }); // prettier-ignore
        b.box(x, y + h, z + 0.04, 0.1, 0.1, 0.1, "plain", c === "#ffe27a" ? "#ff9a3a" : "#ffe27a", { em: 0.1 + C.glow });
      };
      for (let x = X0; x < X1; x++) {
        const h = top[at(x)],
          petals = (L.segs.find(s => x < s.x + s.w) || stage).petals;
        if (h < 0 || cliff(x) || tile(x, h - 1) === STAGE || tile(x, h - 1) === WATER) continue;
        for (let i = 0; i < 9; i++) {
          const z = i < 6 ? -2.9 + R() * 1.7 : 1.2 + R() * 1.6,
            px = x + R(),
            r = R(),
            c = petals[Math.floor(R() * petals.length)];
          if (!cell(x, h - 1, Math.floor(z))) continue;
          if (r < 0.55)
            for (let j = 0; j < 3; j++)
              blade(px + (j - 1) * 0.1, h, z + (j % 2) * 0.08, 0.14 + ((j * 5 + i) % 4) * 0.07, 0.07, j % 2 ? C.stem : C.leaf);
          else if (r < 0.95) bloom(px, h, z, c);
        }
        // となりが水なら、葦がしげる
        for (const d of [-1, 1])
          if (top[at(x + d)] < 0 && h < 3)
            for (let i = 0; i < 7; i++) {
              const px = x + 0.5 + d * (0.55 + hash(x, i, 521) * 0.5),
                z = i < 5 ? -3.4 + hash(x, i, 522) * 1.6 : 2.3 + hash(x, i, 522) * 0.6,
                tall = (i < 5 ? 0.9 : 0.5) + hash(x, i, 523) * 0.9;
              blade(px, LEVEL, z, tall, 0.09, C.reed[i % 3]);
              if (i % 3 === 0) blade(px, LEVEL + tall, z, 0.3, 0.16, side ? "#7f6a9a" : "#a8703c");
            }
      }

      // ---- 水にうかぶ、はすの葉と花(夜は、とうろう)。道のうしろだけに置く ----
      for (let x = X0; x < X1; x++)
        for (let i = 0; i < 2; i++) {
          const z = -5 - R() * 9,
            px = x + R(),
            s = 0.5 + R() * 0.6,
            r = R(),
            b = chunk(x).solid;
          if (cliff(x) || cliff(x + 1) || cliff(x - 1) || r > 0.62) continue;
          b.box(px, LEVEL, z, s * 1.7, 0.09, s * 1.2, "plain", side ? "#2f6f74" : "#58a85a", { low: 1 });
          b.box(px, LEVEL + 0.01, z, s * 1.2, 0.1, s * 1.7, "plain", side ? "#387f80" : "#68b864", { low: 1 });
          if (r > 0.3) continue;
          if (side && r < 0.17) {
            // とうろう
            b.box(px, LEVEL + 0.1, z, 0.62, 0.12, 0.62, "bark", "#d8c8f0");
            b.box(px, LEVEL + 0.22, z, 0.46, 0.6, 0.46, "plain", ["#ffd98a", "#ffc070", "#ffe6b0"][i + (x % 2)], { low: 0.85, em: 0.95 });
            b.box(px, LEVEL + 0.82, z, 0.58, 0.1, 0.58, "bark", "#d8c8f0");
          } else {
            const c = side ? ["#b8c4ff", "#dfe4ff"] : ["#ff9fcb", "#ffe0f0"];
            for (const [dx, dz] of [[-0.2, 0], [0.2, 0], [0, 0.2], [0, -0.2]]) b.box(px + dx, LEVEL + 0.12, z + dz, 0.24, 0.3, 0.24, "plain", c[0], { low: 0.8, em: C.glow * 0.5 }); // prettier-ignore
            b.box(px, LEVEL + 0.16, z, 0.26, 0.42, 0.26, "plain", c[1], { em: C.glow * 0.6 });
            b.box(px, LEVEL + 0.5, z, 0.12, 0.12, 0.12, "plain", "#ffe27a", { em: 0.3 });
          }
        }

      // ---- むこう岸 ----
      const shoreH = x => 0.7 + 1.1 * (0.5 + 0.5 * Math.sin(x * 0.11 + 1)) + 0.8 * (0.5 + 0.5 * Math.sin(x * 0.043 + 4));
      for (let x = X0 - 24; x < X1 + 24; x += 2) {
        const b = chunk(x).solid;
        for (const [i, z] of [SHORE, SHORE - 2.5, SHORE - 5].entries()) {
          const h = shoreH(x + i * 7) + i * 0.8;
          b.box(x + 1, LEVEL - 0.2, z, 2, h + 0.2, 2.6, C.side, WHITE, { top: C.grass, low: 0.7 });
        }
        if (hash(x, 531) < 0.62) {
          const s = 0.7 + hash(x, 532) * 0.7,
            z = SHORE - 1 - hash(x, 533) * 3.4,
            y = shoreH(x) + 0.3,
            leaf = C.wood[Math.floor(hash(x, 534) * 3)];
          b.box(x + 1, y, z, 0.4 * s, 1.2 * s, 0.4 * s, "bark");
          b.box(x + 1, y + 1 * s, z, 2.4 * s, 1.3 * s, 2 * s, leaf, WHITE, { low: 0.68, under: true });
          b.box(x + 1.1, y + 2.2 * s, z, 1.6 * s, 0.8 * s, 1.4 * s, leaf, WHITE, { low: 0.8 });
        }
        // 岸の家の明かり
        if (side && hash(x, 535) < 0.12) b.box(x + 1, shoreH(x) + 0.2, SHORE + 1.3, 0.3, 0.3, 0.1, "plain", "#ffd98a", { em: 1 });
      }

      // ---- 舞台。湖の上に出た、木の舞台 ----
      if (!side) {
        const a = stageX,
          y = 1,
          b = chunk(a + 6).solid;
        for (let i = 0; i < 28; i++) {
          const q = Math.abs(i - 13.5) / 13.5;
          if (q < 0.66) continue; // 幕を左右に開けて、さかさまの山が見えるように
          b.box(a + i * 0.5, y, -2.75 + (i % 2) * 0.16 + q * q * 0.5, 0.5, 7.2, 0.3, C.curtain, "#d8d0dc", { low: 0.5 });
        }
        for (let i = 0; i < 14; i++) {
          b.box(a + i + 0.5, y + 6.2 - (i % 2) * 0.22, -2.3, 1, 1.5 + (i % 2) * 0.22, 0.3, C.curtain, WHITE, { low: 0.8 });
          b.box(a + i + 0.5, y + 6.05 - (i % 2) * 0.22, -2.28, 1, 0.16, 0.34, "gold", WHITE, { low: 0.9, em: 0.1 });
        }
        b.box(a + 6.5, y + 7.6, -2.45, 14.6, 0.5, 0.9, C.trim, WHITE, { low: 0.8 });
        for (const x of [a - 0.6, a + 13.6]) {
          b.box(x, y - 1, -2.3, 0.8, 8.8, 0.8, "gold", WHITE, { low: 0.6 });
          b.box(x, y - 1, -2.3, 1.1, 0.5, 1.1, "slab");
          b.box(x, y + 7.4, -2.3, 1.1, 0.5, 1.1, "slab");
        }
        for (let i = 0; i < 13; i++) b.box(a + 0.5 + i, y, 2.72, 0.3, 0.24, 0.24, "gold", "#fff3c0", { low: 1, em: 0.8 });
      }

      for (const c of chunks) {
        const m = new THREE.Mesh(c.solid.geometry(), solidM),
          f = new THREE.Mesh(c.flora.geometry(), floraM);
        m.castShadow = m.receiveShadow = f.receiveShadow = true;
        G.add(m, f);
        parts.push({ x: c.x, w: CHUNK, m, f, side });
        tris += (c.solid.idx.length + c.flora.idx.length) / 3;
      }

      // ---- 遠くの山なみ・雪をかぶった大きな山・雲 ----
      const ridge = new Builder(),
        fuji = new Builder(),
        cloud = new Builder();
      for (let x = X0 - 60; x < X1 + 80; x += 8) {
        const h = 3 + hash(x, 541) * 4.5,
          w = 12 + hash(x, 542) * 9;
        for (let i = 0; i < 4; i++) ridge.box(x, LEVEL + (i * h) / 4, -46 - hash(x, 543) * 6, w * (1 - i * 0.23), h / 4 + 1, 4, "plain", C.ridge[hash(x, 544) < 0.5 ? 0 : 1], { low: 0.95 }); // prettier-ignore
      }
      for (let i = 0; i < 26; i++) {
        // すそは広く、上へいくほど急になる
        const u = i / 25,
          w = 3.6 + 48 * Math.pow(1 - u, 1.75),
          y = LEVEL + i * 0.86;
        fuji.box(0, y, -58, w, 0.9, 4, "plain", C.fuji[i % 3], { low: 1 });
        if (u > 0.52) {
          const n = Math.max(1, Math.round(w / 1.1));
          for (let j = 0; j < n; j++) {
            const deep = (u - 0.52) / 0.3 + (hash(j - (n >> 1), 545) - 0.5) * 0.9;
            if (deep > 0.35)
              fuji.box((j - (n - 1) / 2) * (w / n), y, -55.9, w / n + 0.02, 0.88, 0.3, "plain", C.snow, { low: 1, em: side ? 0.15 : 0 });
          }
        }
      }
      if (!side)
        for (let x = X0 - 40; x < X1 + 60; x += 11) {
          if (hash(x, 551) > 0.75) continue;
          const s = 0.8 + hash(x, 552) * 0.8,
            y = 9 + hash(x, 553) * 7,
            z = -36 - hash(x, 554) * 6;
          for (const [dx, dy, w, h] of [[0, 0, 5, 1.1], [-1.4, 0.7, 2.6, 1], [1, 0.9, 3, 1.3], [2.6, 0.2, 2.4, 0.8]]) cloud.box(x + dx * s, y + dy * s, z + dx * 0.1, w * s, h * s, 1.6 * s, "plain", C.cloud, { low: 0.92, em: 0.12, under: true }); // prettier-ignore
        }
      const sheet = (b, o) => {
        const m = new THREE.Mesh(b.geometry(), material("tile", { life: -1, fog: false, ...o }));
        m.frustumCulled = false;
        G.add(m);
        return m;
      };
      const far = {
        fuji: sheet(fuji, { em: side ? 0.5 : 0.34 }),
        ridge: sheet(ridge, { em: side ? 0.35 : 0.25 }),
        cloud: sheet(cloud, {}),
      };
      G.position.y = base;
      root.add(G);
      sides.push({ G, far, base });
      return { top, wall };
    }

    return {
      root,
      parts,
      sides,
      gears: [],
      rays: [],
      tris,
      // 真下の床か水面の高さ(影を置くため)
      floorAt: (type, x, y) => {
        for (let k = Math.round(y) - 1; k > L.y0; k--) {
          const t = type(Math.floor(x), k);
          if (t) return k + 1 + (t === WATER || t === LV.WHIRL ? LEVEL : 0);
        }
        return null;
      },
      wall: (k, x) => lands[k].wall[cl(x - X0, 0, W - 1)],
      tops: x => (lands[0].wall[cl(x - X0, 0, W - 1)] ? 0 : Math.max(0, topOf(0, x))),
      soft: () => 0,
      // 遠くの物は、カメラについて、ゆっくり動く
      drift(camX, time) {
        for (const { far } of sides) {
          far.fuji.position.x = camX + 15 - 20 * cl(camX / L.w);
          far.ridge.position.x = camX * 0.72;
          far.cloud.position.x = camX * 0.4 + Math.sin(time * 0.012) * 5;
        }
      },
    };
  }
  g.LAKE = { build, LEVEL, LOOKS };
})(globalThis);
