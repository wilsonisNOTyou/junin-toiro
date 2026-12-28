/* このゲームに登場する子(js/sim.js の CAST にいる子)の絵だけを抜きだして、characters.js を作る。
   もとのデータは、手もとの private/characters.js(リポジトリには入れない)。
   使い方: node tools/cast.js */
const fs = require("fs"),
  path = require("path");
const from = path.join(__dirname, "../private/characters.js"),
  to = path.join(__dirname, "../characters.js");
if (!fs.existsSync(from)) {
  console.error("もとのデータ private/characters.js がありません。持ち主の手もとにあるものを置いてから、もう一度動かしてください。");
  process.exit(1);
}
const all = require(from),
  ids = Object.keys(require("../js/sim.js").CAST),
  list = ids.map(id => ({ id, pixels: all.get(id).pixels }));
const code = `/* このゲームに登場する子のドット絵。tools/cast.js が作ったファイルなので、直接は直さない。
   CHARACTERS.get("red").pixels … 32×32 の絵。rows の1文字が1マスで、色は palette、「.」は透明
   CHARACTERS.draw(ctx, "red", x, y, 倍率, きらめきも描くか) … canvas に描く */
(function (g) {
  const list = [
${list.map(c => "    " + JSON.stringify(c)).join(",\n")},
  ];
  const get = id => list.find(c => c.id === id);
  ${all.draw.toString()}
  g.CHARACTERS = { list, get, draw };
})(globalThis);
`;
fs.writeFileSync(to, code);
console.log(`characters.js に、${ids.length}体の絵を書きだした(${Math.round(code.length / 1000)}KB): ${ids.join(" ")}`);
