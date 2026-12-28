/* こだまの谷で加わったしかけの絵。こだまと足あと、床のボタンと光のすじ、左右の鈴、厚い氷、まねする雑音の氷の柱、
   雪の結晶の歌い返し、ふる雪。見た目だけで、当たりの決まりは sim.js が持つ */
(function (g) {
  const THREE = g.THREE,
    { PX, hash, Builder, WHITE, material, dotGeometry } = g.VOXEL,
    { ART, THIN, pal, cl, mix, ease, place, inst, unit, Actor } = g.FX,
    { SNOW, SIM } = g,
    LV = g.LEVEL,
    COL = new THREE.Color(),
    TO = new THREE.Color(),
    SOLID = { under: true, back: true },
    PAIR = ["#7ff4ff", "#c9a6ff", "#b4ff9a"], // ボタンと、それが動かすとびらや橋の色。となりの組と、まちがえないように
    DEEP = { "#7ff4ff": "#22c8f4", "#c9a6ff": "#9258ff", "#b4ff9a": "#58d83a" }, // 同じ色の、こいほう。ボタンの面に使う
    PALE = "#b8f8ff", // こだまの光
    CHASE = "#ff9ad0", // まねする雑音の目と、足あと
    SMALL = 0.8, // こだまは、すこし小さい。頭のてっぺんが、ちょうど、のれる高さになる
    STEP = 8, // 足あとの間(コマ)
    ICY = ["#ffffff", "#d2f2ff", "#8fe4ff", "#7fc4ee"];

  // ボタンや鈴の、何組目か。区間ごとに数える
  const pairOf = (L, i) => {
    const h = L.helps[i],
      s = L.segs.find(s => h.x < s.x + s.w);
    return PAIR[L.helps.filter((q, n) => n < i && q.x >= s.x && q.x < s.x + s.w).length % PAIR.length];
  };

  // オーロラの橋の色。u は、橋の左のはしから、どこまで来たか(0〜1)
  const AURORA = ["#4affb4", "#4ad8ff", "#7f9cff", "#c98aff"].map(c => new THREE.Color(c)),
    glow = u => {
      const k = cl(u, 0, 0.999) * (AURORA.length - 1),
        i = Math.floor(k);
      return AURORA[i].clone().lerp(AURORA[i + 1], k - i);
    };
  // 氷のとびら。幅 w、高さ h。左下のすみを、置く場所にする。下のはしには、つららが並ぶ
  function door(w, h) {
    const b = new Builder().box(w / 2, 0, 0, w, h, 5.6, "ice", "#c4ecff", { ...SOLID, low: 0.7 });
    for (const y of [0.18, h - 0.45]) b.box(w / 2, y, 2.84, w, 0.24, 0.1, "ice", "#ffffff", { ...SOLID, em: 0.35 });
    for (const x of [0.12, w - 0.12]) b.box(x, 0.18, 2.84, 0.2, h - 0.5, 0.09, "ice", "#ffffff", { ...SOLID, em: 0.25 });
    for (let i = 0; i < w * 3; i++)
      for (const z of [2.5, 0.6, -1.4]) SNOW.icicle(b, 0.17 + i * 0.34, 0.02, z, 0.25 + hash(i, z * 10, 477) * 0.5, 0.16, 0.35);
    return b;
  }

  // root・bits・rings・props・dots・box・helps: scene.js の部品
  function create({ root, L, W, bits, rings, props, dots, box, helps }) {
    const mesh = (b, o, order = 0) => {
        const m = new THREE.Mesh(b.geometry(), material("tile", { life: -1, ...o }));
        m.renderOrder = order;
        root.add(m);
        return m;
      },
      chips = (x, y, n, c, o = {}) => {
        for (let i = 0; i < n; i++)
          bits.add({
            x: x + (Math.random() - 0.5) * (o.w || 1),
            y: y + (Math.random() - 0.5) * (o.h || 0.3),
            z: (Math.random() - 0.4) * (o.deep || 2),
            vx: (Math.random() - 0.5) * (o.v || 4),
            vy: (o.lift ?? 1) + Math.random() * (o.up || 3),
            vz: Math.random() * 1.5,
            g: o.g ?? 12,
            vr: (Math.random() - 0.5) * 14,
            life: (0.4 + Math.random() * 0.4) * (o.life || 1),
            s: (0.07 + Math.random() * 0.1) * (o.s || 1),
            c: Array.isArray(c) ? c[i % c.length] : c,
          });
      };

    // ---- こだま。その子の形をした、すきとおった青い光。先に奥行きだけを書いて、体の中の重なりが見えないようにする ----
    const veil = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }),
      skin = new THREE.MeshBasicMaterial({
        color: "#6fd8ff",
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
      ghosts = {},
      ghost = id =>
        (ghosts[id] ||= (() => {
          const A = new Actor(root, id),
            back = new THREE.Mesh(A.mesh.geometry, veil),
            coat = new THREE.Mesh(A.mesh.geometry, skin);
          Object.assign(A.mat, { transparent: true, opacity: 0.6, depthWrite: false });
          A.mat.color.set("#a8dcff");
          A.glow = 0.7;
          A.mesh.castShadow = A.mesh.receiveShadow = false;
          back.renderOrder = 3;
          A.mesh.renderOrder = 4;
          coat.renderOrder = 5;
          coat.scale.set(1.04, 1.03, 1.3);
          A.body.add(back, coat);
          A.k = 0; // あらわれている度合い
          return A;
        })());
    // のれるときに、頭の上に出る光の板
    const perch = mesh(
        new Builder()
          .box(0, -0.05, 0, SIM.K.back * 2, 0.06, 1.1, "plain", PALE, { ...SOLID, low: 1 })
          .box(0, -0.06, 0.56, SIM.K.back * 2, 0.08, 0.05, "plain", WHITE, { ...SOLID, low: 1 }),
        { life: 1, em: 0.9, transparent: true, opacity: 0.6, depthWrite: false },
        6,
      ),
      steps = inst(root, unit("plain", 1, 1, { y: 0, low: 1 }), material("tile", { em: 0.95 }), 120); // 足あと
    steps.setColorAt(0, COL.set(PALE));
    // こだまの音符と、こだまのイエローの手
    const pale = pal("#bff8ff", "#2f6fa8"),
      glassy = () => material("dots", { em: 0.9, transparent: true, opacity: 0.75 }),
      hand = dots(dotGeometry(ART.hand, pale, THIN), 0.9),
      notes = Array.from({ length: 5 }, () => {
        const m = new THREE.Mesh(dotGeometry(ART.note, pale, THIN), glassy());
        m.visible = false;
        root.add(m);
        return { m, t: 9 };
      });
    hand.material = glassy();
    hand.visible = false;
    let thick = 0, // 音をすいこむ雪の中の度合い
      turn = 0,
      seen = null; // いま見えているこだまの子

    // ---- 床のボタンと、とびらや橋までの光のすじ ----
    const floorOf = (x, y) => {
        for (let h = y + 3; h > y - 14; h--) if (ground(L.at(x, h - 1)) && !ground(L.at(x, h))) return h;
        return null;
      },
      ground = t => [LV.EARTH, LV.STONE, LV.CRACK, LV.STAGE].includes(t),
      wires = [],
      buttons = L.helps.flatMap((h, i) => {
        if (h.by !== "press") return [];
        const { x, y, w } = h.plate,
          c = pairOf(L, i),
          q = helps[i],
          mid = x + w / 2,
          lane = 1.95 - (PAIR.indexOf(c) % 3) * 0.32;
        props
          .box(mid, y, 0.05, w + 0.1, 0.1, 2.8, "plain", "#46548e", { low: 0.8 })
          .box(mid, y + 0.1, 0.05, w - 0.14, 0.04, 2.5, "plain", "#2c3870", { low: 1 });
        const face = new Builder().box(0, 0, 0, w - 0.4, 0.16, 2.1, "plain", DEEP[c], { low: 0.7 });
        for (const k of [-1, 1])
          face
            .box(0, 0.16, k * 0.78, w - 0.9, 0.02, 0.12, "plain", c, { low: 1, em: 0.4 })
            .box(k * (w / 2 - 0.51), 0.16, 0, 0.12, 0.02, 1.44, "plain", c, { low: 1, em: 0.4 });
        const pad = mesh(face, { em: 0.3 });
        pad.position.set(mid, y + 0.1, 0.05);
        pad.receiveShadow = true;
        const to = q.bridge ? q.a : q.a - 0.3;
        for (let k = 0, px = x + w + 0.35; px < to; k++, px += 0.62) {
          const h = floorOf(Math.floor(px), y);
          if (h !== null) wires.push({ x: px, y: h, z: lane, i, d: px - x - w, c, len: to - x - w });
        }
        return [{ i, c, mid, y, pad, down: 0, glow: 0 }];
      }),
      wire = inst(root, unit("plain", 0.06, 0.16, { y: 0, low: 1 }), material("tile", { em: 1, life: 1 }), wires.length);
    wire.setColorAt(0, COL.set(PALE));

    // ---- とびらの上の明かりと、とびらの印。ボタンや鈴と同じ色。動くと、明るく光る ----
    const lit = [], // 灯ろうを置いた所
      gates = helps.flatMap((h, i) => {
        if (h.bridge) return [];
        const c = h.by === "call" ? PALE : pairOf(L, i),
          w = h.b - h.a,
          b = new Builder().box(0, 0, 0, w * 0.78, 0.2, 0.1, "plain", c, { ...SOLID, low: 1 }),
          sign = new Builder();
        SNOW.flake(6, 0.62, 0.11, (k, x, y) => sign.box(x, y - 0.06, 0, 0.12, 0.12, 0.06, "plain", c, { ...SOLID, low: 1 }));
        const lamp = mesh(b, { life: 1, em: 0.3 }),
          mark = mesh(sign, { life: 1, em: 0.5 });
        lamp.position.set((h.a + h.b) / 2, h.d + 0.28, 3.05);
        // 門の上の雪と、左右の灯ろう
        let top = h.d;
        while (L.at(h.a, top) === LV.STONE) top++;
        props.box((h.a + h.b) / 2, top, 0, w + 0.24, 0.24, 6.2, "snow", WHITE, { under: true });
        for (const x of [h.a - 0.95, h.b + 0.95]) {
          const y = floorOf(Math.floor(x), h.c);
          if (y === null || lit.some(q => Math.abs(q - x) < 2.5)) continue;
          SNOW.lantern(props, x, y, -2.35);
          lit.push(x);
        }
        return [{ i, h, lamp, mark, k: 0, w }];
      });

    // ---- 左右の鈴。氷の柱から下がる、同じ形の鈴。2つの間を、光のつぶがつなぐ ----
    const bellGeo = c => dotGeometry(ART.bell, pal(c, "#2a3f86", "#ffffff"), [0, 2, 3, 3.8, 4.4, 4.8, 5]).translate(0, -12 * PX, 0),
      pearls = [],
      twins = L.twins.map((q, n) => {
        const c = pairOf(L, q.i),
          h = floorOf(Math.floor(q.x), q.y) ?? q.y;
        props
          .box(q.x, h, -1.25, 0.34, q.y - h + 2.25, 0.34, "ice", "#d8f2ff", { low: 0.7, em: 0.12 })
          .box(q.x, q.y + 2.1, -0.62, 0.3, 0.26, 1.6, "ice", "#e8f8ff", { ...SOLID, em: 0.12 })
          .box(q.x, q.y + 2.36, -0.62, 0.42, 0.12, 1.7, "snow")
          .box(q.x, h, -1.25, 0.8, 0.3, 0.8, "snow");
        const m = dots(bellGeo(c), 0.2, -1);
        m.position.set(q.x, q.y + 2.05, -0.05);
        m.scale.setScalar(1.35);
        m.castShadow = true;
        if (n % 2) {
          const p = L.twins[n - 1],
            far = q.x - p.x;
          for (let k = 1; k < 16; k++) {
            const u = k / 16;
            pearls.push({ x: p.x + far * u, y: mix(p.y, q.y, u) + 2.3 + Math.sin(u * Math.PI) * 1.3, u, i: q.i, n: n - 1, c });
          }
        }
        return { m, c, swing: 0, glow: 0 };
      }),
      pearl = inst(root, unit("plain"), material("tile", { em: 1, life: 1 }), pearls.length);
    pearl.setColorAt(0, COL.set(PALE));

    // ---- とても硬い氷。1回ふむごとに、ひびが1すじふえて、手前の印が1つともる。10回で割れる ----
    const ices = L.ices.map((cells, n) => {
      const body = new Builder(),
        shine = new Builder(),
        cracks = Array.from({ length: SIM.K.hard - 1 }, () => new Builder()),
        rows = [...new Set(cells.map(q => q.y))].sort((a, b) => b - a),
        top = rows[0] + 1,
        bottom = rows.at(-1),
        x0 = Math.min(...cells.map(q => q.x)),
        x1 = Math.max(...cells.map(q => q.x)) + 1;
      for (const y of rows) {
        const xs = cells.filter(q => q.y === y).map(q => q.x);
        for (const x of xs) {
          if (xs.includes(x - 1)) continue;
          let e = x + 1;
          while (xs.includes(e)) e++;
          body.box((x + e) / 2, y, 0, e - x, y === top - 1 ? 0.94 : 1, 5.9, "ice", "#c8ecff", { low: 0.82, under: y === bottom });
        }
      }
      // つや
      for (let i = 0; i < (x1 - x0) * 2; i++) {
        const w = 0.5 + hash(i, n, 471) * 1.1,
          x = x0 + 0.4 + hash(i, n, 472) * (x1 - x0 - 0.8 - w);
        shine.box(x + w / 2, top - 0.05, -2.6 + hash(i, n, 473) * 5.2, w, 0.02, 0.09, "plain", WHITE);
      }
      for (let i = 0; i < (x1 - x0) * 0.8; i++)
        for (let k = 0; k < 5; k++)
          shine.box(x0 + 0.5 + i * 1.3 + k * 0.1, bottom + 0.5 + k * 0.17 + hash(i, n, 474) * 0.5, 2.97, 0.1, 0.17, 0.02, "plain", WHITE);
      // ひび: 上の面と、手前の面を、折れながら走る
      cracks.forEach((crack, i) => {
        let a = ((i * 0.382) % 1) * Math.PI * 2 + 0.3,
          x = (x0 + x1) / 2,
          z = 0.2;
        for (let j = 0; j < 14; j++) {
          a += (hash(i, j, 475) - 0.5) * 1.2;
          x += Math.cos(a) * 0.3;
          z += Math.sin(a) * 0.24;
          if (x < x0 + 0.1 || x > x1 - 0.1 || Math.abs(z) > 2.8) break;
          crack.box(x, top - 0.04, z, 0.26, 0.04, 0.14, "plain", WHITE, { low: 1 });
        }
        let u = x0 + ((((i * 4) % 9) + 0.5) / 9) * (x1 - x0),
          v = top - 0.1;
        for (let j = 0; j < 9 && v > bottom + 0.2; j++) {
          crack.box(u, v - 0.24, 2.98, 0.09, 0.26, 0.03, "plain", WHITE, { low: 1 });
          u += (hash(i, j, 476) - 0.5) * 0.44;
          v -= 0.22;
        }
      });
      // 手前の、印の台
      const mid = (x0 + x1) / 2,
        mark = mesh(new Builder().box(mid, top - 1.24, 3.02, SIM.K.hard * 0.56 + 0.3, 0.56, 0.06, "plain", "#23367e", { ...SOLID, low: 1 }), { em: 0.2 }, 3); // prettier-ignore
      return {
        x0,
        x1,
        top,
        bottom,
        body: mesh(body, { em: 0.16, transparent: true, opacity: 0.78 }, 2),
        shine: mesh(shine, { em: 0.7, transparent: true, opacity: 0.7, depthWrite: false }, 3),
        cracks: cracks.map(b => mesh(b, { em: 1, life: 1 }, 3)),
        mid,
        mark,
        flash: 0,
      };
    });

    const pips = inst(root, unit("plain", 1, 0.5, { low: 1 }), material("tile", { em: 0.9, life: 1 }), ices.length * SIM.K.hard);
    if (ices.length) pips.setColorAt(0, COL.set(PALE));

    // ---- まねする雑音が眠っている、氷の柱(雑音そのものは scene.js が描く)と、画面の外から追ってくる時の目 ----
    const pillars = L.foes.flatMap((f, i) => {
      if (f.type !== "M") return [];
      props.box(f.x, f.y, -1.95, 2.7, 0.28, 1.7, "snow").box(f.x, f.y + 3.15, -1.95, 2.1, 0.3, 1.5, "snow");
      SNOW.crystal(props, f.x - 1.5, f.y, -2.1, 0.8, i + 3);
      SNOW.crystal(props, f.x + 1.5, f.y, -2.3, 1, i + 9);
      const b = new Builder()
        .box(f.x, f.y + 0.2, -1.95, 2, 2.95, 1.5, "ice", "#d8c8ff", { low: 0.7 })
        .box(f.x - 0.55, f.y + 1.2, -1.18, 0.1, 1.4, 0.03, "plain", WHITE, { em: 0.6 })
        .box(f.x - 0.35, f.y + 1.6, -1.18, 0.07, 0.8, 0.03, "plain", WHITE, { em: 0.6 });
      return [{ i, x: f.x, y: f.y, m: mesh(b, { em: 0.2, transparent: true, opacity: 0.5 }, 2) }];
    });

    // ---- 歌い返しの、大きな雪の結晶。答えた字の枝がともり、4拍あとのこだまで、こまかい枝までともる ----
    const KEYS = [..."SATB"],
      plates = (n, em) =>
        Object.fromEntries(
          KEYS.map(p => {
            const m = inst(root, g.GLASS.plate(p).translate(0, -0.4, 0), material("dots", { em }), n);
            m.count = 0;
            return [p, m];
          }),
        ),
      flakes = L.calls.map(q => g.GLASS.bigWindow(root, q, mesh, plates, SNOW.window(q)));

    // ---- ふる雪。カメラのまわりの箱の中を、くり返し落ちる ----
    const FLAKES = 300, // 音をすいこむ雪の中では、ぜんぶ、ほかでは170こ
      snow = inst(root, unit("plain"), material("tile", { em: 0.85, life: 1, fog: false }), FLAKES),
      WIDE = 30,
      TALL = 19;

    function reset() {
      for (const id in ghosts) Object.assign(ghosts[id], { k: 0, spin: 0 });
      for (const b of buttons) b.down = b.glow = 0;
      for (const t of twins) t.swing = t.glow = 0;
      for (const q of ices) q.flash = 0;
      for (const n of notes) n.t = 9;
      for (const f of flakes) f.reset();
      seen = null;
    }

    const ring = (x, y, o) => rings.add({ x, y: y + 0.8, z: 0.3, from: 0.5, to: 1.8, life: 0.5, c: PALE, flat: false, ...o }),
      BIG = new Set("star trade plant look reach kindle scowl dash".split(" ")), // 技。輪と音符が出る
      SQUASH = { jump: 1.24, star: 1.38, trade: 1.3, spring: 1.32, dash: 1.2, land: 0.78, thud: 0.6, flap: 0.78, plant: 1.24, look: 1.26 };
    const ON = {
      // こだまが、技や動きをくり返した
      again: ({ e, id, x, y }) => {
        const A = ghost(id);
        A.squash(SQUASH[e.k] || 1.15);
        if (e.k === "land") return ring(x, y - 0.75, { flat: true, to: 1.3, life: 0.35, o: 0.6 });
        if (e.k === "jump" || e.k === "flap" || e.k === "miss") return chips(x, y + 0.2, 3, PALE, { g: 2, up: 1 });
        if (e.k === "thud") {
          for (let i = 0; i < 2; i++) ring(x, y - 0.75, { flat: true, to: 3.1 - i, life: 0.5, wait: i * 0.06 });
          chips(x, y + 0.1, 12, ICY, { w: 1.6, v: 9, up: 2 });
        }
        if (!BIG.has(e.k)) return;
        A.spin = Math.PI * 2;
        const far = e.k === "scowl" ? e.r : e.k === "look" ? 8 : 0;
        for (let i = 0; i < 3; i++) ring(x, y, { to: far || 1.7 + i * 0.5, life: 0.5 + i * 0.1, wait: i * 0.09, o: far ? 0.5 : 0.8 });
        chips(x, y + 0.9, 10, [PALE, "#ffffff"], { g: 1, v: 5, h: 1.2 });
        const n = notes.reduce((a, b) => (a.t > b.t ? a : b));
        Object.assign(n, { t: 0, x: x + 0.6, y: y + 1.9 });
      },
      onback: e => {
        if (seen) seen.squash(0.74);
        ring(e.x, e.y - 0.75, { flat: true, to: 1.7, life: 0.4 });
        chips(e.x, e.y, 6, [PALE, "#ffffff"], { w: 1.4, g: 6, up: 2 });
      },
      // ボタン・とびら・橋
      press: e => {
        const b = buttons.find(b => b.i === e.i);
        b.glow = 1;
        rings.add({ x: b.mid, y: b.y + 0.2, to: 2.6, life: 0.5, c: b.c });
        if (e.by === "echo") rings.add({ x: b.mid, y: b.y + 0.2, to: 1.8, life: 0.6, c: PALE, wait: 0.1 });
      },
      slide: e => {
        const h = helps[e.i];
        chips((h.a + h.b) / 2, h.c + 0.2, 8, ICY, { w: h.b - h.a, up: 2 });
      },
      shut: e => {
        const h = helps[e.i];
        chips((h.a + h.b) / 2, h.c + 0.1, h.bridge ? 10 : 6, ICY, { w: h.b - h.a, up: 1.5, lift: 0 });
      },
      twin: e => {
        const n = L.twins.findIndex(q => q.i === e.i && q.k === e.side),
          t = twins[n];
        t.swing = 1;
        for (let i = 0; i < 2; i++)
          rings.add({
            x: e.x,
            y: e.y + 1.5,
            z: 0.1,
            from: 0.4,
            to: 1.8 + i * 0.7,
            life: 0.6,
            c: i ? PALE : t.c,
            flat: false,
            wait: i * 0.12,
          });
        chips(e.x, e.y + 1.4, 8, [t.c, "#ffffff"], { v: 4, up: 2, g: 5 });
      },
      // 氷
      chip: e => {
        ices[e.i].flash = e.both ? 1.6 : 0.7;
        chips(e.x, e.y + 0.1, e.both ? 34 : 12, ICY, { w: 2, v: e.both ? 10 : 6, up: e.both ? 7 : 3 });
        rings.add({ x: e.x, y: e.y + 0.05, to: e.both ? 5 : 2.6, life: 0.5, c: e.by === "echo" ? PALE : "#ffffff" });
        // こだまと、かさなった
        if (e.both) for (let i = 0; i < 2; i++) ring(e.x, e.y + 0.4, { to: 2.6 + i, life: 0.6, wait: i * 0.1, c: i ? "#ffffff" : PALE });
      },
      smash: e => {
        const q = ices[e.i];
        for (let i = 0; i < 3; i++) chips((q.x0 + q.x1) / 2, (q.top + q.bottom) / 2, 26, ICY, { w: q.x1 - q.x0, h: q.top - q.bottom, deep: 5, v: 5, up: 5, lift: 0, g: 20, life: 1.7, s: 1.5 + i * 0.8 }); // prettier-ignore
        for (let i = 0; i < 2; i++) rings.add({ x: e.x, y: e.y + 0.1, to: 5 + i * 2, life: 0.6, c: i ? PALE : "#ffffff", wait: i * 0.08 });
      },
      heal: e => {
        const q = ices[e.i];
        chips((q.x0 + q.x1) / 2, q.top + 0.1, 10, ["#ffffff", "#d2f2ff"], { w: q.x1 - q.x0, g: -1, up: 0.8, lift: 0 });
      },
      // まねする雑音
      hatch: e => {
        const p = pillars.find(p => p.i === e.i);
        for (let i = 0; i < 2; i++) chips(p.x, p.y + 1.6, 20, [...ICY, "#d8c8ff"], { w: 2, h: 2.4, v: 6, up: 3, g: 16, life: 1.4, s: 1.6 });
        for (let i = 0; i < 2; i++)
          rings.add({ x: p.x, y: p.y + 1.5, z: -1, from: 0.6, to: 3 + i, life: 0.6, c: i ? "#ffffff" : CHASE, flat: false, wait: i * 0.1 });
      },
      repel: e => {
        chips(e.x, e.y, 16, [CHASE, "#ffffff", "#5a4a92"], { v: 9, up: 3, h: 1 });
        for (let i = 0; i < 2; i++)
          rings.add({ x: e.x, y: e.y, z: 0.5, from: 0.6, to: 2.2 + i, life: 0.45, c: i ? "#ffffff" : CHASE, flat: false, wait: i * 0.08 });
      },
      // 音をすいこむ雪の中では、技のかわりに、雪がぽふっと落ちるだけ
      mute: e => chips(e.x, e.y + 1.7, 14, ["#ffffff", "#e4ecff", "#c8d6f4"], { w: 1.2, v: 2, up: 0.6, lift: 0, g: 5, s: 1.3 }),
      // 輪唱
      ring: e => {
        for (const w of flakes) for (let i = 0; i < 2; i++) rings.add({ ...w.ring(e), z: 0.8, from: 0.5, to: 1.8 + i * 0.6, life: 0.6, c: i ? PALE : g.CITY.PART[e.part], flat: false, wait: i * 0.1 }); // prettier-ignore
      },
      fade: e => {
        for (const w of flakes) {
          const p = w.fade(e);
          chips(p.x, p.y, 10, ["#4c4660", "#7d7698", PALE], { v: 3, up: 1, g: 9 });
        }
      },
      early: e => {
        for (const w of flakes) {
          const p = w.early(e);
          chips(p.x, p.y, 10, ["#4c4660", "#7d7698", g.CITY.PART[e.part]], { v: 5, up: 2, g: 9 });
        }
      },
      // 歌い返し
      call: e => flakes.forEach(w => w.call(e)),
      wrong: e => flakes.forEach(w => w.wrong(e)),
      answer: e => {
        for (const w of flakes) {
          const p = w.answer(e),
            c = g.CITY.PART[e.part];
          chips(p.x, p.y, 10, [c, "#ffffff", PALE], { v: 5, up: 3 });
          rings.add({ ...p, z: 0.8, from: 0.4, to: 1.7, life: 0.4, c, flat: false });
        }
      },
      echo: e => {
        for (const w of flakes) w.echo(e);
        const last = e.n === e.of;
        chips(e.x, e.y + 0.6, last ? 60 : 24, ["#4c4660", "#7d7698", ...ICY], { w: 3, v: last ? 13 : 8, up: 7 });
        for (let i = 0; i < (last ? 3 : 1); i++)
          rings.add({ x: e.x, y: e.y + 0.5, z: -1.2, from: 1, to: 6 + i * 2, life: 0.8 + i * 0.2, c: i ? PALE : "#ffffff", flat: false, wait: i * 0.16 }); // prettier-ignore
      },
    };

    function draw(S, { a, dt, time, camX, camY }) {
      const far = (x, r = 28) => Math.abs(x - camX) > r,
        P = S.past,
        late = SIM.frames(S, SIM.K.late),
        e = S.echo,
        goal = S.phase === "goal";
      // こだま
      seen = null;
      if (e) {
        const A = (seen = ghost(e.id)),
          p = P[P.length - late + (goal ? S.goalT : 0) - 1] || e,
          near = Math.abs(p.x - e.x) < 2 && Math.abs(p.y - e.y) < 2,
          x = near ? mix(p.x, e.x, a) : e.x,
          y = near ? mix(p.y, e.y, a) : e.y;
        if (A.k < 0.02) {
          A.squash(1.3);
          ring(x, y, { life: 0.6 });
        }
        A.pose(dt, {
          x,
          y,
          z: 0.1,
          face: e.f,
          ground: e.g,
          speed: e.v,
          vy: e.vy,
          beat: S.beat,
          lean: -e.f * (e.v * 0.012 + (e.rush ? 0.2 : 0)),
        });
        A.spin *= Math.exp(-dt * 6);
        // のれるときの、頭の上の光
        turn += ((e.firm ? 1 : 0) - turn) * ease(dt, 14);
        perch.position.set(x, y + SIM.K.h, 0.1);
        perch.material.opacity = turn * (0.28 + 0.6 * cl(1.4 - Math.hypot(S.x - x, S.y - y) / 7)) * (0.85 + 0.15 * Math.sin(time * 5));
        if (e.rush && Math.random() < dt * 40)
          bits.add({ x: x - e.f * 0.8, y: y + Math.random() * 1.4, z: 0, vx: e.f * 3, life: 0.25, s: 0.4, sx: 2.4, sy: 0.16, c: PALE });
      }
      perch.visible = !!e && turn > 0.03;
      for (const id in ghosts) {
        const A = ghosts[id];
        A.k += ((A === seen ? 1 : 0) - A.k) * ease(dt, A === seen ? 9 : 16);
        A.root.visible = A.k > 0.03;
        A.root.scale.setScalar(SMALL * (0.6 + 0.4 * A.k));
        A.mat.opacity = 0.6 * A.k;
      }
      // 先頭の子の足あと。こだまが、たどって消していく。まねする雑音が追ってくる間は、その先に、桃色の足あとが残る
      {
        const chase = Math.max(0, ...S.foes.map(f => (f.type === "M" && f.on && !f.dead ? f.late : 0))),
          end = Math.min(P.length, Math.max(late, chase));
        let n = 0,
          last = null;
        for (let back = 6; back < end && n < 120 && !goal; back++) {
          const at = S.t - back; // 何コマめの記録か。決まったコマにだけ置くので、足あとは、すべらない
          if (at % STEP) continue;
          const q = P[P.length - back];
          if (last && Math.abs(last.x - q.x) + Math.abs(last.y - q.y) < 0.2) continue;
          last = q;
          if (far(q.x)) continue;
          const pink = back >= late,
            u = cl((pink ? end - back : late - back) / 24),
            foot = (at / STEP) % 2 ? 0.16 : -0.16;
          if (q.g) place(steps, n, q.x, q.y + 0.02, 0.3 + foot, 0.3 * u, 0.05, 0.17 * u);
          else place(steps, n, q.x, q.y + 0.5, 0.2, 0.12 * u);
          steps.setColorAt(n++, COL.set(pink ? CHASE : "#7fe8ff"));
        }
        steps.count = n;
        steps.instanceMatrix.needsUpdate = steps.instanceColor.needsUpdate = true;
      }
      for (const n of notes) {
        n.t += dt;
        const u = n.t / 1.2;
        n.m.visible = u < 1;
        if (u >= 1) continue;
        n.m.position.set(n.x + Math.sin(u * 5) * 0.2, n.y + u * 1.3, 0.6);
        n.m.rotation.set(0, 0.3 + Math.sin(u * 6) * 0.3, 0.1);
        n.m.scale.setScalar(0.95 * Math.min(1, u * 8) * Math.min(1, (1 - u) * 4));
      }
      const h = S.hand2;
      hand.visible = !!h;
      if (h) {
        hand.position.set(h.x, h.y - 0.35, 0.7);
        hand.rotation.set(0, (h.back ? (e?.x ?? h.x) - h.x : h.to.x - h.x) < 0 ? Math.PI : 0, 0);
        bits.add({ x: h.x, y: h.y, z: 0.5, vy: Math.random() - 0.5, life: 0.35, s: 0.1, c: PALE });
      }

      // ボタンと、光のすじ
      for (const b of buttons) {
        const q = S.helps[b.i];
        b.pad.visible = !far(b.mid, 32);
        b.down += ((q.who ? 1 : 0) - b.down) * ease(dt, q.who ? 26 : 9);
        b.glow = Math.max(0, b.glow - dt * 2);
        b.pad.position.y = b.y + 0.1 - b.down * 0.12;
        b.pad.material.userData.em.value = q.who ? 0.8 + b.glow * 0.5 : q.kept ? 0.45 : 0.24 + 0.12 * Math.sin(time * 3 + b.mid);
        b.pad.material.userData.life.value = q.open ? 1 : -1;
      }
      wires.forEach((w, n) => {
        if (far(w.x, 26)) return place(wire, n, 0, -99, 0, 0);
        const q = S.helps[w.i],
          run = q.open * 0.55 - w.d, // ふむと、ボタンからとびらへ、光が走る
          left = q.kept ? 1 : q.hold / SIM.K.latch, // 足がはなれると、ボタンのほうから消えていく
          on = q.open && run > 0 && w.d / w.len >= 1 - left - 0.02,
          k = on ? 1 + 0.5 * cl(1 - run / 2.5) : 0;
        place(wire, n, w.x, w.y + 0.02, w.z, on ? 0.38 : 0.3, on ? 1.2 : 0.7, on ? 1.2 : 0.8);
        wire.setColorAt(n, on ? COL.set(w.c).multiplyScalar(k) : COL.set(DEEP[w.c]).multiplyScalar(0.62));
      });
      if (wires.length) wire.instanceMatrix.needsUpdate = wire.instanceColor.needsUpdate = true;

      for (const q of gates) {
        const on = S.helps[q.i].open > 0;
        q.k += ((on ? 1 : 0) - q.k) * ease(dt, on ? 12 : 6);
        q.lamp.visible = q.mark.visible = !far(q.h.a, 32);
        q.lamp.material.userData.em.value = 0.12 + q.k * 1.1;
        q.mark.material.userData.em.value = 0.35 + q.k;
        q.mark.position.set((q.h.a + q.h.b) / 2, q.h.door.position.y + (q.h.d - q.h.c) / 2 - 0.05, 2.9);
        q.mark.scale.set(1, 1, 0.9);
      }
      // 左右の鈴
      twins.forEach((t, n) => {
        const q = S.twins[n],
          other = S.twins[n % 2 ? n - 1 : n + 1],
          open = S.helps[q.i].open > 0;
        t.m.visible = !far(q.x, 32);
        t.swing = Math.max(q.on > 0 && !open ? 0.6 : 0, t.swing - dt / 1.6);
        t.glow += ((open ? 0.5 : q.on > 0 ? 1.1 : other.on > 0 ? 0.35 + 0.3 * Math.sin(time * 14) : 0.12) - t.glow) * ease(dt, 14);
        t.m.rotation.z = Math.sin(time * 13 + n) * 0.42 * t.swing;
        t.m.material.userData.em.value = t.glow;
        t.m.material.userData.life.value = open || q.on > 0 ? 1 : -1;
      });
      pearls.forEach((p, k) => {
        if (far(p.x)) return place(pearl, k, 0, -99, 0, 0);
        const [l, r] = [S.twins[p.n], S.twins[p.n + 1]],
          open = S.helps[p.i].open,
          reach = q => (q.on > 0 ? 0.5 + 0.5 * (q.on / SIM.K.twin) : 0), // 鳴っている鈴から、むこうの鈴へ
          on = open > 0 || p.u < reach(l) || 1 - p.u < reach(r),
          s = (on ? 0.17 : 0.09) * (open ? Math.max(0, 1 - open / 90) + 0.35 : 1);
        place(pearl, k, p.x, p.y + Math.sin(time * 2.4 + p.x) * 0.05, -0.3, s);
        pearl.setColorAt(k, on ? COL.set(p.c).lerp(TO.set("#ffffff"), 0.3 + 0.3 * Math.sin(time * 9 - p.u * 12)) : COL.set("#7f93d0"));
      });
      if (pearls.length) pearl.instanceMatrix.needsUpdate = pearl.instanceColor.needsUpdate = true;

      // 厚い氷。ひびは、消える前に、うすくなる
      ices.forEach((q, i) => {
        const t = S.ice[i],
          show = t >= 0 && !far((q.x0 + q.x1) / 2, 34);
        q.flash = Math.max(0, q.flash - dt * 2.4);
        q.body.visible = q.shine.visible = show;
        const thaw = S.thaw[i],
          dim = t > 0 && thaw < 60 && thaw % 12 < 5; // もうすぐ、もとにもどる
        q.cracks.forEach((m, k) => (m.visible = show && k < t && !dim));
        q.mark.visible = show;
        q.body.material.userData.em.value = 0.16 + q.flash * 0.5 + Math.max(0, t) * 0.015;
        for (let k = 0; k < SIM.K.hard; k++) {
          const on = k < t && !dim,
            n = i * SIM.K.hard + k;
          place(
            pips,
            n,
            q.mid + (k - (SIM.K.hard - 1) / 2) * 0.56,
            show ? q.top - 0.96 : -99,
            3.1,
            on ? 0.38 + q.flash * 0.08 : 0.26,
            undefined,
            0.1,
          );
          pips.setColorAt(n, on ? COL.set("#ffffff") : COL.set("#4a68c0"));
        }
      });
      if (ices.length) pips.instanceMatrix.needsUpdate = pips.instanceColor.needsUpdate = true;
      for (const p of pillars) p.m.visible = !S.foes[p.i].on && !far(p.x, 32);
      flakes.forEach((w, i) => {
        // 4拍あとに、こだまが、こまかい枝をともした
        for (const p of w.draw(S, S.calls[i], { dt, time, show: !far(L.calls[i].x, 34) })) {
          chips(p.x, p.y, 8, [g.CITY.PART[p.part], PALE, "#ffffff"], { w: 2.4, h: 2.4, v: 3, g: 1 });
          for (let k = 0; k < 2; k++)
            rings.add({ x: p.x, y: p.y, z: -2.8, from: 0.4, to: 1.9 + k * 0.6, life: 0.6, c: PALE, flat: false, wait: k * 0.1 });
        }
      });

      // ふる雪。屋根の下(ほら穴)には、ふらない
      thick += ((S.mute && S.phase === "play" ? 1 : 0) - thick) * ease(dt, 2.5);
      const wrap = (v, n) => ((v % n) + n) % n;
      for (let i = 0; i < FLAKES; i++) {
        const r = j => hash(i, j, 481),
          fall = 0.7 + r(1) * 1.1,
          z = -9 + r(2) * 12.5,
          x = camX - WIDE / 2 + wrap(r(3) * WIDE - camX + time * (0.35 + r(4) * 0.5) + Math.sin(time * 0.8 + i) * 0.5, WIDE),
          y = camY - 6 + wrap(r(5) * TALL - camY - time * fall, TALL),
          s = (0.05 + r(6) * 0.08) * (1 + thick * 1.1) * (i < 170 ? 1 : thick),
          roof = z > -4 && y < W.tops(Math.floor(x));
        place(snow, i, x, y, z, roof ? 0 : s);
      }
      snow.instanceMatrix.needsUpdate = true;
    }
    // まねする雑音。one: scene.js の、雑音を1ぴき描く道具。氷の中では、目をとじている
    const DYE = ["#3a2f66", "#5a4a92", "#2a2250"],
      look = (z, dye = DYE) => ({ z, dye, eye: CHASE });
    function mimic(f, i, x, y, time, one) {
      if (!f.on) return one(x, y + 0.45, 1.15, i, 0, true, 0.98 + Math.sin(time * 1.6 + i) * 0.03, false, 0, look(-1.95));
      const out = cl(f.on / 26), // 氷の柱から、道へ出てくる
        calm = f.calm > 0 && !(f.calm < 60 && f.calm % 12 < 6),
        back = f.knock > 0, // はね返されて、もどっている
        up = calm ? 0 : Math.abs(Math.sin(time * 8 + i)) * 0.16;
      one(x + (back ? Math.sin(time * 60) * 0.06 : 0), y + 0.1 + up + (1 - out) * 0.35, 1.15, i, back ? 0 : f.face, calm || back, 1, calm, 0, look(mix(-1.95, 0.25, out), back ? ["#6a5a9a", "#9a86cc", "#4a3f7a"] : DYE)); // prettier-ignore
      if (!calm && Math.random() < 0.25)
        bits.add({ x: x - f.face * 0.5, y: y + 0.3 + Math.random(), z: 0, vx: -f.face, vy: 0.4, life: 0.5, s: 0.11, c: Math.random() < 0.4 ? CHASE : "#5a4a92" }); // prettier-ignore
    }
    // 追ってくる雑音が、まだ画面の外にいるときは、画面のはしの、通った道の所から、のぞく。近いほど、大きい
    function peek(S, { camX, half, time }, one) {
      for (const f of S.foes) {
        if (f.type !== "M" || !f.on || f.dead || S.phase !== "play") continue;
        const side = Math.sign(f.x - camX),
          gap = Math.abs(f.x - camX) - half;
        if (gap < -0.2) continue;
        const x = camX + side * (half - 0.35);
        let y = S.y;
        for (let b = 1; b < f.late && b <= S.past.length; b++) {
          const q = S.past[S.past.length - b];
          if (Math.abs(q.x - x) > 0.4) continue;
          y = q.y;
          break;
        }
        const k = cl(1 - gap / 20);
        one(
          x - side * Math.sin(time * 3) * 0.08,
          y + 0.35 + Math.abs(Math.sin(time * 6)) * 0.1,
          0.5 + 0.5 * k,
          98,
          -side,
          (time * 0.6) % 1 < 0.05,
          1,
          false,
          0,
          look(0.6),
        );
      }
    }
    return { reset, draw, mimic, peek, event: e => ON[e.k]?.(e) };
  }
  g.ECHO = { create, door, glow, pairOf, CHASE, PALE };
})(globalThis);
