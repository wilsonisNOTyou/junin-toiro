/* 画面。sim.js の状態を、3Dのドットの世界として描く。ゲームの決まりは持たない。
   面ごとの物は scene.js、技の目じるしは marks.js、舞台の演出は show.js。
   ここでは合唱隊・飛びちる物・カメラ・空と明かりを受けもつ */
(function (g) {
  const THREE = g.THREE,
    { PX, rng, U, material, skyMesh, patternTexture, noiseTexture, dotGeometry, sprite, rgb } = g.VOXEL,
    { ART, THIN, pal, cl, mix, ease, Bits, Rings, Actor } = g.FX,
    LV = g.LEVEL,
    SIM = g.SIM;
  // その子の声の色
  const TONE = {
    red: "#ff5a5a",
    pink: "#ff8fc8",
    white: "#e4f2ff",
    green: "#3fd08a",
    yellow: "#ffd440",
    silver: "#c8d4ff",
    blue: "#6f9cff",
    black: "#ffe9d0",
    navy: "#8fa8f0",
    brown: "#e0a468",
  };
  // 進んだ場所ごとの空(上から下へ5色)・霧・日ざし・まわりの明るさ。
  // light: [日ざしの強さ, まわりの強さ]、moon: 月か太陽 [横(画面の幅の何割か), 縦(120が画面の高さ), 半径, まわりの明るさ]、star: 星の明るさ
  const looks = (light, list) =>
    list.map(l => ({
      x: l.x,
      c: [...l.sky.split(" ").reverse(), l.fog, l.sun, l.amb].map(rgb),
      light: l.light || light,
      moon: l.moon || [0.8, 100, 0, 0],
      star: [l.star || 0],
      aurora: l.aurora || [0, 0, 0],
    }));
  const LOOK = {
    day: looks(
      [2.5, 1.75],
      [
        { x: 0, sky: "#3f9fe6 #7cc8f4 #c4e8f4 #fff0cf #ffdcae", fog: "#d8eef2", sun: "#fff1d6", amb: "#eaf4ff" },
        { x: 120, sky: "#2f86dc #6dbcf0 #b5e2f5 #e6f6ee #f7efcf", fog: "#cfe8ec", sun: "#fff4dc", amb: "#e8f2ff" },
        { x: 250, sky: "#2a74d8 #55adf0 #9fd8f8 #dff4fb #fff3da", fog: "#d4ecf6", sun: "#fff6e4", amb: "#eef6ff" },
        { x: 292, sky: "#4a64c8 #8f8ae0 #e6a2cc #ffc3a0 #ffdfa8", fog: "#f0cfd4", sun: "#ffdcb4", amb: "#f0e2ff" },
        { x: 316, sky: "#43408f #8a58b4 #e078a8 #ffab84 #ffd690", fog: "#e6b2c4", sun: "#ffc896", amb: "#f0d4ff" },
      ],
    ),
    night: looks(
      [1.9, 1.75],
      [
        {
          x: 0,
          sky: "#141a4c #1f2c74 #2f4c9c #3f7cae #6fb4b8",
          fog: "#33508e",
          sun: "#cfe0ff",
          amb: "#93a6f0",
          moon: [0.78, 97, 7, 0.35],
          star: 1,
        },
        {
          x: 150,
          sky: "#11164a #1c2670 #2e4298 #43689e #72a4b4",
          fog: "#2f4686",
          sun: "#cfe0ff",
          amb: "#8f9ff0",
          moon: [0.75, 94, 9, 0.4],
          star: 1,
        },
        {
          x: 270,
          sky: "#120f40 #1d1c62 #2f3088 #474a96 #7480b4",
          fog: "#2b3474",
          sun: "#c8d4ff",
          amb: "#8c94ec",
          moon: [0.74, 92, 11, 0.45],
          star: 1,
        },
        {
          x: 390,
          sky: "#150f46 #2a2076 #48369c #7450aa #b478b0",
          fog: "#473a88",
          sun: "#dcd4ff",
          amb: "#a498f0",
          moon: [0.7, 88, 16, 0.5],
          star: 1,
        },
        {
          x: 500,
          sky: "#1a1250 #3a2484 #6a3ca0 #a85aa4 #e893a4",
          fog: "#5e4292",
          sun: "#ffe4d0",
          amb: "#b8a0f0",
          moon: [0.62, 82, 24, 0.6],
          star: 1,
        },
        {
          x: 545,
          sky: "#1c1254 #44288c #7c44a6 #c068a4 #ffb09c",
          fog: "#6e4a96",
          sun: "#ffe8c8",
          amb: "#c4a8f0",
          moon: [0.5, 74, 34, 0.7],
          star: 1,
        },
      ],
    ),
    // 夜明け。進むほど、空の下のほうから明るくなり、塔の上では朝日がのぼる
    dawn: looks(
      [1.9, 1.7],
      [
        {
          x: 0,
          sky: "#1f1850 #3e2c78 #744896 #bc6c9c #f0a48c",
          fog: "#9a669c",
          sun: "#ffe2d2",
          amb: "#cbc0f2",
          moon: [0.72, 8, 13, 0.5],
          star: 0.9,
        },
        {
          x: 180,
          sky: "#2a2264 #56388c #9c589c #e4848e #ffbc90",
          fog: "#bc7c9a",
          sun: "#ffe4d0",
          amb: "#d4c6f2",
          moon: [0.72, 18, 14, 0.6],
          star: 0.55,
        },
        {
          x: 335,
          sky: "#383080 #744ea4 #c870a0 #fa9c8a #ffd69c",
          fog: "#d4949c",
          sun: "#ffe6cc",
          amb: "#dcccf2",
          moon: [0.72, 30, 15, 0.7],
          star: 0.25,
        },
        {
          x: 479,
          sky: "#443c90 #8c60ae #e0849e #ffac8a #ffe0a8",
          fog: "#e0a49e",
          sun: "#ffe8cc",
          amb: "#e2d0f2",
          moon: [0.7, 40, 16, 0.75],
          star: 0.1,
        },
        {
          x: 519,
          sky: "#4c5cae #9a78c4 #ec8ea8 #ffb486 #ffdc9a",
          fog: "#f0b8a8",
          sun: "#ffeccc",
          amb: "#ecd6f4",
          light: [2.3, 1.8],
          moon: [0.62, 58, 19, 0.6],
        },
        {
          x: 552,
          sky: "#3c7cd0 #86a8e4 #f0a0b4 #ffa878 #ffd486",
          fog: "#fcc8a8",
          sun: "#fff2d8",
          amb: "#f4ecff",
          light: [2.5, 1.8],
          moon: [0.5, 66, 22, 0.42],
        },
      ],
    ),
    // 空。夜明けのすぐあとから始まり、のぼるほど、青くすんでいく。遠くに、10色の虹がかかる
    sky: looks(
      [2.2, 1.7],
      [
        {
          x: 0,
          sky: "#3c7cd0 #86a8e4 #f0b4c0 #ffc090 #ffe0a0",
          fog: "#fad2c0",
          sun: "#ffeed0",
          amb: "#eee6ff",
          moon: [0.22, 66, 15, 0.42],
        },
        {
          x: 110,
          sky: "#2f7cd8 #68acf0 #b0daf8 #ffe8d8 #ffd8b8",
          fog: "#dbe6f4",
          sun: "#fff2d8",
          amb: "#ecf0ff",
          moon: [0.2, 82, 11, 0.4],
        },
        {
          x: 205,
          sky: "#2a78d8 #58aef2 #a0dcfa #dcf2fa #fff0dc",
          fog: "#cfe7f8",
          sun: "#fff6e4",
          amb: "#ecf4ff",
          moon: [0.18, 94, 9, 0.4],
        },
        {
          x: 306,
          sky: "#1f62c8 #3f94ea #86ccf8 #c8ebfc #eef8ff",
          fog: "#c0e0f8",
          sun: "#fff8ea",
          amb: "#eaf2ff",
          moon: [0.16, 102, 8, 0.4],
        },
        {
          x: 440,
          sky: "#2a60cc #5a94ec #a4c8f8 #ecd8f2 #ffe4cc",
          fog: "#d8dcf6",
          sun: "#fff4e0",
          amb: "#eeecff",
          moon: [0.16, 102, 8, 0.45],
        },
        {
          x: 548,
          sky: "#2f74dc #62b0f4 #b4e0fa #fff0dc #ffdcb4",
          fog: "#e6ecf4",
          sun: "#fff4dc",
          amb: "#f2f2ff",
          moon: [0.5, 40, 14, 0.5],
        },
      ],
    ),
    // 夕やけ。進むほど日がしずみ、塔をのぼりきった広場では、大きな夕日のまん前に立つ
    dusk: looks(
      [2.4, 1.6],
      [
        {
          x: 0,
          sky: "#5a80cc #9a92cc #eeaaa4 #ffc682 #ffe8b0",
          fog: "#eec0a8",
          sun: "#ffe0b4",
          amb: "#ecdaf2",
          moon: [0.76, 80, 15, 0.45],
        },
        {
          x: 165,
          sky: "#4a62b8 #8a78c4 #e694a8 #ffb47c #ffe0a0",
          fog: "#eab4a4",
          sun: "#ffd8a8",
          amb: "#e8d0f2",
          moon: [0.72, 74, 17, 0.5],
        },
        {
          x: 335,
          sky: "#3f4a9c #935aae #f0869c #ffaa70 #ffdf94",
          fog: "#eaa49a",
          sun: "#ffcc9a",
          amb: "#e4c8f0",
          moon: [0.66, 68, 20, 0.55],
          star: 0.15,
        },
        {
          x: 448,
          sky: "#33307f #9a4f9e #f0788c #ffa468 #ffdc8c",
          fog: "#e89a94",
          sun: "#ffc490",
          amb: "#e0c0f0",
          moon: [0.6, 62, 23, 0.55],
          star: 0.35,
        },
        {
          x: 540,
          sky: "#2a2470 #86429a #ea6c8a #ff9660 #ffd684",
          fog: "#d88a92",
          sun: "#ffbc88",
          amb: "#dcbcf0",
          moon: [0.5, 60, 30, 0.6],
          star: 0.6,
        },
      ],
    ),
    // オーロラの雪の谷。はじめは青緑の光が低くゆれ、進むほど、高く、むらさきをまじえて明るくなる。aurora: [明るさ, 下のふちの高さ(画面の何割か), むらさきの多さ]
    snow: looks(
      [2, 1.7],
      [
        {
          x: 0,
          sky: "#0c1140 #15246a #1d4590 #3a86b8 #a4e0e4",
          fog: "#5c90cc",
          sun: "#d8ecff",
          amb: "#a8c0ff",
          moon: [0.86, 104, 6, 0.4],
          star: 1,
          aurora: [0.8, 0.52, 0],
        },
        {
          x: 160,
          sky: "#0b0f3c #142064 #1c4090 #357cb8 #96d6e4",
          fog: "#5688c8",
          sun: "#d4e8ff",
          amb: "#a4bcff",
          moon: [0.84, 104, 6, 0.4],
          star: 1,
          aurora: [1, 0.5, 0.05],
        },
        {
          x: 330,
          sky: "#0d0c3a #1a1c66 #293c94 #4470b8 #94c4e8",
          fog: "#5078c0",
          sun: "#d0e0ff",
          amb: "#a4b4ff",
          moon: [0.82, 104, 7, 0.42],
          star: 1,
          aurora: [1.15, 0.48, 0.12],
        },
        {
          x: 480,
          sky: "#120c40 #26206e #3c3f9c #5a74bc #a8c0ea",
          fog: "#5c78c4",
          sun: "#dce0ff",
          amb: "#b0b4ff",
          moon: [0.8, 104, 8, 0.45],
          star: 1,
          aurora: [1.35, 0.45, 0.2],
        },
        {
          x: 605,
          sky: "#160e48 #30247a #4c48a4 #6e82c4 #c0d0f0",
          fog: "#6c84cc",
          sun: "#e8e4ff",
          amb: "#bcb8ff",
          moon: [0.8, 106, 8, 0.45],
          star: 1,
          aurora: [1.6, 0.42, 0.28],
        },
      ],
    ),
    // さかさまの湖の、昼。朝の光から、金色の夕方へ
    lake: looks(
      [2.5, 1.75],
      [
        { x: 0, sky: "#3b8fe0 #74c0f4 #bfe6f8 #fff2dc #ffdcc0", fog: "#d4ecf6", sun: "#fff1da", amb: "#eaf4ff" },
        { x: 200, sky: "#2a7cdc #5cb4f2 #a4dcf9 #e2f6fb #fff2de", fog: "#cfe9f7", sun: "#fff6e4", amb: "#ecf6ff" },
        { x: 420, sky: "#2c74d6 #62aeee #aedaf8 #ffeed6 #ffd9a8", fog: "#dcebf2", sun: "#fff0d0", amb: "#f0f4ff" },
        { x: 560, sky: "#3f6fd0 #7ea4e8 #d8c4ea #ffd6b0 #ffc886", fog: "#efdcd8", sun: "#ffe2b0", amb: "#f4e8ff" },
        { x: 640, sky: "#4a68c8 #9a92de #eeb0c0 #ffc498 #ffdc94", fog: "#f2cfc4", sun: "#ffd49a", amb: "#f4dcff" },
      ],
    ),
    // さかさまの湖の、夜。月が、だんだん高く、大きくなる
    lakeN: looks(
      [1.85, 1.7],
      [
        {
          x: 0,
          sky: "#12174a #1c2a72 #2c489a #3c74ac #68aab8",
          fog: "#2f4c8c",
          sun: "#cfe0ff",
          amb: "#93a6f0",
          moon: [0.74, 90, 8, 0.4],
          star: 1,
        },
        {
          x: 200,
          sky: "#0f1446 #1a266e #2a4094 #3a68a4 #64a0b8",
          fog: "#2b4484",
          sun: "#cfe0ff",
          amb: "#90a2f2",
          moon: [0.72, 91, 9, 0.42],
          star: 1,
        },
        {
          x: 420,
          sky: "#120f42 #221e6a #363892 #4c56a4 #7488bc",
          fog: "#303a7e",
          sun: "#d0d8ff",
          amb: "#949cf0",
          moon: [0.7, 92, 11, 0.45],
          star: 1,
        },
        {
          x: 640,
          sky: "#170f48 #2c227a #4a3a9c #7452aa #a878b4",
          fog: "#463c8a",
          sun: "#dcd4ff",
          amb: "#a498f2",
          moon: [0.66, 90, 14, 0.5],
          star: 1,
        },
      ],
    ),
    // 音のない城。色も光もない夜から始まり、仲間がふえるほど、窓の外が明るくなって、さいごの舞台で日がのぼる
    castle: looks(
      [2.1, 1.75],
      [
        { x: 0, sky: "#2c2f58 #474a7c #6a6c9c #9391b4 #c2bccc", fog: "#8a8cb0", sun: "#e6e6f6", amb: "#c0c4ec", star: 0.5 },
        { x: 130, sky: "#28285c #484488 #7266a4 #a68cb4 #d8b4c4", fog: "#8c86b4", sun: "#eae4f6", amb: "#c4c0ee", star: 0.5 },
        { x: 300, sky: "#30347c #5a58a4 #9480b8 #d0a0b8 #f4c8b8", fog: "#a696bc", sun: "#f6e6ee", amb: "#d0c8f0", star: 0.35 },
        {
          x: 480,
          sky: "#34509c #6a80c8 #b49cc8 #f0b0b0 #ffd8b0",
          fog: "#ccb0c4",
          sun: "#ffeedc",
          amb: "#e0d8f4",
          moon: [0.72, 12, 12, 0.4],
        },
        {
          x: 640,
          sky: "#3866bc #7c9cdc #d4b0cc #ffbca0 #ffe0a8",
          fog: "#e8c4c0",
          sun: "#fff0d8",
          amb: "#ecdff6",
          moon: [0.66, 30, 14, 0.5],
        },
        {
          x: 702,
          sky: "#2f7edc #6cb8f4 #bce4f8 #ffecc8 #ffd094",
          fog: "#e8e4ec",
          sun: "#fff4d8",
          amb: "#f4f0ff",
          light: [2.5, 1.8],
          moon: [0.5, 58, 19, 0.5],
        },
        {
          x: 726,
          sky: "#2f7edc #6cb8f4 #bce4f8 #ffecc8 #ffd094",
          fog: "#e8e4ec",
          sun: "#fff4d8",
          amb: "#f4f0ff",
          light: [2.5, 1.8],
          moon: [0.5, 62, 20, 0.5],
        },
      ],
    ),
    // タイトルの舞台
    title: looks(
      [2.5, 1.75],
      [
        { x: 0, sky: "#2f7edc #62b4f2 #aee0f8 #ffeedc #ffd2b8", fog: "#d8eaf4", sun: "#fff1d6", amb: "#eef4ff" },
        { x: 60, sky: "#2f7edc #62b4f2 #aee0f8 #ffeedc #ffd2b8", fog: "#d8eaf4", sun: "#fff1d6", amb: "#eef4ff" },
      ],
    ),
    // エンディングの舞台。x は、場所ではなく、曲の時刻(秒)。日ぐれの静けさから、幕が開くと夕やけ。日がしずんで、さいごは星空
    ending: looks(
      [2.4, 1.7],
      [
        { x: 80, sky: "#191a52 #33307c #5c4694 #94609c #d08c94", fog: "#6a5490", sun: "#ffd8c0", amb: "#b8a8ec", star: 0.7 },
        {
          x: 87,
          sky: "#191a52 #33307c #5c4694 #94609c #d08c94",
          fog: "#6a5490",
          sun: "#ffd8c0",
          amb: "#b8a8ec",
          star: 0.7,
          moon: [0.5, 58, 0, 0],
        },
        {
          x: 90,
          sky: "#4a5cb8 #9a78c8 #ee90a0 #ffb878 #ffe6a4",
          fog: "#f0b8a4",
          sun: "#ffe2b8",
          amb: "#f0dcf4",
          moon: [0.5, 58, 15, 0.45],
        },
        {
          x: 101,
          sky: "#3c4aa8 #8a62b8 #e47a98 #ffa870 #ffdc90",
          fog: "#e8a8a0",
          sun: "#ffd6a6",
          amb: "#ecd0f2",
          moon: [0.5, 52, 16, 0.45],
          star: 0.1,
        },
        {
          x: 113,
          sky: "#1c1f66 #45308e #9450a2 #dc7690 #ffbc90",
          fog: "#9a6aa4",
          sun: "#ffe0c4",
          amb: "#d0b8f2",
          moon: [0.5, 20, 16, 0.3],
          star: 0.8,
        },
        {
          x: 113.5,
          sky: "#1c1f64 #44308c #904ea0 #d6748e #f8b890",
          fog: "#966aa4",
          sun: "#ffe0c6",
          amb: "#ceb8f2",
          moon: [0.5, 20, 0, 0],
          star: 0.8,
        },
        { x: 121, sky: "#0f1240 #1c2468 #324492 #5470b0 #9a9cd0", fog: "#4a5a9c", sun: "#e4e6ff", amb: "#a8b0f4", star: 1 },
        { x: 200, sky: "#0f1240 #1c2468 #324492 #5470b0 #9a9cd0", fog: "#4a5a9c", sun: "#e4e6ff", amb: "#a8b0f4", star: 1 },
      ],
    ),
  };
  // ジュークボックスの舞台で、曲ごとに使う空 [空の名前, その中の場所, 舞台の暗さ]
  const MOOD = {
    0: ["day", 120, 0],
    1: ["night", 390, 0.55],
    2: ["dawn", 479, 0.2],
    3: ["sky", 306, 0],
    4: ["dusk", 448, 0],
    5: ["snow", 480, 0.15],
    6: ["lake", 200, 0],
    7: ["castle", 480, 0.3],
    title: ["title", 0, 0],
    end: ["ending", 98, 0],
  };
  const KINDS = { S: ART.note, A: ART.note, T: ART.note2, B: ART.note3 }; // 声部ごとの音符の形

  // calm: 動きをひかえめに
  function create(canvas, first, { calm = false } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    U.uTex.value = patternTexture(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
    U.uNoise.value = noiseTexture();
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(30, 16 / 9, 2, 140);
    scene.fog = new THREE.Fog("#fff", 22, 52);
    scene.add(camera);
    const hemi = new THREE.HemisphereLight("#eaf4ff", "#c0a888", 1.75),
      sun = new THREE.DirectionalLight("#fff1d6", 2.5);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 60 });
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.035;
    sun.shadow.radius = 2.2;
    scene.add(hemi, sun, sun.target);
    const sky = skyMesh();
    scene.add(sky);
    const bits = new Bits(scene, 460),
      rings = new Rings(scene, 18),
      R = rng(5),
      rr = (a, b) => a + (b - a) * R(),
      type = (x, y) => SIM.type(S, x, y),
      floorAt = (x, y) => P.W.floorAt(type, x, y),
      stages = {}; // 作った面は、取っておく
    let S = first,
      L = first.L,
      P = null, // 今の面の絵
      time = 0,
      prev = {},
      foePrev = [];

    // ---- 合唱隊と、助ける2人 ----
    const cast = {},
      bubbles = {};
    {
      const n = 40,
        rows = Array.from({ length: n }, (_, y) =>
          Array.from({ length: n }, (_, x) => {
            const a = x - 19.5,
              b = y - 19.5,
              r = Math.hypot(a, b),
              t = Math.atan2(b, a);
            return r > 19.6
              ? "."
              : r > 18.2
                ? "o"
                : r > 14.6 && r < 16.6 && t > -2.75 && t < -1.95
                  ? "w"
                  : r > 14.8 && r < 16.4 && t > 0.55 && t < 0.85
                    ? "w"
                    : r > 16.8
                      ? "b"
                      : "a";
          }).join(""),
        );
      for (const p of "SATB") {
        const m = sprite(rows, { o: ["#e8fbff", 0.95], w: ["#ffffff", 0.95], b: ["#9fe0ff", 0.42], a: ["#a8e4ff", 0.16] });
        m.visible = false;
        m.renderOrder = 5;
        scene.add(m);
        bubbles[p] = m;
      }
    }
    const actor = id => (cast[id] ||= new Actor(scene, id));
    const shade = new THREE.Mesh(
      new THREE.CircleGeometry(0.62, 20),
      new THREE.MeshBasicMaterial({ color: "#0c1024", transparent: true, opacity: 0.34, depthWrite: false, fog: false }),
    );
    shade.rotation.x = -Math.PI / 2;
    shade.renderOrder = 1;
    scene.add(shade);
    const mark = new THREE.Mesh(dotGeometry(ART.mark, pal("#ffffff", "#1b1830"), THIN), material("dots", { em: 0.9 }));
    scene.add(mark);
    let markT = 0;

    const marks = g.MARKS.create(scene, cast, bits, rr); // その子の技の、目じるし

    // ---- 歌の音符 ----
    const notes = [],
      noteMat = {};
    const noteOf = (id, part) =>
      (noteMat[id + part] ||= { geo: dotGeometry(KINDS[part], pal(TONE[id], "#2a1a30"), THIN), mat: material("dots", { em: 0.4 }) });
    // 音のない城で、その席の子が、いま歌っているか。10の窓の広間では、もう窓に入った子だけが歌う
    const castleSinger = id => {
      if (S.phase === "goal") return id;
      const here = SIM.line(S).includes(id);
      if (S.x < L.hall) return here ? id : undefined;
      return S.pals[id]?.state === "post" || (here && S.posts.every(q => q.on)) ? id : undefined; // さいごに、のこった1人も加わる
    };
    // その席で、今歌っている子。part: S A T B、P Q(ゴールで助けた2人)、小さい字(タイトルでは、うしろの列の子。4面では、途中で加わった子)
    const singer = part => {
      const id = S.seats[part];
      if (mode === "juke") return board?.loud(part) > 0 ? board.seats[part] : undefined;
      if (mode === "title") return friends.find(f => f.on && f.p === part)?.id || id;
      if (S.crew.length) return castleSinger(S.seats[part[0]]);
      return id && (S.guests.includes(id) || SIM.line(S).includes(id)) ? id : undefined;
    };
    // part の子が、高さ midi の音を歌った
    const note = (part, midi) => {
      const id = singer(part);
      if (cast[id]?.root.visible) float(id, midi);
    };
    // いま使っていない音符
    const spare = () => {
      let n = notes.find(n => !n.m.visible);
      if (!n && notes.length <= 44) {
        n = { m: new THREE.Mesh() };
        scene.add(n.m);
        notes.push(n);
      }
      return n;
    };
    // オルゴールの音が鳴った。舞台のまん中の箱から、金色の音符がのぼる
    const chime = midi => {
      const n = spare();
      if (!n) return;
      noteMat.box ||= { geo: dotGeometry(KINDS.S, pal("#ffd83a", "#7a3c10"), THIN), mat: material("dots", { em: 0.6 }) };
      Object.assign(n, { t: 0, x: L.goal.x + rr(-0.5, 0.5), y: L.goal.y + 1.5 + (midi - 60) * 0.02, z: 1.7, d: rr(-1.6, 1.6), r: rr(-0.3, 0.3), life: 1.5, up: 1.7, s: 0.62 }); // prettier-ignore
      n.m.geometry = noteMat.box.geo;
      n.m.material = noteMat.box.mat;
      n.m.visible = true;
    };
    let flank = 1; // バスの音符は、左右に1つずつ
    function float(id, midi) {
      const a = cast[id];
      a.sing = 1;
      const p = a.root.position,
        kind = SIM.CAST[id],
        low = kind === "B",
        front = (mode === "title" || mode === "juke" || curtain?.stage) && p.z > -0.6; // 舞台の、前の列の子
      const n = spare();
      if (!n) return;
      const [x, dy] = front ? show.gap(p.x, low, mode === "ending" || undefined) : [p.x, 0];
      flank = -flank;
      Object.assign(n, {
        t: 0,
        x: x + (low ? flank * 0.4 : rr(-0.25, 0.35) * (front ? 0.3 : 1)),
        y: p.y + 2.05 + dy + (midi - (low ? 46 : 62)) * 0.022,
        z: p.z + 0.5,
        d: low ? flank * 0.25 : rr(-0.4, 0.7) * (front ? 0.2 : 1),
        r: rr(-0.25, 0.25) * (low ? 0.5 : 1),
        life: low ? 1.35 : 1.05, // 低い声は、ゆっくりのぼる
        up: low ? 0.9 : 1.25,
        s: (low ? 1 : 0.95) * (front && dy ? 0.8 : 1) * (curtain?.solo && curtain.solo !== id ? 0.6 : 1), // ソロの間は、ほかの子の音符を小さく
      });
      const q = noteOf(id, kind);
      n.m.geometry = q.geo;
      n.m.material = q.mat;
      n.m.visible = true;
    }

    // ---- 起きたことを、飛びちる箱や輪で見せる ----
    const burst = (x, y, n, c, o = {}) => {
      for (let i = 0; i < n; i++) {
        const a = rr(0, 6.28),
          v = rr(0.4, 1) * (o.v || 5);
        bits.add({
          x: x + Math.cos(a) * 0.2,
          y: y + Math.sin(a) * 0.2,
          z: rr(0.1, 0.8),
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v + (o.up || 0),
          vz: rr(-1.5, 1.5),
          g: o.g ?? 9,
          drag: o.drag ?? 2,
          life: rr(0.35, 0.8) * (o.life || 1),
          s: rr(0.08, 0.17) * (o.s || 1),
          vr: rr(-9, 9),
          c: Array.isArray(c) ? c[Math.floor(R() * c.length)] : c,
        });
      }
    };
    const dust = (x, y, n, v = 2) => {
      for (let i = 0; i < n; i++) {
        const d = i % 2 ? 1 : -1;
        bits.add({
          x: x + d * rr(0.1, 0.4),
          y: y + 0.1,
          z: rr(-0.3, 0.7),
          vx: d * rr(0.5, 1) * v,
          vy: rr(0.4, 1.6),
          g: 3,
          drag: 3,
          life: rr(0.25, 0.5),
          s: rr(0.09, 0.2),
          c: P.night || side ? "#c4ccf4" : P.dawn || P.dusk ? "#ffd8c8" : P.sky || P.snow ? "#ffffff" : "#f4ead8",
        });
      }
    };
    let shake = 0,
      flash = 0;
    const lead = () => cast[S.order[0]],
      GOLD = ["#ffd83a", "#fff6c0", "#ffb03a"];
    const ON = {
      jump: e => {
        cast[e.id].squash(e.id === "black" ? 1.12 : 1.24);
        dust(e.x, e.y, 4);
      },
      land: e => {
        cast[e.id].squash(e.id === "black" ? 0.7 : 0.78);
        dust(e.x, e.y, e.id === "black" ? 9 : 4, e.id === "black" ? 3.4 : 2);
        if (e.id === "black") rings.add({ x: e.x, y: e.y + 0.05, to: 1.7, life: 0.4, o: 0.5 });
      },
      star: e => {
        cast.silver.squash(1.38);
        cast.silver.spin = Math.PI * 4;
        burst(e.x, e.y + 0.5, 26, ["#ffffff", "#ffd83a", "#8fa8ff", "#ff8fb0"], { v: 7, up: 3, g: 6 });
        rings.add({ x: e.x, y: e.y + 0.06, to: 3, c: "#fff3b0" });
        rings.add({ x: e.x, y: e.y + 0.06, to: 1.8, life: 0.5, c: "#8fa8ff" });
      },
      // グリーン: 首飾りの玉を1つ差し出して、それをふんで、もう1回とぶ
      trade: e => {
        cast.green.squash(1.3);
        cast.green.spin = Math.PI * 2;
        burst(e.x, e.y + 0.1, 16, ["#3fd08a", "#b8ffd8", "#ffd83a"], { v: 3.6, g: 12 });
        rings.add({ x: e.x, y: e.y, to: 1.9, life: 0.5, c: "#8ff0b8", o: 0.95 });
        rings.add({ x: e.x, y: e.y, to: 1.2, life: 0.4, c: "#ffd83a" });
      },
      plant: () => {
        cast.blue.squash(1.24);
        cast.blue.spin = Math.PI * 2;
      },
      bloom: e => {
        burst(e.x, e.y + 0.3, 14, ["#7aaaff", "#ffffff", "#5cc070", "#ffe27a"], { v: 4, up: 3, g: 8 });
        rings.add({ x: e.x, y: e.y + 0.05, to: 2, life: 0.5, c: "#9cc0ff" });
      },
      // こだまの種がとどいて、花が、もう1段のびる
      bloom2: e => {
        burst(e.x, e.y + 0.3, 18, ["#7aaaff", "#ffffff", "#b8f8ff", "#ffe27a"], { v: 4.6, up: 3.4, g: 8 });
        for (let i = 0; i < 2; i++)
          rings.add({ x: e.x, y: e.y + 0.05, to: 2 + i * 0.8, life: 0.5, c: i ? "#b8f8ff" : "#9cc0ff", wait: i * 0.1 });
      },
      wilt: e => burst(e.x, e.y + e.h, 8, ["#5c90ff", "#9cc0ff"], { v: 2, g: 3 }),
      look: e => {
        cast.pink.squash(1.26);
        cast.pink.spin = Math.PI * 2;
        burst(e.x, e.y + 1.9, 9, ["#ff8fc8", "#ffd83a", "#ffffff"], { v: 3, g: 2 });
        for (let i = 0; i < 2; i++)
          rings.add({
            x: e.x,
            y: e.y + 0.9,
            z: -0.4,
            from: 1,
            to: 10,
            life: 0.6,
            c: i ? "#ffe27a" : "#ff9fd0",
            o: 0.55,
            flat: false,
            wait: i * 0.1,
          });
      },
      glint: e => {
        burst(e.x, e.y, 18, ["#ff8fc8", "#ffd83a", "#ffffff"], { v: 5, g: 2 });
        rings.add({ x: e.x, y: e.y, z: 0.4, to: 2.4, life: 0.6, c: "#ffd83a", flat: false });
      },
      treasure: e => {
        burst(e.x, e.y, 40, ["#ff8fc8", "#ffd83a", "#ffffff", "#fff0a0"], { v: 8, up: 2, g: 7 });
        for (let i = 0; i < 2; i++)
          rings.add({ x: e.x, y: e.y, z: 0.5, to: 2.6 + i, life: 0.6, c: i ? "#ff9fd0" : "#ffd83a", flat: false, wait: i * 0.1 });
      },
      spring: e => {
        cast[e.id].squash(e.big ? 1.42 : 1.32);
        dust(e.x, e.y, 6, 2.6);
        rings.add({ x: e.x, y: e.y + 0.05, to: e.big ? 2.8 : 1.9, life: 0.45, c: "#ffd0c0" });
        if (e.big) {
          shake = Math.max(shake, 0.25);
          burst(e.x, e.y + 0.2, 18, ["#f4525a", "#ffffff", "#ffd83a"], { v: 6, up: 4 });
        }
      },
      // イエロー: 小さな手が飛んでいく。しずめた雑音は、おとなしくなる
      reach: e => {
        cast.yellow.squash(1.24);
        cast.yellow.spin = Math.PI * 2;
        rings.add({ x: e.x, y: e.y + 0.9, z: 0.5, from: 0.3, to: 1.5, life: 0.35, c: "#ffe27a", flat: false });
      },
      hush: e => {
        burst(e.x, e.y, 14, ["#fff8d0", "#ffe27a", "#d8d0ec"], { v: 3, g: -1.5, drag: 3 });
        rings.add({ x: e.x, y: e.y, z: 0.6, from: 1.6, to: 0.5, life: 0.4, c: "#fff0a0", flat: false });
      },
      // ネイビー: 拍に合ったはばたき。続くほど、光が明るくなる
      flap: e => {
        const n = Math.min(e.n, 8);
        cast.navy.squash(0.76);
        for (const d of [-1, 1])
          for (let i = 0; i < 4; i++)
            bits.add({
              x: e.x + d * rr(0.6, 1.1),
              y: e.y + rr(0.6, 1.4),
              z: rr(-0.2, 0.5),
              vx: d * rr(0.8, 2.4),
              vy: -rr(2.5, 5),
              drag: 2.5,
              g: 1,
              life: rr(0.35, 0.6),
              s: rr(0.1, 0.17),
              sx: 1.7,
              r: d * rr(0.3, 0.9),
              c: i % 2 ? "#a9bbff" : "#e8eeff",
            });
        rings.add({
          x: e.x,
          y: e.y + 0.9,
          z: 0.4,
          from: 1.15,
          to: 1.7 + n * 0.12,
          life: 0.34,
          c: n > 3 ? "#ffe27a" : "#c4d0ff",
          o: 0.9,
          flat: false,
        });
      },
      miss: e => {
        cast.navy.squash(1.22);
        cast.navy.spin = Math.PI;
        for (let i = 0; i < 6; i++)
          bits.add({
            x: e.x + rr(-0.6, 0.6),
            y: e.y + rr(0.4, 1.4),
            z: 0.3,
            vx: rr(-1, 1),
            vy: rr(0, 1.5),
            g: 5,
            vr: rr(-6, 6),
            life: 0.6,
            s: 0.12,
            sx: 1.6,
            c: "#7f8cc4",
          });
      },
      // ホワイトの守り: もらったとき・使ったとき
      ward: e => {
        lead().squash(1.18);
        rings.add({ x: e.x, y: e.y + 0.4, z: 0.4, from: 2.4, to: 0.8, life: 0.45, c: "#cfeaff", flat: false });
      },
      guard: e => {
        flash = 0.5;
        burst(e.x, e.y + 0.9, 26, ["#ffffff", "#bfe6ff", "#86ccff"], { v: 8, g: 3 });
        rings.add({ x: e.x, y: e.y + 0.9, z: 0.5, from: 1.1, to: 3.4, life: 0.5, c: "#e8f6ff", flat: false });
      },
      open: e => {
        shake = Math.max(shake, 0.2);
        burst(e.x, e.y + 1.4, 10, ["#ffd440", "#fff0a0"], { v: 3, g: 4 });
      },
      wake: e => {
        for (let i = -1; i < 2; i++)
          bits.add({
            x: e.x + i * 0.35,
            y: e.y + 1.2,
            z: 0.6,
            vx: i * 1.6,
            vy: 3 - Math.abs(i),
            life: 0.4,
            s: 0.16,
            sy: 1.8,
            r: -i * 0.6,
            c: "#ffd83a",
          });
      },
      hover: () => {
        cast.black.squash(1.2);
        cast.black.spin = Math.PI * 2;
      },
      thud: e => {
        cast.black.squash(0.58);
        shake = Math.max(shake, 0.34);
        dust(e.x, e.y, 16, 6);
        rings.add({ x: e.x, y: e.y + 0.05, from: 0.5, to: 3.1, life: 0.5, c: "#fff3e0", o: 0.95 });
        rings.add({ x: e.x, y: e.y + 0.05, from: 0.3, to: 2, life: 0.6, c: "#d98ab0" });
      },
      crack: e => {
        shake = Math.max(shake, 0.3);
        for (const x of e.xs)
          for (let i = 0; i < 12; i++)
            bits.add({
              x: x + R(),
              y: e.y + R(),
              z: rr(-2.5, 2.4),
              vx: rr(-3, 3),
              vy: rr(-1, 6),
              vz: rr(-1, 2),
              g: 22,
              life: rr(0.6, 1.1),
              s: rr(0.14, 0.36),
              vr: rr(-8, 8),
              c: ["#cfb68c", "#a88c62", "#efdcb4"][i % 3],
            });
      },
      // 厚い氷に、ひびが入る・割れる。こだまの、重い踏みつけ
      chip: e => {
        shake = Math.max(shake, e.both ? 0.42 : 0.2);
      },
      smash: () => {
        shake = Math.max(shake, 0.5);
        flash = Math.max(flash, 0.3);
      },
      again: ({ e }) => {
        if (e.k === "thud") shake = Math.max(shake, 0.2);
      },
      onback: () => lead().squash(0.82),
      repel: e => {
        shake = Math.max(shake, 0.24);
        if (e.by === "ward") flash = Math.max(flash, 0.4);
      },
      hatch: () => {
        shake = Math.max(shake, 0.3);
      },
      creak: e => {
        for (let i = 0; i < 4; i++)
          bits.add({ x: e.x + rr(-0.4, 0.4), y: e.y + 0.5, z: rr(-1, 1), vy: -1, g: 14, life: 0.5, s: 0.1, c: "#b9824c" });
      },
      dash: e => {
        cast.red.squash(1.2);
        burst(e.x, e.y + 0.8, 16, ["#ffd83a", "#ff8a5c", "#fff6c0"], { v: 6 });
        rings.add({ x: e.x, y: e.y + 1, z: -0.3, to: 2.2, life: 0.35, c: "#ffd83a", flat: false });
      },
      // 先頭の入れかえ。from があれば、同じ声部の子どうしの交代: 前の子は光になって消え、次の子が、くるりと出てくる
      swap: e => {
        const a = cast[e.id];
        a.leap = 1;
        a.squash(e.from ? 1.34 : 1.16);
        markT = 1.4;
        if (!e.from) return;
        const p = cast[e.from].root.position;
        a.spin = Math.PI * 2;
        a.turn = cast[e.from].turn;
        a.z = p.z;
        burst(p.x, p.y + 0.9, 14, [TONE[e.from], "#ffffff"], { v: 4.6, g: 1, up: 1.4 });
        rings.add({ x: p.x, y: p.y + 0.9, z: 0.5, from: 0.5, to: 1.9, life: 0.4, c: TONE[e.id], flat: false });
        delete prev[e.id];
      },
      gem: e => burst(e.x, e.y, 7, GOLD, { v: 3.4, g: 5, s: 0.9 }),
      // とげの雑音が、またわいた
      regrow: e => {
        burst(e.x, e.y + 0.6, 12, ["#4c4660", "#8d86a6", "#c9c2de"], { v: 3.4, g: 2 });
        rings.add({ x: e.x, y: e.y + 0.6, z: 0.4, from: 2.2, to: 0.9, life: 0.35, c: "#8d86a6", flat: false });
      },
      pop: e => {
        if (e.by === "song") {
          // 10人の歌で、雑音が光になって消える
          burst(e.x, e.y + 0.4, 16, ["#ffffff", "#ffd83a", "#ff9fd0", "#8fb4ff", "#8fe0a8"], { v: 4.5, up: 2, g: -2, life: 0.9 });
          rings.add({ x: e.x, y: e.y + 0.4, z: 0.4, to: 1.8, life: 0.5, c: "#fff3c0", flat: false });
          return;
        }
        burst(e.x, e.y, 22, ["#4c4660", "#8d86a6", "#ffffff", "#ffd83a"], { v: 7, up: 1.5, g: 14 });
        rings.add({ x: e.x, y: e.y, z: 0.4, to: 1.5, life: 0.3, c: "#ffffff", flat: false });
        burst(e.x, e.y, 5, GOLD, { v: 3, g: 0 });
      },
      hit: e => {
        shake = Math.max(shake, 0.42);
        flash = 1;
        burst(e.x, e.y, 20, ["#ffffff", "#4c4660", "#8d86a6"], { v: 8 });
      },
      fall: () => {
        shake = Math.max(shake, 0.25);
        flash = 0.7;
      },
      lost: e => {
        flash = Math.max(flash, 0.6);
        cast[e.id].spin = Math.PI * 4;
        burst(e.x, e.y + 0.8, 10, "#dff6ff", { v: 4, g: 0 });
      },
      back: e => {
        const a = cast[e.id];
        a.squash(1.3);
        a.spin = Math.PI * 2;
        burst(e.x, e.y + 1, 22, ["#dff6ff", "#9fe0ff", TONE[e.id]], { v: 6, g: 4 });
        rings.add({ x: e.x, y: e.y + 1, z: 0.5, to: 1.9, life: 0.4, c: TONE[e.id], flat: false });
      },
      bell: e => {
        rings.add({ x: e.x, y: e.y + 2, z: -1.7, to: 3.4, life: 0.9, c: "#ffe27a", flat: false });
        rings.add({ x: e.x, y: e.y + 2, z: -1.7, to: 2, life: 0.7, c: "#fff6c0", flat: false });
        burst(e.x, e.y + 2, 14, GOLD, { v: 4, g: 3 });
      },
      spot: e => {
        burst(e.x, e.y + 1.2, 22, ["#ffffff", "#fff3b0", "#8fa8ff"], { v: 5, g: -3 });
        cast.silver.squash(1.2);
      },
      bonk: e => {
        lead().squash(0.84);
        dust(e.x, e.y - 0.2, 3);
      },
      fallplank: e => {
        for (let i = 0; i < 6; i++)
          bits.add({
            x: e.x + rr(-0.4, 0.4),
            y: e.y + 0.6,
            z: rr(-1.3, 1),
            vx: rr(-1, 1),
            vy: rr(-1, 1),
            g: 16,
            life: 0.7,
            s: rr(0.08, 0.16),
            c: "#b9824c",
          });
      },
      // オルガンの風にのった
      ride: e => {
        lead().squash(1.3);
        for (let i = 0; i < 2; i++)
          rings.add({
            x: e.x,
            y: e.y + 0.1 + i * 0.5,
            from: 0.5,
            to: 1.8,
            life: 0.45,
            c: i ? "#ffffff" : "#bfeaff",
            o: 0.8,
            wait: i * 0.08,
          });
      },
      // ホワイト: 守りの光を、1つともす
      kindle: e => {
        cast.white.squash(1.26);
        cast.white.spin = Math.PI * 2;
        rings.add({ x: e.x, y: e.y + 0.9, z: 0.4, from: 2.6, to: 0.7, life: 0.4, c: "#cfeaff", flat: false });
        for (let i = 0; i < 14; i++)
          bits.add({
            x: e.x + Math.cos(i * 0.45) * 1.7,
            y: e.y + 0.9 + Math.sin(i * 0.45) * 1.7,
            z: 0.4,
            vx: -Math.cos(i * 0.45) * 4,
            vy: -Math.sin(i * 0.45) * 4,
            life: 0.4,
            s: 0.12,
            c: ["#ffffff", "#bfe6ff", "#fff3b0"][i % 3],
          });
      },
      full: () => lead().squash(1.12),
      wait: () => lead().squash(1.1),
      // いばらが、花にかわった
      flower: e => {
        flash = Math.max(flash, 0.25);
        burst(e.x, e.y, 26, ["#ff8fb8", "#ffffff", "#ffd440", "#8fe0a8", "#c8a8ff"], { v: 7, up: 2, g: 5, life: 1.5 });
        rings.add({ x: e.x, y: e.y, z: 0.5, from: 0.5, to: 3.4, life: 0.5, c: "#ffd0e4", flat: false });
      },
      prick: e => {
        shake = Math.max(shake, 0.3);
        flash = Math.max(flash, 0.7);
        burst(e.x, e.y, 14, ["#6a3f78", "#c05a8a", "#ffffff"], { v: 6, g: 12 });
      },
      // ブラウン: にらんで、まわりの雑音を石にする。強くなっているほど、広くとどく
      scowl: e => {
        shake = Math.max(shake, 0.2);
        cast.brown.squash(1.14);
        for (let i = 0; i < 3; i++)
          rings.add({
            x: e.x,
            y: e.y + 0.8,
            z: 0.3,
            from: 0.6,
            to: e.r,
            life: 0.55,
            c: i ? "#ffb45a" : "#fff0d0",
            o: 0.45,
            flat: false,
            wait: i * 0.08,
          });
      },
      might: e => {
        cast.brown.squash(1.1);
        burst(e.x, e.y + 1, 8, ["#ffb45a", "#ffe0a8"], { v: 2.6, g: -3 });
      },
      melt: e => burst(e.x, e.y + 0.6, 10, ["#a9a4bc", "#7d7698"], { v: 3, g: 9 }),
      // 四つの鈴
      chime: e => {
        const c = TONE[lead().id];
        lead().squash(1.22);
        for (let i = 0; i < 2; i++)
          rings.add({ x: e.x, y: e.y + 0.8, z: 0.2, from: 0.5, to: 2.6 + i, life: 0.7, c, flat: false, wait: i * 0.12 });
        burst(e.x, e.y + 0.8, 12, [c, "#ffffff", "#ffe27a"], { v: 4, g: 3 });
      },
      clunk: e => {
        lead().squash(0.92);
        rings.add({ x: e.x, y: e.y + 0.8, z: 0.2, from: 0.5, to: 1.3, life: 0.3, c: "#a9a4bc", o: 0.6, flat: false });
      },
      hushed: e => burst(e.x, e.y + 0.8, 6, "#c9c2de", { v: 2, g: 2 }),
      // 残りの子が、行列に加わった
      meet: e => {
        for (const id of e.ids) {
          const A = cast[id],
            { x, y } = A.root.position;
          A.squash(1.36);
          A.leap = 1;
          A.spin = Math.PI * 2;
          burst(x, y + 1, 18, [TONE[id], "#ffffff", "#ffd83a"], { v: 6, up: 3, g: 8 });
          if (id === "black") rings.add({ x, y: y + 0.05, from: 0.4, to: 2.4, life: 0.6, c: TONE[id] });
        }
        if (e.n < 10) return;
        flash = 0.6;
        g.ISLES.BOW.forEach(([, c], i) =>
          rings.add({ x: e.x, y: e.y + 1, z: -0.4, from: 0.5, to: 6 + i, life: 0.9, c, o: 0.7, flat: false, wait: i * 0.06 }),
        );
      },
      // 音のない城
      lit: () => {
        cast.yellow?.squash(1.16);
      },
      // 部屋の出入りなどで、行列が変わった。ここからぬける子は、光になって消える
      regroup: e => {
        for (const id of S.crew) {
          const A = cast[id];
          if (e.ids.includes(id) || !A?.root.visible || Math.abs(A.root.position.x - S.x) > 12) continue;
          burst(A.root.position.x, A.root.position.y + 0.9, 8, [TONE[id], "#ffffff"], { v: 3.4, up: 1.6, g: 1 });
        }
        for (const id of e.ids) cast[id].leap = Math.max(cast[id].leap, 0.8);
      },
      post: e => {
        flash = Math.max(flash, 0.3);
        cast[e.id].squash(1.3);
        cast[e.id].spin = Math.PI * 4;
        cast[e.id].leap = 1;
      },
      surge: () => {
        shake = Math.max(shake, 0.14);
      },
      chord: () => {
        flash = Math.max(flash, 0.35);
        lead().squash(1.24);
      },
      // 大波が立ち上がる。2拍ごとに、近いほど大きくゆれる
      hunt: () => {
        shake = Math.max(shake, 0.4);
      },
      swell: e => {
        shake = Math.max(shake, cl((13 - (S.x - e.x)) * 0.012, 0, 0.14));
      },
      broke: () => {
        shake = Math.max(shake, 0.3);
        flash = Math.max(flash, 0.35);
        lead().squash(1.24);
      },
      swamp: () => {
        shake = Math.max(shake, 0.36);
        lead().squash(0.7);
      },
      slip: e => {
        shake = Math.max(shake, 0.25);
        flash = Math.max(flash, 0.4);
        cast[e.id].spin = Math.PI * 2;
        burst(e.x, e.y + 0.8, 12, ["#dff6ff", "#ffffff", "#8d86a6"], { v: 4.5, g: 4 });
      },
      goal: () => {
        goalT = 0;
      },
      retry: () => {
        prev = {};
        cam.y = S.y;
        cam.x = S.x + 2;
        front = Math.min(front, S.x - 6);
      },
    };
    const event = e => {
      ON[e.k]?.(e);
      P.event(e);
    };
    const show = g.SHOW.create({ scene, actor, burst, rings, bits, rr, TONE }),
      ending = g.ENDING.create({ scene, actor, burst, dust, rings, bits, rr, TONE }),
      opening = g.OPENING.create({ scene, actor, burst, rings, bits, rr, TONE });
    let friends = [], // タイトルで、うしろの列に加わる子
      curtain = null, // 演出の、今の様子
      board = null, // ジュークボックスの、席ごとの様子
      mode = "play";

    // ---- カメラ ----
    const cam = { x: 0, y: 0, gy: 0, zoom: 1, snap: true },
      TMP = new THREE.Vector3();
    let rowZoom = 0.92,
      rowGap = 2.2,
      vh = 10.5,
      aspect = 16 / 9,
      lift = 0,
      front = -60,
      goalT = -1,
      seat = 0,
      titleAt = null,
      titleTo = 0.14,
      deckZoom = 0.9,
      low = 0,
      dark = 0,
      lampR = 7.5,
      reach = 0, // おばけの場面で、カメラが先頭の子からはなれてよい度合い
      spans = [], // ボタンや左右の鈴と、それが動かす物の、両方が入る範囲
      wave = 0, // 10人の歌の波を、前に出した拍
      hop = 0,
      side = 0, // さかさまの湖の、今いるほう(0 昼、1 夜)
      turn = 0, // 水面にとびこんで、絵がひっくり返る動きの残り(1 → 0)
      way = 0, // 水面をくぐったときの、画面の返し方(試作)。0 くぐるたびに返す、1 岸に立ってから返す、2 やわらかく切りかえる
      stood = 0, // 岸や足場に、立ちつづけている時間
      soft = 0, // 夕方の色のもやの、こさ(返し方 2)
      dived = false, // くぐってから、まだ落ちついて立っていないか
      snap = false, // このコマの絵を、とっておく
      fade = 0, // とっておいた絵が、消えるまで(1 → 0)
      veil = null, // もやの板と、とっておいた絵
      water = null, // 湖の水面
      pane = null, // 水面に映る、むこうの湖の絵
      fine = 3, // 画質
      met = false; // 助けた2人が、色をとりもどしたか(4面では、10人の輪が広がったか)
    const look = LOOK.day[0].c.map(c => c.slice());
    // up: 地面を画面の上のほうへずらす割合(下にボタンが重なるとき)
    function resize(w, h, dpr, { up = 0 } = {}) {
      lift = up;
      aspect = w / h;
      vh = aspect >= 1.35 ? 10.5 : Math.min(17, 14.2 / aspect);
      // 面をえらぶ画面: 細い画面では寄る。4人の間は、足もとの札(幅158)が重ならないだけあける
      rowZoom = aspect < 1.1 ? Math.min(0.92, 9 / (vh * aspect)) : 0.92;
      const px = h / (vh * rowZoom);
      rowGap = cl(164 / px, 2.2, Math.max(2.2, (w / px - 2.4) / 3));
      // 大きさがかわらないときは、そのまま(作り直すと、一瞬、絵が消える)
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(w, h, false);
        U.uRes.value.set(canvas.width, canvas.height);
      }
      soak();
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
    // 画面にそのまま描くときと、同じ色の計算になる、絵の入れ物(材質を作り直さずにすむ)
    function screenCopy(w, h) {
      const t = new THREE.WebGLRenderTarget(w, h);
      t.isXRRenderTarget = true;
      t.texture.colorSpace = THREE.SRGBColorSpace;
      t.texture.internalFormat = "RGBA8";
      return t;
    }
    // 湖の水面と、そこに映す絵を用意する
    function soak() {
      if (water) water.visible = !!L.deep;
      if (!L.deep) return;
      if (!water) scene.add((water = g.MIRROR.surface()));
      const k = (way === 1 ? [0.5, 0.65, 0.8, 1] : [0.34, 0.42, 0.5, 0.6])[fine],
        w = Math.max(2, Math.round(canvas.width * k)),
        h = Math.max(2, Math.round(canvas.height * k));
      if (pane?.width === w && pane.height === h) return;
      pane?.dispose();
      pane = screenCopy(w, h);
      water.material.uniforms.uMap.value = pane.texture;
    }
    // 返し方 2 のための板。もやは、足場のうしろだけにかけて、昼と夜の明るさを近づける
    function drape() {
      const haze = new THREE.Mesh(
          new THREE.PlaneGeometry(320, 240),
          new THREE.MeshBasicMaterial({ color: "#8d86a8", transparent: true, depthWrite: false, fog: false }),
        ),
        last = new THREE.Mesh(
          new THREE.PlaneGeometry(2, 2),
          new THREE.ShaderMaterial({
            uniforms: { uMap: { value: null }, uK: { value: 0 } },
            vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }",
            fragmentShader:
              "varying vec2 vUv; uniform sampler2D uMap; uniform float uK; void main() { gl_FragColor = vec4(texture2D(uMap, vUv).rgb, uK); }",
            transparent: true,
            depthTest: false,
            depthWrite: false,
          }),
        );
      haze.position.z = -7.5;
      haze.renderOrder = 5;
      last.renderOrder = 999;
      haze.frustumCulled = last.frustumCulled = haze.visible = last.visible = false;
      scene.add(haze, last);
      return { haze, last };
    }
    function flipping(n) {
      way = n;
      soft = fade = 0;
      snap = dived = false;
      if (n === 2) veil ||= drape();
      if (veil) veil.haze.visible = veil.last.visible = false;
      soak();
    }
    // タイトルと面をえらぶ画面で、下から何割が、文字でふさがっているか。
    // head は、上から何割か(ジュークボックス。2列が、上と下の文字の間におさまるようにする)
    const seatAt = (foot, head) => {
      titleTo = 0.46 - cl(foot, 0.2, 0.55);
      if (head !== undefined) deckZoom = cl(4.5 / (vh * Math.max(0.15, 1 - foot - head)), 13.8 / (vh * aspect), 2);
    };
    // ボタン(左右の鈴)と、それが動かすとびらや橋の、両方が入る範囲。つながっているものは、1つにまとめる。list は、しかけの番号
    function pairs() {
      const out = [];
      L.helps
        .flatMap((h, i) => {
          const q = P.helps[i];
          if (h.by === "press") return [{ a: Math.min(h.plate.x, q.a), b: Math.max(h.plate.x + h.plate.w, q.b), y: h.plate.y, list: [i] }];
          if (h.by !== "twin") return [];
          const [l, r] = L.twins.filter(t => t.i === i);
          return [{ a: l.x - 1, b: Math.min(q.b, r.x + 10), y: r.y, list: [i] }];
        })
        .sort((p, q) => p.a - q.a)
        .forEach(q => {
          const p = out.at(-1);
          if (!p || q.a > p.b || Math.abs(q.y - p.y) > 5) return out.push(q);
          p.b = Math.max(p.b, q.b);
          p.list.push(...q.list);
        });
      return out;
    }
    // 面と隊を決める。前に作った面なら、すぐに切りかわる。more は、タイトルのうしろの列に加わる子
    function load(state, more = [], prizes = []) {
      const same = P && P.L.no === state.L.no;
      S = state;
      L = S.L;
      if (!same) {
        if (P) P.root.visible = false;
        P = stages[L.no] ||= g.SCENE.create(scene, L, bits, rings);
        P.root.visible = true;
      }
      const here = [...S.team, ...S.guests, ...Object.keys(S.pals)];
      for (const id of [...here, ...S.roster]) actor(id);
      for (const id in cast) {
        const a = cast[id],
          new_ = here.includes(id) && !a.root.visible;
        a.root.visible = here.includes(id);
        a.life = S.guests.includes(id) ? 0 : 1;
        a.spin = 0;
        a.squash(new_ ? 1.3 : 1);
      }
      P.reset(S);
      soak();
      side = L.deep ? L.side(S.y) : 0;
      turn = soft = fade = 0;
      snap = dived = false;
      spans = pairs();
      prev = {};
      foePrev = [];
      goalT = -1;
      front = -60;
      met = false;
      if (!same) {
        Object.assign(cam, { x: S.x + 3, y: S.y, gy: S.y, snap: true });
        rowX.forEach((x, i) => x !== null && (rowX[i] = stand(i).x));
      }
      seat = 0;
      dark = 0;
      for (const p in bubbles) bubbles[p].visible = false;
      for (const n of notes) n.m.visible = false;
      bits.a = [];
      rings.clear();
      show.leave();
      ending.leave();
      opening.leave();
      ending.load(S);
      if (S.opening) opening.load(S);
      friends = more;
      if (L.stage.riser) show.load(L, more, prizes);
    }
    // 次に使いそうな面を、先に作っておく
    function warm(level) {
      if (stages[level.no]) return;
      stages[level.no] = g.SCENE.create(scene, level, bits, rings);
      stages[level.no].root.visible = false;
      renderer.compile(scene, camera);
    }
    function before() {
      for (const id of [...S.team, ...S.friends]) {
        const c = SIM.child(S, id),
          p = (prev[id] ||= {});
        p.x = c.x;
        p.y = c.y;
      }
      S.foes.forEach((f, i) => {
        const p = (foePrev[i] ||= {});
        p.x = f.x;
        p.y = f.y;
      });
    }
    const between = (p, x, y, a) => (p && Math.abs(p.x - x) < 2 && Math.abs(p.y - y) < 2 ? [mix(p.x, x, a), mix(p.y, y, a)] : [x, y]);
    // 壁ぎわでは、体の半分が壁にかくれてしまうので、絵だけを壁から離す
    const WIDE = 0.95, // 体の幅の半分と、少しのすきま
      aside = {},
      wallAt = (x, y) => [0.4, 1.3].some(h => SIM.solid(SIM.type(S, Math.floor(x), Math.floor(y + h))));
    function clear(id, x, y, dt) {
      const r = wallAt(x + WIDE, y) ? Math.floor(x + WIDE) - WIDE - x : 0,
        l = wallAt(x - WIDE, y) ? Math.floor(x - WIDE) + 1 + WIDE - x : 0;
      return (aside[id] = mix(aside[id] || 0, r + l, ease(dt, 14)));
    }
    // 面をえらぶ画面で、4人が並ぶ場所
    const rowX = [null, null, null, null],
      stand = i => ({ x: S.x - 1.2 + (i - (S.team.length - 1) / 2) * rowGap, y: S.y });

    // a: 1/60秒のコマの間のどこか(0〜1)、beat: 拍の数、mode: title / select / play / result / juke / ending(オープニングも)、t: タイトルとエンディングの曲の時刻(始まる前は null)
    // juke: ジュークボックスの { seats, loud, still, over, song, night, box }
    function draw(a, dt, { beat = 0, mode: now = "play", t = null, juke = null, hidden = false } = {}) {
      mode = now;
      board = juke;
      time += dt;
      dt = Math.min(dt, 0.05);
      U.uTime.value = time % 1000;
      const goal = S.phase === "goal",
        over = S.phase === "over",
        who = S.order[0];
      if (goal) goalT = Math.max(0, goalT) + dt;
      // 合唱隊
      if (mode !== "select") rowX.fill(null);
      const tour = mode === "ending",
        hall = mode === "title" || mode === "juke" || tour; // 隊の動きを、ここでは決めない画面
      curtain = null;
      if (mode === "title") curtain = show.step(t, { dt, beat, time, left: cam.x - (vh * cam.zoom * aspect) / 2 });
      else if (mode === "juke") curtain = show.concert({ ...juke, gloom: MOOD[juke.song][2] }, { dt, beat, time });
      else if (tour) curtain = (S.opening ? opening : ending).step(t, { dt, beat, time, vh, wide: vh * aspect });
      else if (mode === "select")
        S.team.forEach((id, i) => {
          const p = stand(i),
            A = cast[id];
          rowX[i] = rowX[i] === null ? S.ch[id].x : mix(rowX[i], p.x, ease(dt, 9));
          A.pose(dt, { x: rowX[i], y: p.y, z: 0.2, face: 0, ground: true, speed: 0, vy: 0, beat: beat + i * 0.5 });
          A.root.visible = true;
        });
      else
        SIM.line(S).forEach((id, i) => {
          const c = SIM.child(S, id),
            A = cast[id],
            [x, y] = between(prev[id], c.x, c.y, a),
            first = !i && !goal,
            sp = first ? Math.abs(S.vx) : c.sp,
            vy = first ? S.vy : prev[id] ? (c.y - prev[id].y) * 60 : 0,
            dash = first && id === "red" ? S.dash : 0;
          A.pose(dt, {
            x: x + clear(id, x, y, dt),
            y,
            z: goal ? (S.pals[id] ? -1.6 : 0.2) : first ? 0.35 : -0.43 - ((i - 1) % 4) * 0.28,
            face: c.face,
            ground: c.g,
            speed: sp,
            vy,
            beat: beat + i * 0.5,
            lean: first ? -S.vx * 0.012 - S.face * dash * 0.22 : -c.face * Math.min(sp, 12) * 0.008,
          });
          A.root.visible = !(first && S.inv > 0 && S.inv % 10 < 4 && !S.freeze);
          if (dash > 0.15 && Math.abs(S.vx) > 6 && !S.freeze)
            for (let k = 0; k < 2; k++)
              bits.add({
                x: x - S.face * rr(0.5, 1.3),
                y: y + rr(0.2, 1.8),
                z: rr(-0.5, 0.5),
                vx: S.vx * 0.35,
                life: rr(0.14, 0.3),
                s: 0.5,
                sx: rr(1.4, 3),
                sy: 0.13,
                c: GOLD[k],
              });
        });
      // るすばんの子は、かくれている(ゴールで待っている子は、このあとで出す)
      if (!hall) for (const id in S.bench) cast[id].root.visible = false;
      for (const id of hall ? [] : S.team) {
        const c = S.ch[id],
          A = cast[id],
          b = bubbles[c.part];
        A.spin *= Math.exp(-dt * 6);
        if (A.spin < 0.01) A.spin = 0;
        A.life = 1;
        A.glow = P.night || P.dusk || P.snow || side ? 0.3 : P.castle ? 0.24 : P.dawn ? 0.46 : P.sky ? 0.16 : 0.12; // まわりの光の色にそまりすぎて、その子の色が変わって見えないように
        b.visible = c.state === "bubble";
        if (!b.visible) continue;
        const [x, y] = between(prev[id], c.x, c.y, a),
          k = Math.min(1, c.t / 12),
          z = 0.6;
        A.root.visible = true;
        A.pose(dt, {
          x,
          y: y + 0.1,
          z,
          face: 0,
          ground: false,
          speed: 0,
          vy: 0,
          beat,
          lean: Math.sin(time * 2.1 + c.p) * 0.38,
          bubble: true,
        });
        b.position.set(x, y + 0.85, z + 0.35);
        b.scale.setScalar(k * (0.92 + Math.sin(time * 3 + c.p) * 0.025));
        b.scale.y *= 1 + Math.sin(time * 4.3 + c.p) * 0.03;
      }
      // 道の途中で加わる子。加わるまでは、手をふるように、ぴょこぴょこして待っている
      for (const id in hall ? {} : S.pals) {
        const c = S.pals[id],
          A = cast[id];
        A.spin *= Math.exp(-dt * 6);
        A.glow = 0.16;
        A.life = 1;
        if (c.state === "post") {
          // 10の窓に入った子。窓の前で、正面を向いて歌いつづける
          A.root.visible = Math.abs(c.x - cam.x) < 30;
          A.glow = 0.34;
          A.pose(dt, {
            x: c.x,
            y: c.y,
            z: -1.7,
            face: 0,
            ground: true,
            speed: 0,
            vy: 0,
            beat: beat + c.p,
            lean: Math.sin((beat / 2 + c.p) * Math.PI) * 0.06,
          });
          continue;
        }
        if (c.state !== "wait") continue;
        A.root.visible = mode !== "select" && Math.abs(c.x - cam.x) < 30;
        const near = Math.abs(c.x - S.x) < 9;
        A.pose(dt, {
          x: c.x,
          y: c.y + (near ? Math.abs(Math.sin((beat + c.p) * Math.PI)) * 0.28 : 0),
          z: -0.4,
          face: S.x < c.x ? -1 : 1,
          ground: true,
          speed: 0,
          vy: 0,
          beat: beat + c.p,
          lean: Math.sin((beat + c.p) * Math.PI) * (near ? 0.12 : 0.04),
        });
      }
      // 10人がそろうと、歌が波になって広がり、とどいた雑音を消していく
      const bar = Math.floor(beat / 2);
      if (bar !== wave) {
        wave = bar;
        if (mode === "play" && !goal && who && SIM.full(S))
          rings.add({
            x: S.x,
            y: S.y + 1,
            z: -0.7,
            from: 1,
            to: SIM.K.choir,
            life: 1.3,
            c: g.ISLES.BOW[((bar % 10) + 10) % 10][1],
            o: 0.42,
            flat: false,
          });
      }
      // 空の音楽堂と、城の舞台では、10人が1人ずつ、拍に合わせてはねる
      if (goal && (P.sky || P.castle) && goalT > 0.5) {
        const n = Math.floor(beat);
        if (n !== hop) {
          hop = n;
          const id = g.ISLES.BOW[((n % 10) + 10) % 10][0];
          if (SIM.line(S).includes(id)) {
            cast[id].leap = 1;
            cast[id].squash(1.16);
          }
        }
        if (!met) {
          flash = 0.7;
          g.ISLES.BOW.forEach(([, c], i) =>
            rings.add({
              x: L.goal.x,
              y: L.goal.y + 2,
              z: -0.5,
              from: 0.5,
              to: 7 + i * 0.8,
              life: 1.3,
              c,
              o: 0.7,
              flat: false,
              wait: i * 0.09,
            }),
          );
        }
      }
      marks.draw(S, { dt, time, mode, goal });
      // 助ける2人。歌が届くと、色がもどる
      {
        const G = L.goal,
          on = goal && goalT > 0.5;
        S.guests.forEach((id, i) => {
          const A = actor(id),
            d = i ? 1 : -1;
          A.life = on ? Math.min(1, A.life + dt / 1.3) : 0;
          A.glow = P.night ? 0.3 : 0.14;
          A.root.visible = Math.abs(G.x - cam.x) < 30 && Math.abs(G.y - cam.y) < 20;
          A.pose(dt, {
            x: G.x + d * 1.05,
            y: G.y,
            z: 0.1,
            face: 0,
            ground: !on || goalT > 1.6,
            speed: 0,
            vy: 0,
            beat: on ? beat + i * 0.5 : beat * 0.5 + i * 0.3,
            lean: on ? 0 : Math.sin(time * 0.9 + i) * 0.03,
          });
          if (on && !met) {
            A.squash(1.35);
            A.spin = Math.PI * 4;
            burst(G.x + d, G.y + 1, 26, [TONE[id], "#ffd83a", "#ffffff"], { v: 8, up: 3, g: 7 });
          }
          A.spin *= Math.exp(-dt * 5);
        });
        if (on) met = true;
      }
      if (goal && goalT > 1.2 && goalT < 11 && R() < dt * 26)
        bits.add({
          x: L.goal.x + rr(-8, 8),
          y: L.goal.y + rr(7, 9),
          z: rr(-1.5, 2.5),
          vx: rr(-0.6, 0.6),
          vy: -1.2,
          g: 0.8,
          drag: 0.4,
          vr: rr(-5, 5),
          life: rr(3, 5),
          s: rr(0.12, 0.2),
          sy: 0.55,
          floor: L.goal.y + 0.06,
          c: ["#ff5a5a", "#ffd83a", "#3fd08a", "#8fa8ff", "#ff8fc8", "#ffffff"][Math.floor(R() * 6)],
        });
      // 先頭の子の影と印
      const lp = who ? cast[who].root.position : null,
        fy = lp && !goal ? floorAt(S.x, S.y + 0.2) : null;
      shade.visible = fy !== null && mode === "play";
      if (shade.visible) {
        shade.position.set(lp.x, fy + 0.035, 0.35);
        shade.scale.setScalar(cl(1.05 - (S.y - fy) * 0.07, 0.45, 1.05));
      }
      markT = Math.max(0, markT - dt);
      mark.visible = markT > 0 && !!lp && !goal && !marks.busy && !P.dusk; // 街の面では、かわりに字の札が出る(glass.js)
      if (mark.visible) {
        mark.position.set(lp.x, lp.y + 2.35 + Math.abs(Math.sin(time * 6)) * 0.12, lp.z);
        mark.scale.setScalar(0.9 * Math.min(1, markT * 4));
      }
      P.draw(S, { a, dt, time, camX: cam.x, camY: cam.y, half: (vh * aspect * cam.zoom) / 2, foePrev, between, goal, goalT });
      for (const n of notes)
        if (n.m.visible) {
          n.t += dt;
          const u = n.t / n.life;
          if (u >= 1) {
            n.m.visible = false;
            continue;
          }
          n.m.position.set(n.x + n.d * u, n.y + n.up * (1 - (1 - u) * (1 - u)), n.z);
          n.m.rotation.set(0, 0.3 + Math.sin(u * 5) * 0.25, n.r);
          n.m.scale.setScalar(n.s * Math.min(1, u * 9) * Math.min(1, (1 - u) * 4));
        }
      if (front > S.front && !goal && Math.abs(S.vx) > 3 && S.x > S.front - 1 && R() < dt * 24)
        bits.add({
          x: front + rr(-0.6, 0.3),
          y: cam.y + rr(-0.5, 6),
          z: rr(-2, 1),
          vx: rr(-1, 0),
          vy: rr(0.2, 1.2),
          life: rr(0.6, 1.2),
          s: rr(0.07, 0.14),
          c: ["#ffd83a", "#ff9fd0", "#93d963", "#8fb4ff", "#ffffff"][Math.floor(R() * 5)],
        });
      // 夜の湖の曲では、舞台のまわりを、ほたるが飛ぶ
      if (curtain?.noct && R() < dt * 9 * curtain.noct)
        bits.add({
          x: L.goal.x + rr(-9, 9),
          y: L.goal.y + rr(0.6, 6),
          z: rr(0.8, 3),
          vx: rr(-0.5, 0.5),
          vy: rr(-0.1, 0.4),
          life: rr(1.8, 3.6),
          s: rr(0.06, 0.1),
          c: R() < 0.6 ? "#e8ff9a" : "#9affd8",
        });
      // 夜の蛍と、夜明けの金色のちり。色のもどったところだけを飛ぶ
      if ((P.night || P.dawn || side) && R() < dt * 7) {
        const x = Math.min(front - 1, cam.x + rr(-11, 11)),
          y = P.W.tops(Math.floor(x)) - side * (L.deep || 0);
        if (x > cam.x - 12 && y > cam.y - 8)
          bits.add({
            x,
            y: y + rr(0.4, 3.4),
            z: rr(-3.4, 1.6),
            vx: rr(-0.5, 0.5),
            vy: rr(-0.1, 0.4),
            life: rr(1.8, 3.6),
            s: rr(0.06, 0.1),
            c: P.dawn ? (R() < 0.6 ? "#ffe6a8" : "#ffc4b0") : R() < 0.6 ? "#e8ff9a" : "#9affd8",
          });
      }
      if (P.sky && R() < dt * 5)
        bits.add({
          x: cam.x + rr(-8, 12),
          y: cam.y + rr(0, 9),
          z: rr(-6, 2),
          vx: rr(-1.4, -0.4),
          vy: rr(-0.7, -0.2),
          vr: rr(-3, 3),
          life: rr(3, 5),
          s: rr(0.09, 0.15),
          sy: 0.6,
          c: ["#ffffff", "#ffd8ea", "#e4d4ff", "#fff0b8"][Math.floor(R() * 4)],
        });
      bits.step(dt);
      rings.step(dt);

      // カメラ
      const half = (vh * aspect) / 2;
      const play = mode === "play" && !goal;
      // S.y を、いま見ている側の高さにそろえる
      const seen = () => (L.deep && L.side(S.y) !== side ? S.y + (side ? -L.deep : L.deep) : S.y);
      stood = S.ground ? stood + dt : 0;
      if (stood > 0.4) dived = false;
      // 返し方 1: 水面の下にいる間は、返さずに、さかさまのまま見せる。高い段の池では、画面に入りきらないので、返す
      const under =
        way === 1 && play && S.phase === "play" && L.deep && L.side(S.y) !== side && stood < 0.12 && (dived || seen() + side * L.deep < 1);
      if (L.deep && L.side(S.y) !== side) dived = true;
      if (L.deep && L.side(S.y) !== side && !under) {
        // 水面のむこうへ。カメラも、同じ高さのまま、むこうへうつる
        side = 1 - side;
        const d = side ? -L.deep : L.deep;
        if (Math.abs(cam.y - S.y) > L.deep / 2) cam.y += d;
        cam.gy = S.y;
        turn = calm || mode !== "play" ? 0 : 1;
        if (way === 2 && turn) {
          turn = 0;
          snap = true;
        }
      }
      turn = Math.max(0, turn - dt / 0.38);
      const base = side * -(L.deep || 0); // 水面の高さ
      const sy = seen();
      if (S.ground || sy < cam.gy) cam.gy = sy;
      else if (sy > cam.gy + 3.4) cam.gy = sy - 3.4;
      let tx = S.x + S.face * 1.5 + cl(S.vx * 0.24, -3.4, 3.4),
        ty = cam.gy,
        tz = 1;
      if (mode === "title") {
        // 舞台を正面から。1人入るたびに、少しずつ寄る
        tx = L.goal.x;
        ty = L.goal.y;
        tz = Math.max(9.6 / (vh * aspect), [1.02, 0.98, 0.95, 0.92, 0.88][curtain.voices]);
      } else if (mode === "juke") {
        tx = L.goal.x;
        ty = L.goal.y;
        tz = deckZoom;
      } else if (tour) {
        ({ x: tx, y: ty, zoom: tz } = curtain.cam);
        cam.snap = true; // なめらかな動きは、ending.js が決めている
      } else if (mode === "select") {
        tx = S.x - 1.2;
        tz = rowZoom;
      } else if (goal) {
        tx = L.goal.x;
        ty = L.goal.y - 0.2;
        tz = Math.max(mode === "result" && aspect > 1 ? 1.08 : 0.95, 13 / (vh * aspect));
        if (P.lake) tz = Math.max(tz, 1.2);
      } else {
        if (low > 0.5 && !P.dusk && !P.snow) tz = 0.84;
        // 城では、部屋ごとに、引く度合いが決まっている。静けさの波が来る廊下では、波の来るほうを、広く見せる
        const room = P.castle && g.CASTLE.ROOMS[L.segs.find(s => S.x < s.x + s.w)?.wall];
        if (room) tz = room.zoom;
        if (S.calls.some(q => q.tide && !S.helps[q.i].open && Math.abs(q.x - S.x) < SIM.K.tideFar + 4)) tx = S.x + 5;
        // こだまの谷では、4拍おくれて来るこだまも見えるように、いつも少し引いて、うしろも見せる
        if (P.snow) {
          tz = 1.26;
          tx = S.x - S.face * 0.9;
        }
        // 湖では、いつも引いて、水面に映るむこう側まで見せる。水面の線は、のぼるまでは動かさない
        if (P.lake) {
          tz = 1.45;
          ty = base + Math.max(0, cam.gy - base - 3);
          // 返し方 1: 飛びこみつづけている間は、上も下も同じだけ見える所で、止めておく
          if (way === 1 && dived) ty = under ? base - 1 - Math.max(0, sy - base - 5) : Math.max(base - 1, ty - 1);
        }
        // 大波に追われている間は、もっと引いて、うしろの波も見せる
        if (S.hunt && !S.hunt.over) {
          tz = 1.62;
          tx = S.x - 0.6;
        }
        // 前に高いがけがあるときは、少し引いて、上まで見せる
        let top = 0;
        for (let d = 0; d < 9 && !P.lake && !room; d++) top = Math.max(top, P.W.tops(Math.floor(S.x + S.face * d)) - cam.gy);
        if (low < 0.5) tz = Math.max(tz, cl(1 + (top - 5.4) * 0.07, 1, 1.3));
        // ボタンや左右の鈴の近くでは、それと、とびらや橋を、いっしょに見せる
        const span = spans.find(
          q =>
            S.x > q.a - 4 &&
            S.x < q.b + 1.5 &&
            Math.abs(S.y - q.y) < 6 &&
            q.list.some(i => (L.helps[i].by === "press" ? !S.helps[i].kept : S.helps[i].open < 110)),
        );
        if (span) {
          const w = cl(span.b - span.a + 4, tz * vh * aspect, 1.35 * vh * aspect);
          tz = w / (vh * aspect);
          tx = cl((span.a + span.b) / 2, S.x - w / 2 + 3, S.x + w / 2 - 3);
          reach = 1;
        }
        // 声の井戸では、少し引いて、下の階まで見せる
        const deep = L.panes.length && L.segs.find(s => s.deep && S.x > s.x + 5 && S.x < s.x + 18);
        if (deep) {
          tz = 1.38;
          ty = Math.max(cam.gy - 4, deep.base - 10);
          tx = mix(S.x, deep.x + 12.5, 0.7);
        }
        // 歌い返しでは、大窓の前で止まって、窓ぜんたいを見せる
        const call = S.calls.find(
          q => !q.tide && !S.helps[q.i].open && Math.abs(q.x - S.x) < SIM.K.callNear + 1 && Math.abs(q.y - S.y) < 9,
        );
        if (call) {
          tz = 1.36;
          ty = call.y - 4.6;
          tx = mix(S.x, call.x, 0.8);
        }
        // おばけが手を貸してくれている間は、両方が見えるところまで引く
        S.helps.forEach((h, i) => {
          if (h.by === "press" || h.by === "twin") return;
          const wait = !h.open && h.t > 6;
          if (!wait && !(h.open && h.open < 110)) return;
          const own = h.by === "cord", // 鈴の門と虹の橋では、ひもではなく、あいた所を見せる
            q = P.helps[i],
            a = own ? Math.min(S.x, h.sx - 1.5, h.bridge ? S.x : h.x) : Math.min(S.x, q.a - 1),
            b = own ? Math.max(S.x, h.sx + 1.5, h.bridge ? h.x : S.x) : Math.max(S.x, Math.min(q.b, S.x + 18) + 1);
          tx = (a + b) / 2;
          tz = Math.max(tz, Math.min(1.35, (b - a + 6) / (vh * aspect)));
          reach = 1;
        });
      }
      if (cam.snap) {
        cam.snap = false;
        cam.x = tx;
        cam.y = ty;
        cam.zoom = tz;
      }
      reach = Math.max(0, reach - dt * 0.7);
      seat += ((mode === "result" ? (aspect > 1 ? 0.08 : 0.05) : 0) - seat) * ease(dt, 2.4);
      titleAt = titleAt === null ? titleTo : titleAt + (titleTo - titleAt) * ease(dt, 6);
      cam.x += (tx - cam.x) * ease(dt, goal ? 2 : 3.6);
      if (play) cam.x = cl(cam.x, S.x - half * mix(0.3, 0.72, Math.min(1, reach * 2)), S.x + half * mix(0.5, 0.86, Math.min(1, reach * 2)));
      cam.y += (ty - cam.y) * ease(dt, goal ? 2 : 5.5);
      cam.zoom += (tz - cam.zoom) * ease(dt, 2.4);
      const cave = play && L.at(Math.floor(S.x), Math.floor(S.y + 0.5)) === LV.CAVE;
      low += ((cave ? 1 : 0) - low) * ease(dt, 2.6);
      const D = (vh * cam.zoom) / 2 / Math.tan((15 * Math.PI) / 180),
        ly =
          cam.y +
          vh *
            cam.zoom *
            (tour ? curtain.sit : hall || mode === "select" ? titleAt : (P.lake ? 0.075 : 0.243) - low * 0.09 - (goal ? 0 : lift) + seat);
      shake = calm ? 0 : Math.max(0, shake - dt * 1.1);
      const jx = Math.sin(time * 71) * shake * 0.5,
        jy = Math.cos(time * 83) * shake * 0.5;
      // ひっくり返る動きの前の半分は、まだ、もとの側から見ている
      const old = turn > 0.5 || snap,
        from = old ? 1 - side : side,
        slip = old ? (side ? L.deep : -L.deep) : 0;
      camera.position.set(cam.x + jx, ly + slip + D * 0.115 + jy, D);
      camera.lookAt(cam.x + jx, ly + slip + jy, 0);
      camera.updateMatrixWorld();
      scene.fog.near = D + 3;
      scene.fog.far = D + 34;
      {
        const s = 34 / 2048,
          sx = Math.round(cam.x / s) * s,
          sy = Math.round((cam.y + slip) / s) * s;
        sun.target.position.set(sx, sy + 2, -1);
        if (P.dusk)
          sun.position.set(sx + 9, sy + 15, 15); // 夕日は、低く、右から
        else sun.position.set(sx - 11, sy + 21, 14);
      }
      for (const p of P.W.parts) {
        const on = p.x + p.w > cam.x - half * 2.3 && p.x < cam.x + half * 2.3;
        p.m.visible = p.f.visible = on;
      }
      if (P.lake) P.W.drift(cam.x, time);
      else P.W.clouds.position.x = Math.sin(time * 0.012) * 5;
      // 夜の舞台に近づいたら、遠くの山を下げて、月を大きく見せる
      if (P.lake);
      else if (P.sky) P.W.mount.position.set(cam.x * 0.78, cam.y * 0.9, 0);
      else if (P.dusk || P.snow || P.castle) P.W.mount.position.set(cam.x * 0.8, cam.y * 0.86, 0);
      else P.W.mount.position.set(cam.x * 0.72, cam.y * 0.8 - (P.night || P.dawn ? cl((cam.x - L.goal.x + 40) / 36) * 7 : 0), 0);
      // 色の境目と、声の数でくすむ色
      const still = hall || mode === "select",
        want = over ? S.x - 40 : S.front + 1.15;
      front += (want - front) * ease(dt, over ? 1.6 : front < S.x - 12 ? 2.4 : 14);
      if (still) front = curtain ? curtain.front : -60;
      U.uFrontX.value = front;
      TMP.set(front, ly, 0).project(camera);
      U.uFront.value = cl(TMP.x * 0.5 + 0.5, -0.3, 1.4);
      U.uSat.value +=
        ((goal ? 1 : curtain || !S.crew.length ? [0, 0.4, 0.62, 0.82, 1][curtain ? curtain.voices : S.order.length] : hues()) -
          U.uSat.value) *
        ease(dt, S.crew.length ? 1.6 : 4);
      if (curtain) {
        U.uDark.value = curtain.dark < 0.01 ? 0 : curtain.dark;
        U.uLamp.value.forEach((v, i) => (curtain.lamps[i] ? v.set(...curtain.lamps[i]) : v.set(0, 0, 0)));
      } else gloom(dt, still);
      rainbow(dt);
      flash = Math.max(0, flash - dt * 4);
      if (veil) {
        soft += ((way === 2 && play && P.lake && dived ? 1 : 0) - soft) * ease(dt, dived ? 7 : 1.6);
        fade = Math.max(0, fade - dt / 0.4);
        veil.haze.visible = soft > 0.01;
        veil.haze.material.opacity = soft * 0.62;
        veil.haze.position.set(cam.x, -L.deep / 2 || 0, -7.5);
        veil.last.visible = false;
      }
      if (P.lake) reflect(from, ly + slip - from * -L.deep, D, hidden);
      else heaven();
      if (veil && fade) {
        veil.last.visible = true;
        veil.last.material.uniforms.uK.value = fade * fade * (3 - 2 * fade);
      }
      if (!hidden) renderer.render(scene, camera);
      if (snap) {
        // いまの絵をとっておいて、つぎのコマから、むこうの湖の絵の上で、うすくしていく
        snap = false;
        fade = 1;
        const w = canvas.width,
          h = canvas.height;
        if (veil.shot?.width !== w || veil.shot.height !== h) {
          veil.shot?.dispose();
          veil.shot = screenCopy(w, h);
          veil.last.material.uniforms.uMap.value = veil.shot.texture;
        }
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(veil.shot);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = true;
      }
      if (turn) camera.updateProjectionMatrix();
    }
    // 湖の水面に、むこう側の湖を映す。水面で上下をひっくり返したカメラで、むこう側を描いておき、水面にはる。
    // from: 見ている側。up: 水面からの、カメラが見る高さ
    const eye = new THREE.PerspectiveCamera(30, 16 / 9, 2, 140);
    function reflect(from, up, D, hidden) {
      const there = 1 - from,
        line = g.LAKE.LEVEL,
        { sides } = P.W,
        u = water.material.uniforms,
        yOf = k => -k * L.deep;
      water.position.set(Math.round(camera.position.x), yOf(from) + line, D - 52.3); // 手前のはしは、カメラのすぐ下まで
      if (!hidden) {
        eye.aspect = aspect;
        eye.updateProjectionMatrix();
        eye.position.set(camera.position.x, yOf(there) + 2 * line - (up + D * 0.115), D);
        eye.lookAt(camera.position.x, yOf(there) + 2 * line - up, 0);
        eye.updateMatrixWorld();
        heaven(there);
        sides.forEach((s, k) => (s.G.visible = k === there));
        water.visible = false;
        // 合唱隊は、どちらの湖にも見える(水面に映る)
        const moved = [];
        for (const id in cast) {
          const p = cast[id].root.position;
          if (!cast[id].root.visible) continue;
          const h = p.y > -L.deep / 2 ? p.y : p.y + L.deep;
          moved.push([p, p.y]);
          // 返し方 1: 上にいる子は映さない(その子が、今どちらにいるか、迷わないように)
          p.y = way === 1 && dived && L.side(p.y) === from ? 999 : yOf(there) + h;
        }
        const { x, y } = U.uRes.value;
        U.uRes.value.set(pane.width, pane.height);
        renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(pane);
        renderer.render(scene, eye);
        renderer.setRenderTarget(null);
        renderer.shadowMap.autoUpdate = true;
        U.uRes.value.set(x, y);
        for (const [p, y] of moved) p.y = y;
        water.visible = true;
      }
      sides.forEach((s, k) => (s.G.visible = k === from));
      heaven(from);
      u.uTint.value.set(from ? "#1c3a86" : "#141a56");
      u.uClear.value = mix(u.uClear.value, way === 1 && dived ? 1 : 0, 0.12);
      u.uShine.value.set(from ? "#c8dcff" : "#ffffff");
      // ひっくり返る動き。水面の線をはさんで、上下をおしつぶし、裏返して、またのばす
      TMP.set(camera.position.x, yOf(from) + line, 3).project(camera);
      const s = turn ? Math.max(0.16, Math.abs(Math.cos((1 - turn) * Math.PI))) : 1,
        e = camera.projectionMatrix.elements;
      u.uLine.value = TMP.y * 0.5 + 0.5;
      u.uFlat.value = s;
      if (turn) {
        for (let c = 0; c < 4; c++) e[c * 4 + 1] = e[c * 4 + 1] * s + TMP.y * (1 - s) * e[c * 4 + 3];
        camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      }
    }

    // 音のない城の、色のこさ。1人のときは、ほとんど灰色。見つけた子がふえるほど、もどってくる
    const hues = () => (0.04 + 0.096 * (S.crew.length + S.posts.filter(q => q.on).length)) * (1 - 0.12 * (S.team.length - S.order.length));
    // 暗い森。歌う声が多いほど、まわりが明るい。城のまっくらな部屋では、ホワイトの守りの光が多いほど
    const inDark = x => L.segs.some(s => s.dark && x > s.x + 1 && x < s.x + s.w - 1);
    function gloom(dt, still) {
      dark += ((!still && inDark(S.x) ? 1 : 0) - dark) * ease(dt, 1.8);
      U.uDark.value = dark < 0.01 ? 0 : dark;
      if (!U.uDark.value) return;
      lampR += ((P.castle ? 3.2 + 2.3 * S.ward : [0, 3, 4.5, 6, 7.5][S.order.length]) - lampR) * ease(dt, 3);
      const list = [[S.x, S.y + 0.9, lampR + Math.sin(time * 5) * 0.08]],
        rest = P.shine([]).sort((a, b) => Math.abs(a[0] - cam.x) - Math.abs(b[0] - cam.x));
      for (const id of S.team) {
        const c = S.ch[id];
        if (c.state === "bubble") list.push([c.x, c.y + 0.8, 1.9]);
      }
      list.push(...rest);
      U.uLamp.value.forEach((v, i) => (list[i] ? v.set(...list[i]) : v.set(0, 0, 0)));
    }
    // 空にかかる虹。10本のうち、今いっしょに歌っている子の色だけが、はっきり光る
    function rainbow(dt) {
      const sung = P.castle && goalT > 0.6 && S.phase === "goal"; // 城の、さいごの舞台にもかかる
      U.uBow.value.w = P.sky || sung || curtain?.bow ? 2.4 : 0; // エンディングでは、さいごのサビから
      if (!U.uBow.value.w) return;
      const on = mode === "select" ? S.team : SIM.line(S),
        k = cl(cam.x / L.w);
      if (curtain?.bow) U.uBow.value.set(aspect * 60, ...curtain.bow, 2.4);
      else U.uBow.value.set(aspect * 60 * mix(1.3, 1, k), 14 + k * 8, 84, 2.4);
      g.ISLES.BOW.forEach(([id], i) => {
        const h = U.uHue.value[i],
          want = on.includes(id) ? mix(0.5, 0.86, cl((cam.x - L.goal.x + 60) / 50)) : 0.07;
        if (!h.x) h.set(...rgb(g.ISLES.BOW[i][1]).map(v => v / 255), 0);
        h.w += (want - h.w) * ease(dt, 2.5);
      });
    }
    // 空と日ざし。k: 湖の、昼(0)か夜(1)か
    function heaven(k = 0) {
      const mood = mode === "juke" ? MOOD[board.song] : curtain?.sky || null, // ジュークボックスでは、その曲の面の空
        name = mood ? mood[0] : L.stage.look || L.stage.theme,
        T = P.tower,
        // 塔をのぼる間は、横に進むかわりに、高さで空を変える
        x = mood ? mood[1] : T && cam.x > T.x && cam.x < T.x + T.w ? T.x + T.w * cl((cam.y - T.base) / 28) : cam.x,
        noct = curtain?.noct || 0; // ジュークボックスの、夜の湖の曲。昼の空から、夜の空へ
      // 空 A の、横 x の所の色と明るさを、u の割合だけまぜる
      const v = { light: [0, 0], moon: [0, 0, 0, 0], star: [0], aurora: [0, 0, 0, 0] },
        blend = (A, u) => {
          let i = 0;
          while (i < A.length - 2 && x > A[i + 1].x) i++;
          const p = A[i],
            q = A[i + 1],
            m = cl((x - p.x) / (q.x - p.x)),
            into = (o, a, b) => o.forEach((_, n) => (o[n] = mix(o[n], mix(a[n], b[n], m), u)));
          look.forEach((c, j) => into(c, p.c[j], q.c[j]));
          for (const k in v) into(v[k], p[k], q[k]);
        };
      blend(LOOK[name + (k ? "N" : "")], 1);
      if (noct && LOOK[name + "N"]) blend(LOOK[name + "N"], noct);
      for (let j = 0; j < 5; j++) sky.userData.sky[j].setRGB(look[j][0] / 255, look[j][1] / 255, look[j][2] / 255, THREE.NoColorSpace);
      const C = (o, c) => o.setRGB(c[0] / 255, c[1] / 255, c[2] / 255, THREE.SRGBColorSpace),
        [li, am] = v.light,
        [mx, my, mr, mg] = v.moon,
        [star] = v.star,
        [light, edge, hue] = v.aurora,
        gone = curtain ? curtain.dark : dark,
        shut = 1 - gone * 0.55;
      C(scene.fog.color, look[5]);
      C(sun.color, look[6]);
      C(hemi.color, look[7]);
      if (gone > 0.01) scene.fog.color.multiplyScalar(1 - gone * 0.85);
      sun.intensity = li * shut;
      hemi.intensity = am;
      U.uStar.value = star;
      U.uAurora.value.set(light, edge, cam.x * 0.012, hue);
      U.uSun.value = P.dawn || P.sky || P.dusk || P.castle || curtain?.sun ? 1 : 0;
      U.uMoon.value.set(mx * aspect * 120, my, noct ? 0 : mr, mg); // 夜の湖の舞台では、月は、幕のほうに出る(show.js)
    }
    // 画質: 3 = きれい 〜 0 = 軽い
    function quality(q) {
      fine = q;
      soak();
      sun.castShadow = q > 0;
      const s = q > 1 ? 2048 : 1024;
      if (sun.shadow.mapSize.x !== s) {
        sun.shadow.mapSize.set(s, s);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
    }
    // 画面の中の場所(0〜1)。文字を置くのに使う
    const where = (x, y, z = 0) => {
      TMP.set(x, y, z).project(camera);
      return { x: TMP.x * 0.5 + 0.5, y: 0.5 - TMP.y * 0.5 };
    };
    // 舞台で、画面の (x, y)(0〜1)に見えている子。手前の子から順に、絵のドットに当たっているかで決める
    const pick = (x, y) =>
      Object.keys(cast)
        .filter(id => cast[id].root.visible)
        .sort((a, b) => cast[b].root.position.z - cast[a].root.position.z)
        .find(id => {
          const { rows } = g.CHARACTERS.get(id).pixels,
            p = cast[id].root.position,
            half = (rows[0].length * PX) / 2,
            a = where(p.x - half, p.y, p.z),
            b = where(p.x + half, p.y + half * 2, p.z),
            n = rows.length,
            foot = rows.findLastIndex(r => /[^.]/.test(r)),
            cx = Math.floor(((x - a.x) / (b.x - a.x)) * n),
            cy = foot - Math.floor(((a.y - y) / (a.y - b.y)) * n);
          // ふちのドットは押しにくいので、2ドット外まで
          for (let j = -2; j < 3; j++) for (let i = -2; i < 3; i++) if ((rows[cy + j]?.[cx + i] ?? ".") !== ".") return true;
        });
    const head = id => {
      const p = cast[id].root.position;
      return where(p.x, p.y + 2.05, p.z);
    };
    // 面をえらぶ画面で、i 番目の子の足もとが画面のどこにあるか
    const feet = i => {
      const p = stand(i);
      return where(p.x, p.y);
    };
    // タイトルで、その声部の子の足もとが画面のどこにあるか。on は、もう着いたか
    const placeOf = p => {
      const q = show.singer(p);
      return { ...where(q.x, q.y), on: q.on };
    };
    load(first);
    return {
      draw,
      before,
      event,
      note,
      chime,
      hop: ending.hop, // エンディングで、その子たちが、ぴょんと、とぶ
      load,
      warm,
      resize,
      seat: seatAt,
      stand,
      quality,
      flipping,
      where,
      feet,
      singer: placeOf,
      pick,
      head,
      renderer,
      camera,
      cam,
      scene,
      stages,
      get P() {
        return P;
      },
      get flash() {
        return calm ? 0 : flash;
      },
      get front() {
        return front;
      },
      set front(v) {
        front = v;
      },
    };
  }
  g.VIEW = { create, TONE };
})(globalThis);
