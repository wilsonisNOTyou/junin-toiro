/* さかさまの湖のしかけの絵。水面と、そこに映るむこうの湖、映っている足場、はすの葉と水門、うず、はねる雑音のしぶき、
   高い段の池、もや、大波。見た目だけで、当たりの決まりは sim.js が持つ。映る絵そのものは、view.js が描いて、ここの水面にはる */
(function (g) {
  const THREE = g.THREE,
    { hash, Builder, WHITE, material, U } = g.VOXEL,
    { cl, mix, ease, place, inst } = g.FX,
    { LAKE } = g,
    LV = g.LEVEL,
    COL = new THREE.Color(),
    SOLID = { under: true, back: true },
    TOP = LAKE.LEVEL, // 水面の、見た目の高さ
    PAIR = ["#ff9ad0", "#ffd45a", "#8fe0ff"], // はすの葉と、その水門の印の色
    NOISE = `uniform sampler2D uNoise; uniform vec2 uRes; uniform float uTime;`;

  // 水面。uMap は、むこうの湖を、水の下から見た絵(上下をかえして、はる)
  function surface() {
    const m = new THREE.ShaderMaterial({
      uniforms: {
        ...U,
        uMap: { value: null },
        uTint: { value: new THREE.Color() },
        uShine: { value: new THREE.Color() },
        uLine: { value: 0.4 },
        uFlat: { value: 1 },
        uClear: { value: 0 }, // 1 なら、波と水の色をうすくして、映った絵をはっきり見せる
      },
      vertexShader:
        "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `varying vec3 vP; uniform sampler2D uMap; uniform vec3 uTint, uShine; uniform float uLine, uFlat, uClear; ${NOISE}
void main() {
  vec2 uv = gl_FragCoord.xy / uRes, cell = floor(uv * vec2(uRes.x / uRes.y, 1.) * 150.); // 波は、ドットにそろえる
  float deep = clamp((uLine - uv.y) / max(uLine, .01), 0., 1.), // 手前ほど 1
    t = floor(uTime * 8.) / 8.,
    row = cell.y + floor(sin(cell.x * .05 + t) * 1.5),
    wave = sin(row * .9 + t * 2.4) * .55 + sin(row * .37 - t * 1.7 + cell.x * .02) * .45;
  float w = 1. - uClear * .8;
  uv.x += wave * mix(.0006, .0032, deep) * w; uv.y += wave * .0012 * w;
  uv.y = uLine + (uv.y - uLine) / uFlat; // ひっくり返る間は、つぶれている分を、もとにもどして読む
  vec3 c = texture2D(uMap, vec2(uv.x, 1. - uv.y)).rgb;
  if (uv.y < 0.) { // ひっくり返る間は、映った絵のはしより下も見える。そこは、縦じまにならないように、はしの色をぼかして続ける
    vec3 s = vec3(0.);
    for (int i = -4; i <= 4; i++) s += texture2D(uMap, vec2(clamp(uv.x + float(i) * .05, 0., 1.), .985)).rgb;
    c = mix(c, s / 9., smoothstep(0., .1, -uv.y));
  }
  c = mix(c, uTint, (.1 + .16 * deep) * w);
  vec4 n = texture2D(uNoise, (vec2(floor(vP.x * 4.) , floor(vP.z * 5.)) + .5) / 64.);
  float glint = step(.955, fract(n.r + t * .23)) * step(.5, n.g); // きらめき
  c += uShine * (glint * mix(.42, .1, deep) + step(.86, wave) * .04) * w;
  // 岸のきわの、明るいすじ
  float lip = step(abs(vP.z - 3.08 - .05 * sin(vP.x * 2. + t * 3.)), .05);
  c = mix(c, uShine, lip * .35);
  gl_FragColor = vec4(c, 1.);
}`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 104).rotateX(-Math.PI / 2), m);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    return mesh;
  }
  // うず
  const whirlM = () =>
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      transparent: true,
      depthWrite: false,
      vertexShader:
        "varying vec2 vP; void main() { vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec2 vP; ${NOISE}
void main() {
  vec2 p = floor(vP * 26. + .5) / 26.; float r = length(p); if (r > 1.) discard;
  float a = atan(p.y, p.x), s = fract((a / 6.2832) * 3. + r * 2.2 + uTime * .8), w = smoothstep(1., .75, r);
  vec3 c = mix(vec3(.05, .05, .2), vec3(.2, .28, .62), r); c = mix(c, vec3(.86, .92, 1.), step(.78, s) * (.35 + .65 * r)); c = mix(c, vec3(.03, .02, .1), step(r, .2));
  gl_FragColor = vec4(c, w * .92);
}`,
    });
  // 高い段の池。むこうの湖の空の色が、うつっている
  const pondM = side =>
    new THREE.ShaderMaterial({
      uniforms: { ...U },
      vertexShader:
        "varying vec3 vP; void main() { vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
      fragmentShader: `varying vec3 vP; ${NOISE}
void main() {
  float t = floor(uTime * 8.) / 8.; vec2 q = floor(vec2(vP.x, vP.z) * 8.); vec4 n = texture2D(uNoise, (q + .5) / 64.);
  vec3 c = mix(${side ? "vec3(.36, .72, .96), vec3(.78, .94, 1.)" : "vec3(.1, .13, .42), vec3(.26, .34, .72)"}, step(.5, fract(q.y * .11 + sin(q.x * .3 + t * 2.) * .12)) * .5 + n.g * .25);
  c += step(${side ? ".95" : ".9"}, fract(n.r + t * .15)) * vec3(.6, .66, .8);
  gl_FragColor = vec4(c, 1.);
}`,
    });

  // root・bits・rings・props・box・helps: scene.js の部品
  function create({ root, L, W, bits, rings, props, box, helps }) {
    const mesh = (b, o) => {
        const m = new THREE.Mesh(b.geometry(), material("tile", { life: -1, ...o }));
        m.castShadow = m.receiveShadow = true;
        root.add(m);
        return m;
      },
      baseOf = k => -k * L.deep,
      tiles = t => {
        const a = [];
        for (let x = 0; x < L.w; x++) for (let y = L.y0; y < L.y0 + L.h; y++) if (L.at(x, y) === t) a.push({ x, y });
        return a;
      },
      splash = (x, y, n, night, big = 1) => {
        for (let i = 0; i < n; i++) {
          const a = Math.random() * 6.28,
            v = (0.6 + Math.random()) * 1.7 * big;
          bits.add({
            x: x + Math.cos(a) * 0.35,
            y: y + 0.05,
            z: 0.3 + Math.sin(a) * 0.5,
            vx: Math.cos(a) * v,
            vz: Math.sin(a) * v * 0.6,
            vy: (2.6 + Math.random() * 3.4) * big,
            g: 15,
            drag: 0.6,
            life: 0.45 + Math.random() * 0.3,
            s: 0.08 + Math.random() * 0.1,
            c: night ? ["#dfe6ff", "#a8b8ff", "#ffffff"][i % 3] : ["#ffffff", "#bfeaff", "#8fd4f8"][i % 3],
          });
        }
      };

    // ---- 映っている足場。昼は日ざしの、夜は月あかりの板 ----
    const plates = tiles(LV.GLEAM).map(t => ({ ...t, side: L.side(t.y), s: 0 })),
      plateIm = inst(
        root,
        new Builder()
          .box(0, -0.26, -0.5, 1, 0.26, 2.7, "plain", WHITE, { ...SOLID, low: 0.7 })
          .box(0, -0.02, -0.5, 0.72, 0.05, 2.3, "plain", WHITE, { em: 0.35 })
          .box(0, -0.4, -0.5, 0.6, 0.16, 1.5, "plain", WHITE, { ...SOLID, low: 0.5 })
          .geometry(),
        material("tile", { life: -1, em: 0.42 }),
        plates.length,
        true,
      );
    plates.forEach((p, i) => {
      const edge = (hash(p.x, 561) - 0.5) * 0.1;
      plateIm.setColorAt(i, COL.set(p.side ? "#a9c4ff" : "#ffe3a0").multiplyScalar(1 + edge));
    });

    // ---- はすの葉と、水門の印 ----
    const leafGeo = (w, night, c) => {
      const b = new Builder(),
        rows = [[-1.5, 0.62], [-1, 0.86], [-0.5, 1], [0, 1], [0.5, 0.94], [1, 0.78]]; // prettier-ignore
      for (const [z, k] of rows) {
        b.box(0, -0.2, z - 0.1, w * k + 0.2, 0.2, 0.52, "plain", night ? "#3f9c88" : "#5cb85c", { ...SOLID, low: 0.7 });
        for (const d of [-1, 1])
          b.box((d * (w * k + 0.2)) / 2, -0.08, z - 0.1, 0.14, 0.2, 0.52, "plain", night ? "#7fe0c0" : "#a4e07c", SOLID);
      }
      b.box(0, -0.01, -0.35, 0.12, 0.03, 2.6, "plain", night ? "#7fe0c0" : "#a4e07c");
      for (const d of [-1, 1])
        for (let i = 1; i < 4; i++) b.box(d * i * 0.42, -0.01, -0.35 + i * 0.26, 0.4, 0.03, 0.1, "plain", night ? "#62c4a8" : "#86cc6c");
      return b;
    };
    // 葉の手前のふちの、印の花。水門の花と同じ色だと分かるように、灰色の所でも、色のまま
    const markGeo = c => {
      const b = new Builder();
      for (const d of [-1, 0, 1])
        b.box(d * 0.32, -0.14, 1.36 + (d ? 0 : 0.06), 0.3, 0.3 + (d ? 0 : 0.12), 0.18, "plain", c, { ...SOLID, em: 0.6 });
      return b;
    };
    const pads = L.pads.map((q, i) => {
      const c = PAIR[i % PAIR.length];
      return {
        ...q,
        c,
        on: 0,
        m: [0, 1].map(k => {
          const m = mesh(leafGeo(q.w, k, c), { em: k ? 0.3 : 0.08 });
          m.position.set(q.x + q.w / 2, baseOf(k), 0);
          m.add(mesh(markGeo(c), { life: 1 }));
          return m;
        }),
        stem: [0, 1].map(k => {
          const m = mesh(new Builder().box(0, 0, 0, 0.42, 1, 0.42, "plain", k ? "#2f7f78" : "#48984c", { low: 0.7 }), {
            em: k ? 0.2 : 0.05,
          });
          m.position.set(q.x + q.w / 2, baseOf(k) + TOP, -0.3);
          return m;
        }),
      };
    });
    // 水門の、とびらの上の花。葉がしずむと、光る
    const buds = L.helps
      .map((h, i) => ({ h, i }))
      .filter(q => q.h.by === "pad")
      .map(({ h, i }) => {
        const c = PAIR[h.pad % PAIR.length],
          b = new Builder(),
          x = (h.a + h.b) / 2,
          y = h.d + 1.1;
        for (let k = 0; k < 6; k++) {
          const t = (k / 6) * Math.PI * 2;
          b.box(Math.cos(t) * 0.42, Math.sin(t) * 0.42 - 0.2, 0, 0.4, 0.4, 0.2, "plain", c, { ...SOLID, low: 0.85 });
        }
        b.box(0, -0.19, 0.06, 0.38, 0.38, 0.24, "plain", "#fff6d0", SOLID);
        const m = mesh(b, { em: 0.2, life: 1 });
        m.position.set(x, y, 3.15);
        // 左右の石の柱
        for (const px of [h.a - 0.1, h.b + 0.1])
          props
            .box(px, h.c, 2.75, 0.6, h.d - h.c + 0.2, 0.7, h.side ? "slabI" : "slab")
            .box(px, h.d + 0.2, 2.75, 0.8, 0.3, 0.9, h.side ? "slabI" : "slab", WHITE, SOLID);
        props.box(x, h.d, 2.8, h.b - h.a + 0.4, 0.34, 0.6, h.side ? "slabI" : "slab", WHITE, SOLID);
        return { i, m, k: 0, pad: h.pad };
      });

    // ---- うず。昼も夜も、同じ所 ----
    const whirls = [];
    {
      const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
        mat = whirlM(),
        wide = x => L.at(x, -1) === LV.WHIRL;
      for (let x = 0; x < L.w; x++) {
        if (!wide(x) || wide(x - 1)) continue;
        let w = 1;
        while (wide(x + w)) w++;
        const n = Math.max(1, Math.round(w / 4.4));
        for (let i = 0; i < n; i++)
          for (const k of [0, 1])
            for (const [z, s] of [
              [0.4, 1],
              [-4.4, 0.8],
            ]) {
              const m = new THREE.Mesh(geo, mat),
                r = (w / n / 2) * 1.02 * s;
              m.scale.set(r, 1, r);
              m.position.set(x + (w / n) * (i + 0.5), baseOf(k) + TOP + 0.03 + (z < 0 ? 0 : 0.01), z);
              m.renderOrder = 1;
              root.add(m);
              whirls.push(m);
            }
      }
    }

    // ---- 高い段の池 ----
    for (const k of [0, 1]) {
      const b = new Builder();
      for (const t of tiles(LV.WATER))
        if (L.side(t.y) === k && L.from(t.y) >= 0) b.box(t.x + 0.5, t.y + 0.4, -0.5, 1, 0.42, 3, "plain", WHITE);
      if (!b.n) continue;
      const m = new THREE.Mesh(b.geometry(), pondM(k));
      root.add(m);
    }

    // ---- もや。その中では、技が出ない ----
    const mist = [];
    for (const q of L.still)
      for (let i = 0; i < Math.round((q.b - q.a) * 1.6); i++)
        for (const k of [0, 1])
          mist.push({
            k,
            a: q.a,
            w: q.b - q.a,
            x: hash(i, 571) * (q.b - q.a),
            y: 0.1 + Math.pow(hash(i, 572), 1.6) * 4.6,
            z: hash(i, 573) < 0.34 ? 1.7 + hash(i, 574) * 1.4 : -1.6 - hash(i, 574) * 4,
            s: 1.6 + hash(i, 575) * 2.4,
            v: 0.25 + hash(i, 576) * 0.5,
          });
    const mistIm = inst(
      root,
      new Builder().box(0, -0.5, 0, 1, 1, 1, "plain", WHITE, { ...SOLID, low: 1 }).geometry(),
      material("tile", { life: -1, em: 0.5, transparent: true, opacity: 0.17, depthWrite: false }),
      mist.length,
    );
    mistIm.renderOrder = 4;

    // ---- 大波。昼の湖でも夜の湖でも、同じ所を、同じ形で追いかけてくる雑音の波。うしろへ反った前の面と、つめのような波がしら ----
    const surf =
      L.hunt &&
      (() => {
        const cube = new Builder().box(0, 0, 0, 1, 1, 1, "plain", WHITE, { ...SOLID, low: 0.72 }).geometry(),
          rows = [];
        for (let z = 2.9; z > -8.5; z -= 1.3) rows.push(z);
        const cols = rows.flatMap((z, i) => Array.from({ length: 27 }, (_, k) => ({ z, i, u: k * 0.55 + hash(i, k, 581) * 0.2 }))),
          claws = rows.flatMap((z, i) => Array.from({ length: 11 }, (_, k) => ({ z, i, k, t: k / 10 }))),
          many = (n, o, colors) =>
            [0, 1].map(k => {
              const m = inst(root, cube, material("tile", { life: 1, ...o }), n);
              for (let i = 0; i < n; i++) m.setColorAt(i, COL.set(colors(i, k)));
              m.frustumCulled = m.visible = false;
              return m;
            });
        return {
          cols,
          claws,
          body: many(cols.length, { flicker: true, em: 0.12 }, (i, k) => {
            const { u, i: row } = cols[i],
              streak = Math.floor(u * 1.4 + row * 0.7) % 3;
            return k ? ["#3a3a78", "#5a5ca8", "#2b2a5c"][streak] : ["#5b5480", "#8a83ae", "#443c66"][streak];
          }),
          foam: many(claws.length, { em: 0.3 }, (i, k) =>
            claws[i].k > 7 || hash(i, 582) < 0.6 ? (k ? "#dfe6ff" : "#ffffff") : k ? "#a9b6f0" : "#d8d0ee",
          ),
          eyes: many(2, { em: 1.2 }, () => "#ffffff"),
          x: 0,
          tall: 0, // 高さの割合。立ち上がって、おわりに、くずれる
          jolt: 0,
        };
      })();
    // 前から u マスうしろの、波の高さ
    const smooth = t => cl(t) * cl(t) * (3 - 2 * cl(t)),
      crest = u => (u < 2.6 ? 0.9 + 6.6 * Math.pow(u / 2.6, 1.5) : 7.5 - 3.9 * smooth((u - 3.4) / 9));
    function flood(S, { dt, time, camX }) {
      const w = S.hunt,
        down = w?.over || S.phase !== "play";
      surf.tall += ((w && !down ? 1 : 0) - surf.tall) * ease(dt, down ? 3.2 : 2.6);
      surf.jolt = Math.max(0, surf.jolt - dt * 1.8);
      if (w) surf.x = Math.abs(w.x - surf.x) > 6 ? w.x : surf.x + (w.x - surf.x) * ease(dt, 24);
      const show = !!w && surf.tall > 0.02 && Math.abs(surf.x - camX) < 44;
      for (const k of [0, 1]) {
        const [body, foam, eyes] = [surf.body[k], surf.foam[k], surf.eyes[k]],
          base = baseOf(k) + TOP - 0.1,
          tall = surf.tall * (1 - surf.jolt * 0.25),
          back = z => (z < 0 ? -z * 0.16 : 0) + Math.sin(z * 1.7 + time * 1.3) * 0.35; // 奥の列ほど、少しおくれる
        body.visible = foam.visible = eyes.visible = show;
        if (!show) continue;
        surf.cols.forEach(({ z, u }, i) => {
          const h = Math.max(0.1, (crest(u) + (z < 0 ? -z * 0.12 : 0) + Math.sin(time * 4.2 - u * 0.9 + z) * 0.22) * tall);
          place(body, i, surf.x - u - back(z), base, z, 0.62, h, 1.32);
        });
        surf.claws.forEach(({ z, i: row, k: n, t }, i) => {
          // 波がしらは、てっぺんから前へ、丸くたれる。先は、つめの形にわかれる
          const q = 0.35 + t * 1.9 + Math.sin(time * 3 + row * 1.9) * 0.12,
            s = (0.95 - t * 0.55) * (n % 2 ? 1 : 0.8);
          place(
            foam,
            i,
            surf.x - 3.1 - back(z) + Math.sin(q) * 3.1,
            base + (7.2 + (z < 0 ? -z * 0.12 : 0) - (1 - Math.cos(q)) * 1.9 + Math.sin(time * 6 + i) * 0.08) * tall,
            z + (hash(i, 583) - 0.5) * 1.1,
            s,
            s * Math.min(1, tall * 1.2),
            s,
          );
        });
        const lid = (time * 0.5) % 1 < 0.04 || surf.jolt > 0.3 ? 0.2 : 1;
        for (const d of [0, 1])
          place(
            eyes,
            d,
            surf.x - 4.3 + d * 1.25,
            base + (4 + Math.sin(time * 2.2) * 0.12 + (1 - lid) * 0.4) * tall,
            3.55,
            0.46,
            0.95 * lid * tall,
            0.16,
          );
        for (const m of [body, foam, eyes]) m.instanceMatrix.needsUpdate = true;
      }
      if (!show || down) return;
      // 波がしらと、足もとの、しぶき
      const k = L.side(S.y),
        base = baseOf(k) + TOP;
      for (let i = 0; i < 3; i++) {
        if (Math.random() > dt * 34) continue;
        const top = i < 2;
        bits.add({
          x: surf.x + (top ? Math.random() * 1.6 - 1.4 : Math.random() * 1.2),
          y: base + (top ? 5.6 + Math.random() * 1.6 : 0.2),
          z: Math.random() * 6 - 3,
          vx: 1.5 + Math.random() * 2.5,
          vy: top ? Math.random() * 1.6 : 2 + Math.random() * 2.4,
          g: 11,
          life: 0.7 + Math.random() * 0.4,
          s: 0.1 + Math.random() * 0.13,
          c: k ? ["#dfe6ff", "#a9b6f0"][i % 2] : ["#ffffff", "#d8d0ee"][i % 2],
        });
      }
    }

    const fish = L.foes.map((f, i) => ({ i, f, side: 0 })).filter(q => q.f.type === "J" || q.f.type === "K");
    function reset() {
      for (const p of pads) p.on = 0;
      if (surf) Object.assign(surf, { tall: 0, jolt: 0 });
      for (const f of fish) f.side = null;
      for (const p of plates) p.s = 1;
    }
    const ON = {
      dive: e => {
        const n = e.big ? 34 : 18;
        // 飛びこんだ側と、飛び出した側の、両方に、しぶき
        splash(e.x, e.y + TOP, n, !e.side, e.big ? 1.5 : 1);
        splash(e.x, e.to + TOP, n, e.side, e.big ? 1.5 : 1);
        for (let i = 0; i < 2; i++)
          rings.add({
            x: e.x,
            y: e.to + TOP + 0.06,
            z: 0.3,
            from: 0.4,
            to: (e.big ? 4 : 2.6) + i,
            life: 0.8,
            c: e.side ? "#c4d0ff" : "#ffffff",
            o: 0.8,
            wait: i * 0.12,
          });
      },
      whirl: e => {
        splash(e.x, L.side(e.y) ? -L.deep + TOP : TOP, 20, L.side(e.y));
      },
      sink: e => {
        splash(e.x - 1.2, e.y + TOP, 8, e.side);
        splash(e.x + 1.2, e.y + TOP, 8, e.side);
        for (const k of [0, 1]) rings.add({ x: e.x, y: baseOf(k) + TOP + 0.05, from: 1.5, to: 4.4, life: 0.9, c: pads[e.i].c, o: 0.8 });
      },
      hunt: e => {
        surf.x = e.x;
        for (const k of [0, 1]) for (let i = 0; i < 3; i++) splash(e.x + 1.5 - i, baseOf(k) + TOP, 20, k, 1.8);
      },
      hit: e => {
        if (surf && Math.abs(e.x - surf.x) < 2) surf.jolt = 1;
      },
      guard: e => {
        if (surf && Math.abs(e.x - surf.x) < 2) surf.jolt = 1;
      },
      // むこう岸に着くと、波はくだけて、歌の色の光になる
      broke: e => {
        const night = L.side(e.y);
        for (let i = 0; i < 70; i++) {
          const a = Math.random() * 6.28,
            v = 2 + Math.random() * 6;
          bits.add({
            x: e.x - Math.random() * 3,
            y: baseOf(night) + 1 + Math.random() * 6,
            z: Math.random() * 5 - 2.5,
            vx: Math.cos(a) * v + 4,
            vy: Math.sin(a) * v * 0.6 + 3,
            g: 5,
            drag: 1,
            life: 1 + Math.random() * 0.9,
            s: 0.12 + Math.random() * 0.14,
            c: ["#ff8f8f", "#ffd36a", "#8fe0a8", "#8fc4ff", "#c8a8ff", "#ffffff"][i % 6],
          });
        }
        for (const k of [0, 1])
          for (let i = 0; i < 4; i++) rings.add({ x: e.x + i * 1.5, y: baseOf(k) + TOP + 0.06, z: 0.3, from: 0.6, to: 5 + i, life: 1.1, c: "#ffffff", o: 0.7, wait: i * 0.1 }); // prettier-ignore
      },
    };

    function draw(S, { a, dt, time, camX }) {
      const far = (x, r = 30) => Math.abs(x - camX) > r;
      plates.forEach((p, i) => {
        if (far(p.x)) return place(plateIm, i, 0, -999, 0, 0);
        const on = S.ground && S.y === p.y + 1 && Math.abs(p.x + 0.5 - S.x) < 1.1 ? 1 : 0;
        p.s += ((on ? 0.93 : 1) - p.s) * ease(dt, 14);
        place(plateIm, i, p.x + 0.5, p.y + 1 - (1 - p.s) * 1.2 + Math.sin(time * 1.6 + p.x * 0.5) * 0.02, 0, 1, 1, 1);
        if (Math.random() < dt * 0.5)
          bits.add({
            x: p.x + Math.random(),
            y: p.y + 0.9,
            z: Math.random() * 1.6 - 1,
            vy: 0.5,
            life: 0.9,
            s: 0.07,
            c: p.side ? "#dfe8ff" : "#fff2c0",
          });
      });
      plateIm.instanceMatrix.needsUpdate = true;
      pads.forEach((p, i) => {
        const q = S.pads[i],
          weak = !q.on && q.p === 1 && q.hold < 60 && q.hold % 12 < 6 ? 0.05 : 0; // もうすぐ、もどる
        for (const k of [0, 1]) {
          const h = mix(q.h0[k], q.h[k], a) + weak * (k === q.side ? 1 : -1);
          p.m[k].visible = p.stem[k].visible = !far(p.x);
          p.m[k].position.y = baseOf(k) + h + (h < 0.2 ? -0.08 : 0);
          p.m[k].rotation.z = Math.sin(time * 1.3 + i * 2 + k) * 0.012;
          p.stem[k].scale.y = Math.max(0.02, h - TOP - 0.1);
        }
      });
      for (const b of buds) {
        const q = S.pads[b.pad];
        b.k += ((S.helps[b.i].open ? 1 : 0) - b.k) * ease(dt, 10);
        b.m.visible = !far(b.m.position.x);
        b.m.material.userData.em.value = mix(0.12, 1, b.k) * (b.k > 0.5 && !q.on && q.hold < 60 && q.hold % 12 < 6 ? 0.35 : 1);
        b.m.rotation.z = b.k * time * 1.2;
        b.m.scale.setScalar(0.75 + b.k * 0.75); // しまっている間は小さく、あくと大きくひらく
      }
      for (const w of whirls) w.visible = !far(w.position.x, 34);
      mist.forEach((q, i) => {
        const x = q.a + ((q.x + time * q.v) % q.w),
          e = cl(Math.min(x - q.a, q.a + q.w - x) / 3); // はしでは、うすく
        if (far(x, 26)) return place(mistIm, i, 0, -999, 0, 0);
        place(mistIm, i, x, baseOf(q.k) + q.y + Math.sin(time * 0.7 + i) * 0.12, q.z, q.s * 1.7 * e, q.s * 0.34 * e, 1.1 * e);
      });
      mistIm.instanceMatrix.needsUpdate = true;
      // はねる雑音の、出入りのしぶき
      for (const q of fish) {
        const f = S.foes[q.i],
          s = L.side(f.y + 1);
        if (q.side !== null && s !== q.side && !f.dead && !far(f.x, 20)) for (const k of [0, 1]) splash(f.x, baseOf(k) + TOP, 9, k, 0.8);
        q.side = s;
      }
      if (surf) flood(S, { dt, time, camX });
    }
    return { draw, reset, event: e => ON[e.k]?.(e) };
  }
  g.MIRROR = { create, surface, PAIR };
})(globalThis);
