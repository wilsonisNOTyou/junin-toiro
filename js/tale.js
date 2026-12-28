/* エンディングの、進行と文字。
   見ているだけで、曲の時刻に合わせて、帰り道の8つの場面と、さいごの舞台が進む。失敗はない。
   スペースでみんなが、S・A・T・B でその声の子が、ぴょんととぶ。← → で、前後の場面へ。
   場面の絵は ending.js、曲は song.js の END */
(function (g) {
  const { NAMES, PARTS, TALE } = g.WORDS,
    { INK, make } = g.UI,
    { CAST, TEAM } = g.SIM,
    E = g.ENDING,
    Q = g.SONG.END,
    NAME = Object.fromEntries(PARTS.map(q => [q.p, q.name])),
    STRIP = 0.3, // 色の帯1本が、画面をおおうまでの長さ(秒)
    LAG = 0.028; // 次の帯がおくれる分

  // on: { scene(state) 場面の面を出す, warm() まだ作っていない面を1つ作る(もうなければ false), sing() 音符をそろえる }
  function create(root, { audio, calm, hop, on }) {
    const box = root.querySelector("#ending"),
      $ = s => box.querySelector(s),
      wipe = $(".wipe"),
      strips = g.ISLES.BOW.map(([, c]) => {
        const e = make("i");
        e.style.background = c;
        wipe.append(e);
        return e;
      }),
      name = $(".name"),
      say = $(".say"),
      place = $(".place"),
      fin = $(".fin"),
      foot = $(".foot"),
      keys = $(".keys"),
      states = [];
    let t = 0,
      leg = -1,
      base = 0, // 始めた時刻
      wait = true, // 声と面がそろうのを待っているか
      own = false, // 音が出せないとき、自分で時刻を数える
      still = 0,
      idle = 0, // マウスやキーが動いてからの時間
      soft = null, // おわったあとの、小さな音量か
      last = -9, // 前に、とんだ時刻
      told = "", // 今出している文字
      time = 0;

    function open() {
      wait = true;
      t = 0;
      leg = -1;
      told = null;
      cover(0);
      $(".load").hidden = false;
      box.classList.remove("idle");
      keys.classList.remove("on");
      text(-1);
      audio.stop();
      audio.resume();
      audio.listen("end", g.SIM.choirOf(TEAM), true);
      enter();
    }
    // 場面 i の頭から
    function begin(i = 0) {
      wait = false;
      t = base = i * E.LEG;
      leg = -1;
      idle = still = 0;
      soft = null;
      last = -9;
      own = !audio.ctx;
      $(".load").hidden = true;
      audio.resume();
      audio.start(t);
      mix();
      on.sing();
      enter();
    }
    // いまの時刻の場面を出す
    function enter() {
      const i = E.sceneAt(t);
      if (i === leg) return;
      leg = i;
      on.scene((states[i] ||= E.stateOf(i)));
    }
    // おわったあとは、小さな音で、くり返し流れる
    function mix() {
      const v = t >= E.END ? 0.42 : 1;
      if (v === soft) return;
      soft = v;
      audio.mix({ ...Object.fromEntries(g.AUDIO.SEATS.map(p => [p, v])), beat: v < 1 ? 0.3 : 1 }, v < 1 ? 0.8 : 0.02);
    }

    // 場面の切りかえ。10色の帯が、左から入って画面をおおい、右へぬける。d は、切りかわる時刻から何秒か
    function cover(d) {
      const none = d === null || Math.abs(d) > 1;
      if (wipe.hidden !== none) wipe.hidden = none;
      if (none) return;
      if (calm) return void (wipe.style.opacity = Math.max(0, Math.min(1, 1.5 - Math.abs(d) * 3)));
      strips.forEach((e, i) => {
        const u = v => Math.max(0, Math.min(1, v / STRIP)),
          a = u(d + 0.08 + STRIP + (9 - i) * LAG),
          b = u(d - 0.08 - i * LAG);
        e.style.transform = `translateX(${((a - 1) * (2 - a) + b * b) * 101}%)`;
      });
    }
    // 出す文字。変わったときだけ、書きかえる
    function text(t) {
      const q = E.soloAt(t),
        line = TALE.lines.find(q => t >= q.from && t < q.to),
        where = E.SCENES[leg]?.no,
        at = t - leg * E.LEG,
        solo = q && at > 0.5 && t > q.from + 0.1 && t < q.to - 0.25 ? q.id : null, // 場面が変わるときは、帯が通りすぎてから
        there = where !== undefined && at > 0.5 && at < 3.8,
        end = t >= E.LAST,
        key = [solo, line?.from, there && leg, end, t >= E.END].join();
      if (key === told) return;
      told = key;
      box.classList.toggle("solo", !!solo);
      if (solo) {
        name.style.setProperty("--c", INK[solo]);
        name.firstChild.textContent = NAMES[solo];
        name.lastChild.textContent = NAME[CAST[solo]];
        say.innerHTML = phrase(TALE.did[solo]);
      } else if (line) say.innerHTML = phrase(line.say);
      name.classList.toggle("on", !!solo);
      say.classList.toggle("on", !!(solo || line));
      if (there) place.innerHTML = `<i>${where + 1}</i>${g.LEVEL.STAGES[where].name}`;
      place.classList.toggle("on", there);
      fin.classList.toggle("on", end);
      foot.hidden = t < E.END;
      box.classList.toggle("done", t >= E.END);
    }
    // 「、」で行をかえてよい言葉
    const phrase = s =>
      s
        .split(/(?<=、)/)
        .map(q => `<span>${q}</span>`)
        .join("");

    // 毎コマ
    function frame(dt) {
      time += dt;
      idle += dt;
      if (wait) {
        $(".load").textContent = `発声練習中… ${Math.round(audio.progress() * 100)}%`;
        // 場面のようすと、まだ作っていない面を、1コマに1つずつ用意する
        if (states.length < E.SCENES.length) states.push(E.stateOf(states.length));
        else if (!on.warm() && audio.ready()) begin(0);
        return;
      }
      const h = audio.heard();
      if (h !== null && !own) {
        t = Math.max(base, (h * 60) / Q.bpm); // 移ってすぐは、まだ前の所の音が聞こえている
        still = 0;
      } else if (own || (still += dt) > 1.5) {
        own = true;
        t += dt;
      }
      enter();
      mix();
      audio.tend();
      const edge = Math.round(t / E.LEG);
      cover(edge < E.SCENES.length ? t - edge * E.LEG : null);
      text(t);
      box.classList.toggle("idle", idle > 3 && t < E.END);
      // 場所の名前が消えてから、案内を出す
      const at = t - leg * E.LEG;
      keys.classList.toggle("on", !E.SCENES[leg].stage && at > 4.2 && at < E.LEG - 0.4 && (!leg || idle < 3));
    }

    // ids の子が、ぴょん。いまの和音に合った、短い声も出す
    function jump(ids) {
      if (wait || time - last < 0.2) return;
      last = time;
      const go = hop(ids);
      go.forEach((id, i) => audio.cry(id, "hop", { gain: 0.34 / Math.sqrt(go.length), wet: 0.2, at: i * 0.04 }));
    }
    const all = () => jump(E.LINE);
    function key(c) {
      const p = g.INPUT.SWAP[c],
        d = { ArrowLeft: -1, ArrowRight: 1 }[c];
      idle = 0;
      if (wait) return;
      if (c === "Space") all();
      else if (p) jump(E.LINE.filter(id => CAST[id] === p));
      // 場面のはじめのうちに ← を押すと、1つ前の場面へ。途中なら、その場面の頭へ
      else if (d) {
        const i = leg + (d > 0 ? 1 : t - leg * E.LEG < 2 ? -1 : 0);
        if (i < E.SCENES.length) begin(Math.max(0, i));
      }
    }
    box.addEventListener("pointermove", () => (idle = 0));
    box.addEventListener("click", e => {
      if (!e.target.closest("button")) all();
    });
    return {
      open,
      frame,
      key,
      replay: () => begin(0),
      get t() {
        return wait ? 0 : t;
      },
      get wait() {
        return wait;
      },
      get done() {
        return !wait && t >= E.END;
      },
      begin, // 確認用
      get states() {
        return states;
      },
    };
  }
  g.TALE = { create };
})(globalThis);
