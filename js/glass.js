/* 夕やけの街で加わったしかけの絵。声のガラス、三拍子の階段、ひびの橋、雑音の字の札、歌い返しの大窓。
   見た目だけで、当たりの決まりは sim.js が持つ */
(function (g) {
  const THREE = g.THREE,
    { hash, Builder, WHITE, material, dotGeometry } = g.VOXEL,
    { THIN, cl, mix, ease, place, inst } = g.FX,
    { PALE, LEAD, BIG } = g.CITY,
    LV = g.LEVEL,
    SIM = g.SIM,
    { PART } = g.CITY,
    { KEYS } = g.GADGETS,
    COL = new THREE.Color(),
    TO = new THREE.Color(),
    SOLID = { under: true, back: true },
    D = 3.4, // ガラスの奥行き
    EDGE = 0.1, // ふちの太さ
    CREAM = "#fff4d8";
  const DIGIT = [
    [".#.", "##.", ".#.", ".#.", "###"],
    ["##.", "..#", ".#.", "#..", "###"],
    ["##.", "..#", ".#.", "..#", "##."],
  ];

  // 字の札
  const plate = p => dotGeometry(KEYS[p], { "#": "#fffaf0", o: PART[p], k: "#2a2440" }, THIN);

  // root・bits・rings: scene.js の部品。W は world.js が作った街
  function create({ root, L, W, bits, rings }) {
    const mesh = (b, o, order = 0) => {
      const m = new THREE.Mesh(b.geometry(), material("tile", o));
      m.frustumCulled = false;
      m.renderOrder = order;
      root.add(m);
      return m;
    };
    // 字の札を、声部ごとに、まとめて描く
    const plates = (n, em) =>
      Object.fromEntries(
        [..."SATB"].map(p => {
          const m = inst(root, plate(p).translate(0, -0.4, 0), material("dots", { em }), n); // 札のまん中を、置く場所に
          m.count = 0;
          return [p, m];
        }),
      );
    const put = (set, p, ...at) => place(set[p], set[p].count++, ...at),
      clear = set => {
        for (const p in set) set[p].count = 0;
      },
      send = set => {
        for (const p in set) set[p].instanceMatrix.needsUpdate = true;
      };

    // ---- 声のガラスと、三拍子の階段。同じ字のものは、いっしょに、のれる形とのれない形に入れかわる ----
    const panes = L.panes.filter(q => q.t < LV.FRAIL),
      groups = [...new Set(panes.map(q => q.t))].map(t => {
        const list = panes.filter(q => q.t === t),
          body = new Builder(),
          edge = new Builder(),
          wire = new Builder(),
          shine = new Builder(),
          ray = { pos: [], col: [], idx: [] };
        for (const { x, y, w } of list) {
          const mid = x + w / 2,
            line = (b, ...r) => b.box(...r, "plain", WHITE, { ...SOLID, low: 1 });
          body.box(mid, y + 0.03, 0, w - 0.06, 0.94, D - 0.06, "plain", WHITE, { ...SOLID, low: 0.84 });
          for (const h of [y, y + 1 - EDGE]) {
            for (const z of [-D / 2, D / 2]) for (const b of [edge, wire]) line(b, mid, h, z, w + EDGE, EDGE, EDGE);
            for (let i = 0; i <= w; i++) {
              line(edge, x + i, h, 0, EDGE, EDGE, D);
              if (i % w === 0) line(wire, x + i, h, 0, EDGE, EDGE, D);
            }
          }
          for (let i = 0; i <= w; i++) for (const z of [-D / 2, D / 2]) for (const b of [edge, wire]) line(b, x + i, y, z, EDGE, 1, EDGE);
          // ななめに光る、つや
          for (let i = 0; i < w; i++)
            for (let k = 0; k < 4; k++)
              shine.box(x + i + 0.2 + k * 0.09, y + 0.28 + k * 0.13, D / 2 + 0.02, 0.16, 0.12, 0.02, "plain", WHITE);
          // ガラスを通って、下へおりる光
          const a = L.at(x, y - 1) === LV.CAVE ? 0.12 : 0.24; // 地下では、下の階のガラスが見えるように、うすく
          for (const z of [-1.1, 1.1]) {
            const i = ray.pos.length / 3;
            ray.pos.push(x, y, z, x + w, y, z, x + w + 0.8, y - 9, z, x - 0.8, y - 9, z);
            for (const k of [a, a, 0, 0]) ray.col.push(1, 1, 1, k);
            ray.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
          }
        }
        const q = new THREE.BufferGeometry();
        q.setAttribute("position", new THREE.Float32BufferAttribute(ray.pos, 3));
        q.setAttribute("color", new THREE.Float32BufferAttribute(ray.col, 4));
        q.setIndex(ray.idx);
        const light = new THREE.Mesh(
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
        light.frustumCulled = false;
        light.renderOrder = 3;
        root.add(light);
        return {
          t,
          list,
          step: t >= LV.STEP,
          own: "SATB"[t - LV.GLASS], // 声のガラスの字。階段の字は、曲といっしょに変わる
          k: 0, // のれる形になっている度合い
          flash: 0,
          on: false,
          body: mesh(body, { em: 0.38, transparent: true, opacity: 0.86 }, 2),
          edge: mesh(edge, { em: 0.55 }),
          shine: mesh(shine, { em: 1, transparent: true, opacity: 0.75 }, 3),
          fog: mesh(body, { em: 0.6, transparent: true, opacity: 0.13, depthWrite: false }, 2),
          wire: mesh(wire, { em: 0.5, transparent: true, opacity: 0.55, depthWrite: false }, 2),
          light,
        };
      }),
      signs = plates(panes.length * 2, 0.4), // ガラスの字
      stairs = panes.filter(q => q.t >= LV.STEP),
      digits = DIGIT.map(rows => {
        const m = inst(
          root,
          dotGeometry(rows, { "#": "#ffffff" }, [0, 0.8]).translate(0, -0.16, 0),
          material("dots", { em: 0.85 }),
          stairs.length,
        );
        m.setColorAt(0, COL.set("#fff"));
        return m;
      });

    // ---- ガラスを通ってさす、色のついた光。塔の窓からと、地下へおりる天窓から ----
    {
      const pos = [],
        col = [],
        idx = [],
        quad = (P, c, A) => {
          const i = pos.length / 3;
          COL.set(c);
          P.forEach((p, k) => {
            pos.push(...p);
            col.push(COL.r, COL.g, COL.b, A[k]);
          });
          idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
        };
      // 窓の光は、手前の床へ、ななめに落ちる
      for (const [x, y, w, h, p] of W.rays)
        for (const [k, a] of [
          [0.55, 0.2],
          [1, 0.13],
        ]) {
          const u = w / 2,
            dx = 2.4 * k,
            dz = -3.1 + 3.4 * k;
          quad([[x - u, y + h, -3.1], [x + u, y + h, -3.1], [x + u + dx + 0.6, y - 3.4 * k, dz], [x - u + dx - 0.4, y - 3.4 * k, dz]], PART[p], [a, a, 0, 0]); // prettier-ignore
        }
      // 天窓の光は、まっすぐ下へ
      for (const q of L.panes) {
        if (q.t >= LV.STEP) continue;
        let d = 1;
        while (d < 20 && L.at(q.x, q.y - d) === LV.CAVE) d++;
        if (d < 3) continue;
        const h = Math.min(d - 1, 13),
          s = h * 0.05;
        for (const z of [-1.5, 0.2, 1.5])
          quad([[q.x, q.y, z], [q.x + q.w, q.y, z], [q.x + q.w + s, q.y - h, z], [q.x - s, q.y - h, z]], PART["SATB"[q.t - LV.GLASS]], [0.09, 0.09, 0.02, 0.02]); // prettier-ignore
      }
      if (idx.length) {
        const q = new THREE.BufferGeometry();
        q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
        q.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
        q.setIndex(idx);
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
      }
    }

    // ---- 歌い返しの大窓。歌い返せた字の数だけ、花びらに色がもどる ----
    const windows = L.calls.map(q => bigWindow(root, q, mesh, plates));

    // ---- ひびの橋。うすいガラスの板。ひびが来ると、白くわれて落ちる ----
    const thin = [];
    for (let x = 0; x < L.w; x++)
      for (let y = L.y0; y < L.y0 + L.h; y++)
        if (L.at(x, y) === LV.FRAIL) thin.push({ x, y, k: LV.KEY(x, y), s: 1, turn: hash(x, y, 361) < 0.5 ? 0 : Math.PI });
    const sheet = new Builder().box(0, -0.4, 0, 0.98, 0.4, D, "plain", "#fff0d0", { ...SOLID, low: 0.8 }).geometry(),
      rim = new Builder();
    for (const z of [-D / 2, D / 2]) for (const y of [-0.08, -0.42]) rim.box(0, y, z, 1, 0.08, 0.08, "plain", CREAM, { ...SOLID, low: 1 });
    // ひび: 中心から外へ、折れながらのびる線。few は、はじめからある分
    const veins = n => {
        const b = new Builder();
        for (let i = 0; i < n; i++) {
          let a = (i / n) * Math.PI * 2 + 0.4,
            x = 0.06 * Math.cos(a),
            z = 0.2 + 0.1 * Math.sin(a);
          for (let j = 0; j < 7; j++) {
            a += (hash(i, j, 362) - 0.5) * 1.5;
            x += Math.cos(a) * 0.11;
            z += Math.sin(a) * 0.24;
            if (Math.abs(x) > 0.47 || Math.abs(z) > D / 2 - 0.1) break;
            b.box(x, -0.01, z, 0.09, 0.03, 0.2, "plain", WHITE, { low: 1 });
          }
          // 手前の面にも
          let u = (i / n - 0.45) * 0.8,
            v = -0.04;
          for (let j = 0; j < 4; j++) {
            b.box(u, v - 0.1, D / 2 + 0.03, 0.05, 0.1, 0.03, "plain", WHITE, { low: 1 });
            u += (hash(i, j, 363) - 0.5) * 0.16;
            v -= 0.09;
          }
        }
        return b.geometry();
      },
      sheetIm = inst(root, sheet, material("tile", { em: 0.3, transparent: true, opacity: 0.5 }), thin.length),
      rimIm = inst(root, rim.geometry(), material("tile", { em: 0.4 }), thin.length),
      fewIm = inst(root, veins(2), material("tile", { em: 0.2 }), thin.length),
      manyIm = inst(root, veins(9), material("tile", { em: 1 }), thin.length);
    fewIm.material.color.set("#b07a98");
    sheetIm.renderOrder = 2;

    // ---- 雑音の字の札と、先頭の子の頭の上の札 ----
    const tags = plates(L.foes.length + 1, 0.45),
      bump = {}; // はね返されたばかりの雑音の番号 → 残りの時間
    let tag = 0; // 先頭が代わったときに、その子の字を見せる残りの時間

    function reset() {
      for (const q of groups) Object.assign(q, { k: 0, flash: 0, on: false });
      for (const q of thin) q.s = 1;
      for (const i in bump) delete bump[i];
      for (const w of windows) w.reset();
      tag = 0;
    }

    const chips = (x, y, n, c, o = {}) => {
      for (let i = 0; i < n; i++)
        bits.add({
          x: x + (Math.random() - 0.5) * (o.w || 1),
          y,
          z: (Math.random() - 0.3) * 2,
          vx: (Math.random() - 0.5) * (o.v || 4),
          vy: 1 + Math.random() * (o.up || 3),
          vz: Math.random() * 1.5,
          g: o.g ?? 12,
          vr: (Math.random() - 0.5) * 14,
          life: 0.4 + Math.random() * 0.4,
          s: 0.07 + Math.random() * 0.1,
          c: Array.isArray(c) ? c[i % c.length] : c,
        });
    };
    const ON = {
      swap: () => {
        tag = 1.3;
      },
      // ガラスにのった
      chink: e => {
        chips(e.x, e.y + 0.05, 7, [PART[e.part], "#ffffff"]);
        rings.add({ x: e.x, y: e.y + 0.05, from: 0.4, to: 1.6, life: 0.4, c: PART[e.part], o: 0.9 });
      },
      // 字のちがう雑音に、はね返された
      clang: e => {
        bump[e.i] = 0.7;
        chips(e.x, e.y + 0.4, 8, ["#c9c2de", PART[e.part]], { v: 6 });
        rings.add({ x: e.x, y: e.y, z: 0.5, from: 0.5, to: 1.5, life: 0.35, c: PART[e.part], flat: false });
      },
      // 字のついた雑音が消えると、その声部の色ガラスになって散る
      pop: e => {
        if (!e.part) return;
        chips(e.x, e.y + 0.2, 14, [PART[e.part], "#ffffff", PART[e.part]], { v: 7, up: 4 });
        rings.add({ x: e.x, y: e.y + 0.2, z: 0.5, from: 0.4, to: 2, life: 0.4, c: PART[e.part], flat: false });
      },
      shatter: e => chips(e.x, e.y + 1, 10, ["#ffffff", CREAM], { v: 5 }),
      fallpane: e => chips(e.x, e.y + 0.7, 6, ["#ffffff", CREAM, "#ffd0b0"], { up: 1.5, g: 18 }),
      call: e => windows.forEach(w => w.call(e)),
      wrong: e => windows.forEach(w => w.wrong(e)),
      answer: e => {
        for (const w of windows) {
          const p = w.answer(e);
          chips(p.x, p.y, 10, [PART[e.part], "#ffffff", PALE[e.part]], { v: 5, up: 3 });
          rings.add({ ...p, z: 0.8, from: 0.4, to: 1.7, life: 0.4, c: PART[e.part], flat: false });
        }
      },
      echo: e => {
        for (const w of windows) w.echo(e);
        const n = e.n === e.of ? 60 : 24;
        chips(e.x, e.y + 0.6, n, ["#4c4660", "#7d7698", "#ffffff", ...Object.values(PART)], { w: 3, v: e.n === e.of ? 13 : 8, up: 7 });
        for (let i = 0; i < (e.n === e.of ? 3 : 1); i++)
          rings.add({ x: e.x, y: e.y + 0.5, z: -1.2, from: 1, to: 6 + i * 2, life: 0.8 + i * 0.2, c: i ? "#ffe27a" : "#ffffff", flat: false, wait: i * 0.16 }); // prettier-ignore
      },
      // 三拍子の「1・2・3」。階段が、拍ごとに光る
      count: e => {
        for (const q of groups) if (q.step) q.flash = Math.max(q.flash, e.n ? 0.3 : 0.7);
      },
    };

    function draw(S, { a, dt, time, camX }) {
      const part = S.ch[S.order[0]]?.part,
        n = SIM.count(S), // 小節の中の、何拍目か(0〜3)
        far = (x, r = 26) => Math.abs(x - camX) > r;
      clear(signs);
      for (const q of groups) {
        const letter = q.own || SIM.letter(S, q.t),
          next = q.own || SIM.letter(S, q.t, 1),
          on = q.own ? q.own === part : SIM.onStep(S, q.t, part),
          near = q.list.some(p => !far(p.x + p.w / 2, 30));
        for (const k of ["body", "edge", "shine", "fog", "wire", "light"]) q[k].visible = near;
        if (on && !q.on) q.flash = 1;
        q.on = on;
        q.k += ((on ? 1 : 0) - q.k) * ease(dt, on ? 30 : 16);
        q.flash = Math.max(0, q.flash - dt * 3.2);
        if (!near) continue;
        // 色は、大きい札の字の色。「3」の拍で、つぎの字の子がもうのれるときだけは、つぎの字の色
        COL.set(PART[on && part !== letter ? next : letter]);
        if (!q.own && n > 2.8) COL.lerp(TO.set(PART[next]), (n - 2.8) * 5);
        for (const k of ["body", "fog", "wire", "light"]) q[k].material.color.copy(COL);
        q.edge.material.color.set(CREAM);
        q.body.visible = q.edge.visible = q.shine.visible = q.light.visible = q.k > 0.03;
        q.fog.visible = q.wire.visible = q.k < 0.97;
        q.body.material.opacity = 0.86 * q.k;
        q.body.material.userData.em.value = 0.38 + q.flash * 0.7;
        q.edge.material.userData.em.value = 0.55 + q.flash * 0.6;
        q.edge.visible = q.k > 0.4;
        q.shine.material.opacity = 0.75 * q.k;
        q.light.material.opacity = q.k * (0.85 + Math.sin(time * 2) * 0.1);
        q.wire.material.opacity = 0.62 * (1 - q.k);
        q.fog.material.opacity = 0.15 * (1 - q.k) + q.flash * 0.1;
        // 字の札。階段では、小節の頭で、くるりと次の字になる。右の小さい札が、つぎの字
        const big = 1 + q.flash * 0.22 + (on ? 0.06 : 0);
        for (const { x, y, w } of q.list) {
          if (far(x + w / 2)) continue;
          const z = D / 2 + 0.16,
            h = y + 0.5;
          if (q.own) {
            put(signs, letter, x + w / 2, h, z, big);
            continue;
          }
          const open = n < 0.35 ? n / 0.35 : n > 2.8 ? (3 - n) / 0.2 : 1, // 札の向き。0 で真横
            up = cl((n - 2) * 3); // 「3」で、つぎの札が前へ出る
          put(signs, letter, x + w / 2, h, z, big, big, big, (1 - open) * (n < 1 ? 1.4 : -1.4));
          put(signs, next, x + w - 0.42 - up * 0.1, h - 0.04 + up * 0.06, z, (0.52 + up * 0.26) * (n < 0.35 ? n / 0.35 : 1));
        }
      }
      send(signs);
      // 階段の「1・2・3」
      stairs.forEach((q, i) => {
        const show = !far(q.x + 1.5);
        digits.forEach((m, k) => {
          const lit = Math.floor(n) === k;
          place(m, i, q.x + 0.27 + k * 0.29, q.y + 0.5, D / 2 + 0.12, show ? (lit ? 1.35 - (n - k) * 0.25 : 0.85) : 0);
          m.setColorAt(i, COL.set(lit ? "#ffe27a" : "#a08fb8"));
        });
      });
      if (stairs.length) for (const m of digits) m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;

      windows.forEach((w, i) => w.draw(S, S.calls[i], { dt, time, show: !far(L.calls[i].x, 34) }));
      // ひびの橋
      thin.forEach((q, i) => {
        const c = S.crumble.get(q.k),
          left = c && !c.down ? 26 - c.t - a : 99, // 落ちるまで、あと何コマか
          fall = c?.down ? (c.t - 26 + a) / 60 : 0,
          split = c && left < 34;
        q.s = c?.down && fall > 0.8 ? 0 : c ? q.s || 1 : mix(q.s, 1, ease(dt, 8));
        const s = far(q.x, 34) ? 0 : q.s,
          jig = split && !fall ? Math.sin(time * 70 + i * 2) * 0.03 * (1 - left / 34) : 0,
          x = q.x + 0.5 + jig,
          y = q.y + 1 - fall * fall * 22 + jig * 0.5,
          rz = fall * (i % 2 ? 1.5 : -1.5);
        for (const [m, k] of [
          [sheetIm, s],
          [rimIm, s],
          [fewIm, split || fall ? 0 : s],
          [manyIm, split || fall ? s : 0],
        ])
          place(m, i, x, y, 0, k, k, k, m === sheetIm || m === rimIm ? 0 : q.turn, rz);
      });
      for (const m of [sheetIm, rimIm, fewIm, manyIm]) m.instanceMatrix.needsUpdate = true;
    }
    // 雑音の字の札。list は、見えている字つきの雑音 { i, x, y, s 大きさ, part }
    function letters(S, list, { dt, time }) {
      const part = S.ch[S.order[0]]?.part;
      clear(tags);
      for (const f of list) {
        const u = (bump[f.i] = Math.max(0, (bump[f.i] || 0) - dt)),
          mine = f.part === part;
        put(
          tags,
          f.part,
          f.x + Math.sin(time * 40) * 0.08 * u,
          f.y + f.s * 1.05 + 0.5 + Math.sin(time * 3 + f.i) * 0.04,
          0.7,
          (mine ? 1.08 + Math.sin(time * 7) * 0.06 : 0.86) + Math.sin(Math.min(1, u / 0.7) * Math.PI) * 0.5,
          undefined,
          undefined,
          Math.sin(time * 1.8 + f.i) * 0.25,
        );
      }
      // 先頭が代わったら、その子の字を、頭の上に
      tag = Math.max(0, tag - dt);
      const up = S.dashT || S.kindle ? 3.3 : 2.55; // 頭の上にゲージが出ている間は、その上に
      if (tag && part && S.phase === "play")
        put(tags, part, S.x, S.y + up + Math.abs(Math.sin(time * 6)) * 0.1, 0.5, 0.95 * Math.min(1, tag * 5));
      send(tags);
    }
    return { reset, draw, letters, event: e => ON[e.k]?.(e) };
  }
  // 大窓の絵。まるい鉛のわく disc、まん中の花の芯 eye、字ごとの花びら leaf
  function pane(q) {
    const word = q.rows.join(""),
      N = word.length,
      cx = q.x,
      cy = q.y + 0.5,
      z = -3.2,
      s = 0.25,
      n = Math.floor(BIG / s),
      disc = new Builder(),
      eye = new Builder(),
      leaf = Array.from({ length: N }, () => new Builder());
    const shard = (b, i, j, c, d = 0.02) => {
      const x = cx + (i - 0.43) * s,
        y = cy + (j - 0.43) * s,
        w = s * 0.86;
      b.face([[x, y, z + d], [x + w, y, z + d], [x + w, y + w, z + d], [x, y + w, z + d]], [0, 0, 1], "plain", c, [0.92, 0.92, 1, 1]); // prettier-ignore
    };
    for (let j = -n; j <= n; j++) {
      const w = Math.sqrt(Math.max(0, (n + 1.2) ** 2 - j * j)) * s * 2;
      disc.box(cx, cy + (j - 0.5) * s, z - 0.1, w, s, 0.14, "plain", LEAD, { low: 1, under: j === -n });
      for (let i = -n; i <= n; i++) {
        const d = Math.hypot(i, j) / n;
        if (d > 1.01) continue;
        if (d < 0.2) {
          shard(eye, i, j, d < 0.08 ? "#fff6d8" : hash(i, j, 371) < 0.4 ? "#ffd34a" : "#ffe9a0");
          continue;
        }
        // 上から右まわりに、花びらの番号。花びらと花びらの間は、鉛のわくが見える
        const t = ((Math.atan2(i, j) / (Math.PI * 2) + 1) % 1) * N,
          k = Math.floor(t),
          side = Math.min(t - k, k + 1 - t), // 花びらの、ふちからの近さ
          p = word[k];
        if (d < 0.25 || side * d * n * s * ((Math.PI * 2) / N) < 0.12) continue;
        const rim = d > 0.92,
          tip = d > 0.8 && !rim,
          c = rim
            ? hash(i, j, 372) < 0.5
              ? "#ffd98a"
              : "#ffc060"
            : tip && side < 0.22
              ? "#ff9ad0"
              : side > 0.36 && d > 0.45 && d < 0.75
                ? "#ffffff"
                : hash(i, j, 373) < 0.3
                  ? PALE[p]
                  : PART[p];
        shard(leaf[k], i, j, c);
      }
    }
    return { disc, eye, leaf, at: 0.5 };
  }
  // 歌い返しの大窓と、その前にいすわる大きな雑音、雑音が歌った字の札。
  // q: 窓の場所と、歌う字の並び rows。花びらは、ぜんぶの字の数だけある。mesh・plates は、上の部品。
  // art: 窓の絵。at は、花びらのまん中の角度(字1つ分の、何割か)。twig があれば、答えてから4拍あとに、そこもともる(雪の結晶)
  // rows の中が、字の列のならび(["SAT", "BTA"] など)なら、輪唱。字は左から右へつながり、歌った字から次の字へ、4拍かけて光が走る
  function bigWindow(root, q, mesh, plates, art = pane(q)) {
    const word = q.rows.flat().join(""),
      canon = Array.isArray(q.rows[0]),
      where = canon ? q.rows.flatMap((row, r) => row.flatMap((w, c) => [...w].map((_, i) => ({ r, c, i })))) : [], // 花びらが、どの行・列・字か
      N = word.length,
      cx = q.x,
      cy = q.y + 0.5,
      z = -3.2;
    const glow = { em: 0.05, life: 1 },
      back = mesh(art.disc, { life: 1 }),
      heart = mesh(art.eye, glow),
      petals = art.leaf.map(b => ({ m: mesh(b, glow), k: 0, flash: 0 })),
      twigs = (art.twig || []).map(b => ({ m: mesh(b, glow), k: 0, t: 0 }));
    // 窓から、床へのびる光
    const rayGeo = new THREE.BufferGeometry(),
      pos = [],
      col = [],
      idx = [];
    for (let k = 0; k < N; k++) {
      const t = ((k + art.at) / N) * Math.PI * 2,
        [x, y] = [cx + Math.sin(t) * BIG * 0.62, cy + Math.cos(t) * BIG * 0.62],
        i = pos.length / 3;
      COL.set(PART[word[k]]);
      const fx = cx + (x - cx) * 2;
      pos.push(x - 0.9, y, z + 0.1, x + 0.9, y, z + 0.1, fx + 1.5, cy - 6.4, 1.6, fx - 1.5, cy - 6.4, 1.6);
      for (const a of [0.34, 0.34, 0, 0]) col.push(COL.r, COL.g, COL.b, a);
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    rayGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    rayGeo.setAttribute("color", new THREE.Float32BufferAttribute(col, 4));
    rayGeo.setIndex(idx);
    const light = new THREE.Mesh(
      rayGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
    );
    light.renderOrder = 3;
    root.add(light);

    // 大きな雑音。まわりの箱が、ざらざら動く
    const BOXES = 54,
      unit = new Builder().box(0, -0.5, 0, 1, 1, 1, "plain", WHITE, { ...SOLID, low: 0.75 }).geometry(),
      body = inst(root, unit, material("tile", { flicker: true, life: 0 }), BOXES),
      face = inst(root, unit, material("tile", { em: 1.2, life: 1 }), 3),
      DARK = ["#4c4660", "#7d7698", "#38314a", "#5a5272"];
    for (let i = 0; i < BOXES; i++) body.setColorAt(i, COL.set(DARK[i % 4]));
    const dark = inst(root, unit, material("tile", { em: 0, life: 1 }), 1); // 口の中
    dark.setColorAt(0, COL.set("#1c1630"));

    // 字の札。row は、いま歌っている行、pop[i] は、出てきたばかりの度合い
    const signs = plates(N, 0.55),
      dot = inst(root, unit, material("tile", { em: 0.75, life: 1 }), canon ? 60 : 0),
      wait = inst(root, unit, material("tile", { em: 0.5, life: 1 }), 6);
    dot.setColorAt(0, COL.set(WHITE));
    place(dot, 0, 0, -99, 0, 0);
    let size = 1,
      mouth = 0,
      jolt = 0,
      laugh = 0,
      pop = [],
      gone = 0;
    const spot = i => ({ x: cx + (i - (q.rows[row()]?.length - 1) / 2) * 1.75, y: q.y - 2.7 }),
      // 輪唱の、行 r の、列 c の、i 番めの字の場所
      knot = (r, c, i) => {
        const w = q.rows[r];
        return { x: cx + (i - (w[c].length - 1) / 2) * 2.7, y: q.y - 2.9 + ((w.length - 1) / 2 - c) * 2.1 };
      };
    let state = null;
    // 輪唱の字と、字から字へ走る光。丸は1拍に1つともり、4拍で、次の字にとどく。とどいた字は、ひびいている間、輪につつまれて、大きくゆれる
    function strands(S, c, row, time) {
      let n = 0;
      const { late, ring } = SIM.K,
        soon = 0.5, // 字がふくらみはじめる、とどく前の拍
        put = (x, y, s, color, z = 0.95) => {
          place(dot, n, x, y, z, s, s, 0.12);
          dot.setColorAt(n++, COL.set(color));
        };
      for (let k = 0; k < 6; k++) {
        const at = row[k] && knot(c.row, k, 0); // 字のうしろの、帯
        place(wait, k, cx, at ? at.y : -99, 0.7, at ? (cx - at.x) * 2 + 2 : 0, 1.05, 0.1);
        wait.setColorAt(k, COL.set("#1a2560"));
      }
      wait.instanceMatrix.needsUpdate = wait.instanceColor.needsUpdate = true;
      row.forEach((w, k) => {
        const o = c.cols[k],
          age = o.n && o.n < w.length ? S.beat - o.t : -1; // 歌ってから、何拍たったか
        [...w].forEach((p, i) => {
          const at = knot(c.row, k, i),
            done = i < o.n,
            next = i === o.n,
            here = next && age >= late - soon, // いま重ねる字
            left = here ? cl((late + ring - age) / (ring + soon)) : 0;
          if (i < w.length - 1) {
            const to = knot(c.row, k, i + 1),
              run = i === o.n - 1 && age >= 0;
            for (let j = 1; j < late; j++) {
              const on = i < o.n - 1 || (run && age >= j);
              put(mix(at.x, to.x, 0.2 + (j / late) * 0.6), at.y, on ? 0.34 : 0.22, on ? PALE[p] : "#7f8fd8");
            }
            if (run && age < late) put(mix(at.x + 0.4, to.x - 0.4, age / late), at.y, 0.5, WHITE, 1.05);
          }
          if (i >= c.shown) return put(at.x, at.y, 0.26, "#8f9cd0");
          if (here)
            for (let a = 0; a < 12; a++) {
              const t = (a / 12) * Math.PI * 2;
              if (a / 12 < left) put(at.x + Math.sin(t) * 1.12, at.y + Math.cos(t) * 1.12, 0.2, WHITE, 1.05);
            }
          place(
            signs[p],
            signs[p].count++,
            at.x,
            at.y + (next && !o.n ? Math.abs(Math.sin(time * 5)) * 0.14 : 0),
            0.9,
            done ? 1.15 : here ? 1.65 + Math.sin(time * 14) * 0.08 : next && !o.n ? 1.5 : 1.15,
            undefined,
            undefined,
            done ? 0 : Math.sin(time * 2 + i) * 0.08,
          );
        });
      });
      while (n < 60) place(dot, n++, 0, -99, 0, 0);
      dot.instanceMatrix.needsUpdate = dot.instanceColor.needsUpdate = true;
    }
    const row = () => Math.min(state?.row || 0, q.rows.length - 1);
    return {
      reset() {
        size = 1;
        mouth = jolt = laugh = gone = 0;
        pop = [];
        for (const p of petals) p.k = p.flash = 0;
        for (const p of twigs) p.k = p.t = 0;
      },
      call(e) {
        mouth = 1;
        pop[e.n] = 1;
      },
      wrong() {
        laugh = 1;
      },
      answer(e) {
        jolt = 1;
        if (canon) {
          petals[where.findIndex(o => o.r === e.row && o.c === e.c && o.i === e.n - 1)].flash = 1;
          return knot(e.row, e.c, e.n - 1);
        }
        const k = q.rows.slice(0, e.row).join("").length + e.n - 1;
        petals[k].flash = 1;
        pop[e.n - 1] = 0.7;
        const r = q.rows[e.row].length;
        return { x: cx + (e.n - 1 - (r - 1) / 2) * 1.75, y: q.y - 2.7 };
      },
      // 輪唱: こだまが返った・とぎれた。つぎに重ねる字の場所を返す
      ring: e => knot(e.row, e.c, e.n),
      fade(e) {
        laugh = 0.7;
        return knot(e.row, e.c, e.n - 1);
      },
      early(e) {
        laugh = 0.7;
        return knot(e.row, e.c, e.n);
      },
      echo() {
        pop = [];
        jolt = 1.6;
      },
      // 返すのは、いま、こまかい枝がともった字の、枝の場所と声部
      draw(S, c, { dt, time, show }) {
        state = c;
        for (const m of [back, heart, light, body, face, dark, wait, dot, ...[...petals, ...twigs].map(p => p.m), ...Object.values(signs)])
          m.visible = show;
        if (!show) return [];
        const open = S.helps[c.i].open > 0,
          sung = canon ? 0 : q.rows.slice(0, c.row).join("").length + c.n,
          lit = k => (canon ? where[k].r < c.row || (where[k].r === c.row && where[k].i < c.cols[where[k].c].n) : k < sung);
        // 花びら
        petals.forEach((p, k) => {
          p.k += ((lit(k) ? 1 : 0) - p.k) * ease(dt, lit(k) ? 12 : 7);
          p.flash = Math.max(0, p.flash - dt * 1.8);
          const u = p.k;
          p.m.material.color.setRGB(mix(0.3, 1, u), mix(0.26, 1, u), mix(0.4, 1, u));
          p.m.material.userData.em.value = mix(0.04, open ? 1.05 + Math.sin(time * 2 + k) * 0.08 : 0.8, u) + p.flash * 0.9;
        });
        const fresh = [];
        twigs.forEach((p, k) => {
          const was = p.t;
          p.t = lit(k) ? p.t + (dt * S.L.stage.bpm) / 60 : 0;
          if (was < SIM.K.late && p.t >= SIM.K.late) {
            const t = ((k + art.at) / N) * Math.PI * 2;
            fresh.push({ x: cx + Math.sin(t) * BIG * 0.6, y: cy + Math.cos(t) * BIG * 0.6, part: word[k] });
            petals[k].flash = 0.7;
          }
          p.k += ((p.t >= SIM.K.late ? 1 : 0) - p.k) * ease(dt, 8);
          p.m.material.color.setRGB(mix(0.24, 1, p.k), mix(0.28, 1, p.k), mix(0.5, 1, p.k));
          p.m.material.userData.em.value = mix(0.03, open ? 1 + Math.sin(time * 2 + k) * 0.08 : 0.8, p.k) + petals[k].flash * 0.4 * p.k;
        });
        const all = petals.reduce((a, p) => a + p.k, 0) / N,
          h = open ? 1 : 0;
        gone += (h - gone) * ease(dt, 3);
        heart.material.userData.em.value = mix(0.04, 1.2, gone);
        heart.material.color.setRGB(mix(0.35, 1, gone), mix(0.3, 1, gone), mix(0.42, 1, gone));
        light.material.opacity = all * all * 0.5 + gone * 0.5;
        // 大きな雑音。歌い返されるたびに、小さくなる
        const left = open ? 0 : 1 - (c.row / q.rows.length) * 0.42;
        size += (left - size) * ease(dt, open ? 9 : 5);
        mouth = Math.max(0, mouth - dt * 3.2);
        jolt = Math.max(0, jolt - dt * 3);
        laugh = Math.max(0, laugh - dt * 1.3);
        const k = size < 0.03 ? 0 : size * 3.1,
          beat = S.beat - Math.floor(S.beat),
          tick = Math.floor(time * 9),
          x0 = cx + Math.sin(time * 47) * 0.16 * Math.min(1, jolt) + Math.sin(time * 26) * 0.1 * laugh,
          y0 = cy + Math.sin(time * 1.3) * 0.12 + Math.abs(Math.sin(time * 13)) * 0.22 * laugh,
          fat = 1 + mouth * 0.12 + Math.pow(1 - beat, 3) * 0.03,
          zz = -1.5;
        for (let i = 0; i < BOXES; i++) {
          const r = (j, m) => hash(i, j, 380 + (m ? tick : 0));
          if (!i) {
            place(body, i, x0 + (r(1, 1) - 0.5) * 0.08, y0, zz, k * 0.98 * fat, k * 0.92 * fat, k * 0.7);
            continue;
          }
          const t = r(2) * 6.28 + (r(3, 1) - 0.5) * 0.35,
            d = (0.36 + r(4) * 0.26) * k * fat,
            b = k * (0.12 + r(5) * 0.2);
          place(body, i, x0 + Math.cos(t) * d * 1.06, y0 + Math.sin(t) * d * 0.98, zz + (r(6) - 0.35) * k * 0.42, b);
        }
        // 目は、先頭の子を見る。口は、歌うときに開く
        const look = cl((S.x - cx) * 0.06, -0.3, 0.3),
          f = zz + k * 0.62,
          lid = (time * 0.4) % 1 < 0.03 || laugh > 0.1 ? 0.25 : 1;
        for (const d of [-1, 1])
          place(face, (d + 1) / 2, x0 + (look + d * 0.6) * k * 0.32, y0 + k * 0.14, f, k * 0.13, k * 0.24 * lid, 0.12);
        const m = Math.max(mouth, laugh * 0.6 * Math.abs(Math.sin(time * 13)));
        place(dark, 0, x0 + look * k * 0.3, y0 - k * 0.2, f, k * (0.2 + m * 0.12), k * (0.05 + m * 0.24), 0.12);
        place(face, 2, 0, -99, 0, 0);
        for (const o of [body, face, dark]) o.instanceMatrix.needsUpdate = true;
        // 字の札。歌い返せた字は、明るく、少し上へ。つぎに押す字は、大きくゆれる
        const text = open || canon ? "" : q.rows[c.row] || "";
        for (const p in signs) signs[p].count = 0;
        if (canon) strands(S, c, open ? [] : q.rows[c.row] || [], time);
        for (let i = 0; i < 6 && !canon; i++) {
          const w = spot(i);
          const dot = i < text.length && i >= c.shown && c.at !== null;
          place(wait, i, w.x, w.y, 0.9, dot ? (i < c.shown && i === c.n ? 0.3 + Math.sin(time * 8) * 0.06 : 0.2) : 0);
        }
        wait.instanceMatrix.needsUpdate = true;
        [...text].forEach((p, i) => {
          pop[i] = Math.max(0, (pop[i] || 0) - dt * 3);
          if (i >= c.shown) return;
          const w = spot(i),
            done = i < c.n,
            next = i === c.n,
            u = Math.sin(Math.min(1, pop[i]) * Math.PI) * 0.35;
          place(
            signs[p],
            signs[p].count++,
            w.x + Math.sin(time * 34 + i) * 0.12 * laugh,
            w.y + (done ? 0.28 : next ? Math.abs(Math.sin(time * 5)) * 0.16 : 0),
            0.9,
            (done ? 1.05 : next ? 1.62 : 1.42) + u,
            undefined,
            undefined,
            done ? time * 0 : Math.sin(time * 2 + i) * 0.16,
          );
        });
        for (const p in signs) signs[p].instanceMatrix.needsUpdate = true;
        return fresh;
      },
    };
  }
  g.GLASS = { create, plate, bigWindow };
})(globalThis);
