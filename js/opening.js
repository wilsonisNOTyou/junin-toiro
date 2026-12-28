/* オープニング「はじまりの話」。はじめて遊ぶときに、1面の前で1回だけ流れる(あとからも、タイトルのボタンで見られる)。
   10人が歌う丘に、静けさがおりてきて、色と音が消える。仲間はちりぢりになり、のこった4人が、もう一度歌いはじめる。
   見ているだけで進み、いつでもとばせる。場面と文字は時刻 t(秒)だけで決まる。音は、タイトルの曲の10人ぶんの声を使う */
(function (g) {
  const E = g.ENDING,
    Q = g.SONG.TITLE,
    { TALE } = g.WORDS,
    { TEAM } = g.SIM,
    // 左からの並び。まん中の4人が、のこる
    ROW = ["white", "pink", "yellow", "red", "green", "silver", "black", "blue", "navy", "brown"],
    SPOT = 39.5, // 丘の、並ぶ所のまん中
    GAP = 1.28,
    PACE = 3.4, // 歩く速さ
    FALL = 4.6, // 静けさが、右からおりてくる時刻
    SWEEP = 2.4, // 画面のはしから、はしまで
    ALONE = 10.6, // 4人に寄る時刻
    SING = 14, // レッドが、もう一度歌いだす時刻
    FROM = 6 * Q.bar, // そのときの、曲の時刻(7小節めの頭)
    FULL = SING + 4 * Q.bar, // 4人の声がそろって、色がもどる所
    WALK = FULL + 1.6, // 歩きだす時刻
    END = WALK + 4.4,
    // のこった4人は、1小節に1人ずつ、同じ間をおいて歌いだす。その声部の、小節に入って最初の音から。
    // バスだけは、小節のすぐ前の短い音から(テナーの短い音は、1つだけ浮いて聞こえるので、歌わない)
    TURN = { S: "red", A: "green", T: "silver", B: "black" },
    JOIN = Object.fromEntries([..."SATB"].map((p, i) => [p, Q.part(p).find(n => n.t > FROM + i * Q.bar - (p === "B" ? 0.25 : 0.01)).t])), // 曲の時刻
    WAKE = Object.fromEntries([..."SATB"].map(p => [TURN[p], SING + JOIN[p] - FROM])), // オープニングの時刻
    xOf = id => SPOT + (ROW.indexOf(id) - 4.5) * GAP;

  // 丘のようす。雑音も、かけらも、いない
  function stateOf() {
    const S = E.stateOf(7);
    delete S.leg;
    S.opening = true;
    return S;
  }

  // ---- 絵。o は、ending.js と同じ ----
  function create({ scene, actor, burst, rings, bits, rr, TONE }) {
    const { cl, mix, ease, beam } = g.FX,
      smooth = u => u * u * (3 - 2 * u),
      span = (t, a, b) => smooth(cl((t - a) / (b - a)));
    const beams = {},
      light = id => (beams[id] ||= beam(scene, TONE[id], 0.25, 1.15, 9, 0.6));
    let path = null,
      was = -1,
      ground = {};
    function load(S) {
      path = S.path ||= E.trail(S, 7);
      was = -1;
      ground = {};
    }
    function leave() {
      for (const id in beams) beams[id].visible = false;
    }
    const passed = (t, at) => was < at && t >= at;
    function step(t, { dt, beat, time, wide }) {
      const go = Math.max(0, t - WALK),
        lone = span(t, ALONE, ALONE + 1.6) * (1 - span(t, FULL, WALK + 0.6)), // 4人に寄る度合い
        zoom = mix(Math.max(1.02, 15.4 / wide), 0.66, lone),
        half = (wide * zoom) / 2,
        walk = PACE * go * Math.min(1, go / 0.5) ** 0.5,
        cx = SPOT - 0.1 + walk * 0.86 + 0.4 * lone,
        // 色の境目。静けさは右からおりてきて、歌は左からもどす
        front =
          t < FALL
            ? 1e3
            : t < FULL - 0.4
              ? mix(SPOT + half + 2, SPOT - half - 3, cl((t - FALL) / SWEEP))
              : mix(cx - half - 3, cx + half + 8, span(t, FULL - 0.4, FULL + 2.6)),
        gone = span(t, FALL, FALL + SWEEP) * (1 - span(t, FULL - 0.4, FULL + 2)),
        lamps = [];
      ROW.forEach((id, i) => {
        const A = actor(id),
          x0 = xOf(id),
          stay = TEAM.includes(id),
          hit = FALL + (SWEEP * (SPOT + half + 2 - x0)) / (2 * half + 5), // 静けさが、その子にとどく時刻
          again = WAKE[id] ?? 1e9,
          sung = t < hit || t >= again,
          // のこらない6人は、左右の空へ、ふきとばされる
          side = i < 4.5 ? -1 : 1,
          u = stay ? 0 : Math.max(0, t - hit - 0.7 - (side < 0 ? 2 - i : i - 7) * 0.12);
        if (passed(t, hit) && was >= 0) {
          A.squash(0.8);
          burst(x0, 1.6, 7, ["#8b8796", "#5d5a68"], { v: 2.4, up: 1, g: 9 });
        }
        if (passed(t, again)) {
          A.leap = 1;
          A.squash(1.28);
          rings.add({ x: x0, y: 1, z: 0.6, from: 0.5, to: 3.4, life: 0.9, c: TONE[id], flat: false });
          burst(x0, 1.6, 12, [TONE[id], "#ffffff"], { v: 4.4, up: 2, g: 6 });
        }
        const x = x0 + (stay ? walk : side * (u * 0.7 + u * u * 1.1)),
          p = stay && walk ? path(x) : { y: 0, g: true, vy: 0 };
        if (stay && ground[id] !== undefined && ground[id] !== p.g) A.squash(p.g ? 0.82 : 1.2);
        ground[id] = p.g;
        A.root.visible = u < 3.4;
        A.life += ((sung ? 1 : 0) - A.life) * ease(dt, 9);
        A.spin = u ? side * u * u * 1.5 : A.spin * Math.exp(-dt * 6);
        A.glow = sung ? 0.16 + 0.2 * gone : 0.02;
        A.pose(dt, {
          x,
          y: p.y + u * 0.4 + u * u * 0.95,
          z: stay ? 0.4 : 0,
          // 静けさが来るほうを見て、来たあとは、下を向くように、かたむく
          face: walk ? 1 : t > FALL - 0.5 && t < hit + 0.5 ? 1 : 0,
          ground: !u && p.g,
          speed: walk ? PACE : 0,
          vy: -p.vy,
          beat: sung ? beat + i * 0.5 : 0,
          lean: walk ? -0.03 : sung ? Math.sin(beat * Math.PI * 0.5 + (i % 2) * Math.PI) * 0.04 : 0,
          bubble: u > 0,
        });
        if (stay && t >= hit) lamps.push([x, p.y + 1, 1.5 + 0.9 * span(t, again, again + 0.6)]);
        const b = stay && t >= again && t < WALK + 0.4;
        if (b || beams[id]) {
          const q = light(id);
          q.visible = b;
          q.position.set(x, p.y, 0.2);
          q.rotation.z = Math.sin(time * 0.8 + i) * 0.03;
          q.material.opacity = 0.4 * span(t, again, again + 0.4) * (1 - span(t, FULL + 1, WALK + 0.4));
        }
        // 歩いたあとに、その子の声の色が、ちらちらのこる
        if (walk && stay && p.g && rr(0, 1) < dt * 3)
          bits.add({ x: x - rr(0.2, 0.9), y: p.y + rr(0.05, 0.3), z: rr(-0.4, 1), vx: rr(-0.5, 0), vy: rr(0.3, 1), life: rr(0.8, 1.6), s: rr(0.08, 0.14), vr: rr(-3, 3), c: rr(0, 1) < 0.7 ? TONE[id] : "#ffffff" }); // prettier-ignore
      });
      was = t;
      return { front, voices: 4, dark: gone * mix(0.3, 0.66, lone), lamps, cam: { x: cx, y: 0, zoom }, sit: mix(0.24, 0.3, lone) };
    }
    return { load, step, leave };
  }

  // ---- 進行と文字。on: { scene(state) 面を出す, note(p, m) 席 p の子が音 m を歌った, done() おわった(とばした) } ----
  function play(root, { audio, on }) {
    const box = root.querySelector("#opening"),
      say = box.querySelector(".say"),
      SEATS = g.AUDIO.SEATS,
      seats = g.SIM.choirOf(TEAM),
      half = 8.2, // 声が消える順は、並びの右から。だいたいの画面の半分の幅で決める
      hit = Object.fromEntries(SEATS.map(p => [p, FALL + (SWEEP * (SPOT + half + 2 - xOf(seats[p]))) / (2 * half + 5)])),
      notes = SEATS.flatMap(p => Q.part(p).map(n => ({ t: n.t, m: n.m, p }))).sort((a, b) => a.t - b.t);
    let t = 0,
      told = null,
      heardT = 0, // 前のコマの、曲の時刻
      on1 = "", // いま鳴らしている席
      own = false, // 音が出せないので、時刻を自分で数えているか
      still = 0,
      part = 0; // 1: はじめの歌、2: 静けさ、3: もう一度
    const sings = p => t < hit[p] || (part === 3 && t >= (WAKE[seats[p]] ?? 1e9));
    function open() {
      t = part = still = 0;
      own = false;
      told = null;
      on1 = "";
      audio.stop();
      audio.resume();
      audio.listen("title", seats);
      on.scene(stateOf());
    }
    // はじめの歌の声を、まだ静けさがとどいていない席だけにする
    function voices(tc) {
      const L = SEATS.filter(sings),
        beat = +(t < FALL),
        k = L.join() + beat;
      if (k === on1) return;
      on1 = k;
      audio.mix({ ...Object.fromEntries(SEATS.map(p => [p, +L.includes(p)])), beat }, tc, true);
    }
    // 時刻を進める。4人が歌いだしてからは、耳に聞こえている曲に合わせる(入る所が、歌とずれないように)。音が出せないときは、自分で数える
    function tick(dt) {
      if (part === 3 && !own) {
        if (audio.heard() !== null) {
          still = 0;
          t = Math.max(t, SING + audio.now(true) - FROM);
          return;
        }
        if ((still += dt) < 1.5) return;
        own = true;
      }
      t += dt;
    }
    function frame(dt) {
      const was = t;
      tick(dt);
      const to = part === 3 || t >= SING ? 3 : t < FALL + SWEEP + 0.5 ? 1 : 2,
        passed = at => t >= at && was < at;
      if (to !== part) {
        part = to;
        if (to === 1) audio.start(Q.loopStart);
        else if (to === 2) audio.stop();
        else {
          own = !audio.ctx;
          audio.gather(FROM, JOIN, FROM + FULL - SING);
        }
        on1 = "";
        heardT = audio.ctx ? audio.now(true) : to === 3 ? FROM - 0.01 : 0; // 歌いだしの音符を、のがさないように
      }
      if (to === 1) voices(0.12);
      if (passed(FALL)) {
        audio.play("hush", { gain: 0.8, wet: 0.6 });
        audio.play("gust", { gain: 0.9, wet: 0.4, rate: 0.6 });
      }
      if (passed(FALL + SWEEP + 0.6)) audio.play("gust", { gain: 0.6, wet: 0.6, rate: 0.5 });
      // 歌に合わせて、音符を出す
      const n = audio.ctx && !own ? audio.now(true) : to === 3 ? FROM + t - SING : Q.loopStart + t;
      if (to !== 2 && n > heardT && n - heardT < 0.5) for (const q of notes) if (q.t > heardT && q.t <= n && sings(q.p)) on.note(q.p, q.m);
      heardT = n;
      const line = TALE.open.find(q => t >= q.from && t < q.to);
      if (line !== told) {
        told = line;
        if (line) say.innerHTML = line.say.split(/(?<=、)/).map(q => `<span>${q}</span>`).join(""); // prettier-ignore
        say.classList.toggle("on", !!line);
      }
      box.style.setProperty("--dim", Math.max(0, 1 - t / 0.7, (t - END + 0.7) / 0.7).toFixed(3));
      if (t >= END) on.done();
    }
    return {
      open,
      frame,
      // 1秒たつまでは、とばせない(タイトルの二度押しで、とばしてしまわないように)
      skip: () => t > 1 && on.done(),
      get t() {
        return t;
      },
      set t(v) {
        t = v; // 確認用
      },
    };
  }
  g.OPENING = { create, play, END };
})(globalThis);
