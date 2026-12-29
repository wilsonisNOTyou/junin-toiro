/* 声と効果音を計算で作る。録音した音は使っていない。
   makeVoice() は中だけで完結しているので、裏方(Worker)にもそのまま渡せる。 */
(function (g) {
  function makeVoice() {
    const TAU = Math.PI * 2,
      dB = x => Math.pow(10, x / 20),
      lerp = (a, b, k) => a + (b - a) * k;
    const cl = x => (x < 0 ? 0 : x > 1 ? 1 : x),
      sm = x => {
        x = cl(x);
        return x * x * (3 - 2 * x);
      };
    const rng = s => () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
    // 声の高さごとの「あ・お・う」の響き [周波数, 強さdB, 幅] ×5
    const VOWEL = {
      S: {
        a: [800, 0, 80, 1150, -6, 90, 2900, -28, 120, 3900, -24, 130, 4950, -50, 140],
        o: [450, 0, 70, 800, -11, 80, 2830, -24, 100, 3800, -26, 130, 4950, -50, 135],
        u: [340, 0, 60, 740, -13, 70, 2700, -33, 170, 3800, -38, 180, 4950, -60, 200],
      },
      A: {
        a: [800, 0, 80, 1150, -4, 90, 2800, -20, 120, 3500, -34, 130, 4950, -60, 140],
        o: [450, 0, 70, 800, -9, 80, 2830, -18, 100, 3500, -28, 130, 4950, -55, 135],
        u: [340, 0, 60, 740, -11, 70, 2530, -28, 170, 3500, -38, 180, 4950, -64, 200],
      },
      T: {
        a: [650, 0, 80, 1080, -6, 90, 2650, -9, 120, 2900, -10, 130, 3250, -22, 140],
        o: [400, 0, 60, 800, -9, 80, 2600, -14, 100, 2800, -14, 120, 3000, -26, 120],
        u: [350, 0, 55, 650, -14, 70, 2700, -20, 100, 2900, -18, 120, 3300, -28, 120],
      },
      B: {
        a: [600, 0, 65, 1040, -6, 75, 2250, -11, 110, 2450, -11, 120, 2750, -20, 130],
        o: [420, 0, 55, 760, -7, 80, 2400, -20, 100, 2600, -19, 120, 2900, -38, 120],
        u: [350, 0, 50, 640, -13, 80, 2400, -28, 100, 2675, -26, 120, 2950, -36, 120],
      },
    };
    // その子の声の色。size: のどの長さ(大きいほどかわいい声)、bright: 明るさ、vib: ゆれ、
    // thick: 太さ(もとの高さの音を足す量)、like: 歌での、歌い方の置きかえ
    // calm: 長くのばす音を、出だしのあと、どこまで小さくするか(低い声は、のばすと、ほかの声より大きく聞こえるため)
    const WHO = {
      red: { type: "S", size: 1.1, bright: 0.62, breath: 0.02, vib: 26, rate: 5.9, open: "a", soft: "o" },
      pink: { type: "S", size: 1.06, bright: 0.5, breath: 0.024, vib: 30, rate: 5.5, open: "a", soft: "o" },
      white: { type: "S", size: 1.14, bright: 0.56, breath: 0.018, vib: 14, rate: 5.4, open: "a", soft: "u" }, // ゆれの少ない、すんだ声
      green: { type: "A", size: 1.03, bright: 0.42, breath: 0.03, vib: 22, rate: 5.2, open: "a", soft: "u" },
      yellow: { type: "A", size: 1.1, bright: 0.36, breath: 0.055, vib: 34, rate: 5, open: "a", soft: "u" }, // ひかえめな、やわらかい声
      silver: { type: "T", size: 1.09, bright: 0.66, breath: 0.016, vib: 38, rate: 5.6, open: "a", soft: "o" },
      blue: { type: "T", size: 1.02, bright: 0.56, breath: 0.014, vib: 20, rate: 5.2, open: "a", soft: "o" }, // まっすぐな、頼れる声
      black: { type: "B", size: 0.92, bright: 0.5, breath: 0.014, vib: 18, rate: 4.8, open: "a", soft: "o", calm: 0.5 },
      navy: { type: "B", size: 0.99, bright: 0.6, breath: 0.012, vib: 10, rate: 5.4, open: "a", soft: "o", calm: 0.6 }, // ゆれの少ない、はっきりした声
      // 弦をはじくような「ボン」
      brown: { type: "B", size: 0.9, bright: 0.6, breath: 0.014, vib: 14, rate: 4.4, open: "a", soft: "o", calm: 0.5, thick: 0.26, like: { du: "bom", pa: "bom" } }, // prettier-ignore
    };
    // 歌い方。len: 音符のうち声を出す割合、att/rel: 立ち上がりと消え方(秒)、decay: 小さくなる速さ、stay: どこまで小さくなるか
    const SYL = {
      la: { con: "l", v: "open", len: 0.97, att: 0.03, rel: 0.075, decay: 0 },
      pa: { con: "p", v: "open", len: 0.7, att: 0.006, rel: 0.055, decay: 0.3 },
      du: { con: "d", v: "soft", len: 0.84, att: 0.01, rel: 0.08, decay: 0.42, hum: 1 },
      u: { con: "", v: "soft", len: 0.98, att: 0.08, rel: 0.13, decay: 0 },
      ha: { con: "h", v: "open", len: 0.9, att: 0.018, rel: 0.07, decay: 0.35 },
      // はじくように、すぐ小さくなる「ボン」。short: 短い音だけで使う
      bom: { con: "b", v: "soft", len: 0.84, att: 0.004, rel: 0.1, decay: 0.15, stay: 0.2, hum: 1, short: 1 },
    };
    const LOCUS = {
      l: [360, 1250, 2700, 0.055, 0.34],
      p: [320, 850, 2300, 0.032, 0.0],
      b: [260, 780, 2200, 0.026, 0.0],
      d: [250, 1700, 2650, 0.05, 0.0],
      h: [600, 1100, 2700, 0.03, 0],
      "": [320, 720, 2600, 0.09, 0.2],
    };

    // notes: [{t, d, m, syl, to?(すべり先の音)}] を歌う。o.say は、歌ではない短い声
    function sing(who, notes, dur, o = {}) {
      const W = WHO[who],
        sr = o.sr || 32000,
        n = Math.ceil(dur * sr),
        out = new Float32Array(n),
        CT = 32;
      if (W.like && !o.say)
        notes = notes.map(q => {
          const to = W.like[q.syl];
          return to && !(SYL[to].short && q.d >= 0.7) ? { ...q, syl: to } : q;
        });
      const V = VOWEL[W.type],
        singers = o.singers || 2,
        R = rng(o.seed || 7 + who.length * 31);
      const y1 = new Float64Array(5),
        y2 = new Float64Array(5),
        b0 = new Float64Array(5),
        a1 = new Float64Array(5),
        a2 = new Float64Array(5),
        gk = new Float64Array(5),
        F = new Float64Array(5);
      for (let s = 0; s < singers; s++) {
        const detune = s ? (s % 2 ? 6 : -5) : 0,
          lag = s * 0.011,
          size = W.size * (s ? (s % 2 ? 0.975 : 1.02) : 1),
          vol = s ? 0.42 : 1;
        let ph = R(),
          vph = R(),
          dr = 0,
          drT = 0,
          prev = 0,
          lp = 0,
          x1 = 0,
          x2 = 0,
          ni = -1,
          amp = 0,
          f0 = 200,
          quiet = true;
        y1.fill(0);
        y2.fill(0);
        for (let i = 0; i < n; i += CT) {
          const t = i / sr - lag;
          while (ni + 1 < notes.length && t >= notes[ni + 1].t - 0.002) ni++;
          const q = notes[ni];
          let amp1 = 0,
            br = W.breath,
            burst = 0;
          if (q) {
            const Y = SYL[q.syl],
              L = LOCUS[Y.con],
              dt = t - q.t,
              on = q.d * Y.len,
              p = notes[ni - 1],
              legato = p && Y.con !== "p" && Y.con !== "b" && q.t - (p.t + p.d) < 0.03 && SYL[p.syl].len > 0.9;
            if (dt < on + Y.rel) {
              // 高さ: 前の音からすべらせる、出だしをすくい上げる、長い音はゆらす
              let m = q.m;
              if (legato) m = lerp(p.m, q.m, sm(dt / 0.07 + 0.15));
              else m -= 0.7 * Math.exp(-Math.max(0, dt) / 0.028);
              if (q.to !== undefined) m = lerp(q.m, q.to, sm(dt / q.d));
              const vd = W.vib * (q.vib ?? 1) * sm((dt - 0.2) / 0.28) * (q.d > 0.34 ? 1 : 0);
              if (--drT < 0) {
                drT = 60;
                dr = dr * 0.7 + (R() - 0.5) * 5;
              }
              vph += (W.rate * CT) / sr;
              f0 = 440 * Math.pow(2, (m - 69) / 12 + (vd * Math.sin(TAU * vph) + dr + detune) / 1200);
              // 口の形: 子音から母音へ
              const k = sm(dt / L[3]),
                v = V[W[Y.v]],
                hum = Y.hum ? sm((dt / on - 0.5) / 0.5) : 0;
              for (let j = 0; j < 5; j++) {
                let fr = v[j * 3] * size,
                  db = v[j * 3 + 1];
                if (j < 3) fr = lerp(L[j] * size, fr, k);
                if (hum) {
                  if (j === 0) fr = lerp(fr, 270, hum);
                  db -= hum * (j ? 9 : 0);
                }
                if (j === 0 && fr < f0 * 1.04) fr = f0 * 1.04;
                else if (j === 1 && fr < f0 * 1.9 && f0 > 380) fr = f0 * 2;
                F[j] = fr;
                gk[j] = dB(db) * (j & 1 ? -1 : 1);
                const w = (TAU * Math.min(fr, sr * 0.45)) / sr,
                  bw = v[j * 3 + 2] * (1 + f0 / 700),
                  al = (Math.sin(w) * bw) / (2 * fr),
                  d = 1 / (1 + al);
                b0[j] = al * d;
                a1[j] = -2 * Math.cos(w) * d;
                a2[j] = (1 - al) * d;
              }
              // 強さ
              let e = dt < 0 ? 0 : legato && Y.con === "l" ? lerp(L[4], 1, k) : legato ? lerp(0.75, 1, k) : sm(dt / Y.att);
              if (Y.decay) e *= lerp(Y.stay ?? 0.5, 1, Math.exp(-Math.max(0, dt) / Y.decay));
              if (hum) e *= 1 - 0.35 * hum;
              if (dt > on) {
                const nx = notes[ni + 1];
                e *= 1 - sm((dt - on) / Y.rel);
              } else if (Y.len > 0.9 && q.d > 0.5) e *= 1 + 0.1 * Math.sin(Math.PI * cl(dt / on)); // 長い音は少しふくらむ
              amp1 = e * (q.g ?? 1);
              if (dt >= 0 && dt < 0.009) burst = { p: 1.6, b: 1, d: 0.7 }[Y.con] || 0;
              if (Y.con === "h" && dt < 0.06) br = 0.35 * (1 - dt / 0.06) + W.breath;
            }
          }
          if (amp === 0 && amp1 === 0) {
            if (quiet) continue;
            let z = 0;
            for (let j = 0; j < 5; j++) z += Math.abs(y1[j]);
            if (z < 1e-5) {
              quiet = true;
              y1.fill(0);
              y2.fill(0);
              x1 = x2 = lp = 0;
              continue;
            }
          } else quiet = false;
          const inc = f0 / sr,
            nor = sr / (4 * f0),
            c = 0.16 + 0.62 * W.bright,
            da = (amp1 - amp) / CT,
            end = Math.min(n, i + CT),
            sine = W.thick || (W.type === "B" ? 0.16 : 0.22);
          for (let k = i; k < end; k++) {
            ph += inc;
            if (ph >= 1) ph -= 1;
            let saw = 2 * ph - 1;
            if (ph < inc) {
              const z = ph / inc;
              saw -= z + z - z * z - 1;
            } else if (ph > 1 - inc) {
              const z = (ph - 1) / inc;
              saw -= z * z + z + z + 1;
            }
            const im = prev - saw + 2 * inc;
            prev = saw;
            lp += c * (im - lp);
            amp += da;
            const x = amp * (lp * nor + (R() - 0.5) * 2 * br * (1.3 - ph)) + burst * (R() - 0.5);
            let y = amp * sine * Math.sin(TAU * ph);
            for (let j = 0; j < 5; j++) {
              const v = b0[j] * (x - x2) - a1[j] * y1[j] - a2[j] * y2[j];
              y2[j] = y1[j];
              y1[j] = v;
              y += v * gk[j];
            }
            x2 = x1;
            x1 = x;
            out[k] += y * vol;
          }
          amp = amp1;
        }
      }
      // 音ごとの大きさをそろえる
      const tgt = 0.17,
        G = notes.map(q => {
          const a = Math.floor((q.t + 0.035) * sr),
            b = Math.min(n, Math.floor((q.t + q.d * SYL[q.syl].len) * sr));
          let z = 0;
          for (let i = a; i < b; i++) z += out[i] * out[i];
          z = Math.sqrt(z / Math.max(1, b - a));
          return Math.min(2.5, Math.max(0.3, tgt / (z + 1e-6))) * (q.syl === "pa" ? 0.86 : 1) * (q.k ?? 1);
        });
      // 低い声の長い音は、出だしのあと、すっと引いて、ほかの声をささえる。短い音と、もともと小さくなる歌い方は、そのまま
      const settle = (q, t) => {
        if (!q || SYL[q.syl].decay) return 1;
        const long = sm((q.d - 0.35) / 0.6),
          from = SYL[q.syl].con ? 1 : 0.7; // 「う」は、出だしもやわらかく
        return lerp(1, lerp(W.calm, from, Math.exp(-Math.max(0, t - q.t - 0.12) / 0.3)) * (q.hold ?? 1), long); // hold: 曲ごとの小ささ
      };
      let gi = 0,
        gn = G[0] || 1;
      const rate = 1 / (0.012 * sr);
      for (let i = 0; i < n; i++) {
        while (gi + 1 < notes.length && i / sr >= notes[gi + 1].t - 0.004) gi++;
        gn += (G[gi] * (W.calm && !o.say ? settle(notes[gi], i / sr) : 1) - gn) * rate * 1.6;
        const v = out[i] * gn;
        out[i] = v / (1 + Math.abs(v) * 0.35);
      }
      return out;
    }

    // ---- 声のほかの効果音 ----
    const FX = {
      // かけら: 小さな鐘。高さは再生のときに曲の和音へ合わせる
      gem(sr) {
        return mk(
          0.55,
          sr,
          (t, R) =>
            (Math.sin(TAU * 1046.5 * t) * Math.exp(-t / 0.13) +
              0.45 * Math.sin(TAU * 2093 * t) * Math.exp(-t / 0.07) +
              0.18 * Math.sin(TAU * 3140 * 1.004 * t) * Math.exp(-t / 0.04)) *
            0.32 *
            sm(t / 0.002),
        );
      },
      // 教会の鐘(チェックポイント)
      bell(sr) {
        const P = [
          [0.5, 0.5, 2.2],
          [1, 1, 1.6],
          [1.19, 0.5, 1.1],
          [1.5, 0.35, 0.9],
          [2, 0.55, 0.8],
          [2.51, 0.22, 0.5],
          [3.01, 0.16, 0.4],
          [4.1, 0.1, 0.25],
        ];
        return mk(2.6, sr, t => {
          let y = 0;
          for (const [f, a, d] of P) y += a * Math.sin(TAU * 523.25 * f * t) * Math.exp(-t / d);
          return y * 0.17 * sm(t / 0.003);
        });
      },
      // 雑音をつぶした音
      pop(sr) {
        let h = 0;
        return mk(0.3, sr, (t, R) => {
          const w = R() * 2 - 1;
          h += 0.5 * (w - h);
          const crush = Math.floor(t * 2600) % 2 ? 1 : -1;
          return (
            (h * crush * 0.5 * Math.exp(-t / 0.035) +
              Math.sin(TAU * (330 * t + 30 * (1 - Math.exp(-t / 0.03)))) * Math.exp(-t / 0.06) * 0.55) *
            0.6 *
            sm(t / 0.001)
          );
        });
      },
      // ぶつかったときの雑音
      zap(sr) {
        let hold = 0;
        return mk(0.42, sr, (t, R) => {
          if (Math.floor(t * sr) % 6 === 0) hold = R() * 2 - 1;
          return hold * (0.5 + 0.5 * Math.sign(Math.sin(TAU * (90 - 70 * t) * t))) * Math.exp(-t / 0.13) * 0.34 * sm(t / 0.001);
        });
      },
      // 重い踏みつけ
      thud(sr) {
        let l = 0;
        return mk(0.62, sr, (t, R) => {
          l += 0.09 * (R() * 2 - 1 - l);
          return (
            (Math.sin(TAU * (46 * t + 5.2 * (1 - Math.exp(-t / 0.045)))) * Math.exp(-t / 0.16) * 0.95 +
              Math.sin(TAU * (92 * t + 5 * (1 - Math.exp(-t / 0.04)))) * Math.exp(-t / 0.1) * 0.4 +
              l * 2.2 * Math.exp(-t / 0.06)) *
            0.62 *
            sm(t / 0.001)
          );
        });
      },
      // 床がくずれる
      crack(sr) {
        let l = 0;
        return mk(0.5, sr, (t, R) => {
          const gate = R() < 0.012 + 0.05 * Math.exp(-t / 0.08) ? 1 : 0;
          l += 0.35 * ((R() * 2 - 1) * (gate * 5 + 0.4) - l);
          return l * Math.exp(-t / 0.13) * 0.5 * sm(t / 0.001);
        });
      },
      // 足場がきしむ
      creak(sr) {
        let l = 0;
        return mk(0.2, sr, (t, R) => {
          l += 0.2 * (R() * 2 - 1 - l);
          return (l * 0.8 + 0.35 * Math.sin(TAU * (210 - 260 * t) * t)) * Math.exp(-t / 0.05) * 0.4 * sm(t / 0.002);
        });
      },
      // 光・花火のような上がる音
      shine(sr) {
        const N = [0, 4, 7, 12, 16, 19, 24];
        return mk(1.1, sr, t => {
          let y = 0;
          for (let i = 0; i < N.length; i++) {
            const u = t - i * 0.055;
            if (u > 0) y += Math.sin(TAU * 783.99 * Math.pow(2, N[i] / 12) * u) * Math.exp(-u / 0.22) * sm(u / 0.002);
          }
          return y * 0.13;
        });
      },
      // 泡がわれて戻る
      bubble(sr) {
        return mk(0.22, sr, t => Math.sin(TAU * (420 * t + 900 * t * t * 1.6)) * Math.exp(-t / 0.06) * 0.4 * sm(t / 0.003));
      },
      // 小さな指鳴らし(拍)
      snap(sr) {
        let a = 0,
          b = 0,
          c = 0,
          d = 0;
        const w = (TAU * 1900) / sr,
          r = 0.965;
        return mk(0.12, sr, (t, R) => {
          const x = (R() * 2 - 1) * (Math.exp(-t / 0.004) + 0.35 * Math.exp(-t / 0.022));
          const y = x - c + 2 * r * Math.cos(w) * a - r * r * b;
          d = c;
          c = x;
          b = a;
          a = y;
          return y * 0.16;
        });
      },
      tick(sr) {
        let p = 0;
        return mk(0.05, sr, (t, R) => {
          const w = R() * 2 - 1,
            y = w - p;
          p = w;
          return y * Math.exp(-t / 0.01) * 0.1;
        });
      },
      // 風を切る(ダッシュ)
      dash(sr) {
        let l = 0,
          m = 0;
        return mk(0.55, sr, (t, R) => {
          const f = 0.05 + 0.3 * Math.sin(Math.PI * cl(t / 0.55));
          l += f * (R() * 2 - 1 - l);
          m += 0.02 * (l - m);
          return (l - m) * 0.8 * Math.sin(Math.PI * cl(t / 0.55));
        });
      },
      // はねるきのこ
      boing(sr) {
        return mk(0.5, sr, t => {
          const f = 150 * t + 34 * (1 - Math.exp(-t / 0.09)) + 1.6 * Math.sin(TAU * 11 * t) * Math.exp(-t / 0.16);
          return (
            (Math.sin(TAU * f) + 0.35 * Math.sin(TAU * 2 * f) + 0.12 * Math.sin(TAU * 3 * f)) * Math.exp(-t / 0.15) * 0.45 * sm(t / 0.003)
          );
        });
      },
      // 花がのびる: 木琴のように、かけ上がる音
      bloom(sr) {
        const N = [0, 3, 5, 8, 10, 12, 15, 17, 20];
        return mk(0.75, sr, t => {
          let y = 0;
          for (let i = 0; i < N.length; i++) {
            const u = t - i * 0.034,
              f = 392 * Math.pow(2, N[i] / 12);
            if (u > 0)
              y +=
                (Math.sin(TAU * f * u) + 0.3 * Math.sin(TAU * f * 3.9 * u) * Math.exp(-u / 0.02)) *
                Math.exp(-u / 0.09) *
                sm(u / 0.002) *
                (0.6 + i * 0.06);
          }
          return y * 0.2;
        });
      },
      // かくれていたものが、ぽわんと現れる
      glass(sr) {
        return mk(
          0.7,
          sr,
          t =>
            (Math.sin(TAU * 1046.5 * t) + 0.5 * Math.sin(TAU * 1046.5 * 2.756 * t) * Math.exp(-t / 0.08)) *
            Math.exp(-t / 0.2) *
            0.24 *
            sm(t / 0.012),
        );
      },
      // 時計の「チク」「タク」: 木をたたいたような短い音。高さは再生のときに変える
      wood(sr) {
        return mk(
          0.12,
          sr,
          (t, R) =>
            (Math.sin(TAU * 980 * t) * Math.exp(-t / 0.018) +
              0.5 * Math.sin(TAU * 2310 * t) * Math.exp(-t / 0.009) +
              0.25 * (R() * 2 - 1) * Math.exp(-t / 0.003)) *
            0.5 *
            sm(t / 0.0006),
        );
      },
      // はばたき: 羽が空気をうつ「ふぁさっ」
      wing(sr) {
        let l = 0,
          m = 0;
        return mk(0.26, sr, (t, R) => {
          const e = Math.sin(Math.PI * cl(t / 0.1)) + 0.5 * Math.sin(Math.PI * cl((t - 0.1) / 0.15));
          l += (0.12 + 0.25 * cl(t / 0.1)) * (R() * 2 - 1 - l);
          m += 0.03 * (l - m);
          return (l - m) * e * 0.9;
        });
      },
      // 手がのびる: すっと上がる、やわらかい音
      slide(sr) {
        return mk(0.34, sr, t => {
          const f = 330 * t + 620 * t * t;
          return (Math.sin(TAU * f) + 0.2 * Math.sin(TAU * 2 * f)) * Math.sin(Math.PI * cl(t / 0.34)) * 0.3;
        });
      },
      // 雑音が、ふうっとしずまる
      hush(sr) {
        let l = 0;
        return mk(0.6, sr, (t, R) => {
          l += (0.4 * Math.exp(-t / 0.16) + 0.02) * (R() * 2 - 1 - l);
          return (l * 0.9 * Math.exp(-t / 0.2) + Math.sin(TAU * (700 * t - 330 * t * t)) * 0.16 * Math.exp(-t / 0.25)) * sm(t / 0.02);
        });
      },
      // オルガンの管: 息の音のあとに、まっすぐのびる音
      organ(sr) {
        const P = [
          [0.5, 0.3],
          [1, 1],
          [2, 0.5],
          [3, 0.2],
          [4, 0.24],
          [6, 0.07],
        ];
        let l = 0;
        return mk(1.7, sr, (t, R) => {
          l += 0.3 * (R() * 2 - 1 - l);
          let y = l * 0.5 * Math.exp(-t / 0.03);
          for (const [f, a] of P) y += a * Math.sin(TAU * 261.63 * f * t);
          return y * 0.2 * sm(t / 0.05) * (1 - sm((t - 1.1) / 0.6));
        });
      },
      // 風がふく
      gust(sr) {
        let l = 0,
          m = 0;
        return mk(1.1, sr, (t, R) => {
          const e = Math.sin(Math.PI * cl(t / 1.1));
          l += (0.03 + 0.16 * e) * (R() * 2 - 1 - l);
          m += 0.01 * (l - m);
          return (l - m) * 0.9 * e;
        });
      },
      // 水にとびこむ: はじめの「ざぶっ」と、あとからのぼる泡
      splash(sr) {
        let l = 0,
          m = 0;
        return mk(0.75, sr, (t, R) => {
          l += (0.12 + 0.6 * Math.exp(-t / 0.05)) * (R() * 2 - 1 - l);
          m += 0.02 * (l - m);
          let y = (l - m) * (1.3 * Math.exp(-t / 0.09) + 0.25 * Math.exp(-t / 0.3));
          for (const [a, f] of [
            [0.05, 300],
            [0.14, 460],
            [0.21, 380],
            [0.3, 620],
            [0.41, 540],
          ]) {
            // prettier-ignore
            const u = t - a;
            if (u > 0) y += Math.sin(TAU * (f * u + 900 * u * u)) * Math.exp(-u / 0.035) * 0.2;
          }
          return y * 0.75 * sm(t / 0.004);
        });
      },
      // 水のしずく。高さは、ラ(A5)
      drop(sr) {
        return mk(0.4, sr, t => {
          const f = 880 * t - 14 * (1 - Math.exp(-t / 0.012));
          return (Math.sin(TAU * f) + 0.3 * Math.sin(TAU * 2.7 * f) * Math.exp(-t / 0.02)) * Math.exp(-t / 0.08) * 0.32 * sm(t / 0.002);
        });
      },
      // ぽちゃん。水の玉が、きゅっと上がって消える。高さは、ラ(A4)のあたり
      plop(sr) {
        return mk(0.42, sr, (t, R) => {
          const a = Math.sin(TAU * (440 * t - 9 * (1 - Math.exp(-t / 0.03)))) * Math.exp(-t / 0.075) * sm(t / 0.004),
            u = t - 0.12,
            b = u > 0 ? Math.sin(TAU * (660 * u - 6 * (1 - Math.exp(-u / 0.02)))) * Math.exp(-u / 0.045) * sm(u / 0.003) * 0.4 : 0;
          return (a + b + (R() * 2 - 1) * Math.exp(-t / 0.006) * 0.12) * 0.42;
        });
      },
      // どぷん。低く、深くしずむ
      gulp(sr) {
        let l = 0;
        return mk(0.6, sr, (t, R) => {
          l += (0.03 + 0.1 * Math.exp(-t / 0.04)) * (R() * 2 - 1 - l);
          const low = Math.sin(TAU * (95 * t + 7 * (1 - Math.exp(-t / 0.06)))) * Math.exp(-t / 0.13),
            u = t - 0.09,
            up = u > 0 ? Math.sin(TAU * (170 * u + 420 * u * u)) * Math.exp(-u / 0.09) * 0.4 * sm(u / 0.012) : 0;
          return (low * 0.75 + up + l * 1.5 * Math.exp(-t / 0.1)) * 0.6 * sm(t / 0.006);
        });
      },
      // ぴしゃっ。水切りの石が、水面をかすめる
      skip(sr) {
        let l = 0;
        return mk(0.16, sr, (t, R) => {
          const x = R() * 2 - 1;
          l += 0.22 * (x - l);
          return (x - l) * (Math.exp(-t / 0.014) + 0.25 * Math.exp(-t / 0.045)) * 0.34 * sm(t / 0.003);
        });
      },
      ui(sr) {
        return mk(0.09, sr, t => Math.sin(TAU * 880 * t) * Math.exp(-t / 0.025) * 0.25 * sm(t / 0.002));
      },
    };
    function mk(d, sr, f) {
      const n = Math.ceil(d * sr),
        o = new Float32Array(n),
        R = rng(99);
      for (let i = 0; i < n; i++) o[i] = f(i / sr, R);
      const k = Math.min(n, Math.floor(0.012 * sr));
      for (let i = 0; i < k; i++) o[n - 1 - i] *= i / k;
      return o;
    }
    const fx = (name, sr = 32000) => FX[name](sr);

    // オルゴール。parts は [声部, 音の並び] の並び。どの声も1オクターブ上げて、金属の歯をはじく音で鳴らす。
    // うしろの6人の声は、ふしの番(大きく歌う所)だけをひろう
    function box(parts, dur, sr = 32000) {
      const out = new Float32Array(Math.ceil(dur * sr)),
        SIZE = { S: 1, A: 0.6, T: 0.6, B: 0.75 },
        LATE = { A: 0.012, T: 0.02 }; // 和音は、ほんの少しずつずれて鳴る
      // 時刻 t に、高さ m の歯を、強さ v ではじく。倍音は、高いものほど、すぐ消える
      const pluck = (t, m, v) => {
        const f = 440 * Math.pow(2, (m - 69) / 12),
          at = Math.round(t * sr);
        for (const [r, a, d] of [
          [1, 1, 0.3 + 220 / f],
          [2, 0.12, 0.16],
          [6.27, 0.16, 0.035],
        ]) {
          if (f * r > sr * 0.42) continue;
          const w = (TAU * f * r) / sr,
            q = Math.exp(-1 / (d * sr)),
            c = 2 * q * Math.cos(w),
            n = Math.min(out.length - at, Math.round(d * 6 * sr));
          let y1 = 0,
            y2 = -(a * v * Math.sin(w)) / q;
          for (let i = 0; i < n; i++) {
            out[at + i] += y1 * Math.min(1, i / 24);
            const y = c * y1 - q * q * y2;
            y2 = y1;
            y1 = y;
          }
        }
      };
      for (const [p, notes] of parts)
        for (const q of notes) {
          const size = SIZE[p] ?? (q.k > 1.3 ? 1 : 0);
          if (!size) continue;
          const t = q.t + (LATE[p] || 0),
            m = q.m + 12;
          pluck(t, m, size);
          if (q.d > 1.4) for (let k = 1; k * 0.75 < q.d - 0.3; k++) pluck(q.t + k * 0.75, m + (k % 2 ? 12 : 0), size * 0.3); // 長い音は、そっと鳴らし直す
        }
      let top = 0.001;
      for (const v of out) top = Math.max(top, Math.abs(v));
      for (let i = 0; i < out.length; i++) out[i] *= 0.9 / top;
      return out;
    }

    // その子の短い声。base: もとの音の番号
    const CRY = {
      // フクロウの「ホー、ホッホー」
      hoot: m => [
        [
          { t: 0, d: 0.34, m, syl: "u" },
          { t: 0.5, d: 0.13, m, syl: "u" },
          { t: 0.68, d: 0.42, m, to: m - 3, syl: "u" },
        ],
        1.3,
      ],
      // おばけが、そっと顔を出す
      peek: m => [[{ t: 0, d: 0.17, m: m - 2, to: m + 2, syl: "u", g: 0.8 }], 0.36],
      // ブラウンが、にらむ前の「んー」
      hum: m => [[{ t: 0, d: 0.3, m: m + 1, to: m - 2, syl: "du", g: 0.9 }], 0.5],
      hop: m => [[{ t: 0, d: 0.13, m: m - 1, to: m + 4, syl: "ha", g: 0.9 }], 0.24],
      call: m => [[{ t: 0, d: 0.4, m, syl: "la" }], 0.55],
      lost: m => [[{ t: 0, d: 0.75, m: m + 3, to: m - 11, syl: "ha", vib: 2.2 }], 0.95],
      back: m => [
        [
          { t: 0, d: 0.13, m, syl: "la" },
          { t: 0.13, d: 0.13, m: m + 4, syl: "la" },
          { t: 0.26, d: 0.42, m: m + 7, syl: "la" },
        ],
        0.85,
      ],
    };
    const cry = (who, kind, m, sr = 32000) => {
      const [ns, d] = CRY[kind](m);
      return sing(who, ns, d, { sr, singers: 1, seed: 5, say: true });
    };
    return { sing, fx, cry, box, FX: Object.keys(FX), CRY: Object.keys(CRY), WHO };
  }
  const api = { makeVoice };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else g.VOICE = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
