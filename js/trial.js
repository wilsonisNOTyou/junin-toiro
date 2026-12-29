/* 試作の切りかえ。?try=lake を付けて開いたときだけ、さかさまの湖の、画面の返し方と、水面をくぐる音をえらべる */
(function (g) {
  if (!/[?&]try=lake\b/.test(g.location?.search || "")) return;
  const SETS = [
    { key: "KeyC", cap: "C", name: "画面", list: ["今", "1 返さない", "2 やわらかく"] },
    { key: "KeyV", cap: "V", name: "音", list: ["今", "1 ぽちゃん", "2 どぷん", "3 ハープ", "4 水切り"] },
  ];
  function create({ audio, view, playing }) {
    const box = document.createElement("div"),
      now = [0, 0],
      apply = [n => view.flipping(n), n => audio.dip(n, true)];
    box.id = "trial";
    const rows = SETS.map((s, i) => {
      const p = document.createElement("p"),
        kbd = document.createElement("kbd");
      kbd.textContent = s.cap;
      p.append(kbd, s.name);
      const buttons = s.list.map((t, n) => {
        const b = document.createElement("button");
        b.type = "button";
        b.tabIndex = -1;
        b.textContent = t;
        b.addEventListener("pointerdown", e => e.preventDefault()); // 遊んでいる手もとから、キーの行き先をうばわない
        b.addEventListener("click", () => pick(i, n));
        p.append(b);
        return b;
      });
      box.append(p);
      return buttons;
    });
    const paint = () => rows.forEach((r, i) => r.forEach((b, n) => b.setAttribute("aria-pressed", n === now[i])));
    function pick(i, n) {
      now[i] = n;
      apply[i](n);
      paint();
    }
    addEventListener("keydown", e => {
      const i = SETS.findIndex(s => s.key === e.code);
      if (i < 0 || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !playing()) return;
      pick(i, (now[i] + 1) % SETS[i].list.length);
    });
    paint();
    document.querySelector("#stage").append(box);
    (function watch() {
      box.hidden = !playing();
      requestAnimationFrame(watch);
    })();
  }
  g.TRIAL = { create };
})(globalThis);
