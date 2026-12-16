(function (global) {
  "use strict";

  const ns = global.__MusicBox || (global.__MusicBox = {});

  const KEYS = {
    STORE: "gh-music-box-settings-v2",
    CACHE: "gh-music-box-cache-v2",
    VIEW: "gh-view-v2",
    LYRICS_OPEN: "gh-lyrics-open",
    LYRICS_TRANS: "gh-lyrics-trans",
    LIVE_LYRICS: "gh-lyrics-live-v1",
    VINYL_FX: "gh-vinyl-fx",
    SYNTH_FX: "gh-synth-fx",
    RADIO_FX: "gh-radio-fx",
    SHUFFLE: "gh-shuffle",
    REPEAT: "gh-repeat",
    VOLUME: "gh-volume",
    FAVORITES: "gh-favorites-v1",
    RECENT: "gh-recent-v1",
    RESUME: "gh-resume-v1",
    EQ: "gh-eq-v1",
    FX_MIX: "gh-fx-mix-v1",
    RADIO_TUNING: "gh-radio-tuning-v1",
    AMBIENT: "gh-ambient-v1",
    SPEED: "gh-speed-v1",
    CROSSFADE: "gh-crossfade-v1",
    SPECTRUM: "gh-spectrum-v1",
    LOUDNESS: "gh-loudness-norm-v1",
    THEME: "gh-theme-mode-v1",
    FESTIVE_FX: "gh-festive-fx-v1",
  };

  const COLLECTION_FAVORITES = "__favorites__";
  const COLLECTION_RECENT = "__recent__";
  const COLLECTION_ALBUM_PREFIX = "__album__:";
  const COLLECTION_TFR_PREFIX = "__tfr__:";
  const COLLECTION_CHRISTMAS_PREFIX = "__xmas__:";

  const LAUFEY_ALBUMS = [
    {
      id: "A Matter of Time: The Final Hour",
      year: "2026",
      zh: "第三张录音室专辑 · 终章豪华版",
      seal: "#3c5b7c",
      desc: "2026 年格莱美获奖专辑《A Matter of Time》豪华终章版，收录全部 19 首正辑与新增曲目。",
      aliases: ["a matter of time", "a matter of time: the final hour"],
    },
    {
      id: "A Night At The Symphony: Live at the Hollywood Bowl",
      year: "2024",
      zh: "洛杉矶爱乐乐团 · 好莱坞碗交响现场",
      seal: "#7c2d3e",
      desc: "携手洛杉矶爱乐乐团在好莱坞碗露天剧场录制的 15 首大型交响爵士现场。",
      aliases: ["a night at the symphony: live at the hollywood bowl", "a night at the symphony: hollywood bowl"],
    },
    {
      id: "Bewitched: The Goddess Edition",
      year: "2024",
      zh: "格莱美最佳传统流行专辑 · 女神豪华版",
      seal: "#5b3a6e",
      desc: "第 66 届格莱美获奖大碟《Bewitched》扩充女神版，收录《From The Start》《Goddess》等 18 首。",
      aliases: ["bewitched", "bewitched: the goddess edition"],
    },
    {
      id: "A Night At The Symphony",
      year: "2023",
      zh: "冰岛交响乐团 · 雷克雅未克音乐厅现场",
      seal: "#a84a5c",
      desc: "回到家乡雷克雅未克 Harpa 音乐厅，与冰岛交响乐团联袂演绎的 14 首典藏现场。",
      aliases: ["a night at the symphony"],
    },
    {
      id: "A Very Laufey Holiday",
      year: "2022–2025",
      zh: "圣诞冬日炉火爵士特辑",
      seal: "#9c2b2b",
      desc: "融合经典圣诞金曲与诺拉·琼斯、dodie 合唱冬日暖曲的节庆特别典藏。",
      aliases: ["a very laufey holiday", "christmas with you"],
    },
    {
      id: "Everything I Know About Love (Deluxe)",
      year: "2022",
      zh: "首张录音室专辑 · 豪华版",
      seal: "#b8763e",
      desc: "2022 年首张录音室大碟豪华版，完整收录《Valentine》《Falling Behind》等 16 首。",
      aliases: ["everything i know about love", "everything i know about love (deluxe)", "everything i know about love (deluxe edition)"],
    },
    {
      id: "The Reykjavík Sessions",
      year: "2022",
      zh: "冰岛家乡原声独奏现场 EP",
      seal: "#4a7378",
      desc: "在冰岛雷克雅未克一遍录制完成的 6 首原声木吉他与大提琴纯净现场。",
      aliases: ["the reykjavík sessions", "the reykjavik sessions"],
    },
    {
      id: "Typical of Me",
      year: "2021",
      zh: "首张个人出道 EP",
      seal: "#9c6d42",
      desc: "2021 年出道首张迷你专辑，奠定复古爵士与卧室民谣交织的个人美学。",
      aliases: ["typical of me", "typical of me ep"],
    },
    {
      id: "Laufey · Singles & Collaborations",
      year: "2021–2025",
      zh: "独立单曲、弦乐重制与跨界合作",
      seal: "#7a5c3a",
      desc: "未收入正辑的独立单曲、爱乐管弦合作曲与弦乐四重奏重制版本。",
      aliases: ["singles & collaborations", "laufey · singles & collaborations"],
    },
  ];

  const LAUFEY_ALBUM_META = new Map(LAUFEY_ALBUMS.map((a) => [a.id, a]));
  const LAUFEY_ALBUM_RANK = new Map(LAUFEY_ALBUMS.map((a, idx) => [a.id, idx]));
  const LAUFEY_ALBUM_ALIAS_MAP = new Map();
  LAUFEY_ALBUMS.forEach((a) => {
    LAUFEY_ALBUM_ALIAS_MAP.set(a.id.toLowerCase(), a.id);
    if (Array.isArray(a.aliases)) {
      a.aliases.forEach((al) => LAUFEY_ALBUM_ALIAS_MAP.set(String(al).toLowerCase(), a.id));
    }
  });

  function isLaufeyTrack(track) {
    if (!track || typeof track !== "object") return false;
    return /\blaufey\b/i.test(String(track.artist || ""));
  }

  function canonicalLaufeyAlbum(track) {
    if (!track) return "Laufey · Singles & Collaborations";
    const raw = String(track.album || "").trim();
    if (!raw || raw.toLowerCase() === "unknown album") return "Laufey · Singles & Collaborations";
    const mapped = LAUFEY_ALBUM_ALIAS_MAP.get(raw.toLowerCase());
    if (mapped) return mapped;
    return LAUFEY_ALBUM_META.has(raw) ? raw : "Laufey · Singles & Collaborations";
  }

  function laufeyAlbumRank(albumId) {
    return LAUFEY_ALBUM_RANK.has(albumId) ? LAUFEY_ALBUM_RANK.get(albumId) : 999;
  }

  const TFR_STATIONS = [
    {
      id: "TFR Official OST & Superevents",
      flag: "🎛️",
      zh: "官方原声带 · 超事件危机主题",
      seal: "#991b1b",
      desc: "Ayden George、Deadrin 与 Karl Casey 创作的模组定制原声与各国超事件主题配乐。",
      aliases: ["tfr official ost & superevents", "the fire rises (original soundtrack)", "the fire rises ost", "tfr ost", "tfr official ost"],
    },
    {
      id: "人民解放军现代军歌 · EADI",
      flag: "🇨🇳",
      zh: "东亚防务倡议 · 当代解放军战歌与进行曲",
      seal: "#de2910",
      desc: "《强军战歌》《钢铁洪流进行曲》《当那一天来临》等当代解放军高燃军歌，与「国歌军乐 · 中国」零重复双线联动。",
      aliases: ["pla modern anthems & eadi", "pla modern anthems", "人民解放军现代军歌 · eadi", "人民解放军现代军歌 · 东亚防务 (eadi)", "eadi"],
    },
    {
      id: 'Radio "Eastern Star"',
      flag: "🏮",
      zh: "东方之星电台 · 现代华语独立与摇滚",
      seal: "#b91c1c",
      desc: "跨越海峡与长城的现代华语独立乐队、后摇滚与时代金曲（含唐朝、刺猬、惘闻、蛙池等）。",
      aliases: ['radio "eastern star"', "radio eastern star", "eastern star", "东方之星"],
    },
    {
      id: "TFR USA · 联邦与内战电台",
      flag: "🦅",
      zh: "第二次美国内战 · 各派系战歌与进行曲",
      seal: "#1e3a8a",
      desc: "美国联邦军方进行曲、Lincoln 序曲与内战分裂派系主题曲，核心军歌同步充实「国歌军乐 · 美国」。",
      aliases: ["tfr usa · 联邦与内战电台", "tfr usa · 联邦与内战各派", "usa factions & civil war", "tfr usa", "american civil war"],
    },
    {
      id: 'Radio "Vesna"',
      flag: "📻",
      zh: "俄罗斯之春 · 俄语流行与爱国新声",
      seal: "#be123c",
      desc: "横跨当代的俄语流行与爱国金曲（t.A.T.u.、Lyube、Oleg Gazmanov、Gluk'Oza、SHAMAN 等）。",
      aliases: ['radio "vesna"', "radio vesna", "vesna", "俄罗斯之春"],
    },
    {
      id: 'Radio "Deti Dekabrya"',
      flag: "🎸",
      zh: "十二月之子 · 俄语摇滚与当代军乐",
      seal: "#7f1d1d",
      desc: "苏联及俄罗斯地下摇滚传奇（Kino、DDT、Bi-2 等）联袂俄军红旗歌舞团与现代进行曲。",
      aliases: ['radio "deti dekabrya"', "radio deti dekabrya", "deti dekabrya", "十二月之子"],
    },
    {
      id: 'Radio "Majestic Europe"',
      flag: "🇪🇺",
      zh: "雄伟欧洲 · 德国军乐与欧陆风潮",
      seal: "#1d4ed8",
      desc: "德国联邦国防军/普鲁士行军进行曲联袂泛欧德语、法语、意语、波兰语摇滚与合成器流行金曲。",
      aliases: ['radio "majestic europe"', "radio majestic europe", "majestic europe", "雄伟欧洲"],
    },
    {
      id: 'Radio "KISS"',
      flag: "⚡",
      zh: "KISS 电台 · 叛逆金属与工业重摇滚",
      seal: "#4c1d95",
      desc: "重金属、硬核摇滚与另类工业战歌（Green Day、Rammstein、A Perfect Circle、Ministry 等）。",
      aliases: ['radio "kiss"', "radio kiss", "kiss"],
    },
    {
      id: 'Radio "Urban Currents"',
      flag: "🌆",
      zh: "都市浪潮 · 欧美独立电子与摩登流行",
      seal: "#0284c7",
      desc: "当代欧美独立舞曲、合成器流行与都市霓虹电音（MGMT、Justice、Yeah Yeah Yeahs、M83 等）。",
      aliases: ['radio "urban currents"', "radio urban currents", "urban currents", "都市浪潮"],
    },
    {
      id: 'Radio "Moshi Moshi Nippon"',
      flag: "⛩️",
      zh: "东瀛电台 · 日系摇滚与 PDTO",
      seal: "#b45309",
      desc: "日系摇滚、另类流行与太平洋防务主题（The Birthday、RADWIMPS、TMGE 等）。",
      aliases: ['radio "moshi moshi nippon"', "radio moshi moshi", "radio moshi moshi nippon", "moshi moshi", "moshi moshi nippon", "东瀛电台"],
    },
  ];

  const TFR_STATION_META = new Map(TFR_STATIONS.map((s) => [s.id, s]));
  const TFR_STATION_RANK = new Map(TFR_STATIONS.map((s, idx) => [s.id, idx]));
  const TFR_STATION_ALIAS_MAP = new Map();
  TFR_STATIONS.forEach((s) => {
    TFR_STATION_ALIAS_MAP.set(s.id.toLowerCase(), s.id);
    if (Array.isArray(s.aliases)) {
      s.aliases.forEach((al) => TFR_STATION_ALIAS_MAP.set(String(al).toLowerCase(), s.id));
    }
  });

  const TFR_CROSSOVER_TITLE_MAP = {
    "义勇军进行曲 (中华人民共和国国歌)": "人民解放军现代军歌 · EADI",
    "歌唱祖国": "人民解放军现代军歌 · EADI",
    "保卫黄河": "人民解放军现代军歌 · EADI",
    "游击队歌": "人民解放军现代军歌 · EADI",
    "我们走在大路上": "人民解放军现代军歌 · EADI",
    "我不能隨便說": 'Radio "Eastern Star"',
    "別去糟蹋": 'Radio "Eastern Star"',
    "找自己": 'Radio "Eastern Star"',
    "明天更漫長": 'Radio "Eastern Star"',
    "大風吹": 'Radio "Eastern Star"',
    "爛泥": 'Radio "Eastern Star"',
    "食人夢": 'Radio "Eastern Star"',
    "怒放的生命": 'Radio "Eastern Star"',
    "向陽花": 'Radio "Eastern Star"',
    "蓝莲花": 'Radio "Eastern Star"',
    "Han People": 'Radio "Eastern Star"',
    "Allowing Some Artists To Get Rich First (Yun Xu Bu Fen Yi Shu Jia Xian Fu Qi Lai)": 'Radio "Eastern Star"',
    "國際歌": 'Radio "Eastern Star"',
    "天堂": 'Radio "Eastern Star"',
    "火車駛向雲外，夢安魂於九霄": 'Radio "Eastern Star"',
    "說書人": 'Radio "Eastern Star"',
    "说书人": 'Radio "Eastern Star"',
    "新长征路上的摇滚": 'Radio "Eastern Star"',
    "大石碎胸口": 'Radio "Eastern Star"',
    "泥河": 'Radio "Eastern Star"',
    "嚎叫俱樂部 (Live版)": 'Radio "Eastern Star"',
    "迷航": 'Radio "Eastern Star"',
    "大地雷公": 'Radio "Eastern Star"',
    "花桥": 'Radio "Eastern Star"',
    "恶人先告状": 'Radio "Eastern Star"',
    "玛卡瑞纳": 'Radio "Eastern Star"',
    "最後一個海灘少年": 'Radio "Eastern Star"',
    "東莞（Dong Guan）": 'Radio "Eastern Star"',
    "大家免著驚": 'Radio "Eastern Star"',
    "河流": 'Radio "Eastern Star"',
    "抓狂": 'Radio "Eastern Star"',
    "漫步人生路": 'Radio "Eastern Star"',
    "你看到的我": 'Radio "Eastern Star"',
    "Call to Muster and Battle Cry of Freedom": "TFR USA · 联邦与内战电台",
    "The Star-Spangled Banner (星条旗之歌)": "TFR USA · 联邦与内战电台",
    "Battle Hymn of the Republic (共和国战歌)": "TFR USA · 联邦与内战电台",
    "The Caissons Go Rolling Along (战车向前进 - 陆军军歌)": "TFR USA · 联邦与内战电台",
    "The Marines' Hymn (海军陆战队赞歌)": "TFR USA · 联邦与内战电台",
    "State Anthem of the Soviet Union (牢不可破的联盟)": 'Radio "Deti Dekabrya"',
    "The Sacred War (神圣的战争 / Священная война)": 'Radio "Deti Dekabrya"',
    "Farewell of Slavianka (告别斯拉夫少女)": 'Radio "Deti Dekabrya"',
    "Polyushko-polye (草原啊草原 / Полюшко-поле)": 'Radio "Deti Dekabrya"',
    "Along the Vales and Hills (跨过高山，越过平原)": 'Radio "Deti Dekabrya"',
    "Katyusha (Катюша)": 'Radio "Deti Dekabrya"',
    "Preußens Gloria (普鲁士荣誉进行曲)": 'Radio "Majestic Europe"',
    "Das Lied der Deutschen (德意志之歌 - 德国国歌)": 'Radio "Majestic Europe"',
    "Erika (艾丽卡 - 德军行军歌)": 'Radio "Majestic Europe"',
    "Alte Kameraden (旧友进行曲)": 'Radio "Majestic Europe"',
    "Der Königgrätzer Marsch (柯尼希格雷茨进行曲)": 'Radio "Majestic Europe"',
    "Der Hohenfriedberger Marsch (霍亨弗里德贝格进行曲)": 'Radio "Majestic Europe"',
    "Yorckscher Marsch (约克进行曲)": 'Radio "Majestic Europe"',
    "Midnight City": 'Radio "Urban Currents"',
  };

  function inferTfrStation(track) {
    if (!track || typeof track !== "object") return "";
    if (track.tfrStation && TFR_STATION_META.has(track.tfrStation)) return track.tfrStation;
    const rawPath = String(track.path || track.url || "").replace(/\\/g, "/");
    const tfrPathMatch = rawPath.match(/(?:^|\/)TFR\/([^/?#]+)\//i);
    if (tfrPathMatch && tfrPathMatch[1]) {
      let folder = tfrPathMatch[1];
      if (folder.indexOf("%") !== -1) {
        try { folder = decodeURIComponent(folder); } catch (e) { /* ignore */ }
      }
      const mappedFolder = TFR_STATION_ALIAS_MAP.get(folder.trim().toLowerCase());
      if (mappedFolder) return mappedFolder;
    }
    const rawAlbum = String(track.album || "").trim();
    if (rawAlbum) {
      const mappedAlbum = TFR_STATION_ALIAS_MAP.get(rawAlbum.toLowerCase());
      if (mappedAlbum) return mappedAlbum;
    }
    const rawGenre = String(track.genre || "").trim();
    if (rawGenre.indexOf("TFR · ") === 0) {
      const gSub = rawGenre.slice(6).replace(/\s*\([^)]+\)\s*$/, "").trim().toLowerCase();
      for (let i = 0; i < TFR_STATIONS.length; i++) {
        if (TFR_STATIONS[i].id.toLowerCase().indexOf(gSub) !== -1 || TFR_STATIONS[i].zh.toLowerCase().indexOf(gSub) !== -1) {
          return TFR_STATIONS[i].id;
        }
      }
    }
    const rawTitle = String(track.title || "").trim();
    if (rawTitle && TFR_CROSSOVER_TITLE_MAP[rawTitle]) return TFR_CROSSOVER_TITLE_MAP[rawTitle];
    return "";
  }

  function tfrStationRank(stationId) {
    return TFR_STATION_RANK.has(stationId) ? TFR_STATION_RANK.get(stationId) : 999;
  }

  const CHRISTMAS_ALBUMS = [
    {
      id: "炉火经典 · 黄金爵士圣诞",
      flag: "🕯️",
      year: "1942–1965",
      zh: "黑胶年代圣诞爵士与炉火金曲",
      seal: "#9c2b2b",
      desc: "Bing Crosby、Nat King Cole、Dean Martin、Frank Sinatra、Brenda Lee 等黄金岁月原唱黑胶立体声圣诞经典。",
      aliases: [
        "01 - fireside vintage jazz",
        "fireside vintage jazz",
        "fireside classics · vintage jazz & crooners",
        "炉火经典 · 黄金爵士圣诞",
      ],
    },
    {
      id: "现代流行 · 霓虹冬夜与欢庆",
      flag: "🔔",
      year: "1971–2019",
      zh: "现代圣诞流行经典与冬日暖曲",
      seal: "#166534",
      desc: "Wham!《Last Christmas》、Mariah Carey、Michael Bublé、Kelly Clarkson、Coldplay 等高传唱度现代英文圣诞金曲。",
      aliases: [
        "02 - modern holiday pop",
        "modern holiday pop",
        "modern holiday · pop & winter classics",
        "现代流行 · 霓虹冬夜与欢庆",
      ],
    },
    {
      id: "冬日古典管弦与银幕暖曲",
      flag: "🎻",
      year: "1892–2025",
      zh: "胡桃夹子交响 · 圣咏合唱 · 圣诞特辑双链",
      seal: "#7c2d3e",
      desc: "柴可夫斯基《胡桃夹子》、国王学院圣诗《平安夜》、《小鬼当家》原声，并零重复双链《A Very Laufey Holiday》及站内银幕名曲。",
      aliases: [
        "03 - winter symphony & screen",
        "winter symphony & screen",
        "winter symphony, carols & screen classics",
        "冬日古典管弦与银幕暖曲",
      ],
    },
  ];

  const CHRISTMAS_ALBUM_META = new Map(CHRISTMAS_ALBUMS.map((a) => [a.id, a]));
  const CHRISTMAS_ALBUM_RANK = new Map(CHRISTMAS_ALBUMS.map((a, idx) => [a.id, idx]));
  const CHRISTMAS_ALBUM_ALIAS_MAP = new Map();
  CHRISTMAS_ALBUMS.forEach((a) => {
    CHRISTMAS_ALBUM_ALIAS_MAP.set(a.id.toLowerCase(), a.id);
    if (Array.isArray(a.aliases)) {
      a.aliases.forEach((al) => CHRISTMAS_ALBUM_ALIAS_MAP.set(String(al).toLowerCase(), a.id));
    }
  });

  const CHRISTMAS_CROSSOVER_TITLE_MAP = {
    "Merry Christmas Mr. Lawrence (圣诞快乐，劳伦斯先生)": "冬日古典管弦与银幕暖曲",
  };

  /**
   * 识别曲目所属「圣诞专区」主题唱片卡，支持目录路径识别与既有站内圣诞专辑零重复双链。
   */
  function inferChristmasAlbum(track) {
    if (!track || typeof track !== "object") return "";
    if (track.christmasAlbum && CHRISTMAS_ALBUM_META.has(track.christmasAlbum)) {
      return track.christmasAlbum;
    }
    const rawPath = String(track.path || track.url || "").replace(/\\/g, "/");
    const xmasMatch = rawPath.match(/(?:^|\/)Christmas\/([^/?#]+)\//i);
    if (xmasMatch && xmasMatch[1]) {
      let folder = xmasMatch[1];
      if (folder.indexOf("%") !== -1) {
        try { folder = decodeURIComponent(folder); } catch (e) { /* ignore */ }
      }
      const mapped = CHRISTMAS_ALBUM_ALIAS_MAP.get(folder.trim().toLowerCase());
      if (mapped) return mapped;
    }
    if (isLaufeyTrack(track) && canonicalLaufeyAlbum(track) === "A Very Laufey Holiday") {
      return "冬日古典管弦与银幕暖曲";
    }
    const rawAlbum = String(track.album || "").trim().toLowerCase();
    if (rawAlbum && CHRISTMAS_ALBUM_ALIAS_MAP.has(rawAlbum)) {
      return CHRISTMAS_ALBUM_ALIAS_MAP.get(rawAlbum);
    }
    const rawTitle = String(track.title || "").trim();
    if (rawTitle && CHRISTMAS_CROSSOVER_TITLE_MAP[rawTitle]) {
      return CHRISTMAS_CROSSOVER_TITLE_MAP[rawTitle];
    }
    return "";
  }

  function christmasAlbumRank(albumId) {
    return CHRISTMAS_ALBUM_RANK.has(albumId) ? CHRISTMAS_ALBUM_RANK.get(albumId) : 999;
  }

  const AUDIO_EXTS = ["mp3", "m4a", "aac", "ogg", "oga", "opus", "wav", "flac", "webm"];
  const IMAGE_EXTS = ["jpg", "jpeg", "png", "webp", "gif"];
  const COVER_NAMES = ["cover", "folder", "album", "albumart", "artwork", "front", "poster"];

  // 连续多少首播放失败后停止自动跳歌(防止断网时无限跳歌)
  const MAX_ERROR_STREAK = 3;

  // 十五大维多利亚风格唱片集与国歌军乐特辑定义(顺序即展示顺序)
  const GENRE_PRESETS = [
    {
      id: "黄金年代 · 爵士名伶",
      category: "salon",
      sub: "Billie Holiday · Ella · Chet Baker · Julie London",
      seal: "#c98236",
      desc: "1930–60 年代烟嗓名伶与摇摆黄金岁月，留声机最经典的温柔夜色。",
    },
    {
      id: "交响爵士 · 浪漫夜曲",
      category: "salon",
      sub: "Laufey & 冰岛交响乐团 · Anthony Lazaro",
      seal: "#b85668",
      desc: "古典管弦乐团与现代爵士女声的浪漫交织，宛如烛光音乐厅现场。",
    },
    {
      id: "蓝调之音 · 器乐爵士",
      category: "salon",
      sub: "Miles Davis · Coltrane · Ryo Fukui · Glenn Miller",
      seal: "#4d8a88",
      desc: "小号、萨克斯与钢琴三重奏的深夜即兴，兼具冷爵士与大乐队摇摆。",
    },
    {
      id: "灵魂低吟 · 节奏蓝调",
      category: "salon",
      sub: "Bill Withers · Etta James · Sam Cooke · 陶喆",
      seal: "#bc6039",
      desc: "深情滚烫的灵魂乐与节奏布鲁斯经典，直抵人心的律动与嘶吼。",
    },
    {
      id: "先锋浪潮 · 独立摇滚",
      category: "salon",
      sub: "万能青年旅店 · 草东 · 刺猬 · 惘闻 · 回春丹",
      seal: "#5d8b67",
      desc: "当代华语独立乐队、后摇器乐与合成器浪潮，锋利诗意的新声。",
    },
    {
      id: "赤焰岁月 · 华语摇滚",
      category: "salon",
      sub: "崔健 · 唐朝 · 窦唯 · 黑豹 · 二手玫瑰 · 罗大佑",
      seal: "#a8333a",
      desc: "华语摇滚开山火种与时代呐喊，粗粝炽热的经典现场记忆。",
    },
    {
      id: "街巷叙事 · 民谣流行",
      category: "salon",
      sub: "Вадим Казаченко · 暗杠 · 一杯陈豆浆 · 任浩铭",
      seal: "#b89a58",
      desc: "温润质朴的城市民谣与复古流行抒情金曲，适合静夜独酌的街巷故事。",
    },
    {
      id: "古典沙龙 · 剧场礼乐",
      category: "salon",
      sub: "Erik Satie · 肖邦/德彪西/贝多芬 · 卡鲁索/帕瓦罗蒂 · 红军合唱团",
      seal: "#88507c",
      desc: "大提琴钢琴室内乐、旧日俄式及阿根廷探戈、恢弘合唱与庄重礼乐，重现沙龙风华。",
    },
    {
      id: "国歌军乐 · 中国",
      category: "military",
      flag: "🇨🇳",
      sub: "义勇军进行曲 · 强军战歌 · 钢铁洪流进行曲 · 当那一天来临",
      seal: "#de2910",
      desc: "巍巍华夏，赤旗飘扬。庄严雄壮的国家颂歌、当代解放军强军战歌、钢铁洪流阅兵进行曲与革命合唱经典。",
    },
    {
      id: "国歌军乐 · 美国",
      category: "military",
      flag: "🇺🇸",
      sub: "星条旗之歌 · 星条旗永不落 · 共和国战歌 · 战车向前进",
      seal: "#1e3a8a",
      desc: "雄壮军乐铜管与合唱经典，苏萨经典进行曲与行进战歌，重现历史仪仗风采。",
    },
    {
      id: "国歌军乐 · 俄罗斯",
      category: "military",
      flag: "🇷🇺",
      sub: "牢不可破的联盟 · 神圣的战争 · 告别斯拉夫少女 · 草原啊草原",
      seal: "#991b1b",
      desc: "红旗歌舞团恢弘深沉的男声合唱，二战伟大战火记忆与铜管军礼典范。",
    },
    {
      id: "国歌军乐 · 法国",
      category: "military",
      flag: "🇫🇷",
      sub: "马赛曲 · 游击队之歌 · 洛林进行曲 · 桑布尔与默兹",
      seal: "#1d4ed8",
      desc: "法兰西大革命与反法西斯抵抗运动传世军歌，激昂号角与革命卫队合唱。",
    },
    {
      id: "国歌军乐 · 德国",
      category: "military",
      flag: "🇩🇪",
      sub: "德意志之歌 · 普鲁士荣誉 · 旧友进行曲 · 霍亨弗里德贝格",
      seal: "#4b5563",
      desc: "古典欧洲军乐体系代表作，海顿国歌旋律与严谨宏大的经典步骑兵仪仗军乐。",
    },
    {
      id: "国歌军乐 · 日本",
      category: "military",
      flag: "🇯🇵",
      sub: "君之代 · 军舰进行曲 · 敷岛舰进行曲 · 拔刀队",
      seal: "#b45309",
      desc: "明治与昭和初期黑胶唱片经典行进军乐与雅乐国歌，历史留声机原声重现。",
    },
    {
      id: "国歌军乐 · 英国",
      category: "military",
      flag: "🇬🇧",
      sub: "天佑吾王 · 耶路撒冷 · 我向祖国起誓 · 统治吧不列颠尼亚 · 勇敢的苏格兰",
      seal: "#1e3a8a",
      desc: "日不落帝国的国歌、海军战歌与近卫军进行曲，铜管号角与爱德华时代唱片的庄严回响。",
    },
    {
      id: "暗夜怪谈 · 模拟恐怖",
      category: "salon",
      flag: "📼",
      sub: "The Caretaker · Boards of Canada · 寂静岭 · Local 58 · 后室",
      seal: "#4c1d95",
      desc: "失真磁带、记忆衰退华尔兹、深夜电视劫持与阈限空间声景交织的模拟恐怖与幽灵舞厅特辑。",
    },
    {
      id: "世界民谣 · 万国乡音",
      category: "salon",
      flag: "🌍",
      sub: "中 · 英 · 苏格兰 · 爱尔兰 · 意 · 日 · 韩 · 法 · 德 · 墨 · 古 · 美",
      seal: "#047857",
      desc: "横跨亚欧与美洲十二国度流传至今的传统民间谣曲，原声吟唱里凝固的山川乡愁与时代记忆。",
    },
    {
      id: "流金热浪 · 时代新声",
      category: "salon",
      flag: "🔥",
      sub: "Die With A Smile · APT. · BIRDS OF A FEATHER · 跳楼机 · 暮色回响",
      seal: "#be123c",
      desc: "2024—2026 席卷全球榜单与短视频热浪的当代高传唱度金曲，汇集欧美冠军单曲与华语人气新作。",
    },
    {
      id: "光影留声 · 银幕经典",
      category: "salon",
      flag: "🎬",
      sub: "坂本龙一 · 久石让 · 莫里康内 · 教父 · 月亮河",
      seal: "#7c3aed",
      desc: "传世银幕配乐与经典电影主题曲，在胶片光影与弦乐钢琴间重温旧梦。",
    },
    {
      id: "霓虹夜航 · 都市律动",
      category: "salon",
      flag: "🌃",
      sub: "竹内玛莉亚 · 松原美纪 · 山下达郎 · HOME · M83",
      seal: "#0284c7",
      desc: "昭和复古 City Pop 与模拟合成器夜航经典，海风、霓虹与午夜调频电台的律动。",
    },
    {
      id: "拉丁微醺 · 波萨香颂",
      category: "salon",
      flag: "☕",
      sub: "伊帕内玛女孩 · 三月之水 · 玫瑰人生 · Chan Chan",
      seal: "#d97706",
      desc: "里约海滩微醺波萨诺瓦、古巴传统颂乐与巴黎左岸香颂，慵懒温暖的午后咖啡馆。",
    },
    {
      id: "冬日圣诞 · 节日特辑",
      category: "salon",
      flag: "🎄",
      sub: "Bing Crosby · Nat King Cole · Mariah Carey · Wham! · 胡桃夹子",
      seal: "#9c2b2b",
      desc: "精选纯粹欧美黄金爵士圣诞、现代冬日流行金曲与《胡桃夹子》西方古典管弦名段。",
    },
    {
      id: "TFR · 官方原声与超事件",
      category: "tfr",
      flag: "🎛️",
      sub: "Ayden George · Deadrin · Karl Casey · Superevents",
      seal: "#991b1b",
      desc: "HOI4 模组《The Fire Rises》官方原声带与各大阵营超事件主题配乐。",
    },
    {
      id: "TFR · 东方之星 (Eastern Star)",
      category: "tfr",
      flag: "🏮",
      sub: "现代华语独立摇滚与东亚电台",
      seal: "#b91c1c",
      desc: "TFR Radio Eastern Star 精选华语独立摇滚、后摇与时代曲目。",
    },
    {
      id: "TFR · 俄罗斯之春 (Vesna)",
      category: "tfr",
      flag: "📻",
      sub: "t.A.T.u. · Lyube · Gazmanov · SHAMAN",
      seal: "#be123c",
      desc: "TFR Radio Vesna 俄语流行与现代爱国经典电台。",
    },
    {
      id: "TFR · 十二月之子 (Deti Dekabrya)",
      category: "tfr",
      flag: "🎸",
      sub: "Kino · DDT · Bi-2 · 俄语地下摇滚",
      seal: "#7f1d1d",
      desc: "TFR Radio Deti Dekabrya 俄语地下摇滚与后朋克精选。",
    },
    {
      id: "TFR · 雄伟欧洲 (Majestic Europe)",
      category: "tfr",
      flag: "🇪🇺",
      sub: "Die Toten Hosen · Rammstein · Nena · Damien Saez",
      seal: "#1d4ed8",
      desc: "TFR Radio Majestic Europe 欧陆风潮、德语新声与各国独立名曲。",
    },
    {
      id: "TFR · 叛逆金属 (KISS)",
      category: "tfr",
      flag: "⚡",
      sub: "Green Day · Ministry · A Perfect Circle · RATM",
      seal: "#4c1d95",
      desc: "TFR Radio KISS 重金属、硬核摇滚与工业战歌电台。",
    },
    {
      id: "TFR · 都市浪潮 (Urban Currents)",
      category: "tfr",
      flag: "🌆",
      sub: "MGMT · Justice · Yeah Yeah Yeahs · Tame Impala",
      seal: "#0284c7",
      desc: "TFR Radio Urban Currents 欧美独立电音与摩登流行。",
    },
    {
      id: "TFR · 东瀛电台 (Moshi Moshi)",
      category: "tfr",
      flag: "⛩️",
      sub: "The Birthday · RADWIMPS · TMGE",
      seal: "#b45309",
      desc: "TFR Radio Moshi Moshi Nippon 日系摇滚与 PDTO 主题曲目。",
    },
  ];

  // 旧缓存兜底歌手->风格映射(与 .github/gen_music_json.py 保持一致)
  const ARTIST_GENRE_MAP = {
    "billie holiday": "黄金年代 · 爵士名伶",
    "chet baker": "黄金年代 · 爵士名伶",
    "dean martin": "黄金年代 · 爵士名伶",
    "dinah washington": "黄金年代 · 爵士名伶",
    "ella fitzgerald": "黄金年代 · 爵士名伶",
    "ella fitzgerald, paul weston and his orchestra": "黄金年代 · 爵士名伶",
    "etta jones": "黄金年代 · 爵士名伶",
    "john coltrane, johnny hartman": "黄金年代 · 爵士名伶",
    "julie london": "黄金年代 · 爵士名伶",
    "louis armstrong": "黄金年代 · 爵士名伶",
    "peggy lee": "黄金年代 · 爵士名伶",
    "laufey, iceland symphony orchestra": "交响爵士 · 浪漫夜曲",
    "laufey": "交响爵士 · 浪漫夜曲",
    "anthony lazaro": "交响爵士 · 浪漫夜曲",
    "duke ellington, john coltrane": "蓝调之音 · 器乐爵士",
    "glenn miller": "蓝调之音 · 器乐爵士",
    "lester young": "蓝调之音 · 器乐爵士",
    "lester young, oscar peterson trio": "蓝调之音 · 器乐爵士",
    "miles davis, john coltrane, bill evans": "蓝调之音 · 器乐爵士",
    "oliver nelson": "蓝调之音 · 器乐爵士",
    "ryo fukui": "蓝调之音 · 器乐爵士",
    "sidney bechet, muggsy spanier": "蓝调之音 · 器乐爵士",
    "berlioz, ted jasper": "蓝调之音 · 器乐爵士",
    "bill withers": "灵魂低吟 · 节奏蓝调",
    "etta james": "灵魂低吟 · 节奏蓝调",
    "james brown": "灵魂低吟 · 节奏蓝调",
    "sam cooke": "灵魂低吟 · 节奏蓝调",
    "william bell": "灵魂低吟 · 节奏蓝调",
    "david tao": "灵魂低吟 · 节奏蓝调",
    "万能青年旅店": "先锋浪潮 · 独立摇滚",
    "no party for cao dong": "先锋浪潮 · 独立摇滚",
    "刺猬hedgehog": "先锋浪潮 · 独立摇滚",
    "回春丹": "先锋浪潮 · 独立摇滚",
    "海龟先生": "先锋浪潮 · 独立摇滚",
    "蛙池": "先锋浪潮 · 独立摇滚",
    "當代電影大師": "先锋浪潮 · 独立摇滚",
    "wang wen": "先锋浪潮 · 独立摇滚",
    "发光曲线": "先锋浪潮 · 独立摇滚",
    "白紙扇（hardcore raver in tears）": "先锋浪潮 · 独立摇滚",
    "快乐老家": "先锋浪潮 · 独立摇滚",
    "vh (vast & hazy)": "先锋浪潮 · 独立摇滚",
    "ado": "赤焰岁月 · 华语摇滚",
    "black panther": "赤焰岁月 · 华语摇滚",
    "dou wei": "赤焰岁月 · 华语摇滚",
    "second hand rose": "赤焰岁月 · 华语摇滚",
    "tang dynasty": "赤焰岁月 · 华语摇滚",
    "wang feng": "赤焰岁月 · 华语摇滚",
    "xtx (xie tianxiao)": "赤焰岁月 · 华语摇滚",
    "xu wei": "赤焰岁月 · 华语摇滚",
    "反光镜乐队": "赤焰岁月 · 华语摇滚",
    "崔健": "赤焰岁月 · 华语摇滚",
    "羅大佑": "赤焰岁月 · 华语摇滚",
    "陳明章, 王明輝": "赤焰岁月 · 华语摇滚",
    "暗杠": "街巷叙事 · 民谣流行",
    "一杯陈豆浆": "街巷叙事 · 民谣流行",
    "任浩铭, 黄勇": "街巷叙事 · 民谣流行",
    "вадим казаченко": "街巷叙事 · 民谣流行",
    "benny martin/the wong janice": "古典沙龙 · 剧场礼乐",
    "carlos gardel": "古典沙龙 · 剧场礼乐",
    "erik satie/philippe entremont": "古典沙龙 · 剧场礼乐",
    "francis shaw": "古典沙龙 · 剧场礼乐",
    "mandela catalogue": "暗夜怪谈 · 模拟恐怖",
    "the caretaker": "暗夜怪谈 · 模拟恐怖",
    "al bowlly, sid phillips": "暗夜怪谈 · 模拟恐怖",
    "al bowlly, ray noble": "暗夜怪谈 · 模拟恐怖",
    "ibm 7094 (max mathews)": "暗夜怪谈 · 模拟恐怖",
    "kane pixels": "暗夜怪谈 · 模拟恐怖",
    "local 58 (kris straub)": "暗夜怪谈 · 模拟恐怖",
    "instupendo": "暗夜怪谈 · 模拟恐怖",
    "a silver mt. zion": "暗夜怪谈 · 模拟恐怖",
    "øneheart, reidenshi": "暗夜怪谈 · 模拟恐怖",
    "akira yamaoka": "暗夜怪谈 · 模拟恐怖",
    "boards of canada": "暗夜怪谈 · 模拟恐怖",
    "the ink spots": "暗夜怪谈 · 模拟恐怖",
    "vera lynn": "暗夜怪谈 · 模拟恐怖",
    "tiny tim": "暗夜怪谈 · 模拟恐怖",
    "patience & prudence": "暗夜怪谈 · 模拟恐怖",
    "grouper": "暗夜怪谈 · 模拟恐怖",
    "pastel ghost": "暗夜怪谈 · 模拟恐怖",
    "lorn": "暗夜怪谈 · 模拟恐怖",
    "北京天使合唱团": "世界民谣 · 万国乡音",
    "eva cassidy": "世界民谣 · 万国乡音",
    "the corries": "世界民谣 · 万国乡音",
    "simon & garfunkel": "世界民谣 · 万国乡音",
    "milva": "世界民谣 · 万国乡音",
    "由紀さおり・安田祥子": "世界民谣 · 万国乡音",
    "youn sun nah (罗玧宣)": "世界民谣 · 万国乡音",
    "yves montand": "世界民谣 · 万国乡音",
    "hermann prey": "世界民谣 · 万国乡音",
    "vicente fernández": "世界民谣 · 万国乡音",
    "compay segundo": "世界民谣 · 万国乡音",
    "the animals": "世界民谣 · 万国乡音",
    "lady gaga, bruno mars": "流金热浪 · 时代新声",
    "rosé, bruno mars": "流金热浪 · 时代新声",
    "billie eilish": "流金热浪 · 时代新声",
    "kendrick lamar, sza": "流金热浪 · 时代新声",
    "alex warren": "流金热浪 · 时代新声",
    "lbi利比": "流金热浪 · 时代新声",
    "吉星出租": "流金热浪 · 时代新声",
    "承桓": "流金热浪 · 时代新声",
    "温奕心": "流金热浪 · 时代新声",
    "张碧晨, 杨坤": "流金热浪 · 时代新声",
    "pyotr leshchenko": "古典沙龙 · 剧场礼乐",
    "the red army choir": "古典沙龙 · 剧场礼乐",
    "юрий щербаков": "古典沙龙 · 剧场礼乐",
    "美国国歌": "古典沙龙 · 剧场礼乐",
    "feodor chaliapin": "古典沙龙 · 剧场礼乐",
    "enrico caruso": "古典沙龙 · 剧场礼乐",
    "enrico caruso, alma gluck": "古典沙龙 · 剧场礼乐",
    "luciano pavarotti": "古典沙龙 · 剧场礼乐",
    "arthur rubinstein": "古典沙龙 · 剧场礼乐",
    "claude debussy": "古典沙龙 · 剧场礼乐",
    "ludwig van beethoven": "古典沙龙 · 剧场礼乐",
    "antonio vivaldi": "古典沙龙 · 剧场礼乐",
    "pyotr ilyich tchaikovsky, berliner philharmoniker": "古典沙龙 · 剧场礼乐",
    "pyotr ilyich tchaikovsky": "古典沙龙 · 剧场礼乐",
    "berliner philharmoniker": "古典沙龙 · 剧场礼乐",
    "中国人民解放军军乐团": "国歌军乐 · 中国",
    "中央乐团合唱团": "国歌军乐 · 中国",
    "中国人民解放军总政歌舞团": "国歌军乐 · 中国",
    "百代唱片 (pathé records)": "国歌军乐 · 中国",
    "中国人民解放军": "国歌军乐 · 中国",
    "八路军战士合唱团": "国歌军乐 · 中国",
    "粤语合唱团": "国歌军乐 · 中国",
    "the united states military ensemble": "国歌军乐 · 美国",
    "john philip sousa": "国歌军乐 · 美国",
    "john philip sousa, mormon tabernacle choir": "国歌军乐 · 美国",
    "the sandpiper chorus": "国歌军乐 · 美国",
    "united states marine band": "国歌军乐 · 美国",
    "united states naval academy band": "国歌军乐 · 美国",
    "русский хор «волга»": "国歌军乐 · 俄罗斯",
    "хор и оркестр": "国歌军乐 · 俄罗斯",
    "arturo toscanini, nbc symphony orchestra": "国歌军乐 · 俄罗斯",
    "хор": "国歌军乐 · 俄罗斯",
    "военный оркестр": "国歌军乐 · 俄罗斯",
    "le choeur des enfants de montmartre": "国歌军乐 · 法国",
    "germaine sablon": "国歌军乐 · 法国",
    "georges thill, musique de la garde républicaine": "国歌军乐 · 法国",
    "musique de la garde républicaine": "国歌军乐 · 法国",
    "pierre d'assy": "国歌军乐 · 法国",
    "odeon orchestra (leopold stokowski)": "国歌军乐 · 法国",
    "michel nowak ensemble": "国歌军乐 · 德国",
    "berliner harmonie orchester": "国歌军乐 · 德国",
    "carl teike": "国歌军乐 · 德国",
    "trompeterkorps des kavallerie-regiments 6": "国歌军乐 · 德国",
    "josef franz wagner": "国歌军乐 · 德国",
    "herms niel (german march)": "国歌军乐 · 德国",
    "historische aufnahme": "国歌军乐 · 德国",
    "blasorchester": "国歌军乐 · 德国",
    "historische aufnahme 1901": "国歌军乐 · 德国",
    "日本典礼合唱团": "国歌军乐 · 日本",
    "濑户口藤吉": "国歌军乐 · 日本",
    "夏尔·勒鲁": "国歌军乐 · 日本",
    "imperial ensemble": "国歌军乐 · 日本",
    "陸軍戸山学校軍楽隊": "国歌军乐 · 日本",
    "columbia orchestra": "国歌军乐 · 日本",
    "帝国海軍軍楽隊": "国歌军乐 · 日本",
    "帝国海軍軍楽隊 (1909)": "国歌军乐 · 日本",
    "band of the grenadier guards": "国歌军乐 · 英国",
    "royal philharmonic orchestra, city of london choir": "国歌军乐 · 英国",
    "military band": "国歌军乐 · 英国",
    "f. j. ricketts (kenneth j. alford)": "国歌军乐 · 英国",
    "dame clara butt": "国歌军乐 · 英国",
    "royal choral society": "国歌军乐 · 英国",
    "band of hm royal marines": "国歌军乐 · 英国",
    "pipes and drums of the royal scots dragoon guards": "国歌军乐 · 英国",
    "john mccormack": "国歌军乐 · 英国",
    "ryuichi sakamoto": "光影留声 · 银幕经典",
    "joe hisaishi": "光影留声 · 银幕经典",
    "ennio morricone": "光影留声 · 银幕经典",
    "nino rota": "光影留声 · 银幕经典",
    "audrey hepburn, henry mancini": "光影留声 · 银幕经典",
    "mariya takeuchi": "霓虹夜航 · 都市律动",
    "miki matsubara": "霓虹夜航 · 都市律动",
    "tatsuro yamashita": "霓虹夜航 · 都市律动",
    "home": "霓虹夜航 · 都市律动",
    "m83": "霓虹夜航 · 都市律动",
    "stan getz, joão gilberto, astrud gilberto": "拉丁微醺 · 波萨香颂",
    "antônio carlos jobim, elis regina": "拉丁微醺 · 波萨香颂",
    "édith piaf": "拉丁微醺 · 波萨香颂",
    "buena vista social club": "拉丁微醺 · 波萨香颂",
    "françoise hardy": "拉丁微醺 · 波萨香颂",
    "朴树": "街巷叙事 · 民谣流行",
    "赵雷": "街巷叙事 · 民谣流行",
  };

  // 同名/共享歌手曲目的文件名级风格映射(确保本地旧缓存与 GitHub API 兜底时 100% 精确归类)
  const FILENAME_GENRE_MAP = {
    // 国歌军乐 · 中国 (经典保留 + R2 现代扩充)
    "中国人民解放军军乐团 - 义勇军进行曲 (中华人民共和国国歌).mp3": "国歌军乐 · 中国",
    "中央乐团合唱团 - 歌唱祖国.mp3": "国歌军乐 · 中国",
    "中央乐团合唱团 - 保卫黄河.mp3": "国歌军乐 · 中国",
    "中国人民解放军总政歌舞团 - 游击队歌.mp3": "国歌军乐 · 中国",
    "中央乐团合唱团 - 我们走在大路上.mp3": "国歌军乐 · 中国",

    // 国歌军乐 · 美国 (10)
    "United States Military Ensemble - The Star-Spangled Banner.mp3": "国歌军乐 · 美国",
    "John Philip Sousa - The Stars and Stripes Forever.mp3": "国歌军乐 · 美国",
    "The Sandpiper Chorus - Battle Hymn of the Republic.mp3": "国歌军乐 · 美国",
    "The Sandpiper Chorus - The Marines' Hymn (Halls of Montezuma).mp3": "国歌军乐 · 美国",
    "The Sandpiper Chorus - The Caissons Go Rolling Along.mp3": "国歌军乐 · 美国",
    "United States Marine Band - Semper Fidelis (永远忠诚).mp3": "国歌军乐 · 美国",
    "United States Marine Band - The Washington Post (华盛顿邮报进行曲).mp3": "国歌军乐 · 美国",
    "United States Marine Band - The Liberty Bell (自由钟进行曲).mp3": "国歌军乐 · 美国",
    "United States Marine Band - El Capitan (上尉进行曲).mp3": "国歌军乐 · 美国",
    "United States Naval Academy Band - Anchors Aweigh (起锚歌 - 海军军歌).mp3": "国歌军乐 · 美国",

    // 国歌军乐 · 俄罗斯 (10)
    "The Red Army Choir - State Anthem of the Soviet Union.mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - The Sacred War (Священная война).mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - Farewell of Slavianka.mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - Polyushko-polye.mp3": "国歌军乐 · 俄罗斯",
    "The Red Army Choir - Along the Vales and Hills.mp3": "国歌军乐 · 俄罗斯",
    "Русский хор «Волга» - Варшавянка (华沙工人歌).mp3": "国歌军乐 · 俄罗斯",
    "Хор и оркестр - Марш энтузиастов (热情者进行曲).mp3": "国歌军乐 · 俄罗斯",
    "Arturo Toscanini, NBC Symphony Orchestra - Интернационал (国际歌 - 1944).mp3": "国歌军乐 · 俄罗斯",
    "Хор - Рабочая Марсельеза (工人马赛曲).mp3": "国歌军乐 · 俄罗斯",
    "Военный оркестр - Старинный марш «Герой» (英雄古老进行曲).mp3": "国歌军乐 · 俄罗斯",

    // 国歌军乐 · 法国 (10)
    "Le Choeur des Enfants de Montmartre - La Marseillaise.mp3": "国歌军乐 · 法国",
    "Germaine Sablon - Le Chant des Partisans.mp3": "国歌军乐 · 法国",
    "Le Choeur des Enfants de Montmartre - Marche Lorraine.mp3": "国歌军乐 · 法国",
    "Le Choeur des Enfants de Montmartre - Le Regiment de Sambre et Meuse.mp3": "国歌军乐 · 法国",
    "Le Choeur des Enfants de Montmartre - Le Chant des Girondins.mp3": "国歌军乐 · 法国",
    "Georges Thill, Musique de la Garde Républicaine - La Marseillaise (马赛曲 - 蒂尔演唱版).mp3": "国歌军乐 · 法国",
    "Georges Thill, Musique de la Garde Républicaine - Le Chant du départ (出征之歌).mp3": "国歌军乐 · 法国",
    "Musique de la Garde Républicaine - La Marseillaise (马赛曲 - 共和国卫队军乐版).mp3": "国歌军乐 · 法国",
    "Pierre d'Assy - Le Régiment de Sambre-et-Meuse (1905年唱片).mp3": "国歌军乐 · 法国",
    "Odeon Orchestra (Leopold Stokowski) - Sambre et Meuse (桑布尔与默兹 - 管弦乐版).mp3": "国歌军乐 · 法国",

    // 国歌军乐 · 德国 (10)
    "Michel Nowak Ensemble - Das Lied der Deutschen (Deutschlandlied).mp3": "国歌军乐 · 德国",
    "Berliner Harmonie Orchester - Preussens Gloria.mp3": "国歌军乐 · 德国",
    "Carl Teike - Alte Kameraden.mp3": "国歌军乐 · 德国",
    "Trompeterkorps des Kavallerie-Regiments 6 - Der Hohenfriedberger Marsch.mp3": "国歌军乐 · 德国",
    "Josef Franz Wagner - Unter dem Doppeladler.mp3": "国歌军乐 · 德国",
    "Herms Niel (German March) - Erika (艾丽卡 - 德军行军歌).mp3": "国歌军乐 · 德国",
    "Historische Aufnahme - Die Wacht am Rhein (莱茵河卫兵).mp3": "国歌军乐 · 德国",
    "Blasorchester - Der Königgrätzer Marsch (柯尼希格雷茨进行曲).mp3": "国歌军乐 · 德国",
    "Historische Aufnahme 1901 - Heil dir im Siegerkranz (胜利者桂冠万岁).mp3": "国歌军乐 · 德国",
    "United States Marine Band - Yorckscher Marsch (约克进行曲).mp3": "国歌军乐 · 德国",

    // 国歌军乐 · 日本 (10)
    "日本典礼合唱团 - 君之代 (Kimigayo).mp3": "国歌军乐 · 日本",
    "濑户口藤吉 - 军舰进行曲 (Gunkan Koshinkyoku).mp3": "国歌军乐 · 日本",
    "濑户口藤吉 - 敷岛舰进行曲 (Shikishima March).mp3": "国歌军乐 · 日本",
    "夏尔·勒鲁 - 拔刀队进行曲 (Battotai).mp3": "国歌军乐 · 日本",
    "Imperial Ensemble - Japanese National March.mp3": "国歌军乐 · 日本",
    "陸軍戸山学校軍楽隊 - 分列行進曲 (阅兵分列进行曲).mp3": "国歌军乐 · 日本",
    "陸軍戸山学校軍楽隊 - 雪の進軍 (雪中行军).mp3": "国歌军乐 · 日本",
    "Columbia Orchestra - 露営の歌 (露营之歌).mp3": "国歌军乐 · 日本",
    "帝国海軍軍楽隊 - 海軍記念日を称ふる歌 (海军纪念日颂歌).mp3": "国歌军乐 · 日本",
    "帝国海軍軍楽隊 (1909) - 君が代 ／ 君が代行進曲 (1909年).mp3": "国歌军乐 · 日本",

    // 国歌军乐 · 英国 (10)
    "Band of the Grenadier Guards - God Save the King (天佑吾王 - 英国国歌).mp3": "国歌军乐 · 英国",
    "United States Army Strings - Rule, Britannia! (统治吧，不列颠尼亚).mp3": "国歌军乐 · 英国",
    "Military Band - The British Grenadiers (英国近卫掷弹兵进行曲).mp3": "国歌军乐 · 英国",
    "F. J. Ricketts (Kenneth J. Alford) - Colonel Bogey March (博吉上校进行曲).mp3": "国歌军乐 · 英国",
    "Dame Clara Butt - Land of Hope and Glory (希望与荣耀之地).mp3": "国歌军乐 · 英国",
    "Royal Choral Society - Jerusalem (耶路撒冷 - 英格兰颂歌).mp3": "国歌军乐 · 英国",
    "Royal Choral Society - I Vow to Thee, My Country (我向祖国起誓).mp3": "国歌军乐 · 英国",
    "Band of HM Royal Marines - Heart of Oak (橡木之心 - 皇家海军军歌).mp3": "国歌军乐 · 英国",
    "Pipes and Drums of the Royal Scots Dragoon Guards - Scotland the Brave (勇敢的苏格兰).mp3": "国歌军乐 · 英国",
    "John McCormack - It's a Long Way to Tipperary (遥远的蒂珀雷里 - 1914年唱片).mp3": "国歌军乐 · 英国",

    // 光影留声 · 银幕经典 (5)
    "Ryuichi Sakamoto - Merry Christmas Mr. Lawrence (圣诞快乐，劳伦斯先生).mp3": "光影留声 · 银幕经典",
    "Joe Hisaishi - One Summer's Day (那个夏天 · 千与千寻).mp3": "光影留声 · 银幕经典",
    "Ennio Morricone - Cinema Paradiso (天堂电影院).mp3": "光影留声 · 银幕经典",
    "Nino Rota - Speak Softly Love (教父主题曲).mp3": "光影留声 · 银幕经典",
    "Audrey Hepburn, Henry Mancini - Moon River (月亮河 · 蒂凡尼的早餐).mp3": "光影留声 · 银幕经典",

    // 霓虹夜航 · 都市律动 (5)
    "Mariya Takeuchi - Plastic Love (プラスティック・ラブ).mp3": "霓虹夜航 · 都市律动",
    "Miki Matsubara - Stay With Me (真夜中のドア).mp3": "霓虹夜航 · 都市律动",
    "Tatsuro Yamashita - Ride on Time.mp3": "霓虹夜航 · 都市律动",
    "HOME - Resonance.mp3": "霓虹夜航 · 都市律动",
    "M83 - Midnight City.mp3": "霓虹夜航 · 都市律动",

    // 拉丁微醺 · 波萨香颂 (5)
    "Stan Getz, João Gilberto, Astrud Gilberto - The Girl from Ipanema (伊帕内玛女孩).mp3": "拉丁微醺 · 波萨香颂",
    "Antônio Carlos Jobim, Elis Regina - Águas de Março (三月之水).mp3": "拉丁微醺 · 波萨香颂",
    "Édith Piaf - La Vie en rose (玫瑰人生).mp3": "拉丁微醺 · 波萨香颂",
    "Buena Vista Social Club - Chan Chan.mp3": "拉丁微醺 · 波萨香颂",
    "Françoise Hardy - Comment te dire adieu.mp3": "拉丁微醺 · 波萨香颂",

    // 街巷叙事 · 民谣流行 (增补)
    "朴树 - 平凡之路.mp3": "街巷叙事 · 民谣流行",
    "赵雷 - 成都.mp3": "街巷叙事 · 民谣流行",

    // 古典沙龙 · 剧场礼乐 (同名/共享歌手曲目显式锁定)
    "The Red Army Choir - Коробейники (SPOTISAVER).mp3": "古典沙龙 · 剧场礼乐",
    "The Red Army Choir - Katyusha (Катюша).mp3": "古典沙龙 · 剧场礼乐",
    "The Red Army Choir - Kalinka (Калинка).mp3": "古典沙龙 · 剧场礼乐",
    "National Anthem- United States - Star Spangled Banner.mp3": "古典沙龙 · 剧场礼乐",
    "United States of America National Anthem (Instrumental).mp3": "古典沙龙 · 剧场礼乐",
    "Tchaikovsky Swan Lake Suite, Op. 20a I. Scene Swan Theme. Moderato - Berliner Philharmoniker.mp3": "古典沙龙 · 剧场礼乐",

    // 暗夜怪谈 · 模拟恐怖
    "Mandela Catalogue_ Amazing Grace (Full Version).mp3": "暗夜怪谈 · 模拟恐怖",
    "The Caretaker - It's Just a Burning Memory.mp3": "暗夜怪谈 · 模拟恐怖",
    "The Caretaker - Libet's Delay.mp3": "暗夜怪谈 · 模拟恐怖",
    "Al Bowlly, Sid Phillips - Heartaches (1931).mp3": "暗夜怪谈 · 模拟恐怖",
    "Al Bowlly, Ray Noble - Midnight, the Stars and You (1934).mp3": "暗夜怪谈 · 模拟恐怖",
    "IBM 7094 (Max Mathews) - Daisy Bell (Bicycle Built for Two, 1961).mp3": "暗夜怪谈 · 模拟恐怖",
    "Kane Pixels - Cold Floor (The Backrooms OST).mp3": "暗夜怪谈 · 模拟恐怖",
    "Local 58 (Kris Straub) - Contingency (Analog Broadcast).mp3": "暗夜怪谈 · 模拟恐怖",
    "Instupendo - Six Forty Seven.mp3": "暗夜怪谈 · 模拟恐怖",
    "A Silver Mt. Zion - 13 Angels Standing Guard 'Round the Side of Your Bed.mp3": "暗夜怪谈 · 模拟恐怖",
    "Øneheart, reidenshi - snowfall.mp3": "暗夜怪谈 · 模拟恐怖",
    "Akira Yamaoka - Promise (Reprise).mp3": "暗夜怪谈 · 模拟恐怖",
    "Boards of Canada - Beware the Friendly Stranger.mp3": "暗夜怪谈 · 模拟恐怖",
    "Boards of Canada - Gyroscope.mp3": "暗夜怪谈 · 模拟恐怖",
    "The Caretaker - We Don't Have Many Days.mp3": "暗夜怪谈 · 模拟恐怖",
    "The Ink Spots - I Don't Want to Set the World on Fire.mp3": "暗夜怪谈 · 模拟恐怖",
    "Vera Lynn - We'll Meet Again.mp3": "暗夜怪谈 · 模拟恐怖",
    "Tiny Tim - Tiptoe Through the Tulips.mp3": "暗夜怪谈 · 模拟恐怖",
    "Patience & Prudence - Tonight You Belong to Me.mp3": "暗夜怪谈 · 模拟恐怖",
    "Grouper - Poison Tree.mp3": "暗夜怪谈 · 模拟恐怖",
    "Pastel Ghost - Dark Beach.mp3": "暗夜怪谈 · 模拟恐怖",
    "Lorn - Acid Rain.mp3": "暗夜怪谈 · 模拟恐怖",

    // 世界民谣 · 万国乡音
    "北京天使合唱团 - 茉莉花 (Jasmine Flower · 中国民谣).mp3": "世界民谣 · 万国乡音",
    "Eva Cassidy - Danny Boy (丹尼男孩 · 爱尔兰民谣).mp3": "世界民谣 · 万国乡音",
    "The Corries - Loch Lomond (罗梦湖畔 · 苏格兰民谣).mp3": "世界民谣 · 万国乡音",
    "Simon & Garfunkel - Scarborough Fair (斯卡布罗集市 · 英格兰民谣).mp3": "世界民谣 · 万国乡音",
    "Milva - Bella Ciao (啊朋友再见 · 意大利民谣).mp3": "世界民谣 · 万国乡音",
    "由紀さおり・安田祥子 - さくらさくら (Sakura Sakura · 日本民谣).mp3": "世界民谣 · 万国乡音",
    "Youn Sun Nah (罗玧宣) - Arirang (아리랑 · 韩国民谣).mp3": "世界民谣 · 万国乡音",
    "Yves Montand - Le Temps des cerises (樱桃时节 · 法国民谣).mp3": "世界民谣 · 万国乡音",
    "Hermann Prey - In einem kühlen Grunde (山谷清泉 · 德国民谣).mp3": "世界民谣 · 万国乡音",
    "Vicente Fernández - Cielito Lindo (美丽的甜心 · 墨西哥民谣).mp3": "世界民谣 · 万国乡音",
    "Compay Segundo - Guajira Guantanamera (关塔那摩姑娘 · 古巴民谣).mp3": "世界民谣 · 万国乡音",
    "The Animals - The House of the Rising Sun (日升之屋 · 美国民谣).mp3": "世界民谣 · 万国乡音",

    // 流金热浪 · 时代新声
    "Lady Gaga, Bruno Mars - Die With A Smile.mp3": "流金热浪 · 时代新声",
    "ROSÉ, Bruno Mars - APT.mp3": "流金热浪 · 时代新声",
    "Billie Eilish - BIRDS OF A FEATHER.mp3": "流金热浪 · 时代新声",
    "Kendrick Lamar, SZA - Luther.mp3": "流金热浪 · 时代新声",
    "Alex Warren - Ordinary.mp3": "流金热浪 · 时代新声",
    "LBI利比 - 跳楼机.mp3": "流金热浪 · 时代新声",
    "吉星出租 - 暮色回响.mp3": "流金热浪 · 时代新声",
    "承桓 - 我会等.mp3": "流金热浪 · 时代新声",
    "温奕心 - 一路生花.mp3": "流金热浪 · 时代新声",
    "张碧晨, 杨坤 - 在加纳共和国离婚 (Live).mp3": "流金热浪 · 时代新声",
  };

  const GENRE_RANK = new Map(GENRE_PRESETS.map((g, idx) => [g.id, idx]));
  const GENRE_META = new Map(GENRE_PRESETS.map((g) => [g.id, g]));

  function inferGenre(artist, genre, pathOrUrl) {
    let rawCleanPath = "";
    if (pathOrUrl) {
      const raw = String(pathOrUrl);
      const qIdx = raw.indexOf("?");
      const hIdx = raw.indexOf("#");
      const endIdx = qIdx === -1 ? hIdx : (hIdx === -1 ? qIdx : Math.min(qIdx, hIdx));
      const cleanPath = endIdx === -1 ? raw : raw.slice(0, endIdx);
      rawCleanPath = cleanPath;
      const fname = cleanPath.slice(cleanPath.lastIndexOf("/") + 1);
      if (FILENAME_GENRE_MAP[fname]) return FILENAME_GENRE_MAP[fname];
      if (fname.indexOf("%") !== -1) {
        try {
          const decoded = decodeURIComponent(fname);
          if (FILENAME_GENRE_MAP[decoded]) return FILENAME_GENRE_MAP[decoded];
        } catch (e) { /* ignore malformed URI */ }
      }
    }
    if (genre) {
      const rawG = String(genre);
      if (GENRE_META.has(rawG) || rawG.startsWith("国歌军乐") || rawG.startsWith("TFR") || rawG.startsWith("冬日圣诞")) return rawG;
      if (rawCleanPath && /(?:^|\/)Christmas\//i.test(rawCleanPath)) return "冬日圣诞 · 节日特辑";
      const gl = rawG.toLowerCase();
      if (/\b(christmas|holiday|carol|winterholiday)\b/.test(gl)) return "冬日圣诞 · 节日特辑";
      if (/\b(indie|post-rock|post-punk|shoegaze|alternative|dream pop|synth)\b/.test(gl)) return "先锋浪潮 · 独立摇滚";
      if (/\b(soundtrack|film score|ost|cinema|score)\b/.test(gl)) return "光影留声 · 银幕经典";
      if (/\b(city pop|synthwave|vaporwave|retrowave)\b/.test(gl)) return "霓虹夜航 · 都市律动";
      if (/\b(bossa|chanson|samba|afro-cuban|son cubano)\b/.test(gl)) return "拉丁微醺 · 波萨香颂";
      if (/\b(vocal jazz|crooner|torch)\b/.test(gl)) return "黄金年代 · 爵士名伶";
      if (/\b(jazz|swing|bop|ragtime|bebop)\b/.test(gl)) return "蓝调之音 · 器乐爵士";
      if (/\b(soul|r&b|rnb|blues|funk|motown)\b/.test(gl)) return "灵魂低吟 · 节奏蓝调";
      if (/\b(rock|metal|punk|grunge)\b/.test(gl)) return "赤焰岁月 · 华语摇滚";
      if (/\b(classical|tango|orchestra|piano|march|hymn|anthem)\b/.test(gl)) return "古典沙龙 · 剧场礼乐";
      if (/\b(folk|pop|ballad|acoustic|singer)\b/.test(gl)) return "街巷叙事 · 民谣流行";
      return rawG;
    }
    if (rawCleanPath && /(?:^|\/)Christmas\//i.test(rawCleanPath)) return "冬日圣诞 · 节日特辑";
    if (!artist) return "";
    return ARTIST_GENRE_MAP[String(artist).trim().toLowerCase()] || "";
  }

  function genreRank(g) {
    if (!g) return 999;
    return GENRE_RANK.has(g) ? GENRE_RANK.get(g) : 500;
  }

  function genreCategory(g) {
    const meta = GENRE_META.get(g);
    return meta ? meta.category : "salon";
  }

  function buildSearchKey(t) {
    return [
      t.title || "",
      t.artist || "",
      t.album || "",
      t.genre || "其他典藏",
      t.path || "",
    ].join("\n").toLowerCase();
  }

  function tokenizeQuery(raw) {
    return String(raw || "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  }

  function matchesSearchTokens(key, tokens) {
    for (let i = 0; i < tokens.length; i++) {
      if (key.indexOf(tokens[i]) === -1) return false;
    }
    return true;
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    sec = Math.floor(sec);
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function hashStringPair(h1, h2, str) {
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ ((c + i) & 0xff), 2246822519) >>> 0;
    }
    return [h1, h2];
  }

  /**
   * 计算馆藏清单与封面的轻量 64-bit 指纹，避免每次启动对全量 166 首曲目做两次 JSON.stringify 对比。
   */
  function hashLibrarySignature(trackList, coverMap) {
    let h1 = 2166136261;
    let h2 = 2654435761;
    const list = trackList || [];
    const cEntries = coverMap instanceof Map ? Array.from(coverMap.entries()) : (Array.isArray(coverMap) ? coverMap : []);
    [h1, h2] = hashStringPair(h1, h2, list.length + ":" + cEntries.length);
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      if (!t) continue;
      [h1, h2] = hashStringPair(
        h1,
        h2,
        "\x01" + canonicalTrackKey(t.url || "") + "\x02" + (t.title || "") + "\x02" + (t.artist || "") + "\x02" + (t.album || "") + "\x02" + (t.genre || "") + "\x02" + canonicalTrackKey(t.cover || "") + "\x02" + (t.trackNo || "") + "\x02" + (t.year || "") + "\x02" + (typeof t.gainDb === "number" ? t.gainDb : "")
      );
    }
    cEntries.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
    for (let i = 0; i < cEntries.length; i++) {
      [h1, h2] = hashStringPair(h1, h2, "\x03" + cEntries[i][0] + "=" + canonicalTrackKey(cEntries[i][1] || ""));
    }
    return h1.toString(16) + "-" + h2.toString(16);
  }

  function storageGet(key, fallback) {
    try {
      const v = global.localStorage.getItem(key);
      return v === null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }

  function storageSet(key, value) {
    try {
      global.localStorage.setItem(key, String(value));
    } catch (e) { /* ignore quota */ }
  }

  function setPressedButtonState(el, isOn) {
    if (!el) return;
    el.classList.toggle("on", !!isOn);
    el.setAttribute("aria-pressed", isOn ? "true" : "false");
  }

  function debounce(fn, waitMs) {
    let timer = null;
    function debounced() {
      const ctx = this;
      const args = arguments;
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn.apply(ctx, args);
      }, waitMs);
    }
    debounced.cancel = function () {
      clearTimeout(timer);
      timer = null;
    };
    debounced.flush = function () {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
        fn.apply(this, arguments);
      }
    };
    return debounced;
  }

  /**
   * 提取曲目或链接的稳定身份标识键：移除 R2 签名直链中的临时 exp/sig 参数，
   * 确保开启 ACCESS_KEY 时收藏、最近聆听、断点续播与队列在签名刷新后仍准确匹配。
   */
  function canonicalTrackKey(trackOrUrl) {
    const raw = (trackOrUrl && typeof trackOrUrl === "object")
      ? String(trackOrUrl.url || trackOrUrl.path || "").trim()
      : String(trackOrUrl || "").trim();
    if (!raw) return "";
    const qIdx = raw.indexOf("?");
    if (qIdx === -1) return raw;
    try {
      const base = raw.slice(0, qIdx);
      const params = new URLSearchParams(raw.slice(qIdx + 1));
      if (!params.has("exp") && !params.has("sig")) return raw;
      params.delete("exp");
      params.delete("sig");
      const rest = params.toString();
      return rest ? base + "?" + rest : base;
    } catch (e) {
      return raw;
    }
  }

  /**
   * 校验媒体或封面 URL 安全性：仅放行同源相对路径或 http(s):// 协议，拒绝 javascript:/data:/协议相对路径。
   */
  function isSafeMediaUrl(rawUrl) {
    const s = String(rawUrl || "").trim();
    if (!s || s.length > 2048 || /[\x00-\x1f]/.test(s)) return false;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(s)) {
      return /^https?:\/\//i.test(s);
    }
    return !s.startsWith("//");
  }

  /**
   * 解析浏览器 URL Hash 中的曲目分享直链参数 (#track=...&t=...)。
   */
  function parseTrackShareHash(hashStr) {
    const raw = String(hashStr || "").replace(/^#/, "");
    if (!raw || raw.indexOf("track=") === -1) return null;
    try {
      const params = new URLSearchParams(raw);
      const trackUrl = params.get("track");
      if (!trackUrl || !isSafeMediaUrl(trackUrl)) return null;
      const tVal = parseFloat(params.get("t") || "0");
      return {
        url: trackUrl,
        time: isFinite(tVal) && tVal > 0 ? Math.floor(tVal) : 0,
      };
    } catch (e) {
      return null;
    }
  }

  /**
   * 构建分享用的当前曲目链接（携带时间戳，自动剥离短期签名参数）。
   */
  function buildTrackShareUrl(trackUrl, timeSec) {
    const base = global.location ? (global.location.href.split("#")[0]) : "";
    const params = new URLSearchParams();
    params.set("track", canonicalTrackKey(trackUrl));
    const sec = Math.max(0, Math.floor(Number(timeSec) || 0));
    if (sec > 0) params.set("t", String(sec));
    return base + "#" + params.toString();
  }

  function legacyCopyText(text) {
    const doc = global.document;
    if (!doc || !doc.body) return false;
    const field = doc.createElement("textarea");
    field.value = text;
    field.setAttribute("readonly", "");
    field.style.cssText = "position:fixed;inset-block-start:0;opacity:0;pointer-events:none;";
    doc.body.appendChild(field);
    field.select();
    try {
      return !!doc.execCommand("copy");
    } catch (e) {
      return false;
    } finally {
      field.remove();
    }
  }

  /**
   * 安全写入剪贴板：优先使用 Async Clipboard API，失败时回退同步 textarea 复制。
   */
  async function copyTextToClipboard(text) {
    if (!text) return false;
    try {
      if (global.navigator && global.navigator.clipboard && typeof global.navigator.clipboard.writeText === "function") {
        await global.navigator.clipboard.writeText(text);
        return true;
      }
    } catch (e) { /* 回退到 legacyCopyText */ }
    return legacyCopyText(text);
  }

  /**
   * 格式化导出标准 LRC 歌词文本（可选合并双语译文）。
   */
  function formatLrcTag(sec) {
    const safe = Math.max(0, Number(sec) || 0);
    const m = Math.floor(safe / 60);
    const s = Math.floor(safe % 60);
    const cs = Math.min(99, Math.round((safe - Math.floor(safe)) * 100));
    return "[" + (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s + "." + (cs < 10 ? "0" : "") + cs + "]";
  }

  function formatLrcExport(track, state, includeTrans) {
    if (!track || !state || !state.lines || !state.lines.length) return "";
    const out = [];
    if (track.title) out.push("[ti:" + track.title + "]");
    if (track.artist) out.push("[ar:" + track.artist + "]");
    if (track.album && track.album.toLowerCase() !== "unknown album") out.push("[al:" + track.album + "]");
    state.lines.forEach((ln) => {
      const prefix = ln.time !== null ? formatLrcTag(ln.time) : "";
      const txt = ln.text || "";
      if (includeTrans && ln.trans) {
        out.push(prefix + txt + " / " + ln.trans);
      } else {
        out.push(prefix + txt);
      }
    });
    return out.join("\n") + "\n";
  }

  // 已部署的公开只读 Cloudflare R2 网关（仅放行白名单源站，禁止第三方盗链与列目录）
  const DEFAULT_R2_GATEWAY = "https://music-box-r2-gateway.chattsun268.workers.dev";

  /**
   * 规范化 Cloudflare R2 Worker 网关根地址（仅允许 http/https，去除末尾斜杠与 query/hash）。
   */
  function normalizeR2BaseUrl(rawUrl) {
    const trimmed = String(rawUrl || "").trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      const cleanPath = parsed.pathname.replace(/\/+$/, "");
      return parsed.origin + cleanPath;
    } catch (e) {
      return "";
    }
  }

  function encodeR2MediaKey(key) {
    return String(key || "")
      .replace(/^\/+/, "")
      .split("/")
      .filter(Boolean)
      .map((seg) => encodeURIComponent(seg))
      .join("/");
  }

  /**
   * 将 R2 manifest.json 原始条目解析为播放器标准曲目对象，兼容公开与签名 URL 模式。
   */
  function resolveR2Track(item, r2Base) {
    if (!item || typeof item !== "object") return null;
    const base = normalizeR2BaseUrl(r2Base);
    const rawUrl = String(item.url || "").trim();
    if (rawUrl && !isSafeMediaUrl(rawUrl)) return null;
    const isAbsUrl = /^https?:\/\//i.test(rawUrl);
    const rawPath = String(item.path || (!isAbsUrl ? rawUrl : "")).replace(/^\/+/, "");
    if (!rawUrl && !rawPath) return null;
    if (rawPath && !isSafeMediaUrl(rawPath)) return null;

    let finalUrl = rawUrl;
    if (!isAbsUrl) {
      if (!base || !rawPath) return null;
      finalUrl = base + "/media/" + encodeR2MediaKey(rawPath);
    }

    const rawCover = String(item.cover || "").trim();
    let finalCover = "";
    if (rawCover && isSafeMediaUrl(rawCover)) {
      if (/^https?:\/\//i.test(rawCover)) {
        finalCover = rawCover;
      } else if (base) {
        finalCover = base + "/media/" + encodeR2MediaKey(rawCover.replace(/^\/+/, ""));
      }
    }

    const fallbackName = rawPath.split("/").pop() || String(item.title || "track");
    const artist = String(item.artist || "");
    const title = String(item.title || fallbackName);
    const genre = inferGenre(artist, item.genre, rawPath || rawUrl);
    const trackNo = Number(item.trackNo) || 0;
    const year = item.year ? String(item.year) : "";
    const rawGain = item.gainDb !== undefined && item.gainDb !== null && item.gainDb !== "" ? Number(item.gainDb) : NaN;
    const out = {
      name: String(item.name || fallbackName),
      path: rawPath || rawUrl,
      url: finalUrl,
      dir: String(item.dir || (rawPath.includes("/") ? rawPath.slice(0, rawPath.lastIndexOf("/")) : "")),
      title: title,
      artist: artist,
      album: String(item.album || ""),
      genre: genre,
      cover: finalCover,
      source: "r2",
    };
    if (trackNo > 0) out.trackNo = trackNo;
    if (year) out.year = year;
    if (isFinite(rawGain)) out.gainDb = Math.max(-12, Math.min(10, Math.round(rawGain * 100) / 100));
    return out;
  }

  ns.catalog = {
    KEYS,
    COLLECTION_FAVORITES,
    COLLECTION_RECENT,
    COLLECTION_ALBUM_PREFIX,
    COLLECTION_TFR_PREFIX,
    COLLECTION_CHRISTMAS_PREFIX,
    LAUFEY_ALBUMS,
    LAUFEY_ALBUM_META,
    TFR_STATIONS,
    TFR_STATION_META,
    CHRISTMAS_ALBUMS,
    CHRISTMAS_ALBUM_META,
    AUDIO_EXTS,
    IMAGE_EXTS,
    COVER_NAMES,
    MAX_ERROR_STREAK,
    GENRE_PRESETS,
    GENRE_META,
    DEFAULT_R2_GATEWAY,
    inferGenre,
    genreRank,
    genreCategory,
    isLaufeyTrack,
    canonicalLaufeyAlbum,
    laufeyAlbumRank,
    inferTfrStation,
    tfrStationRank,
    inferChristmasAlbum,
    christmasAlbumRank,
    buildSearchKey,
    tokenizeQuery,
    matchesSearchTokens,
    fmtTime,
    hashLibrarySignature,
    storageGet,
    storageSet,
    setPressedButtonState,
    debounce,
    parseTrackShareHash,
    buildTrackShareUrl,
    copyTextToClipboard,
    formatLrcExport,
    canonicalTrackKey,
    isSafeMediaUrl,
    normalizeR2BaseUrl,
    resolveR2Track,
  };
})(window);
