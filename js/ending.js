/* エンディング「帰り道」の、場面と動き。
   10人が、8面の城から1面の丘まで、来た道を左へ歩いてもどり、さいごはタイトルの舞台で歌う。
   どこにいて、だれのソロかは、曲の時刻 t(秒)だけで決まる。文字と操作は tale.js、曲は song.js の END */
(function (g) {
  const inNode = typeof module !== "undefined" && module.exports,
    SIM = inNode ? require("./sim.js") : g.SIM,
    Q = (inNode ? require("./song.js") : g.SONG).END,
    { FINALE } = inNode ? require("./level.js") : g.LEVEL;
  const GAP = 1.35, // 前の子との間
    PACE = 3.4, // 歩く速さ(1秒あたりのマス)
    // 歩く順。ソロの順と同じ
    LINE = ["red", "green", "silver", "black", "white", "brown", "yellow", "navy", "pink", "blue"],
    MIDDLE = ((LINE.length - 1) * GAP) / 2, // 先頭から、列のまん中まで
    BARS = 4, // 1つの場面の長さ(小節)
    // 場面。no 面、mid 列のまん中が、場面の半分のときにいる横の場所、y 足もとの高さ(だいたい)、zoom 引く度合い
    SCENES = [
      { no: 7, mid: 600, y: 28, zoom: 1.1 },
      { no: 6, mid: 742, y: 0, zoom: 1.3 },
      { no: 5, mid: 668, y: 10, zoom: 1.12 },
      { no: 4, mid: 330, y: 11, zoom: 1.06 },
      { no: 3, mid: 506, y: 42, zoom: 1.12 },
      { no: 2, mid: 68, y: 0, zoom: 1.06 },
      { no: 1, mid: 342, y: 13, zoom: 1.06 },
      { no: 0, mid: 34, y: 0, zoom: 1.06 },
      { stage: true },
    ],
    LEG = BARS * Q.bar,
    HOME = (SCENES.length - 1) * LEG, // 舞台にもどる時刻
    // ソロ。2小節ずつ
    SOLOS = [4, 6, 8, 10, 20, 22, 24, 26, 28, 30].map((bar, i) => ({ id: LINE[i], from: bar * Q.bar, to: (bar + 2) * Q.bar })),
    bar = n => n * Q.bar,
    WAKE = bar(33) + Q.bar / 2, // みんなが、こたえはじめる時刻
    DAWN = bar(36), // さいごのサビ
    CODA = bar(44),
    LAST = bar(48), // さいごの和音が、そろった所
    END = bar(49); // 「おわり」のあと、ボタンが出る時刻

  const sceneAt = t => Math.max(0, Math.min(SCENES.length - 1, Math.floor(t / LEG + 1e-6))),
    soloAt = t => SOLOS.find(q => t >= q.from && t < q.to) || null;

  // 場面 i の、面のようす。雑音はいなくて、とびらはあき、橋はおり、あかりは、みんなともっている
  function stateOf(i) {
    const { no, stage } = SCENES[i],
      S = SIM.create({ stage: stage ? FINALE : no, team: SIM.TEAM, roster: LINE });
    S.phase = "tour";
    S.ch = Object.fromEntries(LINE.map(id => [id, SIM.child(S, id)]));
    S.order = S.team = SIM.TEAM.slice();
    S.friends = LINE.filter(id => !S.team.includes(id));
    S.pals = {};
    S.bench = {};
    S.guests = [];
    S.crew = [];
    S.seats = SIM.choirOf(S.team);
    S.sign = null;
    S.front = 1e9;
    S.cp = S.L.bells.length;
    for (const f of S.foes) Object.assign(f, { dead: true, gone: 0, stone: 0 });
    for (const q of S.gems) q.off = true;
    for (const q of S.treasures) q.seen = q.got = true;
    for (const h of S.helps) Object.assign(h, { open: 999, kept: true });
    for (const q of S.wards) q.off = true;
    for (const q of S.posts) q.on = 1;
    for (const q of S.dims) q.on = true;
    S.briars.fill(999);
    S.leg = i;
    return S;
  }

  // 場面 i の通り道。横の場所 x から、足の高さ・とんでいるか・上がる速さを返す関数を作る。
  // 段や谷の手前でとんで、むこうの床におりる
  function trail(S, i) {
    const { mid, y: y0 } = SCENES[i],
      half = (LEG * PACE) / 2 + MIDDLE + 6,
      a = Math.floor(mid - half),
      b = Math.ceil(mid + half),
      hard = (x, y) => SIM.solid(SIM.type(S, x, y)),
      floor = (x, y) => (hard(x, y - 1) || SIM.oneway(SIM.type(S, x, y - 1))) && !hard(x, y) && !hard(x, y + 1);
    // その列で、今の高さにいちばん近い床
    const near = (x, y) => {
      for (let d = 0; d < 8; d++) for (const k of [y + d, y - d]) if (floor(x, k)) return k;
      return null;
    };
    // 同じ高さの床を、右から左へ、ひとつづきにまとめる
    const flats = [];
    let y = y0;
    for (let x = b; x >= a; x--) {
      const h = near(x, y);
      if (h === null) continue;
      const p = flats.at(-1);
      if (p && p.a === x + 1 && p.y === h) p.a = x;
      else flats.push({ a: x, b: x + 1, y: h });
      y = h;
    }
    const hops = [];
    flats.slice(1).forEach((q, k) => {
      const p = flats[k],
        wide = p.a - q.b, // 谷のはば
        d = q.y - p.y,
        half = f => (f.b - f.a) / 2,
        more = Math.max(0, Math.abs(d) - 1) * 0.4, // 高い段ほど、長くとぶ
        from = p.a + Math.min(half(p), wide ? 0.5 : d > 0 ? 1.15 + more : 0.35),
        to = q.b - Math.min(half(q), wide ? 0.5 : d > 0 ? 0.45 : 1.05 + more);
      hops.push({ from, to, y: p.y, d, k: Math.abs(d) * 0.3 + 0.6 + wide * 0.22 });
    });
    const at = x => {
      const q = hops.find(q => x < q.from && x > q.to);
      if (q) {
        const u = (q.from - x) / (q.from - q.to);
        return { y: q.y + q.d * u + 4 * q.k * u * (1 - u), g: false, vy: ((q.d + 4 * q.k * (1 - 2 * u)) * PACE) / (q.from - q.to) };
      }
      const f = flats.find(f => x >= f.a && x < f.b);
      return { y: f ? f.y : y0, g: true, vy: 0 };
    };
    return Object.assign(at, { flats, hops, a, b });
  }

  // 場面 i で、時刻 t に、先頭の子がいる横の場所
  const leadAt = (i, t) => SCENES[i].mid - MIDDLE - PACE * (t - i * LEG - LEG / 2);

  // 席 p の子が、時刻 from のあとで、はじめて歌う時刻
  const enters = from => Object.fromEntries(Object.keys(Q.parts).map(p => [p, Q.part(p).find(n => n.t > from - 0.01).t]));
  const JOIN = enters(bar(32)), // さいごの舞台で、歌いだすとき。レッドが1人で歌い、みんながこたえる
    PILE = enters(bar(46)); // さいごの和音を、低い子から順につみ重ねるとき

  // ---- ここから下は、絵 ----
  // o: actor(id) その子の絵、burst・dust・rings・bits 飛びちる物、TONE 声の色
  function create({ scene, actor, burst, dust, rings, bits, rr, TONE }) {
    const { cl, mix, ease, beam } = g.FX,
      { DECK, RISER } = g.SHOW,
      BOW = g.ISLES.BOW,
      HOP = 0.5, // 押したときの、ひととびの長さ(秒)
      smooth = u => u * u * (3 - 2 * u),
      // 舞台のまん中の幕。ひだを1つずつ動かして、左右に開ける
      DRAPE = [...Array(28).keys()].map(i => i - 13.5).filter(k => Math.abs(k) < 13.5 * 0.8),
      span = (t, a, b) => smooth(cl((t - a) / (b - a))),
      pal = BOW.map(([, c]) => c);
    const beams = {},
      light = id => (beams[id] ||= beam(scene, TONE[id], 0.25, 1.15, 9, 0.6));
    let drape = null,
      S = null,
      path = null,
      air = {}, // 押してとんでいる子 → とびはじめてからの秒(負なら、とぶ前)
      on = {}, // その子の足が、床についていたか
      lean = 0, // カメラを、ソロの子のほうへ寄せる分
      floor = null, // カメラの足もとの高さ
      was = -1, // 前のコマの時刻
      hopAt = -1;

    // 場面の面を決める
    function load(state) {
      S = state;
      path = S.leg === undefined || SCENES[S.leg].stage ? null : (S.path ||= trail(S, S.leg));
      floor = null;
      if (drape) drape.visible = !path && S.leg !== undefined;
      lean = 0;
      on = {};
      was = -1;
      for (const id in beams) beams[id].visible = false;
    }
    function leave() {
      for (const id in beams) beams[id].visible = false;
      if (drape) drape.visible = false;
      air = {};
    }
    // その子たちが、ぴょんと、とぶ。もうとんでいる子は、そのまま
    function hop(ids) {
      const go = ids.filter(id => air[id] === undefined);
      go.forEach((id, i) => (air[id] = -i * 0.04));
      return go;
    }
    // 押してとんでいる高さ
    function up(id, dt) {
      if (air[id] === undefined) return 0;
      const A = actor(id),
        u0 = air[id],
        p = A.root.position;
      air[id] += dt;
      if (u0 <= 0 && air[id] > 0) {
        A.squash(1.28);
        burst(p.x, p.y + 0.2, 7, [TONE[id], "#ffffff", "#ffd83a"], { v: 3.4, up: 2, g: 8 });
      }
      if (air[id] >= HOP) {
        delete air[id];
        A.squash(0.78);
        dust(p.x, p.y, 3);
        return 0;
      }
      const u = cl(air[id] / HOP);
      return 6.4 * u * (1 - u);
    }
    const passed = (t, at) => was >= 0 && was < at && t >= at; // このコマで、その時刻をすぎたか

    // t: 曲の時刻。もどすのは、画面のようす(view.js)
    function step(t, { dt, beat, time, vh, wide }) {
      const r = path ? walk(t, dt, beat, time, wide) : sing(t, dt, beat, time, wide, vh);
      was = t;
      return { front: 1e3, voices: 4, ...r };
    }

    // ---- 帰り道 ----
    function walk(t, dt, beat, time, wide) {
      const { zoom } = SCENES[S.leg],
        x0 = leadAt(S.leg, t),
        solo = soloAt(t)?.id,
        half = Math.floor(beat / 2);
      let sum = 0;
      for (const id in beams) beams[id].visible = false;
      LINE.forEach((id, i) => {
        const A = actor(id),
          x = x0 + i * GAP,
          p = path(x),
          h = up(id, dt),
          star = id === solo;
        sum += p.y;
        if (on[id] !== undefined && on[id] !== p.g) {
          A.squash(p.g ? 0.82 : 1.2);
          if (p.g) dust(x, p.y, 2);
        }
        on[id] = p.g;
        // ソロの子は、列から前に出て、こちらを向き、2拍に1回はねる
        if (star && half !== hopAt) {
          hopAt = half;
          A.leap = 1;
          A.squash(1.2);
        }
        A.root.visible = true;
        A.life = 1;
        A.spin *= Math.exp(-dt * 6);
        A.glow = star ? 0.42 : S.L.no === 0 || S.L.no === 3 ? 0.16 : 0.3;
        A.pose(dt, {
          x,
          y: p.y + h,
          z: star ? 1.5 : -0.35 - (i % 3) * 0.32,
          face: star ? 0 : -1,
          ground: p.g && !h,
          speed: PACE,
          vy: p.vy,
          beat: beat + i * 0.5,
          lean: 0.03,
          big: star,
        });
        if (star) {
          const b = light(id);
          b.visible = true;
          b.position.set(x, p.y, 1.2);
          b.rotation.z = Math.sin(time * 0.8) * 0.03;
          b.material.opacity = [1, 5, 7].includes(S.L.no) ? 0.5 : 0.24; // 明るい空の下では、うすく
        }
        // 通ったあとに、その子の声の色が、ちらちらのこる
        if (p.g && rr(0, 1) < dt * 1.7)
          bits.add({
            x: x + rr(0.2, 0.9),
            y: p.y + rr(0.05, 0.3),
            z: rr(-0.6, 0.9),
            vx: rr(0, 0.5),
            vy: rr(0.3, 1),
            life: rr(0.8, 1.6),
            s: rr(0.08, 0.14),
            vr: rr(-3, 3),
            c: rr(0, 1) < 0.7 ? TONE[id] : "#ffffff",
          });
      });
      const y = sum / LINE.length,
        i = LINE.indexOf(solo);
      floor = floor === null ? y : floor + (y - floor) * ease(dt, 2.6);
      lean += ((solo ? (i - 4.5) * GAP * 0.3 : 0) - lean) * ease(dt, 1.8);
      return {
        dark: 0,
        lamps: [],
        solo,
        cam: { x: x0 + MIDDLE - 0.5 + lean, y: floor, zoom: Math.max(zoom, 16.6 / wide) },
        sit: S.L.deep ? 0.1 : 0.225,
      };
    }

    // ---- はじまりの舞台 ----
    // 幕の開きぐあい。k: 0 とじている、1 左右に開いた
    function part(X, Y, k, time) {
      if (!drape) {
        const b = new g.VOXEL.Builder().box(0, 0, 0, 0.5, 7.2, 0.3, "curtain", "#c4bcc8", { low: 0.5 });
        drape = g.FX.inst(scene, b.geometry(), g.VOXEL.material("tile", { life: -1 }), DRAPE.length, true);
      }
      drape.visible = true;
      DRAPE.forEach((n, i) => {
        const side = Math.sign(n),
          far = Math.abs(n) / 13.5,
          u = smooth(cl(k * 1.5 - (1 - far / 0.8) * 0.5)), // はしのひだから、順に
          to = side * (5.4 + far * 0.7),
          x = 0.25 + mix(n * 0.5, to, u) + Math.sin(time * 2 + i) * 0.05 * Math.sin(u * 3.14);
        g.FX.place(drape, i, X + x, Y, -2.75 + (i % 2) * 0.16 + far * far * 0.5 - u * (0.1 + (i % 3) * 0.12), mix(1, 0.8, u), 1, 1);
      });
      drape.instanceMatrix.needsUpdate = true;
    }
    function sing(t, dt, beat, time, wide, vh) {
      const { x: X, y: Y } = S.L.goal,
        lamps = [],
        woke = t >= DAWN,
        rest = t >= CODA,
        lit = span(t, bar(35), DAWN), // 舞台が明るくなる度合い
        n = Math.floor(beat);
      // さいごのサビでは、1拍に1人ずつ、虹の順にはねる
      if (woke && !rest && n !== hopAt) {
        const id = BOW[((n % 10) + 10) % 10][0];
        actor(id).leap = 1;
        actor(id).squash(1.18);
      }
      const fly = !rest && t >= bar(38) && n !== hopAt && n % 2 === 0;
      hopAt = n;
      if (passed(t, DAWN)) {
        BOW.forEach(([id, c], i) => {
          rings.add({ x: X, y: Y + 2, z: -0.5, from: 0.5, to: 7 + i * 0.8, life: 1.3, c, o: 0.7, flat: false, wait: i * 0.07 });
          actor(id).leap = 1;
        });
        for (let i = -2; i < 3; i++) burst(X + i * 2.4, Y + 3.6, 12, pal, { v: 7, up: 3, g: 7, life: 1.5 });
      }
      // 花火
      if (fly) {
        const a = X + rr(-4.6, 4.6),
          b = Y + rr(4.2, 6.4),
          c = pal[Math.floor(rr(0, 10))];
        for (let i = 0; i < 20; i++) {
          const q = (i / 20) * 6.283,
            v = i % 2 ? 5.2 : 3.2;
          bits.add({
            x: a,
            y: b,
            z: -6,
            vx: Math.cos(q) * v,
            vy: Math.sin(q) * v,
            drag: 1.8,
            g: 1.6,
            life: rr(0.9, 1.4),
            s: 0.2,
            c: i % 2 ? c : "#fff6d8",
          });
        }
      }
      for (const id in beams) beams[id].visible = false;
      for (const p in S.seats) {
        const id = S.seats[p],
          A = actor(id),
          [to, row] = DECK[p],
          x = X + to,
          y = Y + RISER * row,
          k = span(t, JOIN[p], JOIN[p] + 0.8), // 歌に加わった度合い
          end = t >= bar(46), // さいごの和音
          full = !end || t >= PILE[p],
          h = up(id, dt),
          move = k > 0.5 && full;
        for (const q of [JOIN[p], PILE[p]])
          if (passed(t, q)) {
            A.leap = 1;
            A.squash(1.26);
            rings.add({ x, y: y + 1, z: 0.6 - row * 2.1, from: 0.6, to: 2.2, life: 0.6, c: TONE[id], flat: false });
            burst(x, y + 1.6, 8, [TONE[id], "#ffffff"], { v: 4, up: 2, g: 5 });
          }
        A.root.visible = true;
        A.life = 1;
        A.spin *= Math.exp(-dt * 6);
        A.glow = mix(0.1, 0.3, k) + (end && full ? 0.12 : 0);
        A.pose(dt, {
          x,
          y: y + h,
          z: mix(0.5, -1.6, row),
          face: k < 0.5 ? Math.sign(DECK.S[0] - to) * 0.8 : 0, // 歌うまでは、レッドのほうを見ている
          ground: !h,
          speed: 0,
          vy: 0,
          beat: move ? beat + to * 0.25 : 0,
          lean: move ? Math.sin(beat * Math.PI * (rest ? 0.25 : 0.5) + row) * 0.05 : 0,
        });
        if (k > 0 && p !== "S") lamps.push([x, y + 1, 2.6 * k]);
        if (!row && k > 0) {
          const b = light(id);
          b.visible = true;
          b.position.set(x, Y, 0.2);
          b.rotation.z = Math.sin(time * 0.8 + to) * 0.03;
          b.material.opacity = mix(0.4, 0.2, lit) * k; // 幕が開いたら、うすく
        }
      }
      // みんなが歌いだすまでは、レッドの明かりだけ
      lamps.push([X + DECK.S[0], Y + 1, mix(1.5, 2.6, span(t, JOIN.S - 0.6, JOIN.S + 0.6)) + Math.sin(time * 1.6) * 0.1]);
      if (woke && rr(0, 1) < dt * (rest ? 3 : 9))
        bits.add({
          x: X + rr(-9, 9),
          y: Y + rr(7, 9),
          z: rr(-1.5, 2.5),
          vx: rr(-0.6, 0.6),
          vy: -1.1,
          g: 0.6,
          drag: 0.4,
          vr: rr(-5, 5),
          life: rr(3, 5),
          s: rr(0.1, 0.18),
          sy: 0.55,
          floor: Y + 0.06,
          c: pal[Math.floor(rr(0, 10))],
        });
      part(X, Y, cl((t - DAWN + 0.3) / 2.2), time);
      const zoom = Math.max(mix(mix(0.74, 1.04, lit), 1.12, span(t, CODA, LAST)), 14.4 / wide),
        sit = mix(0.24, mix(0.29, 0.245, span(t, CODA, LAST)), lit); // 大きいほど、足もとが画面の下になる
      return {
        stage: true,
        dark: mix(0.86, 0, lit) + 0.24 * span(t, CODA, LAST),
        lamps,
        bow: woke && [(0.5 - sit + 2.5 / (vh * zoom)) * 120, 430 / (vh * zoom)], // 開いた幕の中におさまる虹。[まん中の高さ, 半径]
        sun: t < 113.4,
        sky: ["ending", t],
        cam: { x: X + DECK.S[0] * 0.7 * (1 - span(t, bar(33), bar(34.5))), y: Y, zoom }, // はじめは、1人で歌うレッドのほうへ寄る
        sit,
      };
    }
    return { load, step, leave, hop };
  }

  const api = {
    create,
    SCENES,
    LINE,
    SOLOS,
    GAP,
    PACE,
    LEG,
    HOME,
    WAKE,
    DAWN,
    CODA,
    LAST,
    END,
    sceneAt,
    soloAt,
    stateOf,
    trail,
    leadAt,
    MIDDLE,
  };
  if (inNode) module.exports = api;
  else g.ENDING = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
