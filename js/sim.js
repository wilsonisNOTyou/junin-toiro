/* ゲームの決まり。画面も音も使わない。step() を1回呼ぶと 1/60 秒進む。
   起きたことは S.ev に積まれ、画面と音はそれを読んで動く。 */
(function (g) {
  const LEVEL = typeof require !== "undefined" ? require("./level.js") : g.LEVEL;
  const {
      EARTH,
      STONE,
      CRACK,
      CRUMBLE,
      PLANK,
      STAGE,
      HIDDEN,
      MUSH,
      GATE,
      BRIDGE,
      TICK,
      TOCK,
      BRIAR,
      PIPE,
      GLASS,
      STEP,
      FRAIL,
      ICE,
      WATER,
      WHIRL,
      GLEAM,
      VEIL,
      KEY,
    } = LEVEL,
    F = 1 / 60;

  // 数字はここだけ直せばよい。速さは1秒あたりのマス、時間は1/60秒が1
  const K = {
    // みんな
    run: 6, // 走る速さ
    acc: 45, // 走りだしの勢い
    dec: 60, // 止まる勢い
    airAcc: 35, // 空中での向きの変えやすさ
    airOver: 12, // 猛ダッシュの勢いが、空中でおさまる早さ
    jump: 12.5, // ジャンプの強さ(2.6マスの高さ)
    up: 30, // のぼるときの重さ
    down: 40, // 落ちるときの重さ
    cut: 0.5, // ボタンを早くはなしたときに、残る勢い
    fall: 20, // 落ちる速さの上限
    bounce: 11, // 雑音をふんだときに、はねる強さ
    coyote: 6, // 足場をはなれても、まだ跳べる時間
    buffer: 8, // 着地の少し前に押しても、跳べる時間
    hw: 0.4, // 体の幅の半分
    h: 1.5, // 体の高さ
    gap: 1.5, // 行列の間かく
    gapMore: 1.1, // 5人よりふえたときの、行列の間かく
    inv: 100, // はぐれたあと、ぶつからない時間
    swap: 10, // 入れかえてから、次に入れかえられるまで
    // レッド: 前のめり。先頭に出た直後だけ速く、ふつうの速さまで戻る(それより遅くはならない)。立ち止まっている間は減らない
    dashAdd: 1.2, // 全力の速さは 1 + 1.2 倍
    dashHold: 120, // 全力で走れる時間(2秒)
    dashTime: 60, // そのあと、ふつうの速さに戻るまで(1秒)
    dashCharge: 150, // うしろにいて、力がたまるまで
    dashHit: 0.3, // 勢いがこれより残っていれば、雑音をはじきとばす
    // ピンク: 王家の目。先頭にいると、かくれた足場と宝が見える。いちど見つけたら、消えない
    sight: 5, // 目がとどく広さ(マス)
    look: 10, // 空中でもう一度ジャンプを押すと、ここまで見わたせる
    lookTime: 24, // 見わたす広さが、広がりきるまで
    treasure: 5, // 宝1つは、かけら何こ分か
    // グリーン: 首飾りの取引。首飾りの玉を1つ差し出すと、空中でもう1回跳べる(使わなくてもよい)。玉は、着地すると返ってくる
    tradeJump: 11.5, // 2回目のジャンプの強さ
    // イエロー: そっとお手伝い。空中でもう一度ジャンプを押すと、小さな手が飛んでいく。壁もすりぬけて、いちばん用のあるものを手伝う
    reach: 9, // 手がとどく遠さ(マス)
    hand: 16, // 手が飛ぶ速さ
    hush: 360, // しずめた雑音が、おとなしくしている時間(6秒)
    reachTree: 14, // 木のおばけが見ているひもには、もっと遠くからでもとどく
    // はぐれた子の泡。先頭の子のまわりを回りながら、だんだん近づく。走り続けていても、追いつく
    bubble: 5, // 近づく速さ
    bubbleTow: 0.8, // 先頭の子の速さに、どれだけついていくか
    bubbleHit: 1.6, // ここまで近づいたら、われて、行列にもどる。見た目で重なったら、もうもどっているように
    goalBack: 420, // はぐれたままゴールしたときに、泡がわれて、舞台にもどるまで(7秒)
    // ホワイト: 消えない明かり。空中でもう一度ジャンプを押すと、守りの光が1つともる。使うまで消えず、3つまで重なる。
    // 守りは、はぐれるのを1回だけ防ぐ。いばらにさわると、守りを1つ使って、花にかえる
    kindle: 120, // 1つともしてから、次をともせるまで(2秒)
    wards: 3, // 守りを、重ねて持てる数
    // シルバー: 一番星。最初の1回だけ特大(鐘か光で、また使える)。高さは、だれにも負けない。そのかわり、横へはあまり進まない
    star: 24, // 特大ジャンプの強さ(9.6マスの高さ)
    starRun: 0.7, // 特大ジャンプの間の、横の速さ
    // ブルー: よく効く肥料。空中でもう一度ジャンプを押すと、足もとに種をまく。花がすぐにのびて、上まで運んでくれる
    bloom: 4, // 花の高さ(マス)
    grow: 14, // のびる速さ
    petal: 1.1, // 花の幅の半分
    flowers: 3, // 同時に咲かせておける数。4つめをまくと、いちばん古い花がしおれる
    plant: 10, // まくときに、空中で止まる時間
    seed: 25, // 種が落ちる速さ
    // ブラック: 重い一語。動きは重いが、踏みつけで床を割る
    heavyRun: 0.8, // 走る速さは 0.8 倍
    heavyJump: 12, // ジャンプの強さ
    hover: 8, // 踏みつけの前に、空中で止まる時間
    pound: 25, // 踏みつけで落ちる速さ
    shock: 2.5, // 踏みつけが、左右何マスの雑音にとどくか
    // ネイビー: まちがえない耳。空中で、曲の拍に合わせてジャンプを押すと、はばたいて飛びつづけられる。
    // 拍にぴったりなら同じ高さを保ち、少しずれると、そのぶん下がる。大きくずれると、ふらついて落ちる
    ear: 0.13, // 拍とのずれが、これより小さければ成功(秒)
    flapAt: 2, // 踏みきった所より、これだけ高い所を飛ぶ(マス)
    flapUp: 1, // それより低いときに、1拍で取りもどせる高さ
    flapDown: 1, // ぎりぎりのとき、1拍で下がる高さ
    flapMiss: 4, // ずれたときの、弱いはばたき
    flapRest: 12, // はばたいてから、次に押せるまで
    flapDizzy: 24, // ずれたときに、次に押せるまで
    // ブラウン: 静かな迫力。空中でもう一度ジャンプを押すと、まわりの雑音をにらんで、石にする。石には、のれる。
    // 先頭にいるほど、にらみが広く、長くなる。はぐれると、もとにもどる
    scowl: 7, // にらみのとどく広さ(マス)
    stone: 180, // 雑音が、石になっている時間(3秒)
    scowlRest: 60, // にらんでから、次ににらめるまで
    might: 3, // 力の上限。1つで、広さが1マス、時間が1秒ふえる
    mightBeats: 8, // 先頭にいて、力が1つたまるまでの拍
    regrow: 240, // とげの雑音は、消しても、4秒でまたわく(足場として使えなくならないように)
    regrowSign: 90, // わく前ぶれが見えている時間
    // はねるきのこ。のぼっている間は、ジャンプを押しても技は出ない(いつも同じだけはねる)
    spring: 17, // 上にのったときに、はねる強さ(4.8マスの高さ)
    springBig: 23, // ブラックが踏みつけたとき(8.8マスの高さ)
    springKeep: 3, // のぼる速さがこれより遅くなったら、技が使える
    // はずかしがりのおばけ: 見られていない間だけ、そっと手を貸す
    shy: 120, // うしろを向いてから、かくれ場所を出るまで(2秒)。出てきたあとは、見られても、もうかくれない
    shyPull: 40, // 出てきてから、ひもをひくまで
    shyFar: 22, // これより遠いと、出てこない(橋)
    shyNear: 10, // これより遠いと、出てこない(とびら)
    shyMore: 14, // うしろを向いたまま歩いても、ここまでなら、はなれてよい
    wake: 5, // ねむっている雑音が、目をさます近さ
    hear: 9, // 見つけていない宝がこれより近いと、フクロウが鳴く
    // 時計の街
    onBeats: 5, // チクタクの足場は、8拍のうち、これだけ出ている(2組が4拍ずれて出るので、1拍だけ重なる)
    glareFar: 13, // ブラウンの眼力がとどく遠さ。8拍のうち、うしろの4拍でにらむ
    // 空の音楽堂への道
    gustBeats: 4, // オルガンの風は、8拍のうち、これだけふく(2組が、かわりばんこ)
    gust: 11, // 風が、上へはこぶ速さ
    gustPull: 60, // 風が、体をつかまえる強さ
    chime: 480, // 四つの鈴が、鳴ってからひびいている時間(8秒)
    choir: 7.5, // 10人がそろうと、これより近い雑音は、歌で消える(マス)
    // 夕やけのガラスの街
    catch: 0.9, // 代わるのが少しおくれても、足がガラスの上の面からこれだけ下までなら、のせてもらえる
    stepEarly: 1, // 三拍子の階段は、字が変わる1拍前(「3」のとき)から、次の字の子ものれる
    stepLate: 0.5, // 変わってからも、半拍の間は、前の字の子がのっていられる
    clang: 7, // ちがう字の雑音をふんだときに、はね返る強さ(同じ字なら bounce)
    frail: 9, // ひびの橋を、ひびが追いかけてくる速さ(1秒に何マスか)
    frailWait: 30, // のってから、はじめの1マスが落ちるまで
    // 歌い返し: 大きな雑音が、1拍に1つずつ字を歌う。同じ順に S・A・T・B を押すと、歌い返せる。大事なのは順番だけで、速さは問わない
    callNear: 12, // これより近づくと、歌いはじめる
    callRest: 3, // 歌い返してから、次を歌いはじめるまでに、少なくともあける拍
    // こだまの谷
    late: 4, // こだまは、先頭の子の動きと技を、これだけ(拍)おくれて、もう一度くり返す
    back: 0.75, // こだまの背中の、のれる横の半分
    latch: 60, // ボタンから足がはなれても、とびらや橋が、もとにもどらない時間(2拍)
    twin: 30, // 左右の鈴が、さわるのをやめてからも、ひびいている時間(1拍)
    hard: 10, // とても硬い氷。これだけふむと、割れる
    pair: 20, // 先頭の子の踏みつけと、こだまの踏みつけが、これより近ければ(コマ)、「かさねぶみ」
    both: 3, // かさねぶみの、あとの1回は、これだけの回数に数える
    chip: 300, // 氷のひびが、ふまないでいると、もとにもどるまで(5秒)
    // 輪唱の歌い返し: 歌った字は、4拍あとに、こだまになって返ってくる。ひびいている間に、つぎの字を重ねる
    soon: 1, // こだまが返る、これだけ(拍)前から、
    ring: 2, // 返ってから、これだけ(拍)あとまでに重ねればよい
    mimic: 8, // まねする雑音は、これだけ(拍)おくれて追いかけてくる
    mimicBack: 4, // はね返すと、さらにこれだけ(拍)おくれる
    memory: 600, // 先頭の子の動きを、何コマ前まで覚えておくか
    // さかさまの湖
    dive: 16, // 水面に落ちると、むこうの湖から、この強さで飛び出す(4.3マスの高さ)。つぎに水面に落ちるまでが、ちょうど1小節(2拍)
    diveBig: 23, // ブラックの踏みつけで飛びこむと、深くもぐって、高く飛び出す(8.8マス)
    leafSink: 18, // はすの葉が、のってから、しずみきるまで
    leafUp: 3, // そのとき、むこうの湖の葉が上がる高さ
    leafHold: 8, // 足がはなれても、葉がもどらない時間(拍)
    leafBig: 12, // ブラックが踏みつけたとき(拍)
    leafBack: 40, // もどりはじめてから、もとの高さになるまで
    leap: 3.6, // 水面をはねる雑音の高さ
    // 大波: 7面のおわりで、うしろから、昼と夜の湖を、いっしょにのみこんでくる
    hunt: 3, // 近くまで来たときの速さ(1秒に何マスか。走る速さの半分)
    huntGap: 9, // これより引きはなされると、
    huntMore: 1.2, // はなれた1マスにつき、これだけ速くなる(はなされすぎず、追いつきすぎない)
    huntFrom: 13, // はじめに、これだけうしろから来る
    huntBack: 9, // ぶつかるか、守りではね返すと、これだけうしろへ引く
    huntRest: 60, // 引いてから、また来るまで(コマ)
    // 音のない城
    sill: 0.9, // 10の窓。その子が先頭で、これより近くに立つと、窓に入る
    tideFar: 34, // 大きな雑音の「静けさの波」は、これより近づくと、来はじめる
    tide: 5, // 波の速さ(1秒に何マスか)
    tideMore: 0.5, // 1つこえるごとに、これだけ速くなる
    tideWait: 2, // 波は、近くにいても、出てからこの秒数より早くは、とどかない
    tideEach: 0.5, // 足りない声1つにつき、これだけ長く待つ(秒)
    tideRest: 2, // 波が来てから、次の波が出るまでに、少なくともあける拍
    tideBack: 10, // 足りない声を足せずに、波にぶつかったときに、おしもどされる強さ
    swept: 36, // おしもどされている長さ(コマ)
  };
  // だれが、どの声部か。1つの声部から1人ずつ選んで、4人の合唱隊にする
  const CAST = {
      red: "S",
      pink: "S",
      white: "S",
      green: "A",
      yellow: "A",
      silver: "T",
      blue: "T",
      black: "B",
      navy: "B",
      brown: "B",
    },
    TEAM = ["red", "green", "silver", "black"], // はじめの4人
    // 音のない城で、1人ずつの席を決めるときの、前の4人。はじめに声のそろう順(レッド・ブラウン、イエロー・シルバー)
    FIRST = ["red", "yellow", "silver", "brown"];
  const DASH = K.dashHold + K.dashTime;

  // 並びの中で、いちばん近いものの番号
  const near = (list, p) =>
    list.reduce((b, q, i) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(list[b].x - p.x, list[b].y - p.y) ? i : b), 0);

  // とげの雑音は、ふつうの雑音より大きい。[横の半分, 上の高さ, 石になったときの、のれる横の半分]
  const SIZE = f => (f.type === "X" ? [1, 1.25, 1.05] : f.type === "M" ? [0.75, 1.4, 0.75] : [0.8, 0.8, 0.75]),
    loose = f => !f.dead && (f.type !== "M" || f.on > 0); // 動ける雑音(まねする雑音は、氷から出るまで、数えない)

  // まねする雑音が、まだ氷の中にいるとき。on は出てきてからの時間、late は何コマおくれか、knock は、はね返されて、これからおくれる分
  const HIDE = { on: 0, late: 0, knock: 0 };
  // ゴールで待っている子。その子がもう隊にいるときは、るすばんをしている同じ声部の子がかわりに待つ
  const guestsOf = (stage, team) =>
    stage.guests.map(id => (team.includes(id) ? Object.keys(CAST).find(c => CAST[c] === CAST[id] && !team.includes(c)) : id));

  // 歌の声 → 歌う子。大きい字は先頭になれる4人、P と Q はゴールで待つ2人、小さい字は道の途中で加わる子
  const seatsOf = (stage, team) => {
    if (stage.castle) return choirOf(FIRST); // 城では、1人ずつ、歌う席が決まっている
    const who = Object.fromEntries(team.map(id => [CAST[id], id]));
    guestsOf(stage, team).forEach((id, i) => (who["PQ"[i]] = id));
    if (stage.meets)
      for (const [p, k] of Object.entries({ S: "sx", A: "a", T: "t", B: "by" }))
        Object.keys(CAST)
          .filter(id => CAST[id] === p && !team.includes(id))
          .forEach((id, i) => (who[k[i]] = id));
    return who;
  };
  // 10人で歌うときの席
  const choirOf = team => seatsOf({ guests: [], meets: true }, team);

  // 輪唱の歌い返しの、いまの行の、列ごとの進みぐあい(ふつうの歌い返しなら null)
  const strands = (q, row) => (Array.isArray(q.rows[0]) ? (q.rows[row] || []).map(() => ({ n: 0, t: 0 })) : null);
  // stage: 何番目の面か(0から)、team: 4人の id(ソプラノ・アルト・テナー・バスの順)、
  // roster: とちゅうで代われる子(書かなければ、代われない)
  function create({ stage = 0, team = TEAM, roster = team } = {}) {
    const L = LEVEL.build(stage),
      alone = L.stage.castle; // 城では、この子が1人で始める
    if (alone) team = roster = [alone];
    const rest = Object.keys(CAST).filter(id => !team.includes(id)),
      S = {
        L,
        team: team.slice(), // 今の4人。声部ごとに1人ずつ
        roster: roster.slice(),
        guests: guestsOf(L.stage, team),
        seats: seatsOf(L.stage, team),
        t: 0,
        phase: "play",
        ev: [],
        time: 0,
        x: L.start.x,
        y: L.start.y,
        vx: 0,
        vy: 0,
        face: 1,
        ground: true,
        coy: 0,
        buf: 0,
        held: false,
        rising: false,
        air2: false,
        pound: 0,
        lag: 0,
        plant: 0, // ブルーが種をまいている間
        look: 0, // ピンクが見わたしている間
        hand: null, // イエローの手 { x, y, to 用のある物, back もどる途中か, bring 連れて帰る子 }
        hand2: null, // こだまのイエローがのばした手
        aim: null, // イエローが先頭のとき、手をのばす相手
        from: L.start.y, // 最後に立っていた高さ
        rest: 0, // ネイビーが、次にはばたけるまで
        flapped: null, // ネイビーが、はばたいた拍。はばたけるのは、1拍に1回
        starry: false, // シルバーが、特大ジャンプの間
        combo: 0, // ネイビーが、続けて拍に合わせた回数
        boing: false, // きのこではねたあと
        mute: false, // 音をすいこむ雪の中か
        hum: 0, // 「技が出ない」の合図を、つぎに出せるまで
        later: false, // きのこの上でブラックが押した踏みつけ。のぼりきってから出す
        beat: 0, // 曲の、何拍目か。画面では、聞こえている曲に合わせて渡される
        ride: 0, // 乗っている花の番号
        flowers: [],
        seeds: 0, // まいた種の数
        inv: 0,
        cool: 0,
        dash: 0, // 今の勢い(0〜1)
        dashT: 0, // 猛ダッシュの残り時間
        freeze: 0,
        safe: { x: L.start.x, y: L.start.y },
        front: L.start.x,
        order: team.slice(),
        ch: {}, // 今の4人
        bench: {}, // るすばんの子。同じ声部のキーをもう一度押すと、代わりに出てくる
        slot: [0, 0, 0, 0],
        trail: [],
        base: 0,
        gems: L.gems.map(q => ({ ...q, off: 0 })),
        n: 0,
        lost: 0,
        whole: false, // 4人そろってゴールしたか
        popped: 0,
        foes: L.foes.map((f, i) => ({
          ...f,
          x0: f.x,
          y0: f.y,
          vx: f.type === "w" ? -1.4 : 0,
          vy: 0,
          i,
          dead: false,
          awake: false,
          calm: 0, // おとなしくしている間は、動かず、さわってもぶつからない
          stone: 0, // 石になっている間は、動かず、上にのれる
          gone: 0, // 消えてからの時間(とげの雑音)
          paid: false, // かけらを、もう落としたか
          lag: 0, // 石になっていた時間の合計。とけたときに、つづきから動きだすため
          p: i * 1.7,
          ...(f.type === "M" ? HIDE : {}),
        })),
        broken: new Set(),
        crumble: new Map(),
        found: new Set(), // 見つけた、かくれた足場
        treasures: L.treasures.map(q => ({ ...q, seen: !q.hid, got: false })),
        rare: 0, // 手に入れた宝
        wards: L.wards.map(q => ({ ...q, off: false })), // ホワイトの守りの光
        ward: 0, // 持っている守り
        kindle: 0, // ホワイトが、次をともせるまで
        scowl: 0, // ブラウンが、次ににらめるまで
        gust: 0, // オルガンの風にのっている間
        briars: L.briars.map(() => 0), // いばらが花にかわってからの時間。0 なら、まだいばら
        chimes: L.chimes.map(q => ({ ...q, on: 0, near: false })), // 四つの鈴。on は、ひびいている残りの時間
        // 歌い返しの窓。row 何行めか、shown 雑音がもう歌った字の数、n 歌い返せた字の数、at 歌いはじめる拍
        // 輪唱(rows の中が、字の列のならび)では、cols に、列ごとの { n 重ねた字の数, t さいごに歌った拍 }
        calls: L.calls.map(q => ({ ...q, row: 0, shown: 0, n: 0, at: null, cols: strands(q, 0) })),
        // こだまの面: 先頭の子の、1コマごとの記録(書きかえないので、写しをとるときは浅くてよい)と、今のこだま
        past: [],
        echo: null,
        perch: false, // 床ではなく、花・石・こだまの背中に立っているか
        twins: L.twins.map(q => ({ ...q, on: 0 })), // 左右の鈴。on は、ひびいている残りの時間
        ice: L.ices.map(() => 0), // とても硬い氷。何回分ふんだか。-1 は割れた
        thaw: L.ices.map(() => 0), // ひびが消えるまでの時間
        stampT: -99, // 前の踏みつけの時刻と、だれがふんだか(かさねぶみを数えるため)
        stampBy: "",
        // はすの葉。side: しずんでいるほう(0 が昼、1 が夜)、p: どれだけしずんだか(0〜1)、h: 昼と夜の葉の高さ(水面から)
        pads: L.pads.map(q => ({ ...q, side: 0, p: 0, hold: 0, on: false, h: q.rest.slice(), h0: q.rest.slice() })),
        leaf: 0, // のっている、はすの葉の番号(1から)
        swirl: false, // うずに、のまれたか
        meets: L.meets.map((q, i) => ({ ...q, got: false, ids: q.ids?.slice() || rest.filter(id => L.stage.meets[i].includes(CAST[id])) })),
        // 音のない城。crew: いま、いっしょにいる子(見つけた順)、room: 2人だけで通る部屋の番号(-1 なら、部屋の外)
        crew: alone ? [alone] : [],
        room: -1,
        swept: 0, // 静けさの波に、おしもどされている(あと何コマか)
        slips: 0, // 1人だけのときに、落ちたり、ぶつかったりした回数
        hunt: null, // 大波 { x いま来ている所, back これから引く分, rest 休んでいる残り, over 消えた時刻 }
        posts: L.posts.map(q => ({ ...q, on: 0 })), // 10の窓。on は、色がもどった時刻
        dims: L.dims.map(q => ({ ...q, on: false })), // 消えているあかり
        pals: {}, // 道の途中で行列に加わる子(はぐれない。加わったあとは、同じ声部の子と代われる)
        friends: [], // もう加わった子。行列のうしろにつく
        owls: L.owls.map(o => ({ ...o, t: 0, q: near(L.treasures, o) })),
        helps: L.helps.map(h => ({ ...h, t: 0, open: 0, ...(held(h) ? { hold: 0, who: null, kept: false } : {}) })),
        cp: -1,
        bellT: 0,
        sign: null, // 目の前の立て札
      };
    const born = (id, i, o) => ({
      id,
      part: CAST[id],
      state: "line",
      x: S.x,
      y: S.y,
      ox: 0,
      oy: 0,
      face: 1,
      g: true,
      sp: 0,
      charge: 1, // レッドの力
      star: true, // シルバーの一番星
      might: 0, // ブラウンの力
      wait: 0, // 次の力がたまるまでに、待った拍
      t: 0,
      p: i * 1.6,
      vx: 0,
      vy: 0,
      ...o,
    });
    team.forEach((id, i) => (S.ch[id] = born(id, i)));
    for (const m of S.meets)
      m.ids.forEach((id, i) => {
        S.pals[id] = born(id, i, { state: "wait", x: m.x + (i - (m.ids.length - 1) / 2) * 1.7, y: m.y, face: -1 });
      });
    for (const id of roster) if (!S.ch[id] && !S.pals[id]) S.bench[id] = born(id, 0, { state: "rest" });
    lineUp(S);
    follow(S);
    return S;
  }
  // 乗っている間だけ動く、とびらや橋(床のボタンと、はすの葉の水門)
  const held = h => h.by === "press" || h.by === "pad";
  // 昼と夜の湖で、y を、ref と同じ湖の、同じ高さにそろえる(ほかの面では、そのまま)
  const level = (S, y, ref) => (S.L.side(y) === S.L.side(ref) ? y : S.L.flip(y)),
    // むこうの湖の物を、水面の下にある物として見たときの高さと、そのぎゃく。イエローの手が、水面をこえるのに使う
    unfold = (S, y, ref) => (S.L.side(y) === S.L.side(ref) ? y : -S.L.deep - y),
    real = (S, u) => (S.L.deep && u < (S.L.side(S.y) ? -S.L.deep : 0) ? -S.L.deep - u : u);
  // 行列の全員。今の4人のうしろに、途中で加わった子がつづく
  const line = S => (S.friends.length ? [...S.order, ...S.friends] : S.order),
    child = (S, id) => S.ch[id] || S.pals[id] || S.bench[id],
    everyone = S => [S.ch, S.bench, S.pals].flatMap(Object.values);
  // 先頭の子 id のかわりに、次に出てくる子(同じ声部で、順ぐり)。いなければ undefined
  const nextOf = (S, id) => {
    const L = Object.keys(CAST).filter(q => CAST[q] === CAST[id] && (q === id || S.roster.includes(q))),
      to = L[(L.indexOf(id) + 1) % L.length];
    return to === id ? undefined : to;
  };
  // 行列を先頭のうしろに並べ直す。人数が多いときは、つめて並ぶ(歩きだすと、間があく)
  function lineUp(S) {
    S.trail = [];
    S.base = 0;
    const n = 60,
      d = S.face,
      all = line(S).length;
    let s = 0;
    for (let i = 0; i < n; i++) {
      const x = S.x - d * (n - 1 - i) * 0.1;
      S.trail.push({ x, y: S.y, g: true, f: d, s });
      s += 0.1;
    }
    const gap = all > 4 ? 5.4 / (all - 1) : K.gap;
    S.slot = Array.from({ length: Math.max(4, all) }, (_, i) => Math.max(0, n - 1 - Math.round((i * gap) / 0.1)));
  }
  const type = (S, x, y) => {
    const t = S.L.at(x, y);
    if (t < CRACK) return t;
    if (t === CRACK) return S.broken.has(KEY(x, y)) ? 0 : t;
    if (t === CRUMBLE) return S.crumble.get(KEY(x, y))?.down ? 0 : t;
    if (t === HIDDEN) return S.found.has(KEY(x, y)) ? t : 0;
    if (t === VEIL) return S.broken.has(KEY(x, y)) ? 0 : S.found.has(KEY(x, y)) ? CRACK : STONE; // ピンクが見つけるまでは、ただの床
    if (t === GATE || t === BRIDGE) {
      const w = S.L.wired.get(KEY(x, y)),
        n = S.helps[w.i].open;
      return t === GATE ? (n ? 0 : t) : n > w.n * 4 ? t : 0; // 橋は、おばけのいる側から順に下りる
    }
    if (t === TICK || t === TOCK) return ticking(S, t) < K.onBeats ? t : 0;
    if (t === BRIAR) return S.briars[S.L.thorny.get(KEY(x, y))] ? 0 : t;
    if (t >= GLASS && t < STEP) return PARTS[t - GLASS] === lead(S)?.part ? t : 0;
    if (t >= STEP && t < FRAIL) return onStep(S, t, lead(S)?.part) ? t : 0;
    if (t === FRAIL) return S.crumble.get(KEY(x, y))?.down ? 0 : t;
    if (t === ICE) return S.ice[S.L.icy.get(KEY(x, y))] < 0 ? 0 : t;
    return t;
  };
  // チクタクの足場が、出てから何拍たったか(0〜8)。チクとタクは、4拍ずれて出る
  const ticking = (S, t) => (((S.beat + (t === TOCK ? 4 : 0)) % 8) + 8) % 8;
  // 三拍子の階段: 1小節(3拍)ごとに、字が S → A → T と変わる。t の階段の、k 小節あとの字
  const PARTS = "SATB",
    ROUND = "SAT",
    count = S => ((S.beat % 3) + 3) % 3, // 小節の中の、何拍目か(0〜3)
    letter = (S, t, k = 0) => ROUND[(((Math.floor(S.beat / 3) + t - STEP + k) % 3) + 3) % 3],
    onStep = (S, t, p) =>
      p === letter(S, t) || (count(S) >= 3 - K.stepEarly && p === letter(S, t, 1)) || (count(S) < K.stepLate && p === letter(S, t, -1));
  // オルガンの管。2組が、4拍ずつ、かわりばんこに風をふく
  const blowing = (S, q) => (((S.beat + (q.late ? 4 : 0)) % 8) + 8) % 8 < K.gustBeats,
    wind = S => S.L.pipes.find(q => S.x > q.x - 0.2 && S.x < q.x + q.w + 0.2 && S.y > q.y - 0.1 && S.y < q.top && blowing(S, q));
  const solid = t => t === EARTH || t === STONE || t === CRACK || t === STAGE || t === GATE || t === PIPE || t === ICE,
    pane = t => t >= GLASS && t <= FRAIL,
    wet = t => t === WATER || t === WHIRL,
    oneway = t =>
      t === CRUMBLE || t === GLEAM || t === PLANK || t === HIDDEN || t === BRIDGE || t === MUSH || t === TICK || t === TOCK || pane(t);
  const ev = (S, k, o) => S.ev.push({ k, ...o });
  const lead = S => S.ch[S.order[0]];
  // 道の途中で手を貸してくれる子(木のおばけはイエロー、フクロウはネイビー、見張りはブラウン)は、隊にいるときは、そこにはいない
  const away = (S, id) => !!S.ch[id];

  function step(S, I) {
    if (!S.L.stage.echo) return advance(S, I);
    const n = S.ev.length;
    echo(S);
    advance(S, I);
    remember(S, S.ev.slice(n));
  }
  function advance(S, I) {
    S.t++;
    {
      const was = Math.floor(S.beat);
      S.beat = I.beat ?? S.beat + S.L.stage.bpm / 3600;
      if (Math.floor(S.beat) !== was) clock(S);
      for (const q of S.calls) if (q.cols && S.phase === "play") fade(S, q);
      for (const q of S.calls) if (q.wave && S.phase === "play") roll(S, q);
    }
    const id = S.order[0],
      me = lead(S);
    for (const [k, c] of S.crumble) {
      c.t++;
      if (!c.down && c.t > 26) {
        c.down = true;
        const [x, y] = k.split(",").map(Number);
        ev(S, S.L.at(x, y) === FRAIL ? "fallpane" : "fallplank", { x: x + 0.5, y });
      }
      if (c.t > 26 + 190 && Math.abs(c.x + 0.5 - S.x) > 1) S.crumble.delete(k);
    }
    for (const f of S.foes) foe(S, f);
    if (S.pads.length) leaves(S);
    help(S);
    grow(S);
    if (S.phase === "goal") {
      goal(S);
      return;
    }
    if (S.phase !== "play") {
      bubbles(S);
      return;
    }
    S.time++;
    if (S.inv > 0) S.inv--;
    if (S.cool > 0) S.cool--;
    if (S.bellT > 0) S.bellT--;
    if (S.rest > 0) S.rest--;
    if (S.kindle > 0) S.kindle--;
    if (S.scowl > 0) S.scowl--;
    // レッドは、うしろか、るすばんの間に力をためる
    const red = child(S, "red");
    if (red && S.order[0] !== "red" && red.charge < 1) red.charge = Math.min(1, red.charge + 1 / K.dashCharge);
    if (S.freeze > 0) {
      S.freeze--;
      follow(S);
      bubbles(S);
      return;
    }

    // ---- 音をすいこむ雪。その中では、だれの技も出ない。猛ダッシュの残りは、とっておける ----
    const mute = S.L.still.some(q => S.x > q.a && S.x < q.b);
    if (mute !== S.mute) {
      S.mute = mute;
      ev(S, mute ? "still" : "clear", { x: S.x, y: S.y });
      if (mute && red && S.dashT) red.charge = Math.max(red.charge, S.dashT / DASH);
      if (mute) S.dashT = S.dash = 0;
    }
    if (S.hum > 0) S.hum--;

    // ---- 先頭の入れかえ ----
    if (I.swap && !S.cool) {
      const c = Object.values(S.ch).find(c => c.part === I.swap),
        at = c ? S.order.indexOf(c.id) : -1,
        to = at === 0 ? nextOf(S, c.id) : c?.id; // もう先頭なら、同じ声部の、次の子に代わる
      if (at < 0) {
        S.cool = K.swap;
        if (S.posts.some(q => q.on && CAST[q.id] === I.swap) && S.calls.some(q => hears(S, q)))
          answer(S, I.swap); // 窓の子が歌う
        else ev(S, "nobody", { part: I.swap });
      } else if (to) {
        const before = where(S);
        S.cool = K.swap;
        if (id === "red") red.charge = Math.max(red.charge, S.dashT / DASH); // 使い残した分は、とっておける
        S.dashT = 0;
        if (S.pound === 1) S.pound = 0;
        S.plant = S.look = S.combo = 0;
        S.later = false;
        if (at) {
          S.order.splice(at, 1);
          S.order.unshift(to);
        } else change(S, c, child(S, to), before);
        keep(S, before);
        if (S.vy < 0) grab(S);
        if (to === "red" && !S.mute) {
          S.dashT = red.charge * DASH;
          if (red.charge > 0.3) ev(S, "dash", { x: S.x, y: S.y });
          red.charge = 0;
        }
        ev(S, "swap", { id: to, from: at ? null : c.id, part: c.part });
      }
      if (at >= 0) answer(S, I.swap);
    }
    const who = S.order[0],
      heavy = who === "black";
    if (S.dashT > 0 && (!S.ground || Math.abs(S.vx) > 0.5)) S.dashT--; // 立ち止まっている間は減らない
    S.dash = Math.max(0, Math.min(1, S.dashT / K.dashTime));

    // ---- 左右 ----
    const lift = S.ground && S.flowers.some(f => f.id === S.ride && f.h < f.H), // のびている花につかまっている
      dir = (I.right ? 1 : 0) - (I.left ? 1 : 0),
      top =
        K.run *
        (heavy ? K.heavyRun : 1) *
        (1 + (who === "red" ? K.dashAdd * S.dash : 0)) *
        (lift ? 0.2 : 1) *
        (S.starry && who === "silver" ? K.starRun : 1);
    if (S.swept > 0) S.vx = (-K.tideBack * --S.swept) / K.swept;
    else if (S.pound || S.lag > 0 || S.plant > 0) {
      if (S.lag > 0) S.lag--;
      S.vx *= 0.8;
    } else {
      if (dir) S.face = dir;
      const want = dir * top,
        over = Math.abs(S.vx) > top && Math.sign(S.vx) === dir,
        boost = who === "red" && S.dash > 0.1 ? 2.6 : 1;
      const a = !dir ? K.dec * (S.ground ? 1 : 0.4) : over ? (S.ground ? K.dec * 0.6 : K.airOver) : (S.ground ? K.acc : K.airAcc) * boost;
      S.vx += Math.max(-a * F, Math.min(a * F, want - S.vx));
    }
    // ---- ジャンプ ----
    if (I.jump && heavy && S.boing && S.vy > K.springKeep) S.later = true;
    const pound = S.later && S.vy <= K.springKeep && !S.ground && [MUSH, WATER].includes(under(S)); // 真下がきのこか水面なら、もっと高くはねるための踏みつけ
    if (S.vy <= K.springKeep) S.later = false;
    if (I.jump) S.buf = K.buffer;
    else if (S.buf > 0 && !lift) S.buf--;
    if (S.ground) {
      S.coy = K.coyote;
      S.air2 = false;
    } else if (S.coy > 0) S.coy--;
    const tech = I.jump && !S.ground && S.coy === 0; // 技のつもりで押したジャンプ
    if (lift) {
      if (S.buf > 0) S.full = true; // のびている間に押したジャンプは、のびきってから跳ぶ
    } else if (S.buf > 0 && S.coy > 0 && !S.pound && !S.lag) {
      S.buf = 0;
      S.coy = 0;
      S.ground = false;
      S.rising = !S.full && who !== "navy"; // ネイビーは、トンと短く押しても、次の拍まで飛んでいられる
      S.full = false;
      let v = heavy ? K.heavyJump : K.jump,
        k = "jump";
      if (who === "silver" && me.id === "silver" && S.ch.silver.star && !S.mute) {
        v = K.star;
        S.ch.silver.star = false;
        S.rising = false;
        S.starry = true;
        k = "star";
      }
      S.vy = v;
      ev(S, k, { id: who, x: S.x, y: S.y });
    } else if (S.mute) {
      if (tech && !S.hum) ev(S, "mute", { x: S.x, y: S.y });
      if (tech) S.hum = 30;
    } else if (pound || (tech && !bouncing(S, heavy))) {
      if (who === "green" && !S.air2) {
        S.air2 = true;
        S.buf = 0;
        S.vy = K.tradeJump;
        S.rising = true;
        ev(S, "trade", { x: S.x, y: S.y });
      } else if (heavy && !S.pound) {
        S.pound = 1;
        S.lag = 0;
        S.hover = K.hover;
        S.buf = 0;
        S.vy = 0;
        ev(S, "hover", { x: S.x, y: S.y });
      } else if (who === "blue" && !S.air2) {
        S.air2 = true;
        S.buf = 0;
        S.plant = K.plant;
        sow(S);
      } else if (who === "pink" && !S.air2) {
        S.air2 = true;
        S.buf = 0;
        S.look = 1;
        ev(S, "look", { x: S.x, y: S.y });
      } else if (who === "yellow" && !S.hand) {
        S.buf = 0;
        S.plant = K.plant;
        const to = S.aim || { k: "none", x: S.x + S.face * 5, y: S.y + 0.7 };
        S.hand = { x: S.x, y: S.y + 0.8, to, back: false, bring: null };
        ev(S, "reach", { x: S.x, y: S.y, to: to.k });
      } else if (who === "navy" && !S.rest) {
        S.buf = 0;
        S.rising = false;
        flap(S);
      } else if (who === "white" && !S.air2) {
        S.air2 = true;
        S.buf = 0;
        kindle(S);
      } else if (who === "brown" && !S.scowl) {
        S.buf = 0;
        scowl(S);
      }
    }
    if (S.rising && S.vy > 0 && !I.held) {
      S.vy *= K.cut;
      S.rising = false;
    }
    if (S.vy <= 0) S.rising = false;
    // ---- 重さ ----
    if (S.pound === 1) {
      S.vy = 0;
      if (--S.hover <= 0) S.pound = 2;
    } else if (S.pound === 2) S.vy = -K.pound;
    else if (S.plant > 0) {
      S.plant--;
      S.vy = Math.max(0, S.vy * 0.8);
      S.rising = false;
    } else if ((S.gust = wind(S) ? S.gust + 1 : 0)) {
      // 風にのると、ふわりと上がる。てっぺんに近いほど、ゆっくりになる
      const q = wind(S),
        to = K.gust * Math.min(1, (q.top - S.y) / 2.5);
      S.vy += Math.max(-K.gustPull * F, Math.min(K.gustPull * F, to - S.vy));
      S.rising = S.air2 = S.starry = false;
      if (S.gust === 1) ev(S, "ride", { x: S.x, y: S.y });
    } else S.vy = Math.max(-K.fall, S.vy - (S.vy > 0 ? K.up : K.down) * F);

    carry(S);
    moveX(S);
    const was = S.ground,
      fell = moveY(S);
    if (S.ground && !was && !S.pound && fell > 6) ev(S, "land", { id: who, x: S.x, y: S.y, v: fell });
    if (S.ground && !was && onPane(S)) ev(S, "chink", { x: S.x, y: S.y, part: CAST[who] });
    if (S.ground) {
      S.from = S.y;
      S.combo = S.rest = 0;
      S.boing = S.starry = false;
    }

    // 足もと
    if (S.ground) {
      const ty = Math.round(S.y) - 1;
      let firm = true;
      for (let tx = Math.floor(S.x - K.hw); tx <= Math.floor(S.x + K.hw); tx++) {
        const t = type(S, tx, ty),
          k = tx + "," + ty;
        if (S.crumble.has(k)) continue;
        if (t === CRUMBLE) {
          S.crumble.set(k, { t: 0, x: tx, y: ty, down: false });
          ev(S, "creak", { x: tx + 0.5, y: ty });
        } else if (t === FRAIL) shatter(S, tx, ty);
      }
      for (const d of [-1, 0, 1]) {
        const x = Math.floor(S.x) + d,
          t = type(S, x, ty);
        if (!solid(t) || t === CRACK || type(S, x, ty + 1) === BRIAR) firm = false;
      }
      if (firm && !S.foes.some(f => !f.dead && Math.abs(f.x - S.x) < 3 && Math.abs(f.y - S.y) < 3))
        S.safe = { x: Math.floor(S.x) + 0.5, y: S.y };
    }
    sight(S);
    listen(S);
    pickups(S);
    aim(S);
    lend(S, "hand", S);
    if (S.hand2) lend(S, "hand2", S.echo || S);
    chime(S);
    twin(S);
    prick(S);
    if (S.phase !== "play") return;
    touch(S);
    if (S.phase !== "play") return;
    choir(S);
    // 下に何もない所へ落ちた(高い所から落ちても、下に床があれば、そこにおりるだけ)
    if ((S.y < S.safe.y - 11 && !under(S, S.L.y0)) || S.y < S.L.y0 + 2 || S.swirl) {
      ev(S, S.swirl ? "whirl" : "fall", { x: S.x, y: S.y });
      S.swirl = false;
      if (S.ward) {
        // ホワイトの守りが、はぐれるかわりに、もとの場所へ連れもどす
        guard(S);
        back(S);
        lineUp(S);
        follow(S);
      } else lose(S, true);
    }
    if (S.L.hunt && S.phase === "play") hunt(S);
    if (S.phase !== "play") return;
    S.front = Math.max(S.front, S.x);
    if (S.crew.length) {
      const r = roomAt(S, S.x);
      if (r !== S.room) {
        S.room = r;
        regroup(S);
      }
      perch(S);
    }
    if (!S.solo) {
      trail(S);
      follow(S);
    } // solo: 面を調べるときに、うしろの3人を省く
    bubbles(S);
    const gl = S.L.goal;
    if (gl && S.ground && S.x > gl.x - 2.6 && Math.abs(S.y - gl.y) < 1) {
      S.phase = "goal";
      S.goalT = 0;
      S.vx = 0;
      S.pound = 0;
      S.goalFrom = where(S);
      S.whole = S.order.length === 4;
      if (S.crew.length) finale(S);
      ev(S, "goal", { n: S.order.length });
    }
  }

  // 先頭の子 a が、同じ声部の子 b と代わる。b がもう行列にいるなら場所を交代し、道の先やゴールで待っているなら、かわりに a が待つ
  function change(S, a, b, before) {
    const n = S.friends.indexOf(b.id),
      i = S.team.indexOf(a.id),
      from = { x: b.x, y: b.y, face: b.face, state: b.state };
    delete S.ch[a.id];
    S.bench[a.id] = a; // ひとまず、るすばんに
    delete S.pals[b.id];
    delete S.bench[b.id];
    S.ch[b.id] = b;
    S.team[i] = S.order[0] = b.id;
    b.state = "line";
    if (n >= 0) S.friends[n] = a.id;
    else {
      Object.assign(b, { ox: 0, oy: 0, sp: a.sp });
      before[b.id] = before[a.id]; // 先頭の場所に、ぱっとあらわれる
      a.state = from.state;
      const m = S.meets.find(m => m.ids.includes(b.id));
      if (m) {
        m.ids[m.ids.indexOf(b.id)] = a.id;
        Object.assign(a, { x: from.x, y: from.y, face: from.face, ox: 0, oy: 0, sp: 0 });
      }
    }
    if (S.meets.length) {
      S.pals[a.id] = a;
      delete S.bench[a.id];
    }
    S.guests = guestsOf(S.L.stage, S.team);
    if (n >= 0) return; // 2人とも、もう歌っている。場所だけ代わって、歌う声はそのまま
    for (const p in S.seats) S.seats[p] = S.seats[p] === a.id ? b.id : S.seats[p] === b.id ? a.id : S.seats[p];
    S.guests.forEach((id, k) => (S.seats["PQ"[k]] = id));
  }

  // 代わるのが少しおくれて、足がガラスにめりこんだときは、上にのせてあげる
  function grab(S) {
    const ty = Math.floor(S.y);
    if (ty + 1 - S.y > K.catch) return;
    for (let tx = Math.floor(S.x - K.hw + 0.01); tx <= Math.floor(S.x + K.hw - 0.01); tx++)
      if (pane(type(S, tx, ty))) {
        S.y = ty + 1;
        S.vy = 0;
        return;
      }
  }
  // 声のガラスか、三拍子の階段に、のっているか
  const onPane = S =>
    [S.x - K.hw + 0.01, S.x + K.hw - 0.01].some(x => {
      const t = S.L.at(Math.floor(x), Math.round(S.y) - 1);
      return t >= GLASS && t < FRAIL;
    });
  // ひびの橋: のった所から、左右へひびが走る。crumble に、落ちるまでの時間を、遠いほど長く入れておく
  function shatter(S, x, y) {
    const n = [x, x];
    for (const d of [-1, 1])
      for (let k = d > 0 ? 0 : 1; S.L.at(x + k * d, y) === FRAIL; k++) {
        const at = KEY(x + k * d, y);
        if (S.crumble.has(at)) break;
        S.crumble.set(at, { t: 26 - K.frailWait - (k * 60) / K.frail, x: x + k * d, y, down: false });
        n[d > 0 ? 1 : 0] = x + k * d;
      }
    ev(S, "shatter", { x: x + 0.5, y, from: n[0], to: n[1] });
  }

  function moveX(S) {
    S.x += S.vx * F;
    const y0 = Math.floor(S.y + 0.02),
      y1 = Math.floor(S.y + K.h - 0.02),
      d = Math.sign(S.vx);
    if (!d) return;
    const tx = Math.floor(S.x + d * K.hw);
    let hit = false;
    for (let ty = y0; ty <= y1; ty++) if (solid(type(S, tx, ty))) hit = true;
    if (S.x < 0.6) {
      S.x = 0.6;
      S.vx = 0;
    }
    if (S.x > S.L.w - 0.6) {
      S.x = S.L.w - 0.6;
      S.vx = 0;
    }
    if (!hit) return;
    // 角にわずかに届かなかったときは、のぼらせてあげる
    const rise = y0 + 1 - S.y;
    if (
      rise <= 0.3 &&
      S.vy <= 3 &&
      solid(type(S, tx, y0)) &&
      !solid(type(S, tx, y0 + 1)) &&
      !solid(type(S, tx, y0 + 2)) &&
      !solid(type(S, Math.floor(S.x), y0 + 2))
    ) {
      S.y = y0 + 1;
      S.vy = Math.max(0, S.vy);
      return;
    }
    S.x = d > 0 ? tx - K.hw - 1e-4 : tx + 1 + K.hw + 1e-4;
    S.vx = 0;
  }
  function moveY(S) {
    const v = S.vy,
      y = S.y;
    let ny = y + v * F;
    S.ground = S.perch = false;
    S.ride = S.leaf = 0;
    let x0 = Math.floor(S.x - K.hw + 0.01),
      x1 = Math.floor(S.x + K.hw - 0.01);
    if (v <= 0) {
      for (let ty = Math.floor(y - 0.001); ty >= Math.floor(ny); ty--) {
        // 踏みつけは少し広く割る
        if (S.pound === 2) {
          let cr = false;
          for (let tx = Math.floor(S.x - K.hw - 0.4); tx <= Math.floor(S.x + K.hw + 0.4); tx++) if (type(S, tx, ty) === CRACK) cr = true;
          if (cr) {
            crack(S, Math.floor(S.x), ty);
            // 片足だけ残った床に引っかからないよう、穴のほうへ寄せる
            const a = Math.floor(S.x - K.hw + 0.01),
              b = Math.floor(S.x + K.hw - 0.01),
              sa = solid(type(S, a, ty)),
              sb = solid(type(S, b, ty));
            if (sa && !sb && a + 1 + K.hw - S.x < 0.5) S.x = a + 1 + K.hw + 1e-3;
            else if (sb && !sa && S.x - (b - K.hw) < 0.5) S.x = b - K.hw - 1e-3;
            x0 = Math.floor(S.x - K.hw + 0.01);
            x1 = Math.floor(S.x + K.hw - 0.01);
            let left = false;
            for (let tx = x0; tx <= x1; tx++) if (solid(type(S, tx, ty))) left = true;
            if (!left) continue;
          }
        }
        let on = false,
          mush = false;
        for (let tx = x0; tx <= x1; tx++) {
          const t = type(S, tx, ty);
          if (t === MUSH && y >= ty + 1 - 0.001) mush = true;
          else if (solid(t) || (oneway(t) && y >= ty + 1 - 0.001)) on = true;
        }
        if (mush && (!on || type(S, Math.floor(S.x), ty) === MUSH)) {
          const big = S.pound === 2;
          ny = ty + 1;
          S.vy = big ? K.springBig : K.spring;
          S.pound = 0;
          S.rising = S.air2 = S.starry = false;
          S.boing = true;
          S.coy = S.buf = S.rest = S.combo = 0;
          S.from = ny;
          ev(S, "spring", { id: S.order[0], x: S.x, y: ny, big });
          break;
        }
        if (on && y >= ty + 1 - 0.4) {
          ny = ty + 1;
          S.ground = true;
          S.vy = 0;
          if (S.pound === 2) {
            S.pound = 0;
            S.lag = 11;
            ev(S, "thud", { x: S.x, y: ny });
            stamp(S, S.x, ny, "lead");
          }
          break;
        }
      }
    } else {
      const ty = Math.floor(ny + K.h);
      let L = false,
        R = false,
        any = false;
      for (let tx = x0; tx <= x1; tx++)
        if (solid(type(S, tx, ty))) {
          any = true;
          if (tx === x0) L = true;
          if (tx === x1) R = true;
        }
      if (any) {
        const nl = x0 + 1 + K.hw - S.x,
          nr = S.x - (x1 - K.hw);
        if (L && !R && nl < 0.4) S.x += nl;
        else if (R && !L && nr < 0.4) S.x -= nr;
        else {
          ny = ty - K.h;
          S.vy = 0;
          ev(S, "bonk", { x: S.x, y: ty });
        }
      }
    }
    // 花の上
    if (!S.ground)
      for (const f of S.flowers) {
        const top = f.y + f.h;
        if (f.wait || f.h < 0.4 || Math.abs(S.x - f.x) > K.petal + 0.2 || y < f.y + f.h0 - 0.3 || ny > top) continue;
        ny = top;
        S.ground = S.perch = true;
        S.vy = 0;
        S.ride = f.id;
        S.air2 = false;
        if (S.pound === 2) {
          S.pound = 0;
          S.lag = 11;
          ev(S, "thud", { x: S.x, y: ny });
        }
        break;
      }
    // 石になった雑音の上
    if (!S.ground && v <= 0)
      for (const f of S.foes) {
        if (f.dead || !f.stone) continue;
        const [, up, half] = SIZE(f),
          top = f.y + up;
        if (Math.abs(S.x - f.x) > half + 0.2 || y < top - 0.02 || ny > top) continue;
        ny = top;
        S.ground = S.perch = true;
        S.vy = 0;
        S.air2 = false;
        if (S.pound === 2) {
          S.pound = 0;
          S.lag = 11;
          ev(S, "thud", { x: S.x, y: ny });
        }
        break;
      }
    // はすの葉の上
    if (!S.ground && v <= 0)
      S.pads.forEach((q, i) => {
        const s = S.L.side(y),
          base = s ? -S.L.deep : 0,
          top = base + q.h[s];
        if (S.ground || S.x < q.x - 0.3 || S.x > q.x + q.w + 0.3 || y < base + Math.min(q.h[s], q.h0[s]) - 0.1 || ny > top) return;
        ny = top;
        S.ground = S.perch = true;
        S.vy = 0;
        S.leaf = i + 1;
        S.air2 = false;
        if (S.pound === 2) {
          S.pound = 0;
          S.lag = 11;
          Object.assign(q, { side: s, p: 1, big: true });
          ev(S, "thud", { x: S.x, y: ny });
        }
      });
    // こだまの背中(踏みつけは、すりぬけて、下の床まで)
    if (!S.ground && v <= 0 && !S.pound && S.echo?.firm) {
      const top = S.echo.y + K.h;
      if (Math.abs(S.x - S.echo.x) <= K.back + 0.2 && y >= top - 0.02 && ny <= top) {
        ny = top;
        S.ground = S.perch = true;
        S.vy = 0;
        S.air2 = false;
        if (v < -2) ev(S, "onback", { x: S.x, y: ny });
      }
    }
    S.y = ny;
    if (S.L.deep && !S.ground && v <= 0) dip(S);
    return -v;
  }
  // ---- さかさまの湖 ----
  // 水面に落ちたら、むこうの湖の、同じ所から飛び出す。きのこと同じで、いつも同じ高さ(ブラックの踏みつけだけは、もっと高い)。
  // うずに落ちたら、のまれて、はぐれる
  function dip(S) {
    const ty = Math.floor(S.y),
      t = type(S, Math.floor(S.x), ty);
    if (!wet(t)) return;
    if (t === WHIRL) {
      S.swirl = true;
      return;
    }
    const big = S.pound === 2,
      from = ty + 1;
    S.y = S.L.flip(from);
    S.vy = big ? K.diveBig : K.dive;
    S.pound = 0;
    S.rising = S.air2 = S.starry = false;
    S.boing = true;
    S.coy = S.buf = S.rest = S.combo = 0;
    S.from = S.y;
    // 泡の子と、のばした手も、いっしょに、むこうへ
    for (const c of Object.values(S.ch)) if (c.state === "bubble") c.y = level(S, c.y, S.y);
    if (S.hand) {
      S.hand.y = -S.L.deep - S.hand.y;
      S.hand.to = { ...S.hand.to, y: -S.L.deep - S.hand.to.y };
    }
    ev(S, "dive", { id: S.order[0], x: S.x, y: from, to: S.y, side: S.L.side(S.y), big });
  }
  // 大波。岸をはなれると、うしろから追いかけてくる。はなれていれば速く、近くまで来ると、おそくなる。
  // ぶつかると、1人はぐれて、前へおし出される(波は、いちど引く)。むこう岸まで行けば、くだけて消える
  function hunt(S) {
    const { a, b } = S.L.hunt,
      w = S.hunt;
    if (w?.over || (!w && (S.x < a || S.x > b))) return;
    if (!w) {
      S.hunt = { x: a - K.huntFrom, back: 0, rest: 0 };
      return ev(S, "hunt", { x: S.hunt.x, y: S.y });
    }
    if (S.x > b) {
      S.hunt = { ...w, over: S.t };
      return ev(S, "broke", { x: w.x, y: S.y });
    }
    if (Math.floor(S.beat / 2) !== Math.floor((S.beat - F * (S.L.stage.bpm / 60)) / 2)) ev(S, "swell", { x: w.x, y: S.y }); // 2拍ごとの、とどろき
    const d = S.x - w.x,
      go = w.back || w.rest ? 0 : (K.hunt + Math.max(0, d - K.huntGap) * K.huntMore) * F,
      by = Math.min(w.back, 0.4);
    S.hunt = { x: Math.min(w.x + go - by, S.x - 0.5), back: w.back - by, rest: w.back ? w.rest : Math.max(0, w.rest - 1) };
    if (d > 0.8 || S.inv) return;
    Object.assign(S.hunt, { back: K.huntBack, rest: K.huntRest });
    if (S.ward) {
      guard(S);
      S.inv = K.inv / 2;
      return;
    }
    ev(S, "hit", { x: S.x - 0.4, y: S.y + 0.8 });
    lose(S, false, 1);
  }
  // はすの葉。先頭の子か、石になった雑音がのると、しずむ。すると、むこうの湖の葉が上がって、しばらくそのまま。
  // 上がっている葉は、もどるまで、のってもしずまない
  function leaves(S) {
    const s = S.L.side(S.y);
    S.pads.forEach((q, i) => {
      const lead = S.ground && S.leaf === i + 1 && S.phase === "play",
        on = k => (lead && s === k) || S.foes.some(f => f.stone > 0 && !f.dead && f.leaf === i + 1 && S.L.side(f.y) === k);
      q.h0 = q.h;
      if (q.p === 0) q.side = lead ? s : on(0) ? 0 : 1;
      q.on = on(q.side);
      if (q.on) {
        const was = q.p;
        q.p = Math.min(1, q.p + 1 / K.leafSink);
        q.hold = frames(S, q.big ? K.leafBig : K.leafHold);
        if (was < 1 && q.p === 1) ev(S, "sink", { i, x: q.x + q.w / 2, y: q.side ? -S.L.deep : 0, side: q.side });
      } else if (q.hold > 0) q.hold--;
      else if (q.p > 0) {
        if (q.p === 1) ev(S, "unsink", { i, x: q.x + q.w / 2, y: q.side ? -S.L.deep : 0, side: q.side });
        q.p = Math.max(0, q.p - 1 / K.leafBack);
        q.big = false;
      }
      const e = q.p * q.p * (3 - 2 * q.p);
      q.h = q.rest.map((r, k) => (k === q.side ? r * (1 - e) : r + (K.leafUp - r) * e));
    });
  }
  // はすの葉の水門。むこうの湖の葉が、しずんでいる間だけ、あいている
  function sluice(S, h, i) {
    const q = S.pads[h.pad],
      on = q.p > 0.5 && q.side !== h.side;
    h.who = on && q.on ? "lead" : null;
    h.hold = on ? q.hold : 0;
    swing(S, h, i, on);
  }
  // 踏みつけのひびき。まわりの雑音を消し、足もとの硬い氷に、ひびを入れる。by は、先頭の子(lead)か、こだま(echo)か。
  // 2人の踏みつけがかさなると、大きなひびが入る
  function stamp(S, x, y, by) {
    for (const f of S.foes)
      if (loose(f) && mine(S, f) && Math.abs(f.x - x) < K.shock && f.y - y > -1.2 && f.y - y < 1.4)
        (f.type === "M" ? repel : kill)(S, f, "thud");
    if (!S.ice.length) return;
    const i = [0, -K.hw, K.hw].map(d => S.L.icy.get(KEY(Math.floor(x + d), Math.round(y) - 1))).find(i => S.ice[i] >= 0);
    if (i === undefined) return;
    const both = S.stampBy && S.stampBy !== by && S.t - S.stampT <= K.pair,
      n = S.ice[i] + (both ? K.both : 1),
      done = n >= K.hard;
    S.stampT = S.t;
    S.stampBy = both ? "" : by;
    S.ice[i] = done ? -1 : n;
    S.thaw[i] = done ? 0 : K.chip;
    ev(S, done ? "smash" : "chip", { i, x, y, n: Math.min(n, K.hard), both, by });
  }
  // きのこではねて、いきおいよくのぼっている間か、もうすぐきのこにのるとき。
  // ここでジャンプを押しても技は出さない(出すと、せっかくのはねる力が消えてしまう)。ブラックの踏みつけだけは、のる前に出せる
  function bouncing(S, heavy) {
    if ((S.boing || S.gust) && S.vy > K.springKeep) return true;
    if (heavy || S.vy >= 0) return false;
    return under(S, S.y + (S.vy * K.buffer) / 60) === MUSH;
  }
  // 足の下で、はじめにぶつかる物。低さ low まで調べる
  function under(S, low = S.y - 12) {
    for (let y = Math.floor(S.y - 0.001); y >= Math.floor(low); y--)
      for (const d of [0, -K.hw, K.hw]) {
        const t = type(S, Math.floor(S.x + d), y);
        if (t && t !== LEVEL.CAVE && t !== BRIAR) return t;
      }
    return 0;
  }
  // ---- ネイビー: 拍に合わせてはばたく ----
  // いちばん近い拍とのずれ(秒)。早ければマイナス
  const offBeat = S => ((S.beat - Math.round(S.beat)) * 60) / S.L.stage.bpm;
  function flap(S) {
    const off = offBeat(S);
    if (Math.abs(off) > K.ear) {
      S.combo = 0;
      S.rest = K.flapDizzy;
      S.vy = Math.max(S.vy, K.flapMiss);
      ev(S, "miss", { x: S.x, y: S.y, off });
      return;
    }
    // 同じ拍で2回は、はばたけない。少し早めと少し遅めの2回で、よけいに高く上がれてしまうため
    if (S.flapped === Math.round(S.beat)) return;
    S.flapped = Math.round(S.beat);
    S.combo++;
    S.rest = K.flapRest;
    // 次の拍までに、どれだけ上がっていたいか。そうなる強さを、のぼる重さと落ちる重さから求める
    const T = 60 / S.L.stage.bpm,
      rise = Math.max(-K.flapUp, Math.min(K.flapUp, S.from + K.flapAt - S.y)) - (K.flapDown * Math.abs(off)) / K.ear,
      a = 1 / (2 * K.up) - K.down / (2 * K.up * K.up),
      b = (K.down * T) / K.up;
    S.vy = Math.max(S.vy, (Math.sqrt(b * b + 4 * a * ((K.down * T * T) / 2 + rise)) - b) / (2 * a));
    ev(S, "flap", { x: S.x, y: S.y, n: S.combo, off });
  }
  // ---- イエロー: そっとお手伝い ----
  function aim(S) {
    S.aim = S.order[0] === "yellow" && !S.hand ? seek(S, S) : null;
  }
  // p のいる所から、手をのばす相手。ひも、宝、雑音、はぐれた子、かけらの順に用がある
  function seek(S, p) {
    const y = p.y + 0.8;
    let best = 999,
      to = null;
    const see = (k, x, r, o, w, all, far = K.reach) => {
      const ty = unfold(S, r, p.y), // むこうの湖の物は、水面の下に見えている
        back = (x - p.x) * p.face,
        d = Math.hypot(x - p.x, ty - y),
        cost = w * 20 + d + (back < 0 ? 4 : 0); // 前にあるものを先に
      if (d > far || (!all && back < -2.5) || cost >= best) return;
      best = cost;
      to = { k, x, y: ty, r, ...o };
    };
    S.helps.forEach((h, i) => h.by === "cord" && !h.open && see("cord", h.sx, h.y + 1.6, { i }, 0, true, h.self ? K.reach : K.reachTree));
    S.dims.forEach((q, i) => !q.on && see("dim", q.x, q.y + 0.9, { i }, 0, true));
    S.treasures.forEach((q, i) => q.seen && !q.got && see("treasure", q.x, q.y + 0.5, { i }, 1));
    S.foes.forEach((f, i) => loose(f) && f.calm < 60 && see("foe", f.x, f.y + 0.4, { i }, 2));
    for (const c of Object.values(S.ch)) if (c.state === "bubble" && c.t > 40) see("child", c.x, c.y + 0.7, { id: c.id }, 3, true);
    S.gems.forEach((q, i) => !q.off && see("gem", q.x, q.y + 0.5, { i }, 4));
    return to;
  }
  // 手(S.hand か、こだまの S.hand2)を進める。用をすませたら、home の所へもどってくる
  function lend(S, key, home) {
    const h = S[key];
    if (!h) return;
    const q = h.to;
    const f = !h.back && (q.k === "foe" ? S.foes[q.i] : q.k === "child" ? S.ch[q.id] : null); // 動く相手
    if (f) {
      const r = f.y + (q.k === "foe" ? 0.4 : 0.7);
      Object.assign(q, { x: f.x, y: unfold(S, r, S.y), r });
    }
    const tx = h.back ? home.x : q.x, // もどる先は、先頭の子のところ(絵では、イエローのところへもどる)
      ty = h.back ? home.y + 0.8 : q.y,
      d = Math.hypot(tx - h.x, ty - h.y),
      v = (h.back ? K.hand * 1.5 : K.hand) * F;
    if (d > v) {
      h.x += ((tx - h.x) / d) * v;
      h.y += ((ty - h.y) / d) * v;
    } else {
      h.x = tx;
      h.y = ty;
      if (h.back) {
        S[key] = null;
        if (h.bring && S.ch[h.bring].state === "bubble") {
          const c = S.ch[h.bring];
          join(S, c);
          ev(S, "back", { id: c.id, part: c.part, x: c.x, y: c.y });
        }
        return;
      }
      h.back = true;
      if (q.k === "cord" && !S.helps[q.i].open) {
        S.helps[q.i].open = 1;
        ev(S, "open", { i: q.i, x: q.x, y: S.helps[q.i].y, bridge: S.helps[q.i].bridge });
      } else if (q.k === "foe" && !S.foes[q.i].dead) {
        S.foes[q.i].calm = K.hush;
        ev(S, "hush", { x: q.x, y: q.r });
      } else if (q.k === "child" && S.ch[q.id].state === "bubble") h.bring = q.id;
      else if (q.k === "dim" && !S.dims[q.i].on) {
        S.dims[q.i].on = true;
        ev(S, "lit", { i: q.i, x: q.x, y: S.dims[q.i].y });
      } else if (q.k === "treasure") treasure(S, q.i);
      else if (q.k === "gem") {
        // まわりのかけらも、いっしょに
        for (const g of S.gems) if (!g.off && Math.hypot(g.x - q.x, g.y + 0.5 - q.r) < 1.7) gem(S, g);
      }
    }
    if (h.bring && S.ch[h.bring].state === "bubble") Object.assign(S.ch[h.bring], { x: h.x, y: real(S, h.y) - 0.7 });
  }
  // 拍が変わったとき。チクタクの足場、にらむブラウン、風の出る管の近くでは、音と絵で知らせる
  function clock(S) {
    const n = ((Math.floor(S.beat) % 8) + 8) % 8;
    if (S.L.ticks.some(x => Math.abs(x - S.x) < 15)) ev(S, "tick", { n });
    if (S.L.panes.some(q => q.t >= STEP && q.t < FRAIL && S.x > q.x - 12 && S.x < q.x + q.w + 12 && Math.abs(q.y - S.y) < 12))
      ev(S, "count", { n: Math.floor(count(S)) });
    for (const q of S.calls) sing(S, q);
    // まねする雑音の、1拍ごとの足音
    for (const f of S.foes) if (f.type === "M" && loose(f) && !f.stone && !f.calm && !f.knock) ev(S, "stalk", { n, x: f.x, y: f.y });
    if (n === 4 && !away(S, "brown")) S.L.dogs.forEach((d, i) => Math.abs(d.x - S.x) < 20 && ev(S, "glare", { i, x: d.x, y: d.y }));
    if (n % 4 === 0) {
      const q = S.L.pipes.filter(q => q.late === (n === 4) && Math.abs(q.x + q.w / 2 - S.x) < 14 && Math.abs(q.y - S.y) < 12);
      if (q.length) ev(S, "blow", { late: n === 4, x: q[near(q, S)].x, y: q[near(q, S)].y });
    }
    // ブラウンは、先頭にいるほど強くなる
    const b = S.order[0] === "brown" && S.phase === "play" && S.ch.brown;
    if (b && b.might < K.might && ++b.wait >= K.mightBeats) {
      b.wait = 0;
      b.might++;
      ev(S, "might", { n: b.might, x: S.x, y: S.y });
    }
  }
  // ---- ホワイトの明かり ----
  function kindle(S) {
    if (S.ward >= K.wards) return ev(S, "full", { x: S.x, y: S.y });
    if (S.kindle) return ev(S, "wait", { x: S.x, y: S.y }); // まだ、次はともせない
    S.kindle = K.kindle;
    S.plant = K.plant;
    S.ward++;
    ev(S, "kindle", { x: S.x, y: S.y, n: S.ward });
  }
  // いばらにさわったとき。守りがあれば花にかわり、レッドの猛ダッシュなら、はじけとぶ。どちらもなければ、はじき返される
  function prick(S) {
    if (!S.L.thorny.size) return;
    for (let x = Math.floor(S.x - K.hw + 0.12); x <= Math.floor(S.x + K.hw - 0.12); x++)
      for (let y = Math.floor(S.y + 0.12); y <= Math.floor(S.y + K.h - 0.12); y++) {
        if (type(S, x, y) !== BRIAR) continue;
        const i = S.L.thorny.get(KEY(x, y)),
          at = { i, x: x + 0.5, y: y + 0.5 };
        if (rush(S)) S.briars[i] = S.t;
        else if (S.ward) {
          guard(S);
          S.briars[i] = S.t;
          S.inv = Math.max(S.inv, K.inv / 2);
        }
        if (S.briars[i]) {
          ev(S, "flower", at);
          return;
        }
        ev(S, "prick", at);
        if (S.inv) {
          back(S); // 立てつづけに、はぐれないように
          lineUp(S);
          follow(S);
        } else lose(S, true);
        return;
      }
  }
  // レッドの猛ダッシュ。雑音もいばらも、はじきとばす
  const rush = S => S.order[0] === "red" && S.dash > K.dashHit && Math.abs(S.vx) > K.run * 1.2;
  // ---- ブラウンのにらみ ----
  const glareOf = S => K.scowl + (S.ch.brown?.might || 0);
  function scowl(S) {
    const R = glareOf(S);
    S.scowl = K.scowlRest;
    S.plant = K.plant;
    ev(S, "scowl", { x: S.x, y: S.y, r: R, n: petrify(S, S.x, S.y, R) });
  }
  // (x, y) から R マスの中の雑音を、石にする。広くにらめるときほど、長く石になる
  function petrify(S, x, y, R) {
    const T = K.stone + 60 * (R - K.scowl);
    let n = 0;
    for (const f of S.foes)
      if (loose(f) && Math.hypot(f.x - x, f.y + 0.5 - (y + 0.8)) < R) {
        f.stone = Math.max(f.stone, T);
        f.calm = 0;
        n++;
      }
    return n;
  }
  // ---- 四つの鈴。その声部の子が先頭でさわると鳴る。4つともひびいている間に、門があく ----
  function chime(S) {
    for (const q of S.chimes) {
      const open = S.helps[q.i].open,
        at = Math.abs(q.x - S.x) < 0.9 && q.y + 0.6 > S.y - 0.2 && q.y + 0.6 < S.y + K.h + 0.3;
      if (q.on && !open && --q.on === 0) ev(S, "hushed", { x: q.x, y: q.y, part: q.part });
      if (at && !q.near && !open) {
        if (q.part === lead(S).part) {
          q.on = K.chime;
          ev(S, "chime", { x: q.x, y: q.y, part: q.part, id: S.order[0], n: S.chimes.filter(c => c.i === q.i && c.on).length });
          if (S.chimes.every(c => c.i !== q.i || c.on)) {
            S.helps[q.i].open = 1;
            ev(S, "open", { i: q.i, x: S.helps[q.i].x, y: S.helps[q.i].y, bridge: S.helps[q.i].bridge });
          }
        } else if (!q.on) ev(S, "clunk", { x: q.x, y: q.y, part: q.part });
      }
      q.near = at;
    }
  }
  // ---- 歌い返し ----
  const barOf = S => S.L.stage.beats || 4,
    hears = (S, q) =>
      !S.helps[q.i].open && Math.abs(q.x - S.x) < (q.tide ? K.tideFar : K.callNear) && Math.abs(S.L.from(q.y) - S.L.from(S.y)) < 8,
    // 今から n 拍はあけて、そのつぎの小節の頭
    nextBar = (S, n) => Math.ceil((Math.floor(S.beat) + n) / barOf(S)) * barOf(S);
  // 大きな雑音が、小節の頭から、1拍に1つずつ歌う。歌った字は、そのまま見えている
  function sing(S, q) {
    if (S.phase !== "play" || !hears(S, q)) return;
    q.at ??= nextBar(S, 1);
    if (q.tide) return surge(S, q);
    if (q.cols) return score(S, q);
    const row = q.rows[q.row];
    if (q.shown === row.length || Math.floor(S.beat) < q.at) return;
    const c = row[q.shown];
    ev(S, "call", { x: q.x, y: q.y, part: c, n: q.shown++, row: q.row });
  }
  // 声部 p のキーを押した。順番どおりなら、窓に色がもどっていく。まちがえても、その行のはじめから、すぐにやり直せる
  function answer(S, p) {
    for (const q of S.calls) {
      if (q.tide && q.wave) fill(S, q, p);
      if (q.tide || !hears(S, q) || !q.shown) continue;
      if (q.cols) {
        overlap(S, q, p);
        continue;
      }
      const row = q.rows[q.row],
        at = { x: q.x, y: q.y, part: p, row: q.row };
      if (q.n < q.shown && row[q.n] === p) q.n++;
      else if (q.n === q.shown)
        continue; // まだ歌っていない字は、待つ
      else {
        q.n = row[0] === p ? 1 : 0;
        if (!q.n) {
          ev(S, "wrong", at);
          continue;
        }
      }
      ev(S, "answer", { ...at, id: S.order[0], n: q.n });
      if (q.n < row.length) continue;
      Object.assign(q, { row: q.row + 1, n: 0, shown: 0, at: nextBar(S, K.callRest) });
      won(S, q);
    }
  }
  // 1行を歌い返した。みんな歌い返したら、とびらが開く
  function won(S, q) {
    ev(S, "echo", { x: q.x, y: q.y, n: q.row, of: q.rows.length });
    if (q.row < q.rows.length) return;
    const h = S.helps[q.i];
    h.open = 1;
    ev(S, "open", { i: q.i, x: h.x, y: h.y, bridge: h.bridge });
  }
  // ---- 音のない城の、大きな雑音。静けさの波が、4つの声のうち、足りない所のある和音で、つぎつぎに来る ----
  // 波は、かべのように、まっすぐ進んでくる。ぶつかる前に、足りない声部を(どの順でも)ぜんぶ足すと、和音になって、すりぬける。
  // 足せないままぶつかると、おしもどされる。はぐれはしない。同じ波が、もう一度来る
  function surge(S, q) {
    if (q.wave || Math.floor(S.beat) < q.at) return;
    const row = q.rows[q.row];
    q.wave = { x: q.x - 1.5, got: "", v: K.tide + K.tideMore * q.row, wait: K.tideWait + K.tideEach * row.length };
    q.shown = row.length;
    ev(S, "surge", { x: q.x, y: q.y, row: q.row, lack: row });
  }
  function fill(S, q, p) {
    const row = q.rows[q.row],
      w = q.wave,
      at = { x: w.x, y: S.y, part: p, row: q.row };
    if (w.done || w.got.includes(p)) return;
    if (!row.includes(p)) return ev(S, "wrong", at); // もう鳴っている声
    q.wave = { ...w, got: w.got + p, done: w.got.length + 1 === row.length };
    ev(S, "answer", { ...at, id: S.posts.find(o => o.on && CAST[o.id] === p)?.id || S.order[0], n: q.wave.got.length });
    if (q.wave.done) ev(S, "chord", { x: w.x, y: S.y, row: q.row });
  }
  function roll(S, q) {
    const { x, v, wait, done } = q.wave,
      // 近くにいるときは、おそく進む。歌う間もなく、ぶつかることがないように
      w = (q.wave = { ...q.wave, wait: wait - F, x: x - (done ? v : Math.min(v, (x - 0.6 - S.x) / Math.max(wait, F))) * F });
    if (w.done) {
      if (w.x > S.x) return;
      q.wave = null;
      Object.assign(q, { row: q.row + 1, shown: 0, at: Math.floor(S.beat) + K.tideRest });
      return won(S, q);
    }
    if (w.x > S.x + 0.6) return;
    Object.assign(q, { wave: null, shown: 0, at: Math.floor(S.beat) + K.tideRest });
    if (w.x < S.x - 1.5) return; // もう通りすぎた所へ、もどってきたとき
    Object.assign(S, { swept: K.swept, vy: 6, ground: false, coy: 0, rising: false, pound: 0, lag: 0, plant: 0 });
    ev(S, "swamp", { x: S.x, y: S.y });
  }
  // ---- 輪唱の歌い返し ----
  // 大きな雑音が、列の1つめの字から順に、1拍に1つずつ(どの列も、いっしょに)歌ってみせる
  function score(S, q) {
    const row = q.rows[q.row];
    if (q.shown === Math.max(...row.map(w => w.length)) || Math.floor(S.beat) < q.at) return;
    row.forEach((w, c) => w[q.shown] && ev(S, "call", { x: q.x, y: q.y, part: w[q.shown], n: q.shown, c, row: q.row }));
    q.shown++;
  }
  // 列 c の、いま返ってくるこだまが、返るまでの拍(負なら、もう返って、ひびいている)。歌っていなければ null
  const wait = (S, q, c) => {
    const { n, t } = q.cols[c];
    return n && n < q.rows[q.row][c].length ? t + K.late - S.beat : null;
  };
  // 声部 p を歌った。こだまがひびいている列の、つぎの字なら、重なる。まだ歌っていない列の、はじめの字なら、そこから輪唱が始まる
  function overlap(S, q, p) {
    const row = q.rows[q.row],
      next = c => row[c][q.cols[c].n] === p,
      list = row.map((_, c) => c).filter(next),
      rings = list.filter(c => q.cols[c].n && wait(S, q, c) <= K.soon).sort((a, b) => q.cols[a].t - q.cols[b].t),
      c = rings[0] ?? list.find(c => !q.cols[c].n),
      at = { x: q.x, y: q.y, part: p, row: q.row };
    if (c === undefined) {
      if (!list.length) return ev(S, "wrong", at);
      // 光がとどく前に歌ってしまった。その列は、はじめから(字を順に押すだけでは、輪唱にならない)
      const c = list.sort((a, b) => wait(S, q, a) - wait(S, q, b))[0],
        n = q.cols[c].n;
      q.cols = q.cols.map((o, i) => (i === c ? { n: 0, t: 0 } : o));
      return ev(S, "early", { ...at, c, n });
    }
    const n = q.cols[c].n + 1;
    q.cols = q.cols.map((o, i) => (i === c ? { n, t: S.beat } : o));
    ev(S, "answer", { ...at, id: S.order[0], c, n, with: n > 1 ? row[c][n - 2] : null });
    if (q.cols.some((o, i) => o.n < row[i].length)) return;
    Object.assign(q, { row: q.row + 1, shown: 0, at: nextBar(S, K.callRest), cols: strands(q, q.row + 1) });
    won(S, q);
  }
  // こだまが返る。重ねる声がないまま、ひびきが消えると、その列は、はじめから
  function fade(S, q) {
    q.cols.forEach((o, c) => {
      const w = wait(S, q, c),
        at = { x: q.x, y: q.y, row: q.row, c, n: o.n, part: q.rows[q.row]?.[c][o.n - 1] };
      if (w === null) return;
      if (w <= 0 && !o.rung) {
        ev(S, "ring", at);
        q.cols = q.cols.map((p, i) => (i === c ? { ...p, rung: true } : p));
      }
      if (w >= -K.ring) return;
      q.cols = q.cols.map((p, i) => (i === c ? { n: 0, t: 0 } : p));
      ev(S, "fade", at);
    });
  }
  // ---- 道の途中で、残りの子が行列に加わる ----
  function meet(S, m) {
    const before = where(S);
    m.got = true;
    if (S.crew.length) {
      S.crew.push(...m.ids);
      regroup(S);
      ev(S, "meet", { ids: m.ids.slice(), n: S.crew.length, x: m.x, y: m.y });
      return;
    }
    for (const id of m.ids) {
      before[id] = { x: S.pals[id].x, y: S.pals[id].y };
      S.pals[id].state = "line";
      S.friends.push(id);
      S.slot[line(S).length - 1] = S.slot[line(S).length - 2] ?? S.base;
    }
    keep(S, before);
    ev(S, "meet", { ids: m.ids.slice(), n: line(S).length, x: m.x, y: m.y });
    if (S.meets.every(q => q.got))
      S.helps.forEach((h, i) => {
        if (h.by !== "meet" || h.open) return;
        h.open = 1;
        ev(S, "open", { i, x: h.x, y: h.y, bridge: h.bridge });
      });
  }
  // ---- 音のない城。1人から始まって、2人ずつふえる ----
  const roomAt = (S, x) => S.L.rooms.find(r => x > r.a && x < r.b)?.i ?? -1;
  // いま、ここにいられる子で、行列を組み直す。部屋の中では、とびらにかいてある2人だけ。ほかの子は、出口で待っている。
  // first: 先頭になる子(書かなければ、いまの先頭のまま。いられないなら、部屋の2人の、はじめの子)
  function regroup(S, first) {
    const r = S.L.rooms[S.room],
      ids = r ? r.ids : S.crew,
      all = Object.fromEntries(everyone(S).map(c => [c.id, c])),
      before = {},
      head = [first, ...S.order].find(id => ids.includes(id)) || ids[0],
      front = [head];
    for (const id of [...S.order, ...ids]) if (ids.includes(id) && !front.some(q => CAST[q] === CAST[id])) front.push(id);
    for (const id of ids) if (Math.hypot(all[id].x - S.x, all[id].y - S.y) < 14) before[id] = { x: all[id].x, y: all[id].y };
    if (S.dashT && S.order[0] === "red" && head !== "red") {
      all.red.charge = Math.max(all.red.charge, S.dashT / DASH);
      S.dashT = S.dash = 0;
    }
    Object.assign(S, {
      order: front,
      team: front.slice(),
      friends: ids.filter(id => !front.includes(id)),
      roster: ids.slice(),
      hand: null,
    });
    Object.assign(S, { ch: {}, pals: {}, bench: {} });
    let n = 0;
    for (const id in all) {
      const c = all[id];
      if (front.includes(id)) S.ch[id] = c;
      else S.pals[id] = c;
      if (ids.includes(id)) c.state = "line";
      else if (r && S.crew.includes(id))
        Object.assign(c, { state: "wait", x: r.b + 2.2 + 1.3 * n++, y: exitOf(S, r), face: -1, ox: 0, oy: 0, sp: 0, g: true });
    }
    lineUp(S);
    const y = S.ground ? S.y : S.from;
    for (const p of S.trail.slice(0, -1)) p.y = y;
    follow(S);
    keep(S, before);
    for (const id of ids) if (!before[id]) all[id].ox = all[id].oy = 0;
    ev(S, "regroup", { ids: ids.slice(), room: S.room });
  }
  // 部屋の出口の、床の高さ
  const exitOf = (S, r) => S.L.segs.find(q => r.b + 2 < q.x + q.w).base;
  // 10の窓。その子が先頭で、窓の前に立つと、窓に入って、そこで歌いつづける。いま先頭の子は、列の次の子
  function perch(S) {
    const id = S.order[0],
      q =
        S.ground &&
        S.crew.length > 1 &&
        S.posts.find(q => q.id === id && !q.on && Math.abs(q.x - S.x) < K.sill && Math.abs(q.y - S.y) < 0.3);
    if (!q) return;
    const c = S.ch[id];
    q.on = S.t;
    S.crew = S.crew.filter(k => k !== id);
    S.pound = S.lag = S.plant = S.look = 0;
    regroup(S, S.order[1] || S.friends[0]);
    Object.assign(c, { state: "post", x: q.x, y: q.y, ox: 0, oy: 0, face: 0, sp: 0, g: true });
    const n = S.posts.filter(q => q.on).length;
    ev(S, "post", { id, part: c.part, x: q.x, y: q.y, n, of: S.posts.length, lead: S.order[0] });
    if (n < S.posts.length) return;
    S.helps.forEach((h, i) => {
      if (h.by !== "post" || h.open) return;
      h.open = 1;
      ev(S, "open", { i, x: h.x, y: h.y, bridge: h.bridge });
    });
  }
  // さいごの舞台。窓の子が、みんなかけつける
  function finale(S) {
    let n = 0;
    S.whole = true;
    for (const c of Object.values(S.pals)) if (c.state === "post") Object.assign(c, { x: S.x - 11 - 1.2 * n++, y: S.y });
    S.crew = Object.keys(CAST);
    regroup(S);
    S.goalFrom = where(S);
  }
  // 10人がそろうと、歌のとどく所の雑音は、1つずつ消えていく
  const full = S => S.meets.length > 0 && S.meets.every(q => q.got) && (!S.crew.length || (S.room < 0 && S.crew.length === 10));
  function choir(S) {
    if (S.t % 6 || !full(S)) return;
    const d = f => Math.hypot(f.x - S.x, f.y - S.y),
      f = S.foes.filter(f => !f.dead && d(f) < K.choir).sort((a, b) => d(a) - d(b))[0];
    if (f) kill(S, f, "song");
  }
  // ---- ブルーの花 ----
  // 種をまく。まっすぐ下の土に落ちると、花がのびる。土でないところや、頭の上がせまいところでは育たない
  function sow(S) {
    const x = S.x + S.vx * 0.08; // 走りながらまいたときは、止まるあたりに落とす
    drop(S, [0, 1].some(k => solid(type(S, Math.floor(x), Math.floor(S.y + k)))) ? S.x : x, S.y);
  }
  // (x, top) から種を落とす。again: こだまがまいた種。同じ所にもう花があれば、その花が、もう1段のびる
  function drop(S, x, top, again) {
    let y = Math.floor(top - 0.01);
    const tx = Math.floor(x),
      end = y - 14;
    while (y > end && !solid(type(S, tx, y)) && !oneway(type(S, tx, y)) && !wet(type(S, tx, y))) y--;
    const ground = y + 1,
      H = room(S, tx, ground, K.bloom),
      wait = Math.max(2, Math.ceil(((top - ground) / K.seed) * 60));
    if (!again) ev(S, "plant", { x, y: top, to: y > end ? ground : null });
    if (y === end || type(S, tx, y) !== EARTH || H < 1.2) {
      if (!again) ev(S, "dud", { x, y: y > end ? ground : top - 6 });
      return;
    }
    if (again) {
      const f = S.flowers.find(f => Math.abs(f.x - x) < 1.6 && Math.abs(f.y - ground) < 3);
      if (f) return void (f.two ??= wait);
    }
    // 花びらが壁にめりこまないように、少しよける
    const up = Math.floor(ground + H - 0.5);
    if (solid(type(S, Math.floor(x + 0.9), up))) x = Math.floor(x + 0.9) - 0.9;
    else if (solid(type(S, Math.floor(x - 0.9), up))) x = Math.floor(x - 0.9) + 1.9;
    // すぐ近くの花は、植えかえる
    const old = S.flowers.findIndex(f => Math.abs(f.x - x) < 1.6 && Math.abs(f.y - ground) < 3);
    if (old >= 0) wilt(S, old);
    if (S.flowers.length >= K.flowers) wilt(S, 0);
    S.flowers.push({ id: ++S.seeds, x, y: ground, h: 0, h0: 0, H, wait });
  }
  // (x, y) の床から、花が H までのびられるか。天井があれば、そこまで
  function room(S, x, y, H) {
    const max = H + 2;
    for (let k = 0; k < max; k++) if (solid(type(S, x, y + k))) H = Math.min(H, k - K.h - 0.1);
    return H;
  }
  function wilt(S, i) {
    const [f] = S.flowers.splice(i, 1);
    ev(S, "wilt", { id: f.id, x: f.x, y: f.y, h: f.h });
  }
  function grow(S) {
    for (const f of S.flowers) {
      f.h0 = f.h;
      // こだまの種がとどくと、もう1段
      if (f.two > 0 && --f.two === 0) {
        f.H = Math.max(f.H, room(S, Math.floor(f.x), f.y, K.bloom * 2));
        ev(S, "bloom2", { id: f.id, x: f.x, y: f.y + f.h });
      }
      if (f.wait > 0) {
        if (--f.wait === 0) ev(S, "bloom", { id: f.id, x: f.x, y: f.y });
      } else if (f.h < f.H) f.h = Math.min(f.H, f.h + K.grow * F);
    }
  }
  // のびる花に乗っている子は、いっしょに上がる。頭がつかえたら、そこで止まる
  function carry(S) {
    if (S.ground && S.leaf) S.y = (S.L.side(S.y) ? -S.L.deep : 0) + S.pads[S.leaf - 1].h[S.L.side(S.y)];
    const f = S.ground && S.flowers.find(f => f.id === S.ride);
    if (!f || f.h === f.h0) return;
    const top = f.y + f.h,
      ty = Math.floor(top + K.h);
    for (let tx = Math.floor(S.x - K.hw + 0.01); tx <= Math.floor(S.x + K.hw - 0.01); tx++)
      if (solid(type(S, tx, ty))) {
        f.H = f.h = f.h0;
        return;
      }
    S.y = top;
  }
  // ひびの入った床は、つながった分をまとめて割る
  function crack(S, x, y) {
    const q = [];
    for (let d = 0; d < 6; d++)
      for (const s of d ? [-1, 1] : [1]) {
        const k = x + d * s + "," + y;
        if ((S.L.at(x + d * s, y) === CRACK || (S.L.at(x + d * s, y) === VEIL && S.found.has(k))) && !S.broken.has(k)) {
          S.broken.add(k);
          q.push(x + d * s);
        }
      }
    ev(S, "crack", { xs: q, x: x + 0.5, y });
  }
  // ブラウンがにらんでいる間は、近くの雑音が止まる
  const glared = (S, f) =>
    ((S.beat % 8) + 8) % 8 >= 4 && !away(S, "brown") && S.L.dogs.some(d => Math.hypot(d.x - f.x, d.y - f.y) < K.glareFar);
  // とげの雑音と、字のついた浮く雑音は、足場になるので、消してもまたわく。10人の歌で消したときは、
  // 10人がそろっている間は、わかない(窓に入って人数がへると、またわく。ブラウンの窓へは、石にした雑音にのって行くため)。
  // 先頭の子がすぐそばにいる間は、待つ
  const again = f => f.type === "X" || (f.type === "f" && !!f.part);
  function regrow(S, f) {
    if (!again(f) || full(S)) return;
    if (f.gone < K.regrow - 1 || Math.abs(f.x - S.x) > 2 || Math.abs(f.y - S.y - 0.5) > 2.4) f.gone++;
    if (f.gone < K.regrow) return;
    Object.assign(f, { dead: false, gone: 0, stone: 0, calm: 0 });
    ev(S, "regrow", { x: f.x, y: f.y });
  }
  function foe(S, f) {
    if (f.dead) return regrow(S, f);
    if (f.type === "M") return mimic(S, f);
    if (f.stone > 0) {
      f.lag++;
      if (S.pads.length) settle(S, f);
      if (--f.stone === 0) ev(S, "melt", { x: f.x, y: f.y });
      return;
    }
    if (f.leaf) f.leaf = 0;
    if (f.sunk) f.sunk = Math.max(0, f.sunk - 0.06); // 石がとけたら、ふわりと、もとの高さへ
    if (f.calm > 0) f.calm--;
    if (Math.abs(f.x - S.x) > 17) return;
    if (S.L.dogs.length && glared(S, f)) f.calm = Math.max(f.calm, 2);
    if (f.calm) {
      if (!"fXJK".includes(f.type)) f.y += (f.y0 - f.y) * 0.2;
      return;
    }
    if (f.type === "k") {
      // 時計の雑音: 1拍に1マスずつ、カチッと進む
      const b = Math.floor(S.beat),
        k = Math.min(1, (S.beat - b) * 2.5);
      if (b !== f.b) {
        f.b = b;
        f.x = f.to ?? f.x;
        f.a = f.x;
        const open = d => {
          const x = Math.floor(f.x + d),
            y = Math.floor(f.y0 + 0.1);
          return !solid(type(S, x, y)) && (solid(type(S, x, y - 1)) || oneway(type(S, x, y - 1)));
        };
        if (S.phase !== "play" || S.freeze) f.to = f.x;
        else {
          if (!open(f.dir)) f.dir = -f.dir;
          f.to = open(f.dir) ? f.x + f.dir : f.x;
        }
      }
      f.x = f.a + (f.to - f.a) * k * k * (3 - 2 * k);
      f.y = f.y0 + Math.sin(k * Math.PI) * 0.35 * Math.abs(f.to - f.a);
      return;
    }
    if (f.type === "J" || f.type === "K") {
      // 水面をはねる雑音: 1小節(2拍)ごとに、昼と夜の湖へ、かわるがわる飛び出す。J は昼から、K は夜から
      const u = (((S.beat - (f.lag * S.L.stage.bpm) / 3600 + (f.type === "K" ? 2 : 0)) % 4) + 4) % 4,
        k = (u % 2) / 2;
      const was = S.L.side(f.y);
      f.y = (u < 2 ? 0 : -S.L.deep) + 4 * k * (1 - k) * K.leap - 0.5;
      if (S.L.side(f.y) !== was) ev(S, "plop", { x: f.x, y: f.y });
      return;
    }
    if (f.type === "f") {
      // 字のついた雑音は、続けてふめるように、あまり動かない
      f.y = f.y0 - (f.sunk || 0) + (f.part ? Math.sin((S.t - f.lag) * F * 2.1) * 0.25 : Math.sin((S.t - f.lag) * F * 2.3 + f.p) * 1.2);
      return;
    }
    if (f.type === "X") {
      f.y = f.y0 + Math.sin((S.t - f.lag) * F * 1.8) * 0.8; // とげの雑音は、みんなそろって、ゆっくり上下する
      return;
    }
    if (f.type === "j") {
      const c = ((S.t - f.lag + f.i * 37) % 100) / 60;
      f.y = f.y0 + (c < 1 ? 12 * c * (1 - c) : 0); // 3マスはねて、少し休む
      return;
    }
    if (S.phase !== "play" || S.freeze) return;
    if (f.type === "z" && !f.awake) {
      if (Math.abs(f.x - S.x) > K.wake || Math.abs(f.y - S.y) > 3) return;
      f.awake = true;
      f.vx = S.x < f.x ? -2 : 2;
      ev(S, "wake", { x: f.x, y: f.y });
    }
    const nx = f.x + f.vx * F,
      d = Math.sign(f.vx),
      ax = Math.floor(nx + d * 0.4),
      ty = Math.floor(f.y + 0.1);
    if (solid(type(S, ax, ty)) || !(solid(type(S, ax, ty - 1)) || oneway(type(S, ax, ty - 1)))) f.vx = -f.vx;
    else f.x = nx;
  }
  // 石になった雑音は、下にはすの葉があれば、その上に落ちて、重しになる
  function settle(S, f) {
    const s = S.L.side(f.y),
      base = s ? -S.L.deep : 0,
      i = S.pads.findIndex(q => f.x > q.x - 0.2 && f.x < q.x + q.w + 0.2);
    if (i < 0 || f.y < base + S.pads[i].h[s] - 0.6) return;
    const top = base + S.pads[i].h[s],
      y = f.y;
    f.y = f.leaf ? top : Math.max(top, f.y - 0.18);
    f.sunk = (f.sunk || 0) + y - f.y;
    if (f.y === top) f.leaf = i + 1;
  }
  // 字のついた雑音をふんで消せるのは、同じ声部の子だけ
  const mine = (S, f) => !f.part || f.part === lead(S)?.part;
  function kill(S, f, by) {
    f.dead = true;
    f.gone = 0;
    f.by = by;
    if (!f.paid) {
      f.paid = true;
      S.popped++;
      S.n++;
    }
    ev(S, "pop", { x: f.x, y: f.y + 0.4, by, part: f.part });
  }
  function touch(S) {
    for (const f of S.foes) {
      const [w, up] = SIZE(f);
      if (f.dead || Math.abs(f.x - S.x) > w || S.y > f.y + up || S.y + K.h < f.y + 0.1) continue;
      if (f.type === "M") {
        if (bump(S, f)) return;
        continue;
      }
      if (rush(S)) {
        kill(S, f, "dash");
        continue;
      }
      if (f.stone) continue;
      // とげの雑音は、ふつうにふむと、こちらがぶつかる
      if (S.pound === 2 || (f.type !== "X" && S.vy < 1 && S.y > f.y + 0.3 && !S.ground)) {
        const ok = mine(S, f),
          through = ok && S.pound === 2; // 踏みつけは、消したあとも、そのまま下まで行く
        if (ok) kill(S, f, "stomp");
        else ev(S, "clang", { i: f.i, x: f.x, y: f.y + 0.6, part: f.part });
        if (!through) {
          S.pound = 0;
          S.vy = ok ? K.bounce : K.clang;
          S.rising = !f.part; // 字のついた雑音では、ボタンの押し方にかかわらず、いつも同じだけはねる
          S.air2 = false;
          S.buf = 0;
          if (!ok) S.y = Math.max(S.y, f.y + up); // 消えずに残るので、上へ出してから、はね返す
        }
        continue;
      }
      if (f.calm) continue;
      if (!S.inv && S.ward) {
        guard(S);
        kill(S, f, "ward");
        S.inv = K.inv / 2;
        continue;
      }
      if (!S.inv) {
        ev(S, "hit", { x: (S.x + f.x) / 2, y: S.y + 0.8 });
        lose(S, false, Math.sign(S.x - f.x) || -S.face);
        return;
      }
    }
  }
  // まねする雑音にふれた。ふむか、猛ダッシュか、守りの光なら、はね返す。どれでもなければ、はぐれる
  function bump(S, f) {
    if (!f.on || f.late < frames(S, K.mimic) - 20 || f.stone || f.calm || f.knock) return false;
    const stomp = S.pound === 2 || (S.vy < 1 && S.y > f.y + 0.6 && !S.ground);
    if (stomp || rush(S)) {
      repel(S, f, stomp ? "stomp" : "dash");
      if (stomp && !S.pound) {
        S.vy = K.bounce;
        S.rising = true;
        S.air2 = false;
        S.buf = 0;
      }
      return false;
    }
    if (S.inv) return false;
    if (S.ward) {
      guard(S);
      S.inv = K.inv / 2;
      repel(S, f, "ward");
      return false;
    }
    ev(S, "hit", { x: (S.x + f.x) / 2, y: S.y + 0.8 });
    repel(S, f, "hit");
    lose(S, false, Math.sign(S.x - f.x) || -S.face);
    return true;
  }
  // はね返すと、来た道をもどって、そのぶんおくれる
  function repel(S, f, by) {
    if (f.knock > 0) return;
    f.knock = frames(S, K.mimicBack);
    ev(S, "repel", { i: f.i, x: f.x, y: f.y + 0.7, by });
  }
  // ホワイトの守りを1つ使う
  function guard(S) {
    S.ward--;
    ev(S, "guard", { x: S.x, y: S.y, left: S.ward });
  }
  // 最後に立っていた、たしかな地面へもどす
  function back(S) {
    Object.assign(S, { x: S.safe.x, y: S.safe.y, vx: 0, vy: 0, ground: true, freeze: 26, inv: K.inv, pound: 0, lag: 0, plant: 0, look: 0 });
    S.combo = S.rest = 0;
    S.boing = S.starry = false;
    S.hand = null;
    if (S.hunt && !S.hunt.over) S.hunt = { ...S.hunt, x: Math.min(S.hunt.x, S.x - K.huntGap) }; // もどった所が、波の中にならないように
  }
  // はずかしがりのおばけ。先頭の子がうしろを向いて2秒たつと、出てきてひもをひく
  function help(S) {
    if (S.phase !== "play") return;
    S.helps.forEach((h, i) => {
      if (h.by === "press") return press(S, h, i);
      if (h.by === "pad") return sluice(S, h, i);
      if (h.open) {
        h.open++;
        return;
      }
      if (h.self || away(S, "yellow")) {
        h.t = 0;
        return; // ひもをひくおばけがいない。イエローの手がとどくのを待つ
      }
      const d = h.x - S.x,
        near = Math.abs(d) < (h.bridge ? K.shyFar : K.shyNear) + (h.t ? K.shyMore : 0) && Math.abs(h.y - S.y) < 8,
        seen = S.face === Math.sign(d);
      if (h.t >= K.shy || (near && !seen)) {
        if (++h.t === K.shy) ev(S, "peek", { i, x: h.x, y: h.y });
        if (h.t >= K.shy + K.shyPull) {
          h.open = 1;
          ev(S, "open", { i, x: h.sx, y: h.y, bridge: h.bridge });
        }
      } else h.t = 0; // 見られたら、はじめから数えなおし
    });
  }
  // 床のボタン。先頭の子か、こだまがのっている間と、そのすこしあとまで、とびらや橋が動いている(ほかのしかけと同じで、行列の子は、さわらない)。
  // 先頭の子が、いちど通りはじめたら、もう、もとにはもどらない(はさまれたり、閉じこめられたりしないように)
  function press(S, h, i) {
    const q = h.plate,
      on = (p, g) => g && Math.abs(p.y - q.y) < 0.05 && p.x > q.x - 0.3 && p.x < q.x + q.w + 0.3,
      by = on(S, S.ground) ? "lead" : S.echo && on(S.echo, S.echo.g) ? "echo" : null;
    if (by && !h.who) ev(S, "press", { i, x: q.x + q.w / 2, y: q.y, by });
    h.who = by; // いま、だれがのっているか
    h.hold = by ? K.latch : Math.max(0, h.hold - 1);
    swing(S, h, i, h.hold > 0);
  }
  // on の間だけ、あいているとびらや橋
  function swing(S, h, i, on) {
    if (h.open) {
      const at = d => S.x > h.a - d && S.x < h.b + d && S.y > h.c - 0.5 && S.y < h.d + 1;
      if (at(0)) h.kept = true;
      if (on || h.kept || at(K.hw + 0.1)) h.open++;
      else {
        h.open = 0;
        ev(S, "shut", { i, x: (h.a + h.b) / 2, y: h.c, bridge: h.bridge });
      }
    } else if (on) {
      h.open = 1;
      ev(S, "slide", { i, x: (h.a + h.b) / 2, y: h.c, bridge: h.bridge });
    }
  }
  // ---- 左右の鈴。2つがいっしょに鳴ると、とびらや橋が動く。鳴らせるのは、先頭の子と、こだま ----
  function twin(S) {
    const rings = (q, p) => p && Math.abs(q.x - p.x) < 0.9 && q.y + 0.6 > p.y - 0.2 && q.y + 0.6 < p.y + K.h + 0.3;
    for (const q of S.twins) {
      if (S.helps[q.i].open) continue;
      const by = rings(q, S) ? "lead" : rings(q, S.echo) ? "echo" : null;
      if (by && !q.on) ev(S, "twin", { i: q.i, side: q.k, x: q.x, y: q.y, by });
      q.on = by ? K.twin : Math.max(0, q.on - 1);
      q.by = by;
    }
    S.helps.forEach((h, i) => {
      if (h.by !== "twin" || h.open || S.twins.some(q => q.i === i && !q.on)) return;
      h.open = 1;
      ev(S, "open", { i, x: h.x, y: h.y, bridge: h.bridge });
    });
  }
  // ---- こだま。先頭の子の動きと技を、4拍おくれて、もう一度くり返す ----
  const frames = (S, beats) => Math.round((beats * 3600) / S.L.stage.bpm), // 何コマ分か
    // こだまがくり返す技と、音や絵だけをくり返すこと
    ACTS = new Set("jump star land trade plant look reach flap miss kindle scowl hover thud spring dash".split(" "));
  // 先頭の子の、この1コマの様子を書きとめる。evs は、このコマで起きたこと
  function remember(S, evs) {
    if (S.phase !== "play") return;
    const acts = evs.filter(e => ACTS.has(e.k));
    S.past.push({
      id: S.order[0],
      x: S.x,
      y: S.y,
      f: S.face,
      g: S.ground,
      firm: S.ground && !S.perch,
      v: Math.abs(S.vx),
      vy: S.vy,
      rush: rush(S),
      acts: acts.length ? acts : null,
    });
    if (S.past.length > K.memory) S.past.shift();
  }
  function echo(S) {
    S.ice.forEach((t, i) => {
      if (t > 0 && --S.thaw[i] <= 0) {
        S.ice[i] = 0;
        ev(S, "heal", { i });
      }
    });
    if (S.phase === "over") S.past = [];
    // ゴールしたあとも、残りの道を歩いて、追いついてくる
    const q = S.past[S.past.length - frames(S, K.late) + (S.phase === "goal" ? S.goalT : 0)];
    if (!q) {
      S.echo = null;
      return;
    }
    // のれるのは、いまもある床の上に、こだまが立っているときだけ
    const floor = d => {
      const t = type(S, Math.floor(q.x + d), Math.round(q.y) - 1);
      return solid(t) || oneway(t);
    };
    S.echo = { ...q, firm: q.firm && (floor(0) || floor(K.hw - 0.01) || floor(0.01 - K.hw)) };
    if (S.phase !== "play") return;
    if (q.rush)
      for (const f of S.foes)
        if (loose(f) && Math.abs(f.x - q.x) < 0.8 && f.y < q.y + K.h && f.y + 0.8 > q.y) (f.type === "M" ? repel : kill)(S, f, "dash");
    for (const e of q.acts || []) repeat(S, q, e);
  }
  function repeat(S, q, e) {
    ev(S, "again", { e, id: q.id, x: e.x ?? q.x, y: e.y ?? q.y });
    if (e.k === "thud") stamp(S, e.x, e.y, "echo");
    else if (e.k === "plant") e.to !== null && drop(S, e.x, e.y, true);
    else if (e.k === "kindle") S.ward = Math.min(K.wards, S.ward + 1);
    else if (e.k === "scowl") petrify(S, e.x, e.y, e.r);
    else if (e.k === "reach" && !S.hand2) {
      const p = { x: q.x, y: q.y, face: q.f };
      S.hand2 = { x: q.x, y: q.y + 0.8, to: seek(S, p) || { k: "none", x: q.x + q.f * 5, y: q.y + 0.7 }, back: false, bring: null };
    }
  }
  // まねする雑音。前を通ると、氷から出てきて、先頭の子の通った道を、8拍おくれでなぞる。
  // late は、いま何コマ前の所にいるか。道の上で止まっている間は、1コマに1つずつふえる
  function mimic(S, f) {
    if (S.phase !== "play") return;
    const full = frames(S, K.mimic),
      T = S.past;
    if (!f.on) {
      if (S.x < f.x0 || S.x > f.x0 + 5 || Math.abs(S.y - f.y0) > 6 || !T.length) return;
      f.on = 1;
      ev(S, "hatch", { i: f.i, x: f.x, y: f.y });
    }
    f.on++;
    if (f.stone > 0 && --f.stone === 0) ev(S, "melt", { x: f.x, y: f.y });
    if (f.calm > 0) f.calm--;
    if (f.knock > 0) {
      f.knock -= 4;
      f.late += 5;
    } else if (f.late < full || f.stone || f.calm) f.late++;
    else if (f.late > full && S.t % 4 === 0) f.late--; // おくれた分を、少しずつ取りもどす
    f.late = Math.min(f.late, T.length, K.memory - 10);
    const q = T[T.length - f.late],
      u = f.on < full ? Math.max(0, (f.late - full + 30) / 30) : 1; // 氷から出て、通り道へ
    f.x = f.x0 + (q.x - f.x0) * u;
    f.y = f.y0 + (q.y - f.y0) * u;
    f.face = q.f;
  }
  // ピンク: 王家の目。いつもは5マス先まで、見わたすと10マス先まで見える
  function sight(S) {
    if (S.order[0] !== "pink" || S.mute) return;
    const R = K.sight + (K.look - K.sight) * (S.look / K.lookTime),
      near = (x, y) => Math.hypot(x - S.x, y - S.y - 0.5) < R;
    if (S.look && ++S.look > K.lookTime) S.look = 0;
    for (const h of S.L.hidden)
      if (Math.abs(h.x - S.x) < R + 1 && !S.found.has(h.k) && near(h.x + 0.5, h.y + 0.5)) {
        S.found.add(h.k);
        ev(S, "found", { x: h.x + 0.5, y: h.y + 1, at: h.k });
      }
    S.treasures.forEach((q, i) => {
      if (!q.seen && near(q.x, q.y + 0.5)) {
        q.seen = true;
        ev(S, "glint", { i, x: q.x, y: q.y + 0.5 });
      }
    });
  }
  // フクロウは耳がいい。まだ見つけていない宝の近くを通ると、鳴いて知らせる
  function listen(S) {
    if (away(S, "navy")) return;
    for (const o of S.owls) {
      if (o.t > 0) o.t--;
      const q = S.treasures[o.q];
      if (o.t || !q || q.seen || Math.hypot(q.x - S.x, q.y - S.y) > K.hear) continue;
      o.t = 240;
      ev(S, "hoot", { x: o.x, y: o.y, i: o.q });
    }
  }
  // 先頭の子がはぐれる
  function lose(S, fell, push = 0) {
    if (S.crew.length === 1) return slip(S, fell, push);
    const before = where(S),
      id = S.order.shift(),
      c = S.ch[id];
    S.lost++;
    S.dash = S.dashT = 0;
    S.pound = 0;
    S.lag = S.plant = S.look = S.combo = S.rest = 0;
    S.boing = S.starry = false;
    S.hand = null;
    if (id === "red") c.charge = Math.max(c.charge, 0.5);
    c.might = c.wait = 0;
    c.state = "bubble";
    c.t = 0;
    c.ox = c.oy = 0;
    c.vx = push * 5;
    c.vy = 7;
    if (fell) {
      back(S);
      c.x = S.x - S.face * 1.5;
      c.y = S.y + 1;
      c.vx = -S.face * 2;
    } else {
      c.x = S.x;
      c.y = S.y;
      S.vy = 7.5;
      S.vx = push * 4.5;
      S.ground = false;
      S.coy = 0;
      S.rising = false;
    }
    ev(S, "lost", { id, part: c.part, x: c.x, y: c.y, left: S.order.length });
    if (!S.order.length) {
      S.phase = "over";
      ev(S, "over", {});
      return;
    }
    S.inv = K.inv;
    if (fell) lineUp(S);
    keep(S, before);
  }
  // 音のない城で、1人だけのときは、はぐれない。落ちたら、もとの足場にもどり、ぶつかったら、はね返されるだけ
  function slip(S, fell, push) {
    S.slips++;
    S.dash = S.dashT = S.pound = S.lag = S.plant = S.look = S.combo = S.rest = 0;
    if (fell) back(S);
    else Object.assign(S, { vy: 7.5, vx: push * 4.5, ground: false, coy: 0, rising: false });
    S.inv = K.inv;
    ev(S, "slip", { id: S.order[0], x: S.x, y: S.y, fell: !!fell });
    if (fell) lineUp(S);
  }
  function join(S, c) {
    const from = { x: c.x, y: c.y };
    c.state = "line";
    S.order.push(c.id);
    c.ox = c.oy = 0;
    const i = S.order.length - 1;
    if (S.friends.length) S.slot.splice(i, 0, S.slot[i - 1] ?? S.base); // 途中で加わった子は、そのまま動かず、間があくのを待つ
    S.slot[i] = Math.min(S.slot[i] || 0, S.slot[i - 1] ?? Infinity);
    if (S.slot[i] < S.base) S.slot[i] = S.base;
    const p = place(S, i);
    c.ox = from.x - p.x;
    c.oy = level(S, from.y, p.y) - p.y;
  }
  function bubbles(S) {
    for (const c of Object.values(S.ch)) {
      if (c.state !== "bubble") continue;
      c.t++;
      if (S.hand?.bring === c.id || S.hand2?.bring === c.id) continue; // イエローの手に引かれている
      const s = c.t * F,
        R = 3.7 - 2.4 * Math.max(0, Math.min(1, (s - 2) / 9)),
        a = s + c.p,
        tx = S.x + Math.cos(a) * R,
        ty = S.y + 1.7 - Math.max(0, Math.min(1, (s - 7) / 6)) * 1.1 + Math.sin(a * 1.3) * R * 0.4;
      if (s < 0.5) {
        c.x += c.vx * F;
        c.y += c.vy * F;
        c.vy -= 9 * F;
        c.vx *= 0.97;
      } else {
        const dx = tx - c.x,
          dy = ty - c.y,
          d = Math.hypot(dx, dy) || 1,
          v = Math.min(d * 2.2, d > 9 ? 14 : K.bubble);
        c.vx += (S.vx * K.bubbleTow * Math.min(1, (s - 0.5) / 3) - c.vx) * 0.1;
        c.x += ((dx / d) * v + c.vx) * F;
        c.y += (dy / d) * v * F;
      }
      if (s > 0.8 && S.phase === "play" && Math.hypot(c.x - S.x, c.y + 0.7 - (S.y + 0.8)) < K.bubbleHit) {
        join(S, c);
        ev(S, "back", { id: c.id, part: c.part, x: c.x, y: c.y });
      }
    }
  }
  function gem(S, q) {
    q.off = 1;
    S.n++;
    ev(S, "gem", { x: q.x, y: q.y + 0.5 });
  }
  function treasure(S, i) {
    const q = S.treasures[i];
    if (q.got) return;
    q.got = true;
    S.rare++;
    S.n += K.treasure;
    ev(S, "treasure", { i, x: q.x, y: q.y + 0.5 });
  }
  function pickups(S) {
    const at = q => Math.abs(q.x - S.x) < 0.8 && q.y + 0.5 > S.y - 0.2 && q.y + 0.5 < S.y + K.h + 0.3;
    for (const q of S.gems) if (!q.off && at(q)) gem(S, q);
    S.treasures.forEach((q, i) => q.seen && !q.got && at(q) && treasure(S, i));
    for (const q of S.wards)
      if (!q.off && S.ward < K.wards && at(q)) {
        q.off = true;
        S.ward++;
        ev(S, "ward", { x: q.x, y: q.y + 0.5, n: S.ward });
      }
    S.L.bells.forEach((b, i) => {
      if (Math.abs(b.x - S.x) > 1.0 || Math.abs(level(S, b.y, S.y) - S.y) > 2.5) return; // 水面のむこうの鐘も、鳴る
      const gone = Object.values(S.ch).filter(c => c.state === "bubble"),
        chased = S.foes.filter(f => f.type === "M" && loose(f));
      if (S.cp >= i && !chased.length && (!gone.length || S.bellT)) return;
      S.cp = Math.max(S.cp, i);
      S.bellT = 180;
      // まねする雑音は、先の鐘を鳴らすと消える。前の鐘にもどって鳴らすと、氷にもどる
      for (const f of chased) b.x > f.x0 ? kill(S, f, "bell") : Object.assign(f, HIDE, { x: f.x0, y: f.y0, stone: 0, calm: 0 });
      for (const c of gone) {
        join(S, c);
        ev(S, "back", { id: c.id, part: c.part, x: c.x, y: c.y, bell: true });
      }
      for (const c of everyone(S)) {
        c.star = true;
        if (c.id !== S.order[0]) c.charge = 1;
      }
      ev(S, "bell", { i, x: b.x, y: b.y });
    });
    // スポットライトか、鳴らしたことのある鐘のそばに立つと、シルバーはまた光る
    const sv = S.ch.silver;
    for (const l of [...S.L.lights, ...S.dims.filter(q => q.on), ...S.L.bells.slice(0, S.cp + 1)])
      if (sv && !sv.star && sv.state === "line" && S.ground && Math.abs(l.x - S.x) < 1.2 && Math.abs(l.y - S.y) < 1.5) {
        sv.star = true;
        ev(S, "spot", { x: l.x, y: l.y });
      }
    for (const m of S.meets) if (!m.got && S.x > m.x - 1.8) meet(S, m); // 上を飛びこしても、ちゃんと追いかけてくる
    S.sign = null;
    for (const s of S.L.signs) if (Math.abs(s.x - S.x) < 3.4 && Math.abs(s.y - S.y) < 4) S.sign = s.id;
  }
  // ---- 行列: 先頭の通った道を、うしろの子がなぞる ----
  function trail(S) {
    const T = S.trail,
      p = T[T.length - 1],
      d = Math.hypot(S.x - p.x, S.y - level(S, p.y, S.y));
    if (d < 0.004 && p.g === S.ground) return;
    T.push({ x: S.x, y: S.y, g: S.ground, f: S.face, s: p.s + d });
    if (T.length > 1500) {
      T.splice(0, 500);
      S.base += 500;
    }
  }
  function follow(S) {
    const T = S.trail,
      end = S.base + T.length - 1,
      now = T[T.length - 1].s,
      all = line(S),
      gap = all.length > 4 ? K.gapMore : K.gap;
    for (let i = 1; i < all.length; i++) {
      let k = Math.max(S.base, Math.min(end, S.slot[i] || 0));
      const want = now - i * gap,
        behind = want - T[k - S.base].s;
      let n = behind > 3 ? 4 : behind > 1.2 ? 2 : 1;
      while (n-- > 0 && k < end && (T[k - S.base].s < want || !T[k - S.base].g)) k++;
      S.slot[i] = k;
    }
    all.forEach((id, i) => {
      const c = child(S, id),
        p = place(S, i),
        nx = p.x,
        ny = p.y;
      c.ox *= 0.82;
      c.oy *= 0.82;
      if (Math.abs(c.ox) < 0.002) c.ox = 0;
      if (Math.abs(c.oy) < 0.002) c.oy = 0;
      const px = c.x;
      c.x = nx + c.ox;
      c.y = ny + c.oy;
      c.g = p.g && !c.ox;
      c.face = p.f;
      c.sp += (Math.abs(c.x - px) * 60 - c.sp) * 0.3;
    });
  }
  const place = (S, i) => (i ? S.trail[Math.max(0, (S.slot[i] || 0) - S.base)] : { x: S.x, y: S.y, g: S.ground, f: S.face });
  const where = S => Object.fromEntries(line(S).map(id => [id, { x: child(S, id).x, y: child(S, id).y }]));
  function keep(S, before) {
    line(S).forEach((id, i) => {
      const p = place(S, i),
        b = before[id],
        c = child(S, id);
      if (!b) return;
      c.ox = b.x - p.x;
      c.oy = level(S, b.y, p.y) - p.y;
    });
  }

  // 鐘からやり直す。4人とも戻る。途中で加わった子は、そのままついてくる
  function retry(S) {
    const b = S.cp >= 0 ? S.L.bells[S.cp] : S.L.start;
    Object.assign(S, {
      phase: "play",
      x: b.x,
      y: b.y,
      vx: 0,
      vy: 0,
      face: 1,
      ground: true,
      inv: 60,
      dash: 0,
      dashT: 0,
      pound: 0,
      lag: 0,
      plant: 0,
      look: 0,
      ride: 0,
      leaf: 0,
      swirl: false,
      hand: null,
      hand2: null,
      past: [],
      echo: null,
      perch: false,
      aim: null,
      from: b.y,
      rest: 0,
      combo: 0,
      boing: false,
      starry: false,
      later: false,
      ward: 0,
      kindle: 0,
      scowl: 0,
      gust: 0,
      swept: 0,
      hunt: S.hunt?.over ? S.hunt : null,
      flowers: [],
      freeze: 20,
      safe: { x: b.x, y: b.y },
      order: S.team.slice(),
    });
    for (const c of Object.values(S.ch)) c.state = "line";
    for (const c of everyone(S)) {
      c.ox = c.oy = 0;
      c.star = true;
      c.charge = 1;
      c.might = c.wait = 0;
    }
    for (const q of S.chimes) if (!S.helps[q.i].open) q.on = 0;
    for (const q of S.calls) Object.assign(q, { n: 0, shown: 0, at: null, cols: strands(q, q.row) });
    for (const f of S.foes)
      if (f.x0 > b.x - 2)
        Object.assign(f, {
          dead: false,
          awake: false,
          calm: 0,
          stone: 0,
          gone: 0,
          leaf: 0,
          sunk: 0,
          x: f.x0,
          y: f.y0,
          vx: f.type === "w" ? -1.4 : 0,
          b: null,
          to: f.x0,
          dir: -1,
          ...(f.type === "M" ? HIDE : {}),
        });
    for (const q of S.twins) q.on = 0;
    for (const q of S.pads) Object.assign(q, { side: 0, p: 0, hold: 0, on: false, big: false, h: q.rest.slice(), h0: q.rest.slice() });
    for (const h of S.helps) if (held(h) && !h.kept) Object.assign(h, { open: 0, hold: 0, who: null });
    S.ice = S.ice.map(t => Math.min(t, 0)); // ひびだけなら、もとどおり
    for (const q of S.wards) if (q.x > b.x - 2) q.off = false;
    S.crumble.clear();
    for (const q of S.calls) if (q.tide) q.wave = null;
    lineUp(S);
    follow(S);
    if (S.crew.length) {
      S.room = roomAt(S, S.x);
      regroup(S);
    }
    ev(S, "retry", {});
  }
  // ゴール: 助けた2人をまん中に、舞台に並ぶ。途中で加わった子は、うしろのひな壇に並ぶ
  const RISER = 1.36, // ひな壇の高さ
    BACK = ["white", "red", "pink", "green", "yellow", "silver", "blue", "navy", "black", "brown"]; // うしろの列の並び
  function goal(S) {
    S.goalT++;
    const G = S.L.goal,
      walk = t => Math.min(1, (S.goalT - (t || 0)) / 70),
      X = S.guests.length ? [-3, 3, -5, 5] : [-1.1, 1.1, -3.3, 3.3],
      up = BACK.filter(id => S.friends.includes(id));
    S.front += (S.L.w + 30 - S.front) * 0.02 * walk();
    line(S).forEach((id, i) => {
      const c = child(S, id),
        a = S.goalFrom[id],
        k = walk(a.t),
        e = k * k * (3 - 2 * k),
        b = up.indexOf(id),
        tx = G.x + (b < 0 ? X[i] : (b - (up.length - 1) / 2) * 2.2),
        ty = G.y + (b < 0 ? 0 : RISER);
      c.x = a.x + (tx - a.x) * e;
      c.y = a.y + (ty - a.y) * e + Math.abs(Math.sin(k * Math.PI * 3)) * 0.7 * (1 - k);
      c.g = k >= 1;
      c.face = k < 1 ? Math.sign(tx - a.x) || 1 : 0;
      c.sp = k < 1 ? 5 : 0;
    });
    for (const c of Object.values(S.ch))
      if (c.state === "bubble") {
        c.t++;
        if (S.goalT === K.goalBack) {
          S.goalFrom[c.id] = { x: c.x, y: c.y, t: S.goalT };
          c.state = "line";
          S.order.push(c.id);
          ev(S, "back", { id: c.id, part: c.part, x: c.x, y: c.y });
          continue;
        }
        const a = c.t * F * 0.8 + c.p;
        c.x += (G.x + Math.cos(a) * 5 - c.x) * 0.02;
        c.y += (G.y + 3.4 + Math.sin(a * 1.4) * 0.6 - c.y) * 0.02;
      }
  }
  const api = {
    create,
    step,
    retry,
    guestsOf,
    seatsOf,
    choirOf,
    sow,
    K,
    DASH,
    CAST,
    TEAM,
    RISER,
    SIZE,
    type,
    solid,
    oneway,
    lead,
    line,
    child,
    nextOf,
    away,
    full,
    under,
    ticking,
    count,
    letter,
    onStep,
    mine,
    again,
    blowing,
    glareOf,
    offBeat,
    glared,
    frames,
    loose,
    held,
    real,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else g.SIM = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
