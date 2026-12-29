/* ジュークボックス。10の曲を、10人の声で自由に聴く画面。10人がそろうと開く。
   題の曲は、はじめから。面の曲は、その面をクリアすると聴ける。まだ開いていない面の曲名は、出さない。
   前の列の4人が、それぞれの声部のまん中の旋律を歌い、うしろの列の6人が、和音をそえる。
   舞台の子を押すと、その子が前に出て、前にいた子は、その子のいた所へ下がる。
   下の札で、だれが前か・音量・休み・ソロをえらぶ。昼と夜のある曲(さかさまの湖)では、流したまま、もう1つの調子に移れる。
   その曲をえらんでいる間は、曲名の両わきに三角が出て、左右のキーでも移れる。
   その面の宝を3つとも見つけた曲は、オルゴールでも聴ける。10人は、うたわずに、聴いている */
(function (g) {
  const { NAMES, PARTS } = g.WORDS,
    { INK, face, make, line, slide, lock } = g.UI,
    { MAIN, MORE, SEATS } = g.AUDIO,
    { CAST, TEAM } = g.SIM;
  // 並びは、数字キーと同じ。0 が題の曲、1〜8 がその番号の面の曲、9 がエンディングの曲
  const SONGS = ["title", 0, 1, 2, 3, 4, 5, 6, 7, "end"],
    // 昼と夜を切りかえられる曲か(音のない城の曲のうしろにあるのは、タイトルの曲なので、切りかえない)
    turnsOf = Q => !!Q?.night && !Q.hall,
    titleOf = n => ({ title: g.SONG.TITLE, end: g.SONG.END })[n]?.name || g.SONG.SONGS[n].name,
    IDS = Object.keys(CAST),
    groupOf = p => IDS.filter(id => CAST[id] === p), // 声部 p の子
    clock = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

  // on: { song 曲が始まった(音符をそろえる),
  //       pick(x, y) 画面のそこ(0〜1)に見えている、舞台の子, head(id) その子の頭の上が、画面のどこか, open(n) 曲 n を、もう聴けるか,
  //       named(n) 曲 n の名前を、もう出してよいか,
  //       prize(n) 曲 n のオルゴールの { ok 聴けるか, have 見つけた宝, all 要る宝 } }
  function create(root, { audio, on }) {
    const box = root.querySelector("#juke"),
      $ = s => box.querySelector(s),
      desk = $(".desk"),
      seek = $(".seek"),
      tag = $(".tag"),
      st = {
        no: "title",
        seats: g.SIM.choirOf(TEAM), // 席 → 子。声部の名前の席(S A T B)が、前の列
        vol: Object.fromEntries(IDS.map(id => [id, 1])),
        off: new Set(), // 休んでいる子
        solo: new Set(), // この子だけを聴く
        snap: true, // 指鳴らし
        night: false, // 夜のほうを聴くか(昼と夜のある曲だけ)
        still: false, // とめているか
        box: false, // オルゴールで聴くか
        wait: false, // 声ができるのを待っているか
      };
    const strips = {},
      parts = {}; // 声部ごとの「だけ」のボタン
    let sung = new Set(), // この曲を、もう歌いはじめた子
      mouse = null, // 舞台を指している所(0〜1)
      over = null, // 指している子
      boxed = false, // オルゴールの音ができて、もう流れているか
      from = 0, // 音ができたら、どこから流すか(秒)
      told = 0, // 案内の言葉を、もとにもどすまでのコマ数
      busy = 0, // 子がとんでいる間は、舞台を押しても何も起きない
      tick = 0,
      held = false; // 進みの棒を、つかんでいるか
    const seatOf = id => SEATS.find(p => st.seats[p] === id),
      isFront = id => st.seats[CAST[id]] === id,
      // その子の、今の大きさ(0 なら、聞こえない)
      volOf = id => ((st.solo.size ? st.solo.has(id) : !st.off.has(id)) ? st.vol[id] : 0),
      mix = tc =>
        audio.mix(
          { ...Object.fromEntries(SEATS.map(p => [p, boxed ? 0 : volOf(st.seats[p])])), beat: st.snap && !boxed ? 1 : 0, box: +boxed },
          tc,
        );
    // 題の横の案内。t があれば、しばらくの間だけ、それを出す
    const guide = $(".top p"),
      hint = guide.textContent,
      tell = t => {
        guide.textContent = t || hint;
        told = t ? 300 : 0;
      };
    // オルゴールには、前奏がない。くり返しの頭から始まる
    const head = () => (boxed || (st.box && st.wait) ? audio.song.loopStart : 0),
      span = () => (head() ? audio.song.length - head() : audio.song.span);
    // オルゴールに切りかえる。音ができるまでは、声のまま
    function orgel(v = !st.box) {
      const q = on.prize(st.no);
      if (v && !q.ok) {
        tell(
          typeof st.no === "number"
            ? `この面の宝を${q.all}つとも見つけると、この曲のオルゴールが聴ける(いま${q.have}つ)`
            : `宝を${q.all}こぜんぶ見つけると、この曲のオルゴールが聴ける(いま${q.have}こ)`,
        );
        return;
      }
      const at = audio.now();
      st.box = v;
      boxed = false;
      if (!audio.orgel(v) && !v && !st.wait) {
        // オルゴールを先に流していて、声がまだできていないとき
        from = at;
        st.wait = true;
        audio.stop();
      }
      if (!st.wait) mix(0.25);
      paint();
    }

    // ---- 曲 ----
    function play(n) {
      st.no = n;
      st.still = false;
      sung.clear();
      boxed = st.wait = false;
      from = 0;
      tell();
      if (st.box && !on.prize(n).ok) audio.orgel((st.box = false));
      audio.stop();
      audio.resume();
      st.wait = !audio.listen(n, st.seats);
      if (!turns()) st.night = false;
      audio.turn(+st.night);
      const k = SONGS[SONGS.indexOf(n) + 1];
      if (k !== undefined && on.open(k))
        audio.later(k, Object.fromEntries(MAIN.map(p => [p, st.seats[p]])), true, st.box && on.prize(k).ok); // 次の曲の4人の声も、手のあいているうちに
      if (!st.wait) begin(0);
      paint();
    }
    function begin(t) {
      st.wait = false;
      const box = st.box && audio.ready();
      audio.start(box ? Math.max(audio.song.loopStart, t) : t);
      boxed = st.box && audio.has("box");
      mix(0.02);
      on.song();
    }
    // 声ができた
    function ready() {
      if (st.wait) begin(from);
      paint();
    }
    function toggle() {
      if (st.wait) return;
      st.still = !st.still;
      if (st.still) audio.pause();
      else audio.resume();
      paint();
    }
    // 昼と夜を入れかえる。曲は、そのままつづく
    const turns = () => turnsOf(audio.song);
    function turn(v = !st.night) {
      if (!turns() || v === st.night) return;
      st.night = v;
      audio.turn(+v);
      paint();
    }
    const jump = t => !st.wait && begin(head() + Math.max(0, Math.min(span() - 0.05, t)));

    // ---- だれが歌うか ----
    // 前の4人だけで歌っているか
    const four = () => !st.solo.size && SEATS.every(p => st.off.has(st.seats[p]) === MORE.includes(p));
    // 10人で歌う。few なら、前の4人だけで
    function people(few) {
      st.off = new Set(few ? MORE.map(p => st.seats[p]) : []);
      st.solo.clear();
      mix();
      paint();
    }
    // id が前に出る。前にいた子は、id のいた所へ下がる
    function forward(id) {
      const p = CAST[id],
        old = st.seats[p],
        few = four();
      if (old === id) return;
      st.seats = { ...st.seats, [seatOf(id)]: old, [p]: id };
      busy = 24;
      // 前に出た子は、かならず歌う
      if (st.solo.size && !st.solo.has(id)) {
        st.solo.delete(old);
        st.solo.add(id);
      }
      st.off.delete(id);
      if (few) st.off.add(old);
      st.vol[id] ||= 1;
      audio.recast(st.seats);
      mix();
      paint();
    }
    // 同じ声部の、次の子
    const nextOf = id => {
      const L = groupOf(CAST[id]);
      return L[(L.indexOf(id) + 1) % L.length];
    };
    // 子を押したとき。うしろの子は、前へ。前の子は、次の子と代わる
    const call = id => forward(isFront(id) ? nextOf(id) : id);
    function rest(id) {
      st.off.has(id) ? st.off.delete(id) : st.off.add(id);
      mix();
      paint();
    }
    // その子たちだけを聴く。同じものをもう一度押すと、もどる
    const only = L => st.solo.size === L.length && L.every(id => st.solo.has(id));
    function solo(L) {
      st.solo = new Set(only(L) ? [] : L);
      mix();
      paint();
    }

    // ---- 画面 ----
    const push = (cls, html, f, title) => {
      const b = make("button", cls, html);
      b.type = "button";
      if (title) b.title = title;
      b.addEventListener("click", () => {
        b.blur();
        f();
      });
      return b;
    };
    const songs = SONGS.map((n, i) => push("", `<kbd>${i}</kbd><span></span>`, () => choose(n)));
    for (const b of songs) b.prepend(lock());
    // 曲をえらぶ。まだ聴けない曲は、流れない
    const when = n => `${n + 1}面をクリアすると、聴ける`;
    function choose(n) {
      if (on.open(n)) return play(n);
      if (n === "end") return;
      tell(when(n));
      const b = songs[SONGS.indexOf(n)];
      b.classList.remove("no");
      void b.offsetWidth;
      b.classList.add("no");
    }
    // 昼と夜のある曲は、えらんでいる間だけ、両わきに三角が出る
    let pair = null;
    $(".songs").append(
      ...songs.map((b, i) => {
        if (!turnsOf(g.SONG.SONGS[SONGS[i]])) return b;
        pair = make("div", "pair");
        b.append(make("i", "when", ""));
        pair.append(
          push("tri l", "", () => turn(), "昼と夜を切りかえる"),
          b,
          push("tri r", "", () => turn(), "昼と夜を切りかえる"),
        );
        return pair;
      }),
    );
    $(".songs").children[4].after(make("hr"));
    const start = push("play", "", toggle),
      ten = push("", "10人", () => people()),
      fore = push("", "前の4人", () => people(true)),
      snap = push("", "指鳴らし", () => {
        st.snap = !st.snap;
        mix();
        paint();
      }),
      orgelB = push("orgel", "オルゴール", () => orgel()),
      side = push("side", "<i>昼</i><i>夜</i>", () => turn(), "水面をくぐって、もう1つの調子で歌う");
    $(".deck").prepend(start);
    orgelB.prepend(lock());
    $(".deck").append(ten, fore, snap, orgelB, side);
    slide(
      seek,
      () => (held = true),
      () => {
        held = false;
        jump(+seek.value);
      },
    );
    // 10人の札。いつも同じ順に並び、前に出ている子の札だけが光る
    function mixer() {
      for (const { p, name } of PARTS) {
        const G = groupOf(p),
          e = make("div", "group"),
          head = make("div", "head"),
          row = make("div", "row");
        parts[p] = push("", "だけ", () => solo(G), `${name}だけを聴く`);
        head.append(
          push("next", `<kbd>${p}</kbd>${name}`, () => call(st.seats[p]), "次の子が、前に出る"),
          parts[p],
        );
        for (const id of G) {
          const s = make("div", "strip"),
            who = push("who", "<canvas></canvas><b></b>", () => call(id)),
            wave = make("canvas", "wave"),
            vol = make("input", "vol"),
            off = push("", "休み", () => rest(id)),
            alone = push("", "ソロ", () => solo([id]), `${NAMES[id]}だけを聴く`);
          face(who.querySelector("canvas"), id);
          s.style.setProperty("--c", INK[id]);
          wave.width = 38;
          wave.height = 10;
          Object.assign(vol, { type: "range", min: 0, max: 1.5, step: 0.1, value: st.vol[id] });
          vol.setAttribute("aria-label", `${NAMES[id]}の音量`);
          slide(vol, () => {
            st.vol[id] = +vol.value;
            st.off.delete(id);
            mix();
            paint();
          });
          s.append(who, make("span", "name", NAMES[id]), wave, vol, off, alone);
          row.append(s);
          strips[id] = { s, who, vol, off, alone, x: wave.getContext("2d") };
        }
        e.append(head, row);
        desk.append(e);
      }
    }
    const press = (b, v) => b.setAttribute("aria-pressed", !!v);
    // 今の様子を、ボタンやつまみにうつす
    function paint() {
      songs.forEach((b, i) => {
        const n = SONGS[i],
          ok = on.open(n);
        press(b, n === st.no);
        b.classList.toggle("shut", !ok);
        b.title = ok ? "" : when(n);
        b.hidden = n === "end" && !ok; // エンディングのことは、見られるようになるまで出さない
        b.querySelector("span").textContent = on.named(n) ? titleOf(n) : "？？？";
      });
      start.classList.toggle("on", !st.still && !st.wait);
      start.setAttribute("aria-label", st.still ? "流す" : "とめる");
      press(ten, !st.solo.size && !st.off.size);
      press(fore, four());
      press(snap, st.snap);
      press(orgelB, st.box);
      orgelB.classList.toggle("shut", !on.prize(st.no).ok);
      side.hidden = !turns();
      pair.classList.toggle("on", turns());
      pair.classList.toggle("night", st.night);
      pair.querySelector(".when").textContent = st.night ? "夜" : "昼";
      side.classList.toggle("night", st.night);
      side.setAttribute("aria-label", st.night ? "夜の調子。押すと、昼へ" : "昼の調子。押すと、夜へ");
      for (const p in parts) press(parts[p], only(groupOf(p)));
      for (const id in strips) {
        const q = strips[id],
          front = isFront(id);
        q.s.classList.toggle("off", !volOf(id));
        q.s.classList.toggle("front", front);
        press(q.who, front);
        q.who.lastChild.textContent = front ? "前" : "前へ";
        q.who.title = front ? `${NAMES[nextOf(id)]}と交代` : `${NAMES[id]}が前に出る`;
        press(q.off, st.off.has(id));
        press(q.alone, only([id]));
        q.vol.value = st.vol[id];
        q.vol.style.setProperty("--v", (st.vol[id] / 1.5) * 100 + "%");
      }
    }

    // ---- 舞台の子を、じかに押す ----
    const spot = e => {
        const r = box.getBoundingClientRect();
        return e.target.closest("button, .foot, .songs") ? null : [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
      },
      find = at => (at && !busy ? on.pick(...at) : null) || null;
    // 指している子の頭の上に、押すとどうなるかを出す
    function point() {
      const id = find(mouse);
      if (id !== over) {
        over = id;
        box.classList.toggle("aim", !!id);
        tag.hidden = !id;
        if (id) tag.innerHTML = isFront(id) ? `${NAMES[nextOf(id)]}と交代 <kbd>${CAST[id]}</kbd>` : `${NAMES[id]}を前へ`;
      }
      if (!id) return;
      const q = on.head(id);
      tag.style.left = (q.x * 100).toFixed(2) + "%";
      tag.style.top = (q.y * 100).toFixed(2) + "%";
    }
    box.addEventListener("pointermove", e => {
      mouse = e.pointerType === "touch" ? null : spot(e);
      point();
    });
    box.addEventListener("pointerleave", () => {
      mouse = null;
      point();
    });
    box.addEventListener("click", e => {
      const id = find(spot(e));
      if (id) call(id);
      point();
    });

    // 毎コマ: 進みの棒と、声の波
    function frame() {
      const all = span(),
        t = st.wait ? 0 : Math.max(0, audio.now(true) - head()) % all;
      if (+seek.max !== all) seek.max = all;
      if (!held) seek.value = t;
      seek.style.setProperty("--v", (seek.value / all) * 100 + "%");
      side.classList.toggle("wait", audio.turning);
      $(".at").textContent = st.wait ? (st.box ? "じゅんび中" : "発声練習中") : clock(+seek.value);
      $(".len").textContent = clock(all);
      if (busy) busy--;
      if (told && !--told) tell();
      if (st.box && !boxed && !st.wait && audio.has("box")) {
        boxed = true;
        // 前奏のとちゅうだったら、オルゴールの頭へ
        if (audio.now() < head()) begin(0);
        else mix(0.25);
      }
      audio.tend();
      point();
      for (const p of SEATS) if (!st.wait && audio.has(p)) sung.add(st.seats[p]);
      if (++tick % 2) return;
      for (const id in strips) {
        const q = strips[id],
          p = seatOf(id),
          on = !st.wait && audio.has(p),
          loud = volOf(id);
        q.s.classList.toggle("wait", !on);
        line(q.x, on && loud && !st.still ? audio.wave(p) : null, loud ? INK[id] : "#77738a", on ? 1 : 3);
      }
    }
    function key(c) {
      const n = /^(Digit|Numpad)\d$/.test(c) ? +c.at(-1) : -1,
        p = g.INPUT.SWAP[c],
        v = { ArrowUp: false, ArrowDown: true, ArrowLeft: !st.night, ArrowRight: !st.night }[c]; // 左右は、どちらでも、もう1つのほうへ
      if (n >= 0) choose(SONGS[n]);
      else if (c === "Space" || c === "Enter") toggle();
      else if (p) call(st.seats[p]);
      else if (v !== undefined) turn(v);
    }
    mixer();
    return {
      // 曲 n を、10人の声で聴く
      open(n) {
        if (st.box) audio.orgel((st.box = boxed = false));
        people();
        play(n);
      },
      // ほかの画面へ行くとき
      close() {
        if (st.box) audio.orgel((st.box = boxed = false));
      },
      ready,
      frame,
      key,
      orgel, // 確認用
      // 席 p の子の、今の大きさ。声ができるまでは、まだ歌わない
      loud: p => (boxed || st.wait || !sung.has(st.seats[p]) ? 0 : volOf(st.seats[p])),
      get seats() {
        return st.seats;
      },
      // オルゴールが流れているか。音ができるのを待つ間も、箱は出しておく
      get boxed() {
        return boxed || (st.box && st.wait);
      },
      get still() {
        return st.still;
      },
      get night() {
        return st.night;
      },
      get over() {
        return over;
      },
      st, // 確認用
    };
  }
  g.JUKE = { create, SONGS };
})(globalThis);
