/* 全体をつなぐ。1/60秒ごとに sim を進め、起きたことを view(画面)・audio(音)・ui(文字)へ渡す。
   画面の流れ: title(1人ずつ入場) → select(面と4人をえらぶ) → play ⇄ pause → result → 次の面、または select。
   juke(ジュークボックス)と、ending(エンディング)は、title・select・result から開く */
(function (g) {
  const F = 1 / 60,
    { STAGES, TITLE } = g.LEVEL,
    { TEAM, CAST } = g.SIM,
    PARTS = "SATB",
    // 面ごとの、はじめの4人。4面は、助けた子たちではじめて、はじめの4人が、あとからかけつける
    NEW_TEAM = [
      TEAM,
      ["pink", "green", "blue", "black"],
      ["red", "yellow", "silver", "navy"],
      ["white", "yellow", "blue", "brown"],
      ["red", "green", "silver", "navy"],
      ["white", "yellow", "blue", "black"],
      ["pink", "yellow", "silver", "brown"],
      ["red"], // 音のない城は、1人から
    ],
    HOME = g.SONG.TITLE, // タイトルの曲
    levels = STAGES.map((_, i) => g.LEVEL.build(i)),
    root = document.getElementById("game"),
    stage = document.getElementById("stage"),
    flash = document.getElementById("flash"),
    $ = s => root.querySelector(s);

  // ---- 記録。{ v:2, mute, vol: { music, fx } 音量(0〜1), no 最後に遊んだ面, stages: { 面: { best 秒, marks 取った印の数, finds 見つけた宝の番号, team } } } ----
  const store = {
    data: { v: 2, stages: {} },
    load() {
      try {
        const s = JSON.parse(localStorage.getItem("junin-to-neiro")) || {};
        // 試作1の記録は、1面の記録として引きつぐ
        this.data = s.v === 2 ? s : { v: 2, mute: s.mute, stages: s.time ? { 0: { best: s.time, marks: 1, finds: [] } } : {} };
      } catch (e) {}
    },
    save() {
      try {
        localStorage.setItem("junin-to-neiro", JSON.stringify(this.data));
      } catch (e) {}
    },
    of(n) {
      return (this.data.stages[n] ||= {});
    },
  };
  store.load();
  const cleared = n => store.of(n).best !== undefined,
    // 面は、1つ前の面をクリアすると開く。さいごの面をクリアすると、エンディングとその曲が開く。
    // まだ開いていない面の名前と、エンディングのことは、どの画面にも出さない。?all を付けて開くと、はじめから全部開いている(確認用)
    all = /[?&]all\b/.test(g.location.search),
    opened = n => n === "title" || (n === "end" ? opened(STAGES.length) : all || !n || cleared(n - 1) || (n < STAGES.length && cleared(n))),
    // 曲 n を聴けるか。面の曲は、その面をクリアしてから
    heard = n => n === "title" || (n === "end" ? opened(n) : all || cleared(n));
  // 面 n で、いっしょに行ける子。一度助けた子は、どの面でも。先の面から始めたときは、その前の面までに助ける子も
  const saved = id => STAGES.some((s, i) => cleared(i) && s.guests.includes(id)),
    // 10人がそろったか。ジュークボックスは、そろったら開く
    full = () => all || Object.keys(CAST).every(id => TEAM.includes(id) || saved(id)),
    free = n => Object.keys(CAST).filter(id => TEAM.includes(id) || (n > 0 && STAGES[n].free.includes(id)) || saved(id));
  const teamFor = n => {
    const t = store.of(n).team,
      ok = free(n);
    return t && !STAGES[n].castle && t.every((id, i) => CAST[id] === PARTS[i] && ok.includes(id)) ? t.slice() : NEW_TEAM[n].slice();
  };

  let mode = "title",
    no = 0,
    S = g.SIM.create({ stage: TITLE, team: TEAM }),
    view,
    acc = 0,
    last = 0,
    wanted = false, // 声ができたら、すぐ始める
    since = 0,
    songT = 0,
    level = 0,
    reached = false, // かけらを、目標の数まで集めたか
    slow = [],
    base = null,
    settled = false,
    loop = [], // 今の曲の、みんなの音符
    endNotes = null,
    show = null, // タイトルの入場。幕が上がるまでは null
    from = 0, // 幕が上がるとき、曲のどこから始めるか
    friends = []; // タイトルで、うしろの列に加わる子 { id, p 席, at 加わる時刻, on 加わったか }
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // はじめに選ばれている面: 最後に遊んだ面。クリアずみなら、その次の面
  {
    let n = Math.min(store.data.no || 0, STAGES.length - 1);
    while (!opened(n)) n--;
    no = cleared(n) && n + 1 < STAGES.length ? n + 1 : n;
  }
  // 見つけた宝。その面の宝がそろうと、その曲のオルゴールが聴ける。24こ全部で、題の字が金色になり、残りの曲のオルゴールも聴ける
  const found = n => levels[n].treasures.map((_, i) => (store.of(n).finds || []).includes(i)),
    prizes = () => STAGES.flatMap((_, n) => found(n)),
    prize = n => {
      const L = typeof n === "number" ? found(n) : prizes(),
        have = L.filter(q => q).length;
      return { ok: all || have === L.length, have, all: L.length };
    };
  const vol = Object.assign({ music: 1, fx: 1 }, store.data.vol); // 音量(0〜1)

  const audio = g.AUDIO.create(),
    ui = g.UI.create(root, {
      start,
      open: () => open(),
      home: () => home(true),
      about,
      juke: () => jukebox({ title: "title", ending: "end" }[mode] ?? no),
      ending: () => epilogue(),
      opening: () => prologue(),
      skip: () => prelude.skip(),
      replay: () => tale.replay(),
      leave: () => leave(),
      go,
      next: () => {
        choose(no + 1);
        go();
      },
      stage: n => pick(n),
      member,
      pause: () => pause(true),
      resume: () => pause(false),
      restart,
      retry,
      mute,
      resize,
      swap: p => {
        if (mode === "play") input.swap(p);
      },
      volume: (k, v) => {
        vol[k] = v;
        audio.volume(k, v);
        taste();
      },
      // つまみをはなしたとき
      volumeSet: k => {
        store.data.vol = { ...vol };
        store.save();
        if (k === "fx") audio.play("gem", { gain: 0.5, wet: 0.15 });
      },
    });
  const juke = g.JUKE.create(root, {
    audio,
    on: {
      song: () => {
        loop = scoreBoth(g.AUDIO.SEATS);
        songT = audio.now(true) - 0.01;
      },
      pick: (x, y) => view.pick(x, y),
      head: id => view.head(id),
      open: heard,
      named: opened,
      prize,
    },
  });
  // エンディング。まだ作っていない面があれば、始まる前に作る
  const tale = g.TALE.create(root, {
    audio,
    calm,
    hop: ids => view.hop(ids),
    on: {
      scene: state => {
        S = state;
        view.load(S);
      },
      warm: () => {
        const n = levels.findIndex(L => !view.stages[L.no]);
        if (n >= 0) view.warm(levels[n]);
        return n >= 0;
      },
      sing: () => {
        loop = scoreBoth(g.AUDIO.SEATS);
        songT = tale.t - 0.01;
      },
    },
  });
  // オープニング
  const prelude = g.OPENING.play(root, {
    audio,
    on: {
      scene: state => {
        S = state;
        view.load(S);
      },
      note: (p, m) => view.note(p, m),
      done: () => {
        const first = !store.data.seen;
        store.data.seen = true;
        store.save();
        if (first) open();
        else home(true);
      },
    },
  });
  const input = g.INPUT.create(root, {
    key,
    playing: () => mode === "play" && S.phase !== "over",
    canPound: () => S.order[0] === "black" && !S.ground,
  });
  const pad = g.PAD.create(root, { mode: () => mode, playing: () => mode === "play" && S.phase !== "over" });
  try {
    view = g.VIEW.create(document.getElementById("view"), S, { calm });
  } catch (e) {
    console.error(e);
    ui.broken("この端末では、3Dの画面(WebGL2)を出せませんでした。別のブラウザか端末で開いてみてください。");
    return;
  }

  // ---- 画面の大きさと画質。重い端末では、少しずつ軽くする ----
  const Q = [
    [2, 3],
    [1.5, 3],
    [1.25, 1],
    [1, 1],
    [1, 0],
    [0.75, 0],
  ]; // [画素の細かさの上限, 影のきれいさ]
  function resize() {
    if (!view) return;
    const w = stage.clientWidth,
      h = stage.clientHeight;
    if (!w || !h) return;
    // 大きな画面では、画素の数が450万をこえないようにする
    view.resize(w, h, Math.min(g.devicePixelRatio || 1, Q[level][0], Math.sqrt(4.5e6 / (w * h))), { up: ui.isTouch && w > h ? 0.08 : 0 });
    seat();
  }
  // タイトルと、面をえらぶ画面では、下の文字に重ならない高さに合唱隊を立たせる
  function seat() {
    const h = stage.clientHeight;
    if (mode === "juke") {
      const a = $("#juke .songs").getBoundingClientRect(),
        b = $("#juke .foot").getBoundingClientRect();
      if (b.height && h) view.seat((h - b.top) / h, a.bottom / h);
      return;
    }
    const f = $(mode === "select" ? "#select .foot" : "#title .foot").getBoundingClientRect(),
      names = Math.max(...[...root.querySelectorAll(mode === "select" ? ".member" : ".singer")].map(m => m.offsetHeight)) + 10;
    if (f.height && h) view.seat((h - f.top + names) / h);
  }
  function watch(dt) {
    if (settled) return;
    slow.push(dt);
    if (slow.length < 100) return;
    const m = slow.slice(20).sort((a, b) => a - b)[40];
    slow = [];
    if (m < 0.0225) {
      base = null;
      return;
    }
    if (!base || m < base.m * 0.92) base = { m, level };
    else if (level - base.level > 1) {
      level = base.level - 1;
      settled = true;
    } // 軽くしても変わらないなら、端末が30コマに抑えているだけ。元の画質にもどす
    if (level < Q.length - 1) {
      level++;
      view.quality(Q[level][1]);
      resize();
    }
  }
  {
    const o = new ResizeObserver(resize);
    for (const e of [stage, $("#title .foot"), $("#select .foot"), $("#juke .foot")]) o.observe(e);
  }

  // ---- 面と4人を決める ----
  // on: 曲は続けたまま、4人だけを代える
  function choose(n, team = teamFor(n), on = false) {
    const same = S.L.no === n;
    no = n;
    store.of(n).team = team.slice();
    store.data.no = n;
    store.save();
    S = g.SIM.create({ stage: n, team, roster: free(n) });
    S.known = new Set(store.of(n).finds); // 前に手に入れた宝(右上の王冠を、はじめから光らせる。面の中の宝は、色をかえて出す)
    if (!same) flash.classList.add("cut");
    view.load(S);
    endNotes = null;
    if (on && audio.playing) audio.recast(S.seats, nexts());
    else prepare();
    if (mode === "select") paint();
  }
  // もう選んでいる面なら、そのまま。まだ開いていない面は、えらべない
  function pick(n) {
    if (!opened(n)) ui.shut(n);
    else if (n !== no) choose(n);
  }
  const scoreOf = (parts, notes) => [...parts].flatMap(p => notes(p).map(n => ({ ...n, p }))).sort((a, b) => a.t - b.t);
  // 遊ぶときの、みんなの音符。ソロのある曲では、うしろの声と主旋律("A+" など)の両方を持っておく
  const scoreAll = Q => scoreBoth([...PARTS, ...Object.keys(Q.guests || {}), ...(Q.solo ? g.AUDIO.SOLO : [])], q => audio.tune(q));
  // 今の曲の、くり返す音符。昼と夜のある曲では、夜の音符に night の印を付けて、両方を持っておく
  const scoreBoth = (parts, tune = q => q) => {
    const Q = audio.song,
      day = scoreOf(parts, q => Q.part(tune(q)));
    return Q.night ? [...day, ...scoreOf(parts, q => Q.part(tune(q) + "*")).map(n => ({ ...n, night: 1 }))] : day;
  };
  // その子の席と、次に代わりそうな子 [席, 子] の並び(その声も、先に作っておく)
  const seatOf = id => Object.keys(S.seats).find(p => S.seats[p] === id),
    nexts = () =>
      (S.crew.length ? [] : S.team).flatMap(id => {
        const to = g.SIM.nextOf(S, id);
        return to && !S.friends.includes(to) ? [[seatOf(id), to]] : [];
      });
  // 今の面と4人の声を用意する。できたら、えらぶ画面でも小さく歌う
  function prepare() {
    audio.stop();
    const ok = audio.want(no, S.seats, nexts()),
      Q = audio.song;
    loop = scoreAll(Q);
    if (no + 1 < STAGES.length) later(no + 1); // 次の面の声も、手のあいているうちに
    if (ok) hum();
  }
  const later = n => audio.later(n, g.SIM.seatsOf(STAGES[n], teamFor(n)));
  function hum() {
    if (mode !== "select" || !audio.ctx || audio.playing) return;
    audio.quiet(S.crew.length ? ["S"] : undefined); // 音のない城は、1人から始まる
    songT = audio.now(true);
  }
  function paint() {
    const list = STAGES.map((s, i) => {
        const q = store.of(i);
        const team = i === no ? S.team : teamFor(i);
        return {
          team,
          guests: g.SIM.guestsOf(s, team),
          best: q.best,
          marks: q.marks || 0,
          finds: q.finds || [],
          total: levels[i].treasures.length,
          open: opened(i),
        };
      }),
      swaps = {};
    S.team.forEach(id => (swaps[CAST[id]] = g.SIM.nextOf(S, id)));
    ui.select({ no, team: S.team, list, swaps, alone: S.crew.length > 0 });
    doors();
    seat();
  }
  // 入り口のボタンと、数字キーの案内。まだ開いていないものは、出さない
  const doors = () => ui.doors({ stages: STAGES.filter((_, i) => opened(i)).length, juke: full(), end: opened("end") });
  // 声部 p の子を、同じ声部の次の子に代える(順ぐり)
  function member(p) {
    const i = PARTS.indexOf(p),
      to = S.team[i] && g.SIM.nextOf(S, S.team[i]);
    if (!to) return;
    choose(
      no,
      S.team.map((id, k) => (k === i ? to : id)),
      true,
    );
  }

  // ---- タイトル。1人ずつ入場し、声が重なって、曲ができあがる ----
  // again: もどってきたとき。はじめから4人がそろっていて、助けた子が次々に加わる
  function home(again) {
    mode = "title";
    show = null;
    wanted = false;
    since = 0;
    endNotes = null;
    S = g.SIM.create({ stage: TITLE, team: TEAM });
    const seats = g.SIM.choirOf(TEAM);
    friends = STAGES.flatMap((s, i) => (cleared(i) ? s.guests : [])).map(id => ({
      id,
      p: Object.keys(seats).find(p => seats[p] === id),
      on: false,
    }));
    flash.classList.add("cut");
    view.load(S, friends, prizes());
    ui.golden(prize("title").ok);
    ui.play(false);
    for (const k of ["select", "juke", "ending", "opening", "pause", "over", "result"]) ui.show(k, false);
    ui.show("title");
    ui.curtain(false);
    $("#story").hidden = fresh();
    doors();
    seat();
    audio.stop();
    // はじめて遊ぶときは、オープニングで歌う10人の声も
    audio.listen("title", fresh() ? seats : Object.fromEntries([...TEAM.map(id => [CAST[id], id]), ...friends.map(f => [f.p, f.id])]));
    loop = scoreOf([...PARTS, ...friends.map(f => f.p)], HOME.part);
    later(no); // このあとで遊ぶ面の声も
    if (again) raise(HOME.loopStart);
  }
  // 面の景色を、1つずつ、先に作っておく(切りかえで止まらないように)。すぐ遊びそうな面から。
  // 1つ作る間は画面が止まるので、幕は、ぜんぶできてから上げる
  const rest = STAGES.map((_, i) => levels[(no + i) % STAGES.length]),
    steps = () => audio.progress() * 0.5 + (1 - rest.length / STAGES.length) * 0.5;
  function furnish() {
    if (mode === "play") return void setTimeout(furnish, 1000); // 遊んでいる間は、じゃまをしない
    try {
      view.warm(rest[0]);
    } catch (e) {
      console.error(e); // 作れない面があっても、幕は上がるように
    }
    rest.shift();
    if (mode === "title" && wanted) raise(from);
    if (rest.length) setTimeout(furnish, 30);
  }
  // 幕を上げる。t は、曲のどこからか
  function raise(t = 0) {
    audio.unlock();
    audio.resume();
    from = t;
    wanted = !audio.ready() || rest.length > 0;
    ui.loading(steps(), wanted);
    if (wanted) return;
    show = { t, own: !audio.ctx, still: 0 };
    since = 0;
    songT = t - 0.01;
    // 助けた子は、面ごとの2人ずつで加わる
    friends.forEach((f, i) => (f.at = HOME.loopStart + (i >> 1) * HOME.bar * (t ? 1 : 4)));
    audio.chorus(t);
    ui.curtain(true);
  }
  function start() {
    if (!show) raise(from);
    else if (since > 0.6) fresh() ? prologue() : open(); // 二度押しで、入場をとばしてしまわないように
  }
  // 入場を進める。時刻は、耳に聞こえている曲に合わせる。音が出せないときは、自分で数える
  function perform(dt) {
    if (!show) return;
    const h = audio.heard();
    if (h !== null && !show.own) {
      show.t = (h * 60) / HOME.bpm;
      show.still = 0;
    } else if (show.own || (show.still += dt) > 1.5) {
      show.own = true;
      show.t += dt;
    }
    for (const f of friends) if (!f.on && show.t >= f.at && !(f.on = audio.join(f.p))) f.at += HOME.bar; // 声がまだなら、次の小節で
    ui.letters(show.t / HOME.bar);
    sing();
  }

  // ---- 場面の切りかえ ----
  // 面 n を選んだ、えらぶ画面へ
  function open(n = no) {
    audio.unlock();
    audio.resume();
    for (const k of ["title", "juke", "ending", "opening", "pause", "over", "result"]) ui.show(k, false);
    mode = "select";
    show = null;
    wanted = false;
    ui.loading(1, false);
    ui.play(false);
    ui.show("select");
    choose(n);
  }
  // まだ、オープニングを見ていなくて、どの面もクリアしていないか
  const fresh = () => !store.data.seen && !STAGES.some((_, i) => cleared(i));
  // オープニング
  function prologue() {
    audio.unlock();
    ui.show("title", false);
    mode = "opening";
    show = null;
    wanted = false;
    endNotes = null;
    ui.loading(1, false);
    ui.play(false);
    ui.show("opening");
    flash.classList.add("cut");
    prelude.open();
  }
  // エンディング
  function epilogue() {
    audio.unlock();
    origin = mode === "title" ? "title" : "select";
    for (const k of ["title", "select", "juke", "pause", "over", "result"]) ui.show(k, false);
    mode = "ending";
    show = null;
    wanted = false;
    endNotes = null;
    ui.loading(1, false);
    ui.play(false);
    ui.show("ending");
    flash.classList.add("cut");
    tale.open();
  }
  // ジュークボックス。n は、はじめに流す曲(面の番号か、"title" か "end")。まだ聴けない曲なら、題の曲を流す
  let origin = "title"; // どの画面から来たか
  function jukebox(n) {
    if (!full()) return;
    audio.unlock();
    origin = ["title", "ending"].includes(mode) ? "title" : "select";
    for (const k of ["title", "select", "ending", "pause", "over", "result"]) ui.show(k, false);
    mode = "juke";
    show = null;
    wanted = false;
    endNotes = null;
    ui.loading(1, false);
    S = g.SIM.create({ stage: TITLE, team: TEAM });
    flash.classList.add("cut");
    view.load(S, [], prizes());
    ui.play(false);
    ui.show("juke");
    juke.open(heard(n) ? n : "title");
    seat();
  }
  function leave() {
    juke.close();
    audio.resume();
    if (origin === "title") home(true);
    else open();
  }
  function go() {
    audio.unlock();
    if (!audio.ready()) {
      wanted = true;
      ui.loading(audio.progress(), true);
      return;
    }
    begin();
  }
  function begin() {
    // 並んで立っていたところから、行列へ
    if (mode === "select") S.team.forEach((id, i) => (S.ch[id].ox = view.stand(i).x - S.ch[id].x));
    wanted = false;
    ui.loading(1, false);
    for (const k of ["title", "select", "pause", "over", "result"]) ui.show(k, false);
    mode = "play";
    acc = songT = since = 0;
    endNotes = null;
    input.clear();
    reached = false;
    audio.start(0);
    ui.reset(S);
    ui.play(true);
  }
  // はじめから。4人は、はじめに選んだ4人にもどる
  function restart() {
    audio.unlock();
    audio.resume();
    choose(no);
    go();
  }
  function retry() {
    g.SIM.retry(S);
    ui.show("over", false);
    ui.show("pause", false);
    wake();
    mode = "play";
    input.clear();
    flush();
  }
  function pause(v) {
    if (v ? mode !== "play" || S.phase !== "play" : mode !== "pause") return;
    mode = v ? "pause" : "play";
    input.clear();
    acc = 0;
    if (v) {
      spot = audio.spot;
      audio.pause();
      ui.rest(S);
    } else wake();
    ui.show("pause", v);
  }
  // 休んでいる間に音量のつまみを動かしたら、曲を少しだけ流して、聴きながら決められるように。つづけるときは、休んだ所から
  let spot = null, // 休んだときの、曲の場所
    tasted = 0; // 休んでいる間に、流したか
  function taste() {
    if (mode !== "pause") return;
    audio.resume();
    clearTimeout(tasted);
    tasted = setTimeout(() => mode === "pause" && audio.pause(), 2500);
  }
  function wake() {
    clearTimeout(tasted);
    audio.resume();
    if (tasted && spot !== null) audio.start(spot);
    tasted = 0;
  }
  // タイトルの上に、作った人などを出す・しまう。うしろの演奏は、そのまま続く
  function about() {
    const e = $("#about");
    e.hidden = !e.hidden;
    $("#title").inert = !e.hidden;
  }
  function mute() {
    audio.mute(!audio.muted);
    ui.muted(audio.muted);
    store.data.mute = audio.muted;
    store.save();
  }
  function key(c, e) {
    ui.touch(false);
    const yes = c === "Enter" || c === "Space",
      n = /^(Digit|Numpad)\d$/.test(c) ? c.at(-1) - 1 : -1; // 数字は、面をえらぶボタン
    // Esc は、ゲームで使ったら、ページの枠にはわたさない(枠の外へキーの行き先が移って、次のキーが届かなくなるため)
    if (yes || (c === "Escape" && (mode !== "title" || !$("#about").hidden))) e.preventDefault();
    if (c === "KeyM") mute();
    else if (!$("#about").hidden) yes || c === "Escape" ? about() : null;
    else if (mode === "opening") {
      if (yes || c === "Escape") prelude.skip();
    } else if (mode === "juke") c === "Escape" || c === "KeyJ" ? leave() : juke.key(c);
    else if (mode === "ending") {
      if (c === "Escape") leave();
      else if (c === "Enter" && tale.done) home(true);
      else tale.key(c);
    } else if (c === "KeyJ" && ["title", "select", "result"].includes(mode)) jukebox(mode === "title" ? "title" : no);
    else if (n === STAGES.length && opened("end") && ["title", "select", "result"].includes(mode))
      epilogue(); // 8面のつぎの「9」は、エンディング
    else if (STAGES[n] && mode !== "play") mode === "select" || !opened(n) ? pick(n) : open(n);
    else if (mode === "title") {
      if (yes) start();
    } else if (mode === "select") {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[c],
        p = g.INPUT.SWAP[c];
      if (yes) go();
      else if (c === "Escape") home(true);
      else if (d && STAGES[no + d]) pick(no + d);
      else if (p) member(p);
    } else if (mode === "result") {
      if (yes && since > 1.5) {
        if (no + 1 < STAGES.length) {
          choose(no + 1);
          go();
        } else epilogue(); // さいごの面のあとは、エンディング
      }
    } else if (S.phase === "over") {
      if (yes && since > 0.9) retry();
    } else if (c === "KeyP" || c === "Escape") pause(mode === "play");
    else if (mode === "pause" && yes) pause(false);
  }
  // 幕が上がる前は、どこを押してもよい
  $("#title").addEventListener("click", e => {
    if (!show && !e.target.closest("button")) start();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (mode === "play" && S.phase === "play") pause(true);
      else if (mode !== "juke") audio.pause(); // ジュークボックスは、ほかのタブを見ている間も流れる
    } else rouse();
  });
  // 止めてあるとき(休みの間など)のほかは、音を出す
  const rouse = () => mode === "pause" || (mode === "juke" && juke.still) || audio.resume();
  // ゲームパッドだけで始めると、音は止められたまま。キーかクリックがあったら、そこから鳴らす
  for (const t of ["keydown", "pointerdown"])
    addEventListener(t, e => {
      root.classList.remove("silent");
      if (e.isTrusted && audio.ctx?.state === "suspended") rouse();
    });
  // ページの外をクリックするとキーが届かなくなるので、休みにする
  addEventListener("blur", () => {
    if (mode === "play" && S.phase === "play" && !ui.isTouch) pause(true);
  });
  if (matchMedia("(pointer: coarse)").matches) ui.touch(true);
  addEventListener(
    "pointerdown",
    e => {
      if (e.pointerType === "touch") ui.touch(true);
    },
    true,
  );

  // ---- 起きたことを配る ----
  function flush() {
    for (const e of S.ev) {
      view.event(e);
      audio.event(e, S);
      ui.event(e, S);
      if (e.k === "swap") audio.recast(S.seats, nexts()); // 代わった子の声で、曲のつづきを
      if (S.n >= S.L.stage.goal && !reached && S.L.gems.length) {
        reached = true;
        audio.event({ k: "spot" }, S); // かけらが、目標の数になった
      }
      if (e.k === "over") {
        since = 0;
        const now = S;
        setTimeout(() => {
          if (S === now && S.phase === "over" && mode === "play") ui.show("over");
        }, 900);
      }
      if (e.k === "goal") {
        since = 0;
        // はぐれたままの子のほかは、みんなで歌う
        const parts = Object.keys(S.seats).filter(p => S.ch[S.seats[p]]?.state !== "bubble");
        audio.end(parts);
        endNotes = scoreOf(parts, audio.song.finalePart);
      }
      // 結びのとちゅうでもどってきた子は、そこから加わる
      if (e.k === "back" && S.phase === "goal" && endNotes) {
        const t = audio.ctx ? audio.now(true) : since,
          late = scoreOf([seatOf(e.id)], audio.song.finalePart).filter(n => n.t > t);
        endNotes = [...endNotes, ...late].sort((a, b) => a.t - b.t);
      }
    }
    S.ev.length = 0;
  }
  // 歌に合わせて音符を出す
  function sing() {
    if (endNotes) {
      const t = audio.ctx ? audio.now(true) : since;
      while (endNotes.length && endNotes[0].t <= t) {
        const n = endNotes.shift();
        view.note(n.p, n.m);
      }
      return;
    }
    const { length, loopStart } = audio.song,
      own = mode === "title" ? show.t : mode === "ending" ? tale.t : null, // 演出の時刻がある画面では、それに合わせる
      t = own === null ? audio.now(true) : own < length ? own : loopStart + ((own - loopStart) % (length - loopStart));
    if (t < songT - 1) songT = loopStart - 0.01;
    if (mode === "juke" && juke.boxed) {
      // オルゴールでは、だれも歌わずに、箱から音符がのぼる
      if (t > songT && t - songT < 0.5)
        for (const n of loop) if (n.t > songT && n.t <= t && PARTS.includes(n.p) && (n.night || 0) === audio.side) view.chime(n.m);
      songT = t;
    } else if (t > songT) {
      // 主旋律を歌っている子は、うしろの声の音符を出さない(ほかの子は、その逆)
      if (t - songT < 0.5)
        for (const n of loop)
          if (n.t > songT && n.t <= t && n.p.length > 1 === (n.p[0] === audio.lead) && (n.night || 0) === audio.side)
            view.note(n.p[0], n.m);
      songT = t;
    }
  }
  // しかけの拍(S.beat)を、耳に聞こえている曲の拍に、少しずつ合わせる。acc は、まだ進めていない時間
  function pulse() {
    const h = audio.heard();
    if (h === null) return undefined; // 音がないときは、sim が自分で数える
    const d = S.L.stage.bpm / 3600,
      next = S.beat + d,
      off = h - (acc / F) * d - next;
    return Math.abs(off) > 1 ? next + off : next + Math.max(-d / 2, Math.min(d / 2, off * 0.1));
  }
  function finish() {
    mode = "result";
    since = 0;
    const s = store.of(no),
      sec = S.time / 60,
      all = S.whole,
      goal = S.L.stage.goal,
      finds = new Set(s.finds || []),
      had = finds.size,
      best = s.best,
      was = full();
    S.treasures.forEach((q, i) => q.got && finds.add(i));
    s.best = Math.min(best ?? 1e9, sec);
    s.marks = Math.max(s.marks || 0, 1 + all + (S.n >= goal));
    s.finds = [...finds];
    store.save();
    ui.play(false);
    ui.loading(1, false);
    // さいごの面のあとは、エンディングの声を、手のあいているうちに
    if (no + 1 === STAGES.length) audio.later("end", g.SIM.choirOf(TEAM), true);
    doors();
    ui.result({
      no,
      all,
      gems: S.n,
      goal,
      time: sec,
      lost: S.lost,
      popped: S.popped,
      team: S.team,
      guests: S.guests,
      ten: S.meets.length ? g.SIM.line(S).slice() : null,
      first: best === undefined,
      best,
      finds: finds.size,
      total: S.treasures.length,
      whole: finds.size === S.treasures.length && finds.size > had, // この面の宝が、いま、そろった
      every: prize("title").ok && finds.size > had, // 8つの面の宝が、いま、ぜんぶそろった
      next: no + 1 < STAGES.length && STAGES[no + 1].name,
      juke: full(), // ジュークボックスが、開いているか
      full: full() && !was, // 10人が、いま、そろった
    });
  }

  function frame(t) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (t - last) / 1000 || 0);
    last = t;
    if (Math.abs(dt - F) < F * 0.2) dt = F;
    since += dt;
    pad.frame(dt);
    if (mode === "play" || mode === "result") {
      acc = wanted ? 0 : acc + dt; // 次の面の声を待っている間は、進めない
      let n = 0;
      while (acc >= F - 1e-6 && n++ < 6) {
        acc -= F;
        view.before();
        const I = input.read(S.cool < 2); // sim は、1つ減らしてから見る
        I.beat = pulse();
        g.SIM.step(S, I);
        flush();
      }
      if (n >= 6) acc = 0;
      sing();
      audio.follow(S);
      ui.frame(S, audio.wave);
      if (dt > 0) watch(dt);
      if (mode === "play" && S.phase === "goal" && since > audio.song.finaleLength - 2.5) finish();
      if (mode === "result" && endNotes && since > 5) {
        endNotes = null;
        songT = audio.song.loopStart;
        audio.quiet(Object.keys(S.seats).filter(p => S.team.includes(S.seats[p]) || S.friends.includes(S.seats[p])));
      }
    } else if (mode === "select") sing();
    else if (mode === "title") perform(dt);
    else if (mode === "juke") {
      if (!juke.st.wait) sing();
      juke.frame();
    } else if (mode === "opening") prelude.frame(dt);
    if (mode === "ending") {
      tale.frame(dt);
      if (!tale.wait) {
        sing();
        if (dt > 0) watch(dt);
      }
    }
    view.draw(Math.max(0, Math.min(1, acc / F)), mode === "pause" ? 0 : dt, {
      beat: show ? (show.t * HOME.bpm) / 60 : mode === "ending" ? (tale.t * g.SONG.END.bpm) / 60 : audio.beat(),
      mode: { pause: "play", opening: "ending" }[mode] || mode,
      t: mode === "ending" ? tale.t : mode === "opening" ? prelude.t : show && show.t,
      juke:
        mode === "juke"
          ? { seats: juke.seats, loud: juke.loud, still: juke.still, over: juke.over, song: juke.st.no, night: juke.night, box: juke.boxed }
          : null,
    });
    if (mode === "select") ui.feet(view.feet);
    else if (mode === "title") ui.singers(view.singer);
    if (flash.classList.contains("cut")) requestAnimationFrame(() => flash.classList.remove("cut"));
    flash.style.opacity = (view.flash * 0.55).toFixed(2);
  }
  if (store.data.mute) {
    audio.mute(true);
    ui.muted(true);
  }
  for (const k in vol) audio.volume(k, vol[k]);
  ui.volumes(vol);
  audio.onstep = p => {
    if (wanted) ui.loading(mode === "title" ? steps() : p, true);
  };
  audio.onready = () => {
    if (mode === "title") {
      if (wanted) raise(from);
    } else if (mode === "juke") juke.ready();
    else if (mode === "ending"); // tale.js が、面の用意もできてから始める
    else if (wanted) begin();
    else hum();
  };
  // ?rise=1〜3 を付けて開くと、面を進むほど曲が盛り上がる案を、遊びながら試せる(1 声、2 足ぶみと手びょうし、3 両方)
  audio.swell(+(/[?&]rise=([1-3])/.exec(g.location.search)?.[1] || 0));
  g.TRIAL?.create({ audio, view, playing: () => mode === "play" && S.L.deep });
  audio.prepare();
  home();
  resize();
  view.renderer.compile(view.scene, view.camera);
  requestAnimationFrame(frame);
  ui.ready();
  setTimeout(furnish, 100);
  g.GAME = {
    get S() {
      return S;
    },
    get mode() {
      return mode;
    },
    get no() {
      return no;
    },
    get level() {
      return level;
    },
    get show() {
      return show;
    },
    choose,
    go,
    start,
    home,
    jukebox,
    juke,
    epilogue,
    prologue,
    prelude,
    tale,
    store,
    opened,
    view,
    audio,
    ui,
    input,
  }; // 確認用
})(globalThis);
