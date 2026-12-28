/* ゲームパッド。ボタンやスティックを、キーを押したのと同じことにして、input.js と main.js へわたす。
   遊んでいる間は、スティックか十字キーで歩き、下のボタン(A)でジャンプ。肩の4つのボタンが、S・A・T・B。
   ほかの画面では、十字キーでボタンをえらび、A で押す。右のボタン(B)で、もどる。START は、休む・はじめる */
(function (g) {
  const PLAY = { 0: "Space", 1: "Space", 2: "Space", 3: "Space", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight", 8: "KeyP", 9: "KeyP" },
    SHOULDER = { 4: "KeyS", 6: "KeyA", 5: "KeyT", 7: "KeyB" },
    MENU = { 0: "Yes", 1: "Escape", 8: "Escape", 9: "Enter", 12: "ArrowUp", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight" },
    DIR = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  // mode() いまの画面、playing() 動かしているところか
  function create(root, { mode, playing }) {
    let was = new Set(), // 前のコマで押していたボタン
      sent = new Set(), // キーとして押したままにしている物
      stale = new Set(), // 前の画面から、押したままのボタン
      menu = null, // 前のコマは、えらぶ画面だったか
      lean = [0, 0], // スティックをたおしている向き
      again = 0; // 十字キーを押しつづけたとき、次に動くまで
    const send = (type, code) => dispatchEvent(new KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
    // 押しているボタンの番号。スティックは、十字キーとしてかぞえる
    function read() {
      let list = [];
      try {
        list = [...(navigator.getGamepads?.() || [])].filter(p => p?.connected);
      } catch (e) {} // ページの枠が、ゲームパッドを許していない
      const on = new Set();
      for (const p of list) {
        p.buttons.forEach((b, i) => (b.pressed || b.value > 0.4) && on.add(i));
        // たおしはじめは大きめに、もどしは小さめに見て、ふらつかないように
        for (const [i, minus, plus] of [
          [0, 14, 15],
          [1, 12, 13],
        ]) {
          // prettier-ignore
          const v = p.axes[i] || 0;
          lean[i] = Math.abs(v) > (lean[i] ? 0.25 : i ? 0.65 : 0.4) ? Math.sign(v) : 0;
          if (lean[i]) on.add(lean[i] < 0 ? minus : plus);
        }
      }
      return on;
    }
    const seen = e => !e.disabled && e.getClientRects().length > 0 && !e.closest("[hidden]"),
      sheet = () => [...root.querySelectorAll(".sheet:not([hidden])")].at(-1),
      parts = () => [...(sheet()?.querySelectorAll('button, input[type="range"]') || [])].filter(seen),
      held = () => (parts().includes(document.activeElement) ? document.activeElement : null);
    // えらんでいるボタンから見て、その向きに、いちばん近いボタンへ
    function move([dx, dy]) {
      const L = parts(),
        now = held(),
        mid = e => {
          const r = e.getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        };
      if (!now) return (L.find(e => e.classList.contains("big")) || L[0])?.focus();
      if (now.type === "range" && dx) {
        dx > 0 ? now.stepUp() : now.stepDown();
        for (const k of ["input", "change"]) now.dispatchEvent(new Event(k, { bubbles: true }));
        return;
      }
      const [x, y] = mid(now);
      let best = null,
        near = 1e9;
      for (const e of L) {
        const [a, b] = mid(e),
          far = (a - x) * dx + (b - y) * dy,
          off = Math.abs((a - x) * dy) + Math.abs((b - y) * dx);
        if (e !== now && far > 6 && far + off * 2.5 < near) {
          near = far + off * 2.5;
          best = e;
        }
      }
      best?.focus();
    }
    function press(c) {
      const m = mode(),
        now = held();
      if (c === "Yes") {
        if (now?.matches("button")) now.click();
        else send("keydown", m === "ending" && !sheet()?.classList.contains("done") ? "Space" : "Enter");
      } else if (!DIR[c]) send("keydown", c);
      // 面をえらぶ画面の左右は、面を移る。エンディングでは、場面を移る
      else if (DIR[c][0] && ((m === "select" && !now) || m === "ending")) send("keydown", c);
      else move(DIR[c]);
    }
    function frame(dt) {
      const on = read(),
        still = !playing();
      if (on.size) {
        root.classList.add("pad");
        // ブラウザは、キーかクリックがあるまで音を出させてくれない。ゲームパッドだけでは足りないので、そのことを知らせる
        root.classList.toggle("silent", navigator.userActivation?.hasBeenActive === false);
      }
      // 画面が変わったときに押したままのボタンは、はなすまで数えない。遊びはじめに歩く向きだけは、そのまま
      if (still !== menu) {
        for (const c of sent) send("keyup", c);
        sent = new Set();
        menu = still;
        stale = new Set([...on].filter(i => still || i < 14));
      }
      for (const i of stale) if (!on.has(i)) stale.delete(i);
      const live = [...on].filter(i => !stale.has(i));
      if (still) {
        for (const i of live) {
          const c = MENU[i] || SHOULDER[i];
          if (!c) continue;
          if (!was.has(i)) {
            if (DIR[c]) again = 0.4;
            press(c);
          } else if (DIR[c] && (again -= dt) <= 0) {
            again = 0.13;
            press(c);
          }
        }
      } else {
        const now = new Set(live.map(i => PLAY[i] || SHOULDER[i]).filter(Boolean));
        for (const c of sent) if (!now.has(c)) send("keyup", c);
        for (const c of now) if (!sent.has(c)) send("keydown", c);
        sent = now;
      }
      was = new Set(live);
    }
    // キーやマウスを使ったら、ゲームパッドの案内は、しまう
    for (const t of ["keydown", "pointermove"]) addEventListener(t, e => e.isTrusted && root.classList.remove("pad"));
    return { frame };
  }
  g.PAD = { create };
})(globalThis);
