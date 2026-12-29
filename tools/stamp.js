// index.html が読むファイルの名前のうしろに、中身から作った印(?v=)を付ける。
// 中身が変わると印も変わるので、ブラウザに残っている古いファイルと、新しいファイルがまざらない。
// 使い方: js や css を直したら node tools/stamp.js。--check を付けると、直さずに、合っているかだけを見る
const fs = require("fs"),
  path = require("path"),
  crypto = require("crypto"),
  root = path.join(__dirname, ".."),
  file = path.join(root, "index.html"),
  was = fs.readFileSync(file, "utf8"),
  now = was.replace(/((?:<script src|<link rel="stylesheet" href)=")([^"?]+)(?:\?v=\w+)?"/g, (_, head, name) => {
    const hash = crypto
      .createHash("sha256")
      .update(fs.readFileSync(path.join(root, name)))
      .digest("hex");
    return `${head}${name}?v=${hash.slice(0, 8)}"`;
  });
if (process.argv.includes("--check")) {
  console.log(was === now ? "印は合っている" : "印が古い。node tools/stamp.js を流す");
  process.exitCode = was === now ? 0 : 1;
} else fs.writeFileSync(file, now);
