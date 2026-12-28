/* 音のない城だけの、動かない物。部屋ごとの壁(窓・本だな・旗・絵)、じゅうたん、庭とおほり、塔、
   さいごの舞台から見える、いままで歩いてきた世界。
   見た目だけで、当たりの決まりには関係しない。足もとの床は world.js が、しかけの絵は quiet.js が作る */
(function (g) {
  const { hash, WHITE } = g.VOXEL;
  const DEPTH = 1.2, // 壁の厚さ
    Z = -3.65, // 壁のまん中の奥行き
    FACE = Z + DEPTH / 2, // 壁の表
    LEAD = "#4a4468", // 窓のさん
    SOLID = { under: true, back: true };
  // 部屋ごとの壁。paper: 壁紙の色、stone: 石の色、step: 柱から柱までのめやす、bays: 柱の間にならべる物(順にくり返す)、
  // floors: 階ごとの床の高さ(部屋の床から)、zoom: カメラを引く度合い(1より大きいと、広く見せる)
  const ROOMS = {
    hall: { paper: "#8ea6e6", stone: "#f4eef6", step: 6.5, bays: ["window", "banner"], zoom: 1.08 },
    lamp: { paper: "#b69ad8", stone: "#ece4f4", step: 7.3, bays: ["window", "slim"], floors: [0, 8, 16], zoom: 1.3 },
    bells: { paper: "#e0909c", stone: "#fff0e6", step: 7.6, bays: ["banner", "window"], zoom: 1.2 },
    books: { paper: "#d8b080", stone: "#e8d4c0", step: 7.5, bays: ["shelf", "shelf", "window"], floors: [0, 7, 14], zoom: 1.12 },
    garden: { paper: "#a8d8b0", stone: "#fdf6ea", step: 7, bays: ["open"], zoom: 1.12 },
    high: { paper: "#8cc4ec", stone: "#f2f4fc", step: 7.6, bays: ["tall"], floors: [0, 10, 20], zoom: 1.3 },
    paint: { paper: "#b48cc8", stone: "#fbeefa", step: 5.1, bays: ["picture"], zoom: 1.08 },
    cellar: { paper: "#8a86a8", stone: "#a49fc0", step: 6, bays: ["crate", "none"], zoom: 1.08 },
    stairs: { paper: "#e49a94", stone: "#fff2e4", step: 8.3, bays: ["window", "banner"], zoom: 1.2 },
    windows: { paper: "#e6d2a8", stone: "#fffaf0", step: 7.3, bays: ["panel"], zoom: 1.3 },
    last: { paper: "#7c7cc4", stone: "#dcdcf4", step: 7, bays: ["slim", "banner"], zoom: 1.45 },
  };
  const OUT = ["gate", "bridge"]; // 外の区間

  // ---- 壁。holes は、窓のあな { x まん中, w 幅, y 下のはし, h 高さ }。上のはしは、まるい ----
  function pierced(at, x0, x1, y0, y1, holes, layer, color) {
    const o = { low: 1, under: true },
      fill = (a, b, c, d) => {
        if (b - a < 0.01 || d - c < 0.01) return;
        for (let x = a; x < b - 0.001;) {
          const w = Math.min(b - x, 8 - (((x % 8) + 8) % 8)); // かたまりごとに切る
          at(x + 0.01).box(x + w / 2, c, Z, w, d - c, DEPTH, layer, color, o);
          x += w;
        }
      };
    let a = x0;
    for (const x of [...new Set(holes.map(h => h.x))].sort((p, q) => p - q)) {
      const list = holes.filter(h => h.x === x).sort((p, q) => p.y - q.y),
        r = list[0].w / 2;
      fill(a, x - r, y0, y1);
      let y = y0;
      for (const h of list) {
        fill(x - r, x + r, y, h.y);
        y = h.y + h.h;
        for (let i = 0; i < 5; i++) {
          const k = r * Math.sqrt(1 - ((i + 0.4) / 5) ** 2),
            c = y - r + (i * r) / 5;
          fill(x - r, x - k, c, c + r / 5);
          fill(x + k, x + r, c, c + r / 5);
        }
      }
      fill(x - r, x + r, y, y1);
      a = x + r;
    }
    fill(a, x1, y0, y1);
  }
  // 窓のさんと、まわりの石
  function sash(b, h, stone) {
    const { x, y, w } = h,
      top = y + h.h - w / 2;
    b.box(x, y - 0.3, FACE + 0.12, w + 0.9, 0.3, 0.6, "slab", stone, { under: true });
    b.box(x, y - 0.42, FACE + 0.1, w + 0.5, 0.12, 0.4, "gold", WHITE, { under: true });
    for (const d of [-1, 1]) b.box(x + (d * (w + 0.36)) / 2, y, FACE + 0.06, 0.36, h.h - w / 2, 0.24, "slab", stone, { low: 0.92 });
    for (let i = 0; i < 9; i++) {
      const t = ((i + 0.5) / 9) * Math.PI,
        r = w / 2 + 0.18;
      b.box(x + Math.cos(t) * r, top + Math.sin(t) * r - 0.24, FACE + 0.06, 0.46, 0.48, 0.26, "slab", i === 4 ? "#ffd766" : stone, {
        under: true,
        low: 0.94,
      });
    }
    b.box(x, y, Z, 0.12, h.h - 0.05, 0.14, "plain", LEAD, { low: 1 });
    for (let k = y + 1.3; k < top + 0.3; k += 1.3) b.box(x, k, Z, w, 0.1, 0.12, "plain", LEAD, { low: 1, under: true });
  }
  // 音符のついた旗
  function banner(b, x, y, z, w, h, c = WHITE) {
    b.box(x, y + h, z, w + 0.5, 0.16, 0.2, "gold", WHITE, { under: true });
    for (const d of [-1, 1]) b.box(x + (d * (w + 0.5)) / 2, y + h - 0.06, z, 0.26, 0.28, 0.28, "gold", WHITE, { under: true });
    b.box(x, y, z, w, h, 0.1, "curtainK", c, { low: 0.82, under: true });
    for (const d of [-1, 1]) {
      b.box(x + d * w * 0.34, y - 0.4, z, w * 0.32, 0.42, 0.1, "curtainK", c, { low: 0.8, under: true });
      b.box(x + d * w * 0.34, y - 0.5, z, w * 0.32, 0.12, 0.12, "gold", WHITE, { under: true });
    }
    const u = w * 0.11,
      n = (dx, dy, sx, sy) => b.box(x + dx * u, y + h * 0.42 + dy * u, z + 0.08, sx * u, sy * u, 0.06, "gold", "#fff0b0", { ...SOLID, em: 0.12, low: 1 }); // prettier-ignore
    n(-1.4, 0, 2.2, 1.6);
    n(-0.6, 0.8, 0.7, 4.2);
    n(0.3, 4.2, 2.4, 0.9);
  }
  // 本だな。はしごが立てかけてあることもある
  function shelf(b, x, y, w, seed) {
    b.box(x, y, FACE + 0.35, w, 5, 0.7, "booksK", WHITE, { low: 0.86 });
    for (const d of [-1, 1]) b.box(x + (d * w) / 2, y, FACE + 0.4, 0.24, 5.1, 0.84, "wood", "#c89a80", { low: 0.7 });
    b.box(x, y + 5, FACE + 0.42, w + 0.5, 0.26, 0.94, "wood", "#d8a888", { under: true });
    b.box(x, y, FACE + 0.44, w + 0.2, 0.2, 0.9, "wood", "#b88870");
    if (hash(seed, 402) < 0.5) {
      const dx = (hash(seed, 403) - 0.5) * w * 0.6;
      for (const d of [-0.32, 0.32]) b.box(x + dx + d, y, FACE + 0.95, 0.1, 4.7, 0.1, "wood", "#e8c090", { low: 0.8 });
      for (let k = 0.5; k < 4.5; k += 0.6) b.box(x + dx, y + k, FACE + 0.95, 0.6, 0.09, 0.09, "wood", "#f0cc9c", { under: true });
    } else
      for (let i = 0; i < 3; i++)
        // たなの上の、つんだ本
        b.box(
          x + (hash(seed, 404) - 0.5) * 2,
          y + 5.26 + i * 0.2,
          FACE + 0.4,
          0.9 - i * 0.12,
          0.2,
          0.6,
          "plain",
          ["#c8485a", "#4a68b8", "#e0a040"][i],
        );
  }

  // ---- 絵。いままで歩いてきた、7つの世界。(u, v) は、左下から右上へ 0〜1、h は決まった乱数 ----
  const near = (u, v, a, b, r) => Math.hypot((u - a) * 1.4, v - b) < r;
  const SCENES = [
    // はじまりの丘
    (u, v, h) =>
      near(u, v, 0.72, 0.62, 0.13) ? (h > 0.7 ? "#ff8a62" : "#e2504a") : Math.abs(u - 0.72) < 0.025 && v > 0.35 && v < 0.6 ? "#96643c" : v < 0.32 + 0.16 * Math.sin(u * 4 + 0.4) ? (h > 0.85 ? "#ffd440" : "#6cc04f") : v > 0.75 ? "#5cb0f0" : "#a8dcf6", // prettier-ignore
    // 月夜の森
    (u, v, h) =>
      near(u, v, 0.74, 0.74, 0.12) ? "#fff0c0" : v < 0.18 ? "#2a7a78" : v < 0.18 + 0.5 * (1 - Math.abs(((u * 4.5) % 1) - 0.5) * 2) * (0.6 + 0.4 * Math.sin(Math.floor(u * 4.5) * 2)) ? "#2f4a86" : h > 0.94 ? "#ffffff" : "#1f2c74", // prettier-ignore
    // 夜明けの時計塔
    (u, v) =>
      near(u, v, 0.5, 0.62, 0.11) ? (near(u, v, 0.5, 0.62, 0.08) ? "#fff4dc" : "#e0a040") : Math.abs(u - 0.5) < 0.12 && v < 0.78 ? "#7d5d86" : Math.abs(u - 0.5) < (0.98 - v) * 0.7 && v > 0.78 ? "#6d4f9a" : v < 0.2 ? "#a8506e" : v < 0.45 ? "#ffc08c" : v < 0.7 ? "#e4849c" : "#8a58a4", // prettier-ignore
    // 10人の合唱(空の島)
    (u, v) => {
      const d = Math.hypot((u - 0.5) * 1.3, v - 0.1);
      if (v < 0.44 && v > 0.36 && Math.abs(u - 0.4) < 0.24) return "#74d89a";
      if (v <= 0.36 && Math.abs(u - 0.4) < 0.24 - (0.36 - v) * 0.8) return "#efe6f6";
      return d > 0.62 && d < 0.8
        ? ["#ff6464", "#ffdb4e", "#4fd38c", "#5b9dff"][Math.floor((0.8 - d) / 0.046) % 4]
        : v < 0.14
          ? "#ffffff"
          : "#6cc0f4";
    },
    // 夕やけのガラスの街
    (u, v, h) => {
      const i = Math.floor(u * 5),
        top = 0.35 + 0.35 * hash(i, 405);
      if (v < top && Math.abs(((u * 5) % 1) - 0.5) < 0.36)
        return h > 0.78 ? ["#ff4f63", "#2fcf84", "#4b9dff", "#ffd36a"][Math.floor(h * 97) % 4] : "#7a4a72";
      return near(u, v, 0.62, 0.46, 0.17) ? "#ffe08a" : v < 0.5 ? "#ffa468" : v < 0.75 ? "#f0788c" : "#7a4a9e";
    },
    // こだまの谷
    (u, v, h) => {
      const m = 0.2 + 0.42 * (1 - Math.abs(((u * 2.4 + 0.2) % 1) - 0.5) * 2);
      return v < m ? (v > m - 0.16 ? "#ffffff" : "#7f9ad8") : Math.abs(v - 0.74 - 0.07 * Math.sin(u * 7)) < 0.09 ? (h > 0.4 ? "#58f0b0" : "#8ff8d8") : "#15246a"; // prettier-ignore
    },
    // さかさまの湖
    (u, v) => {
      const up = v > 0.5,
        w = Math.abs(v - 0.5);
      if (w < 0.03) return "#ffffff";
      if (w < 0.1 + 0.18 * Math.max(0, Math.sin(u * 7 + 1))) return up ? "#6cc04f" : "#2f6f8a";
      return near(u, 0.5 + w, 0.7, 0.84, 0.08) ? (up ? "#fff0a0" : "#f4f0ff") : up ? "#8fd4f6" : "#2a3f8c";
    },
  ];
  function picture(b, x, y, n) {
    const W = 22,
      H = 16,
      s = 0.17,
      w = W * s,
      h = H * s;
    b.box(x, y - 0.22, FACE + 0.06, w + 0.44, h + 0.44, 0.16, "gold", "#ffe6a8", { under: true, low: 0.86 });
    b.box(x, y - 0.06, FACE + 0.1, w + 0.14, h + 0.12, 0.12, "plain", "#6a4a2c", { low: 1 });
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++)
        g.CITY.shard(
          b,
          x - w / 2 + i * s,
          y + j * s,
          FACE + 0.18,
          s,
          s,
          SCENES[n % 7]((i + 0.5) / W, (j + 0.5) / H, hash(i, j, 406 + n)),
          0.12,
        );
    // 上から照らす、小さなあかり
    b.box(x, y + h + 0.5, FACE + 0.3, 1.1, 0.12, 0.3, "gold", WHITE, { under: true });
    b.box(x, y + h + 0.42, FACE + 0.34, 0.9, 0.08, 0.2, "plain", "#fff0c0", { under: true, em: 0.9 });
  }
  // 地下の、たると木箱
  function crate(b, x, y, seed) {
    const r = k => hash(seed, 410 + k);
    b.box(x - 0.8, y, FACE + 0.8, 1.3, 1.1, 1.1, "wood", "#c8b0b0", { low: 0.7 });
    if (r(0) < 0.6) b.box(x - 0.7, y + 1.1, FACE + 0.75, 0.9, 0.8, 0.8, "wood", "#d8c0b8", { low: 0.75 });
    b.box(x + 0.7, y, FACE + 0.8, 0.95, 1.4, 0.95, "bark", "#d8c0c0", { low: 0.7 });
    for (const k of [0.25, 0.95]) b.box(x + 0.7, y + k, FACE + 0.8, 1.02, 0.12, 1.02, "plain", LEAD, { under: true });
  }

  // ---- 塔。z は奥行き、h は高さ、roof は、とんがり屋根の段の数 ----
  function tower(b, x, z, w, y0, h, roof, seed, flag) {
    const d = w * 0.85,
      top = y0 + h;
    b.box(x, y0, z, w, h, d, "wallK", "#f4f0fa", { low: 0.6 });
    b.box(x, top, z, w + 0.7, 0.5, d + 0.7, "slab", WHITE, { under: true });
    for (let i = 0; i < roof; i++) {
      const k = 1 - i / (roof + 0.5);
      b.box(x, top + 0.5 + i * 0.75, z, (w + 0.9) * k, 0.77, (d + 0.9) * k, "roofK", WHITE, { low: 0.78, under: !i });
    }
    const tip = top + 0.5 + roof * 0.75;
    b.box(x, tip, z, 0.14, 1.8, 0.14, "gold", WHITE, { em: 0.1 });
    if (flag) b.box(x + 0.75, tip + 1, z, 1.4, 0.7, 0.08, "plain", flag, { ...SOLID, low: 0.9 });
    const n = Math.max(1, Math.round(w / 3));
    for (let f = 0, y = top - 3; y > y0 + 5 && f < 5; f++, y -= 3.6)
      for (let k = 0; k < n; k++) {
        const c = x + (k - (n - 1) / 2) * 2,
          on = hash(seed + f, k, 415) < 0.45;
        b.box(c, y, z + d / 2, 0.9, 1.7, 0.14, "plain", LEAD, { low: 1 });
        b.box(c, y + 0.14, z + d / 2 + 0.05, 0.62, 1.4, 0.12, "plain", on ? "#ffe2a0" : "#7f86b8", { low: 1, em: on ? 0.6 : 0.05 });
      }
  }
  // のこぎり形のてっぺんのある、低い壁
  function rampart(at, x0, x1, y0, y1, z) {
    for (let x = x0; x < x1; x += 8) {
      const w = Math.min(8, x1 - x);
      at(x + 0.01).box(x + w / 2, y0, z, w, y1 - y0, 1, "wallK", "#e4def0", { low: 0.6 });
      for (let k = 0.6; k < w; k += 1.6) at(x + 0.01).box(x + k, y1, z, 0.9, 0.7, 1.1, "wallK", "#efeaf8", { low: 0.9 });
    }
  }
  const shrub = (b, x, y, z, s, c = "leafT") => {
    b.box(x, y, z, 0.3 * s, 1.5 * s, 0.3 * s, "bark", WHITE, { low: 0.6 });
    b.box(x, y + 1.1 * s, z, 2 * s, 1.1 * s, 1.8 * s, c, WHITE, { low: 0.7, under: true });
    b.box(x, y + 2.1 * s, z, 1.4 * s, 0.8 * s, 1.3 * s, c, WHITE, { low: 0.8 });
    b.box(x, y + 2.8 * s, z, 0.8 * s, 0.5 * s, 0.7 * s, c, WHITE, { low: 0.9 });
  };

  // 10の窓で開くとびらの、左の上の、まるい窓の場所
  const roses = L =>
    L.helps
      .filter(h => h.by === "post")
      .map(h => ({ x: Math.min(...h.tiles.map(t => t.x)) - 5.2, y: Math.min(...h.tiles.map(t => t.y)) + 6.7 }));

  // L: 面、at(x): その場所の形をためる所、floor(x): 歩く道の高さ、earth(x, y): 地面のマスか、solid(x, y): 何かの床や壁のマスか
  function dress({ L, at, floor, earth, solid }) {
    const segs = L.segs,
      inside = s => !!ROOMS[s.wall],
      reach = s => Math.max(s.base, ...[...Array(s.w).keys()].map(i => floor(s.x + i))); // いちばん高い床
    // 10の窓と、とびらの上のまるい窓。まわりには、柱やかざりを置かない
    const glass = [...L.posts.map(p => ({ x: p.x, r: 2.1 })), ...roses(L).map(p => ({ x: p.x, r: 3.4 }))];
    segs.forEach((s, n) => {
      if (!inside(s)) return;
      const q = ROOMS[s.wall],
        by = [segs[n - 1], s, segs[n + 1]].filter(Boolean),
        y0 = Math.min(...by.map(p => p.base)) - 9,
        y1 = Math.max(...by.map(reach)) + 17,
        count = Math.max(1, Math.round(s.w / q.step)),
        step = s.w / count,
        holes = [],
        after = []; // 壁のあとで置く物
      for (let i = 0; i < count; i++) {
        const c = s.x + (i + 0.5) * step,
          ground = s.wall === "stairs" || s.wall === "windows" || s.wall === "last" ? floor(Math.floor(c)) : s.base;
        for (const [f, up] of (q.floors || [0]).entries()) {
          const y = ground + up,
            b = at(c),
            seed = s.x + i * 7 + f * 31,
            free = (h0, h1) => ![h0, (h0 + h1) / 2, h1].some(h => solid(Math.floor(c), Math.floor(y + h)));
          let kind = q.bays[(i + f) % q.bays.length];
          if (glass.some(p => Math.abs(p.x - c) < p.r + step / 2 - 2)) continue; // 10の窓とは、重ねない
          const open = (w, dy, h) => {
            const hole = { x: c, w, y: y + dy, h };
            holes.push(hole);
            after.push(() => sash(b, hole, q.stone));
          };
          if (kind === "window" && free(3, 6)) open(2.8, 2.6, 5.2);
          else if (kind === "slim" && free(3, 6)) open(1.6, 2.8, 4.6);
          else if (kind === "tall" && free(3, 8)) open(2.4, 1.9, 7.2);
          else if (kind === "open" && !f) {
            const hole = { x: c, w: step - 1.5, y: y + 1.5, h: 6.4 };
            holes.push(hole);
            for (let k = 0; k < 5; k++) after.push(() => b.box(c + (k - 2) * ((step - 1.7) / 5), y + 0.1, FACE + 0.05, 0.34, 1.2, 0.34, "slab", q.stone, { low: 0.7 })); // prettier-ignore
            after.push(() => b.box(c, y + 1.3, FACE + 0.05, step - 1.2, 0.24, 0.6, "slab", q.stone, { under: true }));
          } else if (kind === "banner" && free(3, 7)) after.push(() => banner(b, c, y + 3, FACE + 0.12, 2, 4));
          else if (kind === "shelf" && free(1, 4)) after.push(() => shelf(b, c, y, step - 1.7, seed));
          else if (kind === "picture") after.push(() => picture(b, c, y + 4.6, i));
          else if (kind === "crate" && free(0, 1)) after.push(() => crate(b, c, y, seed));
          else if (kind === "panel")
            after.push(() => {
              for (const [dx, dy, w, h] of [
                [0, 2.2, step - 2, 0.12],
                [0, 7.4, step - 2, 0.12],
                [1 - step / 2, 2.2, 0.12, 5.3],
                [step / 2 - 1, 2.2, 0.12, 5.3],
              ])
                // prettier-ignore
                b.box(c + dx, y + dy, FACE + 0.03, w, h, 0.1, "gold", WHITE, { under: true, low: 0.9 });
            });
        }
      }
      pierced(at, s.x, s.x + s.w, y0, y1, holes, s.wall === "cellar" ? "wallK" : "paperK", q.paper);
      for (const f of after) f();
      // 柱と、腰の高さまでの石
      for (let i = 0; i < count; i++) {
        const x = s.x + i * step,
          b = at(x + 0.01);
        if (glass.some(p => Math.abs(p.x - x) < p.r)) continue;
        b.box(x, y0, FACE + 0.16, 0.9, y1 - y0, 0.44, "wallK", q.stone, { low: 0.8 });
        for (const up of q.floors || [0]) {
          const y = (s.wall === "stairs" ? Math.min(floor(Math.floor(x)), floor(Math.floor(x + step / 2))) : s.base) + up;
          b.box(x, y, FACE + 0.24, 1.3, 0.5, 0.7, "slab", q.stone);
          b.box(x, y + 9.2, FACE + 0.22, 1.3, 0.4, 0.66, "slab", q.stone, { under: true });
          b.box(x, y + 8.98, FACE + 0.2, 1.05, 0.22, 0.56, "gold", WHITE, { under: true });
          // 柱のあかり
          if (s.wall !== "cellar" && !solid(Math.floor(x), Math.floor(y + 4))) {
            b.box(x, y + 3.5, FACE + 0.55, 0.14, 0.5, 0.36, "gold", WHITE, { under: true });
            b.box(x, y + 3.9, FACE + 0.72, 0.5, 0.12, 0.5, "gold", WHITE, { under: true });
            b.box(x, y + 4.02, FACE + 0.72, 0.18, 0.34, 0.18, "plain", "#fffaf0", { low: 0.9 });
            b.box(x, y + 4.36, FACE + 0.72, 0.16, 0.26, 0.16, "plain", "#ffc860", { ...SOLID, em: 1 });
          }
        }
      }
      if (s.wall !== "garden" && s.wall !== "stairs")
        for (let x = s.x; x < s.x + s.w;) {
          const w = Math.min(s.x + s.w - x, 8 - (x % 8)),
            b = at(x + 0.01);
          for (const up of q.floors || [0]) {
            const y = s.base + up;
            b.box(x + w / 2, y, FACE + 0.02, w, 1.3, 0.12, "wallK", q.stone, { low: 0.8 });
            b.box(x + w / 2, y + 1.3, FACE + 0.05, w, 0.14, 0.2, "gold", "#fff0c8", { under: true });
          }
          x += w;
        }
      // 回廊の外の、中庭
      if (s.wall === "garden") {
        for (let x = s.x - 4; x < s.x + s.w + 4; x += 8) {
          at(x).box(x + 4, s.base - 8, -9, 8, 7.6, 9, "side", WHITE, { top: "grass", low: 0.5 });
          at(x).box(x + 4, s.base - 0.4, -12.6, 8, 2.4, 1.4, "leafG", WHITE, { low: 0.7 });
        }
        for (let i = 0; i < 9; i++) shrub(at(s.x + i * 5), s.x + 1 + i * 5 + hash(i, 420) * 2, s.base - 0.5, -7 - hash(i, 421) * 3, 1 + hash(i, 422) * 0.5, ["leafR", "leafT", "leafP", "leafY"][i % 4]); // prettier-ignore
      }
    });

    // ---- じゅうたん。歩く道の、まん中に ----
    const red = ["hall", "bells", "garden", "paint", "stairs", "windows", "last"];
    for (const s of segs) {
      if (!red.includes(s.wall)) continue;
      for (let x = s.x; x < s.x + s.w;) {
        const y = floor(x);
        let e = x + 1;
        while (e < s.x + s.w && e % 8 && floor(e) === y) e++;
        if (y > -90 && earth(x, y - 1)) {
          const b = at(x + 0.01);
          b.box((x + e) / 2, y, -0.1, e - x, 0.05, 2.3, "carpetK", WHITE, { low: 1 });
          for (const z of [-1.3, 1.1]) b.box((x + e) / 2, y, z, e - x, 0.06, 0.12, "gold", WHITE, { low: 1 });
          // 段の前のたれ
          if (floor(x - 1) < y && x > s.x) b.box(x - 0.02, Math.max(floor(x - 1), y - 6), -0.1, 0.06, Math.min(6, y - floor(x - 1)) + 0.05, 2.3, "carpetK", "#e8d0d4", { low: 0.9 }); // prettier-ignore
        }
        x = e;
      }
    }

    // ---- 手前の大きな石の壁に、旗と、小さな窓 ----
    for (const s of segs) {
      if (!inside(s) || s.wall === "cellar") continue;
      for (let x = s.x + 3; x < s.x + s.w - 1; x++) {
        const y = floor(x) > s.base + 5 ? floor(x) : null;
        let top = y;
        if (top === null) for (let k = s.base + 24; k > s.base + 5; k--) if (earth(x, k)) { top = k + 1; break; } // prettier-ignore
        if (!top) continue;
        let ok = true;
        for (let i = -2; i <= 2 && ok; i++) for (let k = 1; k <= 7 && ok; k++) ok = earth(x + i, top - k);
        if (!ok) continue;
        banner(at(x), x + 0.5, top - 5.4, 3.08, 1.9, 3.6, ["#ffffff", "#9fc0ff", "#ffe08a"][x % 3]);
        x += 6;
      }
    }

    // ---- 城の外。庭・おほり・低い壁・塔 ----
    const out = segs.filter(s => OUT.includes(s.wall)),
      a = -24,
      e = out.at(-1).x + out.at(-1).w - 9;
    for (let x = a; x < e;) {
      const land = x < 0 || floor(x) > -90;
      let k = x + 1;
      while (k < e && k % 8 && (k < 0 || floor(k) > -90) === land) k++;
      const b = at(x + 0.01),
        mid = (x + k) / 2;
      if (land) b.box(mid, -9, -6.5, k - x, 8.6, 7, "side", WHITE, { top: "grass", low: 0.4 });
      else b.box(mid, -9, -4, k - x, 3.4, 14, "plain", "#5f9ad8", { em: 0.12, low: 0.9 });
      x = k;
    }
    rampart(at, a, e + 2, -9, 2.4, -10.4);
    for (let x = a + 1, i = 0; x < e - 2; x += 3 + hash(i, 425) * 4, i++) {
      if (x > 0 && [-1, 0, 1].some(d => floor(Math.floor(x + d)) < -90)) continue;
      const k = hash(i, 426);
      shrub(at(x), x, -0.5, -5.6 - hash(i, 427) * 2.6, 0.8 + k * 0.7, ["leafT", "leafR", "leafS", "leafY"][Math.floor(hash(i, 428) * 4)]);
    }
    const hue = g.ISLES.BOW.map(([, c]) => c);
    for (const [i, [x, z, w, h, roof]] of [
      [-14, -13.5, 4, 14, 5],
      [9, -15, 3.4, 17, 6],
      [30, -13.5, 5, 19, 7],
      [46, -17, 3.4, 23, 7],
      [60, -14, 4.4, 18, 6],
      [73, -19, 5.4, 27, 8],
      [84, -14.5, 3.6, 22, 7],
      [96, -9, 6, 24, 8],
      [20, -24, 7, 28, 9],
      [52, -26, 8, 33, 10],
      [90, -25, 9, 38, 11],
      [112, -22, 8, 40, 10],
    ].entries())
      // prettier-ignore
      tower(at(x), x, z, w, -9, h, roof, i * 17, hue[(i * 3) % 10]);
    // 城の入口の門
    {
      const x = e + 0.5,
        b = at(x);
      for (const d of [-3.4, 3.4]) {
        b.box(x + d, -1, FACE + 0.1, 1.6, 15, 1.4, "wallK", "#f8f4fc", { low: 0.8 });
        b.box(x + d, 14, FACE + 0.1, 2.2, 0.5, 2, "slab", WHITE, { under: true });
      }
      pierced(at, x - 3.4, x + 3.4, 3, 14, [{ x, w: 4.6, y: 4, h: 6.6 }], "wallK", "#f0eaf8");
      b.box(x, 11.4, FACE + 0.2, 2, 1.8, 0.2, "gold", WHITE, { under: true, em: 0.1 });
      pierced(at, x + 3.4, out.at(-1).x + out.at(-1).w, -9, 14, [], "wallK", "#f0eaf8");
    }

    // ---- 舞台の、左右の手すり。うしろは、空だけ ----
    const last = segs.at(-1);
    for (let x = last.x; x < last.x + last.w + 20; x += 1.1) {
      const b = at(Math.min(x, L.w + 20));
      b.box(x, last.base, FACE + 0.3, 0.3, 1.1, 0.3, "slab", "#fff8f0", { low: 0.7 });
      b.box(x + 0.55, last.base + 1.1, FACE + 0.3, 1.1, 0.24, 0.6, "slab", WHITE, { under: true });
    }
  }

  // ---- さいごの舞台。赤い幕を左右に大きく開けて、うしろの世界を見せる ----
  function theatre(b, cx, y) {
    g.ISLES.frame(b, cx, y, { trim: "trimK", slab: "slab", high: 1 });
    for (const d of [-1, 1]) {
      // 左右に、たばねた幕
      for (let i = 0; i < 9; i++) {
        const x = cx + d * (g.ISLES.HALL - 0.6 - i * 0.34),
          tie = 2.4 + i * 0.16, // たばねた所の高さ
          k = i / 9;
        b.box(x, y + tie, -2.72 + (i % 2) * 0.16, 0.36, 8.3 - tie - k * k * 1.6 + 0.5, 0.3, "curtainK", "#e8d0d4", { low: 0.7 });
        if (i < 6)
          b.box(cx + d * (g.ISLES.HALL - 0.6 - i * 0.26), y, -2.72 + (i % 2) * 0.16, 0.28, tie + 0.1, 0.3, "curtainK", "#d8bcc4", {
            low: 0.6,
          });
      }
      b.box(cx + d * (g.ISLES.HALL - 1.5), y + 2.5, -2.5, 2.4, 0.34, 0.3, "gold", WHITE, { em: 0.15, under: true });
    }
  }

  // ---- 遠くの景色。カメラについてくる(遠いほど、ゆっくり動いて見える)。goal は、舞台の横の場所が、ここではどこにあたるか ----
  function away(b, x0, goal) {
    const spire = (x, z, w, top, c, c2) => {
      b.box(x, -70, z, w, top + 70, 4, "plain", c, { low: 1 });
      for (let k = 0; k < 5; k++)
        b.box(x, top + k * 1.2, z, (w + 0.8) * (1 - k * 0.19), 1.22, 4 * (1 - k * 0.15), "plain", c2, { low: 0.96 });
      b.box(x, top + 6, z, 0.24, 1.6, 0.24, "plain", "#ffe2a0", { em: 0.3 });
    };
    for (let x = x0, i = 0; x < goal - 34; i++) {
      const r = k => hash(i, 430 + k),
        w = 2.6 + r(0) * 3;
      spire(x, -60 - r(1) * 8, w, -6 + r(2) * r(2) * 15, ["#8f96c0", "#a4a8cc"][i % 2], "#6f86b8");
      x += w * (0.9 + r(3) * 0.9);
    }
    // 舞台のうしろ: いままで歩いてきた世界が、色をとりもどしている
    const p = (dx, y, z, w, h, d, c, o) => b.box(goal + dx, y, z, w, h, d, "plain", c, { low: 0.94, ...o }),
      G = -7; // 遠くの野原の高さ
    p(0, -70, -66, 150, 70 + G, 6, "#8fd08a");
    p(0, G, -67, 150, 1.2, 4, "#a8dca0");
    // 丘
    for (const [d, w, h] of [[0, 17, 2.4], [0, 12, 4], [-0.4, 7, 5.2]]) p(-31 + d, G - 1, -60, w, h + 1, 5, "#74c65c"); // prettier-ignore
    p(-31, G + 5, -58, 0.7, 2.4, 0.7, "#96643c");
    for (const [d, y, w] of [[0, 6.6, 4], [0.2, 8, 2.8], [0, 9.2, 1.6]]) p(-31 + d, G + y, -58, w, 1.5, 3, y > 7 ? "#ff8a62" : "#e2504a"); // prettier-ignore
    // 森
    for (let i = 0; i < 6; i++) {
      const x = -22.5 + i * 2.1,
        t = 4.6 + ((i * 7) % 5) * 0.8;
      for (let k = 0; k < 4; k++) p(x, G + k * t * 0.24, -57 - (i % 2) * 3, 3.2 - k * 0.7, t * 0.3, 2.4, i % 2 ? "#2f8c88" : "#3f62ac");
    }
    // 時計塔
    p(-8.6, G, -60, 3.4, 11.5, 3, "#b86c5c");
    p(-8.6, G + 11.5, -60, 4.2, 0.5, 3.6, "#efd3b6");
    for (let k = 0; k < 5; k++) p(-8.6, G + 12 + k * 0.9, -60, 3.8 - k * 0.75, 0.92, 3 - k * 0.5, "#6d4f9a");
    p(-8.6, G + 7.6, -58.4, 2.4, 2.4, 0.2, "#fff4dc", { em: 0.3 });
    p(-8.6, G + 8.8, -58.2, 0.24, 1, 0.1, "#5a3550");
    p(-8.2, G + 8.7, -58.2, 0.8, 0.24, 0.1, "#5a3550");
    // 空の島
    p(1.5, G + 12.4, -60, 8, 0.8, 4, "#74d89a");
    for (const [y, w] of [[11.2, 6.6], [10, 4.6], [8.8, 2.4]]) p(1.5, G + y, -60, w, 1.3, 3, "#efe6f6"); // prettier-ignore
    for (const d of [-1.8, -0.6, 0.6, 1.8]) p(1.5 + d, G + 13.2, -59, 0.4, 2.4, 0.4, "#ffffff");
    p(1.5, G + 15.6, -59, 5, 0.6, 1.6, "#ffcf4a");
    // ガラスの街
    for (const [i, [d, w, h]] of [
      [9, 2.2, 7],
      [11.4, 2.6, 10],
      [14.2, 2, 6.4],
      [16.2, 2.4, 8.6],
    ].entries()) {
      // prettier-ignore
      p(d, G, -60, w, h, 2.4, i % 2 ? "#9a5a80" : "#8a4f86");
      for (let k = 0; k < 4; k++) p(d, G + h + k * 0.8, -60, (w + 0.5) * (1 - k * 0.25), 0.82, 2.4 * (1 - k * 0.22), "#5c4688");
      for (let y = 1.2; y < h - 1; y += 1.7) p(d, G + y, -58.7, w * 0.5, 1.1, 0.12, ["#ff4f63", "#2fcf84", "#4b9dff", "#ffd36a"][Math.floor(y + i) % 4], { em: 0.4 }); // prettier-ignore
    }
    // 雪の谷
    for (const [d, w, h] of [
      [23, 10, 11],
      [28.5, 8, 8],
      [19.6, 6, 6],
    ])
      // prettier-ignore
      for (let k = 0; k < 6; k++) p(d, G + (k * h) / 6, -62, w * (1 - k * 0.155), h / 6 + 0.1, 4, k > 2 ? "#ffffff" : k > 1 ? "#d4e4ff" : "#8fa8e4");
    // 湖
    p(38, G + 0.4, -58, 17, 0.9, 8, "#6cc4f4", { em: 0.2 });
    for (let i = 0; i < 6; i++) p(32.5 + i * 2.1, G + 0.5, -53.9, 1.2, 0.2, 0.2, "#ffffff", { em: 0.5 });
    for (const d of [32, 36, 42]) p(d, G + 1.3, -60, 3, 1.6, 2, "#6cc04f");
  }
  g.CASTLE = { roses, ROOMS, FACE, OUT, SCENES, dress, away, theatre, banner, tower };
})(globalThis);
