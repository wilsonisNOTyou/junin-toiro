// 曲の確認: 小節の長さ、声域、和音の外の音、半音のぶつかりを調べる
const S = require("../js/song.js"),
  L = require("../js/level.js");
// 声の高さごとの、むりなく出せる広さ。助けた子は、少しだけ広い。ソロ(先頭の子だけが歌う主旋律)のときも、少し広い
const RANGE = {
    S: ["G4", "A5"],
    A: ["G3", "D5"],
    T: ["G3", "A4"],
    B: ["E2", "E3"],
    "S-": ["G4", "A5"],
    "A+": ["G3", "D5"],
    "T+": ["G3", "A4"],
    "B+": ["E2", "A3"],
  },
  GUEST = { S: ["G4", "B5"], A: ["G3", "D5"], T: ["G3", "A4"], B: ["E2", "G3"] };
const NAME = m => "C C# D D# E F F# G G# A A# B".split(" ")[m % 12] + (Math.floor(m / 12) - 1);
let bad = 0;
// size は、1小節の長さ(8分音符の数)
function check(label, parts, chords, size, guests = {}) {
  const on = {},
    where = i => `${label} ${Math.floor(i / size) + 1}小節 ${(i % size) / 2 + 1}拍`;
  for (const [k, ns] of Object.entries(parts)) {
    const [lo, hi] = (RANGE[k] || GUEST[guests[k]]).map(S.midi);
    for (const n of ns)
      if (n.m < lo || n.m > hi) {
        bad++;
        console.log(label, k, "声域の外", NAME(n.m), (n.at / size + 1).toFixed(2));
      }
    on[k] = i => ns.find(n => n.at <= i && n.at + n.len > i);
  }
  for (let i = 0; i < chords.length * size; i++) {
    const bar = chords[Math.floor(i / size)],
      ch = bar[Math.floor(((i % size) / size) * bar.length)],
      tones = S.chordTones(ch),
      now = Object.keys(parts)
        .map(k => [k, on[k](i)])
        .filter(x => x[1]);
    const strong = i % (size === 6 ? 6 : 4) === 0;
    for (const [k, n] of now)
      if (strong && n.at === i && !tones.includes(n.m % 12)) console.log(`${where(i)} [${ch}] ${k}=${NAME(n.m)} は和音の外(強拍)`);
    for (let a = 0; a < now.length; a++)
      for (let b = a + 1; b < now.length; b++) {
        const d = Math.abs(now[a][1].m - now[b][1].m);
        if (d === 1 || d === 13) {
          bad++;
          console.log(`${where(i)} [${ch}] ${now[a][0]}=${NAME(now[a][1].m)} と ${now[b][0]}=${NAME(now[b][1].m)} が半音でぶつかる`);
        }
      }
  }
}
const all = (keys, f) => Object.fromEntries([...keys].map(k => [k, f(k)]));
for (const [i, Q] of [...S.SONGS, S.TITLE, S.END].entries()) {
  const extra = Object.keys(Q.guests || {}),
    dark = Q.night && Object.fromEntries([..."SATB", ...extra].map(k => [k, Q.part(k + "*")])), // 7面の、夜の声
    size = Q.beats * 2,
    solos = Object.keys(Q.solo || {});
  for (const k of Object.keys(Q.parts))
    if (Q.parts[k].length !== Q.chords.length) console.log(Q.name, k, "小節の数が違う", Q.parts[k].length, ++bad);
  // 先頭の子が主旋律を1人で歌う曲では、だれが先頭のときも調べる
  check(Q.name, all("SATB", Q.part), Q.chords, size);
  for (const p of solos)
    check(
      `${Q.name}(${p}が先頭)`,
      all(
        [..."SATB"].map(k => (k === p ? k + "+" : k === "S" ? "S-" : k)),
        Q.part,
      ),
      Q.chords,
      size,
    );
  if (extra.length) check(`${Q.name}(${4 + extra.length}人)`, all(["S", "A", "T", "B", ...extra], Q.part), Q.chords, size, Q.guests);
  if (dark) {
    if (Q.night.chords.length !== Q.chords.length) console.log(Q.name, "昼と夜で、長さが違う", ++bad);
    check(
      Q.name + "(夜)",
      all("SATB", k => dark[k]),
      Q.night.chords,
      size,
    );
    check(Q.name + "(夜、10人)", dark, Q.night.chords, size, Q.guests);
    // 同じふしであること: ソプラノの音の並びは、昼と夜で、長さも上がり下がりも同じ(8面の night は、タイトルの曲なので、ちがってよい)
    const [a, b] = [Q.part("S"), dark.S];
    if (!Q.hall && (a.length !== b.length || a.some((n, i) => n.at !== b[i].at || n.len !== b[i].len || n.m - b[i].m > 1 || n.m < b[i].m)))
      console.log(Q.name, "昼と夜の旋律が違う", ++bad);
  }
  if (Q.finale)
    check(Q.name + "の結び", all(Object.keys(Q.finale.parts), Q.finalePart), Q.finale.chords, size, { ...Q.guests, ...Q.finale.guests });
  // どの曲にも、10人ぶんの声があること(ジュークボックスで、みんなで歌う)。途中で加わる面では、結びにも
  const voices = Object.values(Q.guests).sort().join("");
  if (voices !== "ABBSST" || (L.STAGES[i]?.meets && Object.keys(Q.finale.parts).length !== 10))
    console.log(Q.name, "10人ぶんの声がない", voices, ++bad);
  // しかけは曲の拍に合わせて動く。面と曲の速さと拍子が同じで、曲がひとまわりしても、2小節ごとの区切りがずれないこと
  const s = L.STAGES[i];
  if (s && (s.bpm !== Q.bpm || (s.beats || 4) !== Q.beats))
    console.log(Q.name, "面の速さや拍子と違う", s.bpm, s.beats, Q.bpm, Q.beats, ++bad);
  if ((Q.chords.length - Q.intro) % 2) console.log(Q.name, "繰り返す小節が、偶数ではない", ++bad);
  console.log(`${Q.name}: 長さ ${Q.length.toFixed(1)}秒 / 繰り返しの頭 ${Q.loopStart.toFixed(1)}秒 / 結び ${Q.finaleLength.toFixed(1)}秒`);
}
// タイトルの曲: 1人ずつ加わる。加わる前は、その声が鳴らない
for (const [k, bar] of Object.entries(S.TITLE.enter)) {
  const at = S.TITLE.part(k)[0].at / 8;
  if (at < bar || at >= bar + 1) console.log("タイトルの", k, "は", bar + 1, "小節めから加わるはずが、", at + 1, ++bad);
}
console.log("問題", bad);
process.exit(bad ? 1 : 0);
