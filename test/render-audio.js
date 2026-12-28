// 声と効果音を WAV に書き出す(耳や数字で確かめるため)。 node test/render-audio.js 書き出し先 曲(0〜7 か title か end)。7面の曲(6)は、夜の声も part_S_night.wav のように書き出す
const fs = require("fs"),
  path = require("path"),
  S = require("../js/song.js"),
  V = require("../js/voice.js").makeVoice();
const dir = process.argv[2];
fs.mkdirSync(dir, { recursive: true });
const wav = (f, x, sr = 32000) => {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + x.length * 2, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(sr, 24);
  b.writeUInt32LE(sr * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write("data", 36);
  b.writeUInt32LE(x.length * 2, 40);
  let clip = 0;
  for (let i = 0; i < x.length; i++) {
    const v = Math.round(x[i] * 32767);
    if (v > 32767 || v < -32768) clip++;
    b.writeInt16LE(Math.max(-32768, Math.min(32767, v)), 44 + i * 2);
  }
  fs.writeFileSync(path.join(dir, f), b);
  return clip;
};
const [, , , no = 0] = process.argv,
  Q = { title: S.TITLE, end: S.END }[no] || S.SONGS[no],
  // だれが、どの声部を歌うか。P と Q は助けた2人。タイトルの小さい字は、あとから加わる子
  WHO = {
    0: { S: "red", A: "green", T: "silver", B: "black", P: "pink", Q: "blue" },
    1: { S: "pink", A: "green", T: "blue", B: "black", P: "yellow", Q: "navy" },
    2: { S: "red", A: "yellow", T: "silver", B: "navy", P: "white", Q: "brown" },
    3: { S: "white", A: "yellow", T: "blue", B: "brown", s: "red", x: "pink", a: "green", t: "silver", b: "black", y: "navy" },
    // 三拍子の曲は、主旋律を歌う子が代わる。"S-" は、うしろにいるソプラノ
    4: {
      S: "red",
      A: "green",
      T: "silver",
      B: "navy",
      "S-": "red",
      "A+": "green",
      "T+": "silver",
      "B+": "navy",
      s: "white",
      x: "pink",
      a: "yellow",
      t: "blue",
      b: "black",
      y: "brown",
    },
    5: { S: "red", A: "green", T: "silver", B: "black", s: "white", x: "pink", a: "yellow", t: "blue", b: "navy", y: "brown" },
    6: { S: "pink", A: "yellow", T: "silver", B: "brown", s: "red", x: "white", a: "green", t: "blue", b: "navy", y: "black" },
    7: { S: "red", A: "yellow", T: "silver", B: "brown", s: "pink", x: "white", a: "green", t: "blue", b: "black", y: "navy" },
    title: { S: "red", A: "green", T: "silver", B: "black", s: "pink", s2: "white", a: "yellow", t: "blue", b: "navy", b2: "brown" },
    end: { S: "red", A: "green", T: "silver", B: "black", s: "pink", x: "white", a: "yellow", t: "blue", b: "navy", y: "brown" },
  }[no];
for (const k in WHO) {
  const part = Q.parts[k] ? k : k[0]; // s2 は、2人で歌う s の、2人目
  if (!Q.parts[part]) continue;
  const t = Date.now(),
    x = V.sing(WHO[k], Q.part(part), Q.length);
  console.log(Q.name, k, WHO[k], "計算", Date.now() - t, "ms / 音割れ", wav(`part_${k}.wav`, x));
  if (Q.night) console.log(Q.name, k, WHO[k], "夜 / 音割れ", wav(`part_${k}_night.wav`, V.sing(WHO[k], Q.part(k + "*"), Q.length)));
}
if (Q.finale) for (const k in WHO) if (Q.finale.parts[k]) wav(`fin_${k}.wav`, V.sing(WHO[k], Q.finalePart(k), Q.finaleLength));
const base = { red: 72, pink: 76, white: 74, green: 67, yellow: 69, silver: 60, blue: 62, black: 48, navy: 50, brown: 46 };
for (const id of new Set(Object.values(WHO)))
  for (const c of ["hop", "lost", "back", "call"]) wav(`cry_${id}_${c}.wav`, V.cry(id, c, base[id]));
for (const f of V.FX) wav(`fx_${f}.wav`, V.fx(f));
