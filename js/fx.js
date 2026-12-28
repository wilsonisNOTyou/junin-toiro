/* 画面の小さな部品。ドット絵の小物、飛びちる箱、広がる輪、キャラ1人の動き */
(function (g) {
  const THREE = g.THREE,
    { PX, Builder, WHITE, material, dotGeometry } = g.VOXEL;
  const ART = {
    gem: ["..oo..", ".o##o.", "o#w##o", "o#w##o", "o####o", ".o##o.", "..oo.."],
    note: [
      "...ooooo..",
      "...o####oo",
      "...o#oo##o",
      "...o#o.o#o",
      "...o#o.ooo",
      "oooo#o....",
      "o####o....",
      "o####o....",
      "oo##oo....",
      ".oooo.....",
    ],
    // バスの音符。玉が大きくて重い、のばす音
    note3: [
      "........oooo",
      "........o##o",
      "........o##o",
      "........o##o",
      "........o##o",
      "........o##o",
      "..ooooooo##o",
      ".o#########o",
      "o###oooo###o",
      "o##oooooo##o",
      "o###oooo###o",
      ".o########o.",
      "..oooooooo..",
    ],
    note2: ["..oooooooo", "..o######o", "..o#oooo#o", "..o#o..o#o", "..o#o..o#o", "ooo#oooo#o", "o##oo##o#o", "o##oo##oo.", "oooooooo.."],
    bell: [
      ".....ooo.....",
      "....o###o....",
      "...o#w###o...",
      "..o#w#####o..",
      "..o#w#####o..",
      "..o#w#####o..",
      ".o##w######o.",
      ".o#w#######o.",
      "o#w#########o",
      "ooooooooooooo",
      ".....o##o....",
      ".....oooo....",
    ],
    star: [
      ".....o.....",
      "....o#o....",
      "....o#o....",
      "ooooo##oooo",
      "o###w#####o",
      ".o#w#####o.",
      "..o#####o..",
      "..o#####o..",
      ".o###o###o.",
      ".o#oo.oo#o.",
      ".oo.....oo.",
    ],
    crown: [
      "......o......",
      ".....o#o.....",
      "oo...o#o...oo",
      "o#o.o###o.o#o",
      "o##oo###oo##o",
      "o#w#######w#o",
      "o###pp#pp###o",
      "o###pp#pp###o",
      ".o#########o.",
      ".ooooooooooo.",
    ],
    // まだ開いていない面と曲の、かぎ
    lock: [
      "...ooooo...",
      "..o#####o..",
      "..o#ooo#o..",
      "..o#o.o#o..",
      "..o#o.o#o..",
      "ooooooooooo",
      "o#########o",
      "o#w##o####o",
      "o#w#ooo###o",
      "o#w##o####o",
      "o####o####o",
      "o#########o",
      "ooooooooooo",
    ],
    // オルゴール
    orgel: [
      "ooooooooooooooo...oo",
      "ogggggggggggggo..ogg",
      "o#############o..ogg",
      "o##p#######p##o...go",
      "o#ppp#ggg#ppp#o...go",
      "o##p#ggggg#p##oooogo",
      "o####ggggg####oggggo",
      "o##p#ggggg#p##ooooo.",
      "o#ppp#ggg#ppp#o.....",
      "o##p#######p##o.....",
      "ogggggggggggggo.....",
      "ooooooooooooooo.....",
      ".oo.........oo......",
    ],
    wave: [
      ".....oooo....",
      "...oowwwwoo..",
      "..owwwwwwwwo.",
      ".owwwppowpwwo",
      ".owwpo..owowo",
      "owwppo...o.o.",
      "owpppo.......",
      "owppppo......",
      "oppppppooooo.",
      "oppppppppppoo",
      "oooooooooooo.",
    ],
    zee: ["####", "..#.", ".#..", "####"],
    right: [
      "......oo....",
      "......o#o...",
      "ooooooo##o..",
      "o#########o.",
      "o##########o",
      "o#########o.",
      "ooooooo##o..",
      "......o#o...",
      "......oo....",
    ],
    mark: ["ooooooooo", "o#######o", ".o#####o.", "..o###o..", "...o#o...", "....o...."],
    // 技のしるし: ピンクの目・イエローの手・ブルーの花・ブラックのおもり・ホワイトの盾・見つめる目
    eye: [
      "....ooooo....",
      "..oo#####oo..",
      ".o##ppppp##o.",
      "o##ppwpppp##o",
      "o##pppoopp##o",
      "o##pppoopp##o",
      ".o##ppppp##o.",
      "..oo#####oo..",
      "....ooooo....",
    ],
    hand: [
      "....oooo.....",
      "...o####o....",
      "...o####oooo.",
      ".ooo#######wo",
      "o###########o",
      "o##########o.",
      "o##########wo",
      "o###########o",
      "o##########o.",
      ".o########o..",
      "..oooooooo...",
    ],
    flower: [
      "....ooo....",
      ".oooo##ooo.",
      "o##o###o##o",
      "o###www###o",
      ".oo#wpw#oo.",
      "o###www###o",
      "o##o###o##o",
      ".oooo##ooo.",
      "....ooo....",
    ],
    weight: [
      "...ooooo...",
      "...o###o...",
      "...o#o#o...",
      "..oo###oo..",
      ".o#######o.",
      "o#w#######o",
      "o#w#######o",
      "o#########o",
      "o#########o",
      ".ooooooooo.",
    ],
    shield: [
      "ooooooooooo",
      "o####p####o",
      "o#www#p###o",
      "o#ww#ppp##o",
      "o#w#ppppp#o",
      "o###ppppp#o",
      "o####ppp##o",
      ".o####p##o.",
      ".o#######o.",
      "..o#####o..",
      "...oo#oo...",
      ".....o.....",
    ],
  };
  // まるい絵を、計算で描く。f(まん中からの遠さ, 角度) が、その場所の文字を返す
  const round = (n, f) =>
    Array.from({ length: n }, (_, y) =>
      Array.from({ length: n }, (_, x) =>
        f(Math.hypot(x - (n - 1) / 2, y - (n - 1) / 2), Math.atan2(y - (n - 1) / 2, x - (n - 1) / 2)),
      ).join(""),
    );
  // 歯車: 8つの歯、4本の骨
  ART.gear = (() => {
    const rows = round(44, (r, t) => {
      const out = Math.cos(t * 8) > 0.05 ? 21.6 : 17.6;
      if (r > out) return ".";
      if (r > 12.4) return r > out - 1.4 ? "w" : "#";
      if (r < 5.6) return r < 2.6 ? "." : "#";
      return Math.abs(Math.sin(2 * t)) * r < 2.6 ? "#" : ".";
    });
    // まわりを、ふちの色で囲む
    return rows.map(
      (q, y) =>
      [...q].map((c, x) => (c !== "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (rows[y + b]?.[x + a] ?? ".") === ".") ? "o" : c)).join(""), // prettier-ignore
    );
  })();
  // 時計の文字ばん。12の印と、金のわく
  ART.clock = round(64, (r, t) => {
    if (r > 31.6) return ".";
    if (r > 30.4 || (r > 26.2 && r < 27.4)) return "o";
    if (r > 27) return "g";
    const h = (((((t / Math.PI) * 6) % 1) + 1.5) % 1) - 0.5, // いちばん近い時の印からの、ずれ
      big = Math.abs(((t / Math.PI) * 2) % 1) < 0.02 || Math.abs(((t / Math.PI) * 2) % 1) > 0.98;
    if (r > (big ? 18.5 : 21.5) && r < 25 && Math.abs(h) * r * (Math.PI / 6) < (big ? 1.6 : 1)) return "h";
    return r > 24.6 ? "s" : r < 2.4 ? "h" : "#";
  });
  // 立て札にかく時計。針は4時をさす
  ART.watch = ART.clock.map((q, y) =>
    [...q]
      .map((c, x) => {
        const a = x - 31.5,
          b = y - 31.5,
          u = (a * 0.866 + b * 0.5) / 13, // 短い針にそった場所(0〜1)
          v = Math.abs(a * 0.5 - b * 0.866);
        return (Math.abs(a) < 1.6 && b < 0 && b > -20) || (u > 0 && u < 1 && v < 2) ? "h" : c;
      })
      .join(""),
  );
  // こだまの谷の立て札: 音符と、おくれてついてくるこだま・床のボタン・まねする雑音
  ART.echo = Array.from({ length: 12 }, (_, y) =>
    Array.from({ length: 16 }, (_, x) => {
      const a = ART.note[y]?.[x - 6] ?? ".",
        b = ART.note[y - 2]?.[x] ?? ".";
      return a !== "." ? a : b === "#" ? "p" : b === "o" ? "k" : ".";
    }).join(""),
  );
  ART.press = [
    "....ooooo....",
    "....o###o....",
    "....o###o....",
    ".oooo###oooo.",
    "..o#######o..",
    "...o#####o...",
    "....o###o....",
    ".....o#o.....",
    "......o......",
    ".kkkkkkkkkkk.",
    ".kwpppppppwk.",
    "kkkkkkkkkkkkk",
    "ksssssssssssk",
    "kkkkkkkkkkkkk",
  ];
  ART.mimic = [
    "..oo.ooo.oo..",
    ".o##o###o##o.",
    "o###########o",
    "oo#########oo",
    "o##ww###ww##o",
    "o##ww###ww##o",
    "o##ww###ww##o",
    "oo#########oo",
    ".o#########o.",
    "o####o#o####o",
    ".oooo.o.oooo.",
  ];
  // その色。立て札でも、画面の上の言葉のらんでも、同じ
  // さかさまの湖の札の印: とびこむ矢印・水に映る足場・はすの葉・うず
  ART.dive = [
    "...oooo....",
    "...o##o....",
    "...o##o....",
    ".ooo##ooo..",
    ".o######o..",
    "..o####o...",
    "...o##o....",
    "kk..oo..kk.",
    "pwkk..kkwpk",
    "ppppkkpppp.",
    "kppppppppk.",
    ".kkkkkkkk..",
  ];
  ART.gleam = [
    ".oooooooo..",
    ".oo.oo.oo..",
    "...........",
    "kkkkkkkkkkk",
    "wpwppwpwppw",
    "...........",
    ".ssssssss..",
    ".s######s..",
    ".s#wwww#s..",
    ".ssssssss..",
  ];
  ART.lily = [
    "....w.w....",
    "...wffww...",
    "..wfffffw..",
    "...wfyfw...",
    ".gggggggggg",
    "gGGGGgGGGGg",
    ".gggggggggg",
    "....gg.....",
    "kkppggppkk.",
    ".pppggpppp.",
  ];
  ART.whirl = [
    "...kkkkk...",
    ".kkwwwwwkk.",
    "kwwkkkkkwwk",
    "kwkpppppkwk",
    "kwkpkkkpkwk",
    "kwkpkppkkwk",
    "kwwkkkkwwk.",
    ".kkwwwwkk..",
    "...kkkk....",
  ];
  const POOL = {
    "#": "#ffb03a",
    o: "#7a3c10",
    p: "#5fb8f0",
    w: "#ffffff",
    k: "#2a4a9c",
    s: "#7a5a10",
    f: "#ff9fcb",
    y: "#ffe27a",
    g: "#2f8f5a",
    G: "#6cc878",
  };
  const ECHO = { "#": "#ffb03a", o: "#7a3c10", p: "#9fecff", k: "#2f6fa8" },
    PRESS = { "#": "#ff8a5c", o: "#5e3218", p: "#7ff4ff", w: "#ffffff", s: "#6a7cc0", k: "#2a356e" },
    MIMIC = { "#": "#5a4a92", o: "#241c48", w: "#ff9ad0" };
  const pal = (c, o, w = "#ffffff") => ({ "#": c, o, w, p: "#ff8fc8" }),
    THIN = [0, 1.2, 1.6];
  const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v),
    mix = (a, b, k) => a + (b - a) * k,
    ease = (dt, k) => 1 - Math.exp(-dt * k);
  const M4 = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    V = new THREE.Vector3(),
    V2 = new THREE.Vector3(),
    COL = new THREE.Color();
  // まとめて描く物の、i 番目を置く
  const place = (im, i, x, y, z, sx, sy = sx, sz = sx, ry = 0, rz = 0) => {
    M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(0, ry, rz)), V2.set(sx, sy, sz));
    im.setMatrixAt(i, M4);
  };
  const inst = (root, geo, mat, n, shadow = false) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n));
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.count = n;
    root.add(m);
    return m;
  };
  const unit = (layer, h = 1, d = 1, o = {}) =>
    new Builder().box(0, o.y ?? -h / 2, 0, 1, h, d, layer, WHITE, { under: true, back: true, ...o }).geometry();
  // 上からさす光の柱。r0 は上の太さ、r1 は下の太さ、h は高さ、a は濃さ
  const beam = (root, color, r0, r1, h, a) => {
    const q = new THREE.CylinderGeometry(r0, r1, h, 24, 1, true),
      p = q.attributes.position,
      c = [],
      k = COL.set(color);
    for (let i = 0; i < p.count; i++) c.push(k.r, k.g, k.b, p.getY(i) > 0 ? a : a * 0.12);
    q.setAttribute("color", new THREE.Float32BufferAttribute(c, 4));
    q.translate(0, h / 2, 0);
    const m = new THREE.Mesh(
      q,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    m.renderOrder = 3;
    root.add(m);
    return m;
  };
  // キャラの立体。1度作ったら使い回す
  const GEO = {};
  const figure = id => {
    const p = g.CHARACTERS.get(id).pixels;
    return (GEO[id] ||= dotGeometry(p.rows, p.palette));
  };

  // ---- 飛びちる小さな箱 ----
  class Bits {
    constructor(root, n) {
      this.max = n;
      this.im = inst(root, unit("plain", 1, 1, { low: 0.8 }), material("tile", { em: 0.5 }), n);
      this.im.setColorAt(0, COL.set("#fff"));
      this.im.count = 0;
      this.a = [];
    }
    add(o) {
      if (this.a.length >= this.max) this.a.shift();
      const c = COL.set(o.c || "#fff");
      this.a.push({
        t: 0,
        life: 0.6,
        vx: 0,
        vy: 0,
        vz: 0,
        g: 0,
        r: 0,
        vr: 0,
        drag: 0,
        s: 0.12,
        sx: 1,
        sy: 1,
        z: 0.4,
        ...o,
        cr: c.r,
        cg: c.g,
        cb: c.b,
      });
    }
    step(dt) {
      const m = this.im.instanceMatrix.array,
        k = this.im.instanceColor.array;
      let n = 0;
      this.a = this.a.filter(p => (p.t += dt) < p.life);
      for (const p of this.a) {
        p.vy -= p.g * dt;
        if (p.drag) {
          const d = Math.exp(-p.drag * dt);
          p.vx *= d;
          p.vy *= d;
          p.vz *= d;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.r += p.vr * dt;
        if (p.floor !== undefined && p.y < p.floor) {
          p.y = p.floor;
          p.vy *= -0.35;
          p.vx *= 0.6;
        }
        const u = p.t / p.life,
          s = p.s * Math.min(1, (1 - u) * 2.2) * Math.min(1, 0.3 + u * 12),
          c = Math.cos(p.r),
          q = Math.sin(p.r),
          i = n * 16,
          sx = s * p.sx,
          sy = s * p.sy;
        m[i] = c * sx;
        m[i + 1] = q * sx;
        m[i + 2] = 0;
        m[i + 3] = 0;
        m[i + 4] = -q * sy;
        m[i + 5] = c * sy;
        m[i + 6] = 0;
        m[i + 7] = 0;
        m[i + 8] = 0;
        m[i + 9] = 0;
        m[i + 10] = s;
        m[i + 11] = 0;
        m[i + 12] = p.x;
        m[i + 13] = p.y;
        m[i + 14] = p.z;
        m[i + 15] = 1;
        k[n * 3] = p.cr;
        k[n * 3 + 1] = p.cg;
        k[n * 3 + 2] = p.cb;
        n++;
      }
      this.im.count = n;
      this.im.instanceMatrix.needsUpdate = true;
      this.im.instanceColor.needsUpdate = true;
    }
  }
  // ---- 広がる輪。flat なら地面に、でなければ正面に ----
  class Rings {
    constructor(root, n) {
      this.a = Array.from({ length: n }, () => {
        const m = new THREE.Mesh(
          new THREE.RingGeometry(0.86, 1, 48),
          new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide }),
        );
        m.visible = false;
        m.renderOrder = 2;
        root.add(m);
        return { m, t: 1, life: 1 };
      });
      this.i = 0;
    }
    add({ x, y, z = 0, from = 0.4, to = 2, life = 0.7, c = "#fff", o = 0.8, flat = true, wait = 0 }) {
      const r = this.a[(this.i = (this.i + 1) % this.a.length)];
      Object.assign(r, { t: -wait, life, from, to, o });
      r.m.position.set(x, y, z);
      r.m.rotation.x = flat ? -Math.PI / 2 : 0;
      r.m.scale.setScalar(from);
      r.m.material.color.set(c);
      r.m.material.opacity = 0;
      r.m.visible = true;
    }
    clear() {
      for (const r of this.a) r.m.visible = false;
    }
    step(dt) {
      for (const r of this.a)
        if (r.m.visible) {
          r.t += dt;
          if (r.t < 0) continue;
          const u = r.t / r.life;
          if (u >= 1) {
            r.m.visible = false;
            continue;
          }
          r.m.scale.setScalar(mix(r.from, r.to, 1 - (1 - u) * (1 - u)));
          r.m.material.opacity = r.o * (1 - u);
        }
    }
  }
  // ---- キャラ1人 ----
  class Actor {
    constructor(root, id, life = 1) {
      this.id = id;
      this.mat = material("dots", { life, em: 0.12 });
      this.mesh = new THREE.Mesh(figure(id), this.mat);
      this.mesh.castShadow = this.mesh.receiveShadow = true;
      this.body = new THREE.Group();
      this.body.add(this.mesh);
      this.body.rotation.order = "YZX";
      this.root = new THREE.Group();
      this.root.add(this.body);
      root.add(this.root);
      this.turn = 0.5;
      this.sq = 1;
      this.sv = 0;
      this.hop = 0;
      this.sing = 0;
      this.leap = 0;
      this.tilt = 0;
      this.z = 0;
      this.size = 1;
      this.spin = 0;
    }
    set life(v) {
      this.mat.userData.life.value = v;
    }
    get life() {
      return this.mat.userData.life.value;
    }
    set glow(v) {
      this.mat.userData.em.value = v;
    }
    squash(v) {
      this.sq = v;
      this.sv = 0;
    }
    // o: x y z face(-1 0 1) ground speed vy lean beat bubble big(指していると、少し大きく)
    pose(dt, o) {
      const heavy = this.id === "black",
        float = this.id === "yellow", // おばけは、足をつけずに、ふわふわ進む
        run = o.ground && o.speed > 0.6;
      this.turn += ((o.face ? o.face * 0.5 : 0) - this.turn) * ease(dt, 13);
      this.sv += ((1 - this.sq) * 300 - this.sv * 17) * dt;
      this.sq += this.sv * dt;
      this.sing = Math.max(0, this.sing - dt * 4.2);
      this.leap = Math.max(0, this.leap - dt / 0.22);
      if (run) this.hop += dt * (heavy ? 9 : 12.5) * (0.55 + o.speed / 11);
      else if (o.ground) this.hop += (Math.round(this.hop / Math.PI) * Math.PI - this.hop) * ease(dt, 18);
      const up = float ? 0.16 + Math.sin(o.beat * Math.PI) * 0.09 : Math.abs(Math.sin(this.hop)) * (heavy ? 0.1 : 0.2) * (run ? 1 : 0.6),
        air = o.ground || o.bubble ? 0 : cl(o.vy * 0.012, -0.12, 0.14),
        bob = run || !o.ground ? 0 : Math.sin(o.beat * Math.PI * 2) * 0.022,
        s = cl(this.sq + air + bob + this.sing * 0.055, 0.55, 1.4);
      this.tilt += ((o.lean || 0) - this.tilt) * ease(dt, 14);
      this.z += (o.z - this.z) * ease(dt, 12);
      this.size += ((o.bubble ? 0.74 : o.big ? 1.1 : 1) - this.size) * ease(dt, o.big ? 20 : 10);
      this.root.position.set(o.x, o.y + up + Math.sin(this.leap * Math.PI) * 0.75, this.z);
      this.body.rotation.set(0, this.turn + this.spin, this.tilt + (run && !float ? Math.sin(this.hop) * 0.045 : 0));
      this.body.scale.set((2 - s) * this.size, s * this.size, this.size);
    }
  }
  g.FX = { ART, ECHO, PRESS, MIMIC, POOL, round, THIN, pal, cl, mix, ease, place, inst, unit, beam, figure, Bits, Rings, Actor, PX };
})(globalThis);
