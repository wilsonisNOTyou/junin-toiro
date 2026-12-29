/* 音。合唱の10の席に、声を1本ずつ、同時に流しつづける。はぐれた子がいれば、その席だけを小さくする(曲は止めない)。
   歌う子が代わったときも、曲は続けたまま、その席の声だけを入れかえる。
   席は、大きい字の S A T B(先頭の4人)と、小さい字の s x a t b y(あとから加わる6人)。P Q は、助けた2人の、結びだけの席。
   だれがどの席かは、SIM.seatsOf が決める。声と効果音は、ページを開いたときに、裏で計算して作る(voice.js)。
   ソロのある曲(5面のワルツ)を遊ぶときは、先頭の4人が、うしろの声と主旋律の2本を持ち、"S+" "A+" "T+" "B+" の席に主旋律を流しておく。
   先頭の子だけが主旋律を歌い、代わると、つづきを次の子が引きつぐ。
   昼と夜のある曲(7面のさかさまの湖)では、1人が、同じ長さの2本(昼と、短調の夜)を持つ。水面をくぐると、同じ所から、もう1本に移る。
   夜の声の名前は、"S*" のように、うしろに * を付ける。調子がまざってにごらないように、歌っている全員の声ができてから、いちどに移る。
   曲の番号 n は、面の番号か、"title"(タイトルの曲)か、"end"(エンディングの曲) */
