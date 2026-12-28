/* その子の技が使えるかどうかを、体のまわりで見せる目じるし。
   シルバーの光と星、レッドの残りのゲージ、ピンクの目がとどく輪、イエローの小さな手とねらい、
   ネイビーの拍の輪、ホワイトの次の明かり、ブラウンのにらみのとどく輪と力の火、それと、守りの盾 */
(function (g) {
  const THREE = g.THREE,
    { material, dotGeometry, sprite } = g.VOXEL,
    { ART, THIN, pal, cl, ease, round } = g.FX,
    SIM = g.SIM;

  // cast: id → その子の絵、bits: 飛びちる箱、rr: 乱数
  function create(scene, cast, bits, rr) {
    const add = (m, order) => {
      if (order !== undefined) m.renderOrder = order;
      m.visible = false;
      scene.add(m);
      return m;
    };
    const flat = (color, o = {}) =>
      new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false, ...o });
    // 点々の輪(半径1)。n は点の数、w は点の長さ(すき間を1として)、d は太さ
    const dashes = (n, w, d) => {
      const pos = [],
        idx = [];
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2,
          b = a + (Math.PI / n) * w,
          k = pos.length / 3;
        for (const [r, t] of [
          [1 - d, a],
          [1, a],
          [1, b],
          [1 - d, b],
        ])
          pos.push(Math.cos(t) * r, Math.sin(t) * r, 0);
        idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      }
      const q = new THREE.BufferGeometry();
      q.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      q.setIndex(idx);
      return q;
    };
    const orbit = (n, geo, mat) => Array.from({ length: n }, () => add(new THREE.Mesh(geo, mat)));

    // シルバー: 後ろのまるい光と、まわりを回る小さな星
    const halo = add(
        sprite(
          round(36, (r, t) => {
            const ray = Math.pow(Math.abs(Math.cos(t * 4)), 6); // 8方向へのびる光
            return r < 11.5 ? "a" : r < 13.5 ? "b" : r < 14 + ray * 4 ? "c" : ".";
          }),
          { a: ["#fff3b0", 0.75], b: ["#ffe27a", 0.6], c: ["#ffd83a", 0.7] },
        ),
        1,
      ),
      stars = orbit(3, dotGeometry(ART.star, pal("#ffd83a", "#8a5a10", "#fff8d0"), THIN), material("dots", { em: 0.8 }));
    // レッド: 頭の上のゲージ
    const gauge = add(new THREE.Group()),
      bar = (c, w, h, z) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), flat(c, { depthTest: false }));
        m.scale.set(w, h, 1);
        m.position.z = z;
        m.renderOrder = 6 + z * 10;
        gauge.add(m);
        return m;
      };
    bar("#2a0a12", 1.66, 0.3, 0);
    const fill = bar("#ffd83a", 1.5, 0.16, 0.1);
    // ピンク: 目がとどく広さ
    const sight = add(new THREE.Mesh(dashes(44, 1.05, 0.018), flat("#ffb4dc")), 4);
    let sightK = 0;
    // イエロー: 飛んでいく小さな手と、手をのばす相手につく印
    const handGeo = dotGeometry(ART.hand, pal("#ffdf5a", "#8a6412", "#fffbe0"), THIN),
      hand = add(new THREE.Mesh(handGeo, material("dots", { em: 0.6 }))),
      hint = add(new THREE.Mesh(handGeo, material("dots", { em: 0.6 }))),
      target = add(new THREE.Mesh(dashes(8, 1.1, 0.16), flat("#ffe27a", { depthTest: false })), 6);
    let handOn = false,
      aimX = 0,
      aimY = 0,
      aimK = 0;
    // ネイビー: 拍がくるときに、外の輪が内の輪に重なる
    const beatIn = add(new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48), flat("#a9bbff", { depthTest: false })), 6),
      beatOut = add(new THREE.Mesh(new THREE.RingGeometry(0.95, 1, 48), flat("#ffffff", { depthTest: false })), 6);
    let beatK = 0;
    // ブラウン: にらみのとどく広さと、たまった力の火
    const glare = add(new THREE.Mesh(dashes(28, 1, 0.022), flat("#ffc070")), 4),
      embers = orbit(3, dotGeometry(ART.gem, pal("#ff9a3c", "#8a3a14", "#ffe8a0"), THIN), material("dots", { em: 0.9 }));
    let glareK = 0,
      glareR = 7;
    // ホワイトの守り: まわりを回る盾(まるい玉でつつむと、はぐれた子の泡と見分けがつかない)。
    // wick は、ホワイトが次にともす光(頭の上で、だんだん大きくなる)
    const shieldGeo = dotGeometry(ART.shield, { "#": "#f2f8ff", o: "#44639a", w: "#ffffff", p: "#86ccff" }, THIN),
      shields = orbit(3, shieldGeo, material("dots", { em: 0.7 })),
      wick = add(new THREE.Mesh(shieldGeo, material("dots", { em: 0.7 })));

    // S 状態、time 経った時間、mode 画面、goal ゴールしたか
    function draw(S, { dt, time, mode, goal }) {
      const play = mode === "play" && !goal,
        first = S.order[0],
        lead = first && cast[first],
        at = lead && lead.root.position,
        K = SIM.K;
      // シルバー: 特大ジャンプが残っている間、体が光り、星がまわる
      const sv = S.ch.silver,
        star = sv && sv.star && sv.state === "line" && !goal && !["title", "juke", "ending"].includes(mode) && !S.mute;
      halo.visible = !!star;
      for (const m of stars) m.visible = !!star;
      if (star) {
        const A = cast.silver,
          p = A.root.position,
          front = first === "silver" || mode === "select",
          k = 0.5 + 0.5 * Math.sin(time * 4.2);
        A.glow = 0.36 + k * 0.3;
        halo.visible = A.root.visible;
        halo.position.set(p.x, p.y + 0.95, p.z - 0.42);
        halo.rotation.z = time * 0.35;
        halo.scale.setScalar((front ? 1.24 : 1.08) + k * 0.1);
        halo.material.opacity = (front ? 0.62 : 0.46) + k * 0.3;
        stars.forEach((m, i) => {
          const t = time * 2.3 + (i * Math.PI * 2) / 3;
          m.visible = A.root.visible;
          m.position.set(p.x + Math.cos(t) * 1.12, p.y + 0.95 + Math.sin(t * 2 + i) * 0.34, p.z + Math.sin(t) * 0.75);
          m.rotation.y = time * 3 + i;
          m.scale.setScalar(0.5);
        });
      }
      // レッド: 先頭にいて勢いが残っている間は、頭の上のゲージ。うしろで力がたまったら、小さな火花
      const red = S.ch.red,
        run = red && first === "red" && S.dashT > 0 && play;
      gauge.visible = !!run;
      if (run) {
        const k = S.dashT / SIM.DASH;
        gauge.position.set(at.x, at.y + 2.45, at.z + 0.3);
        fill.scale.x = 1.5 * k;
        fill.position.x = -0.75 * (1 - k);
        fill.material.color.set(S.dashT > K.dashTime ? "#ffd83a" : "#ff8a5c");
      } else if (red && red.state === "line" && red.charge >= 1 && first !== "red" && play && rr(0, 1) < dt * 5) {
        const p = cast.red.root.position;
        bits.add({
          x: p.x + rr(-0.7, 0.7),
          y: p.y + rr(1, 2),
          z: p.z + 0.4,
          vy: 1.4,
          life: 0.35,
          s: 0.1,
          sy: 2.4,
          r: rr(-0.5, 0.5),
          c: "#ffd83a",
        });
      }
      // ピンク: 先頭にいる間、目がとどく広さを点々の輪で
      sightK += ((first === "pink" && play ? 1 : 0) - sightK) * ease(dt, 9);
      sight.visible = sightK > 0.02;
      if (sight.visible) {
        sight.position.set(cast.pink.root.position.x, S.y + 0.5, 0.2);
        sight.rotation.z = -time * 0.12;
        sight.scale.setScalar((K.sight + (K.look - K.sight) * (S.look / K.lookTime)) * (0.6 + 0.4 * sightK));
        sight.material.opacity = sightK * (S.look ? 0.9 : 0.42);
      }
      // イエロー: 飛んでいく手
      const h = S.hand;
      hand.visible = !!h && play;
      if (h && play) {
        if (!handOn) hand.position.set(h.x, h.y - 0.35, 0.8);
        const px = hand.position.x,
          py = hand.position.y;
        hand.position.x += (h.x - px) * ease(dt, 45);
        hand.position.y += (h.y - 0.35 - py) * ease(dt, 45);
        const d = Math.sign(h.back ? S.x - h.x : h.to.x - h.x) || S.face;
        hand.rotation.set(0, d < 0 ? Math.PI : 0, h.back ? Math.sin(time * 22) * 0.15 : 0);
        hand.scale.setScalar(h.bring ? 1.15 : 0.95);
        for (let i = 0; i < 2; i++)
          bits.add({
            x: hand.position.x + rr(-0.25, 0.25),
            y: hand.position.y + rr(0.1, 0.6),
            z: 0.6,
            vy: rr(-0.4, 0.4),
            life: rr(0.2, 0.45),
            s: rr(0.07, 0.13),
            c: i ? "#ffe27a" : "#fff8d0",
          });
      }
      handOn = !!h;
      // 手をのばす相手
      const q = first === "yellow" && play && S.aim;
      aimK += ((q ? 1 : 0) - aimK) * ease(dt, 14);
      if (q) {
        const jump = aimK < 0.1 || Math.hypot(q.x - aimX, q.y - aimY) > 14;
        aimX = jump ? q.x : aimX + (q.x - aimX) * ease(dt, 20);
        aimY = jump ? q.y : aimY + (q.y - aimY) * ease(dt, 20);
      }
      target.visible = hint.visible = aimK > 0.05;
      if (target.visible) {
        target.position.set(aimX, aimY, 1);
        target.rotation.z = time * 1.1;
        target.scale.setScalar((0.86 + Math.sin(time * 6) * 0.06) * (2 - aimK));
        target.material.opacity = aimK * 0.95;
        hint.position.set(aimX, aimY + 0.95 + Math.abs(Math.sin(time * 5)) * 0.14, 1);
        hint.rotation.set(0, S.face < 0 ? Math.PI : 0, (-Math.PI / 2) * S.face);
        hint.scale.setScalar(0.62 * aimK);
      }
      // ネイビー: 先頭にいる間は、いつも拍を見せる。空中では、はっきりと
      const fly = first === "navy" && play;
      beatK += ((fly ? (S.ground ? 0.42 : 1) : 0) - beatK) * ease(dt, 12);
      beatIn.visible = beatOut.visible = beatK > 0.03;
      if (beatIn.visible) {
        const b = S.beat - Math.floor(S.beat),
          win = (K.ear * S.L.stage.bpm) / 60, // うまくいく幅(拍)
          hit = b < win || b > 1 - win,
          p = cast.navy.root.position;
        for (const m of [beatIn, beatOut]) m.position.set(p.x, p.y + 0.9, p.z + 0.5);
        beatIn.scale.setScalar(1.22 + (hit ? 0.08 : 0));
        beatIn.material.color.set(hit ? "#ffe27a" : "#8fa4ff");
        beatIn.material.opacity = beatK * (hit ? 1 : 0.6);
        beatOut.scale.setScalar(1.22 + (b < win * 0.6 ? b * 1.2 : (1 - b) * 1.9));
        beatOut.material.color.set(hit ? "#ffe27a" : "#dfe6ff");
        beatOut.material.opacity = beatK * (0.25 + 0.75 * (b < win * 0.6 ? 1 : b));
      }
      // ブラウン: にらめる間は、輪がはっきり見える。先頭にいると、火がふえて、輪が広がる
      const boss = first === "brown" && play;
      glareK += ((boss ? 1 - S.scowl / K.scowlRest / 1.4 : 0) - glareK) * ease(dt, 10);
      glareR += (SIM.glareOf(S) - glareR) * ease(dt, 6);
      glare.visible = glareK > 0.02;
      if (glare.visible) {
        const p = cast.brown.root.position;
        glare.position.set(p.x, p.y + 0.8, 0.2);
        glare.rotation.z = time * 0.1;
        glare.scale.setScalar(glareR);
        glare.material.opacity = glareK * 0.55;
      }
      embers.forEach((m, i) => {
        m.visible = boss && i < S.ch.brown.might;
        if (!m.visible) return;
        const t = time * 1.4 + (i * Math.PI * 2) / 3;
        m.position.set(at.x + Math.cos(t) * 1.25, at.y + 0.5 + Math.sin(time * 2.6 + i * 2) * 0.16, at.z + Math.sin(t) * 0.7);
        m.rotation.y = time * 2.4 + i;
        m.scale.setScalar(0.62 + Math.sin(time * 9 + i * 2) * 0.05);
      });
      // ホワイト: 次の明かりが、だんだん大きくなる。ともせるようになると、光ってはずむ
      wick.visible = first === "white" && play && S.ward < K.wards;
      if (wick.visible) {
        const k = 1 - S.kindle / K.kindle,
          full = k >= 1;
        wick.position.set(at.x, at.y + 2.2 + (full ? Math.abs(Math.sin(time * 4)) * 0.14 : 0), at.z + 0.2);
        wick.rotation.y = Math.sin(time * 2) * 0.5;
        wick.scale.setScalar(full ? 0.84 : 0.25 + k * 0.45);
        wick.material.userData.em.value = full ? 0.9 : 0.1;
        wick.material.userData.life.value = full ? 1 : 0.2;
      }
      // ホワイトの守り
      const n = play && at ? S.ward : 0;
      shields.forEach((m, i) => {
        m.visible = i < n && lead.root.visible;
        if (!m.visible) return;
        const t = -time * 1.7 + (i * Math.PI * 2) / n;
        m.position.set(at.x + Math.cos(t) * 1.4, at.y + 0.6 + Math.sin(t * 2) * 0.12, at.z + Math.sin(t) * 0.8);
        m.rotation.y = Math.cos(t) * 0.6;
        m.scale.setScalar(0.76);
      });
    }
    return {
      draw,
      // 先頭の子の頭の上に、ゲージが出ているか
      get busy() {
        return gauge.visible || wick.visible;
      },
    };
  }
  g.MARKS = { create };
})(globalThis);
