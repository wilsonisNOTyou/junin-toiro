/* 1つの面の絵。動かない世界(world.js)の上に、鐘・きのこ・とびら・橋・花・雑音などの動く物をのせる。
   空の面だけのしかけは gadgets.js、街の面だけのしかけは glass.js、雪の谷だけのしかけは echo.js、
   湖だけのしかけは mirror.js、城だけのしかけは quiet.js。
   見た目だけで、当たりの決まりは sim.js が持つ */
(function (g) {
  const THREE = g.THREE,
    { PX, hash, Builder, WHITE, material, dotGeometry } = g.VOXEL,
    { ART, ECHO, PRESS, MIMIC, POOL, THIN, pal, cl, mix, ease, place, inst, unit, beam, figure, Actor } = g.FX,
    LV = g.LEVEL,
    SIM = g.SIM,
    COL = new THREE.Color(),
    SOLID = { under: true, back: true };

  function create(parent, L, bits, rings) {
    const root = new THREE.Group(),
      night = L.stage.theme === "night",
      dawn = L.stage.theme === "dawn",
      sky = L.stage.theme === "sky",
      dusk = L.stage.theme === "dusk",
      snow = L.stage.theme === "snow",
      lake = L.stage.theme === "lake",
      castle = L.stage.theme === "castle",
      // 昼・夜・夜明けと夕やけ・空・雪で変わる物
      by = (day, moon, sun, high = day, cold = moon) => (night ? moon : dawn || dusk ? sun : sky ? high : snow ? cold : day),
      W = lake ? g.LAKE.build(L) : g.WORLD.build(L, g.SONG.SONGS[L.stage.song] || g.SONG.TITLE),
      dots = (geo, em = 0.12, life = 1) => {
        const m = new THREE.Mesh(geo, material("dots", { em, life }));
        root.add(m);
        return m;
      },
      box = (b, o = {}, shadow = true) => {
        const m = new THREE.Mesh(b.geometry(), material("tile", { life: -1, ...o }));
        m.castShadow = m.receiveShadow = shadow;
        root.add(m);
        return m;
      };
    parent.add(root);
    root.add(W.root);
    const brick = by("brick", "brick", "brickD", "brickM", "brickI"),
      slab = by("slab", "slab", "slabD", "slabM", "slabI"),
      props = new Builder(), // 動かない小物は、1つにまとめる
      GOLD = ["#ffd83a", "#fff6c0", "#ffb03a"];

    // ---- 床と板 ----
    const tiles = t => {
      const a = [];
      for (let x = 0; x < L.w; x++) for (let y = L.y0; y < L.y0 + L.h; y++) if (L.at(x, y) === t) a.push({ x, y, k: LV.KEY(x, y) });
      return a;
    };
    const cracked = tiles(LV.CRACK),
      planks = tiles(LV.CRUMBLE),
      boards = tiles(LV.PLANK),
      plankGeo = new Builder()
        .box(0, -0.36, 0, 0.94, 0.36, 3, "wood", by(WHITE, "#a8a4e0", "#ffcfc0", "#fff0f4"), { ...SOLID, low: 0.7 })
        .geometry();
    const crackIm = inst(root, unit("crack", 1, 6), material("tile", { life: -1 }), cracked.length, true),
      plankIm = inst(root, plankGeo, material("tile", { life: -1 }), planks.length, true),
      boardIm = inst(root, plankGeo, material("tile", { life: -1 }), boards.length, true);
    crackIm.material.userData.em.value = by(0, 0.1, 0.05);
    boards.forEach((b, i) => place(boardIm, i, b.x + 0.5, b.y + 1, -0.5, 1.06, 1, 1));
    // かくれたひび。見つかるまでは、まわりの床と、見分けがつかない
    const veils = tiles(LV.VEIL),
      veilIm = inst(
        root,
        new Builder().box(0, -0.5, 0, 1, 1, 6, "sideK", WHITE, { top: "floorK", under: true, low: 0.95 }).geometry(),
        material("tile", { life: -1 }),
        veils.length,
        true,
      );
    const splitIm = inst(root, unit("crack", 1, 6), material("tile", { em: 0.1 }), veils.length, true);
    // かくれた足場。見つかると、桃色と金の板がとび出す
    const secrets = L.hidden.map(h => ({ ...h, s: 0, v: 0, veil: L.at(h.x, h.y) === LV.VEIL })),
      secretIm = inst(
        root,
        new Builder()
          .box(0, -0.3, -0.5, 0.98, 0.3, 3, "plain", "#ff9fd0", { ...SOLID, low: 0.72 })
          .box(0, -0.36, 1.02, 0.98, 0.16, 0.14, "gold", WHITE, { ...SOLID, em: 0.25 })
          .box(0, -0.02, -0.5, 0.36, 0.05, 0.36, "plain", "#fff0fa", { em: 0.5 })
          .geometry(),
        material("tile", { em: 0.32 }),
        L.hidden.length,
        true,
      );

    // ---- 鐘・スポットライト・立て札・灯り ----
    const bells = [],
      lights = [];
    const bellGeo = dotGeometry(ART.bell, pal("#ffc93a", "#7a4412", "#fff3b0"), [0, 2, 3, 3.8, 4.4, 4.8, 5]);
    bellGeo.translate(0, -12 * PX, 0);
    for (const b of L.bells) {
      props
        .box(b.x - 0.85, b.y, -1.9, 0.2, 2.9, 0.2, "bark")
        .box(b.x + 0.85, b.y, -1.9, 0.2, 2.9, 0.2, "bark")
        .box(b.x, b.y + 2.75, -1.9, 2.3, 0.22, 0.34, "wood")
        .box(b.x, b.y + 2.97, -1.9, 1.7, 0.16, 0.5, by("leafR", "leafT", "leafC", "leafW", "snow"))
        .box(b.x - 0.85, b.y, -1.9, 0.42, 0.25, 0.42, brick)
        .box(b.x + 0.85, b.y, -1.9, 0.42, 0.25, 0.42, brick);
      const m = dots(bellGeo, 0.1, -1);
      m.position.set(b.x, b.y + 2.72, -1.9);
      m.scale.setScalar(1.55);
      m.castShadow = true;
      bells.push({ m, mat: m.material, swing: 0 });
    }
    const starGeo = dotGeometry(ART.star, pal("#ffd83a", "#3a4a86", "#fff8d0"), THIN);
    for (const l of L.lights) {
      const m = beam(root, "#fff0b8", 0.5, 1.35, 9, 0.5);
      m.position.set(l.x, l.y, -0.1);
      const s = dots(starGeo, 0.45);
      s.position.set(l.x, l.y + 2.6, -0.1);
      s.scale.setScalar(1.25);
      lights.push({ m, s });
      props.box(l.x, l.y - 0.02, -0.2, 2.5, 0.06, 2, "gold", "#fff6d8", { em: 0.35 });
    }
    // 立て札には、だれの技のことかが分かるように、その子をのせる
    const signs = L.signs.map(s => {
      const n = g.WORDS.sign(L.no, s.id, SIM.TEAM).who.length,
        w = n > 1 ? 0.4 + n * 0.95 : 1.5;
      props
        .box(s.x, s.y, -1.85, 0.2, 1.2, 0.16, "bark")
        .box(s.x, s.y + 0.95, -1.8, w, 1.25, 0.16, "wood", "#ffe9c8", { em: by(0, 0.12, 0.05) })
        .box(s.x, s.y + 2.16, -1.8, w + 0.16, 0.1, 0.24, "bark")
        .box(s.x, s.y + 0.88, -1.8, w + 0.16, 0.1, 0.24, "bark");
      return { ...s, minis: [] };
    });
    const mini = (geo, x, y, s) => {
      const m = dots(geo, by(0.12, 0.3, 0.2));
      m.position.set(x, y, -1.52);
      m.scale.setScalar(s);
      m.castShadow = true;
      return m;
    };
    const icons = {};
    // だれの札でもないときの印 [絵, 大きさ, 下からの高さ]
    const ICON = {
      right: [() => dotGeometry(ART.right, pal("#ff8a5c", "#5e3218"), THIN), 1.25, 1.3],
      up: [() => dotGeometry(ART.right, pal("#ff8a5c", "#5e3218"), THIN), 1.1, 1.3],
      down: [() => dotGeometry(ART.right, pal("#ff8a5c", "#5e3218"), THIN), 1.1, 1.3],
      clock: [() => clockGeo(ART.watch), 0.3, 1],
      light: [() => dotGeometry(ART.shield, SHIELD, THIN), 1.3, 1.08],
      eye: [() => dotGeometry(ART.eye, { "#": "#fff6e4", o: "#4a2c1c", w: "#ffffff", p: "#e0a050" }, THIN), 1.35, 1.2],
      note: [() => dotGeometry(ART.note2, pal("#ffc93a", "#7a3c10"), THIN), 1.3, 1.2],
      echo: [() => dotGeometry(ART.echo, ECHO, THIN), 1.3, 1.1],
      press: [() => dotGeometry(ART.press, PRESS, THIN), 1.15, 1.04],
      twin: [() => dotGeometry(ART.bell, pal("#7ff4ff", "#2a3f86", "#ffffff"), THIN), 1.25, 1.08],
      mimic: [() => dotGeometry(ART.mimic, MIMIC, THIN), 1.35, 1.1],
      wave: [() => dotGeometry(ART.wave, { o: "#3a3266", p: "#8a83ae", w: "#ffffff" }, THIN), 1.3, 1.12],
      ...Object.fromEntries(["dive", "gleam", "lily", "whirl"].map(k => [k, [() => dotGeometry(ART[k], POOL, THIN), 1.3, 1.12]])),
      ...Object.fromEntries([..."SATB"].map(p => [p, [() => g.GLASS.plate(p), 1.35, 1.12]])), // 声のガラスの字
    };
    const SHIELD = { "#": "#f2f8ff", o: "#44639a", w: "#ffffff", p: "#86ccff" },
      clockGeo = art => dotGeometry(art, { "#": "#fff4dc", s: "#f0dcc0", o: "#5a3550", g: "#f0b84a", h: "#5a3550" }, [0, 1.2, 2, 2.4]);
    const lamps = L.lamps.map(l => {
      props
        .box(l.x, l.y, -1.7, 0.5, 0.18, 0.5, "slab")
        .box(l.x, l.y + 0.18, -1.7, 0.16, 1.5, 0.16, "bark")
        .box(l.x, l.y + 1.62, -1.7, 0.62, 0.12, 0.62, "brick")
        .box(l.x, l.y + 2.34, -1.7, 0.74, 0.14, 0.74, "brick")
        .box(l.x, l.y + 2.48, -1.7, 0.3, 0.16, 0.3, "gold");
      const m = box(new Builder().box(0, 0, 0, 0.44, 0.6, 0.44, "plain", "#ffd98a", SOLID), { life: 1, em: 0 }, false);
      m.position.set(l.x, l.y + 1.74, -1.7);
      return { ...l, m, on: 0, lit: false };
    });

    // ---- はねるきのこ(2マスで1本。たてに積んであれば、柄の長いきのこ) ----
    const caps = tiles(LV.MUSH)
        .filter(t => L.at(t.x - 1, t.y) !== LV.MUSH && L.at(t.x, t.y + 1) !== LV.MUSH)
        .map(t => {
          let y = t.y;
          while (L.at(t.x, y - 1) === LV.MUSH) y--;
          if (y < t.y) props.box(t.x + 1, y, 0, 1, t.y - y, 1, "plain", "#fff0d8", { low: 0.6 });
          return { x: t.x + 1, y: t.y, s: 1, v: 0 };
        }),
      capB = new Builder();
    if (dawn) {
      // 時計の街では、きのこのかわりに、大きなばね
      capB.box(0, 0, 0, 1.7, 0.12, 1.7, "brass", WHITE, { low: 0.8 });
      for (let i = 0; i < 4; i++)
        capB.box(0, 0.17 + i * 0.15, 0, i % 2 ? 1 : 1.24, 0.08, i % 2 ? 1 : 1.24, "plain", i % 2 ? "#a99ac0" : "#ece6f6", {
          ...SOLID,
          low: 0.8,
        });
      capB
        .box(0, 0.3, 0, 0.3, 0.5, 0.3, "plain", "#7a6a94", { low: 0.8 })
        .box(0, 0.76, 0, 2.3, 0.12, 2.3, "brass", WHITE, { ...SOLID, low: 0.8 })
        .box(0, 0.86, 0, 2.06, 0.14, 2.06, "plain", "#ff6a70", { low: 0.85 });
      for (const [w, d] of [[1.1, 0.34], [0.34, 1.1]]) capB.box(0, 0.98, 0, w, 0.04, d, "plain", "#fff2e0", { em: 0.2 }); // prettier-ignore
      for (const x of [-0.7, 0, 0.7]) capB.box(x, 0.78, 1.17, 0.2, 0.08, 0.05, "plain", "#fff2e0", { em: 0.3 });
    } else {
      capB
        .box(0, 0, 0, 0.86, 0.5, 0.86, "plain", "#fff0d8", { low: 0.7 })
        .box(0, 0.38, 0, 2, 0.14, 2.1, "plain", "#ffe2c0", { ...SOLID, low: 0.7 })
        .box(0, 0.5, 0, 2.5, 0.26, 2.6, "plain", "#e8404a", { low: 0.74 })
        .box(0, 0.76, 0, 2, 0.24, 2.1, "plain", "#f4525a", { low: 0.9 });
      for (const [x, y, z, w, h, d] of [
        [-0.75, 0.52, 1.31, 0.42, 0.2, 0.06],
        [0.25, 0.54, 1.31, 0.5, 0.2, 0.06],
        [0.95, 0.52, 1.31, 0.24, 0.2, 0.06],
        [-0.3, 0.78, 1.06, 0.36, 0.2, 0.06],
        [0.62, 0.78, 1.06, 0.3, 0.2, 0.06],
        [-0.5, 0.98, 0.3, 0.5, 0.05, 0.5],
        [0.45, 0.98, -0.3, 0.6, 0.05, 0.6],
        [0.2, 0.98, 0.7, 0.34, 0.05, 0.34],
      ])
        capB.box(x, y, z, w, h, d, "plain", "#ffffff", { ...SOLID, low: 0.95, em: 0.2 });
    }
    const capIm = inst(root, capB.geometry(), material("tile", { life: -1, em: by(0.1, 0.3, 0.14) }), caps.length, true);

    // ---- チクとタクの足場。出ていない間は、わくだけが見える ----
    const beats = [
      [LV.TICK, "#ff9548"],
      [LV.TOCK, "#54c4f4"],
    ].map(([t, c]) => {
      const list = tiles(t),
        plate = new Builder()
          .box(0, -0.34, -0.5, 0.97, 0.34, 3, "brass", "#ffe8d0", { ...SOLID, low: 0.7 })
          .box(0, -0.3, 1.03, 0.97, 0.2, 0.1, "plain", c, { ...SOLID, em: 0.4 })
          .box(0, -0.02, -0.5, 0.66, 0.05, 2.4, "plain", c, { em: 0.3 }),
        frame = new Builder();
      for (const [y, z] of [[-0.05, 1], [-0.34, 1], [-0.05, -2]]) frame.box(0, y, z, 0.6, 0.06, 0.06, "plain", c, { ...SOLID, em: 0.9 }); // prettier-ignore
      return {
        t,
        list,
        im: inst(root, plate.geometry(), material("tile", { life: 1, em: 0.12 }), list.length, true),
        ghost: inst(
          root,
          frame.geometry(),
          material("tile", { life: 1, em: 0.4, transparent: true, opacity: 0.55, depthWrite: false }),
          list.length,
        ),
        s: 0,
      };
    });

    // ---- ホワイトの守りの光。そばに、ホワイトがそっと立っている(空の面では、もう行列にいるので、台だけ) ----
    const wards = L.wards.map(q => {
      const m = dots(dotGeometry(ART.shield, SHIELD, [0, 1.6, 2.2]), 0.7),
        ray = beam(root, "#cfeaff", 0.35, 1.1, 7, 0.42),
        white = sky ? null : new Actor(root, "white", 0);
      ray.position.set(q.x, q.y, -0.1);
      if (white) white.glow = 0.45;
      props.box(q.x, q.y - 0.02, -0.2, 2, 0.06, 1.8, "slab", "#e8f4ff", { em: 0.3 });
      return { ...q, m, ray, white, k: 1 };
    });

    // ---- ブラウンの見張り。頭の上の4つの点は、にらんでいる残りの拍 ----
    const dogs = L.dogs.map(q => {
      const brown = new Actor(root, "brown", 0);
      props
        .box(q.x, q.y, -1.75, 2.5, 0.5, 1.3, brick, WHITE, { top: dawn ? "slabD" : "slab" })
        .box(q.x, q.y + 0.42, -1.75, 2.7, 0.12, 1.5, dawn ? "slabD" : "slab", WHITE, SOLID);
      const pips = [0, 1, 2, 3].map(i => {
        const m = box(new Builder().box(0, 0, 0, 0.26, 0.26, 0.2, "plain", "#ffc46a", { ...SOLID, low: 0.9 }), { life: 1 }, false);
        m.position.set(q.x + (i - 1.5) * 0.4, q.y + 2.75, -1.7);
        return m;
      });
      return { ...q, brown, pips };
    });

    // ---- 歯車と、塔の大きな時計。1拍ごとに、カチッと進む ----
    const gearGeo = W.gears.length && dotGeometry(ART.gear, { "#": "#d59a4a", w: "#f6cf86", o: "#6a3c3c" }, [0, 1.6, 2.2, 2.6]),
      gears = W.gears.map(q => {
        const m = dots(gearGeo, 0.06, -1);
        m.geometry.boundingSphere || m.geometry.computeBoundingSphere();
        // 絵の原点は下のはしなので、まん中でまわるように入れ子にする
        const G = new THREE.Group();
        root.add(G);
        G.add(m);
        m.position.y = -22 * PX;
        m.castShadow = m.receiveShadow = true;
        G.position.set(q.x, q.y, q.z);
        G.scale.setScalar(q.r / 1.375);
        return { ...q, G };
      });
    const tower = L.segs.find(s => s.tower),
      clock = tower && dawn, // 夜明けの面の塔だけが、時計塔
      dial =
        clock &&
        (() => {
          const G = new THREE.Group(),
            face = dots(clockGeo(ART.clock), 0.42, -1),
            hand = (w, h, c) => {
              const m = box(new Builder().box(0, -0.3, 0, w, h, 0.12, "plain", c, { ...SOLID, low: 0.9 }), { life: -1 }, false);
              G.add(m);
              return m;
            };
          face.position.y = -32 * PX;
          G.add(face);
          const hour = hand(0.17, 1.25, "#5a3550"),
            min = hand(0.11, 1.75, "#8a3a58");
          hour.position.z = 0.2;
          min.position.z = 0.28;
          G.position.set(tower.x + 19.2, tower.base + 23, -2.85);
          G.scale.setScalar(1.95);
          root.add(G);
          return { G, hour, min, a: 0 };
        })();
    // 遠くに見える時計塔。進むほど、近づいてくる
    const spire =
      clock &&
      (() => {
        const b = new Builder(),
          c = "#9676b0";
        b.box(0, -30, 0, 5, 38, 4, "plain", c, { low: 1 })
          .box(0, 7.6, 0, 5.8, 0.7, 4.6, "plain", "#b494c8", { low: 1 })
          .box(0, 1.6, 0, 5.6, 0.5, 4.4, "plain", "#b494c8", { low: 1 });
        for (let i = 0; i < 6; i++) b.box(0, 8.3 + i, 0, 5 - i * 0.86, 1.02, 4 - i * 0.7, "plain", "#6e4a92", { low: 0.95 });
        b.box(0, 14.2, 0, 0.3, 1.8, 0.3, "plain", "#ffd98a", { em: 0.6 });
        for (const [y, w] of [[-1.9, 1.6], [-1.4, 2.6], [-0.9, 3], [1.1, 2.6], [1.6, 1.6]]) b.box(0, 4.6 + y, 2.05, w, 0.52, 0.2, "plain", "#ffe9b8", { em: 0.75 }); // prettier-ignore
        b.box(0, 4.2, 2.05, 3.3, 1.52, 0.2, "plain", "#ffe9b8", { em: 0.75 })
          .box(0, 4.8, 2.2, 0.26, 1.5, 0.1, "plain", c)
          .box(0.5, 4.75, 2.2, 1.1, 0.26, 0.1, "plain", c);
        for (const y of [-3, -8]) b.box(0, y, 2.05, 1, 2.2, 0.2, "plain", "#ffd98a", { em: 0.5 });
        const m = box(b, { life: -1, fog: false }, false);
        m.frustumCulled = false;
        return m;
      })();

    // ---- とびらと橋。ひもをひくと動く。self なら、ひくおばけがいない(イエローの手だけがひける)。
    // 空の面には、四つの鈴であく門と、10人がそろうとかかる虹の橋もある ----
    const barGeo = new Builder()
      .box(0, -0.34, -0.5, 0.95, 0.34, 3.2, "plain", WHITE, { ...SOLID, low: 0.72 })
      .box(0, -0.02, -0.5, 0.66, 0.05, 2.8, "plain", WHITE, { em: 0.3 })
      .geometry();
    const helps = L.helps.map(h => {
      const xs = h.tiles.map(t => t.x),
        ys = h.tiles.map(t => t.y),
        a = Math.min(...xs),
        b = Math.max(...xs) + 1,
        c = Math.min(...ys),
        d = Math.max(...ys) + 1,
        q = { ...h, a, b, c, d, k: 0, duck: 1, pull: 0 };
      // ひもをつるす柱
      if (h.by === "cord") {
        props
          .box(h.sx - 0.7, h.y, -2.1, 0.22, 3.3, 0.22, "bark")
          .box(h.sx - 0.25, h.y + 3.1, -2.1, 1.3, 0.2, 0.22, "bark")
          .box(h.sx - 0.7, h.y, -2.1, 0.5, 0.26, 0.5, brick);
        q.cord = box(
          new Builder()
            .box(0, -1.4, 0, 0.09, 1.4, 0.09, "plain", "#ffe9c8", { ...SOLID, em: 0.1 })
            .box(0, -1.72, 0, 0.34, 0.34, 0.2, "gold", WHITE, { ...SOLID, em: 0.3 }),
        );
      }
      // おばけがかくれる木。茂みのうしろに、ひとり入れる
      const leaf = night ? "leafN" : "leafG";
      if (!h.self)
        props
          .box(h.x + 0.5, h.y - 0.2, -2.7, 0.7, 3.2, 0.7, "bark")
          .box(h.x + 0.3, h.y + 2.7, -2.5, 3.2, 1.3, 1.8, leaf, WHITE, { ...SOLID, low: 0.6 })
          .box(h.x + 0.2, h.y + 3.9, -2.5, 2.2, 0.9, 1.5, leaf, WHITE, { ...SOLID, low: 0.7 })
          .box(h.x, h.y, -1.25, 2.3, 0.75, 0.8, "leafT", WHITE, { low: 0.55 })
          .box(h.x - 0.2, h.y + 0.7, -1.25, 1.5, 0.35, 0.7, "leafT", WHITE, { low: 0.8 });
      if (h.bridge) {
        for (const x of [a - 0.35, b + 0.35])
          props
            .box(x, d, 0.75, 0.24, 1.1, 0.24, by("bark", "bark", "bark", "slabM", "brickI"))
            .box(x, d, -1.75, 0.24, 1.1, 0.24, by("bark", "bark", "bark", "slabM", "brickI"))
            .box(x, d + 1.1, 0.75, 0.32, 0.14, 0.32, by("gold", "gold", "gold", "gold", "snow"));
        q.im = inst(root, sky || snow ? barGeo : plankGeo, material("tile", { life: 1, em: snow ? 0.5 : 0.18 }), h.tiles.length, true);
        // 虹の橋: 板が、端から順に10人の声の色になっている。オーロラの橋は、青緑から、むらさきへ
        if (sky) q.tint = h.tiles.map(t => new THREE.Color(g.ISLES.BOW[Math.floor(((t.x - a) / (b - a)) * 10)][1]));
        else if (snow) q.tint = h.tiles.map(t => g.ECHO.glow((t.x + 0.5 - a) / (b - a)));
      } else if (snow) q.door = box(g.ECHO.door(b - a, d - c), { em: 0.14, transparent: true, opacity: 0.9 });
      else {
        const w = b - a,
          D = new Builder();
        for (let i = 0; i < w * 2; i++)
          D.box(
            i * 0.5 + 0.25,
            0,
            0,
            0.47,
            d - c,
            5.7,
            by("bark", "bark", "bark", "plain"),
            i % 2 ? by(WHITE, "#e8d8ff", "#ffd8d0", "#f7f2ff") : by("#e8dccc", "#d0c0f0", "#e8b8b8", "#e0d6f0"),
            { ...SOLID, low: 0.7 },
          );
        for (const y of [0.25, d - c - 0.5]) D.box(w / 2, y, 2.88, w, 0.22, 0.1, "gold", WHITE, { ...SOLID, em: 0.15 });
        if (h.by === "cord") D.box(w / 2, (d - c) / 2 - 0.2, 2.9, 0.4, 0.4, 0.16, "gold", WHITE, { ...SOLID, em: 0.3 });
        q.door = box(D);
      }
      if (!h.self) {
        q.ghost = new Actor(root, "yellow", 0);
        q.ghost.glow = 0.5;
      }
      return q;
    });

    // ---- フクロウ。高い枝から、宝のほうを見る ----
    const owls = L.owls.map(o => {
      const base = W.tops(Math.floor(o.x));
      props
        .box(o.x + 0.9, base - 0.3, -2.75, 0.6, o.y - base + 2.6, 0.6, "bark", "#b0a8e8", { low: 0.45 })
        .box(o.x + 0.1, o.y - 0.2, -2.4, 2.2, 0.2, 0.3, "bark", "#b0a8e8", SOLID)
        .box(o.x + 1.5, o.y + 1.5, -2.75, 1.3, 0.2, 0.26, "bark", "#b0a8e8", SOLID)
        .box(o.x + 2, o.y + 1.65, -2.75, 0.9, 0.5, 0.7, snow ? "leafI" : "leafT", WHITE, SOLID)
        .box(o.x + 0.9, o.y + 2.2, -2.75, 1.5, 0.8, 1.2, snow ? "leafJ" : "leafN", WHITE, { ...SOLID, low: 0.6 });
      const body = new THREE.Group(),
        m = dots(figure("navy"), 0.3, 0),
        eyes = box(
          new Builder()
            .box(-0.35, -0.13, 0.26, 0.26, 0.26, 0.05, "plain", "#ffd040", { ...SOLID, em: 1.1 })
            .box(0.35, -0.13, 0.26, 0.26, 0.26, 0.05, "plain", "#ffd040", { ...SOLID, em: 1.1 })
            .box(-0.31, -0.07, 0.29, 0.1, 0.14, 0.04, "plain", "#101430", SOLID)
            .box(0.31, -0.07, 0.29, 0.1, 0.14, 0.04, "plain", "#101430", SOLID),
          { life: 1 },
          false,
        );
      eyes.position.y = 1.22;
      body.add(m, eyes);
      body.position.set(o.x, o.y, -2.3);
      body.scale.setScalar(0.72);
      root.add(body);
      return { ...o, body, eyes, turn: 0 };
    });
    const more = (sky ? g.GADGETS : dusk ? g.GLASS : snow ? g.ECHO : lake ? g.MIRROR : castle ? g.QUIET : null)?.create({
        root,
        L,
        W,
        bits,
        rings,
        props,
        dots,
        box,
        helps,
      }),
      thorny = g.GADGETS.thorny({ root, L }), // いばらと、雑音のとげ
      propMesh = box(props);
    propMesh.frustumCulled = false;

    // ---- かけら・宝・雑音 ----
    const gemIm = inst(
        root,
        dotGeometry(ART.gem, pal("#ffc93a", "#8a4c12", "#fffbe0"), [0, 1.4, 1.9]),
        material("dots", { em: 0.5 }),
        L.gems.length,
      ),
      // 宝。gold は、はじめて見つける宝、pale は、前にも見つけた宝
      crowns = L.treasures.map(q => {
        const [gold, pale] = [
          ["#ffd040", "#7a3c10", "#fff8d0"],
          ["#b9c4de", "#46507a", "#ffffff"],
        ].map(k => {
          const m = dots(dotGeometry(ART.crown, pal(...k), [0, 2, 2.8]), 0.55);
          m.castShadow = true;
          m.visible = false;
          return m;
        });
        return { ...q, gold, pale, s: 0, v: 0 };
      });
    const foeIm = inst(root, unit("plain", 1, 1, { low: 0.75 }), material("tile", { flicker: true }), L.foes.length * 10 + 10, true),
      eyeIm = inst(root, unit("plain"), material("tile", { em: 1.2 }), L.foes.length * 2 + 2),
      handIm = inst(root, unit("plain", 1, 1, { y: 0 }), material("tile"), L.foes.filter(f => f.type === "k").length * 2); // 時計の雑音の針
    handIm.setColorAt(0, COL.set("#2a2038"));
    foeIm.setColorAt(0, COL.set("#fff"));
    eyeIm.setColorAt(0, COL.set("#fff"));
    // ブラウンににらまれて、石になった雑音。上にのれるので、上のふちを、にらみの色で光らせる
    const stoneIm = inst(
      root,
      new Builder()
        .box(0, 0, 0, 1, 0.86, 1, "rock", "#d8d2e6", { ...SOLID, low: 0.7 })
        .box(0, 0.86, 0, 1.08, 0.14, 1.06, "rockTop", "#fff2dc", { ...SOLID, low: 0.9, em: 0.1 })
        .box(0, 0.88, 0.54, 1.09, 0.08, 0.04, "plain", "#ffb45a", { ...SOLID, low: 1, em: 0.6 })
        .geometry(),
      material("tile"),
      L.foes.length,
      true,
    );
    const signFoe = L.no === 0 && L.signs.find(s => s.id === 2); // 1面の2つめの札には、雑音の見本をのせる

    // ---- ブルーの花。茎がのび、上に大きな花が開く ----
    const petals = new Builder();
    for (let i = 0; i < 6; i++) {
      // まん中から、6方向へ。外ほど高く、先はすこし垂れる
      const t = (i / 6) * Math.PI * 2 + 0.26,
        c = Math.cos(t),
        s = Math.sin(t);
      for (const [r, y, w, h, col] of [
        [0.28, -0.34, 0.5, 0.2, "#2f5cc8"],
        [0.58, -0.24, 0.58, 0.22, "#3a6ee0"],
        [0.88, -0.17, 0.5, 0.17, "#5c90ff"],
        [1.1, -0.24, 0.3, 0.14, "#9cc0ff"],
      ])
        petals.box(c * r, y, s * r, w, h, w * 0.9, "plain", col, { ...SOLID, low: 0.72, em: 0.1 });
      petals.box(c * 0.5, -0.03, s * 0.5, 0.2, 0.04, 0.2, "plain", "#e8f0ff", { em: 0.3 });
    }
    petals.box(0, -0.42, 0, 0.42, 0.3, 0.42, "plain", "#2f8f5a", SOLID).box(0, -0.1, 0, 0.4, 0.1, 0.4, "plain", "#fff6d0", { em: 0.5 });
    for (let i = 0; i < 4; i++)
      petals.box(Math.cos(i * 1.57 + 0.6) * 0.2, 0, Math.sin(i * 1.57 + 0.6) * 0.2, 0.07, 0.16, 0.07, "plain", "#ffd83a", { em: 0.6 });
    const petalGeo = petals.geometry(),
      stemGeo = new Builder().box(0, 0, 0, 0.24, 1, 0.24, "plain", "#48a85a", { low: 0.8 }).geometry(),
      leafGeo = new Builder()
        .box(0.3, 0, 0, 0.5, 0.12, 0.26, "plain", "#5cc070", SOLID)
        .box(0.68, 0.1, 0, 0.4, 0.1, 0.2, "plain", "#7cd88a", SOLID)
        .geometry(),
      flowerM = material("tile", { em: 0.38 });
    const pool = Array.from({ length: 7 }, () => {
      const G = new THREE.Group(),
        part = q => {
          const m = new THREE.Mesh(q, flowerM);
          m.castShadow = m.receiveShadow = true;
          G.add(m);
          return m;
        };
      G.visible = false;
      root.add(G);
      return {
        G,
        stem: part(stemGeo),
        head: part(petalGeo),
        mid: part(petalGeo), // こだまの種で、もう1段のびたときの、下の段の花
        leaves: [part(leafGeo), part(leafGeo), part(leafGeo)],
        id: 0,
        s: 1,
        v: 0,
        die: 0,
        h: 0,
      };
    });
    let seeds = [];

    // ---- 舞台の光 ----
    const showBeams = ["#ffd0a0", "#ff9a9a", "#ffb0dc", "#b8d0ff", "#9ff0c0", "#ffe9a8"].map((c, i) => {
      const m = beam(root, c, 0.3, 1.2, 8.4, by(0.42, 0.17, 0.2)); // うしろの月や朝日が見えるくらいに
      m.position.set(L.goal.x + [-5, -3, -1, 1, 3, 5][i], L.goal.y, -0.4);
      m.visible = false;
      return m;
    });

    // ばねの動き。s を 1 のほうへ戻す
    const spring = (q, to, dt, k = 260, d = 13) => {
      q.v += ((to - q.s) * k - q.v * d) * dt;
      q.s += q.v * dt;
    };
    const near = (list, x, y) => list.reduce((b, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(b.x - x, b.y - y) ? q : b));

    // 立て札の上の、小さな絵。今の4人に合わせる
    let read = "";
    function label(S) {
      read = S.team.join();
      for (const s of signs) {
        for (const m of s.minis) {
          root.remove(m);
          m.material.dispose();
        }
        const { who, icon } = g.WORDS.sign(L.no, s.id, S.team);
        s.minis = who.map((id, i, a) => mini(figure(id), s.x + (i - (a.length - 1) / 2) * 0.98, s.y + 0.98, 0.6));
        if (icon) {
          const [geo, k, up] = ICON[icon];
          s.minis = [mini((icons[icon] ||= geo()), s.x, s.y + up, k)];
          if (icon === "up" || icon === "down") {
            // 右向きの矢印を、まん中を軸にして回す
            const m = s.minis[0],
              d = icon === "up" ? 1 : -1;
            m.geometry.computeBoundingBox();
            const c = ((m.geometry.boundingBox.min.y + m.geometry.boundingBox.max.y) / 2) * k;
            m.rotation.z = (d * Math.PI) / 2;
            m.position.x += d * c;
            m.position.y += c;
          }
        }
      }
    }
    // 道の途中で手を貸す子は、隊に入ると、そこから消える。消えるときと、もどるときに、ぱっと光る
    const gone = {};
    function here(S, id, list) {
      const a = SIM.away(S, id);
      if (gone[id] !== undefined && gone[id] !== a)
        for (const q of list)
          for (let i = 0; i < 12; i++)
            bits.add({
              x: q.x,
              y: q.y + 0.9,
              z: -1.2,
              vx: Math.cos(i * 0.52) * 3,
              vy: Math.sin(i * 0.52) * 3 + 1,
              drag: 3,
              life: 0.55,
              s: 0.13,
              c: ["#ffffff", "#fff3b0", "#dfe6ff"][i % 3],
            });
      gone[id] = a;
      return !a;
    }

    // 面をはじめからにしたとき
    function reset(S) {
      for (const b of bells) b.swing = 0;
      for (const l of lamps) l.lit = false;
      for (const p of planks) p.s = 1;
      for (const h of secrets) h.s = h.v = 0;
      for (const c of crowns) c.s = c.v = 0;
      for (const h of helps) Object.assign(h, { k: 0, duck: 1, pull: 0, u: 0, last: null });
      for (const w of wards) w.k = 1;
      for (const f of pool) Object.assign(f, { id: 0, die: 0 });
      for (const m of showBeams) m.visible = false;
      if (more) more.reset(S);
      seeds = [];
      for (const id in gone) delete gone[id];
      label(S);
    }

    const ON = {
      bell: e => {
        bells[e.i].swing = 1;
      },
      found: e => {
        const h = secrets.find(h => h.k === e.at);
        h.v = 9;
        for (let i = 0; i < 4; i++)
          bits.add({
            x: e.x + (Math.random() - 0.5) * 0.9,
            y: e.y,
            z: 1,
            vy: 1 + Math.random() * 2,
            g: 2,
            life: 0.6,
            s: 0.1,
            c: i % 2 ? "#ff9fd0" : "#ffd83a",
          });
      },
      glint: e => {
        crowns[e.i].v = 8;
      },
      spring: e => {
        const c = near(caps, e.x, e.y - 1);
        c.s = e.big ? 0.35 : 0.5;
        c.v = 0;
      },
      open: e => {
        helps[e.i].pull = 1;
      },
      // 守りの光をもらう。ホワイトは、ぺこりとして、帰っていく
      ward: e => {
        const w = near(wards, e.x, e.y);
        w.k = 0.999;
        if (w.white) {
          w.white.squash(0.8);
          w.white.leap = 1;
        }
        for (let i = 0; i < 16; i++)
          bits.add({
            x: w.x,
            y: w.y + 1,
            z: 0.3,
            vx: Math.cos(i * 0.39) * 3.4,
            vy: Math.sin(i * 0.39) * 3.4 + 1,
            drag: 3,
            life: 0.7,
            s: 0.12,
            c: ["#ffffff", "#bfe6ff", "#fff3b0"][i % 3],
          });
      },
      // ブラウンが、にらむ
      glare: e => {
        const d = dogs[e.i];
        d.brown.squash(1.12);
        for (let i = 0; i < 2; i++)
          rings.add({
            x: d.x,
            y: d.y + 1,
            z: -1,
            from: 0.6,
            to: SIM.K.glareFar,
            life: 0.7,
            c: i ? "#fff0d0" : "#ffb45a",
            o: 0.45,
            flat: false,
            wait: i * 0.12,
          });
      },
      plant: e => {
        if (e.to !== null) seeds.push({ x: e.x, y: e.y, to: e.to, t: 0 });
      },
      dud: e => {
        seeds = [];
        for (let i = 0; i < 6; i++)
          bits.add({
            x: e.x,
            y: e.y + 0.1,
            z: 0.4,
            vx: (i - 2.5) * 0.9,
            vy: 3 + (i % 3),
            g: 14,
            life: 0.5,
            s: 0.1,
            vr: 6,
            c: i % 2 ? "#c89058" : "#8a5a34",
          });
      },
      bloom: e => {
        const f = pool.find(f => !f.id) || pool.reduce((a, b) => (a.die > b.die ? a : b));
        Object.assign(f, { id: e.id, x: e.x, y: e.y, s: 0.2, v: 0, die: 0, h: 0 });
        f.G.position.set(e.x, e.y, 0.05);
      },
      wilt: e => {
        const f = pool.find(f => f.id === e.id);
        if (f) f.die = 0.001;
      },
      hoot: e => {
        const o = near(owls, e.x, e.y);
        rings.add({ x: o.x, y: o.y + 0.9, z: -2, from: 0.5, to: 2.6, life: 0.8, c: "#a8b8ff", o: 0.8, flat: false });
        rings.add({ x: o.x, y: o.y + 0.9, z: -2, from: 0.5, to: 2.6, life: 0.8, c: "#a8b8ff", o: 0.8, flat: false, wait: 0.35 });
      },
    };

    // o: S 状態、a コマの間、dt、time、camX・camY カメラの位置、foePrev 雑音の前のコマの場所
    // half: 画面の横の半分(マス)
    function draw(S, { a, dt, time, camX, camY, half, foePrev, between, goal, goalT }) {
      const far = (x, r = 24) => Math.abs(x - camX) > r;
      if (S.team.join() !== read) label(S);
      S.gems.forEach((q, i) => {
        if (q.off || far(q.x)) return place(gemIm, i, 0, -99, 0, 0);
        place(gemIm, i, q.x, q.y + 0.28 + Math.sin(time * 2.4 + q.x) * 0.05, 0.05, 1.05, 1.05, 1.05, time * 1.9 + q.x * 0.6);
      });
      gemIm.instanceMatrix.needsUpdate = true;
      // 宝: 見つけると、とび出してまわる
      crowns.forEach((c, i) => {
        const q = S.treasures[i];
        const m = S.known?.has(i) ? c.pale : c.gold;
        if (!q.seen || q.got) c.s = c.v = 0;
        c.gold.visible = c.pale.visible = false;
        m.visible = q.seen && !q.got && !far(q.x);
        if (!m.visible) return;
        spring(c, 1.35, dt, 160, 10);
        m.scale.setScalar(Math.max(0.01, c.s));
        m.position.set(q.x, q.y + 0.3 + Math.sin(time * 2.2) * 0.08, 0.05);
        m.rotation.y = Math.sin(time * 1.8) * 0.9;
        if (Math.random() < dt * 5)
          bits.add({
            x: q.x + (Math.random() - 0.5) * 1.6,
            y: q.y + 0.3 + Math.random() * 1.1,
            z: 0.5,
            vy: 0.5,
            life: 0.6,
            s: 0.09,
            c: GOLD[i % 3],
          });
      });
      // 雑音
      {
        let n = 0,
          e = 0,
          c = 0;
        const tick = Math.floor(time * 9),
          tone = []; // 白くない目の色
        // calm: おとなしくしている(色がうすく、ざらざら動かない)。clock: 時計の雑音なら、次に進む向き。
        // z: 奥行き、dye: 体の色、eye: 目の色
        const one = (x, y, s, seed, look, lid, stretch = 1, calm = false, clock = 0, { z: Z = 0.3, dye, eye } = {}) => {
          const y0 = y + s * 0.5 * stretch,
            step = calm ? 0 : tick,
            p = S.foes[seed]?.part, // 字のついた雑音は、声部の色がまざっている
            C = calm ? ["#c9c2de", "#e2dcf0", "#b3aacb"] : dye || ["#4c4660", p ? g.CITY.PART[p] : "#7d7698", "#38314a"];
          for (let k = 0; k < 10; k++) {
            const h = (j, r) => hash(seed * 31 + k, j, r ? step + k : 0),
              q = k ? s * (0.2 + h(1) * 0.26) : s;
            if (k) {
              const t = h(2) * 6.28 + (h(3, 1) - 0.5) * 0.7;
              place(
                foeIm,
                n,
                x + Math.cos(t) * s * 0.56,
                y0 + ((h(4) - 0.5) * s * 1.05 + (h(5, 1) - 0.5) * 0.1) * stretch,
                Z + Math.sin(t) * s * 0.5,
                q,
              );
            } else place(foeIm, n, x + (h(6, 1) - 0.5) * 0.05, y0, Z, q, q * (1 + (h(7, 1) - 0.5) * 0.07) * stretch, q);
            foeIm.setColorAt(n++, COL.set(C[k % 3]));
          }
          if (clock && !lid) {
            // 目のかわりに、文字ばんと針。長い針は、次に進むほうを指す
            const z = 0.3 + s * 0.56,
              cy = y0 + s * 0.04;
            place(eyeIm, e++, x, cy, z, s * 0.62, s * 0.62, s * 0.1);
            place(handIm, c++, x, cy, z + s * 0.07, s * 0.1, s * 0.27, s * 0.06, 0, -clock * Math.PI * 0.5);
            place(handIm, c++, x, cy, z + s * 0.07, s * 0.1, s * 0.2, s * 0.06, 0, 0);
            return;
          }
          for (const d of [-1, 1]) {
            if (eye) tone[e] = eye;
            place(
              eyeIm,
              e++,
              x + look * s * 0.17 + d * s * 0.2,
              y0 + s * 0.08,
              Z + s * 0.56,
              s * (lid ? 0.24 : 0.15),
              s * (lid ? 0.05 : 0.28),
              s * 0.1,
            );
          }
        };
        const spiky = [],
          lettered = [];
        S.foes.forEach((f, i) => {
          if (!f.stone || f.dead || far(f.x)) place(stoneIm, i, 0, -99, 0, 0);
        });
        S.foes.forEach((f, i) => {
          if (far(f.x)) return;
          const big = f.type === "X" ? 1.2 : 0.78;
          if (f.dead) {
            // とげの雑音は、またわく前に、うすく、だんだん大きくなって見えてくる
            const k = 1 - (SIM.K.regrow - f.gone) / SIM.K.regrowSign;
            if (f.gone && k > 0) one(f.x + Math.sin(time * 40) * 0.05 * k, f.y, big * (0.12 + 0.5 * k), i, 0, true, 1, true);
            return;
          }
          const [x, y] = between(foePrev[i], f.x, f.y, a);
          if (f.part) lettered.push({ i, x, y, s: big, part: f.part });
          if (f.stone) {
            // もうすぐ動きだすときは、ふるえて、もとの姿がちらちら見える
            const [half, , ride] = SIM.SIZE(f),
              h = f.type === "X" || f.type === "M" ? 1.25 : 0.8,
              stir = f.stone < 60,
              dx = stir ? Math.sin(time * 60) * 0.04 : 0;
            if (stir && f.stone % 16 < 6) {
              place(stoneIm, i, 0, -99, 0, 0);
              one(x + dx, y, big, i, 0, true);
              if (f.type === "X") spiky.push({ x: x + dx, y, s: big });
            } else {
              place(stoneIm, i, x + dx, y, 0.2, Math.max(half, ride) * 2, h, h * 1.5);
              for (const d of [-1, 1]) place(eyeIm, e++, x + dx + d * h * 0.28, y + h * 0.5, 0.2 + h * 0.76, h * 0.26, h * 0.06, 0.06);
            }
            if (zees[i]) zees[i].visible = false;
            return;
          }
          if (f.type === "X") spiky.push({ x, y, s: big });
          if (f.type === "M") return more.mimic(f, i, x, y, time, one);
          const sleep = f.type === "z" && !f.awake,
            walk = f.type === "w" || (f.type === "z" && f.awake),
            hop = walk ? Math.abs(Math.sin(time * 7 + i)) * 0.1 : 0,
            v = foePrev[i] ? (f.y - foePrev[i].y) * 60 : 0,
            calm = f.calm > 0,
            st =
              sleep || calm
                ? 0.86 + Math.sin(time * 1.8 + i) * 0.05
                : f.type === "j"
                  ? cl(1 + Math.abs(v) * 0.025 - (f.y - f.y0 < 0.02 ? 0.16 : 0), 0.8, 1.3)
                  : 1;
          one(
            x,
            y + (calm ? 0 : hop),
            big,
            i,
            sleep ? 0 : cl((S.x - x) * 0.4, -1, 1),
            sleep || calm || (f.type !== "k" && (time * 0.7 + i * 0.37) % 1 < 0.05),
            st,
            calm && !(f.calm < 60 && f.calm > 2 && f.calm % 12 < 6), // もうすぐ動きだすときは、ちらちらする
            f.type === "k" ? f.dir : 0,
          );
          if (sleep) {
            const m = (zees[i] ||= zee()),
              u = (time * 0.45 + i * 0.3) % 1;
            m.visible = true;
            m.position.set(x + 0.45 + u * 0.35, y + 0.9 + u * 0.9, 0.6);
            m.scale.setScalar(Math.sin(u * Math.PI) * 1.1 + 0.01);
          } else if (zees[i]) zees[i].visible = false;
        });
        for (const i in zees) if (S.foes[i] && (S.foes[i].dead || far(S.foes[i].x))) zees[i].visible = false;
        if (signFoe && S.phase !== "tour") one(signFoe.x, signFoe.y + 1.22, 0.42, 99, Math.sin(time), false);
        if (more?.peek) more.peek(S, { camX, half, time }, one);
        thorny.spikes(spiky, time);
        if (more?.letters) more.letters(S, lettered, { dt, time });
        stoneIm.instanceMatrix.needsUpdate = true;
        foeIm.count = n;
        eyeIm.count = e;
        handIm.count = c;
        for (let i = 0; i < c; i++) handIm.setColorAt(i, COL.set("#2a2038"));
        for (let i = 0; i < e; i++) eyeIm.setColorAt(i, COL.set(tone[i] || "#ffffff"));
        for (const m of [foeIm, eyeIm, handIm]) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      }
      // 床と板
      cracked.forEach((c, i) => place(crackIm, i, c.x + 0.5, c.y + 0.5, 0, S.broken.has(c.k) ? 0 : 1));
      crackIm.instanceMatrix.needsUpdate = true;
      veils.forEach((c, i) => {
        const on = S.found.has(c.k);
        place(veilIm, i, c.x + 0.5, c.y + 0.5, 0, on ? 0 : 1);
        place(splitIm, i, c.x + 0.5, c.y + 0.5, 0, on && !S.broken.has(c.k) ? 1 : 0);
      });
      veilIm.instanceMatrix.needsUpdate = splitIm.instanceMatrix.needsUpdate = true;
      planks.forEach((p, i) => {
        const c = S.crumble.get(p.k);
        p.s = c && c.down && c.t > 60 ? 0 : mix(p.s ?? 1, 1, ease(dt, 9));
        const f = c && c.down ? (c.t - 26 + a) / 60 : 0,
          q = c && !c.down ? Math.sin(c.t * 1.9 + i) * 0.05 * Math.min(1, c.t / 8) : 0;
        place(plankIm, i, p.x + 0.5 + q, p.y + 1 + q * 0.6 - f * f * 20, -0.5, p.s, p.s, p.s, 0, f * (i % 2 ? 1.3 : -1.3) + q);
      });
      plankIm.instanceMatrix.needsUpdate = true;
      let hint = null,
        seen = 0;
      secrets.forEach((h, i) => {
        const on = S.found.has(h.k);
        if (on) {
          if (h.s !== 1 || h.v) spring(h, 1, dt, 220, 12);
          if (Math.abs(h.s - 1) < 0.002 && Math.abs(h.v) < 0.02) h.s = ((h.v = 0), 1);
        } else {
          h.s = h.v = 0;
          if (!far(h.x, 11) && Math.random() < 1 / ++seen) hint = h; // 見えているうちの1つを、くじで選ぶ
        }
        const s = Math.max(0, h.s);
        place(secretIm, i, h.x + 0.5, h.y + 1 + Math.sin(time * 2 + h.x * 0.5) * 0.015 - (1 - s) * 0.4, 0, h.veil ? 0 : s);
      });
      secretIm.instanceMatrix.needsUpdate = true;
      // まだ見つけていない足場は、ときどき小さく光る
      if (hint && Math.random() < dt * 7)
        bits.add({
          x: hint.x + Math.random(),
          y: hint.y + 0.85,
          z: Math.random() - 0.5,
          vy: 0.5,
          life: 0.9,
          s: 0.075,
          c: Math.random() < 0.5 ? "#ffc4e4" : "#fff0c0",
        });
      // きのこ
      caps.forEach((c, i) => {
        spring(c, 1, dt, 300, 9);
        const s = cl(c.s, 0.25, 1.5);
        place(capIm, i, c.x, c.y, 0, 1 + (1 - s) * 0.35, s, 1 + (1 - s) * 0.35);
      });
      capIm.instanceMatrix.needsUpdate = true;
      // 鐘と光
      bells.forEach((b, i) => {
        b.swing = Math.max(0, b.swing - dt / 2.6);
        b.m.rotation.z = Math.sin(time * 11) * 0.5 * b.swing * b.swing;
        b.mat.userData.em.value = S.cp >= i ? 0.34 + b.swing * 0.4 : by(0.1, 0.22, 0.16);
        b.mat.userData.life.value = S.cp >= i ? 1 : -1;
      });
      const silver = S.ch.silver;
      lights.forEach((l, i) => {
        const need = silver && !silver.star;
        l.m.material.opacity = silver ? (need ? 1 : 0.5) + Math.sin(time * 3) * 0.08 : 0.16;
        l.s.visible = !!silver;
        l.s.rotation.y = time * 1.6;
        l.s.position.y = L.lights[i].y + 2.7 + Math.sin(time * 2) * 0.1;
        l.s.scale.setScalar(need ? 1.45 : 1);
      });
      for (const l of lamps) {
        if (!l.lit && Math.abs(l.x - S.x) < 3 && Math.abs(l.y - S.y) < 4 && S.phase !== "goal") {
          l.lit = true;
          l.on = 0;
          for (let i = 0; i < 12; i++)
            bits.add({
              x: l.x,
              y: l.y + 2,
              z: -1.3,
              vx: Math.cos(i * 0.52) * 2.4,
              vy: Math.sin(i * 0.52) * 2.4,
              drag: 3,
              life: 0.6,
              s: 0.11,
              c: i % 2 ? "#ffd98a" : "#fff6d8",
            });
        }
        l.on = cl(l.on + (l.lit ? dt * 2.2 : -1), 0, 1);
        l.m.material.userData.em.value = l.on * (1.1 + Math.sin(time * 9 + l.x) * 0.06);
      }
      // とびら・橋・おばけ
      const ghosts = here(S, "yellow", helps.filter(h => h.ghost)); // prettier-ignore
      S.helps.forEach((q, i) => {
        const h = helps[i],
          show = Math.abs(h.x - camX) < 45;
        (h.door || h.im).visible = show;
        if (h.cord) h.cord.visible = show;
        if (h.ghost) h.ghost.root.visible = show && ghosts;
        if (!show) return;
        h.pull = Math.max(0, h.pull - dt / 0.7);
        if (h.cord) {
          h.cord.position.set(h.sx + 0.25, h.y + 3.1 - Math.sin(Math.min(1, h.pull * 1.3) * Math.PI) * 0.45, -2.1);
          h.cord.rotation.z = Math.sin(time * 1.3 + i) * 0.05;
        }
        // u: ボタンのとびらと橋が、動いている度合い(足がはなれると、もとにもどる)
        h.u = q.open ? Math.min(1, h.u + dt * 3) : Math.max(0, h.u - dt * 5);
        const weak = h.by === "press" && q.open && !q.who && !q.kept && q.hold < 28 && q.hold % 8 < 4; // もうすぐ、もどる
        if (h.bridge) {
          h.last ||= h.tiles.map(() => 0);
          h.tiles.forEach((t, n) => {
            if (q.open) h.last[n] = cl((q.open - n * 4) / 9);
            const u = q.open ? h.last[n] : h.last[n] * cl(h.u),
              e = 1 - (1 - u) * (1 - u);
            // 虹の橋は、立っている板が、少し沈んで光る
            const on = h.tint && S.ground && S.y === t.y + 1 && Math.abs(t.x + 0.5 - S.x) < 1.1 ? 1 : 0;
            if (h.tint) {
              h.press ||= h.tiles.map(() => 0);
              h.press[n] += (on - h.press[n]) * ease(dt, on ? 22 : 4);
              h.im.setColorAt(n, COL.copy(h.tint[n]).multiplyScalar((1 + h.press[n] * 0.7) * (weak ? 0.45 : 1)));
            }
            place(h.im, n, t.x + 0.5, t.y + 1 + (1 - e) * 1.6 - (h.tint ? h.press[n] * 0.08 : 0), -0.5, e, e, e, 0, (1 - e) * 0.9);
          });
          h.im.instanceMatrix.needsUpdate = true;
          if (h.tint) h.im.instanceColor.needsUpdate = true;
        } else {
          const u = h.by === "press" ? h.u : cl(q.open / 32);
          h.door.position.set(h.a, h.c + u * u * (3 - 2 * u) * (h.d - h.c) - (weak ? 0.12 : 0), 0);
        }
        if (!h.ghost) return;
        const out = q.open ? q.open < 100 : q.t > SIM.K.shy;
        h.k += ((q.open ? (out ? 1 : 0) : cl((q.t - SIM.K.shy) / 32)) - h.k) * ease(dt, q.open ? 7 : 16);
        h.duck += ((out || q.t > 0 || h.k > 0.05 ? 0 : 1) - h.duck) * ease(dt, 15);
        const walk = Math.abs(h.k - (h.k0 ?? h.k)) / Math.max(dt, 0.001),
          G = h.ghost,
          dir = Math.sign(h.sx - h.x) || 1;
        h.k0 = h.k;
        G.pose(dt, {
          x: mix(h.x, h.sx + 0.35 * -dir, h.k),
          y: h.y - h.duck * 1.7 + Math.sin(h.pull * Math.PI) * -0.25,
          z: mix(-1.95, -1.2, cl(h.k * 5)),
          face: q.open && !h.pull ? 0 : walk > 0.1 || q.t > SIM.K.shy ? dir * (q.open > 100 ? -1 : 1) : 0,
          ground: true,
          speed: 0,
          vy: 0,
          beat: time * 1.4,
          lean: h.pull ? -dir * 0.2 : 0,
        });
        if (ghosts && q.open > 6 && q.open < 80 && Math.random() < dt * 14)
          bits.add({
            x: G.root.position.x + (Math.random() - 0.5) * 1.4,
            y: h.y + 0.6 + Math.random() * 1.6,
            z: -0.8,
            vy: 0.8,
            life: 0.7,
            s: 0.1,
            c: Math.random() < 0.5 ? "#ffd440" : "#fff0a0",
          });
      });
      clockwork(S, { dt, time, camX, camY, far });
      thorny.draw(S, { a, time, camX });
      if (more) more.draw(S, { a, dt, time, camX, camY });
      const hoots = here(S, "navy", owls);
      for (const [i, o] of owls.entries()) {
        o.body.visible = hoots;
        const q = S.owls[i],
          t = S.treasures[q.q],
          call = q.t > 170; // 鳴いてから、すこしの間
        o.turn += ((call && t ? Math.sign(t.x - o.x) * 0.75 : cl((S.x - o.x) * 0.08, -0.5, 0.5)) - o.turn) * ease(dt, 6);
        o.body.rotation.y = o.turn;
        o.body.scale.set(0.72, 0.72 * (1 + (call ? Math.abs(Math.sin(time * 9)) * 0.07 : Math.sin(time * 1.7 + i) * 0.012)), 0.72);
        o.eyes.scale.y = (time * 0.31 + i * 0.4) % 1 < 0.04 ? 0.12 : 1; // まばたき
      }
      // 種と花
      seeds = seeds.filter(s => {
        s.t += dt;
        s.y -= 25 * dt;
        if (s.y <= s.to) return false;
        bits.add({ x: s.x, y: s.y, z: 0.4, life: 0.1, s: 0.3, c: "#ffe27a", vr: 9 });
        bits.add({ x: s.x, y: s.y + 0.3, z: 0.4, life: 0.25, s: 0.12, c: "#7aaaff" });
        return true;
      });
      for (const f of pool) {
        if (f.id && !f.die && !S.flowers.some(q => q.id === f.id)) f.die = 0.001;
        if (f.die) f.die += dt * 2;
        if (f.die > 1) f.id = f.die = 0;
        f.G.visible = f.id > 0;
        if (!f.G.visible) continue;
        const q = S.flowers.find(q => q.id === f.id);
        if (q) f.h = mix(q.h0, q.h, a);
        spring(f, 1, dt, 200, 11);
        const u = 1 - f.die,
          h = Math.max(0.05, f.h * (1 - f.die * f.die)),
          b = Math.max(0.05, f.s) * u;
        f.stem.scale.set(u, h, u);
        f.head.position.y = h;
        f.head.scale.set(b, u * (0.6 + 0.4 * f.s), b);
        f.head.rotation.y = Math.sin(time * 0.6 + f.id) * 0.12;
        const two = cl((f.h - SIM.K.bloom) / 1.3) * u;
        f.mid.visible = two > 0;
        f.mid.position.y = SIM.K.bloom - 0.1;
        f.mid.scale.set(two * 0.86, two * 0.8, two * 0.86);
        f.mid.rotation.y = 0.5 - f.head.rotation.y;
        f.leaves.forEach((l, i) => {
          const y = 0.5 + i * 1.05,
            k = cl((f.h - y) * 1.4) * u;
          l.visible = k > 0;
          l.position.y = y * (1 - f.die * 0.6);
          l.rotation.y = i % 2 ? Math.PI : 0;
          l.scale.setScalar(Math.max(0.01, k));
        });
      }
      showBeams.forEach((m, i) => {
        m.visible = goal && goalT > 0.9 + Math.abs(i - 2.5) * 0.16;
        m.rotation.z = Math.sin(time * 0.9 + i) * 0.05;
      });
    }
    // 時計の街のしかけ。拍(S.beat)に合わせて動く
    function clockwork(S, { dt, time, camX, camY, far }) {
      const beat = S.beat,
        b = beat - Math.floor(beat),
        n = ((beat % 8) + 8) % 8,
        snap = Math.floor(beat) + 1 - Math.pow(1 - Math.min(1, b * 3.2), 3); // 拍の頭で、カチッと進む数
      for (const q of beats) {
        if (!q.list.length) continue;
        const u = SIM.ticking(S, q.t), // 出てから何拍たったか
          on = u < SIM.K.onBeats;
        q.s += ((on ? 1 : 0) - q.s) * ease(dt, on ? 26 : 18);
        const blink = on && u > SIM.K.onBeats - 1 && (b * 4) % 1 < 0.45, // 消える前の1拍は、ちかちかする
          soon = !on && u > 7, // 出てくる前の1拍
          glow = on ? 1 + Math.pow(1 - b, 3) * 0.3 : 1;
        q.im.visible = q.s > 0.02;
        q.list.forEach((t, i) => {
          if (far(t.x, 34)) {
            place(q.im, i, 0, -99, 0, 0);
            place(q.ghost, i, 0, -99, 0, 0);
            return;
          }
          place(q.im, i, t.x + 0.5, t.y + 1 - (1 - q.s) * 0.25, 0, q.s, q.s * (on ? 1 + Math.pow(1 - b, 4) * 0.12 : 1), q.s);
          q.im.setColorAt(i, COL.setScalar(blink ? 0.45 : glow));
          place(q.ghost, i, t.x + 0.5, t.y + 1, 0, on ? 0 : 1);
        });
        q.im.instanceMatrix.needsUpdate = q.ghost.instanceMatrix.needsUpdate = true;
        if (q.im.instanceColor) q.im.instanceColor.needsUpdate = true;
        q.ghost.material.opacity = soon ? 0.6 + 0.4 * Math.sin(b * Math.PI * 4) : 0.42;
        q.ghost.visible = !on;
      }
      // 守りの光
      const lit = here(S, "white", wards.filter(w => w.white && w.k > 0)); // prettier-ignore
      wards.forEach((w, i) => {
        if (S.wards[i].off && w.k > 0) w.k = Math.max(0, Math.min(w.k, 0.999) - dt / 0.8);
        const show = !far(w.x) && w.k > 0;
        w.m.visible = w.ray.visible = show && w.k === 1;
        if (w.white) w.white.root.visible = show && lit;
        if (!show) return;
        w.m.position.set(w.x, w.y + 0.62 + Math.sin(time * 2.2) * 0.09, 0.1);
        w.m.rotation.y = Math.sin(time * 1.5) * 0.7;
        w.m.scale.setScalar(1.15 + Math.sin(time * 4) * 0.04);
        w.ray.material.opacity = 0.85 + Math.sin(time * 3) * 0.12;
        w.white?.pose(dt, {
          x: w.x - 1.5,
          y: w.y,
          z: -1.75,
          face: w.k === 1 ? 1 : 0,
          ground: true,
          speed: 0,
          vy: 0,
          beat: beat * 0.5,
          lean: 0,
        });
        w.white?.root.scale.setScalar(Math.max(0.01, w.k > 0.35 ? 1 : w.k / 0.35));
        if (w.k === 1 && Math.random() < dt * 6)
          bits.add({
            x: w.x + (Math.random() - 0.5) * 1.4,
            y: w.y + 0.2,
            z: 0.3,
            vy: 1.6,
            life: 0.9,
            s: 0.08,
            c: Math.random() < 0.5 ? "#ffffff" : "#bfe6ff",
          });
      });
      // ブラウンの見張り。にらむ番(うしろの4拍)では、点が1つずつ消えていく
      const watch = here(S, "brown", dogs);
      dogs.forEach((d, i) => {
        const show = !far(d.x) && watch;
        d.brown.root.visible = show;
        for (const m of d.pips) m.visible = show;
        if (!show) return;
        const on = n >= 4;
        d.brown.glow = on ? 0.62 : 0.24;
        d.brown.pose(dt, {
          x: d.x,
          y: d.y + 0.54,
          z: -1.6,
          face: on ? cl(S.x - d.x, -1, 1) * 0.7 : 0,
          ground: true,
          speed: 0,
          vy: 0,
          beat: on ? 0 : beat * 0.5 + i,
          lean: on ? 0 : Math.sin(time * 0.8 + i) * 0.05, // 番でないときは、うとうと
        });
        d.pips.forEach((m, k) => {
          const lit = on ? 4 + k >= Math.floor(n) : k < n;
          m.material.userData.em.value = on && lit ? 1.1 : 0.1;
          m.material.userData.life.value = lit ? 1 : 0;
          m.scale.setScalar(on && lit ? 1.15 : lit ? 0.8 : 0.5);
        });
      });
      gears.forEach(q => {
        q.G.visible = !far(q.x, 34);
        q.G.rotation.z = (-snap * q.v * Math.PI) / 8;
      });
      if (dial) {
        // 塔をのぼるにつれて、5時から6時へ
        const k = S.phase === "goal" ? 1 : cl((S.y - tower.base) / 28) * (S.x > tower.x - 2 ? 1 : 0),
          to = Math.floor(k * 60) + Math.pow(Math.max(0, 1 - b * 3), 2) * 0.25;
        dial.a += (to - dial.a) * ease(dt, 14);
        dial.min.rotation.z = (-dial.a / 60) * Math.PI * 2;
        dial.hour.rotation.z = (-(5 + dial.a / 60) / 12) * Math.PI * 2;
      }
      if (spire) {
        const k = cl(camX / tower.x), // 進みぐあい
          out = cl((camX - tower.x + 56) / 34); // 塔の前まで来たら、右へ外れて、本物と入れかわる
        spire.visible = out < 1;
        const s = mix(0.55, 1.6, k * k);
        spire.position.set(camX + mix(13, 9, k) + out * 46, camY * 0.9 + 8 - 4.7 * s, -44); // 文字ばんが、木の上に見える高さに
        spire.scale.setScalar(s);
      }
    }

    const zees = {},
      zeeGeo = dotGeometry(ART.zee, { "#": "#cfd8ff" }, [0, 1.2, 1.2]),
      zee = () => dots(zeeGeo, 0.9);

    // 暗い森で、まわりを照らす物 [横, 縦, 明るさのとどく広さ]
    function shine(list) {
      for (const l of lamps) if (l.on > 0) list.push([l.x, l.y + 1.7, 5.5 * l.on]);
      for (const f of pool) if (f.id && !f.die) list.push([f.x, f.y + f.h, 3.2]);
      bells.forEach((b, i) => {
        if (b.mat.userData.life.value > 0) list.push([L.bells[i].x, L.bells[i].y + 1.6, 4]);
      });
      return more?.shine ? more.shine(list) : list;
    }
    const event = e => {
      ON[e.k]?.(e);
      if (e.k === "again" && e.e.k === "plant") ON.plant(e.e); // こだまのまいた種
      thorny.event(e);
      if (more) more.event(e);
    };
    return { root, W, L, night, dawn, sky, dusk, snow, lake, castle, tower, more, reset, draw, shine, event, helps };
  }
  g.SCENE = { create };
})(globalThis);
