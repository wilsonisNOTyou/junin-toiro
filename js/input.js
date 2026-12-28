/* 操作。キーボードと指の両方を、同じ形(左・右・ジャンプ・先頭の入れかえ)にまとめる */
(function (g) {
  // 先頭に出す声部。声部の頭文字のキー
  const SWAP = { KeyS: "S", KeyA: "A", KeyT: "T", KeyB: "B" };
  const JUMP = ["Space", "ArrowUp", "KeyZ", "KeyW"];
  function create(root, on) {
    const down = new Set(),
      I = { left: false, right: false, jump: false, held: false, swap: null };
    let touchDir = 0,
      touchJump = false,
      jumpQ = false,
      swapQ = null,
      swapT = 0;
    const pressJump = () => {
        jumpQ = true;
      },
      swap = p => {
        swapQ = p;
        swapT = 14;
      };
    addEventListener("keydown", e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const c = e.code,
        b = (c === "Enter" || c === "Space") && e.target.closest?.("button");
      if (e.target.matches?.(".vol") && /^(Arrow|Page|Home|End)/.test(c)) return; // えらんでいる音量のつまみを動かす
      if (b && !on.playing()) return; // ボタンを選んでいるときは、ボタンを押す
      if (b) b.blur(); // 遊んでいる間は、いつでもジャンプ
      if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(c)) e.preventDefault();
      if (e.repeat) return;
      down.add(c);
      on.key(c, e);
      if (JUMP.includes(c) || (c === "ArrowDown" && on.canPound())) pressJump();
      if (SWAP[c]) swap(SWAP[c]);
    });
    addEventListener("keyup", e => {
      down.delete(e.code);
      if (e.code === "Space" && !e.target.closest?.("button")) e.preventDefault();
    });
    const clear = () => {
      down.clear();
      touchDir = 0;
      touchJump = false;
      jumpQ = false;
      swapQ = null;
      paint();
    };
    addEventListener("blur", clear);
    // 指: 左右は1枚の板の上をすべらせてもよい
    const move = root.querySelector("#move"),
      L = move.querySelector(".l"),
      R = move.querySelector(".r"),
      jump = root.querySelector("#jump");
    let who = null;
    const paint = () => {
      L.classList.toggle("on", touchDir < 0);
      R.classList.toggle("on", touchDir > 0);
      jump.classList.toggle("on", touchJump);
    };
    const aim = e => {
      const b = move.getBoundingClientRect();
      touchDir = e.clientX < b.left + b.width / 2 ? -1 : 1;
      paint();
    };
    move.addEventListener("pointerdown", e => {
      e.preventDefault();
      who = e.pointerId;
      try {
        move.setPointerCapture(who);
      } catch (_) {}
      aim(e);
    });
    move.addEventListener("pointermove", e => {
      if (e.pointerId === who) aim(e);
    });
    for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) {
      move.addEventListener(t, e => {
        if (e.pointerId === who) {
          who = null;
          touchDir = 0;
          paint();
        }
      });
      jump.addEventListener(t, () => {
        touchJump = false;
        paint();
      });
    }
    jump.addEventListener("pointerdown", e => {
      e.preventDefault();
      try {
        jump.setPointerCapture(e.pointerId);
      } catch (_) {}
      touchJump = true;
      pressJump();
      paint();
    });
    root.addEventListener("contextmenu", e => e.preventDefault());
    // ゲームの1コマごとに読む
    function read(canSwap) {
      I.left = down.has("ArrowLeft") || touchDir < 0;
      I.right = down.has("ArrowRight") || touchDir > 0;
      if (I.left && I.right) I.left = I.right = false;
      I.jump = jumpQ;
      jumpQ = false;
      I.held = touchJump || JUMP.some(k => down.has(k));
      I.swap = null;
      if (swapQ) {
        if (canSwap) {
          I.swap = swapQ;
          swapQ = null;
        } else if (--swapT <= 0) swapQ = null;
      }
      return I;
    }
    return { read, clear, swap };
  }
  g.INPUT = { create, SWAP };
})(globalThis);
