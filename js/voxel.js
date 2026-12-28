/* ドットの世界の部品。模様、箱、ドット絵を立体にするしくみ、色がもどる境目。
   1ブロック = 16ドット。1ドットの大きさは PX。 */
(function (g) {
  const THREE = g.THREE,
    PX = 1 / 16;
  // 決まった並びの乱数。hash は場所から、rng は順番に出す
  const hash = (a, b = 0, c = 0) => {
    let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1440662683);
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const rng = s => () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;

  // ---- 模様 ----------------------------------------------------------------
  // 64×64ドット(4ブロック分)で上下左右がつながる絵を、計算で描く。x は右、y は上
  const SIZE = 64,
    H = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));
  const mul = (c, k) => c.map(v => Math.max(0, Math.min(255, v * k))),
    mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  const field = (n, seed) => (x, y) => {
    const a = (x * n) / SIZE,
      b = (y * n) / SIZE,
      i = Math.floor(a),
      j = Math.floor(b),
      e = t => t * t * (3 - 2 * t),
      s = e(a - i),
      t = e(b - j);
    const G = (p, q) => hash(((p % n) + n) % n, ((q % n) + n) % n, seed);
    return (G(i, j) * (1 - s) + G(i + 1, j) * s) * (1 - t) + (G(i, j + 1) * (1 - s) + G(i + 1, j + 1) * s) * t;
  };
  // 暗・中・明の3色のまだら
  const mottle = (seed, n, dark, base, light, spark) => {
    const f = field(n, seed),
      [d, b, l, s] = [dark, base, light, spark || light].map(H);
    return (x, y, h) => {
      const q = f(x, y) + 0.4 * (h - 0.5);
      return hash(x, y, seed + 90) > 0.968 ? s : q > 0.72 ? l : q < 0.33 ? d : b;
    };
  };
  const soil = (() => {
    const f = field(19, 5),
      [a, b, c] = ["#8a5a34", "#a8733f", "#c4935a"].map(H);
    return (x, y, h) => {
      const k = h > 0.86 ? c : h < 0.16 ? a : b;
      return f(x, y) > 0.74 ? mix(k, c, 0.5) : k;
    };
  })();
  const grass = mottle(1, 22, "#4f9f43", "#6cc04f", "#93d963", "#d8f08a");
  // ブロックごとに、まん中から外へのびるひび
  const cracks = (() => {
    const s = new Set(),
      R = rng(31);
    for (let by = 0; by < 4; by++)
      for (let bx = 0; bx < 4; bx++)
        for (let k = 0; k < 4; k++) {
          let x = 7 + R() * 2,
            y = 7 + R() * 2,
            a = ((k + R() * 0.7) * Math.PI) / 2;
          for (let i = 0; i < 11; i++) {
            const px = Math.floor(x),
              py = Math.floor(y);
            if (px < 0 || py < 0 || px > 15 || py > 15) break;
            s.add(bx * 16 + px + "," + (by * 16 + py));
            if (i < 3) s.add(bx * 16 + px + 1 + "," + (by * 16 + py));
            a += (R() - 0.5) * 1.5;
            x += Math.cos(a);
            y += Math.sin(a);
          }
        }
    return (x, y) => s.has(((x + 64) % 64) + "," + ((y + 64) % 64));
  })();
  const stones = (() => {
    const R = rng(12),
      a = [];
    for (let i = 0; i < 26; i++) a.push([R() * 64, R() * 64, 1.6 + R() * 2.6, 1.2 + R() * 1.6, R()]);
    return (x, y) => {
      for (const [cx, cy, rx, ry, t] of a) {
        const dx = (((x - cx + 96) % 64) - 32) / rx,
          dy = (((y - cy + 96) % 64) - 32) / ry,
          d = dx * dx + dy * dy;
        if (d < 1) return dy > 0.35 ? 2 : dy < -0.45 ? 0 : 1;
      }
      return -1;
    };
  })();
  const brick = (base, line, h2 = 0.2) => {
    const b = H(base),
      l = H(line);
    return (x, y, h) => {
      const row = y >> 3,
        xx = x + (row % 2) * 8,
        bh = hash((xx >> 4) & 3, row, 3);
      return xx % 16 < 1 || y % 8 < 1 ? l : mul(b, (0.88 + h2 * bh) * (0.96 + 0.08 * h));
    };
  };
  const grassN = mottle(13, 22, "#2a6f6a", "#3c9583", "#66c8a2", "#b4f5d2"),
    grassD = mottle(16, 22, "#a8506e", "#cc6f86", "#ee9c98", "#ffd9b0"),
    dusk = c => mix(mul(c, 0.66), [72, 66, 140], 0.36), // 土を、夜の色に
    dawn = c => mix(mul(c, 0.82), [104, 48, 96], 0.46); // 土を、夜明けの色に
  const turf = (top, line, dirt) => (x, y, h) => {
    const k = 15 - (y & 15),
      fr = 2 + Math.floor(hash(x, 7, 3) * 3),
      s = dirt(x, y, h);
    return k < fr ? top(x, y, h) : k === fr ? H(line) : k === fr + 1 ? mul(s, 0.74) : s;
  };
  const drape = c => (x, y, h) => mul(H(c), [0.62, 0.74, 0.9, 1.04, 1.1, 1, 0.86, 0.72][(x >> 1) & 7] + 0.04 * h);
  const edging = c => (x, y, h) => {
    const k = 15 - (y & 15);
    return k < 3 ? H(k === 2 ? "#c98a2a" : "#ffd766") : mul(H(c), (x % 8 < 1 ? 0.66 : x % 8 < 4 ? 1 : 0.86) + 0.04 * h);
  };
  const pebble = (x, y, h) => {
    const s = stones(x, y);
    return s < 0 ? soil(x, y, h) : mul(H(["#7d6656", "#a08873", "#c0aa92"][s]), 0.96 + 0.08 * h);
  };
  // 空の島の、白い石。うすいすじと、ときどき金のつぶ
  const grassM = mottle(17, 22, "#4db68a", "#74d89a", "#aef0ae", "#f6ffc6"),
    marble = (() => {
      const f = field(9, 51),
        q = field(21, 52),
        [a, b, c, vein, gold] = ["#d6cbe8", "#e7def2", "#f8f3fd", "#c6b8de", "#f4cf70"].map(H);
      return (x, y, h) => {
        const v = Math.abs(f(x, y) - 0.5) < 0.035,
          k = q(x, y) + 0.24 * (h - 0.5);
        return hash(x, y, 53) > 0.988 ? gold : v ? vein : k > 0.62 ? c : k < 0.36 ? a : b;
      };
    })();
  // 夕やけの街の、石だたみと、大きな石を積んだ壁
  const cobble = (() => {
      const f = mottle(61, 15, "#b07a80", "#c98f8c", "#e4ae9c", "#f6cdb0"),
        gap = H("#7d5068");
      return (x, y, h) => {
        const row = y >> 3,
          xx = x + (row % 2) * 5;
        return xx % 10 < 1 || y % 8 < 1 ? gap : mul(f(x, y, h), 0.9 + 0.2 * hash((xx / 10) | 0, row, 62));
      };
    })(),
    block = (c, line, seed) => {
      const b = H(c),
        l = H(line);
      return (x, y, h) => {
        const row = y >> 4,
          xx = x + (row % 2) * 16;
        return xx % 32 < 1 || y % 16 < 1 ? l : mul(b, 0.86 + 0.2 * hash((xx >> 5) & 1, row, seed) + 0.06 * h + (y % 16 > 14 ? 0.1 : 0));
      };
    },
    wallE = block("#a05a5c", "#6a3c50", 71);
  // オーロラの雪の谷の、雪と、凍った土と、氷
  const snow = mottle(63, 22, "#c0d2f4", "#e0ebfd", "#ffffff", "#ffffff"),
    frost = mottle(64, 17, "#4a5a9e", "#5f74b8", "#7f98d6", "#c0d4ff"),
    ice = mottle(65, 13, "#7fc4ee", "#a4dcfa", "#d2f2ff", "#ffffff"),
    // 上に雪をかぶった、もみの葉
    fir = (seed, dark, base, light) => {
      const f = mottle(seed, 28, dark, base, light, "#ffffff");
      return (x, y, h) => (hash(x, y, seed + 7) > 0.93 ? H("#eaf4ff") : f(x, y, h));
    };
  // 音のない城の、みがいた石の床と、大きな石を積んだ壁と、壁紙の音符
  const paving = (() => {
      const f = field(11, 77),
        [a, b, c, line] = ["#b9b6cc", "#d6d2e0", "#eee9ee", "#8f8aa8"].map(H);
      return (x, y, h) => {
        if (x % 16 < 1 || y % 16 < 1) return line;
        const k = f(x, y) + 0.2 * (h - 0.5) + 0.14 * hash(x >> 4, y >> 4, 78);
        return k > 0.7 ? c : k < 0.36 ? a : b;
      };
    })(),
    ashlar = block("#c4bdd2", "#8c84a6", 79),
    NOTE = [
      "................",
      "......####......",
      "......####......",
      "......#..#......",
      "......#..#......",
      "....###.##......",
      "....###.##......",
      ".....#..........",
      "................",
      "................",
      "...........+....",
      "..........+++...",
      ".........+++++..",
      "..........+++...",
      "...........+....",
      "................",
    ];
  const PAT = {
    plain: (x, y, h) => {
      const v = 255 * (0.95 + 0.05 * h);
      return [v, v, v];
    },
    grass,
    side: turf(grass, "#4f9f43", soil),
    soil,
    clay: (x, y, h) => mul(soil(x, y, h), 0.84),
    pebble,
    brick: brick("#b9b3c4", "#8a849a"),
    slab: (x, y, h) => mul(H("#d6d1de"), x % 16 < 1 || y % 16 < 1 ? 0.84 : 0.95 + 0.08 * h),
    leafR: mottle(2, 28, "#b93440", "#e2504a", "#ff8a62"),
    leafY: mottle(3, 28, "#dd9a26", "#f6c23c", "#ffe27a"),
    leafP: mottle(4, 28, "#dc6a9f", "#f58fbd", "#ffc4dd"),
    leafG: mottle(6, 28, "#2f8250", "#48a85a", "#7ccf70"),
    leafS: mottle(7, 28, "#8fa6c8", "#bccbe2", "#eef4fc"),
    leafV: mottle(8, 28, "#54407e", "#765aa6", "#a184cc"),
    wood: (x, y, h) => {
      const row = y >> 3,
        t = hash(row, (x + row * 23) >> 5, 4);
      return mul(
        H("#b9824c"),
        (y % 8 < 1 ? 0.7 : (x + row * 23) % 32 < 1 ? 0.78 : 0.86 + 0.2 * t) * (0.94 + 0.1 * hash(x >> 2, y, 9)) + 0.03 * h,
      );
    },
    bark: (x, y, h) => mul(H("#96643c"), 0.78 + 0.3 * hash(x >> 1, y >> 4, 6) + 0.08 * h),
    crack: (x, y, h) =>
      cracks(x, y) ? H("#4c3830") : cracks(x, y - 1) ? H("#efdcb4") : mul(H("#cfb68c"), x % 16 < 1 || y % 16 < 1 ? 0.8 : 0.93 + 0.1 * h),
    rock: mottle(9, 15, "#564e74", "#6f6791", "#918ab0", "#b9a8e4"),
    rockTop: mottle(10, 20, "#7a739c", "#948db4", "#b4aece", "#e2d8ff"),
    stage: (x, y, h) =>
      mul(
        H("#e0a862"),
        (y % 8 < 1 ? 0.72 : 0.9 + 0.16 * hash(y >> 3, (x + (y >> 3) * 19) >> 5, 8)) * (0.96 + 0.07 * hash(x >> 3, y, 2)) + 0.02 * h,
      ),
    trim: edging("#c8323f"),
    curtain: drape("#d23a4a"),
    gold: (x, y, h) => mul(H("#ffcf4a"), 0.9 + 0.14 * h),
    // ここから、夜の面で使う
    leafT: mottle(11, 28, "#1f6f74", "#319c98", "#6cd6c4"),
    leafN: mottle(12, 28, "#2f3f86", "#4a62b4", "#8aa2ea"),
    grassN,
    sideN: turf(grassN, "#2a6f6a", (x, y, h) => dusk(soil(x, y, h))),
    soilN: (x, y, h) => dusk(soil(x, y, h)),
    clayN: (x, y, h) => mul(dusk(soil(x, y, h)), 0.84),
    pebbleN: (x, y, h) => dusk(pebble(x, y, h)),
    trimN: edging("#4346a8"),
    curtainN: drape("#5d58d0"),
    // 夜明けの面で使う
    leafA: mottle(14, 28, "#d07a34", "#f0a24e", "#ffd084"),
    leafC: mottle(15, 28, "#c04c5c", "#ea7468", "#ffac8c"),
    grassD,
    sideD: turf(grassD, "#a8506e", (x, y, h) => dawn(soil(x, y, h))),
    soilD: (x, y, h) => dawn(soil(x, y, h)),
    clayD: (x, y, h) => mul(dawn(soil(x, y, h)), 0.84),
    pebbleD: (x, y, h) => dawn(pebble(x, y, h)),
    brickD: brick("#c9765c", "#7d4450", 0.26),
    slabD: (x, y, h) => mul(H("#efd3b6"), x % 16 < 1 || y % 16 < 1 ? 0.8 : 0.94 + 0.08 * h),
    // 塔の壁: 大きな石を積んだもの。前の足場が見やすいように、くすんだ色
    wallD: (x, y, h) => {
      const row = y >> 4,
        xx = x + (row % 2) * 16;
      return xx % 32 < 1 || y % 16 < 1
        ? H("#4a3560")
        : mul(H("#7d5d86"), 0.84 + 0.24 * hash((xx >> 5) & 1, row, 21) + 0.06 * h + (y % 16 > 14 ? 0.12 : 0));
    },
    // 屋根がわら
    roofD: (x, y, h) => {
      const row = y >> 2,
        xx = x + (row % 2) * 4;
      return mul(H("#6d4f9a"), (y % 4 < 1 ? 0.66 : xx % 8 < 1 ? 0.78 : 0.92 + 0.16 * hash(xx >> 3, row, 22)) + 0.05 * h);
    },
    trimD: edging("#a8386a"),
    curtainD: drape("#d8486e"),
    // 空の面で使う。白い石と金
    leafW: mottle(24, 28, "#c3bfe6", "#ece8fb", "#ffffff", "#ffe9b8"),
    leafL: mottle(25, 28, "#a48ae0", "#c6adf8", "#ead9ff"),
    grassM,
    sideM: turf(grassM, "#3b9478", marble),
    soilM: marble,
    clayM: (x, y, h) => ((y & 15) === 7 || (y & 15) === 8 ? mul(H("#e9bf62"), 0.9 + 0.14 * h) : mul(marble(x, y, h), 0.93)),
    pebbleM: (x, y, h) => {
      const s = stones(x, y);
      return s < 0 ? marble(x, y, h) : mul(H(["#8d9ed0", "#aebde6", "#d4def6"][s]), 0.96 + 0.08 * h);
    },
    brickM: brick("#ddd5ea", "#a99cc8", 0.14),
    slabM: (x, y, h) => (x % 16 < 1 || y % 16 < 1 ? H("#d9b665") : mul(H("#f6f0fa"), 0.95 + 0.06 * h)),
    trimM: edging("#e9e2f4"),
    // オルガンの管: つやのある、たてのすじ
    pipeG: (x, y, h) =>
      mul(H("#e8b34e"), [0.66, 0.8, 1, 1.24, 1.32, 1.16, 1, 0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7, 0.64, 0.56][x & 15] + 0.04 * h),
    pipeS: (x, y, h) =>
      mul(H("#bcc8ea"), [0.62, 0.76, 0.96, 1.18, 1.26, 1.12, 1, 0.94, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7, 0.62, 0.52][x & 15] + 0.04 * h),
    // しんちゅう: ばねや、時計の足場
    brass: (x, y, h) =>
      mul(H("#d9a24c"), (x % 16 < 1 || y % 16 < 1 ? 0.7 : 0.9 + 0.1 * hash(x >> 1, y >> 3, 23)) + 0.08 * h + ((x + y) % 32 < 3 ? 0.14 : 0)),
    // 夕やけの面で使う。赤い石の街
    cobE: cobble,
    sideE: turf(cobble, "#7d5068", wallE),
    wallE,
    wallF: block("#7a4a72", "#4c2f58", 72), // 塔の壁
    vault: brick("#7f4a63", "#452a48", 0.3), // 地下室の、れんがの壁
    vaultTop: (x, y, h) => {
      const row = y >> 4,
        xx = x + (row % 2) * 7;
      return xx % 21 < 1 || y % 16 < 1 ? H("#6a4660") : mul(H("#b28490"), 0.84 + 0.22 * hash((xx / 21) | 0, row, 73) + 0.07 * h);
    },
    roofE: (x, y, h) => {
      const row = y >> 2,
        xx = x + (row % 2) * 4;
      return mul(H("#54407e"), (y % 4 < 1 ? 0.66 : xx % 8 < 1 ? 0.78 : 0.92 + 0.16 * hash(xx >> 3, row, 22)) + 0.05 * h);
    },
    trimE: edging("#7a3f8f"),
    curtainE: drape("#a24a8c"),
    // オーロラの雪の谷で使う
    snow,
    sideI: turf(snow, "#9cb2e4", frost),
    soilI: frost,
    clayI: (x, y, h) => mul(frost(x, y, h), 0.86),
    pebbleI: (x, y, h) => {
      const s = stones(x, y);
      return s < 0 ? frost(x, y, h) : mul(H(["#6f9fd8", "#94c8f0", "#c4ecff"][s]), 0.96 + 0.08 * h);
    },
    ice,
    brickI: brick("#a8d8f6", "#6fa4d8", 0.16),
    slabI: (x, y, h) => mul(snow(x, y, h), x % 16 < 1 || y % 16 < 1 ? 0.82 : 1),
    rockI: mottle(67, 15, "#2f3c80", "#40529e", "#5a72c0", "#9fc4ff"), // ほら穴の、青いかべ
    rockTopI: mottle(68, 20, "#7fa0dc", "#a4c4f0", "#cfe4ff", "#ffffff"),
    leafI: fir(69, "#1d5a70", "#2a7f8c", "#58b4b4"),
    leafJ: fir(70, "#2a3f7c", "#3f5aa4", "#7a9ade"),
    // 凍った滝: たてのすじのある氷
    fallI: (x, y, h) =>
      mul(H("#a8e0fa"), [0.78, 0.9, 1.04, 1.14, 1.08, 0.94, 0.84, 1][((x + (hash(0, y >> 4, 74) > 0.5 ? 1 : 0)) >> 1) & 7] + 0.07 * h),
    trimI: edging("#3a5fc0"),
    curtainI: drape("#4a6fd8"),
    // 音のない城で使う。石の床・石の壁・壁紙・本だな・じゅうたん・青い屋根
    floorK: paving,
    sideK: (x, y, h) => {
      const k = 15 - (y & 15);
      return k < 2
        ? mul(paving(x, y, h), 1.06)
        : k < 4
          ? H(k === 3 ? "#b98a34" : "#f2c65a")
          : k === 4
            ? mul(ashlar(x, y, h), 0.7)
            : ashlar(x, y, h);
    },
    wallK: ashlar,
    // 色をぬって使う、白っぽい壁紙。音符とひし形が、かわりばんこにならぶ
    paperK: (x, y, h) => {
      const c = NOTE[15 - (y & 15)][(x + ((y >> 4) & 1) * 8) & 15],
        v = 255 * ((c === "#" ? 0.95 : c === "+" ? 0.89 : 0.82) + 0.035 * h);
      return [v, v, v];
    },
    booksK: (x, y, h) => {
      const row = y >> 4,
        k = y & 15;
      if (k < 2) return mul(H("#7c4a34"), k ? 1.1 : 0.72); // たな板
      const i = Math.floor(x / 3.2),
        r = hash(i, row, 75),
        tall = 9 + Math.floor(r * 5);
      if (k - 2 >= tall) return H("#33203a"); // 本の上のすきま
      const c = H(["#c8485a", "#e0a040", "#3f8f7c", "#4a68b8", "#8a5ab0", "#d8cbb8"][Math.floor(hash(i, row, 76) * 6)]);
      return k - 2 === tall - 2 || k === 4 ? mul(H("#f4d890"), 0.96) : mul(c, (x % 3.2 < 1 ? 0.62 : 0.9) + 0.14 * h);
    },
    carpetK: (x, y, h) => {
      const a = x & 15,
        b = y & 15,
        d = Math.abs(a - 7.5) + Math.abs(b - 7.5);
      return d > 5 && d < 7.2 ? mul(H("#f0b85a"), 0.92 + 0.1 * h) : d < 2.2 ? H("#ffdf9a") : mul(H("#b8324e"), 0.9 + 0.12 * h);
    },
    roofK: (x, y, h) => {
      const row = y >> 2,
        xx = x + (row % 2) * 4;
      return mul(H("#3f78a8"), (y % 4 < 1 ? 0.66 : xx % 8 < 1 ? 0.8 : 0.92 + 0.18 * hash(xx >> 3, row, 22)) + 0.05 * h);
    },
    trimK: edging("#2f5f9c"),
    curtainK: drape("#c23a58"),
  };
  const NAMES = Object.keys(PAT),
    LAYER = Object.fromEntries(NAMES.map((n, i) => [n, i]));
  function patternTexture(aniso) {
    const data = new Uint8Array(SIZE * SIZE * 4 * NAMES.length);
    let o = 0;
    NAMES.forEach((n, k) => {
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          const c = PAT[n](x, y, hash(x, y, k + 200));
          data[o++] = c[0];
          data[o++] = c[1];
          data[o++] = c[2];
          data[o++] = 255;
        }
    });
    const t = new THREE.DataArrayTexture(data, SIZE, SIZE, NAMES.length);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = aniso;
    t.needsUpdate = true;
    return t;
  }
  function noiseTexture() {
    const d = new Uint8Array(SIZE * SIZE * 4),
      a = field(7, 41),
      b = field(16, 42);
    for (let y = 0, o = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        d[o++] = hash(x, y, 40) * 255;
        d[o++] = (a(x, y) * 0.65 + b(x, y) * 0.35) * 255;
        d[o++] = hash(x >> 1, y >> 1, 43) * 255;
        d[o++] = 255;
      }
    const t = new THREE.DataTexture(d, SIZE, SIZE);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.needsUpdate = true;
    return t;
  }

  // ---- 色がもどる境目 --------------------------------------------------------
  // 画面の横の位置で、色のある側とない側を分ける。境目はドットごとにちらばらせる
  const U = {
    uTex: { value: null },
    uNoise: { value: null },
    uRes: { value: new THREE.Vector2(1, 1) },
    uFront: { value: -1 }, // 境目の位置(画面の左はし 0 〜 右はし 1)
    uFrontX: { value: -99 }, // 境目の位置(世界の横の座標)。草花がのびるのに使う
    uSat: { value: 1 }, // 色のある側のあざやかさ。声が減ると下がる
    uTime: { value: 0 },
    uDark: { value: 0 }, // 暗い森の暗さ
    uLamp: { value: Array.from({ length: 10 }, () => new THREE.Vector3()) }, // 明かり(世界の横・縦・とどく広さ)
    uMoon: { value: new THREE.Vector4() }, // 月(画面の横・縦・半径。画面の高さが120)と、まわりの明るさ
    uStar: { value: 0 }, // 星の明るさ。0 なら見えない
    uSun: { value: 0 }, // 空のまるい物は、月(0)か太陽(1)か
    uBow: { value: new THREE.Vector4() }, // 虹のまん中(画面の横・縦)と、外がわの半径と、1本の太さ。太さが 0 なら、出さない
    uHue: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, // 虹の10本の、色と光りぐあい
    uAurora: { value: new THREE.Vector4() }, // オーロラ(明るさ・高さ・カメラの横の場所・色のうつり)。明るさが 0 なら、出さない
  };
  const FRONT = `
uniform vec2 uRes; uniform float uFront, uSat; uniform sampler2D uNoise;
float lum(vec3 c) { return dot(c, vec3(.30, .59, .11)); }
vec3 toGrey(vec3 c) { return lum(c) * vec3(.84, .865, .91) + .006; }
// life: 1 = いつも色つき、0 = いつも灰色、-1 = 境目で決まる
vec3 paint(vec3 c, vec2 cell, float life) {
  vec4 nz = textureLod(uNoise, (floor(cell) + .5) / 64., 0.);
  if (life > -.5) return life >= 1. ? c : nz.r * .7 + nz.g * .3 < life ? c : toGrey(c);
  float d = uFront - gl_FragCoord.x / uRes.x; if (d < .13) d += (nz.g - .5) * .15 + (nz.r - .5) * .07;
  if (d < 0.) return toGrey(c);
  return mix(vec3(lum(c)), c, uSat) + smoothstep(.045, 0., d) * vec3(.24, .19, .07);
}
uniform float uDark; uniform vec3 uLamp[10];
// 暗い森では、明かりのまわりだけが見える。自分で光るもの(em)は、暗くならない
float gloom(vec2 w, vec2 cell, float em) {
  if (uDark < .01) return 1.;
  float k = 0.; for (int i = 0; i < 10; i++) if (uLamp[i].z > 0.) k = max(k, 1. - smoothstep(uLamp[i].z * .5, uLamp[i].z, distance(w, uLamp[i].xy)));
  k = floor(k * 6. + textureLod(uNoise, (floor(cell) + .5) / 64., 0.).r * .8) / 6.;
  return mix(1., max(.1 + .9 * min(1., k), min(1., em * 1.2)), uDark);
}`;
  const PARS = `varying vec2 vCell, vWorld; varying vec3 vTint; varying float vEm; uniform float uLife;`;
  const DECODE = `vec3 unsrgb(vec3 c) { return c * (c * (c * .305306 + .682171) + .012523); }`;
  // 三次元の画面の部品(three.js)の材質に、模様と境目を足す。kind: tile = 箱の世界、dots = ドット絵の立体
  function material(
    kind,
    {
      life = 1,
      em = 0,
      side = THREE.FrontSide,
      transparent = false,
      opacity = 1,
      depthWrite = true,
      fog = true,
      grow = false,
      flicker = false,
    } = {},
  ) {
    const m = new THREE.MeshLambertMaterial({ side, transparent, opacity, depthWrite, fog });
    m.shadowSide = side === THREE.FrontSide ? THREE.FrontSide : THREE.DoubleSide;
    m.userData.life = { value: life };
    m.userData.em = { value: em };
    const tile = kind === "tile";
    m.customProgramCacheKey = () => kind + grow + flicker;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { uLife: m.userData.life, uEm: m.userData.em });
      s.vertexShader = s.vertexShader
        .replace(
          "#include <common>",
          `#include <common>
${PARS} ${DECODE} attribute vec4 tint; attribute vec4 aux; uniform float uEm, uFrontX, uTime; ${tile ? "attribute vec3 uvl; varying vec3 vUvl;" : ""}`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
vTint = unsrgb(tint.rgb) * tint.a;
${tile ? "vUvl = uvl; vCell = uvl.xy * 64.; vEm = uEm + aux.w;" : "vCell = position.xy * 16. - normal.xy * .5; vEm = uEm;"}
${
  grow
    ? `{ float a = (uFrontX - aux.x) * .75, k = a <= 0. ? 0. : 1. - exp(-a * 3.2) * cos(a * 7.); k = mix(aux.z, 1., k);
  transformed.y = aux.y + (transformed.y - aux.y) * k; transformed.x = aux.x + (transformed.x - aux.x) * mix(1., k, .5); transformed.x += sin(uTime * 1.7 + aux.x * 1.3) * (transformed.y - aux.y) * .05; }`
    : ""
}
{ vec4 w = vec4(transformed, 1.);
#ifdef USE_INSTANCING
  w = instanceMatrix * w;
#endif
  vWorld = (modelMatrix * w).xy; }`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
${PARS} ${FRONT} ${tile ? "uniform sampler2DArray uTex; varying vec3 vUvl;" : ""} uniform float uTime;`,
        )
        .replace(
          "#include <color_fragment>",
          `
${
  tile
    ? `{ vec2 px = vUvl.xy * 64., gx = dFdx(vUvl.xy), gy = dFdy(vUvl.xy), w = max((abs(gx) + abs(gy)) * 64., vec2(1e-4)), seam = floor(px + .5);
  px = seam + clamp((px - seam) / w, -.5, .5); diffuseColor.rgb *= textureGrad(uTex, vec3(px / 64., floor(vUvl.z + .5)), gx, gy).rgb; }`
    : ""
}
${flicker ? `{ vec4 q = textureLod(uNoise, (floor(vCell * .5) + floor(uTime * 9.) * vec2(7., 3.) + .5) / 64., 0.); diffuseColor.rgb *= q.r > .86 ? 3.4 : q.r < .3 ? .55 : 1.; }` : ""}
diffuseColor.rgb *= vTint;
#include <color_fragment>`,
        )
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += diffuseColor.rgb * vEm;")
        .replace("#include <dithering_fragment>", `gl_FragColor.rgb = paint(gl_FragColor.rgb * gloom(vWorld, vCell, vEm), vCell, uLife);`);
    };
    return m;
  }
  // 空: 下から上へ5色。ドットの帯で描く
  function skyMesh() {
    const sky = { value: Array.from({ length: 5 }, () => new THREE.Color()) };
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        uniforms: { ...U, uSky: sky },
        depthTest: false,
        depthWrite: false,
        vertexShader: "varying vec2 vP; void main() { vP = position.xy * .5 + .5; gl_Position = vec4(position.xy, 1., 1.); }",
        fragmentShader: `varying vec2 vP; uniform vec3 uSky[5]; uniform vec4 uMoon, uBow, uAurora, uHue[10]; uniform float uStar, uSun, uTime; ${FRONT}
// オーロラ。空のドットにそろえて、たてのすじで描いた光のカーテンを、3枚かさねる。下のふちは明るく、上へうすれていく
vec3 aurora(vec2 cell, float n) { float x = cell.x / 120. + uAurora.z, y = cell.y / 120., t = uTime * .06; vec3 c = vec3(0.);
  for (int i = 0; i < 3; i++) { float f = float(i),
      b = uAurora.y + f * .11 + .075 * sin(x * 3.1 + f * 2.3 + .4 + t * (1. + f * .4)) + .03 * sin(x * 7.7 + f * 4. - t * 1.7), d = y - b,
      a = d < 0. ? exp(d * 42.) : exp(-d * (5.2 + 1.8 * sin(x * 11. + f + t * 2.))),
      ray = .55 + .3 * sin(x * 62. + sin(x * 9. + f + t * 3.) * 5.) + .15 * sin(x * 131. + f * 3. - t * 9.);
    c += mix(mix(vec3(.16, 1., .62), vec3(.2, .8, 1.), f * .4), vec3(.72, .3, 1.), clamp(d * 4.2 + uAurora.w, 0., 1.)) * a * ray * (.95 - f * .22); }
  return floor(c * 7. + n * .9) / 7. * uAurora.x; }
void main() { vec2 cell = floor(gl_FragCoord.xy / uRes.y * 120.); vec4 nz = textureLod(uNoise, (cell + .5) / 64., 0.); float y = clamp((cell.y + (nz.r - .5) * 5.) / 120., 0., .999) * 4.; int i = int(y);
  vec3 c = mix(uSky[i], uSky[i + 1], floor(fract(y) * 9.) / 8.);
  if (uStar > 0.) {
    vec4 s = textureLod(uNoise, (cell.yx + floor(cell / 64.) * vec2(23., 41.) + .5) / 64., 0.);
    c += step(.984, s.r) * smoothstep(38., 80., cell.y) * (.45 + .4 * sin(uTime * (.8 + 2.4 * s.b) + s.b * 40.)) * vec3(.8, .86, 1.) * uStar;
  }
  if (uMoon.z > 0.) {
    vec2 p = cell + .5 - uMoon.xy; float d = length(p), r = max(uMoon.z, .001);
    float glow = floor(exp(-(d - r) / (6. + r * .6)) * 9. + nz.r) / 9.;
    if (uSun > .5) { // 朝日。ゆっくりまわる光のすじ
      float ray = step(.5, fract(atan(p.y, p.x) * 14. / 6.2832 + uTime * .015)) * floor(exp(-(d - r) / (r * 1.5)) * 5. + nz.g) / 5.;
      if (d < r) c = mix(vec3(1., .96, .7), vec3(1., .72, .36), floor(d / r * 5.) / 5.);
      else c += (vec3(.6, .4, .2) * glow + vec3(.2, .15, .06) * ray) * uMoon.w;
    } else if (d < r) { float m = textureLod(uNoise, (floor(p / r * 11.) * 1.0 + 30.5) / 64., 0.).g, e = 1. - smoothstep(r * .55, r, length(p - vec2(-.25, .3) * r));
      c = mix(vec3(1., .82, .55), vec3(1., .96, .8), .45 + .55 * e) * (m > .56 ? .9 : 1.); }
    else c += vec3(.62, .56, .5) * glow * uMoon.w;
  }
  if (uAurora.x > 0.) c += aurora(cell, nz.r);
  if (uBow.w > 0.) { // 虹。両はしは、かすんで消える
    float q = (uBow.z - length(cell + .5 - uBow.xy) + (nz.g - .5) * .5) / uBow.w;
    if (q >= 0. && q < 10.) { vec4 h = uHue[int(q)]; c = mix(c, h.rgb, h.a * floor(smoothstep(-6., 46., cell.y - uBow.y) * 5. + nz.r) / 5.); }
  }
  gl_FragColor = vec4(paint(c * mix(1., .16, uDark), cell, -1.), 1.); }`,
      }),
    );
    m.frustumCulled = false;
    m.renderOrder = -10;
    m.userData.sky = sky.value;
    return m;
  }

  // ---- 箱をまとめて1つの形にする ------------------------------------------------
  class Builder {
    constructor() {
      this.pos = [];
      this.nor = [];
      this.uvl = [];
      this.tint = [];
      this.aux = [];
      this.idx = [];
      this.n = 0;
      this.base = [0, 0, 0];
      this.em = 0;
    }
    // P: 4すみ(まわる順)。shade: 4すみの明るさ。模様は世界の座標にはりつける
    face(P, n, layer, color, shade) {
      const c = typeof color === "string" ? H(color) : color,
        l = typeof layer === "string" ? LAYER[layer] : layer,
        i = this.n;
      this.n += 4;
      for (let k = 0; k < 4; k++) {
        const [x, y, z] = P[k];
        this.pos.push(x, y, z);
        this.nor.push(n[0], n[1], n[2]);
        if (n[1]) this.uvl.push(x / 4, z / 4, l);
        else if (n[0]) this.uvl.push(z / 4, y / 4, l);
        else this.uvl.push(x / 4, y / 4, l);
        this.tint.push(c[0], c[1], c[2], Math.round(255 * Math.min(1, shade[k])));
        this.aux.push(this.base[0], this.base[1], this.base[2], this.em);
      }
      if (shade[0] + shade[2] >= shade[1] + shade[3]) this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      else this.idx.push(i + 1, i + 2, i + 3, i + 1, i + 3, i);
    }
    // x, z は箱のまん中、y は箱の底。下のほうを少し暗くして、重なりを見せる
    box(x, y, z, sx, sy, sz, layer, color = WHITE, { top = layer, low = 0.74, em = 0, under = false, back = false } = {}) {
      const a = x - sx / 2,
        b = x + sx / 2,
        c = y,
        d = y + sy,
        e = z - sz / 2,
        f = z + sz / 2;
      this.em = em;
      this.face(
        [
          [a, c, f],
          [b, c, f],
          [b, d, f],
          [a, d, f],
        ],
        [0, 0, 1],
        layer,
        color,
        [low, low, 1, 1],
      );
      this.face(
        [
          [b, c, f],
          [b, c, e],
          [b, d, e],
          [b, d, f],
        ],
        [1, 0, 0],
        layer,
        color,
        [low, low, 1, 1],
      );
      this.face(
        [
          [a, c, e],
          [a, c, f],
          [a, d, f],
          [a, d, e],
        ],
        [-1, 0, 0],
        layer,
        color,
        [low, low, 1, 1],
      );
      this.face(
        [
          [a, d, f],
          [b, d, f],
          [b, d, e],
          [a, d, e],
        ],
        [0, 1, 0],
        top,
        color,
        [1, 1, 1, 1],
      );
      if (under)
        this.face(
          [
            [a, c, e],
            [b, c, e],
            [b, c, f],
            [a, c, f],
          ],
          [0, -1, 0],
          layer,
          color,
          [low, low, low, low],
        );
      if (back)
        this.face(
          [
            [b, c, e],
            [a, c, e],
            [a, d, e],
            [b, d, e],
          ],
          [0, 0, -1],
          layer,
          color,
          [low, low, 1, 1],
        );
      this.em = 0;
      return this;
    }
    geometry() {
      const q = new THREE.BufferGeometry(),
        F = (n, a, s) => q.setAttribute(n, new THREE.Float32BufferAttribute(a, s));
      F("position", this.pos, 3);
      F("normal", this.nor, 3);
      F("uvl", this.uvl, 3);
      F("aux", this.aux, 4);
      q.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(this.tint), 4, true));
      q.setIndex(this.idx);
      return q;
    }
  }
  const WHITE = [255, 255, 255];

  // ---- ドット絵 → ふっくらした立体 -------------------------------------------------
  // rows: "." が空白の文字の絵。輪郭ほど薄く、内側ほど厚い。原点は横のまん中・いちばん下のドットの底
  const HALF = [0, 1.5, 2.4, 3.1, 3.6, 4];
  function dotGeometry(rows, palette, half = HALF) {
    const h = rows.length,
      w = Math.max(...rows.map(r => r.length)),
      at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? "." : rows[y][x] || ".");
    const L = rows.map(() => Array(w).fill(0));
    let left = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) !== ".") left++;
    for (let lv = 1; left > 0; lv++) {
      const hit = [],
        open = (a, b) => at(a, b) === "." || (L[b][a] && L[b][a] < lv);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (at(x, y) !== "." && !L[y][x] && (open(x + 1, y) || open(x - 1, y) || open(x, y + 1) || open(x, y - 1))) hit.push([x, y]);
      for (const [x, y] of hit) {
        L[y][x] = lv;
        left--;
      }
    }
    const T = (x, y) => (at(x, y) === "." ? 0 : half[Math.min(L[y][x], half.length - 1)]),
      foot = h - 1 - rows.reduce((m, r, i) => (/[^.]/.test(r) ? i : m), 0);
    const pos = [],
      nor = [],
      tint = [],
      idx = [],
      quad = (P, n, c, s) => {
        const i = pos.length / 3;
        P.forEach((p, k) => {
          pos.push(p[0] * PX, p[1] * PX, p[2] * PX);
          nor.push(...n);
          tint.push(c[0], c[1], c[2], 255 * s[k]);
        });
        idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
      };
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (at(x, y) === ".") continue;
        const c = H(palette[at(x, y)]),
          D = T(x, y),
          X = x - w / 2,
          Y = h - 1 - y - foot,
          one = [1, 1, 1, 1];
        quad(
          [
            [X, Y, D],
            [X + 1, Y, D],
            [X + 1, Y + 1, D],
            [X, Y + 1, D],
          ],
          [0, 0, 1],
          c,
          one,
        );
        quad(
          [
            [X + 1, Y, -D],
            [X, Y, -D],
            [X, Y + 1, -D],
            [X + 1, Y + 1, -D],
          ],
          [0, 0, -1],
          c,
          one,
        );
        const side = (nx, ny, p, q, n) => {
          const o = T(nx, ny);
          if (o < D)
            for (const [z0, z1] of o
              ? [
                  [o, D],
                  [-D, -o],
                ]
              : [[-D, D]])
              quad(
                [
                  [...p, z1],
                  [...q, z1],
                  [...q, z0],
                  [...p, z0],
                ],
                n,
                c,
                o && z0 > 0 ? [1, 1, 0.74, 0.74] : one,
              );
        };
        side(x + 1, y, [X + 1, Y + 1], [X + 1, Y], [1, 0, 0]);
        side(x - 1, y, [X, Y], [X, Y + 1], [-1, 0, 0]);
        side(x, y - 1, [X, Y + 1], [X + 1, Y + 1], [0, 1, 0]);
        side(x, y + 1, [X + 1, Y], [X, Y], [0, -1, 0]);
      }
    const q = new THREE.BufferGeometry();
    q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    q.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    q.setAttribute("tint", new THREE.BufferAttribute(new Uint8Array(tint), 4, true));
    q.setIndex(idx);
    return q;
  }
  // ドット絵を1枚の透ける板にする(泡など)
  function sprite(rows, palette, opacity = 1) {
    const h = rows.length,
      w = rows[0].length,
      d = new Uint8Array(w * h * 4);
    rows.forEach((r, y) =>
      [...r].forEach((ch, x) => {
        const p = palette[ch];
        if (p) {
          const [c, a] = Array.isArray(p) ? p : [p, 1];
          d.set([...H(c), Math.round(a * 255)], ((h - 1 - y) * w + x) * 4);
        }
      }),
    );
    const t = new THREE.DataTexture(d, w, h);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(w * PX, h * PX),
      new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity, depthWrite: false, fog: false }),
    );
  }
  g.VOXEL = { PX, hash, rng, U, LAYER, Builder, WHITE, material, skyMesh, patternTexture, noiseTexture, dotGeometry, sprite, rgb: H };
})(globalThis);
