/* オーロラの雪の谷だけの、動かない物。雪をかぶった木、氷の結晶、つらら、凍った滝、雪の灯ろう、遠くの雪山。
   見た目だけで、当たりの決まりには関係しない。足もとの道と、道のうしろの丘は world.js が作る */
(function (g) {
  const { hash, WHITE } = g.VOXEL,
    SOLID = { under: true, back: true },
    GLASSY = ["#8fe4ff", "#b8f0ff", "#9fb4ff", "#d0b8ff"], // 氷の結晶の色
    CANDLE = "#ffc56a"; // 灯ろうの火

  // 木。T と N は、雪をかぶったもみの木。W は、枝じゅうに霜がついて、白く光る木
  function tree(b, x, y, z, kind, s) {
    const box = (dx, dy, dz, w, h, d, l, c = WHITE, o = {}) =>
      b.box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, l, c, { low: 0.7, under: true, ...o });
    if (kind === "W") {
      box(0, -0.3, 0, 0.34, 2.4, 0.34, "bark", "#b0a4d8", { low: 0.6 });
      for (const [d, y, w] of [[-1, 1.35, 0.75], [1, 1.65, 0.85]]) box(d * 0.45, y, 0, w, 0.2, 0.2, "bark", "#b0a4d8"); // prettier-ignore
      // 霜の花のような、小さなかたまりが、枝じゅうにつく
      for (const [i, [dx, dy, dz, w, h]] of [
        [0, 1.85, 0, 1.3, 0.62],
        [-0.85, 1.5, 0.15, 0.82, 0.55],
        [0.95, 1.8, -0.1, 0.86, 0.6],
        [-1.2, 1.95, -0.1, 0.52, 0.42],
        [-0.45, 2.4, 0.1, 1.02, 0.56],
        [0.5, 2.45, 0, 0.96, 0.52],
        [0.05, 2.95, 0.05, 0.86, 0.5],
        [1.35, 2.3, 0.1, 0.42, 0.36],
        [-0.1, 3.4, 0, 0.42, 0.36],
      ].entries())
        box(dx, dy, dz, w, h, w * 0.9, "snow", ["#fff4ff", "#e6dcff", "#d6ecff"][i % 3], { low: 0.74, em: 0.08 });
      // 枝の先から下がる、小さな氷のつぶ
      for (let i = 0; i < 5; i++) {
        const n = 0.22 + hash(x * 7, i, 401) * 0.4;
        box(-1.1 + i * 0.55, 1.5 + (i % 2) * 0.3 - n, 0.42, 0.09, n, 0.09, "ice", GLASSY[i % 4], { low: 1, em: 0.6 });
      }
      return;
    }
    const leaf = kind === "N" ? "leafJ" : "leafI";
    box(0, -0.3, 0, 0.5, 1.6, 0.5, "bark", "#a8a4d0", { low: 0.6 });
    for (const [h, w] of [
      [0.85, 2.5],
      [1.65, 2.05],
      [2.42, 1.6],
      [3.14, 1.12],
      [3.8, 0.66],
    ]) {
      box(0, h, 0, w, 0.55, w, leaf);
      box(0, h + 0.5, 0, w * 0.94, 0.2, w * 0.94, "snow", WHITE, { low: 0.9 });
    }
    box(0, 4.42, 0, 0.28, 0.4, 0.28, "snow", WHITE, { low: 0.9 });
  }

  // 結晶の柱の、ひとかたまり。s は大きさ
  function crystal(b, x, y, z, s, seed, { c = GLASSY, em = 0.45, n = 5 } = {}) {
    for (let i = 0; i < n; i++) {
      const h = j => hash(seed, i, 410 + j),
        w = s * (0.2 + h(1) * 0.2),
        tall = s * (0.6 + h(4) * 1.5),
        cx = x + (h(2) - 0.5) * s * 1.5,
        cz = z + (h(3) - 0.5) * s * 0.7,
        k = c[Math.floor(h(5) * c.length)];
      b.box(cx, y - 0.1, cz, w, tall, w, "ice", k, { low: 0.55, em });
      b.box(cx, y - 0.1 + tall, cz, w * 0.6, w * 0.55, w * 0.6, "ice", k, { low: 0.9, em: em + 0.15 }); // とがった先
    }
  }
  // つらら。y から下へ
  const icicle = (b, x, y, z, len, w = 0.14, em = 0.3) => {
    b.box(x, y - len * 0.55, z, w, len * 0.55, w, "ice", "#e4f6ff", { low: 0.9, em });
    b.box(x, y - len, z, w * 0.55, len * 0.45, w * 0.55, "ice", "#ffffff", { ...SOLID, low: 0.9, em: em + 0.1 });
  };
  // 凍った滝。道のふち(top)から、手前の面にそって h 下まで。はば w のすじごとに、長さがちがう
  function fall(b, x, w, top, h, seed) {
    for (let i = 0; i < w * 2; i++) {
      const r = j => hash(seed, i, 420 + j),
        edge = Math.min(i, w * 2 - 1 - i),
        len = h * (edge ? 0.75 + r(1) * 0.25 : 0.4 + r(1) * 0.3),
        px = x + 0.25 + i * 0.5,
        d = 0.12 + r(2) * 0.18 + (edge ? 0.1 : 0);
      b.box(px, top - len, 3 + d / 2, 0.52, len, d, "fallI", r(3) < 0.4 ? "#e8f8ff" : WHITE, { low: 0.62, under: true, em: 0.12 });
      icicle(b, px + (r(4) - 0.5) * 0.2, top - len + 0.05, 3 + d / 2, 0.5 + r(5) * 0.8, 0.2, 0.2);
    }
    b.box(x + w / 2, top - 0.02, 2.9, w + 0.2, 0.12, 0.7, "snow");
  }
  // 雪の灯ろう。中の火が、あたたかく光る
  function lantern(b, x, y, z = -2.3) {
    b.box(x, y, z, 1.05, 0.5, 0.95, "snow", WHITE, { low: 0.75 });
    for (const [dx, dz] of [[-0.32, 0.28], [0.32, 0.28], [-0.32, -0.28], [0.32, -0.28]]) b.box(x + dx, y + 0.5, z + dz, 0.2, 0.55, 0.2, "snow", "#dbe6ff"); // prettier-ignore
    b.box(x, y + 0.52, z, 0.3, 0.38, 0.3, "plain", CANDLE, { ...SOLID, low: 1, em: 1 });
    b.box(x, y + 1.05, z, 1.1, 0.26, 1, "snow", WHITE, { under: true });
    b.box(x, y + 1.31, z, 0.7, 0.22, 0.64, "snow");
    b.box(x, y + 1.53, z, 0.3, 0.18, 0.28, "snow");
  }
  // n 本の枝の、雪の結晶。r は大きさ、s は1つぶの大きさ。fn(何本目の枝か, 横, 縦, こまかい枝か, 先からの近さ) に、1つぶずつ渡す。
  // 枝は、上から右まわり
  function flake(n, r, s, fn) {
    const seen = new Set(),
      put = (k, u, v, fine) => {
        const t = (k / n) * Math.PI * 2,
          i = Math.round((Math.sin(t) * u + Math.cos(t) * v) / s),
          j = Math.round((Math.cos(t) * u - Math.sin(t) * v) / s),
          key = i + "," + j;
        if (seen.has(key)) return;
        seen.add(key);
        fn(k, i * s, j * s, fine, u / r);
      },
      // 枝 k の、u の所から、ななめ前へのびる、長さ len の枝
      side = (k, u, len, fine, from = 0) => {
        for (let q = from + s * 0.5; q <= len; q += s * 0.5) for (const d of [-1, 1]) put(k, u + q * 0.56, d * q * 0.83, fine);
      };
    for (let k = 0; k < n; k++) {
      for (let u = r * 0.17; u <= r; u += s * 0.5) put(k, u, 0, false);
      side(k, r * 0.56, r * 0.3, false);
    }
    for (let k = 0; k < n; k++) {
      for (const [u, len] of [[0.3, 0.2], [0.42, 0.13], [0.8, 0.2], [0.92, 0.1]]) side(k, r * u, r * len, true); // prettier-ignore
      // 枝の先の、小さなひし形
      for (const [u, v] of [[1.03, 0], [1.07, 0], [1.03, 0.05], [1.03, -0.05]]) put(k, r * u, r * v, true); // prettier-ignore
      for (const d of [-1, 1]) for (let q = 0; q <= r * 0.11; q += s * 0.5) put(k, r * 0.66 + q, d * (r * 0.15 - q * 0.2), true);
    }
  }
  // 歌い返しの、大きな雪の結晶。氷のれんがのまるい鏡に、字の数だけの枝をもつ結晶がうかぶ(glass.js の大窓と同じ形で返す)
  function window(q) {
    const { PART, PALE, BIG } = g.CITY,
      word = q.rows.flat().join(""),
      cx = q.x,
      cy = q.y + 0.5,
      z = -3.2,
      s = 0.25,
      n = Math.floor(BIG / s) + 1,
      disc = new g.VOXEL.Builder(),
      eye = new g.VOXEL.Builder(),
      leaf = [...word].map(() => new g.VOXEL.Builder()),
      twig = [...word].map(() => new g.VOXEL.Builder()),
      dot = (b, x, y, c, w = s * 1.04, d = 0.16) => b.box(cx + x, cy + y - w / 2, z + d / 2, w, w, d, "plain", c, { ...SOLID, low: 0.85 });
    for (let j = -n; j <= n; j++)
      disc.box(cx, cy + (j - 0.5) * s, z - 0.12, Math.sqrt(Math.max(0, (n + 0.5) ** 2 - j * j)) * s * 2, s, 0.14, "plain", (j + 60) % 6 < 3 ? "#1d2a66" : "#212f70", { low: 1 }); // prettier-ignore
    for (let i = 0; i < 44; i++) {
      const t = (i / 44) * Math.PI * 2,
        c = Math.cos(t) * (BIG + 0.75),
        h = Math.sin(t) * (BIG + 0.75);
      disc.box(cx + c, cy + h - 0.45, z + 0.05, 0.92, 0.9, 0.75, "brickI", i % 2 ? "#ffffff" : "#d4e6ff", { under: true, low: 0.85 });
      if (h > BIG * 0.35) disc.box(cx + c, cy + h + 0.42, z + 0.05, 0.96, 0.16, 0.85, "snow", WHITE, { under: true });
      if (h < -BIG * 0.2 && h > -BIG * 0.93) icicle(disc, cx + c * 1.01, cy + h - 0.4, z + 0.25, 0.4 + hash(i, 461) * 0.6, 0.15, 0.3);
    }
    for (const d of [-1, 1]) crystal(disc, cx + d * (BIG + 1.6), q.y - 6, z + 0.7, 1.7, 71 + d, { em: 0.4, n: 6 });
    flake(word.length, BIG * 0.9, s, (k, x, y, fine, u) =>
      dot(
        fine ? twig[k] : leaf[k],
        x,
        y,
        fine ? (u > 0.75 ? "#ffffff" : PALE[word[k]]) : u < 0.3 || (u * 20) % 3 < 1 ? "#ffffff" : PART[word[k]],
      ),
    );
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (Math.hypot(i, j) < 3.2) dot(eye, i * s, j * s, Math.hypot(i, j) < 1.5 ? "#ffffff" : "#bff4ff", s * 1.04, 0.24); // prettier-ignore
    return { disc, eye, leaf, twig, at: 0 };
  }

  // 遠くの雪山。カメラについてくる
  function peaks(b, x0, x1) {
    for (const [z, step, tall, wide, rock, shade, white] of [
      [-70, 11, 17, 15, "#4a68b8", "#5d7fcc", "#c4d8fa"],
      [-62, 13, 11, 13, "#2f4796", "#3c59ac", "#a4bdf0"],
    ])
      for (let x = x0, i = 0; x < x1; i++) {
        const r = k => hash(i, Math.round(-z), 430 + k),
          h = tall * (0.55 + 0.55 * r(0)),
          w = wide * (0.8 + 0.5 * r(1)),
          n = Math.max(6, Math.round(h / 1.5));
        for (let k = 0; k < n; k++) {
          const u = k / n,
            cap = u > 0.52 + 0.1 * (k % 2),
            ww = w * (1 - u) * (1 + (r(10 + k) - 0.5) * 0.12) + 0.5,
            dx = (r(20 + k) - 0.5) * 0.5;
          b.box(x + dx, -14 + u * h, z, ww, h / n + 0.05, 4, "plain", cap ? white : k % 2 ? shade : rock, { low: 0.96 });
          // 雪の、ふもとへのびるすじ
          if (!cap && u > 0.28)
            for (const d of [-0.28, 0.06, 0.34])
              if (r(30 + k + d * 50) < 0.75 - (0.52 - u) * 2.4)
                b.box(x + dx + d * ww, -14 + u * h, z + 2.05, ww * 0.12, h / n + 0.05, 0.1, "plain", white, { low: 0.96 });
        }
        b.box(x, -74, z, w * 1.5, 60.4, 4, "plain", rock, { low: 1 });
        x += step * (0.7 + 0.6 * r(2));
      }
  }

  /* 面のあちこちに、氷のかざりを置く。w は world.js の道具:
     L 面、at(x) その場所の箱をまとめる所、tops(x) 道の高さ、earth(x, y) 手前まで土があるか、cave(x, y) ほら穴の中か、
     sky(x) 空にうかぶ所か、far(x, z) うしろの丘の高さ、stageX 舞台の左のはし、low いちばん下の高さ */
  const box3 = (b, x, y, z, w, h, d) => b.box(x, y, z, w, h, d, "snow", WHITE, { low: 0.86 });
  function dress({ L, at, tops, earth, cave, sky, far, stageX, low }) {
    const busy = [
        ...L.bells,
        ...L.signs,
        ...L.lights,
        ...L.wards,
        ...L.twins,
        ...L.owls,
        L.start,
        L.goal,
        ...L.helps.flatMap(h => [h, { x: h.tiles[0].x + 1 }]),
      ],
      free = (x, r) => !busy.some(q => Math.abs(q.x - x) < r),
      flat = (x, r) => {
        for (let i = -r; i <= r; i++) if (tops(x + i) !== tops(x)) return false;
        return tops(x) > -90;
      };
    // 道のふちから下がる、つららと、凍った滝
    for (let x = -10; x < L.w + 12; x++) {
      const h = tops(x);
      if (h < -90 || !earth(x, h - 1) || cave(x, h)) continue;
      for (let i = 0; i < 2; i++)
        if (hash(x, i, 440) < 0.42) icicle(at(x), x + 0.2 + i * 0.5, h - 0.18, 3.04, 0.3 + hash(x, i, 441) * 0.55, 0.13, 0.2);
    }
    for (let x = 6; x < stageX - 4;) {
      const w = 2 + Math.floor(hash(x, 442) * 3),
        h = tops(x);
      let ok = h > -90 && !sky(x) && hash(x, 443) < 0.75;
      for (let i = -1; i <= w && ok; i++) {
        ok = tops(x + i) === h;
        for (let k = 1; k <= 7 && ok; k++) ok = earth(x + i, h - k);
      }
      if (ok) {
        fall(at(x), x, w, h, 5 + hash(x, 444) * 5, x);
        x += 15 + Math.floor(hash(x, 445) * 9);
      } else x++;
    }
    // 音をすいこむ雪: 道の両がわに、まるく深くつもる。道のところだけ、ふみかためてある
    for (const { a, b } of L.still)
      for (let x = a; x < b; x++) {
        const h = tops(x);
        if (h < -90 || !earth(x, h - 1)) continue;
        const end = Math.min(1, (x - a + 1) / 3, (b - x) / 3), // 両はしは、低く
          sign = L.helps.some(q => x + 1 > q.tiles[0].x - 0.5 && x < q.tiles[0].x + 2.5);
        for (let i = 0; i < 2; i++) {
          const u = x + 0.25 + i * 0.5,
            r = k => hash(x * 2 + i, k, 490);
          if (!sign) {
            box3(at(x), u, h, -2.1, 0.56, (0.45 + r(1) * 0.5) * end, 1.7);
            box3(at(x), u, h, -2.45, 0.56, (0.85 + r(2) * 0.6) * end, 1);
          }
          box3(at(x), u, h, 2.45, 0.56, (0.14 + r(3) * 0.2) * end, 1.15);
        }
      }
    // 雪の灯ろう
    for (let x = 4; x < stageX - 3; x++) {
      if (!flat(x, 1) || !free(x + 0.5, 2.8) || cave(x, tops(x)) || hash(x, 446) > 0.3 || !earth(x, tops(x) - 1)) continue;
      lantern(at(x), x + 0.5, tops(x));
      x += 13;
    }
    // 道ばたと、うしろの丘の、結晶
    for (let x = 2; x < stageX - 4; x++) {
      const h = tops(x);
      if (hash(x, 447) < 0.12 && flat(x, 1) && free(x + 0.5, 2.4) && !cave(x, h) && earth(x, h - 1))
        crystal(at(x), x + 0.5, h, -2.45, 0.7 + hash(x, 448) * 0.6, x);
      if (hash(x, 449) < 0.06 && !sky(x)) {
        const z = -5 - Math.floor(hash(x, 450) * 5),
          y = far(x, z);
        if (y > -90) crystal(at(x), x + 0.5, y, z + 0.5, 1.1 + hash(x, 451) * 1.1, x + 1000, { em: 0.36, n: 6 });
      }
    }
    // ほら穴: 天井のつららと、うしろの壁ぎわの、大きな結晶
    for (let x = 0; x < L.w; x++)
      for (let y = low; y < low + L.h; y++) {
        if (!cave(x, y)) continue;
        if (!cave(x, y + 1) && L.at(x, y + 1))
          for (let i = 0; i < 3; i++)
            if (hash(x, y * 3 + i, 452) < 0.55)
              icicle(at(x), x + 0.17 + i * 0.33, y + 1, -1.9 + hash(x, i, 453) * 1.1, 0.25 + hash(x, y * 3 + i, 454) * 0.85, 0.15, 0.4);
        if (!cave(x, y - 1) && L.at(x, y - 1) && hash(x, y, 455) < 0.26 && free(x + 0.5, 1.5))
          crystal(at(x), x + 0.5, y, -1.85, 0.8 + hash(x, y, 456) * 1.1, x * 7 + y, { em: 0.7, n: 6 });
      }
  }
  g.SNOW = { tree, crystal, icicle, fall, lantern, flake, window, peaks, dress, GLASSY, CANDLE };
})(globalThis);
