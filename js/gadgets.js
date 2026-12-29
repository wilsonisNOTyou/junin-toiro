/* 空の面で加わったしかけの絵。風の出る管、四つの鈴、途中で加わる子を待つ門。
   いばらと花、雑音のとげ(thorny)は、どの面でも使う。
   見た目だけで、当たりの決まりは sim.js が持つ */
(function (g) {
  const THREE = g.THREE,
    { hash, Builder, WHITE, material, dotGeometry } = g.VOXEL,
    { ART, THIN, pal, cl, ease, place, inst, beam, figure } = g.FX,
    LV = g.LEVEL,
    SIM = g.SIM,
    BOW = g.ISLES.BOW,
    HUE = Object.fromEntries(BOW),
    COL = new THREE.Color(),
    SOLID = { under: true, back: true };
  // キーの形の札。まん中に、声部の文字
  const KEYS = Object.fromEntries(
    Object.entries({
      S: [".###.", "#...#", "#....", ".###.", "....#", "#...#", ".###."],
      A: [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
      T: ["#####", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."],
      B: ["####.", "#...#", "#...#", "####.", "#...#", "#...#", "####."],
    }).map(([k, rows]) => [
      k,
      Array.from({ length: 13 }, (_, y) =>
        Array.from({ length: 11 }, (_, x) => {
          const edge = Math.min(x, 10 - x, y, 12 - y);
          if (edge === 0 && (x === 0 || x === 10) && (y === 0 || y === 12)) return ".";
          return !edge ? "o" : rows[y - 3]?.[x - 3] === "#" ? "k" : "#";
        }).join(""),
      ),
    ]),
  );

  // props: 動かない小物をまとめる Builder、dots・box: scene.js の部品、helps: とびらと橋、
  // ringer: 四つの鈴を、だれが鳴らすか(書かなければ、いまの4人)
  function create({ root, L, bits, rings, props, dots, box, helps, ringer }) {
    // ---- オルガンの管。金の組と銀の組が、4拍ずつ、かわりばんこに風をふく ----
    const STREAK = 10, // 1本の管からのぼる、風のすじの数
      LAMP = ["#ffcf3a", "#6fd0ff"];
    const pipes = L.pipes.map(q => {
      let y0 = q.y;
      while (L.at(q.x, y0 - 1) === LV.PIPE) y0--;
      const cx = q.x + q.w / 2;
      props
        .box(cx, y0, 0, q.w, q.y - y0 - 0.02, 5.3, q.late ? "pipeS" : "pipeG", WHITE, { low: 0.62 })
        .box(cx, q.y - 0.52, 0, q.w + 0.3, 0.5, 5.6, "gold", q.late ? "#e4ecff" : WHITE, { low: 0.78, under: true })
        .box(cx, q.y - 0.46, 2.82, q.w - 0.5, 0.38, 0.06, "plain", "#54406e", { low: 1 });
      for (let i = 0; i < q.w; i++) {
        for (const z of [-2, -1, 0, 1, 2]) props.box(q.x + i + 0.5, q.y - 0.03, z, 0.66, 0.05, 0.66, "plain", "#4a3a64", { low: 1 });
        if (q.y - y0 > 2)
          props
            .box(q.x + i + 0.5, q.y - 1.6, 2.68, 0.52, 0.34, 0.06, "plain", "#3c2f55", { low: 1 })
            .box(q.x + i + 0.5, q.y - 1.24, 2.7, 0.6, 0.14, 0.12, "gold", q.late ? "#e4ecff" : WHITE);
      }
      const wind = beam(root, "#a6ddff", q.w * 0.47, q.w * 0.55, q.top - q.y + 0.4, 0.5);
      wind.material.blending = THREE.NormalBlending; // 白い雲の前でも見えるように、光ではなく、色を重ねる
      wind.rotation.x = Math.PI; // 濃いほうを下にする
      wind.position.set(cx, q.top + 0.4, 0);
      return { ...q, cx, wind, s: 0, on: false };
    });
    const lampIm = inst(
        root,
        new Builder().box(0, -0.12, 0, 0.32, 0.24, 0.1, "plain", WHITE, { ...SOLID, low: 1 }).geometry(),
        material("tile", { em: 0.9 }),
        pipes.length * 4,
      ),
      streakIm = inst(
        root,
        new Builder().box(0, -0.5, 0, 0.09, 1, 0.09, "plain", WHITE, { ...SOLID, low: 0.8 }).geometry(),
        material("tile", { em: 0.9, transparent: true, opacity: 0.8, depthWrite: false }),
        pipes.length * STREAK,
      );
    lampIm.setColorAt(0, COL.set("#fff"));
    for (let i = 0; i < pipes.length * STREAK; i++) streakIm.setColorAt(i, COL.set(i % 2 ? "#ffffff" : "#5cbcff"));

    // ---- 四つの鈴。鳴らせる子の姿と、そのキーを、上にのせる ----
    const TICKS = 14, // ひびいている残りの時間を見せる、つぶの数
      bellOf = {},
      chimes = L.chimes.map(q => {
        for (const d of [-1.15, 1.15])
          props
            .box(q.x + d, q.y, -1.7, 0.3, 3.5, 0.3, "plain", "#f7f2ff", { low: 0.7 })
            .box(q.x + d, q.y, -1.7, 0.62, 0.3, 0.62, "slabM", WHITE, { low: 0.8 });
        props
          .box(q.x, q.y + 3.42, -1.7, 3, 0.24, 0.6, "gold", WHITE, { under: true })
          .box(q.x, q.y + 3.66, -1.7, 2.3, 0.14, 0.4, "slabM")
          .box(q.x, q.y - 0.02, -0.1, 2, 0.06, 2.2, "gold", "#fff6d8", { em: 0.3 });
        return { ...q, bell: null, mini: null, key: null, rope: null, c: "#fff", swing: 0 };
      }),
      tickIm = inst(
        root,
        new Builder().box(0, -0.08, 0, 0.17, 0.17, 0.12, "plain", WHITE, { ...SOLID, low: 1 }).geometry(),
        material("tile", { em: 1 }),
        chimes.length * TICKS,
      ),
      ropeGeo = new Builder()
        .box(0, -2.25, 0, 0.08, 1.3, 0.08, "plain", "#fff3d8", { ...SOLID, em: 0.1 })
        .box(0, -2.5, 0, 0.32, 0.32, 0.32, "gold", WHITE, { ...SOLID, em: 0.3 })
        .geometry();
    if (chimes.length) tickIm.setColorAt(0, COL.set("#fff"));
    // 門の4つの明かり。鈴が鳴っている間、ともる
    const doors = helps
      .map((h, i) => ({ h, i }))
      .filter(({ h }) => h.by === "chime")
      .map(({ h, i }) => ({
        i,
        lamps: [..."SATB"].map((part, k) => {
          const m = box(new Builder().box(0, -0.25, 0, 0.5, 0.5, 0.14, "plain", WHITE, { ...SOLID, low: 1 }), { life: 1, em: 0 }, false);
          h.door.add(m);
          m.position.set(((k % 2) + 0.5) * ((h.b - h.a) / 2), h.d - h.c - ((k >> 1) + 0.5) * ((h.d - h.c) / 2), 2.98);
          return { m, part, q: chimes.find(c => c.i === i && c.part === part), k: 0 };
        }),
      }));

    // ---- 残りの子が待っている、花の門。花は、10人の声の色 ----
    const noteGeo = dotGeometry(ART.note2, pal("#ffc93a", "#7a3c10"), THIN),
      meets = L.meets.map(q => {
        for (const d of [-2.3, 2.3])
          props
            .box(q.x + d, q.y, -2, 0.34, 2.9, 0.34, "plain", "#f7f2ff", { low: 0.7 })
            .box(q.x + d, q.y, -2, 0.74, 0.34, 0.74, "slabM", WHITE, { low: 0.8 });
        for (let i = 0; i < 10; i++) {
          const t = ((i + 0.5) / 10) * Math.PI,
            x = q.x - Math.cos(t) * 2.3,
            y = q.y + 2.7 + Math.sin(t) * 1.35;
          props
            .box(x, y, -2, 0.92, 0.56, 0.7, "grassM", WHITE, { ...SOLID, low: 0.72 })
            .box(x, y + 0.1, -1.6, 0.4, 0.4, 0.12, "plain", BOW[i][1], { ...SOLID, low: 0.92, em: 0.12 })
            .box(x, y + 0.22, -1.52, 0.16, 0.16, 0.1, "plain", i === 2 ? "#ff9a4a" : "#fff0a0", { ...SOLID, low: 1, em: 0.3 });
        }
        const m = dots(noteGeo, 0.7, 1);
        m.scale.setScalar(1.5);
        return { ...q, m };
      });

    // 面をはじめからにしたとき。鈴の上の子は、今の隊に合わせる
    function reset(S) {
      for (const q of pipes) q.s = 0;
      for (const c of chimes) {
        const id = ringer ? ringer(c.part) : S.team["SATB".indexOf(c.part)];
        c.swing = 0;
        if (c.id === id) continue;
        for (const m of [c.bell, c.mini, c.key, c.rope])
          if (m) {
            root.remove(m);
            m.material.dispose();
          }
        c.id = id;
        c.c = HUE[id];
        c.bell = dots(
          (bellOf[id] ||= dotGeometry(ART.bell, pal(HUE[id], "#5a4470", "#ffffff"), [0, 2, 3, 3.8, 4.4, 4.8, 5]).translate(0, -0.75, 0)),
          0.12,
        );
        c.bell.position.set(c.x, c.y + 3.4, -1.7);
        c.bell.scale.setScalar(1.4);
        c.bell.castShadow = true;
        c.rope = new THREE.Mesh(ropeGeo, material("tile"));
        c.rope.position.copy(c.bell.position);
        root.add(c.rope);
        c.mini = dots(figure(id), 0.16);
        c.mini.position.set(c.x - 0.48, c.y + 3.8, -1.6);
        c.mini.scale.setScalar(0.56);
        c.key = dots(dotGeometry(KEYS[c.part], { "#": "#fffaf0", o: "#8a7aa8", k: "#2a2440" }, THIN), 0.2);
        c.key.position.set(c.x + 0.62, c.y + 3.8, -1.6);
        c.key.scale.setScalar(1.15);
      }
    }

    const ON = {
      chime: e => {
        const c = chimes.find(c => Math.abs(c.x - e.x) < 0.1 && c.y === e.y);
        if (c) c.swing = 1;
      },
      clunk: e => {
        const c = chimes.find(c => Math.abs(c.x - e.x) < 0.1 && c.y === e.y);
        if (c) c.swing = 0.35;
      },
    };

    // half: 画面に入りそうな広さ。それより遠い物は、置かない
    function draw(S, { a, dt, time, camX, camY }) {
      const far = (x, r = 24) => Math.abs(x - camX) > r,
        n8 = ((S.beat % 8) + 8) % 8;
      // 風の管
      let n = 0;
      pipes.forEach((q, i) => {
        const u = (n8 + (q.late ? 4 : 0)) % 8, // ふきだしてから何拍たったか
          on = SIM.blowing(S, q),
          show = !far(q.cx, 26) && Math.abs(q.y - camY) < 24;
        q.s += ((on ? 1 : 0) - q.s) * ease(dt, on ? 14 : 9);
        q.wind.visible = show && q.s > 0.02;
        q.wind.material.opacity = q.s * (0.86 + Math.sin(time * 9 + i) * 0.1);
        q.wind.scale.set(1 + Math.sin(time * 13 + i) * 0.03, 0.3 + 0.7 * q.s, 1);
        q.wind.position.y = q.y + (q.top - q.y + 0.4) * q.wind.scale.y;
        // 明かり: 休みの4拍で1つずつともり、ふいている4拍で1つずつ消える
        const lit = on ? 4 - Math.floor(u) : Math.floor(u) - 3;
        for (let k = 0; k < 4; k++) {
          place(lampIm, i * 4 + k, q.cx + (k - 1.5) * 0.52, q.y - 0.27, 2.9, show ? 1 : 0);
          lampIm.setColorAt(i * 4 + k, COL.set(k < lit ? LAMP[+q.late] : "#3c3050"));
        }
        const H = q.top - q.y + 0.6;
        for (let k = 0; k < STREAK; k++) {
          const h = hash(i, k, 341),
            v = (h * 7 + time * (1 + hash(i, k, 342) * 0.6)) % 1,
            s = show ? q.s * Math.sin(v * Math.PI) : 0;
          place(
            streakIm,
            n++,
            q.x + 0.2 + ((h * 13) % 1) * (q.w - 0.4),
            q.y + v * H,
            (hash(i, k, 343) - 0.5) * 3.4 + 0.8,
            s,
            s * (0.6 + h * 0.9),
            s,
          );
        }
        if (on && !q.on && show) {
          rings.add({ x: q.cx, y: q.y + 0.1, from: 0.6, to: q.w * 0.95, life: 0.5, c: q.late ? "#bfe6ff" : "#ffe9a0", o: 0.9 });
          for (let k = 0; k < 9; k++)
            bits.add({
              x: q.x + Math.random() * q.w,
              y: q.y + 0.1,
              z: Math.random() * 2,
              vy: 7 + Math.random() * 6,
              drag: 1.5,
              life: 0.6 + Math.random() * 0.4,
              s: 0.12,
              c: ["#ffffff", q.late ? "#bfe6ff" : "#ffe9a0"][k % 2],
            });
        }
        q.on = on;
      });
      for (const m of [lampIm, streakIm]) m.instanceMatrix.needsUpdate = true;
      if (lampIm.instanceColor) lampIm.instanceColor.needsUpdate = true;

      // 四つの鈴
      n = 0;
      chimes.forEach((c, i) => {
        const q = S.chimes[i],
          open = S.helps[c.i].open > 0,
          on = q.on > 0 || open;
        c.swing = Math.max(0, c.swing - dt / 2.2);
        const w = Math.sin(time * 13) * 0.5 * c.swing * c.swing + (on && !open ? Math.sin(time * 5) * 0.06 : 0);
        c.bell.rotation.z = w;
        c.rope.rotation.z = w * 0.7;
        // 鳴っていない鈴は、くすんだ色。鳴ると、その子の色に光る。鳴った子とキーは引っこめて、残りの子を目立たせる
        c.lit = (c.lit || 0) + ((on ? 1 : 0) - (c.lit || 0)) * ease(dt, 14);
        c.bell.material.color.set("#8f8a9c").lerp(COL.set("#fff"), c.lit);
        c.bell.material.userData.em.value = (0.55 + 0.2 * Math.sin(time * 6)) * c.lit;
        c.bell.scale.setScalar(1.4 + c.lit * 0.25);
        c.mini.scale.setScalar(0.56 * (1 - c.lit * 0.35));
        c.key.scale.setScalar(1.15 * (1 - c.lit * 0.35));
        c.mini.rotation.y = Math.sin(time * 1.6 + i) * 0.25;
        // もうすぐ鳴りやむときは、ちらちらする
        const left = open ? 0 : q.on / SIM.K.chime,
          blink = left < 0.25 && (time * 8) % 1 < 0.35;
        for (let k = 0; k < TICKS; k++) {
          const t = (k / TICKS) * Math.PI * 2;
          place(tickIm, n, c.x + Math.sin(t) * 1, c.y + 2.86 + Math.cos(t) * 1, -1.2, k < Math.ceil(left * TICKS) && !blink ? 1 : 0);
          tickIm.setColorAt(n++, COL.set(c.c));
        }
      });
      tickIm.instanceMatrix.needsUpdate = true;
      if (tickIm.instanceColor) tickIm.instanceColor.needsUpdate = true;
      for (const d of doors)
        for (const l of d.lamps) {
          const on = S.helps[d.i].open || S.chimes.some(c => c.i === d.i && c.part === l.part && c.on);
          l.k += ((on ? 1 : 0) - l.k) * ease(dt, 12);
          l.m.material.color.set("#4a3f62").lerp(COL.set(l.q.c), l.k);
          l.m.material.userData.em.value = l.k * 1.1;
          l.m.scale.setScalar(0.8 + l.k * 0.25);
        }

      // 花の門の上の、音符
      meets.forEach((m, i) => {
        m.m.visible = !S.meets[i].got && !far(m.x);
        m.m.position.set(m.x, m.y + 2.35 + Math.sin(time * 3) * 0.12, -1.7);
        m.m.rotation.y = Math.sin(time * 1.8) * 0.5;
      });
    }
    return { reset, draw, event: e => ON[e.k]?.(e) };
  }
  // いばらと、雑音のとげ。どの面にも置けるように、ほかのしかけとは分けてある
  function thorny({ root, L }) {
    // ---- いばら。花にかわると、つるは道のうしろへ下がって、花のかざりになる ----
    const thorns = L.briars.flatMap((b, i) => {
        const foot = Math.min(...b.map(c => c.y));
        return b.map(c => ({ ...c, i, foot: c.y === foot }));
      }),
      from = L.briars.map(b => ({ x: b[0].x, y: b[0].y })), // どこから花にかわるか
      vine = new Builder(),
      green = new Builder();
    // 2本のつるが、よじれながらのびる。上下にも左右にもつながる
    for (const [z, at] of [
      [-1.8, 0],
      [-0.1, 0.3],
      [1.6, 0.6],
    ])
      for (let j = 0; j < 8; j++) {
        const t = (j / 8 + at) * Math.PI * 2,
          y = j / 8;
        for (const [d, c] of [
          [1, "#6b4192"],
          [-1, "#4e3a72"],
        ]) {
          const x = Math.sin(t) * 0.36 * d,
            q = z + Math.cos(t) * 0.2 * d;
          vine.box(x, y, q, 0.2, 0.15, 0.2, "plain", c, { ...SOLID, low: 0.72 });
          // 曲がりかどに、とげ。先ほど細く、白い
          if (Math.abs(Math.sin(t)) > 0.9)
            for (const [r, w, h, k, e] of [
              [0.14, 0.14, 0.16, "#c0608c", 0.1],
              [0.26, 0.13, 0.1, "#ff9cc0", 0.3],
              [0.37, 0.11, 0.05, "#fff0f6", 0.6],
            ])
              vine.box(x + Math.sign(x) * r, y + 0.02, q + 0.06, w, h, h, "plain", k, { ...SOLID, em: e });
          if (j % 4 === 1 && d > 0) vine.box(x * 0.4, y, q + 0.24, 0.26, 0.2, 0.06, "plain", "#3f7a62", { ...SOLID, low: 0.8 });
        }
      }
    for (let j = 0; j < 4; j++) {
      const x = Math.sin((j / 4) * Math.PI * 2) * 0.27;
      green
        .box(x, j / 4, -2.2, 0.24, 0.27, 0.24, "plain", j % 2 ? "#3f9f6a" : "#57b97c", { ...SOLID, low: 0.7 })
        .box(x + (j % 2 ? 0.26 : -0.26), j / 4 + 0.05, -2.15, 0.34, 0.2, 0.2, "plain", "#7ed79a", { ...SOLID, low: 0.8 });
    }
    const thornIm = inst(root, vine.geometry(), material("tile", { em: 0.06 }), thorns.length, true),
      greenIm = inst(root, green.geometry(), material("tile", { em: 0.08 }), thorns.length, true),
      flowerIm = inst(
        root,
        dotGeometry(ART.flower, { "#": "#ffffff", o: "#d8c8e0", w: "#fff6d0", p: "#ffd83a" }, THIN),
        material("dots", { em: 0.3 }),
        thorns.length * 3,
      ),
      PETAL = ["#ff8fb8", "#ffffff", "#ffd45a", "#9fb8ff", "#d0a0f0", "#ff9a7a"];
    flowerIm.setColorAt(0, COL.set("#fff"));

    // ---- 雑音のとげ ----
    const SPIKES = [
        [90, 0.6, 0.1],
        [52, 0.66, 0.2],
        [128, 0.66, 0],
        [14, 0.62, 0.15],
        [166, 0.62, 0.1],
        [70, 0.34, 0.62],
        [112, 0.34, 0.62],
        [-22, 0.6, 0.3],
        [202, 0.6, 0.3],
      ],
      foes = L.foes.filter(f => f.type === "X").length,
      spikeIm = inst(
        root,
        new Builder()
          .box(0, -0.05, 0, 0.38, 0.2, 0.38, "plain", "#b4b4b4", { ...SOLID, low: 0.8 })
          .box(0, 0.15, 0, 0.26, 0.18, 0.26, "plain", "#dedede", SOLID)
          .box(0, 0.33, 0, 0.13, 0.17, 0.13, "plain", "#ffffff", { ...SOLID, em: 0.4 })
          .geometry(),
        material("tile", { em: 0.12 }),
        foes * SPIKES.length,
        true,
      );
    if (foes) spikeIm.setColorAt(0, COL.set("#fff"));

    function draw(S, { a, time, camX }) {
      if (!thorns.length) return;
      const far = (x, r) => Math.abs(x - camX) > r;
      // いばらと花。さわった所から、順に花にかわっていく。見えている分だけを、前から詰めて置く
      let vines = 0,
        greens = 0,
        flowers = 0;
      thorns.forEach((t, i) => {
        if (far(t.x, 26)) return;
        const at = S.briars[t.i],
          d = Math.hypot(t.x - from[t.i].x, t.y - from[t.i].y),
          u = at ? cl(((S.t + a - at) / 60 - d * 0.07) * 4) : 0,
          k = u * (1 + Math.sin(u * Math.PI) * 0.5), // ぽんと、はずむ
          sway = Math.sin(time * 2.2 + t.x * 1.7 + t.y) * 0.03;
        if (u < 1) place(thornIm, vines++, t.x + 0.5 + sway, t.y, 0, 1 - u);
        if (!u) return;
        place(greenIm, greens++, t.x + 0.5, t.y, 0, k);
        for (let j = 0; j < 3; j++) {
          const r = q => hash(t.x * 3 + j, t.y, q),
            front = j === 2; // いちばん下の段だけ、手前にも低く咲く
          if (front && !t.foot) continue;
          flowerIm.setColorAt(flowers, COL.set(PETAL[Math.floor(hash(i * 3 + j, 351) * PETAL.length)]));
          place(
            flowerIm,
            flowers++,
            t.x + 0.2 + r(352) * 0.6,
            t.y + (front ? 0.02 : r(353) * 0.7),
            front ? 2 + r(354) * 0.5 : -1.9 + r(354) * 0.3,
            k * (front ? 0.55 : 0.75 + r(355) * 0.5),
            undefined,
            undefined,
            sway * 6,
            (r(356) - 0.5) * 0.6 + sway * 3,
          );
        }
      });
      for (const [m, c] of [
        [thornIm, vines],
        [greenIm, greens],
        [flowerIm, flowers],
      ]) {
        m.count = c;
        m.instanceMatrix.needsUpdate = true;
      }
      flowerIm.instanceColor.needsUpdate = true;
    }
    // 雑音のとげ。list は、見えているとげの雑音 { x, y, s 大きさ }
    function spikes(list, time) {
      let n = 0;
      for (const f of list)
        SPIKES.forEach(([deg, r, z], k) => {
          const t = (deg / 180) * Math.PI,
            s = f.s * (1 + Math.sin(time * 7 + k * 2) * 0.07);
          place(
            spikeIm,
            n,
            f.x + Math.cos(t) * r * f.s,
            f.y + f.s * 0.5 + Math.sin(t) * r * f.s,
            0.3 + z * f.s,
            s,
            s,
            s,
            0,
            t - Math.PI / 2,
          );
          spikeIm.setColorAt(n++, COL.set("#ff86a4"));
        });
      spikeIm.count = n;
      spikeIm.instanceMatrix.needsUpdate = true;
      if (spikeIm.instanceColor) spikeIm.instanceColor.needsUpdate = true;
    }
    const flower = e => Object.assign(from[e.i], { x: e.x - 0.5, y: e.y - 0.5 });
    return { draw, spikes, event: e => e.k === "flower" && flower(e) };
  }
  g.GADGETS = { create, thorny, KEYS };
})(globalThis);