(function (g) {
  const SR = 32000,
    songOf = n => ({ title: g.SONG.TITLE, end: g.SONG.END })[n] || g.SONG.SONGS[n],
    CAST = g.SIM.CAST,
    // その子の声の、もとの高さ
    KEY = { red: 72, pink: 76, white: 74, green: 67, yellow: 69, silver: 60, blue: 62, black: 48, navy: 50, brown: 46 };
  const MAIN = [..."SATB"],
    MORE = [..."sxatby"],
    SEATS = [...MAIN, ...MORE],
    SOLO = MAIN.map(p => p + "+"), // 主旋律の席
    ALL = [...SEATS, ...SOLO, "box"], // box は、オルゴール(ジュークボックスだけ)
    // 席ごとの大きさと、左右
    LEVEL = { S: 0.92, A: 0.84, T: 1.08, B: 1.16, s: 0.64, x: 0.42, a: 0.55, t: 0.76, b: 0.58, y: 0.52 },
    PAN = { S: 0.1, A: -0.28, T: 0.3, B: -0.08, s: -0.16, x: 0.5, a: 0.45, t: -0.48, b: 0.13, y: -0.35 },
    LEAD = 1.35, // 先頭の子・泡の中・全体の大きさ
    SING = { S: 1.35, A: 1.3, T: 1.2, B: 1.15 }, // 主旋律を1人で歌うとき
    MUFFLED = 0.17,
    MASTER = 0.88,
    ROOM = 0.34, // ひびきの深さ
    DRUMS = ["stomp", "clap", "bells"], // 曲の盛り上げで重ねる、足ぶみ・手びょうし・鈴
    AIR = { "": [18000, 0.5], snow: [850, 0.12], night: [9000, 0.8], hall: [18000, 0.85] }; // まわりの空気 → 曲のこもり具合と、ひびき
  const FX = [
      "gem",
      "bell",
      "pop",
      "zap",
      "thud",
      "crack",
      "creak",
      "shine",
      "bubble",
      "snap",
      "tick",
      "dash",
      "ui",
      "boing",
      "bloom",
      "glass",
      "wood",
      "wing",
      "slide",
      "hush",
      "organ",
      "gust",
      "splash",
      "drop",
      "plop",
      "gulp",
      "skip",
    ],
    KEEP = 8; // 今は使わない歌を、いくつまで取っておくか(1人の歌1つで7MBほど)

  const cl = v => Math.max(-1, Math.min(1, v));
  function create() {
    const buf = {},
      jobs = new Map(); // 名前 → 仕事
    let ctx = null,
      out,
      music,
      air, // 曲ぜんたいの、こもり具合
      hollow, // 鈴が鳴る間だけ、曲を引っこめるつまみ
      wet,
      sfx,
      room, // ひびき
      vol = { music: 1, fx: 1 }, // 曲と、効果音の音量(0〜1)
      bus = null, // その音量のつまみ。曲と効果音で、それぞれ { dry じかの音, wet ひびきへ行く音 }
      t0 = 0, // 曲の0秒が、いつだったか
      begin = 0, // いつから鳴りはじめるか
      playing = false,
      finale = 0,
      hushed = false, // 静かな繰り返しや、聴くだけの間は、合唱隊の様子を声の大きさにうつさない
      muted = false,
      chain = 0,
      lastGem = -9,
      no = 0, // 何番目の曲か
      Q = songOf(0), // 今の曲
      who = {}, // 席 → 歌う子
      used = 0, // 使った順を数える
      only = false, // 聴くだけか(タイトルと、ジュークボックスと、エンディング)
      whole = false, // 聴くだけのとき、10人の声がそろうまで待つか
      snaps = 0, // 聴くだけのときの、指鳴らしの大きさ
      lead = null, // 主旋律を1人で歌っている席(ソロのある曲だけ)
      side = 0, // 0 昼 / 1 夜。今、歌っているほう
      wish = 0, // これから歌いたいほう(声がそろうまで待つ)
      rise = 0, // 遊ぶときの、曲の盛り上げ。1: 進むほど、遠くの仲間の声がふえる / 2: 足ぶみと手びょうしがふえる / 3: 両方 / 0: なし
      extra = {}, // その、遠くで歌う子。席 → 子
      box = false, // ジュークボックスで、声のかわりに、オルゴールを流すか
      subs = [], // 次に代わりそうな子 [席, 子] の並び
      need = [], // 始めるまでにいる音の名前
      soon = [], // そのあとで使う音の名前
      far = [], // 手のあいているうちに作っておく、ほかの曲の音の名前
      home = []; // いつでももどれるように、取っておく歌(タイトル)
    const V = {}; // 席ごとの通り道と、拍(beat)
    const job = (k, o) => {
      if (!jobs.has(k)) jobs.set(k, { id: k, w: 1, ...o });
      jobs.get(k).used = ++used;
      return k;
    };
    const songKey = (n, p, id) => `${n}-${p}-${id}`,
      endKey = (n, p, id) => `${n}-end-${p}-${id}`,
      cryKey = (id, k) => `${id}-${k}`,
      sung = (n, p, id) => job(songKey(n, p, id), { who: id, song: n, part: p, w: 30 }),
      last = (n, p, id) => job(endKey(n, p, id), { who: id, song: n, end: p, w: 6 }),
      boxKey = (n, night) => `${n}-box${night ? "*" : ""}`,
      cryOf = (id, k, m = KEY[id]) => job(cryKey(id, k), { who: id, cry: k, m }),
      cries = id => ["hop", "lost", "back", "call"].map(k => cryOf(id, k));

    // 声部 k の、昼の声と、あれば夜の声
    const both = (n, k) => (songOf(n).night ? [k, k + "*"] : [k]);
    // 席 q が、曲 n で歌う声部の名前(なければ "")。ソロのある曲を遊ぶとき、S の席はうしろの声("S-")、"S+" の席が主旋律
    const tune = (q, n = no, just = only) => {
        const solo = !just && !!songOf(n).solo;
        return SOLO.includes(q) ? (solo ? (q === "S+" ? "S" : q) : "") : solo && q === "S" ? "S-" : q;
      },
      // 席 p の子が、曲 n を遊ぶときに歌うもの
      own = (n, p, id) =>
        [p, p + "+"]
          .flatMap(q => (SEATS.includes(q) || SOLO.includes(q) ? tune(q, n, false) || [] : []))
          .flatMap(k => both(n, k))
          .map(k => sung(n, k, id));
    // その面で遊ぶのに、はじめからいる音と、あとからいる音。next は、次に代わりそうな子 [席, 子] の並び
    const first = (n, w) => [
        ...MAIN.flatMap(p => cries(w[p])),
        ...(songOf(n).solo ? own(n, "S", w.S) : [sung(n, "S", w.S)]), // はじめに先頭に立つのは、ソプラノ
        // 音のない城は、1人で始まる。2人目のバスの声までできていれば、始められる
        ...(songOf(n).hall ? ["B"] : ["A", "T", "B"]).map(p => sung(n, p, w[p])),
      ],
      after = (n, w, next = []) => [
        ...(songOf(n).hall ? Object.values(w).flatMap(cries) : []), // 10人とも、先頭に立つ
        ...MAIN.flatMap(p => own(n, p, w[p])),
        ...next.flatMap(([p, id]) => [...own(n, p, id), ...cries(id)]),
        ...MORE.filter(p => w[p]).flatMap(p => [cryOf(w[p], "back"), ...both(n, p).map(k => sung(n, k, w[p]))]),
        ...Object.keys(w).map(p => last(n, p, w[p])),
        ...next.map(([p, id]) => last(n, p, id)),
      ];
    const fx = () => FX.map(f => job(f, { fx: f }));
    // 今の曲と、今の子で、いる音を決める
    function ask() {
      extra = only ? {} : distant();
      const L = [...MORE.filter(p => who[p]), ...(Q.night && !Q.hall ? SEATS.filter(p => who[p]).map(p => p + "*") : [])].map(p =>
        sung(no, p, who[p[0]]),
      );
      need = [...fx(), ...(only ? (whole ? SEATS : MAIN).map(p => sung(no, p, who[p])) : first(no, who))];
      // エンディングでは、10人とも、押すと「ぴょん」ととぶ
      if (only) soon = whole ? Object.values(who).map(id => cryOf(id, "hop")) : L;
      else {
        const more = Object.keys(extra).flatMap(p => both(no, p).map(k => sung(no, k, extra[p])));
        soon = [...after(no, who, subs), cryOf("yellow", "peek"), cryOf("navy", "hoot", 64), cryOf("brown", "hum"), ...more];
      }
      if (box)
        soon.unshift(...(Q.night && !Q.hall ? [0, 1] : [0]).map(night => job(boxKey(no, night), { box: true, song: no, night, w: 30 })));
    }
    // 曲の盛り上げで、遠くから歌う子。まだ助けていない面では、ゴールで待つ2人だけ。とちゅうで仲間がふえる面では、なし
    function distant() {
      const stage = g.LEVEL.STAGES[no];
      if (!(rise & 1) || !stage || stage.castle || stage.meets) return {};
      const all = g.SIM.choirOf(MAIN.map(p => who[p])),
        far = stage.guests.length ? [who.P, who.Q] : Object.values(all);
      return Object.fromEntries(MORE.filter(p => far.includes(all[p])).map(p => [p, all[p]]));
    }
    function set(n, w, next, just) {
      no = n;
      Q = songOf(n);
      who = { ...w };
      subs = next;
      only = just;
      far = [];
      lead = null;
      side = wish = 0;
      box &&= just;
      ask();
    }
    // オルゴールを流すか、やめるか。曲は、そのままつづく
    function orgel(v) {
      box = v;
      ask();
      get();
      fill();
    }
    // 面 n を歌う。w は、席 → 歌う子
    function want(n, w, next = []) {
      set(n, w, next, false);
      return get();
    }
    // 聴くだけのとき。4人の声ができたら始まり、残りは、できしだい加わる。all なら、10人の声がそろってから
    function listen(n, w, all = false) {
      whole = all;
      set(n, w, [], true);
      if (n === "title") home = [...need, ...soon];
      return get();
    }
    // 曲は続けたまま、歌う子を代える
    function recast(w, next = []) {
      who = { ...w };
      subs = next;
      ask();
      get();
      fill();
    }
    const get = () => {
      tidy();
      step();
      return ready();
    };
    // 今は使わない歌が多くなったら、古いものから捨てる
    function tidy() {
      const keep = new Set([...need, ...soon, ...far, ...home, ...ALL.map(p => V[p]?.key)]),
        old = Object.keys(buf)
          .filter(id => jobs.get(id)?.w === 30 && !keep.has(id))
          .sort((a, b) => jobs.get(a).used - jobs.get(b).used);
      while (old.length > KEEP) delete buf[old.shift()];
    }
    // 次に使いそうな曲の声も、手のあいているうちに作っておく。just は、聴くだけのとき(歌だけ。w に入っている席の分)
    function later(n, w, just) {
      far = just ? Object.keys(w).map(p => sung(n, p, w[p])) : [...first(n, w), ...after(n, w)];
      step();
    }

    // ---- 合成。裏方(Worker)に分けて頼み、使えなければここで少しずつ作る ----
    const work = (V, j) =>
        j.box
          ? V.box(j.notes, j.dur, SR0)
          : j.fx
            ? V.fx(j.fx, SR0)
            : j.cry
              ? V.cry(j.who, j.cry, j.m, SR0)
              : V.sing(j.who, j.notes, j.dur, { sr: SR0, singers: 2 }),
      SR0 = SR;
    let onready = () => {},
      onstep = () => {},
      told = true; // そろったことを知らせたか
    const hands = []; // 裏方
    const ready = () => need.length > 0 && need.every(id => buf[id]),
      progress = () => {
        let a = 0,
          b = 0;
        for (const id of need) {
          const w = jobs.get(id).w;
          b += w;
          if (buf[id]) a += w;
        }
        return b ? a / b : 0;
      };
    const next = () => {
      for (const id of [...need, ...soon, ...far]) if (!buf[id] && !jobs.get(id).busy) return jobs.get(id);
    };
    // 楽譜は、頼むときに用意する
    const order = j => {
      if (j.fx || j.cry) return j;
      const q = songOf(j.song);
      if (j.box) return { box: true, notes: SEATS.filter(p => q.parts[p]).map(p => [p, q.part(p + (j.night ? "*" : ""))]), dur: q.length };
      return { who: j.who, notes: j.end ? q.finalePart(j.end) : q.part(j.part), dur: j.end ? q.finaleLength + 1 : q.length };
    };
    // 曲のおわりから、くり返しの頭へもどるときに、波に段がついて「プツッ」と鳴らないように、
    // おわりの一瞬(0.02秒)で、くり返しの頭の、すぐ前の波へ、なめらかに移る
    function seam(d, { length, loopStart }) {
      const end = Math.round(length * SR),
        head = Math.round(loopStart * SR),
        n = Math.min(head, Math.round(0.02 * SR));
      for (let i = 1; i <= n; i++) d[end - i] += (d[head - i] - d[end - i]) * (1 - (i - 1) / n);
    }
    const finish = (j, data) => {
      if (j.part || j.box) seam(data, songOf(j.song));
      const b = new AudioBuffer({ length: data.length, numberOfChannels: 1, sampleRate: SR });
      b.copyToChannel(data, 0);
      buf[j.id] = b;
      j.busy = false;
      step();
      fill();
    };
    // 手のあいた裏方に、次の仕事をわたす
    function step() {
      onstep(progress());
      if (!ready()) told = false;
      else if (!told) {
        told = true;
        onready();
      }
      for (const h of hands) {
        if (h.job) continue;
        const j = next();
        if (!j) return;
        j.busy = true;
        h.job = j;
        h.do(j);
      }
    }
    function prepare() {
      const here = () => {
        const v = g.VOICE.makeVoice(),
          h = {
            do: j =>
              setTimeout(() => {
                const d = work(v, order(j));
                h.job = null;
                finish(j, d);
              }, 15),
          };
        hands.push(h);
      };
      try {
        const src = `const SR0 = ${SR}, V = (${g.VOICE.makeVoice})(), work = ${work}; onmessage = e => { const d = work(V, e.data); postMessage(d, [d.buffer]); };`,
          url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
        const n = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1));
        for (let i = 0; i < n; i++) {
          const w = new Worker(url),
            h = { do: j => w.postMessage(order(j)) };
          hands.push(h);
          w.onmessage = e => {
            const j = h.job;
            h.job = null;
            finish(j, e.data);
          };
          w.onerror = e => {
            e.preventDefault?.();
            w.terminate();
            if (h.job) h.job.busy = false;
            hands.splice(hands.indexOf(h), 1);
            if (!hands.length) here();
            step();
          };
        }
      } catch (e) {
        if (!hands.length) here();
      }
      step();
    }

    // ---- つなぎ方 ----
    const node = (n, o = {}) => {
      for (const k in o) n[k].value !== undefined ? (n[k].value = o[k]) : (n[k] = o[k]);
      return n;
    };
    // 押したときに呼ぶ。ここではじめて音が出せるようになる
    function unlock() {
      if (ctx) {
        ctx.resume();
        return;
      }
      try {
        if (navigator.audioSession) navigator.audioSession.type = "playback";
      } catch (e) {}
      try {
        ctx = new (g.AudioContext || g.webkitAudioContext)({ latencyHint: "interactive" });
      } catch (e) {
        return;
      }
      ctx.resume(); // 音が出せない端末でも、ゲームは進める
      out = node(ctx.createGain(), { gain: muted ? 0 : MASTER });
      const comp = node(ctx.createDynamicsCompressor(), { threshold: -14, knee: 12, ratio: 3.2, attack: 0.004, release: 0.18 });
      comp.connect(out);
      out.connect(ctx.destination);
      bus = Object.fromEntries(
        ["music", "fx"].map(k => {
          const q = { dry: node(ctx.createGain(), { gain: vol[k] ** 2 }), wet: node(ctx.createGain(), { gain: vol[k] ** 2 }) };
          q.dry.connect(comp);
          return [k, q];
        }),
      );
      music = node(ctx.createGain(), { gain: 0.62 });
      air = node(ctx.createBiquadFilter(), { type: "lowpass", frequency: AIR[""][0], Q: 0.4 });
      music.connect(air);
      hollow = node(ctx.createGain(), { gain: 1 });
      air.connect(hollow);
      hollow.connect(bus.music.dry);
      sfx = node(ctx.createGain(), { gain: 0.72 });
      sfx.connect(bus.fx.dry);
      // 広い場所のひびき
      const n = Math.floor(ctx.sampleRate * 1.9),
        ir = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        let l = 0;
        for (let i = 0; i < n; i++) {
          const t = i / ctx.sampleRate;
          l += (0.16 + 0.5 * Math.exp(-t * 5)) * (Math.random() * 2 - 1 - l);
          d[i] = t < 0.012 ? 0 : l * Math.exp(-t * 3.3);
        }
      }
      room = ctx.createConvolver();
      room.buffer = ir;
      wet = node(ctx.createGain(), { gain: 0.5 });
      for (const k in bus) bus[k].wet.connect(room);
      room.connect(wet);
      wet.connect(comp);
      for (const q of ALL) V[q] = voice(q === "box" ? 0 : PAN[q[0]]);
      for (const q of ["beat", ...DRUMS]) {
        V[q] = { gain: node(ctx.createGain(), { gain: 0 }), want: 0 };
        V[q].gain.connect(music);
      }
    }
    // 1つの席の通り道: こもり具合 → 大きさ → 左右 → 音楽と、ひびき
    function voice(pan) {
      const v = {
        lp: node(ctx.createBiquadFilter(), { type: "lowpass", frequency: 16000, Q: 0.4 }),
        gain: node(ctx.createGain(), { gain: 0 }),
        pan: ctx.createStereoPanner ? node(ctx.createStereoPanner(), { pan }) : ctx.createGain(),
        send: node(ctx.createGain(), { gain: ROOM }),
        an: node(ctx.createAnalyser(), { fftSize: 1024, smoothingTimeConstant: 0 }),
        wave: new Float32Array(1024),
        want: 0, // 今の大きさ
        key: "", // 流れている声の名前
        tape: null,
      };
      v.lp.connect(v.gain);
      v.gain.connect(v.pan);
      v.gain.connect(v.an);
      v.pan.connect(music);
      v.pan.connect(v.send);
      v.send.connect(bus.music.wet);
      return v;
    }
    const source = (b, to, at, o = {}) => {
      const s = ctx.createBufferSource();
      s.buffer = b;
      if (o.loop) {
        s.loop = true;
        s.loopStart = o.from || 0;
        s.loopEnd = o.to || b.duration;
      }
      if (o.rate) s.playbackRate.value = o.rate;
      s.connect(to);
      s.start(at, o.offset || 0);
      return s;
    };
    // 曲を流す音源。始めるときと止めるときに「プツッ」と切れないように、1本ずつ音量のつまみをつけておく。
    // 席のつまみ(V)で消すと、次の曲がはじまるときに、前の曲までまた大きくなってしまう
    const tape = (b, to, at, o = {}) => {
      const env = ctx.createGain(),
        s = source(b, env, at, o);
      if (o.fade) {
        env.gain.value = 0;
        env.gain.setTargetAtTime(1, at, o.fade / 3);
      }
      env.connect(to);
      return {
        stop(t, fade) {
          env.gain.setTargetAtTime(0, t, fade / 3);
          s.stop(t + fade * 2);
        },
      };
    };
    // 拍をきざむ1小節。kind は、いつもの beat(指鳴らし。時計の曲(clock)では、1拍ごとに「チク、タク」。三拍子では、「ズン・チャッ・チャッ」)か、
    // 曲の盛り上げの、足ぶみ・手びょうし・鈴
    function beatBuffer(kind = "beat") {
      const n = Math.round(Q.bar * SR),
        waltz = Q.beats === 3,
        e = Q.bar / (Q.beats * 2), // 8分音符1つ
        d = new Float32Array(n),
        add = (b, t, k, rate = 1) => {
          const s = b.getChannelData(0),
            o = Math.round(t * SR);
          for (let i = 0; i * rate < s.length - 1; i++) {
            const p = i * rate,
              j = Math.floor(p);
            d[(o + i) % n] += (s[j] + (s[j + 1] - s[j]) * (p - j)) * k;
          }
        };
      const swing = i => (i % 2 ? i - 1 + 2 * Q.swing : i) * e; // 8分音符 i 個めの時刻
      if (kind === "stomp")
        for (const [i, k] of waltz
          ? [[0, 1]]
          : [
              [0, 1],
              [3, 0.4],
              [4, 0.85],
            ]) {
          // prettier-ignore
          add(buf.thud, swing(i), 0.9 * k, 0.85);
          add(buf.wood, swing(i), 0.16 * k, 0.45);
        }
      // 何人もの手が、ほんの少しずつずれて鳴る
      if (kind === "clap")
        for (const [i, k] of waltz ? [[2, 0.6], [4, 0.75]] : [[2, 1], [6, 1]]) // prettier-ignore
          for (const [d, r, v] of [[0, 0.62, 0.7], [0.011, 0.74, 0.55], [0.019, 0.55, 0.5], [0.03, 0.68, 0.35]]) add(buf.snap, swing(i) + d, v * k, r); // prettier-ignore
      if (kind === "bells") for (let i = 0; i < Q.beats * 2; i++) add(buf.glass, swing(i), [0.2, 0.09][i % 2] * (i ? 1 : 1.4), 3.1);
      for (let i = 0; i < Q.beats * 2 && kind === "beat"; i++)
        add(buf.tick, (i % 2 ? i - 1 + 2 * Q.swing : i) * e, i % 2 ? (waltz ? 0.25 : 0.55) : 0.9);
      if (waltz && kind === "beat") add(buf.wood, 0, 0.6, 0.6);
      for (const i of kind !== "beat" ? [] : waltz ? [2, 4] : [2, 6]) add(buf.snap, i * e, Q.clock ? 0.5 : waltz ? 0.55 : 1);
      if (Q.clock && kind === "beat") for (let i = 0; i < 4; i++) add(buf.wood, 2 * i * e, i % 2 ? 0.3 : 0.38, i % 2 ? 0.8 : 1.2);
      const b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: SR });
      b.copyToChannel(d, 0);
      return b;
    }
    let ends = [];
    function stopAll(at, fade = 0.1) {
      for (const p of [...ALL, "beat", ...DRUMS]) {
        V[p].tape?.stop(at, fade);
        V[p].tape = null;
        V[p].key = "";
      }
      for (const s of ends) s.stop(at, 0.1);
      ends = [];
    }
    // 時刻 at に、曲のどこを歌っているか(秒)
    const place = at => {
      const t = Math.max(0, at - t0);
      return t < Q.length ? t : Q.loopStart + ((t - Q.loopStart) % (Q.length - Q.loopStart));
    };
    // 席 p に流す声の名前
    const songOn = (p, s = side) =>
      p === "box"
        ? box
          ? boxKey(no, s)
          : ""
        : (who[p[0]] || extra[p]) && tune(p)
          ? songKey(no, tune(p) + (s ? "*" : ""), who[p[0]] || extra[p])
          : "";
    // 昼(0)か夜(1)のほうを歌う。流れている声が、みんなそろってから移る
    function turn(to) {
      wish = Q.night ? to : 0;
      fill();
    }
    // どの席にも、歌ってほしい子の声が流れているようにする。声がまだなら、前の子の声のまま、できるのを待つ
    function fill(fade = 0.12) {
      if (!ctx || !playing || finale) return;
      if (side !== wish) {
        const on = ALL.filter(p => V[p].tape); // 今、声の流れている席。まだなければ、前の4人
        if ((on.length ? on : MAIN).every(p => buf[songOn(p, wish)])) breathe((side = wish) ? "night" : "");
      }
      const at = Math.max(ctx.currentTime + 0.02, begin);
      for (const p of ALL) {
        const v = V[p],
          k = songOn(p);
        if (v.key === k || (k && !buf[k])) continue;
        v.tape?.stop(at, fade);
        v.tape = k ? tape(buf[k], v.lp, at, { loop: true, from: Q.loopStart, to: Q.length, offset: place(at), fade }) : null;
        v.key = k;
      }
    }
    // 席 p の、大きさ k・こもり具合 f・左右 pan・ひびき send を決める。tc は、変わる速さ
    function level(p, k, { f = 16000, pan = PAN[p[0]], send = ROOM, tc } = {}) {
      const v = V[p],
        t = ctx.currentTime,
        was = v.want;
      if (Math.abs(k - was) <= 0.004 && f === v.f) return;
      const c = tc ?? (k < was ? 0.02 : 0.07);
      v.want = k;
      v.f = f;
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setTargetAtTime(k, t, c);
      v.lp.frequency.setTargetAtTime(f, t, c);
      v.send.gain.setTargetAtTime(send, t, 0.05);
      if (v.pan.pan) v.pan.pan.setTargetAtTime(pan, t, 0.08);
      if (was > 0 !== k > 0) crowd();
    }
    function tap(k, tc = 0.08, q = V.beat) {
      if (q.want === k) return;
      q.want = k;
      q.gain.gain.cancelScheduledValues(ctx.currentTime);
      q.gain.gain.setTargetAtTime(k, ctx.currentTime, tc);
    }
    // 曲の盛り上げ。k は、面を進んだ割合(0〜1)、on は、歌えるか。
    // 遠くの声は、1人ずつ加わって、進むほど近くなる。足ぶみ、手びょうし、鈴も、順に重なる
    function swell(k, on) {
      k = Math.round(k * 40) / 40;
      const L = [..."tsabxy"].filter(p => extra[p]),
        near = L.length > 2 ? 1 : 1.5, // 2人だけのときは、1人ずつを大きめに
        up = (a, b) => Math.max(0, Math.min(1, (k - a) / (b - a)));
      L.forEach((p, i) => {
        const a = 0.18 + (0.6 * i) / L.length;
        level(p, on ? LEVEL[p] * near * up(a, a + 0.1) * (0.45 + 0.4 * k) : 0, {
          f: 2200 + 11000 * k * k,
          send: 0.9 - 0.45 * k,
          tc: on ? 0.4 : 0.05,
        });
      });
      const m = !on || !(rise & 2) ? 0 : side ? 0.45 : 1; // 夜は、小さく
      [up(0.18, 0.36), up(0.42, 0.6), up(0.68, 0.86)].forEach((v, i) => tap([0.62, 0.9, 1.7][i] * v * m, on ? 0.3 : 0.05, V[DRUMS[i]]));
    }
    // 人数がふえると、合唱はすこしずつ大きくなる。そのままたすと音がわれるので、全体はすこし下げる
    const crowd = () =>
      music.gain.setTargetAtTime(0.62 / Math.sqrt(1 + 0.05 * MORE.filter(p => V[p].want > 0).length), ctx.currentTime, 0.3);
    // 音をすいこむ雪の中では、曲もひびきも、雪のむこうから聞こえるように、こもる。夜の湖では、少しやわらかく、遠くまでひびく
    let around = "";
    function breathe(k) {
      if (k === around) return;
      const t = ctx.currentTime;
      around = k;
      air.frequency.setTargetAtTime(AIR[k][0], t, k === "snow" ? 0.25 : 0.12);
      wet.gain.setTargetAtTime(AIR[k][1], t, 0.2);
    }
    // offset 秒のところから曲を流す
    function start(offset = 0) {
      if (!ctx) return;
      breathe(side ? "night" : "");
      stopAll(ctx.currentTime);
      finale = 0;
      hushed = false;
      begin = ctx.currentTime + 0.1;
      t0 = begin - offset;
      playing = true;
      for (const p of [...MORE, ...SOLO, "box"]) level(p, 0);
      for (const p of MAIN) V[p].want = -1; // 次に大きさを決めるとき、かならず動くように
      fill(0);
      const beat = (buf[no + "-beat"] ||= beatBuffer());
      V.beat.tape = tape(beat, V.beat.gain, begin, { loop: true, offset: offset % beat.duration });
      tap(0.5, 0.05);
      for (const q of rise & 2 && !only ? DRUMS : []) {
        const b = (buf[`${no}-${q}`] ||= beatBuffer(q));
        V[q].tape = tape(b, V[q].gain, begin, { loop: true, offset: offset % b.duration });
      }
    }
    function stop() {
      if (!ctx || !playing) return;
      stopAll(ctx.currentTime);
      for (const p of ALL) level(p, 0, { tc: 0.04 });
      for (const q of ["beat", ...DRUMS]) tap(0, 0.04, V[q]);
      playing = false;
      finale = 0;
    }
    // タイトルの曲を、offset 秒のところから。先に入る子の声だけが鳴り、休みのあとで次の子が加わる
    function chorus(offset = 0) {
      if (!ctx) return;
      start(offset);
      hushed = true;
      for (const p of MAIN) level(p, LEVEL[p], { tc: 0.01 });
      // 指鳴らしは、2人目が入るところから
      const q = V.beat.gain.gain;
      q.cancelScheduledValues(ctx.currentTime);
      q.setTargetAtTime(0, ctx.currentTime, 0.01);
      q.setTargetAtTime(0.5, Math.max(begin, t0 + Q.enter.T * Q.bar), 0.05);
    }
    // 曲を offset 秒のところから。席 p の声は、曲の時刻 at[p] から、指鳴らしは beat から加わる(音の時計で決めておくので、画面が遅れてもずれない)
    function gather(offset, at, beat) {
      if (!ctx) return;
      start(offset);
      hushed = true;
      const from = (q, k, t) => {
        q.cancelScheduledValues(ctx.currentTime);
        q.setTargetAtTime(0, ctx.currentTime, 0.01);
        q.setTargetAtTime(k, Math.max(begin, t0 + t), 0.008);
      };
      for (const p in at) {
        level(p, LEVEL[p], { tc: 0.01 });
        from(V[p].gain.gain, LEVEL[p], at[p] - 0.02);
        V[p].want = -1; // とちゅうでやめて、次に大きさを決めるとき、かならず動くように
      }
      from(V.beat.gain.gain, 0.5, beat - 0.02);
      V.beat.want = -1;
    }
    // 席 p の子が、今歌っているところから加わる。声ができていなければ false
    function join(p) {
      if (!ctx) return true;
      if (!playing || V[p].key !== songKey(no, p, who[p])) return false;
      level(p, LEVEL[p], { tc: 0.3 });
      return true;
    }
    // 聴くだけのときの、席ごとの大きさ(1 がふつう)。beat は、指鳴らし、box は、オルゴール。声の少ないときは、すこし大きめに(even なら、そのまま)
    function mix(m, tc = 0.06, even) {
      if (!ctx || !playing) return;
      hushed = true;
      const sum = L => Math.sqrt(L.reduce((a, p) => a + (LEVEL[p] * Math.min(1, m[p])) ** 2, 0)),
        few = even ? 1 : Math.min(1.7, Math.max(1, sum(SEATS.filter(p => m[p] > 0)) ? 1.5 / sum(SEATS) : 1));
      for (const p of SEATS) level(p, LEVEL[p] * m[p] * few, { tc });
      level("box", 1.4 * (m.box || 0), { pan: 0, send: 0.55, tc });
      snaps = 0.5 * m.beat;
      tap(snaps * snapsAt(), tc);
    }
    // 曲で決まっている、小節ごとの、指鳴らしの大きさ(エンディングの曲だけ)
    const snapsAt = () => (Q.taps ? Q.taps[Math.max(0, Math.min(Q.taps.length - 1, Math.floor(now() / Q.bar)))] : 1);
    // 聴くだけのとき、毎コマ呼ぶ。指鳴らしの大きさを曲に合わせる
    function tend() {
      if (!ctx || !playing || finale || !Q.taps) return;
      tap(snaps * snapsAt(), 0.08);
    }
    // 音が耳にとどくまでの遅れ(秒)
    const late = () => Math.min(0.25, ctx.outputLatency || ctx.baseLatency || 0);
    // 曲の中の今の時刻(秒)。画面は少し遅れて聞こえる分をひいた時刻に合わせる
    function now(seen = false) {
      if (!ctx || !playing) return 0;
      const at = ctx.currentTime - (seen ? late() : 0);
      return finale ? at - t0 : at < t0 ? at - t0 : place(at);
    }
    const beat = () => {
      if (!ctx || !playing) return (performance.now() / 1000) * 1.2;
      return ((ctx.currentTime - t0) * (finale ? Q.finale.bpm : Q.bpm)) / 60;
    };
    // 今、耳に聞こえているのは、はじめから数えて何拍目か(曲がひとまわりしても、もどらない)。鳴っていなければ null
    const heard = () => (!ctx || !playing || finale || ctx.state !== "running" ? null : ((ctx.currentTime - late() - t0) * Q.bpm) / 60);

    // その席で、歌ってほしい子の声が、もう流れているか
    const has = q => !!V[q]?.tape && (q === "box" || !!tune(q)) && V[q].key === songOn(q);
    // ---- 毎コマ、合唱隊の様子を声の大きさにうつす ----
    function follow(S) {
      if (!ctx || !playing || finale || hushed) return;
      const over = S.phase === "over",
        top = Object.keys(S.seats).find(p => S.seats[p] === S.order[0]);
      if (Q.hall) return castle(S, over);
      if (Q.night) turn(over ? side : S.L.side(S.y));
      breathe(S.mute && !over ? "snow" : side ? "night" : "");
      // 先頭の子が、主旋律を引きつぐ。その声がまだできていなければ、うしろの声のまま待つ
      lead = !over && has(top + "+") ? top : null;
      for (const p of MAIN) level(p + "+", p === lead ? SING[p] : 0);
      for (const p of SEATS) {
        const id = S.seats[p],
          c = S.ch[id];
        if (extra[p]) continue; // 遠くの声は、swell で決める
        if (p === lead) {
          level(p, 0);
          continue;
        }
        if (over || !(c || S.friends.includes(id)))
          level(p, 0); // 道の先で待っている子は、まだ歌わない
        else if (c?.state === "bubble") {
          const dx = c.x - S.x,
            near = Math.max(0, 1 - Math.hypot(dx, c.y - S.y) / 6);
          level(p, c.t < 40 ? 0 : MUFFLED * (0.35 + near) * LEVEL[p], { f: 420 + near * 500, pan: cl(dx * 0.3) * 0.9, send: 0.9 });
        } else level(p, S.order[0] === id ? LEAD * Math.max(LEVEL[p], LEVEL[c.part] * 0.8) : LEVEL[p]);
      }
      tap(over ? 0 : (side ? 0.22 : 0.5) + 0.03 * S.friends.length); // 夜は、指鳴らしも小さく
      if (rise && !S.L.stage.meets) swell(Math.max(0, Math.min(1, (S.x - S.L.start.x) / (S.L.goal.x - S.L.start.x))), !over);
    }
    // 音のない城。いま、いっしょにいる子だけが歌う。窓の広間では、みんなの声が消えて、窓に入った子から、タイトルの歌になる
    function castle(S, over) {
      const hall = S.x > S.L.hall,
        ring = S.posts.filter(q => q.on).map(q => q.id),
        full = ring.length === S.posts.length;
      turn(over ? side : +hall);
      breathe(hall ? "hall" : "");
      const at = p => S.seats[p],
        sings = p =>
          !over &&
          (hall
            ? side === 1 && (ring.includes(at(p)) || (full && at(p) === S.order[0]))
            : !side && (S.ch[at(p)] || S.friends.includes(at(p)))),
        on = SEATS.filter(p => sings(p) && S.ch[at(p)]?.state !== "bubble"),
        few = Math.min(1.7, Math.max(1, 1.5 / Math.hypot(0.01, ...on.map(p => LEVEL[p])))), // 人数の少ないうちは、1人ずつを大きめに
        front = 1 + (LEAD - 1) * Math.min(1, (on.length - 1) / 3);
      for (const p of SEATS) {
        const c = S.ch[at(p)];
        if (!sings(p)) level(p, 0, { tc: hall ? 0.3 : 0.05 });
        else if (c?.state === "bubble") {
          const dx = c.x - S.x,
            near = Math.max(0, 1 - Math.hypot(dx, c.y - S.y) / 6);
          level(p, c.t < 40 ? 0 : MUFFLED * (0.35 + near) * LEVEL[p] * few, { f: 420 + near * 500, pan: cl(dx * 0.3) * 0.9, send: 0.9 });
        } else
          level(p, (at(p) === S.order[0] ? front * Math.max(LEVEL[p], LEVEL[c.part] * 0.8) : LEVEL[p]) * few, {
            tc: hall ? 0.25 : undefined,
          });
      }
      // 指鳴らしも、はじめは聞こえない。仲間がふえるごとに、はっきりしてくる
      tap(over ? 0 : hall ? 0.05 * ring.length : Math.min(0.5, 0.1 * (S.crew.length - 1)));
    }
    // 結びの声。代わったばかりで、まだできていなければ、同じ席の、前の子の声で
    const endOf = p =>
      buf[endKey(no, p, who[p])] ||
      buf[
        Object.keys(buf)
          .filter(k => k.startsWith(`${no}-end-${p}-`))
          .sort((a, b) => jobs.get(b).used - jobs.get(a).used)[0]
      ];
    let soft = 1;
    function sound(p, at, offset = 0) {
      const b = endOf(p),
        part = Q.finale.guests?.[p] || p; // 助けた2人は、まん中から
      if (!b) return;
      const q = node(ctx.createGain(), { gain: LEVEL[part] * 1.05 * (p === "S" ? 1 : soft) }),
        pn = ctx.createStereoPanner ? node(ctx.createStereoPanner(), { pan: PAN[p] ?? 0 }) : ctx.createGain(),
        s = node(ctx.createGain(), { gain: 0.5 });
      q.connect(pn);
      pn.connect(music);
      pn.connect(s);
      s.connect(bus.music.wet);
      ends.push(tape(b, q, at, { offset, fade: offset && 0.4 }));
    }
    // ゴール: 次の拍で結びの曲に切りかえる。parts は、歌う席(はぐれたままの子は、入っていない)
    function end(parts) {
      if (!ctx) return;
      const bt = 60 / Q.bpm,
        at = t0 + Math.ceil((ctx.currentTime - t0 + 0.08) / bt) * bt;
      lead = null;
      side = wish = 0;
      breathe("");
      for (const p of [...ALL, "beat", ...DRUMS]) {
        const q = V[p].gain.gain;
        q.cancelScheduledValues(at - 0.02);
        q.setTargetAtTime(0, at - 0.02, 0.03);
        V[p].want = 0;
      }
      stopAll(at, 0.3);
      soft = parts.length > 6 ? 0.8 : 1;
      music.gain.setTargetAtTime(0.62, at, 0.05);
      for (const p of parts) sound(p, at);
      finale = at;
      t0 = at;
      return at;
    }
    // はぐれていた子が、結びのとちゅうでもどってきて、いっしょに歌う
    function rejoin(p) {
      if (ctx && finale && ctx.currentTime > finale) sound(p, ctx.currentTime + 0.05, ctx.currentTime + 0.05 - finale);
    }
    // 静かな繰り返し。parts は、歌う席。前奏のところに聴かせどころのある曲(head)は、曲の頭から
    function quiet(parts = MAIN) {
      if (!ctx) return;
      start(Q.head ? 0 : Q.loopStart);
      hushed = true;
      lead = parts.find(p => has(p + "+")) || null;
      for (const p of parts) if (V[p]) level(p === lead ? p + "+" : p, LEVEL[p] * 0.5, { f: 9000, tc: 0.6 });
      tap(0.2, 0.6);
    }

    // ---- 効果音。高さは、そのとき鳴っている和音に合わせる ----
    // later は、いまから何秒あとの和音か
    const tones = (later = 0) => g.SONG.chordTones(finale ? Q.home : Q.chordAt(now() + later, side));
    const snapTo = (m, later) => {
      const T = tones(later);
      let best = m,
        d = 99;
      for (let k = -4; k <= 4; k++)
        if (T.includes((((m + k) % 12) + 12) % 12) && Math.abs(k) < d) {
          d = Math.abs(k);
          best = m + k;
        }
      return best;
    };
    let away = null; // こだまの音を鳴らしている間: { gain 小さくする割合, wet ひびき, pan 左右 }
    function play(id, { gain = 1, rate = 1, pan = 0, wet = 0, at = 0 } = {}) {
      if (!ctx || !buf[id]) return;
      if (away) {
        gain *= away.gain;
        wet = Math.max(wet, away.wet);
        pan = away.pan;
      }
      const q = node(ctx.createGain(), { gain }),
        s = source(buf[id], q, ctx.currentTime + at, { rate });
      let e = q;
      if (pan && ctx.createStereoPanner) {
        e = node(ctx.createStereoPanner(), { pan: Math.max(-1, Math.min(1, pan)) });
        q.connect(e);
      }
      e.connect(sfx);
      if (wet) {
        const w = node(ctx.createGain(), { gain: wet });
        e.connect(w);
        w.connect(bus.fx.wet);
      }
      return s;
    }
    // 曲を、少しの間だけ k 倍に引っこめる。t 秒くらいで、もとへもどる
    function dip(k, t) {
      if (!ctx) return;
      const g = hollow.gain,
        now = ctx.currentTime;
      g.cancelScheduledValues(now);
      g.setTargetAtTime(k, now, 0.02);
      g.setTargetAtTime(1, now + 0.25, t / 2);
    }
    // 今の和音の音で、低いほうから k 番目(from から数える)の高さを鳴らすための速さ。base は、もとの音の高さ
    const climb = (k, from, base) => {
      const T = tones(),
        L = [];
      for (let m = from; m < from + 25; m++) if (T.includes(m % 12)) L.push(m);
      return Math.pow(2, (L[Math.min(k, L.length - 1)] - base) / 12);
    };
    let lastFound = -9,
      glassN = 0,
      panes = 0; // 今くずれている橋で、何まい落ちたか
    const cry = (id, kind, o = {}) => play(cryKey(id, kind), { ...o, rate: Math.pow(2, (snapTo(KEY[id] + (o.up || 0)) - KEY[id]) / 12) });
    // 声部ごとの、鈴や鐘の高さ。鳴らすときは、いまの和音の、いちばん近い音に合わせる
    const HIGH = { B: 60, T: 67, A: 74, S: 79 },
      toll = (m, later) => Math.pow(2, (snapTo(m, later) - 72) / 12),
      // (e.x, e.y) で鳴る音の、大きさと左右。遠いほど小さい。r マスはなれると、聞こえない
      from = (e, S, r = 24) => ({ k: Math.max(0, 1 - Math.hypot(e.x - S.x, (e.y - S.y) * 0.7) / r), pan: cl((e.x - S.x) / 12) });
    // 水面をくぐる音の、ほかの案(試作)。dips は、えらんでいる番号(0 は、今の音)
    let dips = 0,
      lap = 0, // つづけてくぐった回数
      lapAt = -9;
    const DIPS = [
      null,
      // ぽちゃん
      e => play("plop", { gain: e.big ? 1.5 : 1.2, wet: 0.35, rate: climb(e.side ? 0 : 2, 65, 69) }),
      // どぷん。あとから、泡が2つ
      e => {
        play("gulp", { gain: e.big ? 1.2 : 0.9, wet: 0.2, rate: e.side ? 0.9 : 1.05 });
        for (const [at, rate] of [[0.2, 0.75], [0.31, 1]]) play("bubble", { gain: 0.22, wet: 0.3, at, rate }); // prettier-ignore
      },
      // ハープ。水の音はほとんどなくて、曲の和音をはじく。つづけてくぐると、1段ずつ高くなる
      e => {
        const now = ctx.currentTime;
        lap = now - lapAt < 1.8 ? (lap + 1) % 5 : 0;
        lapAt = now;
        play("skip", { gain: 0.5, rate: 0.7, wet: 0.2 });
        for (let i = 0; i < 3; i++)
          play("glass", { gain: 1 - i * 0.15, wet: 0.6, at: i * 0.07, rate: climb(lap + (e.side ? 2 - i : i), 67, 84) });
      },
      // 水切り。ぴしゃっと軽く、しずくが1つ
      e => {
        play("skip", { gain: e.big ? 2.4 : 2, rate: e.side ? 0.85 : 1, wet: 0.2 });
        play("drop", { gain: 0.7, wet: 0.5, at: 0.05, rate: climb(e.side ? 1 : 3, 69, 81) });
      },
    ];
    const SOUND = {
      jump: e => cry(e.id, "hop", { gain: 0.34, wet: 0.1 }),
      land: e => play("thud", { gain: e.id === "black" ? 0.3 : 0.07, rate: e.id === "black" ? 1.2 : 2 }),
      star: () => {
        cry("silver", "call", { gain: 0.5, wet: 0.4 }); // 一番星の、最初の一声
        play("shine", { gain: 0.7, wet: 0.4, rate: Math.pow(2, (snapTo(67) - 67) / 12) });
        play("dash", { gain: 0.5 });
      },
      // グリーン: 首飾りの玉を1つ差し出す
      trade: () => {
        play("glass", { gain: 0.6, wet: 0.3, rate: climb(0, 67, 84) });
        play("glass", { gain: 0.4, wet: 0.3, rate: climb(2, 67, 84), at: 0.06 });
        cry("green", "hop", { gain: 0.5, wet: 0.3 });
      },
      // ブルー: 種をまく → 花がのびる。土でないところでは、はじかれる
      plant: () => {
        play("bubble", { gain: 0.6, rate: 0.8 });
        cry("blue", "hop", { gain: 0.45, wet: 0.2 });
      },
      bloom: () => play("bloom", { gain: 0.85, wet: 0.25, rate: Math.pow(2, (snapTo(67) - 67) / 12) }),
      dud: () => play("tick", { gain: 1.5, rate: 0.45 }),
      wilt: () => play("creak", { gain: 0.35, rate: 1.4 }),
      // ピンク: 見わたす → 見つかる
      look: () => {
        play("shine", { gain: 0.35, wet: 0.5, rate: Math.pow(2, (snapTo(74) - 67) / 12) });
        cry("pink", "hop", { gain: 0.4, wet: 0.3 });
      },
      found: () => {
        if (!ctx || ctx.currentTime - lastFound < 0.05) return; // 続けて見つかったときは、音を間引く
        glassN = ctx.currentTime - lastFound < 0.6 ? glassN + 1 : 0;
        lastFound = ctx.currentTime;
        play("glass", { gain: 0.6, wet: 0.35, rate: climb(glassN % 7, 72, 84) });
      },
      glint: () => play("shine", { gain: 0.55, wet: 0.5, rate: Math.pow(2, (snapTo(79) - 67) / 12) }),
      treasure: () => {
        play("bell", { gain: 0.5, wet: 0.5, rate: Math.pow(2, (snapTo(79) - 72) / 12) });
        for (let i = 0; i < 5; i++) gem(0.5, 0.08 + i * 0.07, i * 2);
      },
      // イエロー: 手がのびる → 雑音がしずまる
      reach: () => {
        play("slide", { gain: 0.7, wet: 0.25 });
        cry("yellow", "hop", { gain: 0.35, wet: 0.3 });
      },
      hush: () => {
        play("hush", { gain: 0.9, wet: 0.3 });
        cry("yellow", "peek", { gain: 0.35, wet: 0.4, up: -5 });
      },
      // ネイビー: 拍に合っているほど続き、続くほど高くひびく
      flap: e => {
        play("wing", { gain: 1.1, rate: 1 + Math.min(e.n, 10) * 0.03 });
        play("glass", { gain: 0.34, wet: 0.3, rate: climb(e.n - 1, 67, 84) });
        if (e.n % 2) cry("navy", "hop", { gain: 0.3, wet: 0.2 });
      },
      miss: () => {
        play("wing", { gain: 0.9, rate: 0.7 });
        play("creak", { gain: 0.6, rate: 0.7 });
      },
      // 時計の街: 足場の入れかわり・にらむブラウン・ホワイトの守り
      tick: e => {
        if (e.n % 4 === 0) play("wood", { gain: 0.85, wet: 0.35, rate: e.n ? 0.75 : 1.35 });
      },
      glare: (e, S) => {
        const d = S ? Math.abs(e.x - S.x) : 0;
        cry("brown", "hum", { gain: 0.7 * Math.max(0.15, 1 - d / 22), wet: 0.35, pan: S ? (e.x - S.x) / 16 : 0 });
      },
      ward: e => {
        play("shine", { gain: 0.6, wet: 0.45, rate: Math.pow(2, (snapTo(72) - 67) / 12) });
        play("glass", { gain: 0.6, wet: 0.4, rate: climb(e.n + 1, 72, 84) });
      },
      guard: () => {
        play("glass", { gain: 1, wet: 0.5, rate: climb(0, 72, 84) });
        play("bubble", { gain: 0.9, rate: 0.8 });
        play("shine", { gain: 0.5, wet: 0.5, rate: Math.pow(2, (snapTo(64) - 67) / 12) });
      },
      // ホワイト: 明かりをともす。まだともせないときは、小さな音だけ。いばらは、花にかわる
      kindle: e => {
        play("shine", { gain: 0.5, wet: 0.5, rate: Math.pow(2, (snapTo(69 + e.n * 3) - 67) / 12) });
        play("glass", { gain: 0.6, wet: 0.4, rate: climb(e.n + 1, 72, 84) });
        cry("white", "hop", { gain: 0.4, wet: 0.4 });
      },
      wait: () => play("tick", { gain: 1.2, rate: 0.7 }),
      full: () => play("tick", { gain: 1.2, rate: 0.7 }),
      flower: () => {
        play("bloom", { gain: 0.9, wet: 0.4, rate: Math.pow(2, (snapTo(72) - 67) / 12) });
        for (let i = 0; i < 4; i++) gem(0.35, 0.1 + i * 0.06, i * 2);
      },
      prick: () => {
        play("crack", { gain: 0.9, rate: 1.7 });
        play("zap", { gain: 0.6, rate: 1.4 });
      },
      // ブラウン: 低い声とともに、雑音が石になる。力がたまるほど、低く長くひびく
      scowl: e => {
        play("thud", { gain: 1, rate: 0.7, wet: 0.5 });
        play("crack", { gain: 0.5, rate: 0.5, at: 0.04 });
        cry("brown", "hum", { gain: 0.8, wet: 0.5, up: -2 * (e.n || 0) });
      },
      might: e => {
        cry("brown", "hum", { gain: 0.3 + 0.1 * e.n, wet: 0.3, up: 3 * e.n });
        play("glass", { gain: 0.3, wet: 0.3, rate: climb(e.n, 60, 84) });
      },
      melt: e => play("creak", { gain: 0.5, rate: 1.2 }),
      // ガラスの街: 三拍子の「1・2・3」。1小節ごとに、字が変わる
      count: e => play("glass", { gain: e.n ? 0.26 : 0.42, wet: 0.3, rate: climb([0, 2, 3][e.n], 67, 84) }),
      // 同じ字の子だけがのれるガラス。のると、その声の高さで鳴る
      chink: e => play("glass", { gain: 0.42, wet: 0.35, rate: climb(0, HIGH[e.part], 84) }),
      // ちがう字の雑音は、かたい音ではね返す
      clang: () => {
        play("wood", { gain: 1, rate: 0.62 });
        play("bell", { gain: 0.16, rate: 0.55 });
      },
      // 橋にひびが入る → はしから、順に高い音から低い音へと落ちていく
      shatter: () => {
        play("crack", { gain: 1, rate: 1.5, wet: 0.2 });
        play("glass", { gain: 0.7, rate: 0.8, wet: 0.3 });
        panes = 0;
      },
      fallpane: (e, S) => {
        const k = Math.max(0, 1 - Math.hypot(e.x - S.x, e.y - S.y) / 24);
        play("glass", { gain: 0.4 * k, wet: 0.3, pan: cl((e.x - S.x) / 12), rate: climb(Math.max(0, 9 - (panes++ >> 1)), 55, 84) });
      },
      // オルガンの風: ふきはじめに、今の和音で鳴る。遠いほど小さい
      blow: (e, S) => {
        const k = Math.max(0, 1 - Math.hypot(e.x - S.x, (e.y - S.y) * 0.7) / 15) * 0.3,
          pan = cl((e.x - S.x) / 12);
        if (k < 0.02) return;
        for (let i = 0; i < 3; i++) play("organ", { gain: k * (1 - i * 0.15), wet: 0.4, pan, rate: climb(i, e.late ? 57 : 52, 60) });
        play("gust", { gain: k * 1.6, pan, wet: 0.1 });
      },
      ride: () => play("gust", { gain: 0.7, wet: 0.2, rate: 1.25 }),
      // 四つの鈴: 曲のはじまりと同じ、ド・ソ・ミ・ドの順につみ上がる
      chime: e => {
        const m = { B: 60, T: 67, A: 76, S: 84 }[e.part];
        dip(0.7, 0.6); // 合唱にうもれないように
        play("bell", { gain: 1.2, wet: 0.6, rate: Math.pow(2, (m - 72) / 12) });
        play("glass", { gain: 0.5, wet: 0.5, rate: Math.pow(2, ((m < 72 ? m + 24 : m + 12) - 84) / 12) }); // 高くすんだ、鳴りはじめ
        cry(e.id, "call", { gain: 0.4, wet: 0.5 });
      },
      clunk: () => {
        play("wood", { gain: 1.6, rate: 0.5 });
        play("bell", { gain: 0.2, rate: 0.47 });
      },
      hushed: () => play("glass", { gain: 0.9, rate: 0.5, wet: 0.5 }),
      // 歌い返し: 大きな雑音は、にごった音で歌う。歌い返すと、同じ高さで、すんだ鐘とその子の声
      call: e => {
        const m = HIGH[e.part];
        if (e.side) play("drop", { gain: 0.5, wet: 0.8, rate: climb(0, m, 81) }); // 夜の湖の字は、しずくの音とともに
        play("zap", { gain: 0.5, rate: { S: 1.5, A: 1.15, T: 0.85, B: 0.6 }[e.part], wet: 0.3 });
        for (const [k, gain] of [[0.985, 0.34], [1.02, 0.26]]) play("bell", { gain, wet: 0.4, rate: toll(m) * k }); // prettier-ignore
      },
      answer: (e, S) => {
        play("bell", { gain: 0.62, wet: 0.6, rate: toll(HIGH[e.part]) });
        play("glass", { gain: 0.3, wet: 0.4, rate: climb(0, HIGH[e.part], 90) });
        cry(e.id, "call", { gain: 0.4, wet: 0.5 });
        if (e.with) play("bell", { gain: 0.4, wet: 0.7, rate: toll(HIGH[e.with]) }); // 重なった
      },
      // 輪唱: 歌った字が、4拍あとに、谷から返ってくる
      ring: e => {
        play("bell", { gain: 0.46, wet: 0.9, rate: toll(HIGH[e.part]) });
        play("glass", { gain: 0.3, wet: 0.9, rate: toll(HIGH[e.part]) / 1.5 });
        play("glass", { gain: 0.16, wet: 0.9, at: 0.22, rate: toll(HIGH[e.part]) / 1.5 });
      },
      fade: () => {
        for (let i = 0; i < 3; i++) play("glass", { gain: 0.3 - i * 0.07, wet: 0.6, at: i * 0.12, rate: climb(2 - i, 55, 76) });
      },
      early: () => {
        for (const [i, r] of [0.8, 0.66].entries()) play("crack", { gain: 0.45, rate: r, at: i * 0.08 });
      },
      // 音をすいこむ雪
      still: () => play("hush", { gain: 0.7, rate: 0.7 }),
      clear: () => {
        play("gust", { gain: 0.5, rate: 1.4, wet: 0.2 });
        play("glass", { gain: 0.3, wet: 0.5, rate: climb(2, 72, 84) });
      },
      mute: () => play("hush", { gain: 0.8, rate: 1.5 }),
      wrong: () => {
        play("wood", { gain: 1.1, rate: 0.5 });
        for (let i = 0; i < 3; i++) play("zap", { gain: 0.4, rate: 0.62 - i * 0.07, at: 0.08 + i * 0.11, wet: 0.2 });
      },
      echo: e => {
        const last = e.n === e.of;
        for (let i = 0; i < (last ? 12 : 5); i++) play("glass", { gain: 0.45, wet: 0.6, at: 0.12 + i * 0.08, rate: climb(i, 60, 88) });
        play("shine", { gain: 0.6, wet: 0.5, at: 0.1, rate: Math.pow(2, (snapTo(67) - 67) / 12) });
        if (last) for (let i = 0; i < 4; i++) play("bell", { gain: 0.5, wet: 0.7, at: 0.2 + i * 0.15, rate: toll(HIGH["BTAS"[i]]) });
      },
      // こだまの谷: こだまの技は、同じ音が、小さく、遠くからひびく
      again: (e, S) => {
        const { k, pan } = from(e, S, 30);
        away = { gain: 0.5 * Math.max(0.2, k), wet: 0.8, pan };
        SOUND[e.e.k]?.(e.e, S);
        away = null;
      },
      onback: () => {
        play("bubble", { gain: 0.5, rate: 1.4, wet: 0.2 });
        play("glass", { gain: 0.4, wet: 0.4, rate: climb(1, 72, 84) });
      },
      // 床のボタン: 先頭の子がふむと低い音、こだまがふむと、それに答える高い音
      press: (e, S) => {
        const { k, pan } = from(e, S);
        play("wood", { gain: 0.8 * k, rate: 1.3, pan });
        play("glass", { gain: 0.6 * k, wet: 0.4, pan, rate: climb(e.by === "echo" ? 2 : 0, 67, 84) });
      },
      slide: (e, S) => {
        const { k, pan } = from(e, S);
        play("slide", { gain: 0.5 * k, rate: 0.7, wet: 0.2, pan });
        for (let i = 0; i < (e.bridge ? 5 : 2); i++)
          play("glass", { gain: 0.34 * k, wet: 0.4, pan, at: 0.06 + i * 0.07, rate: climb(i, 72, 84) });
      },
      shut: (e, S) => {
        const { k, pan } = from(e, S);
        play("thud", { gain: 0.5 * k, rate: 1.1, pan });
        play("slide", { gain: 0.35 * k, rate: 0.5, pan });
      },
      // 左右の鈴。左が低く、右が高い。2つそろうと、和音になる
      twin: (e, S) => {
        const { k, pan } = from(e, S);
        play("bell", { gain: 0.66 * Math.max(0.4, k), wet: 0.6, pan, rate: toll(e.side ? 79 : 72) });
      },
      // とても硬い氷: はじめは、かたい音。ひびがふえるほど、高く、にぎやかに。こだまとかさなると、大きくひびく
      chip: e => {
        const u = e.n / g.SIM.K.hard;
        play("crack", { gain: (0.45 + 0.3 * u) * (e.both ? 1.2 : 1), rate: 1.7 - 0.4 * u, wet: 0.2 });
        if (u < 0.5) play("wood", { gain: 0.5, rate: 0.8 });
        for (let i = 0; i < 1 + Math.round(u * 3); i++)
          play("glass", { gain: 0.3, wet: 0.3, at: 0.05 + i * 0.05, rate: climb(e.n - i, 60, 84) });
        if (e.both) for (const m of [67, 74]) play("bell", { gain: 0.26, wet: 0.6, rate: toll(m) });
      },
      smash: () => {
        play("crack", { gain: 0.9, wet: 0.3 });
        play("crack", { gain: 0.7, rate: 0.65, at: 0.05 });
        play("thud", { gain: 0.6, rate: 0.7 });
        for (let i = 0; i < 9; i++) play("glass", { gain: 0.46 - i * 0.03, wet: 0.5, at: 0.06 + i * 0.055, rate: climb(9 - i, 60, 84) });
      },
      heal: (e, S) => {
        const q = S.L.ices[e.i][0];
        play("glass", { gain: 0.3 * from(q, S).k, wet: 0.5, rate: climb(0, 60, 84) });
      },
      // まねする雑音: 氷から出る → 1拍ごとの足音で、近さが分かる → はね返す
      hatch: (e, S) => {
        const { k, pan } = from(e, S);
        play("crack", { gain: 0.9 * k, rate: 1.1, wet: 0.3, pan });
        play("zap", { gain: 0.6 * k, rate: 0.55, at: 0.1, wet: 0.3, pan });
        for (let i = 0; i < 4; i++) play("glass", { gain: 0.36 * k, wet: 0.4, pan, at: 0.05 + i * 0.06, rate: climb(4 - i, 60, 84) });
      },
      stalk: (e, S) => {
        const { k, pan } = from(e, S, 22);
        if (k > 0.05) play("thud", { gain: 0.75 * k, rate: 1.7, pan });
        if (k > 0.05) play("zap", { gain: 0.16 * k, rate: e.n % 2 ? 0.5 : 0.42, pan });
      },
      repel: () => {
        play("boing", { gain: 0.5, rate: 1.3 });
        play("zap", { gain: 0.6, rate: 1.7 });
        play("bell", { gain: 0.2, rate: 1.3, wet: 0.3 });
      },
      bloom2: () => play("bloom", { gain: 0.8, wet: 0.4, rate: Math.pow(2, (snapTo(74) - 67) / 12) }),
      // 行列に、残りの子が加わる。10人そろうと、虹が鳴る
      meet: e => {
        e.ids.forEach((id, i) => cry(id, "back", { gain: 0.65, wet: 0.35, at: i * 0.16, pan: i ? 0.3 : -0.3 }));
        play("shine", { gain: 0.7, wet: 0.5, rate: Math.pow(2, (snapTo(67) - 67) / 12) });
        if (e.n < 10) return;
        for (let i = 0; i < 4; i++)
          play("bell", { gain: 0.4, wet: 0.7, at: 0.2 + i * 0.15, rate: Math.pow(2, ([60, 67, 76, 84][i] - 72) / 12) });
        for (let i = 0; i < 10; i++) play("glass", { gain: 0.4, wet: 0.6, at: 0.5 + i * 0.09, rate: climb(i, 67, 84) });
      },
      // 音のない城: 仲間が窓に入ると、窓に色がもどって、その子の高さの鐘が鳴る。そこから、その子が歌いはじめる
      post: e => {
        play("bell", { gain: 0.6, wet: 0.8, rate: toll(HIGH[e.part]) });
        cry(e.id, "back", { gain: 0.6, wet: 0.6 });
        for (let i = 0; i < 4 + e.n; i++) play("glass", { gain: 0.34, wet: 0.6, at: 0.1 + i * 0.06, rate: climb(i, 64, 84) });
      },
      lit: () => {
        play("shine", { gain: 0.6, wet: 0.5, rate: Math.pow(2, (snapTo(72) - 67) / 12) });
        play("gem", { gain: 0.4, wet: 0.4, rate: climb(2, 76, 84) });
      },
      // 静けさの波。鳴っているほうの声だけが、かすかに聞こえる。足りない声は、聞こえない
      surge: e => {
        play("hush", { gain: 0.9, rate: 0.5, wet: 0.6 });
        for (const [i, p] of [..."BTAS"].entries()) if (!e.lack.includes(p)) play("bell", { gain: 0.34, wet: 0.8, at: 0.12 + i * 0.1, rate: toll(HIGH[p]) }); // prettier-ignore
      },
      chord: () => {
        for (const [i, p] of [..."BTAS"].entries()) play("bell", { gain: 0.42, wet: 0.8, at: 0.05 + i * 0.03, rate: toll(HIGH[p]) });
        for (let i = 0; i < 6; i++) play("glass", { gain: 0.36, wet: 0.6, at: 0.1 + i * 0.05, rate: climb(i, 67, 84) });
      },
      swamp: () => {
        play("hush", { gain: 1.1, rate: 0.8, wet: 0.3 });
        play("gust", { gain: 0.8, rate: 0.7, wet: 0.2 });
      },
      slip: e => {
        play(e.fell ? "bubble" : "boing", { gain: 0.6, rate: 0.8 });
        cry(e.id, "hop", { gain: 0.5, wet: 0.3 });
      },
      // さかさまの湖: 水面をくぐると、昼は上がり、夜は下がる、しずくの音
      dive: e => {
        if (e.big) play("thud", { gain: 0.6, rate: 0.7 });
        if (dips) return DIPS[dips](e);
        play("splash", { gain: e.big ? 1.15 : 0.8, rate: e.big ? 0.75 : 1, wet: 0.3 });
        for (let i = 0; i < 4; i++)
          play("drop", { gain: 0.42 - i * 0.05, wet: 0.6, at: 0.07 + i * 0.075, rate: climb(e.side ? 5 - i : i + 1, 71, 81) });
      },
      whirl: () => {
        play("splash", { gain: 1, rate: 0.55, wet: 0.4 });
        play("gust", { gain: 0.6, rate: 0.6, wet: 0.3 });
      },
      // はすの葉: しずみきると、水門の花がひらく高さの音が、むこうから返ってくる。もどるときは、ひとしずく
      sink: (e, S) => {
        const { k, pan } = from({ ...e, y: S.L.side(S.y) ? -S.L.deep : 0 }, S);
        play("splash", { gain: 0.4 * k, rate: 1.5, wet: 0.2, pan });
        for (let i = 0; i < 3; i++) play("drop", { gain: 0.5 * k, wet: 0.5, pan, at: 0.05 + i * 0.09, rate: climb(i * 2, 69, 81) });
      },
      unsink: (e, S) => {
        const { k, pan } = from({ ...e, y: S.L.side(S.y) ? -S.L.deep : 0 }, S);
        play("drop", { gain: 0.4 * k, wet: 0.4, pan, rate: climb(0, 64, 81) });
      },
      // 水面をはねる雑音が、昼と夜をまたいだ
      plop: (e, S) => {
        const { k, pan } = from({ x: e.x, y: S.y }, S, 16);
        play("splash", { gain: 0.42 * k, rate: 1.7, wet: 0.2, pan });
        play("zap", { gain: 0.14 * k, rate: 0.7, pan });
      },
      // 大波: 立ち上がる → 2拍ごとの、とどろき(近いほど大きい) → むこう岸で、くだけて、光になる
      hunt: () => {
        play("hush", { gain: 1.1, rate: 0.45, wet: 0.6 });
        play("splash", { gain: 1.1, rate: 0.4, wet: 0.5, at: 0.1, pan: -0.5 });
        play("thud", { gain: 1, rate: 0.5, at: 0.05 });
      },
      swell: (e, S) => {
        const { k, pan } = from(e, S, 24);
        play("splash", { gain: 0.75 * k, rate: 0.42, wet: 0.3, pan });
        play("thud", { gain: 0.6 * k, rate: 0.6, pan });
      },
      broke: () => {
        play("splash", { gain: 1.2, rate: 0.5, wet: 0.6, pan: -0.3 });
        play("bell", { gain: 0.4, wet: 0.8, at: 0.25, rate: toll(HIGH.A) });
        for (let i = 0; i < 10; i++) play("glass", { gain: 0.36, wet: 0.6, at: 0.2 + i * 0.07, rate: climb(i, 64, 84) });
      },
      // はねるきのこ・おばけ・フクロウ・ねむっている雑音
      spring: e => play("boing", { gain: e.big ? 1.1 : 0.8, wet: 0.15, rate: e.big ? 0.75 : 1 }),
      peek: () => cry("yellow", "peek", { gain: 0.5, wet: 0.5 }),
      open: (e, S) => {
        if (S?.L.helps[e.i]?.by === "meet") return; // 虹の橋は、10人目が加わるときの音で
        play("thud", { gain: 0.6, rate: 0.9, wet: 0.2 });
        for (let i = 0; i < (e.bridge ? 6 : 3); i++) play("creak", { gain: 0.8, rate: 0.7 + i * 0.06, at: i * 0.13 });
      },
      hoot: () => play(cryKey("navy", "hoot"), { gain: 0.5, wet: 0.9, rate: Math.pow(2, (snapTo(64) - 64) / 12) }),
      // とげの雑音が、またわいた。遠いほど小さい
      regrow: (e, S) => {
        const k = Math.max(0, 1 - Math.hypot(e.x - S.x, e.y - S.y) / 18);
        if (k > 0.05) play("zap", { gain: 0.6 * k, rate: 0.55, wet: 0.2, pan: cl((e.x - S.x) / 12) });
      },
      wake: () => play("zap", { gain: 0.5, rate: 1.6 }),
      hover: () => play("dash", { gain: 0.5, rate: 1.7 }),
      thud: () => play("thud", { gain: 1.1, wet: 0.15 }),
      crack: () => {
        play("crack", { gain: 1.2, wet: 0.2 });
        play("crack", { gain: 0.8, rate: 0.7, at: 0.05 });
      },
      creak: () => play("creak", { gain: 0.8 }),
      fallplank: () => play("creak", { gain: 0.9, rate: 0.6 }),
      dash: () => {
        play("dash", { gain: 1.1 });
        cry("red", "call", { gain: 0.4, wet: 0.2 });
      },
      swap: e => {
        play("ui", { gain: 0.5, rate: Math.pow(2, (snapTo(KEY[e.id] + 12) - 81) / 12) });
        if (!e.from) return;
        play("bubble", { gain: 0.6, rate: 1.2 }); // 同じ声部の子と代わったときは、その子のひと声も
        cry(e.id, "hop", { gain: 0.5, wet: 0.3 });
      },
      nobody: () => play("ui", { gain: 0.6, rate: 0.42 }),
      gem: () => {
        chain = ctx && ctx.currentTime - lastGem < 0.9 ? chain + 1 : 0;
        lastGem = ctx ? ctx.currentTime : 0;
        gem(0.62);
      },
      pop: e => {
        const song = e.by === "song"; // 10人の歌で消えたときは、やわらかく
        play("pop", { gain: song ? 0.4 : 1, rate: song ? 1.3 : 1, wet: song ? 0.4 : 0 });
        gem(song ? 0.5 : 0.4, 0.06, song ? (chain = (chain + 1) % 9) : chain);
      },
      bonk: () => play("tick", { gain: 1.6, rate: 0.5 }),
      hit: () => play("zap", { gain: 1.25, wet: 0.1 }),
      fall: () => play("dash", { gain: 0.8, rate: 0.6 }),
      lost: e => {
        cry(e.id, "lost", { gain: 0.62, wet: 0.5 });
      },
      back: (e, S) => {
        play("bubble", { gain: 0.9 });
        cry(e.id, "back", { gain: 0.7, wet: 0.3 });
        if (S.phase === "goal") rejoin(SEATS.find(p => S.seats[p] === e.id));
      },
      bell: () => play("bell", { gain: 0.85, wet: 0.5, rate: Math.pow(2, (snapTo(72) - 72) / 12) }),
      spot: () => play("shine", { gain: 0.8, wet: 0.4, rate: Math.pow(2, (snapTo(67) - 67) / 12) }),
    };
    function gem(gain, at = 0, up = chain) {
      const T = tones(),
        list = [];
      for (let m = 76; m < 101; m++) if (T.includes(m % 12)) list.push(m);
      play("gem", { gain, at, wet: 0.15, rate: Math.pow(2, (list[up % list.length] - 84) / 12) });
    }
    const event = (e, S) => {
      if (ctx && SOUND[e.k]) SOUND[e.k](e, S);
    };
    // 席 p の、声の波の形
    const wave = p => {
      const v = V[p === lead ? p + "+" : p];
      if (!v) return null;
      v.an.getFloatTimeDomainData(v.wave);
      return v.wave;
    };
    return {
      want,
      listen,
      recast,
      later,
      prepare,
      unlock,
      start,
      chorus,
      gather,
      join,
      stop,
      now,
      beat,
      heard,
      follow,
      end,
      quiet,
      mix,
      tend,
      cry,
      event,
      wave,
      play,
      ready,
      progress,
      set onready(f) {
        onready = f;
      },
      set onstep(f) {
        onstep = f;
      },
      pause() {
        ctx?.suspend();
      },
      resume() {
        ctx?.resume();
      },
      get ctx() {
        return ctx;
      },
      get finale() {
        return finale;
      },
      get muted() {
        return muted;
      },
      mute(v) {
        muted = v;
        if (ctx) out.gain.setTargetAtTime(v ? 0 : MASTER, ctx.currentTime, 0.02);
      },
      // 曲(music)か効果音(fx)の音量。v は 0〜1。耳に聞こえる大きさに合わせて、2乗でかける
      volume(k, v) {
        vol[k] = v;
        if (ctx) for (const e of Object.values(bus[k])) e.gain.setTargetAtTime(v * v, ctx.currentTime, 0.03);
      },
      // 曲がはじまってからの秒数(ひとまわりしても、もどらない)。start にわたすと、同じ所からつづく
      get spot() {
        return ctx && playing && !finale ? Math.max(0, ctx.currentTime - t0) : null;
      },
      get song() {
        return Q;
      },
      get playing() {
        return playing;
      },
      get lead() {
        return lead;
      },
      has,
      tune,
      turn,
      orgel,
      // 曲の盛り上げを決める。遊んでいるとちゅうでも、曲は続けたまま
      // 水面をくぐる音の案(試作)。hear なら、その場で鳴らしてみる
      dip(n, hear) {
        dips = n;
        if (hear && ctx) SOUND.dive({ side: 0 });
      },
      swell(v) {
        rise = v;
        if (!need.length) return; // まだ、曲を決めていない
        if (ctx) for (const q of DRUMS) tap(0, 0.05, V[q]); // このあと follow が、また大きくする
        ask();
        get();
        fill();
        if (playing && !only && !finale && v & 2 && !V.stomp.tape) start(ctx.currentTime - t0);
      },
      get extra() {
        return extra;
      },
      get side() {
        return side;
      },
      get turning() {
        return side !== wish;
      },
      _: { V, buf, SOUND, jobs },
    };
  }
  g.AUDIO = { create, MAIN, MORE, SEATS, SOLO };
})(globalThis);
