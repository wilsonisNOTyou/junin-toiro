/* 画面の上に重なる文字とボタン。タイトル、声の波、技のたまり具合、立て札の言葉、面をえらぶ画面、休む画面、音量、結果 */
(function (g) {
  const $ = (s, r = document) => r.querySelector(s),
    { ART, ECHO, PRESS, MIMIC, pal } = g.FX,
    { cap, CREDIT, NAMES, PARTS, SKILL, HOW, AIM, DONE } = g.WORDS;
  // 文字や声の波の色
  const INK = {
    red: "#ff6a5c",
    pink: "#ff9fd0",
    white: "#eaf4ff",
    green: "#58d08c",
    yellow: "#ffd440",
    silver: "#c9d2ea",
    blue: "#7aaaff",
    black: "#e39bbd",
    navy: "#8ea2f5",
    brown: "#e8b478",
  };
  const GEM = { "#": "#ffc93a", o: "#8a4c12", w: "#fffbe0" },
    CROWN = { "#": "#ffd040", o: "#7a3c10", w: "#fff8d0", p: "#ff8fc8" },
    STAR = { "#": "#ffd83a", o: "#8a5a10", w: "#fffbe0" },
    LOCK = { "#": "#d8d2ee", o: "#2a2547", w: "#ffffff" },
    SHIELD = { "#": "#f2f8ff", o: "#44639a", w: "#ffffff", p: "#86ccff" };
  // その子の技の印。レッドはゲージなので、ここにはない
  const MARKS = {
    green: [ART.gem, { "#": "#4fdc96", o: "#14563a", w: "#eafff4" }],
    silver: [ART.star, STAR],
    pink: [ART.eye, { "#": "#ffe4f2", o: "#a8397a", w: "#ffffff", p: "#ff8fc8" }],
    yellow: [ART.hand, { "#": "#ffd94a", o: "#7d5a10", w: "#fff6c0" }],
    blue: [ART.flower, { "#": "#7aaaff", o: "#234a9c", w: "#ffffff", p: "#ffe27a" }],
    black: [ART.weight, { "#": "#e39bbd", o: "#4a1a38", w: "#ffd8ea" }],
    navy: [ART.note2, { "#": "#a9bbff", o: "#26307a" }],
    white: [ART.shield, SHIELD],
    brown: [ART.eye, { "#": "#fff2dc", o: "#6a4424", w: "#ffffff", p: "#e8a860" }],
  };
  // 立て札の印(だれの札でもないとき)
  const ICONS = {
    clock: [ART.watch, { "#": "#fffaf0", s: "#ecd8bc", o: "#5a3550", g: "#e8a83a", h: "#5a3550" }],
    light: [ART.shield, SHIELD],
    eye: [ART.eye, { "#": "#fffaf0", o: "#5a3420", w: "#ffffff", p: "#e0a050" }],
    note: [ART.note2, { "#": "#ffb03a", o: "#7a3c10" }],
    echo: [ART.echo, ECHO],
    press: [ART.press, PRESS],
    twin: [ART.bell, pal("#4fd8f0", "#2a3f86")],
    mimic: [ART.mimic, MIMIC],
    wave: [ART.wave, { o: "#3a3266", p: "#8a83ae", w: "#ffffff" }],
    // 声のガラスの字
    ...Object.fromEntries([..."SATB"].map(p => [p, [g.GADGETS.KEYS[p], { "#": "#fffaf0", o: g.CITY.PART[p], k: "#2a2440" }]])),
  };
  const dots = (cv, rows, pal) => {
    cv.width = rows[0].length;
    cv.height = rows.length;
    const c = cv.getContext("2d");
    rows.forEach((r, y) =>
      [...r].forEach((ch, x) => {
        if (pal[ch]) {
          c.fillStyle = pal[ch];
          c.fillRect(x, y, 1, 1);
        }
      }),
    );
    return cv;
  };
  // 正方形のまん中に、同じ大きさのドットで置く
  const fit = (cv, rows, pal) => {
    const n = Math.max(rows.length, rows[0].length) > 16 ? 64 : 16,
      x = Math.floor((n - rows[0].length) / 2),
      y = Math.floor((n - rows.length) / 2),
      t = dots(document.createElement("canvas"), rows, pal);
    cv.width = cv.height = n;
    cv.getContext("2d").drawImage(t, x, y);
    return cv;
  };
  const face = (cv, id) => {
    cv.width = cv.height = 32;
    g.CHARACTERS.draw(cv.getContext("2d"), id, 0, 0, 1);
    return cv;
  };
  const make = (tag, cls = "", html = "") => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    e.innerHTML = html;
    return e;
  };
  // 面の札の絵。空と丘と、助ける2人(助けるまでは灰色)
  const VIEWS = {
    day: { sky: ["#4aa6ea", "#86ccf4", "#c0e6f4", "#f0f0dc", "#ffe4b8"], hill: "#8ad0a0", grass: "#6cc04f", soil: "#a8733f" },
    night: { sky: ["#161a4e", "#212c74", "#34509c", "#4a86ae", "#78b8ba"], hill: "#2c4a8c", grass: "#3c9583", soil: "#5a4a86" },
    dawn: { sky: ["#3a2f7c", "#7a4c9c", "#cc709c", "#f69a88", "#ffd49a"], hill: "#8a5c9a", grass: "#d08a9c", soil: "#7a5078" },
    sky: { sky: ["#2a6cd4", "#58a4f0", "#98d0fa", "#d4eefc", "#ffeedc"], hill: "#f4f9ff", grass: "#62cb92", soil: "#d3c9e2" },
    dusk: { sky: ["#33307f", "#9a4f9e", "#f0788c", "#ffa468", "#ffdc8c"], hill: "#8a5590", grass: "#e4ae9c", soil: "#a05a5c" },
    snow: { sky: ["#121848", "#1a2a68", "#264a8c", "#3f7aae", "#8cc4d8"], hill: "#a8c0ea", grass: "#f4faff", soil: "#6f86c8" },
    lake: { sky: ["#4a9ee8", "#8cccf4", "#d4ecf4", "#26398a", "#1a2468"], hill: "#6f9ade", grass: "#6cc04f", soil: "#a8733f" },
    castle: { sky: ["#2c2a5a", "#4a4080", "#6c58a4", "#a878ac", "#f0b0a0"], hill: "#4a4078", grass: "#c06a7c", soil: "#5a4a80" },
  };
  function picture(cv, no, guests, done, team) {
    const theme = g.LEVEL.STAGES[no].theme,
      C = VIEWS[theme],
      w = (cv.width = 96),
      h = (cv.height = 38),
      c = cv.getContext("2d"),
      box = (x, y, a, b, k) => {
        c.fillStyle = k;
        c.fillRect(x, y, a, b);
      };
    C.sky.forEach((k, i) => box(0, i * 7, w, 10, k));
    if (theme === "night") {
      for (const [x, y] of [[6, 5], [17, 12], [29, 3], [47, 9], [58, 3], [90, 18], [40, 17]]) box(x, y, 1, 1, "#e8f0ff"); // prettier-ignore
      for (let y = -7; y <= 7; y++) {
        const r = Math.round(Math.sqrt(52 - y * y) || 0);
        box(80 - r, 9 + y, r * 2, 1, y > 1 ? "#ffdf9a" : "#fff4cc");
      }
    } else if (theme === "dawn") {
      for (const [x, y] of [[6, 4], [21, 2], [47, 5], [90, 3]]) box(x, y, 1, 1, "#ffe8f0"); // prettier-ignore
      for (let y = -9; y <= 9; y++) {
        const r = Math.round(Math.sqrt(84 - y * y));
        box(48 - r, 26 + y, r * 2, 1, y > 0 ? "#ffd27a" : "#fff0b8");
      }
      // 遠くの時計塔
      for (let i = 0; i < 7; i++) box(82 - i, 2 + i, 2 + i * 2, 1, "#54386e");
      box(77, 9, 12, 28, "#6c4a84");
      box(80, 12, 6, 6, "#ffe9b8");
      box(83, 12, 1, 4, "#54386e");
      box(83, 15, 2, 1, "#54386e");
    } else if (theme === "sky") {
      // 10色の虹と、うかぶ島
      g.ISLES.BOW.forEach(([, k], i) => {
        for (let x = 0; x < w; x++) {
          const r = 44 - i * 1.6,
            d = r * r - (x - 47.5) * (x - 47.5);
          if (d > 0) box(x, Math.round(46 - Math.sqrt(d)), 1, 2, k);
        }
      });
      for (const [x, y, a] of [[2, 12, 13], [82, 9, 11]]) {
        box(x, y, a, 2, C.grass);
        for (let i = 0; i < 4; i++) box(x + 1 + i, y + 2 + i, a - 2 - i * 2, 1, C.soil);
      }
    } else if (theme === "dusk") {
      // 夕日と、色ガラスの窓の塔
      const P = Object.values(g.CITY.PART);
      for (let y = -11; y <= 11; y++) {
        const r = Math.round(Math.sqrt(126 - y * y));
        box(48 - r, 19 + y, r * 2, 1, y > 2 ? "#ffe08a" : "#fff0b4");
      }
      [[0, 11, 13], [81, 8, 14], [15, 20, 8], [72, 18, 8]].forEach(([x, y, a], i) => {
        box(x, y, a, h, "#5a3a68");
        for (let k = 0; k * 2 < a; k++) box(x + k, y - 1 - k, a - k * 2, 1, "#3e2c5e");
        for (let k = 0; k < 9; k++) box(x + (a >> 1) - 3 + (k % 3) * 2, y + 3 + Math.floor(k / 3) * 3, 2, 3, P[(k * 5 + i) % 4]);
      });
    } else if (theme === "snow") {
      // 星と、オーロラのカーテン、とがった雪山
      for (const [x, y] of [[4, 3], [15, 9], [31, 2], [52, 4], [71, 2], [88, 7], [93, 2]]) box(x, y, 1, 1, "#e8f0ff"); // prettier-ignore
      [["#4affb4", 14, 0.13, 0], ["#4ad8ff", 10, 0.1, 2], ["#c98aff", 7, 0.12, 4]].forEach(([k, y, f, p]) => {
        for (let x = 0; x < w; x++) {
          const b = Math.round(y + Math.sin(x * f + p) * 3);
          for (let q = 0; q < 9; q++) {
            c.globalAlpha = 0.55 * (1 - q / 9) * (0.7 + 0.3 * Math.sin(x * 0.9 + p));
            box(x, b - q, 1, 1, k);
          }
        }
      });
      c.globalAlpha = 1;
      [[10, 20, 15], [34, 23, 12], [62, 18, 17], [88, 21, 14]].forEach(([x, y, a]) => { // prettier-ignore
        for (let i = 0; y + i < h; i++) {
          box(x - Math.min(a, i), y + i, Math.min(a, i) * 2 + 1, 1, "#6f8cd0");
          box(x - Math.min(a, i), y + i, Math.max(1, i < 5 ? i * 2 + 1 : Math.min(a, i)), 1, i < 5 ? "#ffffff" : "#8aa6e0");
        }
      });
    } else if (theme === "lake") {
      // 上は昼の湖、下は、水面に映る夜の湖。どちらにも、雪をかぶった山
      C.sky.forEach((k, i) => box(0, [0, 7, 13, 19, 27][i], w, [7, 6, 6, 8, 11][i], k));
      for (const [x, y] of [[5, 34], [18, 30], [33, 35], [62, 33], [79, 29], [91, 35]]) box(x, y, 1, 1, "#e8f0ff"); // prettier-ignore
      for (let i = 0; i < 15; i++) {
        const r = Math.round(4 + i * i * 0.13 + i * 0.8);
        box(48 - r, 4 + i, r * 2, 1, i < 5 ? "#ffffff" : "#5f8fd8");
        box(48 - r, 34 - i, r * 2, 1, i < 5 ? "#b8ccff" : "#34489c");
      }
    } else if (theme === "castle") {
      // 夜明け前の城。10の窓が、2人組ずつ、まん中のまるい窓をかこむ
      for (const [x, y] of [[4, 4], [13, 9], [24, 2], [73, 3], [84, 8], [92, 2]]) box(x, y, 1, 1, "#e8f0ff"); // prettier-ignore
      for (const [x, y, a] of [[2, 16, 10], [84, 16, 10], [17, 9, 10], [69, 9, 10]]) {
        box(x, y, a, h, "#8c84ac");
        box(x, y, 1, h, "#b4acd0");
        for (let k = 0; k * 2 < a; k++) box(x + k, y - 1 - k, a - k * 2, 1, "#4a3c78");
      }
      box(27, 5, 42, h, "#a49cc0");
      for (let k = 0; k < 6; k++) box(27 + k * 8, 3, 4, 2, "#a49cc0");
      const lit = k => (done ? g.ISLES.BOW[k][1] : k === 4 ? "#ff6a6a" : ["#4c4468", "#5c547c"][k % 2]);
      for (let i = 0; i < 4; i++) for (const m of [0, 1]) box([4, 8, 19, 23][i] + (m ? [69 + 13, 69 + 13, 52, 52][i] : 0), i < 2 ? 20 : 13, 2, 5, lit(i * 2 + m));
      for (let y = -6; y <= 6; y++)
        for (let x = -6; x <= 6; x++) {
          const d = Math.hypot(x, y);
          if (d <= 6.4) box(48 + x, 13 + y, 1, 1, d > 5.4 ? "#ffd766" : d < 1.5 ? "#fff0b0" : lit(Math.floor((Math.atan2(y, x) / 6.2832 + 0.5) * 9.99)));
        }
    } else for (const [x, y, a] of [[4, 7, 14], [8, 5, 8], [66, 4, 18], [72, 2, 8]]) box(x, y, a, 3, "#ffffff"); // prettier-ignore
    if (!["dusk", "snow", "lake", "castle"].includes(theme)) for (let x = 0; x < w; x++) box(x, Math.round(28 + Math.sin(x * 0.11 + no) * 2.4 + Math.sin(x * 0.29) * 1.2), 1, h, C.hill); // prettier-ignore
    if (theme !== "lake") {
      box(0, 33, w, 2, C.grass);
      box(0, 35, w, 3, C.soil);
    } else guests = team; // さかさまの湖: 4人と、水面に映る4人
    // 街の面: 4人が、声部の色のガラスに、1人ずつのる
    if (theme === "dusk") {
      box(12, 32, 72, 6, C.sky[2]);
      [..."SATB"].forEach((p, i) => {
        box(13 + i * 18, 31, 16, 5, g.CITY.PART[p]);
        box(13 + i * 18, 31, 16, 1, "#fff4d8");
      });
      guests = team;
    }
    // こだまの谷: 先頭の子と、おくれてついてくる、青いこだま
    if (theme === "snow") guests = [team[0], team[0], team[0]];
    // 音のない城: はじめは、1人だけ。クリアすると、10人
    if (theme === "castle" && !done) guests = team;
    // 助ける2人。いなければ、10人の合唱(うしろに5人、前に5人)
    const crowd = guests.length ? guests : ["green", "blue", "navy", "black", "brown", "red", "yellow", "white", "pink", "silver"];
    crowd.forEach((id, i) => {
      const t = face(document.createElement("canvas"), id);
      if (!done && theme !== "castle") {
        const q = t.getContext("2d"),
          d = q.getImageData(0, 0, 32, 32);
        for (let k = 0; k < d.data.length; k += 4) {
          const v = d.data[k] * 0.3 + d.data[k + 1] * 0.59 + d.data[k + 2] * 0.11;
          d.data[k] = d.data[k + 1] = v * 0.8;
          d.data[k + 2] = v * 0.86;
        }
        q.putImageData(d, 0, 0);
      }
      if (theme === "snow") {
        if (i < 2) {
          const q = t.getContext("2d");
          q.globalCompositeOperation = "source-atop";
          q.fillStyle = done ? "rgba(120,226,255,.62)" : "rgba(150,170,220,.5)";
          q.fillRect(0, 0, 32, 32);
        }
        c.globalAlpha = [0.4, 0.7, 1][i];
        c.drawImage(t, 4 + i * 27, 3);
        c.globalAlpha = 1;
      } else if (theme === "lake") {
        const x = 1 + i * 21;
        c.drawImage(t, 0, 0, 32, 20, x, -1, 32, 20);
        c.save();
        c.translate(0, 39);
        c.scale(1, -1);
        c.drawImage(t, 0, 0, 32, 20, x, 0, 32, 20);
        c.restore();
        if (i === 3) {
          c.globalAlpha = 0.42;
          box(0, 19, w, 19, "#1c2a80");
          c.globalAlpha = 1;
          for (let k = 0; k < 24; k++) box(k * 4 + ((k * 7) % 3), 19, 2, 1, "#ffffff");
        }
      } else if (theme === "dusk") c.drawImage(t, 5 + i * 18, -1);
      else if (theme === "castle" && !done) c.drawImage(t, 32, 4);
      else if (guests.length) c.drawImage(t, i ? 50 : 14, 3);
      else if (i < 5) c.drawImage(t, 3 + i * 14.5, -1);
      else c.drawImage(t, -2 + (i - 5) * 17, 13);
    });
  }
  const time = s => {
    s = Math.round(s);
    return `<b>${Math.floor(s / 60)}</b>分<b>${String(s % 60).padStart(2, "0")}</b>秒`;
  };
  // つまみ e(左右に動かす input)。動かしたときに move、放したときに drop。
  // マウスで放したら、矢印キーで動かないようにもどす。色のつく長さは paint(割合) で
  function slide(e, move, drop = () => {}) {
    let mouse = false;
    e.addEventListener("pointerdown", () => (mouse = true));
    e.addEventListener("input", move);
    e.addEventListener("change", () => {
      drop();
      if (mouse) e.blur();
      mouse = false;
    });
  }
  const lock = () => dots(make("canvas", "lock"), ART.lock, LOCK);
  const crown = ok => dots(make("canvas", ok ? "got" : ""), ART.crown, CROWN);
  const both = ids => ids.map(id => NAMES[id]).join("と");
  // 声の波を1本の線でかく。d は音の並び(なければ、まっすぐな線。step は、点の間かく)
  function line(x, d, color, step = 1) {
    const { width: w, height: h } = x.canvas,
      mid = h / 2;
    x.clearRect(0, 0, w, h);
    x.fillStyle = color;
    if (!d) {
      for (let i = 0; i < w; i += step) x.fillRect(i, mid, 1, 1);
      return;
    }
    let z = 0;
    while (z < 400 && !(d[z] <= 0 && d[z + 1] > 0)) z++;
    let py = mid;
    for (let i = 0; i < w; i++) {
      const y = Math.round(mid - Math.max(-1, Math.min(1, d[Math.min(1023, z + i * 9)] * 3.2)) * (mid - 0.6)),
        a = Math.min(y, py),
        e = Math.max(y, py);
      x.fillRect(i, a, 1, Math.max(1, e - a));
      py = y;
    }
  }

  function create(root, on) {
    const box = $("#voices", root),
      count = $("#count b", root),
      sign = $("#sign", root),
      signC = $("canvas", sign),
      signP = $("p", sign),
      signB = $(".parts", sign),
      mute = $("#mute", root),
      cards = $("#select .cards", root),
      team = $("#select .team", root),
      hands = $("#select .hand", root),
      go = $("#go", root),
      crowns = $("#crowns", root),
      levels = $("#levels", root),
      loud = $("#loud", root);
    dots($("#count canvas", root), ART.gem, GEM);
    let rows = {},
      shown = "",
      last = -1,
      tick = 0,
      touch = false,
      tired = false, // 立て札の前で、レッドが力を使いきったか
      wards = 0;
    // ホワイトからもらった守りの数。4人の声の下に出す
    const met = new Set(); // 立て札の「声部の札」で、もう先頭に出した声部
    const ward = make("div", "ward", "<span>守り</span>");
    ward.hidden = true;
    for (let i = 0; i < g.SIM.K.wards; i++) ward.append(dots(make("canvas"), ART.shield, SHIELD));
    const pulse = (el, c) => {
      el.classList.remove(c);
      void el.offsetWidth;
      el.classList.add(c);
    };
    for (const k in CREDIT) $("#about ." + k).textContent = CREDIT[k];
    for (const b of root.querySelectorAll("button[data-do]"))
      b.addEventListener("click", e => {
        e.currentTarget.blur();
        on[b.dataset.do]();
      });

    // ---- 音量。休む画面と、右上の「音量」のボタンで開く小さな欄の、2か所に同じつまみを出す ----
    const knobs = { music: [], fx: [] };
    for (const e of root.querySelectorAll(".mixer"))
      for (const [k, name] of [
        ["music", "曲"],
        ["fx", "効果音"],
      ]) {
        const row = make("label", "", `<span>${name}</span><input class="vol" type="range" min="0" max="100" step="10"><b></b>`),
          i = $("input", row);
        slide(
          i,
          () => {
            on.volume(k, i.value / 100);
            volumes({ [k]: i.value / 100 });
          },
          () => on.volumeSet(k),
        );
        knobs[k].push(row);
        e.append(row);
      }
    // 今の音量(0〜1)を、つまみにうつす
    function volumes(v) {
      for (const k in v)
        for (const row of knobs[k]) {
          const n = Math.round(v[k] * 100),
            i = $("input", row);
          i.value = n;
          i.style.setProperty("--v", n + "%");
          $("b", row).textContent = n;
        }
    }
    const drop = v => {
      levels.hidden = !v;
      loud.setAttribute("aria-expanded", v);
    };
    loud.addEventListener("click", () => {
      loud.blur();
      drop(levels.hidden);
    });
    addEventListener("pointerdown", e => {
      if (!levels.hidden && !e.target.closest("#levels, #loud")) drop(false);
    });

    // その子のあとに代われる、同じ声部の子(キーを押すたびに出てくる順)
    const others = (S, id) => {
      const L = [];
      for (let q = g.SIM.nextOf(S, id); q && q !== id; q = g.SIM.nextOf(S, q)) L.push(q);
      return L;
    };
    // ---- 遊んでいる間の、4人の声の欄。右はしの小さい顔は、代われる子 ----
    const blank = (p, name) => {
      const b = make("div", "voice blank", `${cap(p)}<span class="face">?</span><span class="name">${name}</span>`);
      rows[p] = { b, was: "" };
      return b;
    };
    // 声部の全員が、もう窓に入っている欄。みんなが窓に入ったあとは、キーを押すと、窓から歌う
    const distant = (p, name, ids) => {
      const b = make(
        "button",
        "voice window",
        `${cap(p)}<canvas class="face"></canvas><span class="name">${name}</span><canvas class="wave" width="40" height="12"></canvas><span class="skill"></span><span class="pals"></span>`,
      );
      b.type = "button";
      b.tabIndex = -1;
      b.style.setProperty("--c", INK[ids[0]]);
      b.setAttribute("aria-label", `${name}は、窓で歌っている`);
      b.addEventListener("pointerdown", e => {
        e.preventDefault();
        on.swap(p);
      });
      face($(".face", b), ids[0]);
      for (const id of ids.slice(1)) $(".pals", b).append(face(make("canvas", "on"), id));
      rows[p] = { b, c: $(".wave", b).getContext("2d"), id: ids[0], was: "", color: INK[ids[0]], away: true };
      return b;
    };
    function voices(S, fresh) {
      box.innerHTML = "";
      rows = {};
      PARTS.forEach(({ p, name }, i) => {
        const id = S.crew.length ? S.team.find(id => g.SIM.CAST[id] === p) : S.team[i];
        const there = S.posts.filter(q => q.on && g.SIM.CAST[q.id] === p).map(q => q.id);
        if (!id) return box.append(there.length ? distant(p, name, there) : blank(p, name)); // 音のない城では、まだ会えていない声部がある
        const rest = others(S, id),
          b = make(
            "button",
            "voice" + (id === fresh ? " new" : ""),
            `${cap(p)}<canvas class="face"></canvas><span class="name">${name}</span><canvas class="wave" width="40" height="12"></canvas><span class="skill"></span>`,
          );
        b.type = "button";
        b.tabIndex = -1;
        b.style.setProperty("--c", INK[id]);
        b.setAttribute("aria-label", `${NAMES[id]}(${name})を先頭に${rest.length ? `。もう一度押すと、${NAMES[rest[0]]}に代わる` : ""}`);
        b.addEventListener("pointerdown", e => {
          e.preventDefault();
          on.swap(p);
        });
        face($(".face", b), id);
        // 技が使えるかどうか
        const skill = $(".skill", b);
        if (id === "red") skill.append(make("i"));
        else {
          const q = dots(make("canvas", id === "silver" ? "mark star" : "mark"), ...MARKS[id]);
          q.style.width = q.width * 3 + "px";
          q.style.height = q.height * 3 + "px";
          skill.append(q);
        }
        const pals = make("span", "pals");
        for (const id of rest) {
          const q = face(make("canvas"), id);
          q.dataset.id = id;
          q.classList.toggle("on", S.friends.includes(id)); // もう行列にいる子
          pals.append(q);
        }
        b.append(pals);
        box.append(b);
        const w = $(".wave", b);
        rows[p] = { b, w, c: w.getContext("2d"), skill, id, was: "", level: -1, color: INK[id], fresh: id === fresh };
      });
      box.append(ward);
    }
    // 立て札の下にならべる、4つの声部の札。キー・顔・声部・名前。gray なら、はじめは灰色で、先頭に出した声部から、色がつく
    function parts(S, gray) {
      signB.innerHTML = "";
      PARTS.forEach(({ p, name }, i) => {
        const id = S.team[i],
          b = make("div", "", `<canvas></canvas><span>${cap(p)}${name}</span><b>${NAMES[id]}</b>`);
        if (S.order[0] === id) met.add(p);
        b.style.setProperty("--c", INK[id]);
        b.classList.toggle("lead", S.order[0] === id);
        b.classList.toggle("met", !gray || met.has(p));
        face($("canvas", b), id);
        signB.append(b);
      });
    }
    // その子の技の、たまり具合(0〜1)。1 なら、今すぐ使える
    const POWER = {
        red: S => (S.order[0] === "red" ? S.dashT / g.SIM.DASH : S.ch.red.charge),
        green: S => +!(S.order[0] === "green" && S.air2), // 首飾りの玉が、残っているか
        silver: S => +S.ch.silver.star,
        yellow: S => +(S.order[0] !== "yellow" || !!S.aim || !!S.hand), // とどく所に、用のある物があるか
        blue: S => +(g.SIM.under(S) === g.LEVEL.EARTH), // 足もとが、土か
        white: S => +(!S.kindle && S.ward < g.SIM.K.wards), // 次の光を、ともせるか
        brown: S => +!S.scowl,
      },
      power = (S, id) => (POWER[id] ? POWER[id](S) : 1);
    // 毎コマ: 声の波と、技のたまり具合
    function frame(S, wave) {
      if (S.n !== last) {
        if (last >= 0) pulse($("#count", root), "up");
        last = S.n;
        count.textContent = S.n;
        const u = Math.min(1, S.n / S.L.stage.goal);
        $("#count", root).style.setProperty("--p", u * 100 + "%");
        $("#count", root).classList.toggle("done", u === 1); // 目標の数まで集めた
      }
      const id = S.phase === "play" ? S.sign : null;
      if (id === null || S.order[0] !== "red") tired = false;
      else if (!S.dashT && S.ground) tired = true;
      const key = id === null ? "" : [id, tired, S.order[0], ...S.team].join();
      if (key !== shown) {
        shown = key;
        const w = g.WORDS.sign(S.L.no, id, S.team, { spent: tired, first: S.order[0] });
        if (w) {
          const one = w.who.length === 1,
            icon = ICONS[w.icon];
          signP.innerHTML = w.html;
          sign.classList.toggle("wide", w.parts);
          if (w.parts) parts(S, w.gray);
          sign.classList.toggle("plain", !one && !icon);
          if (one) face(signC, w.who[0]);
          else if (icon) fit(signC, ...icon);
        }
        sign.classList.toggle("on", !!w);
      }
      if (S.ward !== wards) {
        if (S.ward > wards) pulse(ward, "up");
        wards = S.ward;
        ward.hidden = !wards;
        [...ward.querySelectorAll("canvas")].forEach((q, i) => (q.hidden = i >= wards));
      }
      box.classList.toggle("mute", S.mute); // 音をすいこむ雪の中では、どの技の印も、うすくなる
      const odd = ++tick % 2;
      for (const p in rows) {
        const r = rows[p],
          c = r.id && S.ch[r.id];
        if (r.away) {
          const cls = "voice window" + (S.posts.every(q => q.on) ? " open" : "");
          if (cls !== r.was) r.b.className = r.was = cls;
          if (!odd) line(r.c, wave(Object.keys(S.seats).find(q => S.seats[q] === r.id)), r.color);
          continue;
        }
        if (!c) continue;
        const here = c.state === "line",
          v = power(S, r.id),
          cls = "voice" + (here ? (S.order[0] === r.id ? " lead" : "") : " gone") + (v >= 1 ? " full" : "") + (r.fresh ? " new" : "");
        if (cls !== r.was) r.b.className = r.was = cls;
        if (v !== r.level) {
          r.level = v;
          if (r.id === "red") r.skill.firstChild.style.transform = `scaleX(${v.toFixed(2)})`;
          else r.skill.firstChild.classList.toggle("on", v > 0);
        }
        // ネイビーの音符は、先頭にいる間、拍に合わせてふくらむ
        if (r.id === "navy") {
          const b = S.beat - Math.floor(S.beat);
          r.skill.firstChild.style.scale = S.order[0] === "navy" ? (0.85 + 0.4 * Math.pow(1 - b, 3)).toFixed(2) : "";
        }
        if (odd) continue;
        if (here) line(r.c, wave(Object.keys(S.seats).find(q => S.seats[q] === r.id)), r.color);
        else line(r.c, null, "#77738a", 3);
      }
    }
    function event(e, S) {
      if (e.k === "swap" && e.from) voices(S, e.id);
      else if (e.k === "regroup") voices(S);
      else if (e.k === "nobody") {
        rows[e.part].was = "";
        pulse(rows[e.part].b, "no");
      } else if (e.k === "treasure") {
        crowns.children[e.i].className = "got";
        pulse(crowns.children[e.i], "new");
      } else if (e.k === "meet") for (const q of box.querySelectorAll(".pals canvas")) if (e.ids.includes(q.dataset.id)) pulse(q, "on");
    }
    const show = (name, v = true) => {
      $("#" + name, root).hidden = !v;
      drop(false);
    };

    // ---- タイトル ----
    const letters = [...root.querySelectorAll("#title h1 span")],
      start = $("#start", root),
      names = $("#title .singers", root);
    let lit = 0;
    PARTS.forEach(({ p, name }) => {
      const id = g.SIM.TEAM.find(id => g.SIM.CAST[id] === p),
        b = make("div", "singer", `${cap(p)}${name}`);
      b.style.setProperty("--c", INK[id]);
      names.append(b);
    });
    // 題の文字は、その声が加わったときに、色がつく。bar は、曲がはじまって何小節たったか
    function light(bar) {
      const { B, T, A, S } = g.SONG.TITLE.enter,
        n = [B, T, T + 0.25, A, S].filter(t => bar >= t).length;
      if (n === lit) return;
      lit = n;
      letters.forEach((e, i) => e.classList.toggle("on", i < n));
    }
    // 幕が上がったか
    function curtain(up) {
      $("#title", root).classList.toggle("up", up);
      start.dataset.label = up ? "はじめる" : "幕を上げる";
      if (!start.disabled) start.textContent = start.dataset.label;
      if (!up) light(-1);
    }
    // 歌っている子の足もとに、声部の名前を出す。at(p) は画面の中の場所(0〜1)と、もう着いたか
    function singers(at) {
      PARTS.forEach(({ p }, i) => {
        const b = names.children[i],
          q = at(p);
        b.classList.toggle("on", q.on);
        put(b, q);
      });
    }
    const put = (b, q) => {
      b.style.left = (q.x * 100).toFixed(2) + "%";
      b.style.top = (q.y * 100).toFixed(2) + "%";
    };

    // ---- 面をえらぶ画面 ----
    // o: no 選んでいる面、team 4人、list 面ごとの { team, guests, best, marks, finds 見つけた宝の番号, total, open 開いているか }、
    //    swaps 声部ごとの「代われる子」、alone 1人で始まる面か。まだ開いていない面は、番号とかぎだけにして、名前も絵も出さない
    function select({ no, team: ids, list, swaps, alone }) {
      cards.innerHTML = "";
      list.forEach((q, i) => {
        const done = q.best !== undefined,
          b = make(
            "button",
            "stage" + (i === no ? " on" : "") + (q.open ? "" : " shut"),
            `<canvas></canvas><b><i>${i + 1}</i>${q.open ? g.LEVEL.STAGES[i].name.replace("の", "の<wbr>") : "？？？"}</b><span>${
              !q.open
                ? `${i}面クリアで<wbr>開く`
                : done
                  ? `${"★".repeat(q.marks)}${"☆".repeat(3 - q.marks)} <small>${time(q.best).replace(/<\/?b>/g, "")}</small>`
                  : q.guests.length
                    ? `${both(q.guests).replace("と", "と<wbr>")}を<wbr>助けにいこう`
                    : AIM[i]
            }</span>`,
          );
        b.type = "button";
        b.setAttribute("aria-pressed", i === no);
        if (!q.open) b.append(lock());
        else picture($("canvas", b), i, q.guests, done, q.team);
        if (done) {
          const row = make("em", "crowns");
          row.setAttribute("aria-label", `宝 ${q.finds.length}/${q.total}`);
          for (let k = 0; k < q.total; k++) row.append(crown(q.finds.includes(k)));
          b.append(row);
        }
        b.addEventListener("click", e => {
          e.currentTarget.blur();
          on.stage(i);
        });
        cards.append(b);
      });
      team.innerHTML = "";
      PARTS.forEach(({ p, name }, i) => {
        const id = alone ? ids.find(id => g.SIM.CAST[id] === p) : ids[i];
        if (!id) return;
        const to = swaps[p],
          b = make(
            to ? "button" : "div",
            "member",
            `<b>${NAMES[id]}</b><span class="part">${cap(p)}${name}</span><span class="can">${SKILL[id]}</span>${to ? `<span class="swap">⇄ ${NAMES[to]}</span>` : ""}`,
          );
        b.style.setProperty("--c", INK[id]);
        if (to) {
          b.type = "button";
          b.setAttribute("aria-label", `${name}を${NAMES[to]}に代える`);
          b.addEventListener("click", e => {
            e.currentTarget.blur();
            on.member(p);
          });
        }
        team.append(b);
      });
      // キーの説明は、代われる声部だけ
      go.dataset.label = alone ? "1人ではじめる" : "この4人ではじめる";
      if (!go.classList.contains("wait")) go.textContent = go.dataset.label;
      const can = PARTS.filter(({ p }) => swaps[p]);
      hands.hidden = !can.length && !alone;
      hands.innerHTML = alone
        ? "はじめは、1人だけ。9人は、城の中で待っている。"
        : can.map(({ p }) => cap(p)).join("") + " メンバーをえらぶ";
    }
    // まだ開いていない面 n をえらぼうとした
    const shut = n => cards.children[n] && pulse(cards.children[n], "no");
    // 入り口のボタンと、数字キーの案内。stages 開いている面の数、juke と end は、ジュークボックスとエンディングが開いているか
    function doors({ stages, juke, end }) {
      const each = (s, f) => root.querySelectorAll(s).forEach(f);
      each('[data-do="juke"]', e => (e.hidden = !juke));
      each('.exits [data-do="ending"], .keys .to-end', e => (e.hidden = !end));
      each(".keys .to-stage", e => {
        e.hidden = stages < 2;
        e.querySelector("kbd:last-of-type").textContent = stages;
      });
    }
    // 4人の足もとに、名前の札を合わせる。at(i) は画面の中の場所(0〜1)
    function feet(at) {
      [...team.children].forEach((b, i) => put(b, at(i)));
    }

    // ---- 休む画面。先頭に出せる子の技を、声部ごとに ----
    function rest(S) {
      const box = $("#pause .book", root),
        can = S.crew.length ? S.crew : S.roster; // 音のない城では、もう会えた子だけ
      box.innerHTML = "";
      for (const { p, name } of PARTS) {
        const col = make("div", "", `<h4>${cap(p)}${name}</h4>`);
        for (const id of Object.keys(g.SIM.CAST).filter(id => g.SIM.CAST[id] === p && can.includes(id))) {
          const e = make(
            "div",
            "who",
            `<canvas></canvas><b>${NAMES[id]}</b><span>${SKILL[id]}</span><p>${HOW[id].replace(/_/g, "<wbr>")}</p>`,
          );
          e.style.setProperty("--c", INK[id]);
          e.classList.toggle("on", S.order[0] === id);
          face($("canvas", e), id);
          col.append(e);
        }
        if (!col.querySelector(".who")) col.append(make("p", "", "まだ、会えていない"));
        box.append(col);
      }
      const n = S.treasures.filter((q, i) => q.got || S.known?.has(i)).length;
      $("#pause .aim", root).innerHTML =
        `<span>かけら <b>${S.n}</b>/${S.L.stage.goal}</span> <span>宝 <b>${n}</b>/${S.treasures.length}</span>`;
    }

    // ---- 結果 ----
    // r: { no 面, all, gems, goal, time, lost, popped, team 4人, guests, ten 途中で加わる面なら、歌った全員, first はじめてのクリアか,
    //      best 前の記録, finds, total, whole この面の宝がそろったか, every ぜんぶの面の宝がそろったか, next 次の面の名前(なければ false),
    //      juke ジュークボックスが開いているか, full 10人が、いま、そろったか }
    function result(r) {
      const names = both(r.guests);
      $("#result h2", root).innerHTML = DONE[r.no]
        ? DONE[r.no][+!r.first]
        : r.ten
          ? r.first
            ? "<span>10人の合唱が、</span><span>できあがった</span>"
            : "<span>10人の歌が、</span><span>また空にひびいた</span>"
          : r.first
            ? `<span>${names}が、</span><span>合唱に加わった</span>`
            : `<span>${names}も、</span><span>いっしょに歌った</span>`;
      const pair = $("#result .pair", root);
      pair.innerHTML = "";
      pair.classList.toggle("ten", !!r.ten);
      for (const id of r.ten || (names ? r.guests : r.team)) pair.append(face(make("canvas"), id));
      const ul = $("#result .stars", root);
      ul.innerHTML = "";
      for (const [t, ok, art, pal] of [
        ["ゴールした", true, ART.bell, GEM],
        [`${r.ten ? 10 : 4}人そろって<br>歌えた`, r.all, ART.note2, { "#": "#ff8fc8", o: "#7a2a5a" }],
        [`かけらを${r.goal}こ<br>集めた`, r.gems >= r.goal, ART.gem, GEM],
        [`見つけた宝<br>${r.finds}/${r.total}`, r.finds >= r.total, ART.crown, CROWN],
      ]) {
        const li = make("li", ok ? "got" : "", t);
        li.prepend(dots(make("canvas"), art, pal));
        ul.append(li);
      }
      $("#result dl", root).innerHTML =
        `<div><dt>時間</dt><dd>${time(r.time)}</dd></div><div><dt>はぐれた</dt><dd><b>${r.lost}</b>回</dd></div><div><dt>消した雑音</dt><dd><b>${r.popped}</b>こ</dd></div><div><dt>かけら</dt><dd><b>${r.gems}</b>こ</dd></div>` +
        (r.best ? `<div><dt>前のいちばん</dt><dd>${time(r.best)}</dd></div>` : "");
      $("#next", root).hidden = !r.next;
      $("#epilogue", root).hidden = !!r.next; // さいごの面のあとは、エンディングへ
      // 助けた子は、タイトルの合唱にも加わる
      $("#result .tail", root).innerHTML =
        (r.first && names ? `<span>${names}は、タイトルの舞台でも</span><span>いっしょに歌うよ。</span><br>` : "") +
        (r.full ? "<span>10人が、そろった！</span><span>ジュークボックスで、</span><span>みんなの歌が聴ける。</span><br>" : "") +
        (r.every
          ? "<span>宝が、ぜんぶそろった！</span><span>タイトルの題が、金色にかわる。</span><br>"
          : r.whole
            ? `<span>宝がそろった！</span><span>${r.juke ? "ジュークボックスで、" : "10人がそろったら、"}</span><span>この曲のオルゴールが聴ける。</span><br>`
            : "") +
        (r.first && r.next ? `<span>${r.no + 2}面「${r.next}」が、開いた。</span>` : "") +
        (r.next ? "" : "<span>さあ、みんなで歌いながら、</span><span>はじまりの丘へ帰ろう。</span>");
      show("result");
    }
    return {
      frame,
      event,
      show,
      select,
      shut,
      doors,
      feet,
      rest,
      volumes,
      result,
      curtain,
      // 宝をぜんぶ見つけたら、題の字が金色に
      golden(v) {
        $("#title", root).classList.toggle("golden", v);
      },
      letters: light,
      singers,
      // 新しく始めるとき
      reset(S) {
        voices(S);
        last = -1;
        shown = "";
        tired = false;
        met.clear();
        wards = 0;
        ward.hidden = true;
        sign.classList.remove("on");
        $("#count small", root).textContent = "/" + S.L.stage.goal;
        // 宝の枠。前に見つけた宝は、うすい色で
        crowns.innerHTML = "";
        S.treasures.forEach((q, i) => {
          const c = crown();
          if (S.known?.has(i)) c.className = "old";
          crowns.append(c);
        });
      },
      touch(v) {
        if (v !== touch) {
          touch = v;
          root.classList.toggle("touch", v);
          on.resize();
        }
      },
      get isTouch() {
        return touch;
      },
      play(v) {
        root.classList.toggle("play", v);
        on.resize();
      },
      muted(v) {
        mute.textContent = v ? "音 切" : "音 入";
        mute.setAttribute("aria-pressed", v);
      },
      // 声ができるまで、待ってもらう(p は 0〜1)
      loading(p, waiting) {
        for (const id of ["start", "go", "next"]) {
          const b = $("#" + id, root);
          b.classList.toggle("wait", waiting);
          b.style.setProperty("--p", Math.round(p * 100) + "%");
          b.textContent = waiting ? "発声練習中…" : b.dataset.label;
        }
      },
      ready() {
        start.disabled = false;
        start.textContent = start.dataset.label;
      },
      broken(t) {
        const b = $("#broken", root);
        b.textContent = t;
        b.hidden = false;
      },
    };
  }
  g.UI = { create, INK, face, make, line, slide, lock };
})(globalThis);
