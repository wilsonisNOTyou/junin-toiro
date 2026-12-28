/* 舞台の演出。
   タイトル: 暗い舞台に、バス → テナー → アルト → ソプラノの順に、1人ずつ歌いながら入ってくる。
   1人入るたびに、その声が曲に加わり、色がもどっていく。4人そろうと、舞台に明かりがつく。
   助けた子は、そのあとで、うしろの列に加わる。進みぐあいは、曲の時刻 t(秒)だけで決まる。
   ジュークボックス: 10人が2列にならんで歌う(concert)。さかさまの湖の夜だけは、舞台が暗くなって、
   幕に月と星がうかび、台に月の光が、水のようにゆれる(moonlit)。オルゴールのときは、まん中の小さな箱を、みんなで聴く。
   見つけた宝は、舞台の台の前に、面ごとに3つずつ、ならべてかざる */
(function (g) {
  const THREE = g.THREE,
    { ART, THIN, pal, cl, mix, ease, beam, place, inst } = g.FX,
    { dotGeometry, material } = g.VOXEL,
    { CAST, TEAM } = g.SIM,
    Q = g.SONG.TITLE,
    WALK = 5.4, // 歩く速さ(1秒あたりのマス)
    SPOT = { S: -3.3, A: -1.1, T: 1.1, B: 3.3 }, // 立つ場所(舞台のまん中から)
    RISER = 1.36, // うしろの列の、台の高さ
    ROW = ["white", "pink", "yellow", "blue", "navy", "brown"], // うしろの列の並び
    GAP = { 2: 4.4, 4: 2.9 }, // うしろの列の間かく。人数で変える
    FULL = Q.loopStart, // 4人そろう時刻
    // ジュークボックスで立つ場所 [横, 列(1 は、うしろの台)]。声部ごとに、前の1人と、うしろの子がかたまる
    DECK = {
      S: [-4.6, 0],
      A: [-1.75, 0],
      T: [1.75, 0],
      B: [4.6, 0],
      x: [-5.6, 1],
      s: [-3.6, 1],
      a: [-0.95, 1],
      t: [0.95, 1],
      b: [3.6, 1],
      y: [5.6, 1],
    },
    HOP = 0.5, // 前と、うしろで代わるときの、ひととびの長さ(秒)
    NIGHT = 0.74, // さかさまの湖の、夜の舞台の暗さ
    MOON = { r: 1.3, y: 3.4, down: 3.2 }; // 幕にうつる月の大きさと高さ、昼の間にしずんでいる深さ

  // o: actor(id) その子の絵、burst・rings 飛びちる箱と輪、TONE 声の色
  function create({ scene, actor, burst, rings, bits, rr, TONE }) {
    const beams = {};
    let stage = null,
      list = [],
      friends = [],
      deck = null, // ジュークボックスで、今いる所。子 → { p 席, x 横, k 列, from とび出した所, u とびの進み, life 色 }
      full = false,
      dark = 1,
      up = 0,
      sky = null, // 夜の舞台の、月と星と水の光
      noct = 0; // 夜になった度合い
    let orgel = null, // オルゴールの箱と、その上でまわる冠
      shelf = null; // 台の前にかざった宝 { gold 見つけた宝, dark まだの宝の影 }
    // 宝 i を、台の前のどこにかざるか(まん中から)。左の半分に4面まで、右の半分に8面まで
    const spotFor = i => {
      const no = Math.floor(i / 3);
      return (no < 4 ? -6.27 : 2.36) + (no % 4) * 1.1 + (i % 3) * 0.33;
    };
    function hang(prizes) {
      if (!shelf) {
        const row = (c, em) => {
          const m = inst(scene, dotGeometry(ART.crown, c, THIN), material("dots", { em }), 24);
          m.frustumCulled = false;
          return m;
        };
        shelf = {
          gold: row(pal("#ffd040", "#7a3c10", "#fff8d0"), 0.45),
          dark: row({ "#": "#6a1420", o: "#4a0c18", w: "#6a1420", p: "#6a1420" }, 0),
        };
      }
      const any = prizes.some(q => q); // 1つも見つけていないうちは、何もかざらない
      for (const [k, m] of Object.entries(shelf)) {
        m.visible = any;
        for (let i = 0; i < 24; i++) {
          const on = i < prizes.length && prizes[i] === (k === "gold"),
            s = on ? 0.38 : 0;
          place(m, i, stage.x + spotFor(i), on ? stage.y - 0.56 : -99, 3.06, s, s, s);
        }
        m.instanceMatrix.needsUpdate = true;
      }
    }
    // オルゴールの箱。k は、出てくる度合い(0〜1)
    function musicBox(k, dt, time) {
      if (!k && !orgel) return;
      if (!orgel) {
        const mesh = (art, c, em) => {
          const m = new THREE.Mesh(dotGeometry(art, c, THIN), material("dots", { em }));
          m.castShadow = true;
          scene.add(m);
          return m;
        };
        orgel = {
          k: 0,
          box: mesh(ART.orgel, { "#": "#6a4ab0", o: "#2a1a4a", p: "#ff8fc8", g: "#ffc93a" }, 0.25),
          crown: mesh(ART.crown, pal("#ffd040", "#7a3c10", "#fff8d0"), 0.55),
        };
      }
      const q = orgel;
      q.k += (k - q.k) * ease(dt, 8);
      q.box.visible = q.crown.visible = q.k > 0.02;
      if (!q.box.visible) return;
      q.box.position.set(stage.x + 0.12, stage.y, 1.7);
      q.box.scale.setScalar(q.k * 1.05);
      q.crown.position.set(stage.x, stage.y + 1.02 * q.k + Math.sin(time * 1.6) * 0.03, 1.7);
      q.crown.scale.setScalar(q.k * 0.6);
      q.crown.rotation.y = time * 1.3;
    }
    // 舞台と、助けた子を決める。friends は { id, on } の並び。on になると、うしろの列に出てくる。prizes は、見つけた宝(24この真偽)
    function load(L, more, prizes = []) {
      stage = L.goal;
      list = TEAM.map(id => ({ id, p: CAST[id], at: Q.enter[CAST[id]] * Q.bar, here: false })).sort((a, b) => a.at - b.at);
      friends = more;
      deck = null;
      full = false;
      dark = 1;
      up = 0;
      leave();
      hang(prizes);
      for (const q of list) actor(q.id).root.visible = false;
      for (const f of friends) {
        f.k = 0;
        actor(f.id).root.visible = false;
      }
    }
    const light = id => (beams[id] ||= beam(scene, TONE[id], 0.25, 1.15, 9, 0.6));
    const spotOf = f => {
      const L = ROW.filter(id => friends.some(q => q.id === id)),
        i = L.indexOf(f.id);
      return stage.x + (i - (L.length - 1) / 2) * (GAP[L.length] || 2.15);
    };
    const hello = (id, x, y, n) => {
      const A = actor(id);
      A.squash(1.34);
      A.leap = 1;
      burst(x, y + 0.9, n, [TONE[id], "#ffffff", "#ffd83a"], { v: 6, up: 2, g: 8 });
    };
    // t: 曲の時刻(秒)。まだ始まっていなければ null。left: 画面の左はしの、世界での横の場所
    // 返すのは { front 色の境目, voices 歌っている人数, dark 舞台の暗さ, lamps 明かり }
    function step(t, { dt, beat, left, time }) {
      const y = stage.y,
        lamps = [];
      let front = -60,
        voices = 0;
      for (const q of list) {
        const A = actor(q.id),
          to = stage.x + SPOT[q.p], // 立つ場所
          from = left - 1.4,
          u = t === null ? -1 : t - q.at,
          x = u < 0 ? from : t >= FULL ? to : Math.min(to, from + u * WALK),
          come = u >= 0 && x >= to;
        A.root.visible = u >= 0;
        light(q.id).visible = false;
        if (u < 0) continue;
        voices++;
        front = Math.max(front, x + 1.3);
        if (come && !q.here) hello(q.id, x, y, 16);
        q.here = come;
        A.spin *= Math.exp(-dt * 6);
        A.life = 1;
        A.glow = 0.16 + dark * 0.12;
        A.pose(dt, {
          x,
          y,
          z: 0.5,
          face: come ? 0 : 1,
          ground: true,
          speed: come ? 0 : WALK,
          vy: 0,
          beat: beat + SPOT[q.p] * 0.25,
          lean: come ? Math.sin(beat * Math.PI * 0.5) * 0.045 : -0.06,
        });
        lamps.push([x, y + 1, 2.7]);
        // 上からの光。そろったら、うすくなる
        const b = light(q.id);
        b.visible = true;
        b.position.set(x, y, 0.2);
        b.rotation.z = Math.sin(time * 0.8 + q.at) * 0.03;
        b.material.opacity = Math.min(1, u * 3) * mix(0.42, 1, dark);
      }
      const all = t !== null && t >= FULL;
      if (all && !full) {
        for (const q of list) actor(q.id).leap = 1;
        for (let i = -2; i < 3; i++)
          burst(stage.x + i * 2.2, y + 3.4, 12, ["#ff6a5c", "#ffd83a", "#58d08c", "#8fb4ff", "#ff9fd0", "#ffffff"], {
            v: 7,
            up: 3,
            g: 7,
            life: 1.5,
          });
        rings.add({ x: stage.x, y: y + 0.06, from: 1, to: 9, life: 1.1, c: "#fff3b0" });
      }
      full = all;
      // うしろの列: 台のうしろから、ぴょんと出てくる
      for (const f of friends) {
        const A = actor(f.id),
          was = f.k;
        f.k = f.on ? Math.min(1, f.k + dt / 0.45) : 0;
        A.root.visible = f.k > 0;
        if (!A.root.visible) continue;
        const x = spotOf(f),
          e = 1 - Math.pow(1 - f.k, 3);
        if (!was) A.squash(1.3);
        if (was < 0.7 && f.k >= 0.7) burst(x, y + 2, 14, [TONE[f.id], "#ffffff", "#ffd83a"], { v: 5, up: 3, g: 8 });
        A.life = 1;
        A.glow = 0.14;
        A.spin *= Math.exp(-dt * 6);
        A.pose(dt, {
          x,
          y: y + mix(-1, RISER, e) + Math.sin(f.k * Math.PI) * 0.5,
          z: -1.6,
          face: 0,
          ground: f.k === 1,
          speed: 0,
          vy: 0,
          beat: beat + x * 0.25,
          lean: Math.sin(beat * Math.PI * 0.5 + 1) * 0.045,
        });
      }
      if (all && rr(0, 1) < dt * 7)
        bits.add({
          x: stage.x + rr(-8, 8),
          y: y + rr(6, 8),
          z: rr(-1, 2.5),
          vx: rr(-0.6, 0.6),
          vy: -1.1,
          g: 0.6,
          drag: 0.4,
          vr: rr(-5, 5),
          life: rr(3, 5),
          s: rr(0.1, 0.17),
          sy: 0.55,
          floor: y + 0.06,
          c: ["#ff6a5c", "#ffd83a", "#58d08c", "#8fa8ff", "#ff9fd0", "#ffffff"][Math.floor(rr(0, 6))],
        });
      dark += ((all ? 0 : [1, 0.94, 0.86, 0.76, 0.64][voices]) - dark) * ease(dt, all ? 5 : 2.4);
      up += ((all ? 60 : front) - up) * ease(dt, 9);
      // だれもいない舞台には、まん中に1つだけ明かり
      if (!voices) lamps.push([stage.x, y + 0.8, 3.4 + Math.sin(time * 1.3) * 0.15]);
      return { front: voices ? up : -60, voices, dark, lamps };
    }
    // ジュークボックス。seats は席 → 子、loud(p) はその席の声の大きさ(0 なら、色を消して休む)、
    // still は曲をとめているか、over は指している子、gloom は舞台の暗さ、night は夜の湖の曲か、box はオルゴールか
    function concert({ seats, loud, still, over, gloom: base, night, box }, { dt, beat, time }) {
      const y = stage.y,
        lamps = [];
      if (!deck) noct = +night;
      deck ||= {};
      const was = noct;
      noct = cl(noct + (night ? dt : -dt) / 1.3);
      moonlit(time, still ? 0 : beat);
      // 切りかわると、水面のような輪が、舞台にひろがる
      if (night ? !was && noct : was === 1 && noct < 1)
        for (let i = 0; i < 3; i++)
          rings.add({ x: stage.x, y: y + 0.06, from: 0.4, to: 7.5, life: 1.3, wait: i * 0.16, c: night ? "#a9c4ff" : "#fff0b0", o: 0.7 });
      const gloom = Math.max(mix(base, NIGHT, noct), box ? 0.62 : 0);
      musicBox(+!!box, dt, time);
      if (box) lamps.push([stage.x, y + 1.1, 3.4]);
      for (const id in beams) beams[id].visible = false;
      for (const p in seats) {
        const id = seats[p],
          A = actor(id),
          [to, row] = DECK[p],
          x = stage.x + to,
          on = box || loud(p) > 0, // オルゴールは、みんなで聴く
          q = (deck[id] ||= { p, x, k: row, u: 1, life: 0 });
        // 前の子と、うしろの子が代わるときは、今いる所から、ぴょんと、とんでいく。前に出る子のほうが、高く
        if (q.p !== p) {
          Object.assign(q, { p, from: [q.x, q.k], u: 0 });
          A.squash(row ? 1.15 : 1.3);
        }
        let air = 0;
        if (q.u < 1) {
          q.u = Math.min(1, q.u + dt / HOP);
          const e = q.u * q.u * (3 - 2 * q.u);
          q.x = mix(q.from[0], x, e);
          q.k = mix(q.from[1], row, e);
          air = Math.sin(Math.PI * q.u);
          if (q.u === 1) {
            A.squash(row ? 0.84 : 0.74);
            if (!row) burst(x, y + 0.2, 10, [TONE[id], "#ffffff", "#ffd83a"], { v: 3.4, up: 1.6, g: 9 });
          }
        }
        q.life += ((on ? 1 : 0) - q.life) * ease(dt, 7);
        A.root.visible = true;
        A.life = q.life > 0.99 ? 1 : q.life;
        A.glow = 0.14 + gloom * 0.2 + (id === over ? 0.4 : 0);
        A.spin *= Math.exp(-dt * 6);
        const move = on && !still;
        A.pose(dt, {
          x: q.x,
          y: y + RISER * q.k + air * (row ? 0.8 : 1.5),
          z: mix(0.5, -1.6, q.k) + air * (row ? -0.3 : 0.3),
          face: 0,
          ground: true,
          speed: 0,
          vy: 0,
          beat: move && !box ? beat + to * 0.25 : 0,
          lean: move ? Math.sin(beat * Math.PI * (box ? 0.25 : 0.5) + row) * 0.045 : 0,
          big: id === over,
        });
        if (on && !box) lamps.push([q.x, y + RISER * q.k + 1, 2.5]);
        if (row || !on || box) continue;
        const b = light(id);
        b.visible = true;
        b.position.set(q.x, y, 0.2);
        b.rotation.z = Math.sin(time * 0.8 + to) * 0.03;
        b.material.opacity = mix(0.42 + base * 0.4, 0.5, noct) * q.u;
      }
      dark += (gloom - dark) * ease(dt, 3);
      return { front: 1e3, voices: 4, dark, lamps, noct };
    }
    // 夜の湖の舞台。幕に月と星、台の前に、水にうつった月の光。k は、月ののぼりぐあい
    function moonlit(time, beat) {
      if (!noct) {
        if (sky) sky.G.visible = false;
        return;
      }
      sky ||= nightSky();
      const { G, veils, moon, stars, water } = sky,
        k = noct * noct * (3 - 2 * noct);
      G.visible = true;
      G.position.set(stage.x, stage.y, 0);
      veils.forEach(m => (m.material.opacity = 0.62 * k));
      moon.position.y = MOON.y - MOON.down * (1 - k);
      moon.material.opacity = 0.95 * k;
      stars.forEach((m, i) => (m.material.opacity = k * (0.35 + 0.65 * Math.max(0, Math.sin(time * (0.7 + (i % 5) * 0.23) + i * 2.4)))));
      // 水の光は、曲の拍に合わせて、1段ずつ左右にゆれる
      water.forEach((m, i) => {
        m.position.x = Math.sin(time * 1.1 + i * 1.3) * 0.16 + Math.sin(beat * Math.PI * 0.5 + i) * 0.06;
        m.scale.x = 1 + Math.sin(time * 1.7 + i * 2.1) * 0.22;
        m.material.opacity = k * (0.75 - i * 0.07) * (0.75 + 0.25 * Math.sin(time * 2.3 + i * 1.9));
      });
    }
    function nightSky() {
      const G = new THREE.Group(),
        paint = (n, f) => {
          const c = document.createElement("canvas");
          c.width = c.height = n;
          f(c.getContext("2d"), n);
          const t = new THREE.CanvasTexture(c);
          t.magFilter = THREE.NearestFilter;
          t.minFilter = THREE.LinearFilter;
          t.generateMipmaps = false;
          t.colorSpace = THREE.SRGBColorSpace;
          return t;
        },
        // 光の板。veil は、光ではなく、うしろの幕を夜の色にする、うすい布
        glow = (w, h, map, color, z, { veil = false, order = 2 } = {}) => {
          const m = new THREE.Mesh(
            new THREE.PlaneGeometry(w, h),
            new THREE.MeshBasicMaterial({
              map,
              color,
              transparent: true,
              depthWrite: false,
              blending: veil ? THREE.NormalBlending : THREE.AdditiveBlending,
              fog: false,
            }),
          );
          m.position.z = z;
          m.renderOrder = order;
          G.add(m);
          return m;
        };
      // 月。ドットの丸に、うすい海のもようと、まわりのにじみ
      const n = 64,
        r = 17,
        disc = paint(n, x => {
          for (let j = 0; j < n; j++)
            for (let i = 0; i < n; i++) {
              const d = Math.hypot(i - n / 2 + 0.5, j - n / 2 + 0.5),
                spot = [[-5, -4, 5], [5, 3, 4], [-3, 7, 3], [7, -7, 2.4]].some(([a, b, q]) => Math.hypot(i - n / 2 - a, j - n / 2 - b) < q); // prettier-ignore
              if (d < r) x.fillStyle = spot ? "rgba(176,196,240,.8)" : "rgba(236,242,255,.95)";
              else x.fillStyle = `rgba(120,150,255,${(0.42 * Math.pow(Math.max(0, 1 - (d - r) / (n / 2 - r)), 2)).toFixed(3)})`;
              x.fillRect(i, j, 1, 1);
            }
        }),
        size = (MOON.r * n) / r,
        veils = [
          glow(14, 7.4, null, "#101a5c", -2.12, { veil: true, order: 0 }),
          glow(12.5, 1.24, null, "#101a5c", -0.95, { veil: true, order: 0 }),
        ],
        moon = glow(size, size, disc, "#ffffff", -2.08, { veil: true, order: 1 }),
        stars = [],
        water = [];
      veils[0].position.y = 3.7;
      veils[1].position.y = 0.62;
      for (let i = 0; i < 26; i++) {
        const s = i % 4 ? 0.09 : 0.15,
          a = -6 + (((i * 5.13) % 12) + 0.2),
          m = glow(s, s, null, i % 3 ? "#cfdcff" : "#fff2c4", -2.1);
        m.position.set(a, 2.5 + ((i * 1.87) % 4), -2.1);
        if (Math.hypot(a, m.position.y - MOON.y) > MOON.r + 0.3) stars.push(m);
        else m.visible = false;
      }
      for (let i = 0; i < 7; i++) {
        const m = glow(0.7 + ((i * 7) % 4) * 0.32, 0.075, null, "#bcd0ff", -0.94);
        m.position.y = 1.12 - i * 0.16;
        water.push(m);
      }
      scene.add(G);
      return { G, veils, moon, stars, water };
    }
    // 舞台を出ていくとき
    function leave() {
      for (const id in beams) beams[id].visible = false;
      if (sky) sky.G.visible = false;
      if (shelf) shelf.gold.visible = shelf.dark.visible = false;
      if (orgel) orgel.k = 0;
      musicBox(0, 0, 0);
      noct = 0;
    }
    // 前の列の子の音符を、うしろの列の子の顔に重ねないための場所。[横, 縦のずらし]。ten は、10人が2列にならんでいるか
    function gap(x, low, ten = !!deck) {
      const L = (
        ten
          ? Object.values(DECK)
              .filter(q => q[1])
              .map(q => stage.x + q[0])
          : friends.filter(f => f.on).map(spotOf)
      ).sort((a, b) => a - b);
      if (!L.length) return [x, 0];
      if (low) return [x + (ten ? -1.42 : 1.75), -1.75]; // バスは、台の前の低いところ
      const G = [L[0] - 1.2, ...L.slice(1).map((v, i) => (v + L[i]) / 2), L[L.length - 1] + 1.2];
      return [G.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a)), 0.35];
    }
    // その声部の子が立つ場所と、もう着いたか
    const singer = p => ({ x: stage.x + SPOT[p], y: stage.y, on: list.find(q => q.p === p).here });
    return { load, step, concert, leave, singer, gap };
  }
  g.SHOW = { create, FULL, DECK, RISER };
})(globalThis);
