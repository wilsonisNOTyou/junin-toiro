/* 動かない世界(地面・丘・木・草花・舞台)を作る。見た目だけで、当たりの決まりには関係しない。
   道は奥行き -3〜2 の6ブロック。その奥(-4〜)に丘が続く。空の面では、丘のかわりに、島ごとの小さな庭がつく。
   夕やけの街では、丘のかわりに、平らな屋根が段になって下りていく。
   空の面だけの大きな物(遠くの島・雲の海・オルガン・音楽堂)は isles.js、街だけの物(塔・窓・街灯)は city.js、
   雪の谷だけの物(もみの木・結晶・つらら・雪山)は snow.js、城だけの物(部屋の壁・庭・塔)は castle.js */
(function (g) {
  const THREE = g.THREE,
    { PX, hash, rng, Builder, material, WHITE } = g.VOXEL,
    LV = g.LEVEL;
  const { EARTH, STONE, CRACK, STAGE, CAVE } = LV,
    BACK = -21,
    YARD = 6, // 空の島の、道のうしろの庭の奥行き
    CHUNK = 16;
  // 昼・夜・夜明け・空・夕やけ・雪・城の、模様と色。open は、舞台の幕を左右に開けて、うしろの空を見せるか
  const THEME = {
    day: {
      brick: "brick",
      slab: "slab",
      grass: "grass",
      side: "side",
      soil: "soil",
      clay: "clay",
      pebble: "pebble",
      trim: "trim",
      curtain: "curtain",
      stem: "#4f9f43",
      leaf: "#7cc857",
      glow: 0,
      cloud: "#ffffff",
      far: ["#86b7c9", "#9ac6c4"],
      fence: "#fff6e4",
      fossil: "#d9bd90",
      open: false,
    },
    night: {
      brick: "brick",
      slab: "slab",
      grass: "grassN",
      side: "sideN",
      soil: "soilN",
      clay: "clayN",
      pebble: "pebbleN",
      trim: "trimN",
      curtain: "curtainN",
      stem: "#2f8f7c",
      leaf: "#58c79c",
      glow: 0.55,
      cloud: "#6a78c4",
      far: ["#2f4290", "#3a50a0"],
      fence: "#d8ddff",
      fossil: "#b6a8e0",
      open: true,
    },
    dawn: {
      brick: "brickD",
      slab: "slabD",
      grass: "grassD",
      side: "sideD",
      soil: "soilD",
      clay: "clayD",
      pebble: "pebbleD",
      trim: "trimD",
      curtain: "curtainD",
      stem: "#8c8f5a",
      leaf: "#c9b45e",
      glow: 0.3,
      cloud: "#ffc4b4",
      far: ["#8d5f9c", "#a56c9e"],
      fence: "#ffe6d0",
      fossil: "#e0a8a0",
      open: true,
    },
    sky: {
      brick: "brickM",
      slab: "slabM",
      grass: "grassM",
      side: "sideM",
      soil: "soilM",
      clay: "clayM",
      pebble: "pebbleM",
      trim: "trimM",
      stem: "#3f9f72",
      leaf: "#7ed79a",
      glow: 0.16,
      cloud: "#ffffff",
      fence: "#fff3d8",
      open: true,
    },
    dusk: {
      brick: "brickD",
      slab: "slabD",
      grass: "cobE",
      side: "sideE",
      soil: "wallE",
      clay: "wallE",
      pebble: "wallE",
      rock: "vault", // 道の下は、ほら穴ではなく、れんがの地下室
      rockTop: "vaultTop",
      trim: "trimE",
      curtain: "curtainE",
      stem: "#8c8f5a",
      leaf: "#c9b45e",
      glow: 0.3,
      cloud: "#ffb0a0",
      far: ["#8a5590", "#a5628e"],
      fence: "#ffe6d0",
      open: true,
    },
    snow: {
      brick: "brickI",
      slab: "slabI",
      grass: "snow",
      side: "sideI",
      soil: "soilI",
      clay: "clayI",
      pebble: "pebbleI",
      rock: "rockI",
      rockTop: "rockTopI",
      trim: "trimI",
      curtain: "curtainI",
      stem: "#7fb8e8",
      leaf: "#c8ecff",
      glow: 0.4,
      cloud: "#7f9ade",
      fence: "#e8f4ff",
      fossil: "#c8d8ff",
      open: true,
    },
    castle: {
      brick: "wallK",
      slab: "floorK",
      grass: "floorK",
      side: "sideK",
      soil: "wallK",
      clay: "wallK",
      pebble: "wallK",
      trim: "trimK",
      curtain: "curtainK",
      stem: "#4f9f43",
      leaf: "#7cc857",
      glow: 0.1,
      cloud: "#ffffff",
      open: true,
    },
  };
  const SCALE = { 0: "#ff5a5a", 2: "#ff9a3a", 4: "#ffd440", 5: "#62cf78", 7: "#4aa8f0", 9: "#7a78f0", 11: "#d06ae0" }; // ドレミの色

  // song: その面の曲。柵にのせる楽譜に使う
  const cl = (v, a, b) => (v < a ? a : v > b ? b : v),
    mix = (a, b, k) => a + (b - a) * k;
  function build(L, song) {
    const X0 = -24,
      X1 = L.w + 26,
      W = X1 - X0,
      YB = L.y0,
      YH = L.h,
      C = THEME[L.stage.theme],
      heaven = L.stage.theme === "sky", // 何もかもが、空にうかんでいる面
      city = L.stage.theme === "dusk", // 道も、道のうしろも、街の面
      snowy = L.stage.theme === "snow", // 雪と氷の面
      castle = L.stage.theme === "castle", // 部屋から部屋へ進む、城の面。丘のかわりに、壁がある
      stage = L.segs.find(s => s.stage),
      tower = L.segs.find(s => s.tower), // 上へのぼる塔
      inTower = x => !!tower && x >= tower.x && x < tower.x + tower.w,
      gears = [], // まわる歯車の場所(scene.js が置く)
      rays = []; // 街の塔の、窓からさす光 [横, 高さ, 幅, 長さ, 声部](glass.js が置く)
    // 空に浮かぶ島の区間(となりあうものは、つなげる)
    const skies = [];
    for (const s of L.segs)
      if (s.sky) {
        if (skies.length && skies.at(-1)[1] === s.x) skies.at(-1)[1] += s.w;
        else skies.push([s.x, s.x + s.w]);
      }
    // 面の左右のはしは、飾りの丘で続ける
    const tile = (x, y) => {
      if (x >= 0 && x < L.w) return L.at(x, y);
      if (heaven)
        return x < 0
          ? x > -13 && y < Math.min(5, 3 + Math.floor((-x - 1) / 2)) && y > Math.floor(-x / 2) - 6
            ? EARTH
            : 0
          : x < L.w + 11 && y < stage.base && y > stage.base - 7 + Math.floor((x - L.w) / 2)
            ? EARTH
            : 0;
      return x < 0 ? (y < Math.min(6, 3 + Math.floor((-x - 1) / 2)) ? EARTH : 0) : y < stage.base ? EARTH : 0;
    };
    const ground = t => t === EARTH || t === STONE || t === STAGE || t === CRACK;
    const segAt = x => L.segs.find(s => x < s.x + s.w) || L.segs[L.segs.length - 1];
    let stageX = stage.x; // 舞台の床の、左のはし
    while (L.at(stageX, stage.base) !== STAGE) stageX++;
    // 地面の高さ。谷は埋めたものとして数える(surf)。丘はそれをならした高さ(soft)から始まる
    const tops = [],
      surf = [],
      soft = [];
    const ix = x => Math.max(0, Math.min(W - 1, x - X0));
    for (let x = X0; x < X1; x++) {
      let t = -99;
      for (let y = YB + YH; y >= YB; y--)
        if (ground(tile(x, y))) {
          t = y + 1;
          break;
        }
      tops.push(t);
    }
    const win = (a, r, f) =>
      a.map((_, i) => {
        let v = a[i];
        for (let k = -r; k <= r; k++) v = f(v, a[Math.max(0, Math.min(W - 1, i + k))]);
        return v;
      });
    const lows = tops.map((t, i) => {
      for (let y = YB; y < t; y++) if (ground(tile(i + X0, y)) && !ground(tile(i + X0, y + 1))) return y + 1;
      return t;
    }); // いちばん下の床
    surf.push(...win(win(tops, 4, Math.max), 4, Math.min).map((v, i) => (inTower(i + X0) ? tower.base : v))); // 塔の中の足場は、地面に数えない
    const airy = x => Math.max(0, ...skies.map(([a, b]) => Math.min(1, Math.min(x - a + 2, b + 3 - x) / 6))), // 空に浮かぶ島の、まん中ほど 1
      low = surf.map((v, i) => {
        const k = airy(i + X0);
        return v * (1 - k) + -8 * k;
      });
    for (let i = 0; i < W; i++) {
      let s = 0,
        n = 0;
      for (let k = -5; k <= 5; k++) {
        s += low[Math.max(0, Math.min(W - 1, i + k))];
        n++;
      }
      soft.push(s / n);
    }
    const inSky = x => heaven || skies.some(([a, b]) => x >= a + 5 && x < b - 1);
    // 空の面と街の面と雪の面: 歩く高さ(ほら穴や、上にうかぶ足場は、数えない)と、谷の上も線でつないだ道の高さ(雲や、うしろの物を置く目安)
    const walk = [],
      path = [];
    if (heaven || city || snowy || castle) {
      for (let x = X0; x < X1; x++) {
        let v = -99;
        for (let y = YB; y < YB + YH && v < -90; y++)
          if (ground(tile(x, y)) && !ground(tile(x, y + 1)) && tile(x, y + 1) !== CAVE) v = y + 1;
        walk.push(v);
      }
      let a = walk.findIndex(v => v > -90);
      for (let i = 0; i < W; i++) {
        if (walk[i] > -90) a = i;
        let b = i;
        while (b < W - 1 && walk[b] < -90) b++;
        if (walk[b] < -90) b = a;
        path.push(i <= a || b === a ? walk[a] : walk[a] + ((walk[b] - walk[a]) * (i - a)) / (b - a));
      }
      for (let i = 0; i < W; i++) {
        let s = 0;
        for (let k = -6; k <= 6; k++) s += path[ix(X0 + i + k)];
        soft[i] = s / 13;
        if (snowy) soft[i] = mix(soft[i], -8, airy(X0 + i));
      }
    }

    // ---- どこに何のブロックがあるか ----
    // ほら穴の中か。街の地下と、雪の谷のほら穴では、中に置いた物(ガラス・きのこ・とびら・氷)のマスも、中に数える(うしろの壁や、足もとの床が、ぬけないように)
    const hollow = (x, y) => {
      const t = tile(x, y);
      if (t === CAVE || !(city || snowy) || !t || ground(t)) return t === CAVE;
      let a = x,
        b = x;
      while (tile(a - 1, y) === t) a--;
      while (tile(b + 1, y) === t) b++;
      return [tile(a - 1, y), tile(b + 1, y), tile(x, y - 1), tile(x, y + 1)].includes(CAVE);
    };
    const cells = new Uint8Array(W * YH * 6),
      at = (x, y, z) => ((x - X0) * YH + (y - YB)) * 6 + z + 3,
      ROCK = 9;
    for (let x = X0; x < X1; x++)
      for (let y = YB; y < YB + YH; y++) {
        const t = tile(x, y);
        if (hollow(x, y)) {
          cells[at(x, y, -3)] = ROCK;
          continue;
        }
        if (t !== EARTH && t !== STONE && t !== STAGE) continue;
        let d = 0,
          u = 0;
        while (d < 9 && ground(tile(x, y + 1 + d))) d++;
        if (heaven) while (u < 6 && tile(x, y - 1 - u)) u++;
        for (let z = -3; z <= 2; z++) {
          // 空の島は、下ほど細く
          if (
            heaven
              ? d && Math.abs(z + 0.5) > 0.9 + u * 0.55 + hash(x >> 1, y, z) * 1.1
              : inSky(x) && Math.abs(z + 0.5) > 3.2 - d * 0.5 - (d ? hash(x, y, z) * 0.9 : 0)
          )
            continue;
          if (t === EARTH && z === 2 && !d && !hollow(x, y + 1) && hash(x >> 1, y, 5) < 0.28) continue; // 手前のふちを、ところどころ欠けさせる
          cells[at(x, y, z)] = t;
        }
      }
    const wave = (x, z) => Math.sin(x * 0.42 + 1.3) * 1.1 + Math.sin(x * 0.19 - z * 0.33) * 1.4 + Math.cos(z * 0.5) * 0.5;
    const hills = new Int8Array(W * -BACK);
    // 幕の開いた舞台のうしろは、丘を下げて、月や朝日が見えるようにする。塔のうしろにも、丘を出さない
    const wide = L.stage.parting ? 0.8 : 0.62, // 幕を開ける広さ
      open = C.open || L.stage.parting; // エンディングの舞台は、とちゅうで幕が開く(動く幕は ending.js)
    const view = x => (open && (heaven ? Math.abs(x - L.goal.x) < 11 : x > stageX - 4 && x < stageX + 16)) || inTower(x);
    // 街の屋根。5〜6マスずつの家なみが、奥ほど低い。谷のうしろは、ずっと下まであいている
    const plot = (x, z) => {
        const row = Math.floor((-z - 4) / 4.5);
        return [Math.floor((x + row * 2.5) / 5.5), row];
      },
      gap = x => {
        let d = 0;
        while (d < 5 && walk[ix(x - d)] < -90 && walk[ix(x + d)] < -90) d++;
        return d / 5; // 谷のまん中ほど 1
      },
      roofs = (x, z) => {
        const [col, row] = plot(x, z),
          mid = Math.round(col * 5.5 + 2.75 - row * 2.5);
        return Math.round(soft[ix(mid)] - 0.4 - row * 1.4 - hash(col, row, 221) * 2.6 - gap(mid) * 10 - (view(x) ? 7 : 0));
      },
      // 雪の谷: 尾根と谷が、かわるがわる来る。谷の所では、奥へ下がって、遠くの雪山とオーロラが見える。ridge は、尾根のまん中で 1
      ridge = x => {
        const k = cl(0.5 + 0.62 * Math.sin(x * 0.17 + 0.5 * Math.sin(x * 0.043) + 2.2), 0, 1);
        return k * k * (3 - 2 * k);
      },
      vale = (x, z) => {
        const k = ridge(x + z * 0.5);
        return Math.round(soft[ix(x)] - 0.3 + wave(x, z) * 0.3 + (-z - 4) * mix(-0.3, 0.27, k) - (view(x) ? 9 : 0));
      };
    for (let x = X0; x < X1 && !heaven && !castle; x++)
      for (let z = -4; z >= BACK; z--)
        hills[(x - X0) * -BACK - z - 4] = city
          ? roofs(x, z)
          : snowy
            ? vale(x, z)
            : Math.round(soft[ix(x)] + 0.2 + (view(x) ? -9 : (-z - 4) * 0.24) + wave(x, z) * (0.35 - z * 0.05));
    // 空の島の庭。島のはしほど、せまくて、うすい
    const yards = new Int16Array(heaven ? W * YARD * 2 : 0).fill(-99),
      yard = (x, z) => (ix(x) * YARD - z - 4) * 2; // 上の高さと、底の高さの、置き場所
    if (heaven)
      for (let a = 0; a < W; a++) {
        if (walk[a] < -90) continue;
        let b = a;
        while (b < W && walk[b] > -90) b++;
        for (let i = a; i < b; i++) {
          const e = Math.min(i - a, b - 1 - i),
            x = i + X0;
          let s = 0,
            n = 0;
          for (let k = Math.max(a, i - 3); k <= Math.min(b - 1, i + 3); k++, n++) s += walk[k];
          for (let k = 0; k < Math.min(YARD, 1 + e * 0.8 + hash(x >> 1, 171) * 2); k++) {
            const z = -4 - k,
              top = Math.round(s / n + k * 0.2 + wave(x, z) * 0.25 - (view(x) ? 1.4 : 0));
            yards[yard(x, z)] = top;
            yards[yard(x, z) + 1] = top - Math.round(cl(1.4 + Math.min(e, YARD - k) * 0.8 + hash(x >> 1, z, 172) * 1.6, 1, 6));
          }
        }
        a = b;
      }
    const hill = (x, z) => (castle ? -99 : heaven ? (z <= -4 - YARD ? -99 : yards[yard(x, z)]) : hills[ix(x) * -BACK - z - 4]);
    const cell = (x, y, z) => {
      if (x < X0 || x >= X1 || y < YB) return heaven ? 0 : 1;
      if (z > 2 || y >= YB + YH) return 0;
      if (z <= -4 && castle) return 0;
      if (z <= -4) return heaven ? (y < hill(x, z) && y >= yards[yard(x, z) + 1] ? 1 : 0) : z < BACK || y < hill(x, z) ? 1 : 0;
      return cells[at(x, y, z)];
    };

    // ---- 面を作る。すみの暗さ(まわりのブロックの数)を先に計算して焼きこむ ----
    const AO = [0.42, 0.62, 0.82, 1],
      N = { top: [0, 1, 0], under: [0, -1, 0], front: [0, 0, 1], left: [-1, 0, 0], right: [1, 0, 0] };
    const corner = (x, y, z, n, u, v) => {
      const s1 = cell(x + n[0] + u[0], y + n[1] + u[1], z + n[2] + u[2]) ? 1 : 0,
        s2 = cell(x + n[0] + v[0], y + n[1] + v[1], z + n[2] + v[2]) ? 1 : 0,
        c = cell(x + n[0] + u[0] + v[0], y + n[1] + u[1] + v[1], z + n[2] + u[2] + v[2]) ? 1 : 0;
      return AO[s1 && s2 ? 0 : 3 - s1 - s2 - c];
    };
    const F = {
      // 4すみの場所と、そのすみの向き
      top: [
        [
          [0, 1, 1],
          [-1, 0, 0],
          [0, 0, 1],
        ],
        [
          [1, 1, 1],
          [1, 0, 0],
          [0, 0, 1],
        ],
        [
          [1, 1, 0],
          [1, 0, 0],
          [0, 0, -1],
        ],
        [
          [0, 1, 0],
          [-1, 0, 0],
          [0, 0, -1],
        ],
      ],
      under: [
        [
          [0, 0, 0],
          [-1, 0, 0],
          [0, 0, -1],
        ],
        [
          [1, 0, 0],
          [1, 0, 0],
          [0, 0, -1],
        ],
        [
          [1, 0, 1],
          [1, 0, 0],
          [0, 0, 1],
        ],
        [
          [0, 0, 1],
          [-1, 0, 0],
          [0, 0, 1],
        ],
      ],
      front: [
        [
          [0, 0, 1],
          [-1, 0, 0],
          [0, -1, 0],
        ],
        [
          [1, 0, 1],
          [1, 0, 0],
          [0, -1, 0],
        ],
        [
          [1, 1, 1],
          [1, 0, 0],
          [0, 1, 0],
        ],
        [
          [0, 1, 1],
          [-1, 0, 0],
          [0, 1, 0],
        ],
      ],
      left: [
        [
          [0, 0, 0],
          [0, 0, -1],
          [0, -1, 0],
        ],
        [
          [0, 0, 1],
          [0, 0, 1],
          [0, -1, 0],
        ],
        [
          [0, 1, 1],
          [0, 0, 1],
          [0, 1, 0],
        ],
        [
          [0, 1, 0],
          [0, 0, -1],
          [0, 1, 0],
        ],
      ],
      right: [
        [
          [1, 0, 1],
          [0, 0, 1],
          [0, -1, 0],
        ],
        [
          [1, 0, 0],
          [0, 0, -1],
          [0, -1, 0],
        ],
        [
          [1, 1, 0],
          [0, 0, -1],
          [0, 1, 0],
        ],
        [
          [1, 1, 1],
          [0, 0, 1],
          [0, 1, 0],
        ],
      ],
    };
    const put = (b, x, y, z, dir, layer, dim = () => 1) => {
      const n = N[dir],
        q = F[dir];
      b.face(
        q.map(([p]) => [x + p[0], y + p[1], z + p[2]]),
        n,
        layer,
        WHITE,
        q.map(([p, u, v]) => corner(x, y, z, n, u, v) * dim(y + p[1])),
      );
    };
    const dirt = (x, y, z) =>
      hash(x, y, z) < 0.2 ? C.pebble : (y + Math.round(Math.sin(x * 0.21) * 1.4) + 60) % 4 === 0 ? C.clay : C.soil; // 土のしま
    const isCave = hollow,
      ROCKS = C.rock || "rock";
    const chunks = [];
    for (let x = X0; x < X1; x += CHUNK) chunks.push({ x, solid: new Builder(), flora: new Builder() });
    const chunk = x => chunks[cl(Math.floor((x - X0) / CHUNK), 0, chunks.length - 1)];
    const deepest =
      castle &&
      win(
        lows.map(v => (v < -90 ? 99 : v)),
        26,
        Math.min,
      ); // 城では、となりの部屋の床が、ずっと下にある
    for (let x = X0; x < X1; x++) {
      const b = chunk(x).solid,
        floor =
          heaven || city ? YB : Math.max(YB, castle ? deepest[ix(x)] - 8 : Math.min(surf[ix(x)], lows[ix(x)] < -90 ? 99 : lows[ix(x)]) - 8);
      for (let y = floor; y < YB + YH; y++)
        for (let z = -3; z <= 2; z++) {
          const k = cell(x, y, z);
          if (!k) continue;
          // 城では、すぐ上の床からの深さで、少しだけ暗くする
          let roof = 0;
          while (castle && roof < 7 && cell(x, y + 1 + roof, z)) roof++;
          const hall = v => 1 - Math.max(0, y + 1 + roof - v) * 0.05;
          const deep = (X, r, m) =>
              castle
                ? hall
                : heaven
                  ? v => cl(1 - Math.max(0, walk[ix(X)] - v) * 0.05, 0.62, 1)
                  : v => cl(1 - Math.max(0, surf[ix(X)] - v) * r, m, 1),
            open = !cell(x, y + 1, z);
          const wall = cave =>
            k === ROCK || cave ? ROCKS : k === STAGE ? C.trim : k === STONE ? C.brick : open && !isCave(x, y + 1) ? C.side : dirt(x, y, z);
          if (open) {
            const cv = isCave(x, y + 1);
            put(
              b,
              x,
              y,
              z,
              "top",
              cv ? C.rockTop || "rockTop" : k === STAGE ? "stage" : k === STONE ? C.slab : C.grass,
              cv ? undefined : deep(x, 0.06, 0.6),
            );
          }
          if (!cell(x, y, z + 1))
            put(b, x, y, z, "front", wall(false), k === ROCK ? undefined : z === 2 || inSky(x) ? deep(x, 0.07, 0.42) : deep(x, 0.13, 0.16));
          // 横の壁は、となりの地面からの深さで暗くする。街では、谷があいているので、その壁の上から
          if (!cell(x - 1, y, z))
            put(b, x, y, z, "left", wall(isCave(x - 1, y)), isCave(x - 1, y) || inSky(x) ? undefined : deep(city ? x : x - 1, 0.12, 0.2));
          if (!cell(x + 1, y, z))
            put(b, x, y, z, "right", wall(isCave(x + 1, y)), isCave(x + 1, y) || inSky(x) ? undefined : deep(city ? x : x + 1, 0.12, 0.2));
          if (!cell(x, y - 1, z)) put(b, x, y, z, "under", isCave(x, y - 1) ? ROCKS : C.soil);
        }
      if (heaven)
        for (let z = -4; z > -4 - YARD; z--) {
          const h = hill(x, z),
            dim = v => cl(1 - Math.max(0, h - v) * 0.08, 0.55, 1);
          for (let y = yards[yard(x, z) + 1]; y < h; y++) {
            const wall = y === h - 1 ? C.side : dirt(x, y, z);
            if (!cell(x, y + 1, z)) put(b, x, y, z, "top", C.grass);
            if (!cell(x, y, z + 1)) put(b, x, y, z, "front", wall, dim);
            if (!cell(x - 1, y, z)) put(b, x, y, z, "left", wall, dim);
            if (!cell(x + 1, y, z)) put(b, x, y, z, "right", wall, dim);
            if (!cell(x, y - 1, z)) put(b, x, y, z, "under", C.soil);
          }
        }
      for (let z = -4; z >= BACK && !heaven && !castle; z--) {
        const h = hill(x, z),
          dim = deep => v => cl(1 - Math.max(0, h - v) * deep, 0.12, 1),
          tile = city && hash(...plot(x, z), 222) < 0.55, // かわらの屋根
          wall = y => (y === h - 1 && !tile ? C.side : dirt(x, y, z));
        put(b, x, h - 1, z, "top", tile ? "roofE" : C.grass);
        for (let y = h - 1; y >= (z === -4 ? Math.max(YB, surf[ix(x)] - 8) : hill(x, z + 1)); y--)
          if (!cell(x, y, z + 1))
            put(
              b,
              x,
              y,
              z,
              "front",
              wall(y),
              z === -4 && !city ? v => cl(1 - Math.max(0, Math.min(h, surf[ix(x)]) - v) * 0.13, 0.1, 1) : dim(0.1),
            );
        for (let y = h - 1; y >= hill(x - 1, z); y--) put(b, x, y, z, "left", wall(y), dim(0.1));
        for (let y = h - 1; y >= hill(x + 1, z); y--) put(b, x, y, z, "right", wall(y), dim(0.1));
      }
    }

    // ---- 木・岩 ----
    const R = rng(77),
      pick = a => a[Math.floor(R() * a.length)],
      rr = (a, b) => a + (b - a) * R();
    function tree(x, y, z, k, s) {
      if (snowy) return k === "_" ? null : g.SNOW.tree(chunk(x).solid, x, y, z, k, s); // _ は、木のない所
      const b = chunk(x).solid,
        leaf = "leaf" + k,
        box = (dx, dy, dz, w, h, d, l = leaf) =>
          b.box(x + dx * s, y + dy * s, z + dz * s, w * s, h * s, d * s, l, WHITE, { low: l === "bark" ? 0.6 : 0.7, under: true });
      box(0, -0.3, 0, 0.5, 2, 0.5, "bark");
      if (k === "S") {
        for (const [h, w] of [
          [1.0, 2.4],
          [1.75, 1.95],
          [2.5, 1.5],
          [3.2, 1.05],
          [3.85, 0.6],
        ])
          box(0, h, 0, w, 0.62, w);
        box(0, 4.45, 0, 0.26, 0.5, 0.26);
        return;
      }
      // 藤のように、花のふさがたれる木
      if (k === "L")
        for (let i = 0; i < 9; i++) {
          const n = 0.5 + hash(x * 7, i, 175) * 1.1;
          box(-1.35 + i * 0.34, 1.75 - n, i % 2 ? 1.05 : 0.5, 0.2, n, 0.2, i % 3 ? leaf : "leafW");
        }
      box(0, 1.5, 0, 2.5, 1.1, 2.3);
      box(-0.1, 2.5, 0, 1.8, 0.9, 1.7);
      box(0.1, 3.3, 0, 0.95, 0.6, 0.9);
      box(1.2, 1.4, 0.3, 0.7, 0.7, 0.8);
      box(-1.25, 1.9, 0.4, 0.6, 0.6, 0.7);
      box(0.55, 1.2, 0.95, 1.0, 0.7, 0.5);
    }
    // ---- れんがの家(夜明けの街)。窓には、もう明かりがついている ----
    const LIGHT = "#ffd98a";
    function house(x, z, w, h) {
      const b = chunk(x).solid,
        d = 2.6,
        y = Math.min(...[-1, 0, 1].map(k => hill(Math.floor(x + (k * w) / 2.4), Math.floor(z)))) - 0.4,
        top = y + h;
      b.box(x, y, z, w, h, d, "brickD", WHITE, { low: 0.6 });
      b.box(x, y, z, w + 0.2, 0.5, d + 0.2, "slabD", "#c8b0b8", { low: 0.7 });
      // 屋根は、上ほど小さい4だん
      for (let i = 0; i < 4; i++)
        b.box(x, top + i * 0.42, z, w + 0.7, 0.44, (d + 0.9) * (1 - i * 0.24), "roofD", WHITE, { low: 0.72, under: !i });
      b.box(x + w * 0.28, top + 0.4, z - 0.2, 0.5, 1.7, 0.5, "brickD", "#e8c8c0", { low: 0.7 });
      const n = Math.max(1, Math.floor(w / 1.5));
      for (let f = 0; f < Math.floor(h / 1.9); f++)
        for (let i = 0; i < n; i++) {
          const wx = x + (i - (n - 1) / 2) * 1.35,
            wy = y + 1 + f * 1.8,
            on = hash(Math.floor(x), i + f * 5, 201) < 0.6;
          b.box(wx, wy, z + d / 2 + 0.02, 0.74, 1.02, 0.1, "plain", "#5b3a5c", { low: 1 });
          b.box(wx, wy + 0.08, z + d / 2 + 0.06, 0.56, 0.84, 0.08, "plain", on ? LIGHT : "#8a86b8", {
            low: on ? 1 : 0.8,
            em: on ? 0.7 : 0.05,
          });
          b.box(wx, wy + 0.46, z + d / 2 + 0.1, 0.56, 0.07, 0.06, "plain", "#5b3a5c");
          b.box(wx, wy - 0.12, z + d / 2 + 0.08, 0.86, 0.12, 0.22, "slabD");
        }
      for (const dx of [-w / 2, 0, w / 2]) (chunk(x + dx).trees ||= []).push([x + dx, z]);
    }
    if (L.stage.theme === "dawn")
      for (let x = X0 + 4; x < X1 - 4; x += 5) {
        const s = segAt(x),
          town = s === L.segs[0];
        for (const [k, z] of [-6.2, -10.4, -14.6].entries()) {
          if (
            hash(x, k, 202) > (town ? 0.8 : 0.16) ||
            inSky(x) ||
            inSky(x + 3) ||
            inSky(x - 3) ||
            view(x + 4) ||
            view(x - 4) ||
            x > stageX - 6
          )
            continue;
          house(x + hash(x, k, 203) * 1.6, z, 2.8 + Math.floor(hash(x, k, 204) * 3) * 0.7, 2.6 + Math.floor(hash(x, k, 205) * 3) * 1.1);
        }
      }

    if (heaven)
      for (let x = X0 + 2; x < X1 - 2; x++)
        for (const z of [-5.6, -8]) {
          const n = [-1, 0, 1].map(d => hill(x + d, Math.floor(z)));
          if (hash(x, z * 2, 60) > 0.24 || view(x + 2) || view(x - 2) || Math.min(...n) < -90 || Math.max(...n) - Math.min(...n) > 1)
            continue;
          if (chunk(x).trees?.some(([a, c]) => Math.hypot(a - x, (c - z) * 0.8) < 3.3)) continue;
          for (const d of [-3, 0, 3]) (chunk(x + d).trees ||= []).push([x, z]);
          tree(x + 0.5, Math.min(...n), z, pick(segAt(x).trees), rr(0.8, 1.15));
        }
    const wild = !heaven && !city && !castle; // 木と岩のある丘
    for (let x = X0 + 2; x < X1 - 2 && wild; x += 1)
      for (const z of [-5.5, -8, -10.5, -13.5, -17]) {
        const odds = snowy ? (z > -6 ? 0.09 : 0.06 + 0.17 * ridge(x + z * 0.5)) : z > -6 ? 0.2 : 0.26;
        if (hash(x, z * 2, 60) > odds || (x > stageX - 4 && z > -9) || view(x + 2) || view(x - 2)) continue;
        if (inSky(x) && z > -9) continue;
        const tx = x + hash(x, z * 2, 61) * 0.8,
          n = [-1, 0, 1].map(d => hill(Math.floor(tx) + d, Math.floor(z)));
        if (chunk(tx).trees?.some(([a, c]) => Math.hypot(a - tx, (c - z) * 0.8) < 2.9)) continue;
        (chunk(tx).trees ||= []).push([tx, z]);
        tree(tx, Math.min(...n), z, pick(segAt(x).trees), rr(0.95, 1.3) * (z < -12 ? 1.15 : 1));
      }
    for (let i = 0; i < 90 && wild; i++) {
      const x = rr(X0 + 2, X1 - 2),
        z = rr(-9, -4.4),
        s = rr(0.4, 1);
      if (inSky(x) || x > stageX - 4) continue;
      if (view(x)) continue;
      chunk(x).solid.box(x, hill(Math.floor(x), Math.floor(z)) - 0.1, z, s, s * 0.7, s * 0.9, C.brick, WHITE, { top: C.slab });
    }

    // ---- 時計塔。のぼる所のうしろに立つ、大きな壁。左がわは、空があいている ----
    if (tower && !city) {
      const a = tower.x + 8.5,
        e = tower.x + tower.w,
        y = tower.base,
        top = stage.base + 7,
        b = (x, ...r) => chunk(x).solid.box(x, ...r);
      // 壁は、かたまり(chunk)ごとに切っておく
      for (let x = a; x < e;) {
        const w = Math.min(e - x, CHUNK - (((Math.floor(x) - X0) % CHUNK) + (x % 1)));
        b(x + w / 2, y - 6, -3.75, w, top - y + 6, 1.3, "wallD", WHITE, { low: 0.8 });
        x += w;
      }
      for (const [i, x] of [a + 0.6, a + 8.4, a + 16.2, a + 24].entries()) {
        b(x, y - 6, -3.4, 1.2, top - y + 5.4, 1, "brickD", "#c9a8bc", { low: 0.75 });
        b(x, top - 0.7, -3.4, 1.7, 0.6, 1.5, "slabD", "#e0c8d8", { under: true });
        if (i) b(x - 3.9, y - 0.2, -3.2, 6.6, 0.7, 0.5, "slabD", "#b8a0c0");
      }
      // 帯と、明かりのついた細い窓
      for (const h of [y + 9.4, y + 18.4])
        for (let i = 0; i < 4; i++) b(a + 4.4 + i * 7.8, h, -3.1, 6.6, 0.36, 0.3, "slabD", "#c0a4c8", { under: true });
      for (const [dx, h] of [
        [4.5, 3.4],
        [12.3, 3.2],
        [20, 11.6],
        [27.8, 4.2],
        [4.5, 12.4],
        [27.6, 13.4],
        [4.4, 20.6],
      ]) {
        // prettier-ignore
        const x = a + dx;
        b(x, y + h - 0.2, -3.05, 1.6, 0.22, 0.4, "slabD", "#e0c8d8", { under: true });
        b(x, y + h, -3.08, 1.3, 2.5, 0.16, "plain", "#3c2850", { low: 1 });
        b(x, y + h + 0.12, -3.02, 0.96, 2.1, 0.12, "plain", LIGHT, { low: 0.8, em: 0.55 });
        b(x, y + h + 2.2, -3.02, 0.6, 0.24, 0.12, "plain", LIGHT, { em: 0.55 });
        b(x, y + h, -2.96, 0.1, 2.44, 0.1, "plain", "#3c2850");
        b(x, y + h + 1.1, -2.96, 0.96, 0.1, 0.1, "plain", "#3c2850");
      }
      // のこぎり形のてっぺんと、とんがり屋根
      for (let x = a + 0.4; x < e; x += 1.6) b(x, top, -3.6, 0.9, 0.9, 1.5, "brickD", "#c9a8bc", { low: 0.8 });
      const mid = a + 11.5;
      for (let i = 0; i < 9; i++) b(mid, top + i * 0.9, -4.6, 11 - i * 1.2, 0.92, 4.4 - i * 0.44, "roofD", WHITE, { low: 0.72, under: !i });
      b(mid, top + 8.1, -4.6, 0.24, 2, 0.24, "brass");
      b(mid, top + 9.6, -4.6, 0.7, 0.7, 0.7, "gold", WHITE, { under: true, em: 0.2 });
      // 歯車の見えるあな [横, 高さ, 半径, まわる向きと速さ]
      for (const [dx, h, r, v] of [
        [12.4, 9.4, 2, 1],
        [15.6, 7.4, 1.4, -1.43],
        [27.4, 21.4, 1.7, -1],
        [4.6, 17.2, 1.5, 1],
      ])
        // prettier-ignore
        gears.push({ x: a + dx, y: y + h + 3, z: -3, r, v });
    }
    // 夜明けの面では、丘のところどころに、大きな歯車がうまっている
    if (L.stage.theme === "dawn")
      for (let x = 14; x < L.w - 20; x += 3) {
        if (hash(x, 210) > 0.16 || inSky(x) || inTower(x) || inTower(x + 6) || view(x + 4) || view(x - 4)) continue;
        const r = 1.5 + Math.floor(hash(x, 211) * 3) * 0.5,
          h = hill(x, -4);
        if (tops[ix(x)] < -90 || Math.abs(tops[ix(x)] - h) > 2) continue;
        gears.push({ x, y: h + r * 0.35, z: -3.9, r, v: gears.length % 2 ? 1 : -1 });
        x += 14;
      }

    // ---- 暗い森の、上まで続く太い幹 ----
    for (const s of L.segs)
      if (s.dark && !castle)
        for (let x = s.x + 1; x < s.x + s.w - 1; x += 2) {
          if (hash(x, 130) < 0.42) continue;
          const z = -4.6 - hash(x, 131) * 4,
            w = 0.7 + hash(x, 132) * 0.6,
            y = hill(x, Math.floor(z)) - 0.5,
            b = chunk(x).solid;
          b.box(x, y, z, w, 17, w, "bark", "#8a90d8", { low: 0.45 });
          b.box(x, y, z, w + 0.5, 0.8, w + 0.5, "bark", "#8a90d8", { low: 0.45 });
          for (let i = 0; i < 3; i++)
            b.box(x + (hash(x, i, 133) - 0.5) * 2.4, y + 8 + i * 2.2, z + 0.3, 3.4 - i * 0.4, 1.3, 2.4, i % 2 ? "leafN" : "leafV", WHITE, {
              low: 0.55,
              under: true,
            });
        }

    // ---- 五線の柵。ソプラノの歌の楽譜が、順にのっている ----
    const melody = song.part("S");
    let ni = 0;
    const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6],
      posts = [];
    const flat = (x, w) => {
      const h = tops[ix(x)];
      for (let i = 0; i <= w; i++) if (tops[ix(x + i)] !== h || cell(x + i, h, -3) || hill(x + i, -4) > h + 1) return null;
      return h;
    };
    for (let x = 3; x < L.w - 16 && !castle; x++) {
      if (
        (inSky(x) && !heaven) ||
        (x > stageX - 6 && x < stageX + 15) || // 舞台の幕とは重ねない
        L.bells.some(b => Math.abs(b.x - x - 2) < 4) ||
        L.signs.some(b => Math.abs(b.x - x - 2) < 3.2) ||
        L.lights.some(b => Math.abs(b.x - x - 2) < 4)
      )
        continue;
      const h = flat(x, 4);
      if (h === null || hash(x, 70) < 0.25) continue;
      const b = chunk(x).solid,
        z = -2.72;
      for (let i = 0; i < 5; i++) b.box(x + 2, h + 0.55 + i * 0.22, z, 4, 0.06, 0.06, "plain", C.fence, { low: 0.85 });
      for (const px of [x, x + 4]) b.box(px, h, z, 0.1, 1.5, 0.1, "plain", C.fence, { low: 0.6 });
      for (let k = 0; k < 4; k++) {
        const q = melody[ni++ % melody.length],
          deg = Math.floor(q.m / 12) * 7 + STEP[q.m % 12],
          y = h + 0.55 + (deg - 37) * 0.11,
          c = SCALE[q.m % 12] || "#ffd440",
          nx = x + 0.6 + k * 0.95;
        b.box(nx, y - 0.14, z + 0.1, 0.38, 0.28, 0.14, "plain", c, { low: 0.9, em: 0.2 });
        b.box(nx + (deg > 40 ? -0.15 : 0.15), deg > 40 ? y - 0.9 : y, z + 0.1, 0.08, 0.9, 0.08, "plain", c, { low: 0.9, em: 0.2 });
      }
      x += 4;
      posts.push(x);
    }

    // ---- 土の中の、音符の化石 ----
    const FOSSIL = [
      ["...#####", "...#...#", "...#...#", "...#...#", ".###.###", "####.###", ".##..##."],
      ["..##...", "..#.#..", "..#..#.", "..#..#.", "..#.#..", "###....", "###...."],
      ["..#..", ".#.#.", ".#.#.", ".##..", "##...", "#.##.", "#.#.#", ".###.", "..#..", "#.#..", ".#..."],
    ];
    for (let x = 4, k = 0; x < L.w - 8 && !city && !castle; x++) {
      if (inSky(x + 2) || hash(x, 110) > 0.16) continue; // 空の島は、ふちがうすいので、うめない
      const art = FOSSIL[k % 3],
        s = 0.2,
        w = Math.ceil(art[0].length * s),
        h = Math.ceil(art.length * s);
      let y = null;
      for (let t = surf[ix(x)] - 2 - h - Math.floor(hash(x, 111) * 2), n = 0; n < 4 && y === null; n++, t--) {
        let ok = true;
        for (let i = -1; i <= w; i++)
          for (let j = -1; j <= h; j++) if (cell(x + i, t + j, 2) !== EARTH || !cell(x + i, t + j + 1, 2)) ok = false;
        if (ok) y = t;
      }
      if (y === null) continue;
      art.forEach((r, j) =>
        [...r].forEach((c, i) => {
          if (c === "#")
            chunk(x).solid.box(x + (i + 0.5) * s, y + (art.length - 1 - j) * s, 3.02, s, s, 0.1, "plain", C.fossil, {
              low: 0.82,
              under: true,
            });
        }),
      );
      k++;
      x += 9;
    }

    // ---- 街: 道の下の壁の、ステンドグラスの窓と、道ばたの街灯 ----
    if (city) {
      const whole = (x, y, w, h) => {
        for (let i = 0; i < w; i++) for (let j = 0; j <= h; j++) if (cell(x + i, y + j, 2) !== EARTH) return false;
        return true;
      };
      for (let x = 1; x < L.w - 3;) {
        const t = tops[ix(x)],
          tall = t - Math.min(tops[ix(x - 1)], tops[ix(x - 2)]) > 9; // 高い塔のかべには、まるい大きな窓
        if (tall && whole(x, t - 11, 9, 9)) {
          g.CITY.rose(chunk(x + 4).solid, x + 4.5, t - 5.6, 3.02, 3.1, 0.24, x, 0.62);
          x += 9;
        } else if (t > -90 && whole(x, t - 6, 3, 4)) {
          g.CITY.mosaic(chunk(x + 1).solid, x + 1.5, t - 5.1, 3.02, 7, 15, 0.24, x, 0.55);
          x += hash(x, 223) < 0.5 ? 3 : 4;
        } else x++;
      }
      const busy = [...L.bells, ...L.signs, ...L.lights, L.start, L.goal];
      for (let x = 2; x < stageX - 3; x++) {
        const h = tops[ix(x)];
        if (h < -90 || tops[ix(x - 1)] !== h || tops[ix(x + 1)] !== h || busy.some(b => Math.abs(b.x - x - 0.5) < 2.6)) continue;
        if (hash(x, 224) > 0.4) continue;
        g.CITY.lamp(chunk(x).solid, x + 0.5, h);
        x += 11;
      }
      const at = x => chunk(x).solid;
      if (tower) rays.push(...g.CITY.keep(at, tower.x, tower.base, stage.base - tower.base));
      for (const q of L.calls) g.CITY.hall(at, q.x, segAt(q.x).base, q.y + 0.5, g.CITY.BIG);
      // 市場: 声のガラスを日よけにした店と、店から店へわたした明かり
      for (const s of L.segs)
        if (s.market) {
          for (const p of L.panes) if (p.x >= s.x && p.x < s.x + s.w) g.CITY.stall(at(p.x + p.w / 2), p.x, p.y, p.w, s.base, p.x);
          for (let i = 0; i < 4; i++) g.CITY.garland(at(s.x + 5.5 + i * 11), s.x + i * 11, s.x + i * 11 + 11, s.base + 7.6, -2.9, 0.9, i);
          for (let i = 0; i < 5; i++) at(s.x + i * 11).box(s.x + i * 11, s.base, -2.9, 0.24, 7.8, 0.24, "bark", WHITE, { low: 0.7 });
        }
    }

    // ---- 草花。色がもどると、のびて咲く ----
    function plant(x, y, z, colors) {
      const b = chunk(x).flora,
        r = hash(x * 97, z * 89, 3),
        stem = C.stem,
        em = C.glow;
      b.base = [x, y, 0.4];
      if (r < 0.5) {
        const n = 2 + Math.floor(r * 6);
        for (let i = 0; i < n; i++)
          b.box(
            x + (i - n / 2) * PX * 1.4,
            y,
            z + (((i * 7) % 3) - 1) * PX,
            PX,
            PX * (2 + ((i * 5 + Math.floor(r * 40)) % 4)),
            PX,
            "plain",
            i % 2 ? stem : C.leaf,
            { low: 0.8 },
          );
        return;
      }
      const h = PX * Math.floor(4 + hash(x * 31, z * 17) * 5),
        c = colors[Math.floor(hash(x * 53, z * 71) * colors.length)];
      b.box(x, y, z, PX, h, PX, "plain", stem, { low: 0.8 });
      b.box(x + PX, y + PX * 1.5, z, PX * 1.6, PX, PX, "plain", stem);
      if (r < 0.9) {
        b.box(x - PX * 1.5, y + h, z, PX * 1.7, PX * 1.7, PX * 1.5, "plain", c, { low: 0.92, em });
        b.box(x + PX * 1.5, y + h, z, PX * 1.7, PX * 1.7, PX * 1.5, "plain", c, { low: 0.92, em });
        b.box(x, y + h + PX * 1.5, z, PX * 1.7, PX * 1.7, PX * 1.5, "plain", c, { low: 0.92, em });
        b.box(x, y + h - PX * 1.5, z, PX * 1.7, PX * 1.7, PX * 1.5, "plain", c, { low: 0.92, em });
        b.box(x, y + h, z + PX * 0.5, PX * 1.5, PX * 1.5, PX * 1.7, "plain", c === "#ffd440" ? "#ff9a3a" : "#ffe27a", {
          low: 0.95,
          em: 0.1 + em,
        });
      } else {
        b.box(x, y + h, z, PX * 3.2, PX * 3.6, PX * 3, "plain", c, { low: 0.8, em });
        b.box(x, y + h - PX, z, PX * 1.6, PX, PX * 1.6, "plain", c, { low: 0.8, em });
      }
    }
    for (let x = X0; x < X1; x++) {
      const h = tops[ix(x)],
        st = segAt(x).petals,
        t = tile(x, h - 1);
      if (
        h > -90 &&
        t === EARTH &&
        !(castle && !g.CASTLE.OUT.includes(segAt(x).wall)) &&
        !isCave(x, h) &&
        !L.still.some(q => x >= q.a && x < q.b)
      )
        for (let i = 0; i < 9; i++) {
          const z = i < 6 ? rr(-2.9, -1.0) : i < 8 ? rr(1.15, 2.9) : rr(-0.9, 1),
            px = x + R(),
            zi = Math.floor(z);
          if (!cell(x, h - 1, zi) || cell(x, h, zi)) continue;
          if (i === 8) {
            const b = chunk(px).flora;
            b.base = [px, h, 0.4];
            b.box(px, h, z, PX, PX * 2, PX, "plain", C.leaf);
            b.box(px + PX, h, z, PX, PX * 3, PX, "plain", C.stem);
          } else plant(px, h, z, st);
        }
      if (!inSky(x) || heaven)
        for (let i = 0; i < 5; i++) {
          const z = rr(-7.9, -4.05),
            zi = Math.floor(z),
            px = x + R();
          if (hill(x, zi) > -90) plant(px, hill(x, zi), z, st);
        }
    }

    // ---- 雪の谷: つらら・凍った滝・灯ろう・大きな結晶 ----
    if (snowy)
      g.SNOW.dress({
        L,
        at: x => chunk(x).solid,
        tops: x => tops[ix(x)],
        earth: (x, y) => cell(x, y, 2) === EARTH,
        cave: hollow,
        sky: inSky,
        far: (x, z) => hill(ix(x) + X0, z),
        stageX,
        low: YB,
      });

    // ---- 城: 部屋の壁・じゅうたん・庭・塔 ----
    if (castle)
      g.CASTLE.dress({
        L,
        at: x => chunk(x).solid,
        floor: x => walk[ix(x)],
        earth: (x, y) => cell(x, y, 2) === EARTH,
        solid: (x, y) => cell(x, y, 0) > 0,
      });

    // ---- ほら穴の結晶 ----
    const GEMS = snowy ? g.SNOW.GLASSY : ["#ff7ad0", "#6ad8ff", "#ffd86a", "#9a8cff"];
    for (let x = 0; x < L.w; x++)
      for (let y = YB; y < YB + YH; y++)
        if (city) {
          let h = 0;
          if (isCave(x, y) && !isCave(x, y - 1)) while (isCave(x, y + h)) h++;
          if (h) g.CITY.cellar(chunk(x).solid, x, y, h);
        } else if (isCave(x, y) && !isCave(x, y - 1) && hash(x, y, 80) < 0.5) {
          const b = chunk(x).solid,
            c = GEMS[Math.floor(hash(x, y, 81) * 4)],
            n = 2 + Math.floor(hash(x, y, 82) * 3);
          for (let i = 0; i < n; i++) {
            const s = 0.14 + hash(x, i, 83) * 0.16;
            b.box(x + 0.2 + hash(x, i, 84) * 0.7, y, -1.9 + hash(x, i, 85) * 0.35, s, 0.35 + hash(x, i, 86) * 0.9, s, "plain", c, {
              low: 0.55,
              em: 0.85,
            });
          }
        }

    // ほら穴のまわりの土から、のぞく小さな結晶
    for (let x = 2; x < L.w - 2 && !city && !castle; x++)
      for (let y = YB + 3; y < tops[ix(x)] - 2; y++) {
        if (cell(x, y, 2) !== EARTH || hash(x, y, 120) > 0.3) continue;
        let near = false;
        for (const [dx, dy] of [
          [0, 2],
          [0, -2],
          [2, 0],
          [-2, 0],
          [0, 3],
          [0, -3],
        ])
          if (isCave(x + dx, y + dy)) near = true;
        if (!near) continue;
        const c = GEMS[Math.floor(hash(x, y, 121) * 4)];
        for (let i = 0; i < 3; i++) {
          const s = 0.1 + hash(x, y, 122 + i) * 0.14;
          chunk(x).solid.box(x + 0.25 + hash(x, y, 125 + i) * 0.5, y + 0.2 + hash(x, y, 128 + i) * 0.5, 3.02, s, s * 1.5, s, "plain", c, {
            low: 0.7,
            em: 0.5,
            under: true,
          });
        }
      }

    // ---- 舞台 ----
    if (heaven) g.ISLES.hall(chunk(L.goal.x).solid, L.goal.x, stage.base + 1);
    else if (castle) g.CASTLE.theatre(chunk(L.goal.x).solid, L.goal.x, stage.base + 1);
    else {
      const a = stageX,
        e = a + 13,
        y = stage.base + 1,
        b = chunk(a + 6).solid;
      for (let i = 0; i < 28; i++) {
        const x = a + 0.25 + i * 0.5,
          k = Math.abs(i - 13.5) / 13.5;
        if (open && k < wide) continue; // 幕を左右に開けて、月や朝日をうしろに
        b.box(x - 0.25, y, -2.75 + (i % 2) * 0.16 + k * k * 0.5, 0.5, 7.2, 0.3, C.curtain, "#c4bcc8", { low: 0.5 });
      }
      for (let i = 0; i < 14; i++) {
        const x = a + 0.25 + i - 0.25;
        b.box(x + 0.5 - 0.25, y + 6.2 - (i % 2) * 0.22, -2.3, 1, 1.5 + (i % 2) * 0.22, 0.3, C.curtain, WHITE, { low: 0.8 });
        b.box(x + 0.5 - 0.25, y + 6.05 - (i % 2) * 0.22, -2.28, 1, 0.16, 0.34, "gold", WHITE, { low: 0.9, em: 0.1 });
      }
      b.box(a + 6.5, y + 7.6, -2.45, 14.6, 0.5, 0.9, C.trim, WHITE, { low: 0.8 });
      for (const x of [a - 0.6, e + 0.6]) {
        b.box(x, y - 1, -2.3, 0.8, 8.8, 0.8, "gold", WHITE, { low: 0.6 });
        b.box(x, y - 1, -2.3, 1.1, 0.5, 1.1, "slab");
        b.box(x, y + 7.4, -2.3, 1.1, 0.5, 1.1, "slab");
      }
      for (let i = 0; i < 13; i++) b.box(a + 0.5 + i, y, 2.72, 0.3, 0.24, 0.24, "gold", "#fff3c0", { low: 1, em: 0.8 });
      // うしろの列が立つ台
      if (L.stage.riser) {
        b.box(a + 6.5, y, -1.75, 12.4, 1.35, 1.5, C.trim, "#d8d0e0", { top: "stage", low: 0.6 });
        b.box(a + 6.5, y + 1.26, -1.02, 12.5, 0.12, 0.1, "gold", WHITE, { em: 0.1 });
      }
    }

    // ---- 雲と、遠くの山 ----
    const cloud = new Builder(),
      far = new Builder(),
      away = []; // 空の面の、遠くの島
    if (heaven) {
      const at = x => path[ix(Math.round(x))],
        slope = L.segs.find(s => s.organ),
        [a, b] = [slope.x + 10, slope.x + 42];
      away.push(...g.ISLES.islands(X0 - 10, X1 + 30, at, (x, z) => (x > a - 9 && x < b + 9 && z > -26) || (view(x) && z > -30)));
      const organ = new Builder();
      g.ISLES.organ(organ, a, b, slope.base - 3, slope.base + 29);
      away.push(organ);
      g.ISLES.clouds(cloud, X0 - 20, X1 + 30, at);
      g.ISLES.sea(far);
    }
    if (city) {
      const mid = L.goal.x; // 舞台のうしろは、夕日が見えるように、塔を左右にしりぞける
      away.push(
        ...g.CITY.towers(
          X0 - 24,
          X1 + 34,
          x => soft[ix(Math.round(x))],
          (x, z) => Math.abs(x - mid) < 9 - z * 0.25,
        ),
      );
      g.CITY.skyline(far, X0 - 60, X1 + 80, C.far);
    }
    // オーロラの夜は、雲を出さない
    for (let x = X0 - 20; x < X1 + 30 && !heaven && !snowy; x += 7) {
      const k = inSky(x),
        h = soft[ix(x)],
        n = k ? 3 : 1;
      for (let i = 0; i < n; i++) {
        if (hash(x, i, 90) > (i ? 0.75 : 0.8)) continue;
        const s = 0.8 + hash(x, i, 91) * 0.6,
          cx = x + hash(x, i, 92) * 6,
          z = i ? rr(-19, -9) : rr(-36, -29),
          y = i ? rr(-7, 3) : (k ? 5 : h) + rr(5.5, 11);
        for (const [dx, dy, w, hh, d] of [
          [0, 0, 5, 1, 1.8],
          [-0.6, 0.8, 2.8, 1, 1.5],
          [1.3, 0.6, 1.9, 0.9, 1.6],
          [-1.9, 0.35, 1.3, 0.8, 1.6],
        ])
          cloud.box(cx + dx * s, y + dy * s, z + dx * 0.1, w * s, hh * s, d * s, "plain", C.cloud, { low: 0.9, em: 0.1, under: true });
      }
    }
    if (snowy) g.SNOW.peaks(far, X0 - 60, X1 + 80);
    if (castle) g.CASTLE.away(far, X0 - 40, L.goal.x * 0.2);
    for (let x = X0 - 60; x < X1 + 70 && !heaven && !city && !snowy && !castle; x += 9) {
      const h = 7 + hash(x, 95) * 9,
        w = 15 + hash(x, 96) * 10,
        c = C.far[hash(x, 97) < 0.5 ? 0 : 1];
      far.box(x, -70, -67, w * 1.15, 60, 5, "plain", c, { low: 1 });
      for (let i = 0; i < 4; i++)
        far.box(
          x + (hash(x, i, 98) - 0.5) * 3,
          -14 + (i * h) / 4 + h * 0.2,
          -62 - hash(x, 99) * 8,
          w * (1 - i * 0.23),
          h / 4 + 3,
          5,
          "plain",
          c,
          { low: 0.95 },
        );
    }

    // ---- まとめ ----
    const root = new THREE.Group(),
      solidM = material("tile", { life: -1 }),
      floraM = material("tile", { life: -1, grow: true }),
      parts = [];
    for (const c of chunks) {
      const m = new THREE.Mesh(c.solid.geometry(), solidM);
      m.castShadow = m.receiveShadow = true;
      const f = new THREE.Mesh(c.flora.geometry(), floraM);
      f.receiveShadow = true;
      root.add(m, f);
      parts.push({ x: c.x, w: CHUNK, m, f });
    }
    const clouds = new THREE.Mesh(cloud.geometry(), material("tile", { life: -1, fog: false })),
      mount = new THREE.Mesh(far.geometry(), material("tile", { life: -1, fog: false, em: 0.25 }));
    clouds.frustumCulled = mount.frustumCulled = false;
    if (L.stage.parting) clouds.visible = mount.visible = false; // 開いた幕のうしろは、空だけにする
    root.add(clouds, mount, ...away.map(b => new THREE.Mesh(b.geometry(), solidM)));
    // 真下の地面の高さ(影を置くため)
    const floorAt = (type, x, y) => {
      for (let k = Math.round(y) - 1; k > YB; k--) {
        const t = type(Math.floor(x), k);
        if (t && t !== CAVE) return k + 1;
      }
      return null;
    };
    return {
      root,
      parts,
      clouds,
      mount,
      gears,
      rays,
      floorAt,
      tops: x => tops[ix(x)],
      soft: x => soft[ix(Math.round(x))],
      tris: chunks.reduce((s, c) => s + c.solid.idx.length + c.flora.idx.length, 0) / 3,
    };
  }
  g.WORLD = { build };
})(globalThis);
