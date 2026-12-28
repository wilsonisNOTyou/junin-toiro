/* 音のない城だけのしかけの絵。2人のとびら、消えているあかり、10の窓、静けさの波と、大きな雑音。
   いばら・四つの鈴・とげ・花の門は、空の面と同じ物(gadgets.js)を使う。
   見た目だけで、当たりの決まりは sim.js が持つ */
(function (g) {
  const THREE = g.THREE,
    { hash, Builder, WHITE, material, dotGeometry } = g.VOXEL,
    { ART, THIN, pal, cl, mix, ease, place, inst, unit, beam, figure } = g.FX,
    { PART, PALE, LEAD, shard } = g.CITY,
    LV = g.LEVEL,
    SIM = g.SIM,
    BOW = g.ISLES.BOW,
    HUE = Object.fromEntries(BOW),
    COL = new THREE.Color(),
    SOLID = { under: true, back: true },
    tint = (c, to, k) => "#" + COL.set(c).lerp(new THREE.Color(to), k).getHexString();
  const LANE = { S: 5, A: 3.55, T: 2.1, B: 0.65 }, // 波の、声ごとの段の高さ(床から)
    HIGH = 6.2, // 波の高さ
    GRAINS = 84,
    BODY = 30; // 大きな雑音の、箱の数

  // 1人の窓。その子の声の色の、色ガラス。w・h は、大きさ
  function pane(id, w, h) {
    const b = new Builder(),
      f = new Builder(),
      s = 0.24,
      cols = Math.round(w / s) | 1,
      rows = Math.round(h / s),
      half = cols / 2,
      c = HUE[id],
      deep = id === "white" ? "#8fb4e8" : id === "silver" ? "#6f86d0" : tint(c, "#2a1a4a", 0.34),
      set = [c, tint(c, "#ffffff", 0.35), tint(c, "#ffffff", 0.7), deep];
    const inside = (cx, j) => {
      const top = rows - 1 - j;
      return top >= half - 0.5 || Math.abs(cx) <= half * Math.sqrt(1 - ((half - 0.5 - top) / half) ** 2) + 0.1;
    };
    f.box(0, -0.34, 0.1, cols * s + 0.9, 0.34, 0.6, "slab", WHITE, { under: true });
    for (let j = -1; j <= rows; j++) {
      // わくは、1段ずつの細長い箱で、まるく
      const top = rows - 1 - Math.min(j, rows - 1),
        k = top < half ? Math.sqrt(1 - ((half - top) / (half + 0.4)) ** 2) : 1;
      f.box(0, j * s, 0, cols * s * k + 0.5, s + 0.01, 0.16, "gold", "#fff0c8", { low: 1 });
      if (j >= 0 && j < rows) f.box(0, j * s, 0.03, Math.max(0.1, cols * s * k + 0.1), s + 0.01, 0.14, "plain", LEAD, { low: 1 });
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const cx = i - (cols - 1) / 2;
        if (!inside(cx, j)) continue;
        // まん中から広がる光のすじと、ひし形
        const ax = Math.abs(cx),
          dy = j - rows * 0.42,
          ray = Math.floor(((Math.atan2(dy, ax + 0.01) / Math.PI) * 9 + 9) % 2),
          far = Math.hypot(ax, dy),
          rim = !inside(cx - 1, j) || !inside(cx + 1, j) || !inside(cx, j + 1) || i === 0 || i === cols - 1 || !j,
          v = rim
            ? Math.round(ax + j) % 2
              ? "#ffd766"
              : "#fff0b0"
            : far < 2.6
              ? set[2]
              : far < 3.8
                ? "#ffe9a0"
                : set[(ray + (Math.floor(far / 3) % 2) * 3) % 4];
        shard(b, (cx - 0.43) * s, (j + 0.07) * s, 0.12, s * 0.86, s * 0.86, v, 0);
      }
    return { glass: b.geometry(), frame: f.geometry(), h: rows * s, w: cols * s };
  }

  function create(o) {
    const { root, L, bits, rings, props, dots, box } = o,
      base = g.GADGETS.create({ ...o, ringer: p => SIM.seatsOf(L.stage, [])[p] }),
      tall = (x, y) => {
        let h = 0;
        while (h < 9 && ![LV.EARTH, LV.STONE].includes(L.at(Math.floor(x), Math.floor(y) + h))) h++;
        return h;
      };
    const spark = (x, y, n, c, v = 4, up = 1) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.28,
          k = v * (0.4 + Math.random() * 0.6);
        bits.add({ x, y, z: 0.6, vx: Math.cos(a) * k, vy: Math.sin(a) * k + up, drag: 2.4, life: 0.5 + Math.random() * 0.5, s: 0.08 + Math.random() * 0.08, vr: 5, c: c[i % c.length] }); // prettier-ignore
      }
    };

    // ---- 2人のとびら。通れる2人が、上にいる ----
    const doors = L.rooms.map(q => {
      const y = L.segs.find(s => q.a - 2 < s.x + s.w).base, // 入口は、前の区間の床の高さ
        h = Math.min(3.9, tall(q.a - 0.5, y) - 0.4);
      for (const z of [-2.75, 2.55]) props.box(q.a, y, z, 0.42, h, 0.42, "slab", WHITE, { low: 0.7 }).box(q.a, y, z, 0.8, 0.4, 0.7, "gold");
      props
        .box(q.a, y + h, -0.1, 0.6, 0.4, 5.9, "slab", WHITE, { under: true })
        .box(q.a, y + h + 0.4, -0.1, 2.6, 0.18, 1.3, "gold", WHITE, { under: true });
      const kids = q.ids.map((id, i) => {
        const m = dots(figure(id), 0.3);
        m.scale.setScalar(0.62);
        m.position.set(q.a + (i - 0.5) * 1.12, y + h + 0.58, 0.1);
        m.castShadow = true;
        const ray = beam(root, HUE[id], 0.16, 0.34, h, 0.5);
        ray.position.set(q.a + (i - 0.5) * 0.5, y, 0.4);
        return { m, ray, id };
      });
      return { ...q, y, h, kids, k: 0 };
    });

    // ---- 消えているあかり。ともると、スポットライトになる ----
    const starGeo = dotGeometry(ART.star, pal("#ffd83a", "#3a4a86", "#fff8d0"), THIN);
    const dims = L.dims.map(q => {
      props
        .box(q.x, q.y, -1.9, 0.9, 0.22, 0.9, "slab")
        .box(q.x, q.y + 0.22, -1.9, 0.2, 1.7, 0.2, "gold", "#e8d8b0")
        .box(q.x, q.y + 1.9, -1.9, 0.8, 0.14, 0.8, "gold")
        .box(q.x, q.y + 2.76, -1.9, 0.94, 0.16, 0.94, "gold", WHITE, { under: true })
        .box(q.x, q.y + 2.92, -1.9, 0.4, 0.24, 0.4, "gold")
        .box(q.x, q.y - 0.02, -0.2, 2.5, 0.06, 2, "gold", "#fff6d8", { em: 0.1 });
      const lamp = box(new Builder().box(0, 0, 0, 0.6, 0.72, 0.6, "plain", "#ffe2a0", SOLID), { life: 1, em: 0 }, false),
        ray = beam(root, "#fff0b8", 0.5, 1.35, 9, 0.5),
        star = dots(starGeo, 0.45);
      lamp.position.set(q.x, q.y + 2.04, -1.9);
      ray.position.set(q.x, q.y, -0.1);
      return { ...q, lamp, ray, star, k: 0 };
    });

    // ---- 10の窓 ----
    const posts = L.posts.map((q, i) => {
      const room = tall(q.x, q.y),
        w = room < 3 ? 2.1 : 2.6,
        a = pane(q.id, w, Math.min(5.2, room - 0.55)),
        z = g.CASTLE.FACE + 0.14,
        glass = new THREE.Mesh(a.glass, material("tile", { life: 1, em: 0.05 })),
        frame = new THREE.Mesh(a.frame, material("tile", { life: -1 })),
        ghost = dots(figure(q.id), 0.02),
        ray = beam(root, HUE[q.id], w * 0.45, w * 0.62, a.h + 0.6, 0.34);
      glass.position.set(q.x, q.y + 0.2, z);
      frame.position.copy(glass.position);
      root.add(glass, frame);
      ghost.position.set(q.x, q.y + 0.42, z + 0.2);
      ghost.scale.set(0.9, 0.9, 0.2);
      ghost.material.color.set("#1c1838");
      ray.position.set(q.x, q.y, -1.6);
      props.box(q.x, q.y - 0.02, -0.4, w + 0.4, 0.06, 2.4, "gold", tint(HUE[q.id], "#ffffff", 0.3), { em: 0.1 });
      return { ...q, i, glass, frame, ghost, ray, k: 0, flash: 0, h: a.h };
    });
    // とびらの上の、まるい窓。花びらは、10人の色。1つの窓がともるたびに、1まいともる。さいごの1まいは、レッド
    const gate = L.helps.findIndex(h => h.by === "post"),
      rose =
        gate < 0
          ? null
          : (() => {
              const [{ x, y }] = g.CASTLE.roses(L),
                z = g.CASTLE.FACE + 0.1,
                s = 0.24,
                R = 2.7,
                n = Math.floor(R / s),
                order = [...L.posts.map(p => p.id), "red"],
                leaf = order.map(() => new Builder()),
                f = new Builder();
              for (let j = -n - 1; j <= n + 1; j++) {
                const k = w => Math.sqrt(Math.max(0, w * w - j * j)) * s * 2;
                f.box(0, (j - 0.5) * s, 0, k(n + 2.2), s + 0.01, 0.16, "gold", "#fff0c8", { low: 1 });
                if (Math.abs(j) <= n) f.box(0, (j - 0.5) * s, 0.03, k(n + 0.9), s + 0.01, 0.16, "plain", LEAD, { low: 1 });
              }
              for (let j = -n; j <= n; j++)
                for (let i = -n; i <= n; i++) {
                  const d = Math.hypot(i, j);
                  if (d > n + 0.3) continue;
                  const t = ((Math.atan2(i, j) / (Math.PI * 2) + 1) * 10 + 0.5) % 10,
                    k = Math.floor(t),
                    edge = Math.abs((t % 1) - 0.5) > 0.5 - 0.5 / Math.max(1, d * 0.62),
                    c = HUE[order[k]];
                  shard(leaf[k], (i - 0.43) * s, (j - 0.43) * s, 0.12, s * 0.86, s * 0.86, d < 2.2 ? "#fff6c8" : edge ? tint(c, "#2a1a4a", 0.4) : d > n - 1.2 ? tint(c, "#ffffff", 0.6) : d < 5.4 ? tint(c, "#ffffff", 0.35) : c, 0); // prettier-ignore
                }
              const frame = new THREE.Mesh(f.geometry(), material("tile", { life: -1 }));
              frame.position.set(x, y, z);
              root.add(frame);
              return {
                x,
                y,
                order,
                leaves: leaf.map(b => {
                  const m = new THREE.Mesh(b.geometry(), material("tile", { life: 1, em: 0.05 }));
                  m.position.set(x, y, z);
                  root.add(m);
                  return { m, k: 0 };
                }),
              };
            })();

    // ---- 静けさの波と、大きな雑音 ----
    const call = L.calls.find(q => q.tide),
      wave =
        call &&
        (() => {
          const cube = unit("plain", 1, 1, { low: 0.75 });
          return {
            floor: L.segs.find(s => call.x < s.x + s.w).base,
            grain: inst(root, cube, material("tile", { flicker: true, life: 1 }), GRAINS),
            lane: inst(root, cube, material("tile", { life: 1, em: 0.75 }), 4 * 9),
            hole: inst(root, cube, material("tile", { life: 1, em: 0.9 }), 4 * 10),
            body: inst(root, cube, material("tile", { flicker: true, life: 1 }), BODY, true),
            face: inst(root, cube, material("tile", { life: 1, em: 1.2 }), 3),
            mouth: inst(root, cube, material("tile", { life: 1 }), 1),
            size: 1,
            gasp: 0,
            jolt: 0,
            seen: 0,
            x: 0,
            pop: {},
          };
        })();
    if (wave) {
      for (const m of [wave.grain, wave.lane, wave.hole, wave.body, wave.face, wave.mouth]) {
        for (let i = 0; i < m.instanceMatrix.count; i++) {
          place(m, i, 0, -99, 0, 0);
          m.setColorAt(i, COL.set("#ffffff"));
        }
        m.frustumCulled = false;
      }
      for (let i = 0; i < BODY; i++) wave.body.setColorAt(i, COL.set(["#4c4660", "#7d7698", "#38314a"][i % 3]));
      for (let i = 0; i < GRAINS; i++) wave.grain.setColorAt(i, COL.set(["#4c4660", "#6d6688", "#2c2740"][i % 3]));
      wave.mouth.setColorAt(0, COL.set("#171226"));
    }

    function reset(S) {
      base.reset(S);
      for (const d of doors) d.k = 0;
      for (const q of dims) q.k = 0;
      for (const q of posts) q.k = q.flash = 0;
      if (rose) for (const l of rose.leaves) l.k = 0;
      if (wave) Object.assign(wave, { size: 1, gasp: 0, jolt: 0, seen: 0, pop: {}, melt: false });
    }

    const ON = {
      lit: e => {
        spark(e.x, e.y + 2.4, 22, ["#ffe27a", "#ffffff", "#fff3b0"], 5);
        rings.add({ x: e.x, y: e.y + 2.4, z: -1, from: 0.4, to: 3, life: 0.6, c: "#fff0a0", flat: false });
      },
      post: e => {
        const q = posts.find(p => p.id === e.id);
        q.flash = 1;
        spark(e.x, e.y + 1.6, 40, [HUE[e.id], "#ffffff", "#ffd83a"], 7, 2);
        for (let i = 0; i < 3; i++) rings.add({ x: e.x, y: e.y + 1.6, z: -1.6, from: 0.8, to: 4 + i * 1.4, life: 0.8, c: i % 2 ? "#ffffff" : HUE[e.id], o: 0.7, flat: false, wait: i * 0.1 }); // prettier-ignore
      },
      surge: () => {
        if (wave) Object.assign(wave, { gasp: 1, pop: {} });
      },
      answer: e => {
        if (!wave) return;
        wave.pop[e.part] = 1;
        spark(e.x, wave.floor + LANE[e.part], 12, [PART[e.part], PALE[e.part], "#ffffff"], 4, 0);
        const q = posts.find(p => p.id === e.id); // 窓の子が歌った
        if (q) q.flash = 0.7;
      },
      chord: e => {
        for (const [i, p] of [..."SATB"].entries()) {
          spark(e.x, wave.floor + LANE[p], 14, [PART[p], "#ffffff", "#ffe27a"], 6, 1);
          rings.add({ x: e.x, y: wave.floor + LANE[p], z: 0.4, from: 0.4, to: 3.2, life: 0.7, c: PART[p], flat: false, wait: i * 0.05 });
        }
      },
      echo: () => {
        if (wave) wave.jolt = 1.4;
      },
      swamp: e => spark(e.x, e.y + 1, 22, ["#4c4660", "#8d86a6", "#c9c2de"], 6, 2),
    };

    function draw(S, d) {
      base.draw(S, d);
      const { dt, time, camX } = d,
        far = (x, r = 26) => Math.abs(x - camX) > r;
      for (const q of doors) {
        const show = !far(q.a),
          here = S.room === q.i;
        q.k += ((Math.abs(S.x - q.a) < 3 ? 1 : here ? 0.35 : 0.65) - q.k) * ease(dt, 6);
        for (const [i, c] of q.kids.entries()) {
          c.m.visible = c.ray.visible = show;
          if (!show) continue;
          const mine = S.crew.includes(c.id);
          c.m.rotation.y = Math.sin(time * 1.4 + i * 2) * 0.3;
          c.m.position.y = q.y + q.h + 0.58 + Math.abs(Math.sin(time * 2.6 + i)) * 0.08 * q.k;
          c.m.material.userData.em.value = mine ? 0.3 : 0.1;
          c.ray.material.opacity = q.k * (0.55 + Math.sin(time * 3 + i * 1.7) * 0.12);
        }
      }
      dims.forEach((q, i) => {
        const on = S.dims[i].on;
        q.k += ((on ? 1 : 0) - q.k) * ease(dt, on ? 9 : 20);
        const show = !far(q.x),
          need = S.ch.silver && !S.ch.silver.star;
        q.lamp.visible = show;
        q.lamp.material.userData.em.value = q.k * (1.1 + Math.sin(time * 9 + i) * 0.05);
        q.lamp.material.color.setScalar(mix(0.34, 1, q.k));
        q.ray.visible = show && q.k > 0.02;
        q.ray.material.opacity = q.k * ((need ? 1 : 0.6) + Math.sin(time * 3) * 0.08);
        q.star.visible = show && q.k > 0.3;
        q.star.rotation.y = time * 1.6;
        q.star.position.set(q.x, q.y + 3.7 + Math.sin(time * 2) * 0.1, -0.1);
        q.star.scale.setScalar(q.k * (need ? 1.35 : 0.95));
        // 消えているあかりのまわりを、小さな光が、ちらちらする
        if (show && !on && Math.random() < dt * 3) bits.add({ x: q.x + (Math.random() - 0.5) * 0.8, y: q.y + 2.1 + Math.random() * 0.6, z: -1.4, vy: 0.5, life: 0.7, s: 0.07, c: "#ffe27a" }); // prettier-ignore
      });
      posts.forEach((q, i) => {
        const on = S.posts[i].on > 0,
          show = !far(q.x),
          lead = S.order[0] === q.id;
        q.k += ((on ? 1 : 0) - q.k) * ease(dt, 6);
        q.flash = Math.max(0, q.flash - dt * 1.4);
        for (const m of [q.glass, q.frame, q.ghost, q.ray]) m.visible = show;
        if (!show) return;
        const call = !on && lead ? 0.5 + 0.5 * Math.sin(time * 5) : 0; // 先頭の子の窓は、よんでいる
        q.glass.material.color.setScalar(mix(0.42 + call * 0.24, 1, q.k));
        q.glass.material.userData.em.value = mix(0.12 + call * 0.3, 0.42 + Math.sin(time * 2 + i) * 0.05, q.k) + q.flash * 0.4;
        q.ghost.visible = q.k < 0.5;
        q.ghost.position.y = q.y + 0.42 + (call ? Math.abs(Math.sin(time * 5)) * 0.1 : 0);
        q.ray.material.opacity = q.k * (0.7 + Math.sin(time * 2.4 + i) * 0.12) + call * 0.35 + q.flash * 0.3;
        if (lead && !on && Math.abs(S.x - q.x) < 12 && Math.random() < dt * 9)
          bits.add({ x: q.x + (Math.random() - 0.5) * 2, y: q.y + 0.2, z: -1.4, vy: 1.6, life: 1, s: 0.09, c: Math.random() < 0.5 ? HUE[q.id] : "#ffffff" }); // prettier-ignore
      });
      if (rose)
        rose.order.forEach((id, k) => {
          const l = rose.leaves[k],
            on = id === "red" ? S.helps[gate].open > 0 : S.posts[k].on > 0;
          l.k += ((on ? 1 : 0) - l.k) * ease(dt, 4);
          l.m.visible = !far(rose.x, 30);
          l.m.material.color.setScalar(mix(0.3, 1, l.k));
          l.m.material.userData.em.value = mix(0.06, 0.4 + Math.sin(time * 2 + k) * 0.05, l.k);
        });
      if (wave) tide(S, d);
    }

    function tide(S, { dt, time, camX }) {
      const c = S.calls.find(q => q.tide),
        open = S.helps[c.i].open > 0,
        near = Math.abs(call.x - camX) < 46,
        { grain, lane, hole, body, face, mouth, floor } = wave;
      for (const m of [grain, lane, hole, body, face, mouth]) m.visible = near;
      if (!near) return;
      const w = c.wave,
        tick = Math.floor(time * 9);
      wave.gasp = Math.max(0, wave.gasp - dt * 1.6);
      wave.jolt = Math.max(0, wave.jolt - dt * 2.4);
      // 波。声のある段は、その声の色の帯が流れ、ない段は、穴があいている
      const row = w ? c.rows[c.row] : "",
        x = w ? (wave.seen && w.x < wave.x ? mix(wave.x, w.x, Math.min(1, dt * 30)) : w.x) : 0,
        calm = w && w.done;
      wave.seen = w ? 1 : 0;
      wave.x = x;
      for (let i = 0; i < GRAINS; i++) {
        if (!w) {
          place(grain, i, 0, -99, 0, 0);
          continue;
        }
        const r = (k, t) => hash(i, k, 440 + (t ? tick : 0)),
          y = r(1) * HIGH,
          p = [..."SATB"].find(p => Math.abs(y + 0.1 - LANE[p]) < 0.62),
          has = p && (!row.includes(p) || w.got.includes(p)), // その段の声は、鳴っている
          s = (calm ? 0 : has ? 0.12 : 0.2 + r(2) * 0.34) * (0.86 + r(3, 1) * 0.28);
        place(grain, i, x + (r(4) - 0.5) * 1.5 + (r(5, 1) - 0.5) * 0.12, floor + y, (r(6) - 0.5) * 3.4, s);
      }
      let n = 0,
        k = 0;
      for (const p of "SATB") {
        const has = w && (!row.includes(p) || w.got.includes(p)),
          y = floor + LANE[p],
          pop = (wave.pop[p] = Math.max(0, (wave.pop[p] || 0) - dt * 2.4));
        for (let i = 0; i < 9; i++) {
          const u = i / 9;
          if (!has) place(lane, n, 0, -99, 0, 0);
          else
            place(
              lane,
              n,
              x + i * 0.62 - 0.1,
              y - 0.24 * (1 - u) + Math.sin(time * 7 - i * 0.9) * 0.12 * (0.3 + u) + 0.1 * u,
              0.7,
              0.6,
              (i ? 0.5 * (1 - u) + 0.06 : 0.72) * (1 + pop * 0.8),
              0.5 * (1 - u * 0.6),
            );
          lane.setColorAt(n++, COL.set(i % 3 === 1 ? PALE[p] : PART[p]));
        }
        // 穴: まるく、点が10こ。まわりながら、ふくらんだり、ちぢんだり
        for (let i = 0; i < 10; i++) {
          const t = (i / 10) * 6.283 + time * 1.8,
            r = 0.56 + Math.sin(time * 7) * 0.09;
          if (!w || has) place(hole, k, 0, -99, 0, 0);
          else place(hole, k, x + Math.cos(t) * r, y + Math.sin(t) * r, 1.9, 0.2);
          hole.setColorAt(k++, COL.set(i % 2 ? "#ffffff" : PALE[p]));
        }
      }
      for (const m of [grain, lane, hole]) m.instanceMatrix.needsUpdate = true;
      lane.instanceColor.needsUpdate = hole.instanceColor.needsUpdate = true;
      // 静けさがとけると、大きな雑音は、10人の声の色の光になって、とんでいく
      if (open && !wave.melt && S.phase !== "tour") {
        wave.melt = true;
        spark(call.x + 1.6, floor + 2.2, 60, [...BOW.map(([, c]) => c), "#ffffff"], 9, 3);
        BOW.forEach(([, c], i) => i % 2 || rings.add({ x: call.x + 1.6, y: floor + 2.2, z: 0.4, from: 0.6, to: 4 + i * 0.6, life: 1.1, c, o: 0.7, flat: false, wait: i * 0.06 })); // prettier-ignore
      }
      // 大きな雑音。和音になるたびに、小さくなる
      wave.size += ((open ? 0 : 1 - (c.row / c.rows.length) * 0.5) - wave.size) * ease(dt, open ? 6 : 4);
      const size = wave.size < 0.03 ? 0 : wave.size * 3.3,
        fat = 1 + wave.gasp * 0.16,
        cx = call.x + 1.6 + Math.sin(time * 47) * 0.16 * Math.min(1, wave.jolt),
        cy = floor + size * 0.62 + 0.4 + Math.sin(time * 1.4) * 0.14,
        z = -0.6;
      for (let i = 0; i < BODY; i++) {
        const r = (j, t) => hash(i, j, 460 + (t ? tick : 0));
        if (!i) {
          place(body, i, cx + (r(1, 1) - 0.5) * 0.08, cy, z, size * fat, size * 0.94 * fat, size * 0.7);
          continue;
        }
        const t = r(2) * 6.28 + (r(3, 1) - 0.5) * 0.35,
          q = (0.36 + r(4) * 0.26) * size * fat;
        place(
          body,
          i,
          cx + Math.cos(t) * q * 1.06,
          cy + Math.sin(t) * q * 0.98,
          z + (r(5) - 0.35) * size * 0.42,
          size * (0.12 + r(6) * 0.2),
        );
      }
      const look = cl((S.x - cx) * 0.06, -0.3, 0.3),
        f = z + size * 0.62,
        lid = (time * 0.4) % 1 < 0.03 || wave.jolt > 0.2 ? 0.25 : 1;
      for (const s of [-1, 1])
        place(face, (s + 1) / 2, cx + (look + s * 0.6) * size * 0.32, cy + size * 0.14, f, size * 0.13, size * 0.24 * lid, 0.12);
      place(face, 2, 0, -99, 0, 0);
      place(mouth, 0, cx + look * size * 0.3, cy - size * 0.2, f, size * (0.18 + wave.gasp * 0.16), size * (0.05 + wave.gasp * 0.28), 0.12);
      for (const m of [body, face, mouth]) m.instanceMatrix.needsUpdate = true;
    }
    // まっくらな所で、まわりを照らす物
    function shine(list) {
      dims.forEach(q => q.k > 0.3 && list.push([q.x, q.y + 1.6, 6 * q.k]));
      for (const q of doors) list.push([q.a, q.y + q.h + 1, 2.4]);
      return list;
    }
    return {
      reset,
      draw,
      shine,
      spikes: base.spikes,
      event: e => {
        base.event(e);
        ON[e.k]?.(e);
      },
    };
  }
  g.QUIET = { create, LANE };
})(globalThis);
