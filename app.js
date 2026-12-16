(function () {
  "use strict";

  const ns = window.__MusicBox || {};
  const cat = ns.catalog;
  const {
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
    MAX_ERROR_STREAK,
    GENRE_PRESETS,
    GENRE_META,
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
    storageGet,
    storageSet,
    setPressedButtonState,
    debounce,
    parseTrackShareHash,
    canonicalTrackKey,
    DEFAULT_R2_GATEWAY,
  } = cat;

  const DEFAULT_DOC_TITLE = document.title || "GitHub 音乐盒 · 维多利亚留声机";
  const PRELOAD_DELAY_MS = 1400;
  const PRELOAD_TIMEOUT_MS = 12000;
  const MAX_PRELOAD_CACHE = 12;
  const SW_CACHE_DELAY_MS = 4500;
  const ZH_COLLATOR = typeof Intl !== "undefined" && typeof Intl.Collator === "function"
    ? new Intl.Collator("zh-CN")
    : null;

  const $ = (id) => document.getElementById(id);

  const els = {
    audio: $("audio"),
    topbar: document.querySelector(".topbar"),
    content: document.querySelector(".content"),
    player: $("player"),
    banner: $("banner"),
    bannerTitle: $("bannerTitle"),
    bannerSub: $("bannerSub"),
    bannerCta: $("bannerCta"),
    themeToggleBtn: $("themeToggleBtn"),
    shortcutsBtn: $("shortcutsBtn"),
    shortcutsModal: $("shortcutsModal"),
    closeShortcutsBtn: $("closeShortcutsBtn"),
    reloadBtn: $("reloadBtn"),
    settingsBtn: $("settingsBtn"),
    festiveSnowLayer: $("festiveSnowLayer"),
    parlorOrnament: $("parlorOrnament"),
    parlorOrnamentText: $("parlorOrnamentText"),
    christmasAtmosphereBar: $("christmasAtmosphereBar"),
    festiveSnowToggleBtn: $("festiveSnowToggleBtn"),
    christmasFireplaceBtn: $("christmasFireplaceBtn"),
    genreShelfTabs: $("genreShelfTabs"),
    genreShelf: $("genreShelf"),
    genreStage: $("genreStage"),
    genreStageSeal: $("genreStageSeal"),
    genreStageTitle: $("genreStageTitle"),
    genreStageDesc: $("genreStageDesc"),
    playGenreBtn: $("playGenreBtn"),
    shuffleGenreBtn: $("shuffleGenreBtn"),
    clearGenreBtn: $("clearGenreBtn"),
    resumeBar: $("resumeBar"),
    resumeText: $("resumeText"),
    resumePlayBtn: $("resumePlayBtn"),
    resumeDismissBtn: $("resumeDismissBtn"),
    searchInput: $("searchInput"),
    searchClearBtn: $("searchClearBtn"),
    luckyPlayBtn: $("luckyPlayBtn"),
    locateTrackBtn: $("locateTrackBtn"),
    trackCount: $("trackCount"),
    playlist: $("playlist"),
    emptyState: $("emptyState"),
    viewToggle: $("viewToggle"),
    lyricsPanel: $("lyricsPanel"),
    lyricsTrackName: $("lyricsTrackName"),
    lyricsSearchBtn: $("lyricsSearchBtn"),
    lyricsExportBtn: $("lyricsExportBtn"),
    lyricsTransBtn: $("lyricsTransBtn"),
    lyricsCloseBtn: $("lyricsCloseBtn"),
    lyricsSearchBar: $("lyricsSearchBar"),
    lyricsSearchInput: $("lyricsSearchInput"),
    lyricsSearchCount: $("lyricsSearchCount"),
    lyricsSearchClearBtn: $("lyricsSearchClearBtn"),
    lyricsScroll: $("lyricsScroll"),
    lyricsList: $("lyricsList"),
    lyricsFollowBtn: $("lyricsFollowBtn"),
    lyricsToggleBtn: $("lyricsToggleBtn"),
    vinylFxBtn: $("vinylFxBtn"),
    synthFxBtn: $("synthFxBtn"),
    radioFxBtn: $("radioFxBtn"),
    studioBtn: $("studioBtn"),
    studioBadgeDot: $("studioBadgeDot"),
    studioPanel: $("studioPanel"),
    studioCloseBtn: $("studioCloseBtn"),
    spectrumBox: $("spectrumBox"),
    spectrumCanvas: $("spectrumCanvas"),
    loudnessNormBtn: $("loudnessNormBtn"),
    spectrumToggleBtn: $("spectrumToggleBtn"),
    eqPresetBtns: Array.from(document.querySelectorAll(".eq-preset-btn")),
    eqPreamp: $("eqPreamp"),
    eqPreampVal: $("eqPreampVal"),
    eqBass: $("eqBass"),
    eqBassVal: $("eqBassVal"),
    eqMid: $("eqMid"),
    eqMidVal: $("eqMidVal"),
    eqTreble: $("eqTreble"),
    eqTrebleVal: $("eqTrebleVal"),
    vinylMixRange: $("vinylMixRange"),
    vinylMixVal: $("vinylMixVal"),
    synthMixRange: $("synthMixRange"),
    synthMixVal: $("synthMixVal"),
    radioMixRange: $("radioMixRange"),
    radioMixVal: $("radioMixVal"),
    radioTuningMeta: $("radioTuningMeta"),
    radioBandBtns: Array.from(document.querySelectorAll(".radio-band-btn")),
    radioNoiseBtns: Array.from(document.querySelectorAll(".radio-noise-btn")),
    radioNoiseRange: $("radioNoiseRange"),
    radioNoiseVal: $("radioNoiseVal"),
    ambientStatusMeta: $("ambientStatusMeta"),
    ambientModeBtns: Array.from(document.querySelectorAll(".ambient-mode-btn")),
    ambientLevelRange: $("ambientLevelRange"),
    ambientLevelVal: $("ambientLevelVal"),
    themeStatusMeta: $("themeStatusMeta"),
    themeModeBtns: Array.from(document.querySelectorAll(".theme-mode-btn")),
    speedBtns: Array.from(document.querySelectorAll(".studio-pill-btn[data-speed]")),
    crossfadeBtns: Array.from(document.querySelectorAll(".studio-pill-btn[data-xfade]")),
    sleepBtns: Array.from(document.querySelectorAll(".studio-pill-btn[data-sleep]")),
    sleepStatusText: $("sleepStatusText"),
    abSetABtn: $("abSetABtn"),
    abSetBBtn: $("abSetBBtn"),
    abToggleBtn: $("abToggleBtn"),
    abClearBtn: $("abClearBtn"),
    abReadout: $("abReadout"),
    shareTrackBtn: $("shareTrackBtn"),
    shareStatus: $("shareStatus"),
    swCacheInfo: $("swCacheInfo"),
    clearAudioCacheBtn: $("clearAudioCacheBtn"),
    exportProfileBtn: $("exportProfileBtn"),
    importProfileBtn: $("importProfileBtn"),
    importProfileInput: $("importProfileInput"),
    queueToggleBtn: $("queueToggleBtn"),
    queueCountBadge: $("queueCountBadge"),
    queueBackdrop: $("queueBackdrop"),
    queueDrawer: $("queueDrawer"),
    queueDrawerTitle: $("queueDrawerTitle"),
    queueReshuffleBtn: $("queueReshuffleBtn"),
    queueClearUpcomingBtn: $("queueClearUpcomingBtn"),
    queueCloseBtn: $("queueCloseBtn"),
    queueList: $("queueList"),
    queueEmpty: $("queueEmpty"),
    playerTrack: document.querySelector(".player-track"),
    coverArt: $("coverArt"),
    trackTitle: $("trackTitle"),
    trackSub: $("trackSub"),
    playBtn: $("playBtn"),
    iconPlay: $("iconPlay"),
    iconPause: $("iconPause"),
    prevBtn: $("prevBtn"),
    nextBtn: $("nextBtn"),
    shuffleBtn: $("shuffleBtn"),
    repeatBtn: $("repeatBtn"),
    muteBtn: $("muteBtn"),
    seek: $("seek"),
    volume: $("volume"),
    curTime: $("curTime"),
    durTime: $("durTime"),
    settingsModal: $("settingsModal"),
    settingsForm: $("settingsForm"),
    closeModalBtn: $("closeModalBtn"),
    resetSettingsBtn: $("resetSettingsBtn"),
    r2FieldsWrap: $("r2FieldsWrap"),
    githubFieldsWrap: $("githubFieldsWrap"),
    setR2Url: $("setR2Url"),
    setR2Key: $("setR2Key"),
    r2QuotaDetails: $("r2QuotaDetails"),
    r2QuotaBadge: $("r2QuotaBadge"),
    r2QuotaSummary: $("r2QuotaSummary"),
    refreshR2QuotaBtn: $("refreshR2QuotaBtn"),
    r2QuotaGrid: $("r2QuotaGrid"),
    quotaDailyBar: $("quotaDailyBar"),
    quotaDailyVal: $("quotaDailyVal"),
    quotaClassBBar: $("quotaClassBBar"),
    quotaClassBVal: $("quotaClassBVal"),
    quotaClassABar: $("quotaClassABar"),
    quotaClassAVal: $("quotaClassAVal"),
    quotaStorageBar: $("quotaStorageBar"),
    quotaStorageVal: $("quotaStorageVal"),
    setOwner: $("setOwner"),
    setRepo: $("setRepo"),
    setBranch: $("setBranch"),
    setPath: $("setPath"),
    setToken: $("setToken"),
    formError: $("formError"),
    toast: $("toast"),
  };

  const DEFAULT_COVER = els.coverArt.getAttribute("src");
  if (els.coverArt) {
    els.coverArt.addEventListener("error", () => {
      if (els.coverArt.getAttribute("src") !== DEFAULT_COVER) {
        els.coverArt.src = DEFAULT_COVER;
      }
    });
  }

  let tracks = [];
  let covers = new Map();
  let trackIdxByUrl = new Map();
  let filteredTracks = [];
  let order = [];
  let pos = -1;
  let currentIndex = -1;
  let activePlaylistEl = null;
  let rovingPlaylistEntry = null;

  let shuffle = storageGet(KEYS.SHUFFLE, "0") === "1";
  let repeat = storageGet(KEYS.REPEAT, "none");
  let view = storageGet(KEYS.VIEW, "genre");
  let laufeyZoneView = "album";
  let tfrZoneView = "album";
  let christmasZoneView = "album";
  let festiveSnowPref = storageGet(KEYS.FESTIVE_FX, "1") !== "0";
  let snowFlakesBuilt = false;
  let activeGenre = "all";
  let shelfCategory = "all";
  let shelfTabsApi = null;

  function isLaufeyFilterId(g) {
    return typeof g === "string" && g.indexOf(COLLECTION_ALBUM_PREFIX) === 0;
  }

  function isTfrFilterId(g) {
    return typeof g === "string" && g.indexOf(COLLECTION_TFR_PREFIX) === 0;
  }

  function isChristmasFilterId(g) {
    return typeof g === "string" && g.indexOf(COLLECTION_CHRISTMAS_PREFIX) === 0;
  }

  function getEffectiveView() {
    if (shelfCategory === "laufey") return laufeyZoneView;
    if (shelfCategory === "tfr") return tfrZoneView;
    if (shelfCategory === "christmas") return christmasZoneView;
    return view;
  }

  function syncViewToggleUI(targetView) {
    if (!els.viewToggle) return;
    els.viewToggle.querySelectorAll("button").forEach((b) => {
      setPressedButtonState(b, b.dataset.view === targetView);
    });
  }

  let isSeeking = false;
  let lastVolume = 100;
  let baseVolume = 1.0;
  let fallbackGainFactor = 1.0;
  let errorStreak = 0;

  let pendingSeekSec = 0;
  let pendingFadeInMs = 0;
  let initialDeepLinkHandled = false;
  let lastShownCurSec = -1;
  let inTailFade = false;
  let lastQueueTrigger = null;

  // 智能预加载状态（复用单个离屏 Audio）
  let preloadAudioEl = null;
  let preloadTimer = null;
  let preloadAbortTimer = null;
  let swCacheTimer = null;
  let activePreloadUrl = "";
  const preloadedUrls = new Set();
  const swCachedUrls = new Set();

  // Keyed DOM 复用缓存，避免过滤、收藏、重排队列时重建节点树
  const playlistRowCache = new Map();
  const queueRowCache = new Map();

  const audio = els.audio;
  audio.volume = baseVolume;

  /* ---------------- module wiring ---------------- */

  let toastTimer = null;
  function toast(msg, isError) {
    els.toast.textContent = msg;
    els.toast.classList.toggle("error", !!isError);
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, 2600);
  }

  function applyEffectiveVolume() {
    const vol = Math.max(0, Math.min(1, baseVolume * fallbackGainFactor));
    audio.volume = vol;
  }

  const audioFx = ns.createAudioFxController({
    audio,
    vinylBtn: els.vinylFxBtn,
    synthBtn: els.synthFxBtn,
    radioBtn: els.radioFxBtn,
    toast,
    getBaseVolume: () => baseVolume,
    onFallbackGainChange: (factor) => {
      fallbackGainFactor = factor;
      applyEffectiveVolume();
    },
  });

  const userState = ns.createUserStateController({
    onSleepFade: (factor) => audioFx.setSleepFadeFactor(factor),
    onSleepExpire: () => {
      if (!audio.paused) audio.pause();
      if (currentIndex !== -1 && tracks[currentIndex]) {
        userState.saveResume(tracks[currentIndex].url, audio.currentTime || 0, tracks[currentIndex].title, true);
      }
      toast("晚安：睡眠定时已温柔暂停播放");
    },
  });

  const lyricsCtrl = ns.createLyricsController({
    audio,
    els,
    getCurrentTrack: () => (currentIndex !== -1 ? tracks[currentIndex] : null),
    defaultTrackSub,
    safePlay,
    toast,
    onSeekToTime: (sec) => {
      const target = Math.max(0, Number(sec) || 0);
      if (isFinite(audio.duration) || audio.readyState >= 1) {
        audio.currentTime = target;
      } else {
        pendingSeekSec = target;
        els.curTime.textContent = fmtTime(target);
        lastShownCurSec = Math.floor(target);
      }
    },
    onBeforeMobileOpen: () => {
      closeQueueDrawer(false);
      if (studioCtrl && studioCtrl.isOpen()) studioCtrl.closeStudio(false);
    },
  });

  const studioCtrl = ns.createStudioController({
    audio,
    els,
    audioFx,
    userState,
    getCurrentTrack: () => (currentIndex !== -1 ? tracks[currentIndex] : null),
    syncSlider,
    toast,
    onBeforeOpen: () => closeQueueDrawer(false),
    onClearAudioCache: () => swCachedUrls.clear(),
    onAmbientChange: () => syncChristmasAtmosphere(),
    onCrossfadeChange: (sec) => {
      if (sec <= 0) {
        const hadFade = inTailFade || pendingFadeInMs > 0;
        pendingFadeInMs = 0;
        if (hadFade) {
          inTailFade = false;
          audioFx.setTransitionFadeFactor(1, true);
        }
      }
    },
  });

  const libraryLoader = ns.createLibraryLoader({
    els,
    toast,
    onApplyLibrary: applyLibrary,
    onLoadingChange: setLoading,
    onBannerChange: showBanner,
    onBeforeModalOpen: () => {
      closeQueueDrawer(false);
      lyricsCtrl.closeMobile(false);
      if (studioCtrl.isOpen()) studioCtrl.closeStudio(false);
    },
    onSettingsResetFilter: () => {
      activeGenre = "all";
      shelfCategory = "all";
      syncViewToggleUI(getEffectiveView());
      if (shelfTabsApi) shelfTabsApi.sync(false);
    },
    onExternalLyricsChange: (cfg) => {
      lyricsCtrl.setExternalLyricsSource(cfg.r2Url, cfg.r2Key, cfg.sourceMode);
    },
    onForceReload: () => lyricsCtrl.reloadCatalog(),
  });

  /* ---------------- library apply & shelf ---------------- */

  function setLoading(on) {
    if (on) {
      const li = document.createElement("li");
      li.className = "spinner-item";
      li.setAttribute("role", "status");
      li.setAttribute("aria-label", "正在加载曲库");
      const sp = document.createElement("div");
      sp.className = "spinner";
      sp.setAttribute("aria-hidden", "true");
      li.appendChild(sp);
      els.playlist.replaceChildren(li);
      els.trackCount.textContent = "加载中…";
      els.emptyState.hidden = true;
    } else {
      const sp = els.playlist.querySelector(".spinner-item, .spinner");
      if (sp) {
        sp.remove();
        if (!els.playlist.children.length && tracks.length) {
          applyFilter();
        }
      }
    }
  }

  function showBanner(show, st) {
    const s = st || libraryLoader.getSettings();
    els.banner.hidden = !show;
    if (show) {
      const hasR2 = !!(s.r2Url && (s.sourceMode === "r2" || s.sourceMode === "hybrid"));
      const hasGh = !!(s.owner && s.repo && s.sourceMode !== "r2");
      if (hasR2 || hasGh) {
        els.bannerTitle.textContent = "音乐列表加载失败";
        els.bannerSub.textContent = "请检查网络或 Cloudflare R2 网关配置后重试，也可在右上角设置中切换数据源";
        els.bannerCta.textContent = "重试";
      } else {
        els.bannerTitle.textContent = "设置你的音乐数据源";
        els.bannerSub.textContent = "填入 GitHub 仓库或 Cloudflare R2 网关地址即可在线播放";
        els.bannerCta.textContent = "打开设置";
      }
    }
  }

  function applyLibrary(data) {
    const oldTracks = tracks;
    tracks = (data.tracks || []).map((t) => {
      const genre = inferGenre(t.artist, t.genre, t.url || t.path);
      const next = Object.assign({}, t, { genre });
      next._searchKey = buildSearchKey(next);
      next._canonKey = canonicalTrackKey(next.url);
      next._genreRank = genreRank(genre || "其他典藏");
      next._laufeyAlbum = isLaufeyTrack(next) ? canonicalLaufeyAlbum(next) : "";
      next._tfrStation = inferTfrStation(next);
      next._christmasAlbum = inferChristmasAlbum(next);
      next._trackNo = Number(next.trackNo) || 0;
      return next;
    });
    covers = data.covers instanceof Map ? data.covers : new Map(data.covers || []);
    trackIdxByUrl = new Map(tracks.map((t, i) => [t._canonKey, i]));

    // 清理已下线曲目的 DOM 缓存，同时保留现存节点的 DOM 引用与用户持久化收藏/历史（避免切源或网关暂退时误删）
    playlistRowCache.forEach((_, urlKey) => {
      if (!trackIdxByUrl.has(urlKey)) playlistRowCache.delete(urlKey);
    });

    const remap = (i) => {
      const t = oldTracks[i];
      const key = t ? (t._canonKey || canonicalTrackKey(t.url)) : "";
      return key && trackIdxByUrl.has(key) ? trackIdxByUrl.get(key) : -1;
    };
    if (currentIndex !== -1) currentIndex = remap(currentIndex);
    order = order.map(remap).filter((i) => i !== -1);
    pos = currentIndex !== -1 ? order.indexOf(currentIndex) : -1;

    const isPersonalGenre = activeGenre === COLLECTION_FAVORITES || activeGenre === COLLECTION_RECENT;
    const isAlbumGenre = isLaufeyFilterId(activeGenre);
    const isTfrGenre = isTfrFilterId(activeGenre);
    const isChristmasGenre = isChristmasFilterId(activeGenre);
    const targetAlbumId = isAlbumGenre ? activeGenre.slice(COLLECTION_ALBUM_PREFIX.length) : "";
    const targetTfrId = isTfrGenre ? activeGenre.slice(COLLECTION_TFR_PREFIX.length) : "";
    const targetChristmasId = isChristmasGenre ? activeGenre.slice(COLLECTION_CHRISTMAS_PREFIX.length) : "";
    if (
      activeGenre !== "all" &&
      !isPersonalGenre &&
      !(isAlbumGenre && tracks.some((t) => t._laufeyAlbum === targetAlbumId)) &&
      !(isTfrGenre && tracks.some((t) => t._tfrStation === targetTfrId)) &&
      !(isChristmasGenre && tracks.some((t) => t._christmasAlbum === targetChristmasId)) &&
      !tracks.some((t) => (t.genre || "其他典藏") === activeGenre)
    ) {
      activeGenre = "all";
    }

    if (!tracks.length) {
      filteredTracks = [];
      activePlaylistEl = null;
      els.genreShelf.hidden = true;
      els.genreStage.hidden = true;
      els.emptyState.hidden = false;
      els.playlist.replaceChildren();
      renderCount();
      updateLocateBtn();
      updateQueueUI();
      return;
    }

    renderGenreShelf();
    applyFilter();
    updateQueueUI();
    setLoading(false);

    if (!initialDeepLinkHandled) {
      const matchedShare = applyShareHash(window.location.hash);
      if (matchedShare) {
        initialDeepLinkHandled = true;
      } else if (!parseTrackShareHash(window.location.hash)) {
        initialDeepLinkHandled = true;
        handleStartupTarget();
      }
    }
  }

  function getReachablePersonalCounts() {
    let favCnt = 0;
    let recCnt = 0;
    userState.getFavoriteUrls().forEach((u) => { if (trackIdxByUrl.has(u)) favCnt++; });
    userState.getRecentUrls().forEach((u) => { if (trackIdxByUrl.has(u)) recCnt++; });
    return { favCnt, recCnt };
  }

  const SNOW_FLAKES_SPEC = [
    [4, 4, 11.5, -1.2, 18], [9, 6, 13.8, -4.6, -14], [14, 3, 15.2, -7.4, 22], [19, 5, 10.8, -2.5, -18],
    [24, 4, 12.6, -9.1, 16], [29, 7, 14.4, -5.8, -20], [34, 4, 11.2, -3.3, 14], [39, 5, 16.0, -8.2, -16],
    [44, 3, 13.1, -0.7, 20], [49, 6, 11.9, -6.4, -15], [54, 4, 14.8, -10.5, 18], [59, 5, 12.3, -4.1, -22],
    [64, 6, 15.5, -2.0, 15], [69, 3, 10.9, -7.9, -18], [74, 5, 13.6, -5.2, 20], [79, 4, 12.4, -11.3, -14],
    [84, 6, 14.9, -3.8, 16], [89, 3, 11.6, -8.6, -19], [94, 5, 13.2, -1.9, 14], [97, 4, 15.7, -6.9, -17],
    [12, 5, 14.1, -12.0, 12], [27, 4, 16.4, -6.0, -12], [46, 5, 12.8, -9.8, 16], [62, 4, 11.4, -4.8, -16],
    [77, 6, 14.6, -1.5, 18], [91, 4, 13.9, -7.1, -14],
  ];

  function ensureSnowFlakes() {
    if (snowFlakesBuilt || !els.festiveSnowLayer) return;
    snowFlakesBuilt = true;
    const frag = document.createDocumentFragment();
    for (let i = 0; i < SNOW_FLAKES_SPEC.length; i++) {
      const [x, sz, dur, delay, drift] = SNOW_FLAKES_SPEC[i];
      const sp = document.createElement("span");
      sp.className = "snow-flake";
      sp.style.setProperty("--snow-x", x + "%");
      sp.style.setProperty("--snow-size", sz + "px");
      sp.style.setProperty("--snow-dur", dur + "s");
      sp.style.setProperty("--snow-delay", delay + "s");
      sp.style.setProperty("--snow-drift", drift + "px");
      frag.appendChild(sp);
    }
    els.festiveSnowLayer.replaceChildren(frag);
  }

  function syncChristmasAtmosphere() {
    const inChristmas = shelfCategory === "christmas" && tracks.some((t) => !!t._christmasAlbum);
    const snowActive = inChristmas && festiveSnowPref;
    if (document.body && document.body.classList) {
      document.body.classList.toggle("in-christmas-zone", inChristmas);
      document.body.classList.toggle("christmas-snow-on", snowActive);
      document.body.classList.toggle("is-page-hidden", !!(typeof document !== "undefined" && document.hidden));
    }
    if (els.parlorOrnamentText) {
      els.parlorOrnamentText.textContent = inChristmas
        ? "\u2744 WINTER SALON \u00B7 \u7EF4\u591A\u5229\u4E9A\u51AC\u65E5\u5723\u8BDE\u6C99\u9F99 \u2744"
        : "\u2766 CURATED RECORD COLLECTIONS \u00B7 \u98CE\u683C\u6B4C\u5355 \u2766";
    }
    if (els.christmasAtmosphereBar) {
      els.christmasAtmosphereBar.hidden = !inChristmas;
    }
    if (els.festiveSnowLayer) {
      if (snowActive) ensureSnowFlakes();
      els.festiveSnowLayer.hidden = !snowActive;
    }
    if (els.festiveSnowToggleBtn) {
      setPressedButtonState(els.festiveSnowToggleBtn, festiveSnowPref);
      els.festiveSnowToggleBtn.textContent = festiveSnowPref ? "\u2744 \u98D8\u96EA\u5FAE\u6548\uFF1A\u5F00" : "\u2744 \u98D8\u96EA\u5FAE\u6548\uFF1A\u5173";
    }
    if (els.christmasFireplaceBtn) {
      const amb = typeof audioFx.getAmbientState === "function" ? audioFx.getAmbientState() : { mode: "off" };
      const fireOn = !!(amb && amb.mode === "fireplace");
      setPressedButtonState(els.christmasFireplaceBtn, fireOn);
      els.christmasFireplaceBtn.textContent = fireOn ? "\uD83D\uDD25 \u6696\u7089\u58C1\u7089\u58F0\uFF1A\u5F00" : "\uD83D\uDD25 \u6696\u7089\u58C1\u7089\u58F0\uFF1A\u5173";
    }
  }

  function updateShelfTabCounts(counts, laufeyAlbumCount, tfrStationCount, christmasAlbumCount) {
    if (!els.genreShelfTabs) return;
    let salonGenres = 0;
    let militaryGenres = 0;
    GENRE_PRESETS.forEach((p) => {
      if ((counts.get(p.id) || 0) > 0) {
        if (p.category === "military") militaryGenres++;
        else if (p.category === "salon") salonGenres++;
      }
    });
    let extraGenres = 0;
    counts.forEach((cnt, id) => {
      if (cnt > 0 && !GENRE_META.has(id)) extraGenres++;
    });
    const totalGenres = salonGenres + militaryGenres + extraGenres;
    const { favCnt, recCnt } = getReachablePersonalCounts();
    els.genreShelfTabs.hidden = totalGenres === 0 && !tfrStationCount && !laufeyAlbumCount && !christmasAlbumCount;
    els.genreShelfTabs.querySelectorAll(".shelf-tab").forEach((btn) => {
      const catId = btn.dataset.category;
      if (catId === "all") btn.textContent = "全部专区 (" + (totalGenres + 2) + ")";
      else if (catId === "personal") btn.textContent = "\u2665 我的雅集 (" + favCnt + (recCnt ? "+" + recCnt : "") + ")";
      else if (catId === "salon") btn.textContent = "\uD83C\uDFB7 沙龙流派 (" + salonGenres + ")";
      else if (catId === "military") btn.textContent = "\uD83C\uDFBA 国歌军乐 (" + militaryGenres + ")";
      else if (catId === "tfr") {
        btn.hidden = !tfrStationCount;
        btn.textContent = "\uD83D\uDD25 TFR 专区 (" + (tfrStationCount || 0) + ")";
      } else if (catId === "laufey") {
        btn.hidden = !laufeyAlbumCount;
        btn.textContent = "\uD83C\uDFBB Laufey 专区 (" + (laufeyAlbumCount || 0) + ")";
      } else if (catId === "christmas") {
        btn.hidden = !christmasAlbumCount;
        btn.textContent = "\uD83C\uDF84 圣诞专区 (" + (christmasAlbumCount || 0) + ")";
      }
    });
  }

  function updatePersonalShelfCountsInPlace() {
    const { favCnt, recCnt } = getReachablePersonalCounts();
    if (els.genreShelfTabs) {
      const pTab = els.genreShelfTabs.querySelector('.shelf-tab[data-category="personal"]');
      if (pTab) pTab.textContent = "\u2665 我的雅集 (" + favCnt + (recCnt ? "+" + recCnt : "") + ")";
    }
    const favCardCount = els.genreShelf.querySelector('.genre-card[data-genre="' + COLLECTION_FAVORITES + '"] .genre-card-count');
    if (favCardCount) favCardCount.textContent = favCnt + " 首";
    const recCardCount = els.genreShelf.querySelector('.genre-card[data-genre="' + COLLECTION_RECENT + '"] .genre-card-count');
    if (recCardCount) recCardCount.textContent = recCnt + " 首";
  }

  function collectGenreItems() {
    const counts = new Map();
    const laufeyAlbumCounts = new Map();
    const laufeyAlbumCovers = new Map();
    const tfrStationCounts = new Map();
    const tfrStationCovers = new Map();
    const christmasAlbumCounts = new Map();
    const christmasAlbumCovers = new Map();
    let hasAnyGenre = false;
    let salonTrackCount = 0;
    let militaryTrackCount = 0;
    let laufeyTrackCount = 0;
    let tfrTrackCount = 0;
    let christmasTrackCount = 0;
    tracks.forEach((t) => {
      if (t.genre) hasAnyGenre = true;
      const g = t.genre || "其他典藏";
      const gCat = genreCategory(g);
      counts.set(g, (counts.get(g) || 0) + 1);
      if (gCat === "military") militaryTrackCount++;
      else if (gCat !== "tfr") salonTrackCount++;
      if (t._laufeyAlbum) {
        laufeyTrackCount++;
        laufeyAlbumCounts.set(t._laufeyAlbum, (laufeyAlbumCounts.get(t._laufeyAlbum) || 0) + 1);
        if (!laufeyAlbumCovers.has(t._laufeyAlbum)) {
          const cov = t.cover || libraryLoader.lookupCover(covers, t.dir);
          if (cov) laufeyAlbumCovers.set(t._laufeyAlbum, cov);
        }
      }
      if (t._tfrStation) {
        tfrTrackCount++;
        tfrStationCounts.set(t._tfrStation, (tfrStationCounts.get(t._tfrStation) || 0) + 1);
        if (!tfrStationCovers.has(t._tfrStation)) {
          const cov = t.cover || libraryLoader.lookupCover(covers, t.dir);
          if (cov) tfrStationCovers.set(t._tfrStation, cov);
        }
      }
      if (t._christmasAlbum) {
        christmasTrackCount++;
        christmasAlbumCounts.set(t._christmasAlbum, (christmasAlbumCounts.get(t._christmasAlbum) || 0) + 1);
        if (!christmasAlbumCovers.has(t._christmasAlbum)) {
          const cov = t.cover || libraryLoader.lookupCover(covers, t.dir);
          if (cov) christmasAlbumCovers.set(t._christmasAlbum, cov);
        }
      }
    });
    const laufeyAlbumCount = laufeyAlbumCounts.size;
    const tfrStationCount = tfrStationCounts.size;
    const christmasAlbumCount = christmasAlbumCounts.size;
    if (
      (shelfCategory === "laufey" && laufeyTrackCount === 0) ||
      (shelfCategory === "tfr" && tfrTrackCount === 0) ||
      (shelfCategory === "christmas" && christmasTrackCount === 0)
    ) {
      shelfCategory = "all";
      if (isLaufeyFilterId(activeGenre) || isTfrFilterId(activeGenre) || isChristmasFilterId(activeGenre)) {
        activeGenre = "all";
      }
      syncViewToggleUI(getEffectiveView());
      if (shelfTabsApi && typeof shelfTabsApi.sync === "function") {
        shelfTabsApi.sync(false);
      }
    }
    updateShelfTabCounts(counts, laufeyAlbumCount, tfrStationCount, christmasAlbumCount);
    syncChristmasAtmosphere();
    if (!hasAnyGenre && shelfCategory !== "personal" && shelfCategory !== "laufey" && shelfCategory !== "tfr" && shelfCategory !== "christmas") return [];

    if (shelfCategory === "christmas") {
      if (!christmasTrackCount) return [];
      const xmasItems = [
        {
          id: "all",
          category: "christmas",
          flag: "\uD83C\uDF84",
          name: "全部圣诞精选",
          sub: christmasAlbumCount + " 张冬日圣诞特辑 · 共 " + christmasTrackCount + " 首",
          seal: "#9c2b2b",
          desc: "纯正欧美黄金岁月圣诞爵士、现代圣诞流行金曲、西方古典《胡桃夹子》管弦，以及零重复双链的《A Very Laufey Holiday》圣诞特辑。",
          count: christmasTrackCount,
        },
      ];
      CHRISTMAS_ALBUMS.forEach((al) => {
        const cnt = christmasAlbumCounts.get(al.id) || 0;
        if (cnt > 0) {
          xmasItems.push({
            id: COLLECTION_CHRISTMAS_PREFIX + al.id,
            category: "christmas",
            flag: al.flag || "",
            name: al.id,
            sub: (al.year ? al.year + " · " : "") + al.zh,
            seal: al.seal,
            desc: al.desc,
            cover: christmasAlbumCovers.get(al.id) || "",
            count: cnt,
          });
        }
        christmasAlbumCounts.delete(al.id);
      });
      christmasAlbumCounts.forEach((cnt, alId) => {
        if (cnt > 0) {
          xmasItems.push({
            id: COLLECTION_CHRISTMAS_PREFIX + alId,
            category: "christmas",
            name: alId,
            sub: "圣诞特辑",
            seal: "#9c2b2b",
            desc: "圣诞季冬日曲目精选。",
            cover: christmasAlbumCovers.get(alId) || "",
            count: cnt,
          });
        }
      });
      return xmasItems;
    }

    if (shelfCategory === "tfr") {
      if (!tfrTrackCount) return [];
      const tfrItems = [
        {
          id: "all",
          category: "tfr",
          flag: "\uD83D\uDD25",
          name: "TFR 全部电台与原声",
          sub: tfrStationCount + " 个模组电台与 OST 专辑 · 共 " + tfrTrackCount + " 首",
          seal: "#b91c1c",
          desc: "完整收录《钢铁雄心4：烈焰升腾》(The Fire Rises) 官方原声、当代解放军新军歌以及东方之星、Vesna、Deti Dekabrya、Majestic Europe、KISS、Urban Currents、Moshi Moshi 等全部阵营电台。",
          count: tfrTrackCount,
        },
      ];
      TFR_STATIONS.forEach((st) => {
        const cnt = tfrStationCounts.get(st.id) || 0;
        if (cnt > 0) {
          tfrItems.push({
            id: COLLECTION_TFR_PREFIX + st.id,
            category: "tfr",
            flag: st.flag || "",
            name: st.id,
            sub: st.zh,
            seal: st.seal,
            desc: st.desc,
            cover: tfrStationCovers.get(st.id) || "",
            count: cnt,
          });
        }
        tfrStationCounts.delete(st.id);
      });
      tfrStationCounts.forEach((cnt, stId) => {
        if (cnt > 0) {
          tfrItems.push({
            id: COLLECTION_TFR_PREFIX + stId,
            category: "tfr",
            name: stId,
            sub: "TFR 模组电台精选",
            seal: "#991b1b",
            desc: "TFR 阵营电台曲目合集。",
            cover: tfrStationCovers.get(stId) || "",
            count: cnt,
          });
        }
      });
      return tfrItems;
    }

    if (shelfCategory === "laufey") {
      if (!laufeyTrackCount) return [];
      const laufeyItems = [
        {
          id: "all",
          category: "laufey",
          flag: "\uD83C\uDFBB",
          name: "Laufey 全部专辑",
          sub: laufeyAlbumCount + " 张官方专辑与现场典藏 · 按专辑归档",
          seal: "#b85668",
          desc: "完整收录冰岛华裔爵士名伶 Laufey 历年录音室专辑、豪华版、冰岛/好莱坞碗交响现场及圣诞/合作单曲。",
          count: laufeyTrackCount,
        },
      ];
      LAUFEY_ALBUMS.forEach((al) => {
        const cnt = laufeyAlbumCounts.get(al.id) || 0;
        if (cnt > 0) {
          laufeyItems.push({
            id: COLLECTION_ALBUM_PREFIX + al.id,
            category: "laufey",
            name: al.id,
            sub: (al.year ? al.year + " · " : "") + al.zh,
            seal: al.seal,
            desc: al.desc,
            cover: laufeyAlbumCovers.get(al.id) || "",
            count: cnt,
          });
        }
        laufeyAlbumCounts.delete(al.id);
      });
      laufeyAlbumCounts.forEach((cnt, alId) => {
        if (cnt > 0) {
          laufeyItems.push({
            id: COLLECTION_ALBUM_PREFIX + alId,
            category: "laufey",
            name: alId,
            sub: "Laufey 典藏专辑",
            seal: "#b85668",
            desc: "Laufey 专辑曲目精选。",
            cover: laufeyAlbumCovers.get(alId) || "",
            count: cnt,
          });
        }
      });
      return laufeyItems;
    }

    const { favCnt, recCnt } = getReachablePersonalCounts();
    const favItem = {
      id: COLLECTION_FAVORITES,
      category: "personal",
      flag: "\u2665",
      name: "我的珍藏",
      sub: "私人收藏黑胶歌单 (快捷键 F)",
      seal: "#9f1239",
      desc: "随手加心收藏的心水曲目，自动持久化于本地唱片柜。",
      count: favCnt,
    };
    const recItem = {
      id: COLLECTION_RECENT,
      category: "personal",
      flag: "\u23F2",
      name: "最近聆听",
      sub: "近 45 首留声落针足迹",
      seal: "#b45309",
      desc: "按最近一次完整落针顺序排列，方便迅速寻回方才的旋律。",
      count: recCnt,
    };

    if (shelfCategory === "personal") {
      return [favItem, recItem];
    }

    let summaryItem;
    const salonGenreCount = GENRE_PRESETS.filter((p) => p.category === "salon" && counts.has(p.id)).length;
    const totalGenreCount = Array.from(counts.values()).filter((c) => c > 0).length;
    if (shelfCategory === "salon") {
      summaryItem = {
        id: "all",
        category: "salon",
        name: "全部沙龙流派",
        sub: salonGenreCount + " 大维多利亚沙龙唱片集",
        seal: "#c98236",
        desc: "涵盖爵士名伶、交响夜曲、器乐爵士、节奏蓝调、独立与华语摇滚、城市民谣、古典剧场礼乐、暗夜模拟恐怖、世界民谣、银幕经典、都市律动、波萨香颂及当代热门新声。",
        count: salonTrackCount,
      };
    } else if (shelfCategory === "military") {
      summaryItem = {
        id: "all",
        category: "military",
        name: "全部国歌军乐",
        sub: "中 · 美 · 俄 · 法 · 德 · 日 · 英 七国军礼典藏",
        seal: "#b91c1c",
        desc: "汇集中国、美国、俄罗斯、法国、德国、日本与英国七国庄严国歌与历史经典行进军乐。",
        count: militaryTrackCount,
      };
    } else {
      summaryItem = {
        id: "all",
        category: "all",
        name: "全部馆藏",
        sub: totalGenreCount + " 大专区完整唱片库",
        seal: "#d4a64a",
        desc: "留声机全馆典藏唱片，涵盖爵士、摇滚、古典沙龙、模拟恐怖、世界民谣、银幕经典、都市律动、波萨香颂、热门新声及七国国歌军乐特辑。",
        count: tracks.length,
      };
    }

    const items = [summaryItem];
    if (shelfCategory === "all") {
      items.push(favItem, recItem);
    }

    GENRE_PRESETS.forEach((p) => {
      const cnt = counts.get(p.id) || 0;
      if (cnt > 0 && p.category !== "tfr" && (shelfCategory === "all" || p.category === shelfCategory)) {
        items.push({
          id: p.id,
          category: p.category,
          flag: p.flag || "",
          name: p.id,
          sub: p.sub,
          seal: p.seal,
          desc: p.desc,
          count: cnt,
        });
      }
      counts.delete(p.id);
    });

    if (shelfCategory === "all" || shelfCategory === "salon") {
      counts.forEach((cnt, id) => {
        if (cnt > 0) {
          items.push({ id, category: "other", name: id, sub: "馆藏曲目精选", seal: "#9e7632", desc: "按曲风归档的唱片合集。", count: cnt });
        }
      });
    }

    return items;
  }

  function renderGenreShelf() {
    const items = collectGenreItems();
    if (!items.length) {
      els.genreShelf.hidden = true;
      els.genreStage.hidden = true;
      return;
    }
    els.genreShelf.hidden = false;
    const frag = document.createDocumentFragment();

    items.forEach((it) => {
      const card = document.createElement("div");
      card.className = "genre-card" + (activeGenre === it.id ? " active" : "");
      card.dataset.genre = it.id;
      card.style.setProperty("--seal", it.seal);

      const mainBtn = document.createElement("button");
      mainBtn.type = "button";
      mainBtn.className = "genre-card-main";
      mainBtn.setAttribute("aria-pressed", activeGenre === it.id ? "true" : "false");

      const disc = document.createElement("span");
      disc.className = "genre-disc" + (it.cover ? " genre-disc-has-art" : "");
      disc.setAttribute("aria-hidden", "true");
      if (it.cover) {
        const img = document.createElement("img");
        img.className = "genre-disc-art";
        img.src = it.cover;
        img.alt = "";
        img.loading = "lazy";
        img.decoding = "async";
        img.addEventListener("error", () => {
          img.remove();
          disc.classList.remove("genre-disc-has-art");
        });
        disc.appendChild(img);
      }

      const body = document.createElement("span");
      body.className = "genre-card-body";

      const top = document.createElement("span");
      top.className = "genre-card-top";

      const name = document.createElement("span");
      name.className = "genre-card-name";
      if (it.flag) {
        const flag = document.createElement("span");
        flag.className = "genre-card-flag";
        flag.textContent = it.flag;
        name.appendChild(flag);
      }
      name.appendChild(document.createTextNode(it.name));

      const count = document.createElement("span");
      count.className = "genre-card-count";
      count.textContent = it.count + " 首";
      top.append(name, count);

      const sub = document.createElement("span");
      sub.className = "genre-card-sub";
      sub.textContent = it.sub;

      body.append(top, sub);
      mainBtn.append(disc, body);
      mainBtn.addEventListener("click", () => {
        selectGenre(activeGenre === it.id && it.id !== "all" ? "all" : it.id);
      });

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "genre-play-btn";
      playBtn.title = "立即播放「" + it.name + "」";
      playBtn.setAttribute("aria-label", "立即播放 " + it.name);
      playBtn.textContent = "\u25B6";
      playBtn.addEventListener("click", () => startGenrePlaylist(it.id, null));

      card.append(mainBtn, playBtn);
      frag.appendChild(card);
    });

    els.genreShelf.replaceChildren(frag);
    renderGenreStage();
  }

  function updateGenreShelfHighlight() {
    els.genreShelf.querySelectorAll(".genre-card").forEach((card) => {
      const on = card.dataset.genre === activeGenre;
      card.classList.toggle("active", on);
      const btn = card.querySelector(".genre-card-main");
      if (btn) btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    renderGenreStage();
  }

  function renderGenreStage() {
    if (activeGenre === "all" || els.genreShelf.hidden) {
      els.genreStage.hidden = true;
      return;
    }
    let meta;
    if (activeGenre === COLLECTION_FAVORITES) {
      meta = { seal: "#9f1239", desc: "私人收藏黑胶歌单（点击曲目右侧桃心或按 F 随时加入/移出）。", title: "我的珍藏" };
    } else if (activeGenre === COLLECTION_RECENT) {
      meta = { seal: "#b45309", desc: "按最近一次聆听顺序保存，最多收录 45 首历史曲目。", title: "最近聆听" };
    } else if (isChristmasFilterId(activeGenre)) {
      const xmasId = activeGenre.slice(COLLECTION_CHRISTMAS_PREFIX.length);
      const xm = CHRISTMAS_ALBUM_META.get(xmasId);
      let xmasCover = "";
      for (let i = 0; i < tracks.length; i++) {
        if (tracks[i]._christmasAlbum === xmasId) {
          xmasCover = tracks[i].cover || libraryLoader.lookupCover(covers, tracks[i].dir);
          if (xmasCover) break;
        }
      }
      meta = {
        seal: xm ? xm.seal : "#9c2b2b",
        desc: xm ? (xm.year ? "[" + xm.year + "] " : "") + xm.desc : "冬日圣诞主题特辑歌单。",
        title: xmasId,
        cover: xmasCover,
      };
    } else if (isTfrFilterId(activeGenre)) {
      const stationId = activeGenre.slice(COLLECTION_TFR_PREFIX.length);
      const sm = TFR_STATION_META.get(stationId);
      let stationCover = "";
      for (let i = 0; i < tracks.length; i++) {
        if (tracks[i]._tfrStation === stationId) {
          stationCover = tracks[i].cover || libraryLoader.lookupCover(covers, tracks[i].dir);
          if (stationCover) break;
        }
      }
      meta = {
        seal: sm ? sm.seal : "#b91c1c",
        desc: sm ? (sm.zh ? "[" + sm.zh + "] " : "") + sm.desc : "TFR 阵营电台典藏歌单。",
        title: stationId,
        cover: stationCover,
      };
    } else if (isLaufeyFilterId(activeGenre)) {
      const albumId = activeGenre.slice(COLLECTION_ALBUM_PREFIX.length);
      const am = LAUFEY_ALBUM_META.get(albumId);
      let albumCover = "";
      for (let i = 0; i < tracks.length; i++) {
        if (tracks[i]._laufeyAlbum === albumId) {
          albumCover = tracks[i].cover || libraryLoader.lookupCover(covers, tracks[i].dir);
          if (albumCover) break;
        }
      }
      meta = {
        seal: am ? am.seal : "#b85668",
        desc: am ? (am.year ? "[" + am.year + "] " : "") + am.desc : "Laufey 专辑典藏歌单。",
        title: albumId,
        cover: albumCover,
      };
    } else {
      const m = GENRE_META.get(activeGenre) || { seal: "#9e7632", desc: "按曲风归档的留声机歌单。" };
      meta = { seal: m.seal, desc: m.desc, title: activeGenre };
    }
    els.genreStage.hidden = false;
    els.genreStage.style.setProperty("--seal", meta.seal);
    if (els.genreStageSeal) {
      els.genreStageSeal.replaceChildren();
      if (meta.cover) {
        const stageImg = document.createElement("img");
        stageImg.src = meta.cover;
        stageImg.alt = "";
        stageImg.decoding = "async";
        stageImg.addEventListener("error", () => stageImg.remove());
        els.genreStageSeal.appendChild(stageImg);
      }
    }
    if (els.clearGenreBtn) {
      els.clearGenreBtn.textContent = shelfCategory === "laufey" ? "全部专辑" : (shelfCategory === "tfr" ? "全部电台" : (shelfCategory === "christmas" ? "全部圣诞专辑" : "返回全馆"));
    }
    els.genreStageTitle.textContent = meta.title;
    els.genreStageDesc.textContent = meta.desc;
  }

  function selectGenre(id) {
    activeGenre = id || "all";
    updateGenreShelfHighlight();
    applyFilter();
  }

  function clearSearchValue() {
    els.searchInput.value = "";
    if (els.searchClearBtn) els.searchClearBtn.hidden = true;
  }

  function startGenrePlaylist(id, forceShuffle) {
    if (!tracks.length) return;
    activeGenre = id || "all";
    clearSearchValue();
    if (forceShuffle !== null) {
      shuffle = !!forceShuffle;
      storageSet(KEYS.SHUFFLE, shuffle ? "1" : "0");
      setPressedButtonState(els.shuffleBtn, shuffle);
    }
    updateGenreShelfHighlight();
    applyFilter();
    if (!filteredTracks.length) {
      toast("该歌单当前暂无曲目", true);
      return;
    }
    errorStreak = 0;
    buildOrder(null);
    playAt(0);
    let label = activeGenre;
    if (activeGenre === COLLECTION_FAVORITES) label = "我的珍藏";
    else if (activeGenre === COLLECTION_RECENT) label = "最近聆听";
    else if (isLaufeyFilterId(activeGenre)) label = activeGenre.slice(COLLECTION_ALBUM_PREFIX.length);
    else if (isTfrFilterId(activeGenre)) label = activeGenre.slice(COLLECTION_TFR_PREFIX.length);
    else if (isChristmasFilterId(activeGenre)) label = activeGenre.slice(COLLECTION_CHRISTMAS_PREFIX.length);
    else if (activeGenre === "all") {
      label = shelfCategory === "laufey" ? "Laufey 全部专辑" : shelfCategory === "tfr" ? "TFR 全部电台与原声" : shelfCategory === "christmas" ? "全部圣诞精选" : shelfCategory === "military" ? "全部国歌军乐" : shelfCategory === "salon" ? "全部沙龙流派" : shelfCategory === "personal" ? "我的雅集" : "全部馆藏";
    }
    toast((shuffle ? "随机起奏：" : "正在播放歌单：") + label);
  }

  els.playGenreBtn.addEventListener("click", () => startGenrePlaylist(activeGenre, false));
  els.shuffleGenreBtn.addEventListener("click", () => startGenrePlaylist(activeGenre, true));
  els.clearGenreBtn.addEventListener("click", () => selectGenre("all"));

  /* ---------------- filtering & keyed playlist rendering ---------------- */

  function applyFilter() {
    const rawQ = els.searchInput.value;
    if (els.searchClearBtn) els.searchClearBtn.hidden = !rawQ;
    const tokens = tokenizeQuery(rawQ);
    filteredTracks = [];

    if (activeGenre === COLLECTION_FAVORITES) {
      userState.getFavoriteUrls().forEach((url) => {
        const idx = trackIdxByUrl.get(canonicalTrackKey(url));
        if (idx === undefined) return;
        const t = tracks[idx];
        if (!tokens.length || matchesSearchTokens(t._searchKey || buildSearchKey(t), tokens)) {
          filteredTracks.push(idx);
        }
      });
    } else if (activeGenre === COLLECTION_RECENT) {
      userState.getRecentUrls().forEach((url) => {
        const idx = trackIdxByUrl.get(canonicalTrackKey(url));
        if (idx === undefined) return;
        const t = tracks[idx];
        if (!tokens.length || matchesSearchTokens(t._searchKey || buildSearchKey(t), tokens)) {
          filteredTracks.push(idx);
        }
      });
    } else {
      const isPersonalTabAll = shelfCategory === "personal" && activeGenre === "all";
      const isLaufeyZone = shelfCategory === "laufey";
      const isTfrZone = shelfCategory === "tfr";
      const isChristmasZone = shelfCategory === "christmas";
      const isAlbumFilter = isLaufeyFilterId(activeGenre);
      const isTfrFilter = isTfrFilterId(activeGenre);
      const isChristmasFilter = isChristmasFilterId(activeGenre);
      const targetAlbum = isAlbumFilter ? activeGenre.slice(COLLECTION_ALBUM_PREFIX.length) : "";
      const targetTfr = isTfrFilter ? activeGenre.slice(COLLECTION_TFR_PREFIX.length) : "";
      const targetChristmas = isChristmasFilter ? activeGenre.slice(COLLECTION_CHRISTMAS_PREFIX.length) : "";
      const favUrls = isPersonalTabAll ? new Set(userState.getFavoriteUrls()) : null;
      const recUrls = isPersonalTabAll ? new Set(userState.getRecentUrls()) : null;

      for (let i = 0; i < tracks.length; i++) {
        const t = tracks[i];
        const g = t.genre || "其他典藏";
        if (isAlbumFilter) {
          if (t._laufeyAlbum !== targetAlbum) continue;
        } else if (isTfrFilter) {
          if (t._tfrStation !== targetTfr) continue;
        } else if (isChristmasFilter) {
          if (t._christmasAlbum !== targetChristmas) continue;
        } else if (activeGenre !== "all") {
          if (g !== activeGenre) continue;
        } else if (isLaufeyZone) {
          if (!t._laufeyAlbum) continue;
        } else if (isTfrZone) {
          if (!t._tfrStation) continue;
        } else if (isChristmasZone) {
          if (!t._christmasAlbum) continue;
        } else if (isPersonalTabAll) {
          const tKey = t._canonKey || canonicalTrackKey(t.url);
          if (!favUrls.has(tKey) && !recUrls.has(tKey)) continue;
        } else if (shelfCategory !== "all") {
          if (genreCategory(g) !== shelfCategory) continue;
        }
        if (!tokens.length || matchesSearchTokens(t._searchKey || buildSearchKey(t), tokens)) {
          filteredTracks.push(i);
        }
      }

      const activeView = getEffectiveView();
      const isZoneSubFiltered = isAlbumFilter || isTfrFilter || isChristmasFilter;
      const isAlbumSort = isZoneSubFiltered || (activeView === "album" && !isPersonalTabAll);
      if (isAlbumSort) {
        filteredTracks.sort((a, b) => {
          const ta = tracks[a];
          const tb = tracks[b];
          const aa = isLaufeyZone
            ? (ta._laufeyAlbum || (ta.album && ta.album.toLowerCase() !== "unknown album" ? ta.album : "单曲与未分辑"))
            : isTfrZone
            ? (ta._tfrStation || (ta.album && ta.album.toLowerCase() !== "unknown album" ? ta.album : "TFR 精选"))
            : isChristmasZone
            ? (ta._christmasAlbum || (ta.album && ta.album.toLowerCase() !== "unknown album" ? ta.album : "冬日圣诞精选"))
            : (ta._laufeyAlbum || (ta.album && ta.album.toLowerCase() !== "unknown album" ? ta.album : "单曲与未分辑"));
          const ab = isLaufeyZone
            ? (tb._laufeyAlbum || (tb.album && tb.album.toLowerCase() !== "unknown album" ? tb.album : "单曲与未分辑"))
            : isTfrZone
            ? (tb._tfrStation || (tb.album && tb.album.toLowerCase() !== "unknown album" ? tb.album : "TFR 精选"))
            : isChristmasZone
            ? (tb._christmasAlbum || (tb.album && tb.album.toLowerCase() !== "unknown album" ? tb.album : "冬日圣诞精选"))
            : (tb._laufeyAlbum || (tb.album && tb.album.toLowerCase() !== "unknown album" ? tb.album : "单曲与未分辑"));
          if (aa !== ab) {
            if (isTfrZone && ta._tfrStation && tb._tfrStation) {
              const rka = tfrStationRank(aa);
              const rkb = tfrStationRank(ab);
              if (rka !== rkb) return rka - rkb;
            } else if (isChristmasZone && ta._christmasAlbum && tb._christmasAlbum) {
              const rka = christmasAlbumRank(aa);
              const rkb = christmasAlbumRank(ab);
              if (rka !== rkb) return rka - rkb;
            } else if (ta._laufeyAlbum && tb._laufeyAlbum) {
              const rka = laufeyAlbumRank(aa);
              const rkb = laufeyAlbumRank(ab);
              if (rka !== rkb) return rka - rkb;
            } else if (ta._laufeyAlbum !== tb._laufeyAlbum && isLaufeyZone) {
              return ta._laufeyAlbum ? -1 : 1;
            }
            return ZH_COLLATOR ? ZH_COLLATOR.compare(aa, ab) : aa.localeCompare(ab, "zh-CN");
          }
          const na = ta._trackNo || 9999;
          const nb = tb._trackNo || 9999;
          if (na !== nb) return na - nb;
          return a - b;
        });
      } else if (activeView === "genre" && !isPersonalTabAll) {
        filteredTracks.sort((a, b) => {
          const ta = tracks[a];
          const tb = tracks[b];
          const ra = ta._genreRank;
          const rb = tb._genreRank;
          if (ra !== rb) return ra - rb;
          const ga = ta.genre || "其他典藏";
          const gb = tb.genre || "其他典藏";
          if (ga !== gb) return ZH_COLLATOR ? ZH_COLLATOR.compare(ga, gb) : ga.localeCompare(gb, "zh-CN");
          return a - b;
        });
      } else if (activeView === "artist" && !isPersonalTabAll) {
        filteredTracks.sort((a, b) => {
          const sa = tracks[a].artist || "";
          const sb = tracks[b].artist || "";
          if (sa !== sb) {
            if (!sa || !sb) return sa ? -1 : 1;
            return ZH_COLLATOR ? ZH_COLLATOR.compare(sa, sb) : sa.localeCompare(sb, "zh-CN");
          }
          return a - b;
        });
      }
    }

    els.emptyState.hidden = !tracks.length || filteredTracks.length > 0;
    renderPlaylist(false);
    updateLocateBtn();
  }

  const debouncedFilter = debounce(applyFilter, 75);

  els.searchInput.addEventListener("input", () => {
    if (els.searchClearBtn) els.searchClearBtn.hidden = !els.searchInput.value;
    debouncedFilter();
  });

  els.searchInput.addEventListener("keydown", (e) => {
    // IME composition guard (including WebKit bug 165004 keyCode === 229 fallback)
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter") {
      e.preventDefault();
      debouncedFilter.flush();
    } else if (e.key === "Escape" && els.searchInput.value) {
      e.stopPropagation();
      debouncedFilter.cancel();
      clearSearchValue();
      applyFilter();
    }
  });

  if (els.searchClearBtn) {
    els.searchClearBtn.addEventListener("click", () => {
      debouncedFilter.cancel();
      clearSearchValue();
      applyFilter();
      els.searchInput.focus();
    });
  }

  function renderCount() {
    const len = filteredTracks.length;
    if (!len) {
      els.trackCount.textContent = "0 首";
      return;
    }
    const activeView = getEffectiveView();
    const isZoneFiltered = isLaufeyFilterId(activeGenre) || isTfrFilterId(activeGenre) || isChristmasFilterId(activeGenre);
    const isPersonalFilter = activeGenre === COLLECTION_FAVORITES || activeGenre === COLLECTION_RECENT || (shelfCategory === "personal" && activeGenre === "all");
    if (!isPersonalFilter && !isZoneFiltered && activeView === "album") {
      const albums = new Set();
      for (let i = 0; i < len; i++) {
        const tr = tracks[filteredTracks[i]];
        const grp = shelfCategory === "tfr"
          ? (tr._tfrStation || (tr.album && tr.album.toLowerCase() !== "unknown album" ? tr.album : "TFR 精选"))
          : shelfCategory === "christmas"
          ? (tr._christmasAlbum || (tr.album && tr.album.toLowerCase() !== "unknown album" ? tr.album : "冬日圣诞精选"))
          : (tr._laufeyAlbum || (tr.album && tr.album.toLowerCase() !== "unknown album" ? tr.album : "单曲与未分辑"));
        albums.add(grp);
      }
      els.trackCount.textContent = len + " 首 · " + albums.size + (shelfCategory === "tfr" ? " 个电台" : shelfCategory === "christmas" ? " 张圣诞专辑" : " 张专辑");
    } else if (activeGenre !== "all" || (!isPersonalFilter && activeView === "artist")) {
      const artists = new Set();
      for (let i = 0; i < len; i++) {
        artists.add(tracks[filteredTracks[i]].artist || "未分类");
      }
      els.trackCount.textContent = len + " 首 · " + artists.size + " 位歌手";
    } else if (activeView === "genre" && shelfCategory !== "personal") {
      const genres = new Set();
      for (let i = 0; i < len; i++) {
        genres.add(tracks[filteredTracks[i]].genre || "其他典藏");
      }
      els.trackCount.textContent = len + " 首 · " + genres.size + " 大风格";
    } else {
      els.trackCount.textContent = len + " 首";
    }
  }

  function formatItemMeta(t, mode) {
    const cleanAlbum = t.album && t.album.toLowerCase() !== "unknown album" ? t.album : "";
    if (mode === "album") {
      const prefix = t._trackNo ? "#" + String(t._trackNo).padStart(2, "0") + " · " : "";
      return prefix + (t.artist || t.genre || "/");
    }
    if (mode === "genre") return t.artist || cleanAlbum || t.dir || "/";
    if (mode === "artist") return cleanAlbum || t.genre || t.dir || "/";
    if (t.artist && t.genre) return t.artist + " · " + t.genre;
    return t.artist || cleanAlbum || t.genre || t.dir || "/";
  }

  function syncRowFavButton(btn, isFav, title) {
    if (!btn) return;
    btn.classList.toggle("is-fav", isFav);
    btn.textContent = isFav ? "\u2665" : "\u2661";
    btn.title = isFav ? "移出我的珍藏" : "加入我的珍藏 (快捷键 F)";
    btn.setAttribute("aria-pressed", isFav ? "true" : "false");
    btn.setAttribute("aria-label", (isFav ? "移出珍藏：" : "收藏：") + title);
  }

  function setRowRovingState(entry, isTarget) {
    if (!entry || !entry.li || entry._roving === isTarget) return;
    const tab = isTarget ? 0 : -1;
    if (entry.playBtn) entry.playBtn.tabIndex = tab;
    if (entry.favBtn) entry.favBtn.tabIndex = tab;
    if (entry.enqueueBtn) entry.enqueueBtn.tabIndex = tab;
    entry._roving = isTarget;
  }

  function updateRowFavState(entry, isFav, title) {
    if (!entry || (entry._fav === isFav && entry._favTitle === title)) return;
    syncRowFavButton(entry.favBtn, isFav, title);
    entry._fav = isFav;
    entry._favTitle = title;
  }

  function getOrCreatePlaylistRow(tIndex, k, mode, tabTargetK) {
    const t = tracks[tIndex];
    const rowKey = t._canonKey || canonicalTrackKey(t.url);
    const isRovingTarget = k === tabTargetK;
    const isFav = userState.isFavorite(t.url);
    const metaText = formatItemMeta(t, mode);
    let entry = playlistRowCache.get(rowKey);

    if (!entry) {
      const li = document.createElement("li");
      li.className = "playlist-item";

      const playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "playlist-play-btn";

      const idxEl = document.createElement("span");
      idxEl.className = "idx";

      const eqEl = document.createElement("span");
      eqEl.className = "eq";
      eqEl.setAttribute("aria-hidden", "true");
      eqEl.append(
        document.createElement("span"),
        document.createElement("span"),
        document.createElement("span")
      );

      const nameEl = document.createElement("span");
      nameEl.className = "name";

      const metaEl = document.createElement("span");
      metaEl.className = "meta";

      playBtn.append(idxEl, eqEl, nameEl, metaEl);

      const favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = "playlist-fav-btn";

      const enqueueBtn = document.createElement("button");
      enqueueBtn.type = "button";
      enqueueBtn.className = "playlist-enqueue-btn";
      enqueueBtn.title = "添加到下一首播放";
      enqueueBtn.textContent = "+";

      li.append(playBtn, favBtn, enqueueBtn);
      entry = {
        li,
        playBtn,
        idxEl,
        eqEl,
        nameEl,
        metaEl,
        favBtn,
        enqueueBtn,
        _idx: -1,
        _posK: -1,
        _roving: null,
        _fav: null,
        _favTitle: null,
        _title: null,
        _meta: null,
      };
      playlistRowCache.set(rowKey, entry);
    }

    if (entry._idx !== tIndex) {
      entry.li.dataset.index = String(tIndex);
      entry._idx = tIndex;
    }
    if (entry._posK !== k) {
      entry.li.dataset.posK = String(k);
      entry.idxEl.textContent = String(k + 1);
      entry._posK = k;
    }
    setRowRovingState(entry, isRovingTarget);

    const isActive = tIndex === currentIndex;
    const isPlaying = isActive && !audio.paused;
    if (entry.li.classList.contains("active") !== isActive) entry.li.classList.toggle("active", isActive);
    if (entry.li.classList.contains("playing") !== isPlaying) entry.li.classList.toggle("playing", isPlaying);
    if (isActive) {
      entry.playBtn.setAttribute("aria-current", "true");
      activePlaylistEl = entry.li;
    } else {
      entry.playBtn.removeAttribute("aria-current");
    }
    if (isRovingTarget) rovingPlaylistEntry = entry;

    if (entry._title !== t.title) {
      entry.nameEl.textContent = t.title;
      entry.enqueueBtn.setAttribute("aria-label", "下一首播放 " + t.title);
      entry._title = t.title;
    }
    if (entry._meta !== metaText) {
      entry.metaEl.textContent = metaText;
      entry._meta = metaText;
    }
    updateRowFavState(entry, isFav, t.title);
    return entry.li;
  }

  function setPlaylistRovingTabIndex(activeLi) {
    if (!activeLi) return;
    if (rovingPlaylistEntry && rovingPlaylistEntry.li !== activeLi) {
      setRowRovingState(rovingPlaylistEntry, false);
    }
    const tIndex = Number(activeLi.dataset.index);
    const nextEntry = (!isNaN(tIndex) && tracks[tIndex])
      ? playlistRowCache.get(tracks[tIndex]._canonKey || canonicalTrackKey(tracks[tIndex].url))
      : null;
    if (nextEntry && nextEntry.li === activeLi) {
      setRowRovingState(nextEntry, true);
      rovingPlaylistEntry = nextEntry;
    } else {
      const playBtn = activeLi.querySelector(".playlist-play-btn");
      const favBtn = activeLi.querySelector(".playlist-fav-btn");
      const enqBtn = activeLi.querySelector(".playlist-enqueue-btn");
      const fallback = { li: activeLi, playBtn, favBtn, enqueueBtn: enqBtn, _roving: null };
      setRowRovingState(fallback, true);
      rovingPlaylistEntry = fallback;
    }
  }

  function renderPlaylist(scrollToActive) {
    renderCount();
    activePlaylistEl = null;
    rovingPlaylistEntry = null;
    const frag = document.createDocumentFragment();
    const activeK = currentIndex !== -1 ? filteredTracks.indexOf(currentIndex) : -1;
    const tabTargetK = activeK !== -1 ? activeK : 0;

    const activeView = getEffectiveView();
    const isZoneFiltered = isLaufeyFilterId(activeGenre) || isTfrFilterId(activeGenre) || isChristmasFilterId(activeGenre);
    const isPersonalView = activeGenre === COLLECTION_FAVORITES || activeGenre === COLLECTION_RECENT || (shelfCategory === "personal" && activeGenre === "all");
    const isAlbumGrouped = activeView === "album" && !isZoneFiltered && !isPersonalView;

    if (isAlbumGrouped) {
      const albumCounts = new Map();
      const isTfrZone = shelfCategory === "tfr";
      const isChristmasZone = shelfCategory === "christmas";
      const resolveAlbumGroup = (t) => isTfrZone
        ? (t._tfrStation || (t.album && t.album.toLowerCase() !== "unknown album" ? t.album : "TFR 精选"))
        : isChristmasZone
        ? (t._christmasAlbum || (t.album && t.album.toLowerCase() !== "unknown album" ? t.album : "冬日圣诞精选"))
        : (t._laufeyAlbum || (t.album && t.album.toLowerCase() !== "unknown album" ? t.album : "单曲与未分辑"));
      filteredTracks.forEach((tIndex) => {
        const al = resolveAlbumGroup(tracks[tIndex]);
        albumCounts.set(al, (albumCounts.get(al) || 0) + 1);
      });
      let lastAlbum = null;
      filteredTracks.forEach((tIndex, k) => {
        const t = tracks[tIndex];
        const al = resolveAlbumGroup(t);
        if (al !== lastAlbum) {
          lastAlbum = al;
          const am = LAUFEY_ALBUM_META.get(al);
          const sm = TFR_STATION_META.get(al);
          const xm = CHRISTMAS_ALBUM_META.get(al);
          const zMeta = sm || xm;
          const yr = (am && am.year) || (xm && xm.year) || (!sm ? t.year : "") || "";
          const hdr = document.createElement("li");
          hdr.className = "playlist-header";
          hdr.textContent = (zMeta && zMeta.flag ? zMeta.flag + " " : "") + al + (yr ? " · " + yr : "") + (zMeta && zMeta.zh ? " · " + zMeta.zh : "") + " (" + albumCounts.get(al) + " 首)";
          frag.appendChild(hdr);
        }
        frag.appendChild(getOrCreatePlaylistRow(tIndex, k, "album", tabTargetK));
      });
    } else if (activeView === "genre" && activeGenre === "all" && shelfCategory !== "personal") {
      const groupCounts = new Map();
      filteredTracks.forEach((tIndex) => {
        const g = tracks[tIndex].genre || "其他典藏";
        groupCounts.set(g, (groupCounts.get(g) || 0) + 1);
      });
      let lastGenre = null;
      filteredTracks.forEach((tIndex, k) => {
        const g = tracks[tIndex].genre || "其他典藏";
        if (g !== lastGenre) {
          lastGenre = g;
          const hdr = document.createElement("li");
          hdr.className = "playlist-header";
          hdr.textContent = g + " (" + groupCounts.get(g) + " 首)";
          frag.appendChild(hdr);
        }
        frag.appendChild(getOrCreatePlaylistRow(tIndex, k, "genre", tabTargetK));
      });
    } else if (activeView === "artist" && !isPersonalView) {
      let lastArtist = null;
      filteredTracks.forEach((tIndex, k) => {
        const artist = tracks[tIndex].artist || "未分类";
        if (artist !== lastArtist) {
          lastArtist = artist;
          const hdr = document.createElement("li");
          hdr.className = "playlist-header";
          hdr.textContent = artist;
          frag.appendChild(hdr);
        }
        frag.appendChild(getOrCreatePlaylistRow(tIndex, k, "artist", tabTargetK));
      });
    } else {
      const itemMode = isZoneFiltered ? "album" : (activeView === "genre" ? "genre" : "flat");
      filteredTracks.forEach((tIndex, k) => {
        frag.appendChild(getOrCreatePlaylistRow(tIndex, k, itemMode, tabTargetK));
      });
    }
    els.playlist.replaceChildren(frag);
    if (scrollToActive) scrollActiveIntoView();
  }

  els.playlist.addEventListener("click", (e) => {
    const favBtn = e.target.closest(".playlist-fav-btn");
    const enqueueBtn = e.target.closest(".playlist-enqueue-btn");
    const li = e.target.closest(".playlist-item");
    if (!li) return;
    setPlaylistRovingTabIndex(li);
    const tIndex = Number(li.dataset.index);
    if (isNaN(tIndex) || !tracks[tIndex]) return;
    if (favBtn) {
      e.stopPropagation();
      toggleTrackFavoriteByIndex(tIndex);
      return;
    }
    if (enqueueBtn) {
      e.stopPropagation();
      enqueueNext(tIndex);
      return;
    }
    playTrackByIndex(tIndex);
  });

  els.playlist.addEventListener("keydown", (e) => {
    const favBtn = e.target.closest(".playlist-fav-btn");
    const enqueueBtn = e.target.closest(".playlist-enqueue-btn");
    const li = e.target.closest(".playlist-item");
    if (!li) return;
    const playBtn = li.querySelector(".playlist-play-btn");

    if (enqueueBtn) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        const fb = li.querySelector(".playlist-fav-btn");
        if (fb) fb.focus();
        else if (playBtn) playBtn.focus();
      }
      return;
    }
    if (favBtn) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (playBtn) playBtn.focus();
      } else if (e.key === "ArrowRight") {
        const eb = li.querySelector(".playlist-enqueue-btn");
        if (eb) { e.preventDefault(); eb.focus(); }
      }
      return;
    }

    if (e.key === "ArrowRight") {
      const btn = li.querySelector(".playlist-fav-btn") || li.querySelector(".playlist-enqueue-btn");
      if (btn) { e.preventDefault(); btn.focus(); }
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
      const len = filteredTracks.length;
      const curIdx = Number(li.dataset.posK);
      if (isNaN(curIdx) || curIdx < 0 || curIdx >= len || !len) return;
      e.preventDefault();
      let nextIdx = curIdx;
      if (e.key === "ArrowDown") nextIdx = Math.min(len - 1, curIdx + 1);
      else if (e.key === "ArrowUp") nextIdx = Math.max(0, curIdx - 1);
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = len - 1;
      const nextTrack = tracks[filteredTracks[nextIdx]];
      const targetEntry = nextTrack ? playlistRowCache.get(canonicalTrackKey(nextTrack.url)) : null;
      const targetLi = targetEntry && targetEntry.li.isConnected ? targetEntry.li : null;
      if (targetLi) {
        setPlaylistRovingTabIndex(targetLi);
        const focusEl = targetEntry.playBtn || targetLi.querySelector(".playlist-play-btn");
        if (focusEl) focusEl.focus();
      }
    }
  });

  function highlightActive(scroll) {
    if (activePlaylistEl && activePlaylistEl.isConnected) {
      activePlaylistEl.classList.remove("active", "playing");
      const prevBtn = activePlaylistEl.querySelector(".playlist-play-btn");
      if (prevBtn) prevBtn.removeAttribute("aria-current");
    }
    activePlaylistEl = null;
    if (currentIndex !== -1 && tracks[currentIndex]) {
      const curTrack = tracks[currentIndex];
      const cached = playlistRowCache.get(curTrack._canonKey || canonicalTrackKey(curTrack.url));
      const curEl = (cached && cached.li.isConnected)
        ? cached.li
        : els.playlist.querySelector('.playlist-item[data-index="' + currentIndex + '"]');
      if (curEl) {
        curEl.classList.add("active");
        if (!audio.paused) curEl.classList.add("playing");
        const curBtn = (cached && cached.playBtn) || curEl.querySelector(".playlist-play-btn");
        if (curBtn) curBtn.setAttribute("aria-current", "true");
        activePlaylistEl = curEl;
        setPlaylistRovingTabIndex(curEl);
      }
    }
    if (scroll) scrollActiveIntoView();
    updateLocateBtn();
  }

  function getScrollBehavior() {
    const preferReduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    return preferReduced ? "auto" : "smooth";
  }

  function scrollActiveIntoView() {
    if (currentIndex === -1) return;
    const el = (activePlaylistEl && activePlaylistEl.isConnected)
      ? activePlaylistEl
      : els.playlist.querySelector(".playlist-item.active");
    if (el) el.scrollIntoView({ block: "center", behavior: getScrollBehavior() });
  }

  function updateLocateBtn() {
    if (!els.locateTrackBtn) return;
    els.locateTrackBtn.hidden = currentIndex === -1 || !tracks[currentIndex];
  }

  function locateCurrentTrack() {
    if (currentIndex === -1 || !tracks[currentIndex]) return;
    if (filteredTracks.indexOf(currentIndex) === -1) {
      debouncedFilter.cancel();
      clearSearchValue();
      activeGenre = "all";
      shelfCategory = "all";
      syncViewToggleUI(getEffectiveView());
      if (shelfTabsApi) shelfTabsApi.sync(false);
      renderGenreShelf();
      applyFilter();
    }
    highlightActive(true);
    const focusTarget = activePlaylistEl && activePlaylistEl.querySelector(".playlist-play-btn");
    if (focusTarget && typeof focusTarget.focus === "function") {
      focusTarget.focus();
    }
  }

  if (els.locateTrackBtn) {
    els.locateTrackBtn.addEventListener("click", locateCurrentTrack);
  }

  function setView(next) {
    if (next !== "genre" && next !== "artist" && next !== "album" && next !== "flat") next = "genre";
    if (shelfCategory === "laufey") {
      laufeyZoneView = next;
      syncViewToggleUI(laufeyZoneView);
    } else if (shelfCategory === "tfr") {
      tfrZoneView = next;
      syncViewToggleUI(tfrZoneView);
    } else if (shelfCategory === "christmas") {
      christmasZoneView = next;
      syncViewToggleUI(christmasZoneView);
    } else {
      view = next;
      storageSet(KEYS.VIEW, view);
      syncViewToggleUI(view);
    }
    applyFilter();
  }

  els.viewToggle.addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (btn) setView(btn.dataset.view);
  });

  /* ---------------- favorites, recent & resume ---------------- */

  function toggleTrackFavoriteByIndex(tIndex) {
    const t = tracks[tIndex];
    if (!t) return;
    const added = userState.toggleFavorite(t.url);
    toast((added ? "已加入珍藏：" : "已移出珍藏：") + t.title);
  }

  userState.subscribe("favorites", (payload) => {
    updatePersonalShelfCountsInPlace();
    if (activeGenre === COLLECTION_FAVORITES || (shelfCategory === "personal" && activeGenre === "all")) {
      applyFilter();
    } else if (payload && payload.crossTab) {
      playlistRowCache.forEach((entry, key) => {
        const idx = trackIdxByUrl.get(key);
        const title = idx !== undefined && tracks[idx] ? tracks[idx].title : "";
        updateRowFavState(entry, userState.isFavorite(key), title);
      });
    } else if (payload && payload.url) {
      const key = canonicalTrackKey(payload.url);
      const entry = playlistRowCache.get(key);
      if (entry) {
        const idx = trackIdxByUrl.get(key);
        const title = idx !== undefined && tracks[idx] ? tracks[idx].title : "";
        updateRowFavState(entry, !!payload.added, title);
      }
    }
  });

  userState.subscribe("recent", () => {
    updatePersonalShelfCountsInPlace();
    if (activeGenre === COLLECTION_RECENT || (shelfCategory === "personal" && activeGenre === "all")) {
      applyFilter();
    }
  });

  function hideResumeBar() {
    if (els.resumeBar) els.resumeBar.hidden = true;
  }

  function prepareTrackAtTime(tIndex, seekSec, autoPlay) {
    const t = tracks[tIndex];
    if (!t) return;
    errorStreak = 0;
    if (!order.length || order.indexOf(tIndex) === -1) {
      buildOrder(tIndex);
    }
    pos = order.indexOf(tIndex);
    if (pos === -1) {
      order.unshift(tIndex);
      pos = 0;
    }
    currentIndex = tIndex;
    pendingSeekSec = Math.max(0, Number(seekSec) || 0);
    pendingFadeInMs = 0;
    lastShownCurSec = -1;
    inTailFade = false;
    userState.clearAbLoop();
    if (typeof audioFx.setTrackReplayGain === "function") {
      audioFx.setTrackReplayGain(typeof t.gainDb === "number" ? t.gainDb : 0, true);
    }
    audioFx.setTransitionFadeFactor(1, true);
    cancelPreload();
    isSeeking = false;
    audio.src = t.url;
    studioCtrl.applyPlaybackSpeed(studioCtrl.getPlaybackSpeed(), false);
    els.seek.max = 0;
    els.seek.value = 0;
    syncSlider(els.seek);
    els.curTime.textContent = fmtTime(pendingSeekSec);
    els.durTime.textContent = "0:00";
    els.trackTitle.textContent = t.title;
    els.trackSub.textContent = defaultTrackSub(t);
    const cover = t.cover || libraryLoader.lookupCover(covers, t.dir);
    els.coverArt.src = cover || DEFAULT_COVER;
    highlightActive(true);
    updateQueueUI();
    updateMediaSession(t, cover);
    lyricsCtrl.loadForTrack(t);
    if (autoPlay) {
      userState.recordRecent(t.url);
      safePlay();
    }
  }

  function applyShareHash(hashStr) {
    const share = parseTrackShareHash(hashStr);
    if (!share) return false;
    const shareKey = canonicalTrackKey(share.url);
    if (!trackIdxByUrl.has(shareKey)) return false;
    const idx = trackIdxByUrl.get(shareKey);
    hideResumeBar();
    prepareTrackAtTime(idx, share.time, false);
    toast("已定位分享曲目：" + tracks[idx].title + (share.time > 0 ? " (" + fmtTime(share.time) + ")" : ""));
    return true;
  }

  function handleStartupTarget() {
    if (applyShareHash(window.location.hash)) return;

    const saved = userState.getResume();
    if (saved && currentIndex === -1 && (saved.time >= 3 || saved.title)) {
      const savedKey = canonicalTrackKey(saved.url);
      if (trackIdxByUrl.has(savedKey)) {
        const tr = tracks[trackIdxByUrl.get(savedKey)];
        if (els.resumeText) {
          els.resumeText.textContent = "上次听到：《" + tr.title + "》" + (saved.time > 0 ? " · " + fmtTime(saved.time) : "");
        }
        if (els.resumeBar) els.resumeBar.hidden = false;
      }
    }
  }

  window.addEventListener("hashchange", () => {
    if (tracks.length) applyShareHash(window.location.hash);
  });

  if (els.resumePlayBtn) {
    els.resumePlayBtn.addEventListener("click", () => {
      const saved = userState.getResume();
      hideResumeBar();
      const savedKey = saved ? canonicalTrackKey(saved.url) : "";
      if (!savedKey || !trackIdxByUrl.has(savedKey)) return;
      prepareTrackAtTime(trackIdxByUrl.get(savedKey), saved.time, true);
    });
  }
  if (els.resumeDismissBtn) {
    els.resumeDismissBtn.addEventListener("click", () => {
      hideResumeBar();
      userState.clearResume();
    });
  }

  window.addEventListener("pagehide", () => {
    if (currentIndex !== -1 && tracks[currentIndex]) {
      userState.saveResume(tracks[currentIndex].url, audio.currentTime || 0, tracks[currentIndex].title, true);
    }
  });

  /* ---------------- queue drawer & keyed DOM reuse ---------------- */

  function shuffleInPlace(a) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = a[i]; a[i] = a[j]; a[j] = tmp;
    }
    return a;
  }

  function arrangeOrder(indices, first) {
    const out = indices.slice();
    if (shuffle) shuffleInPlace(out);
    if (first != null) {
      const i = out.indexOf(first);
      if (i > 0) { out.splice(i, 1); out.unshift(first); }
    }
    return out;
  }

  function buildOrder(first) {
    order = arrangeOrder(filteredTracks, first);
    pos = first == null ? -1 : order.indexOf(first);
    updateQueueUI();
  }

  function ensureOrder() {
    if (order.length) return true;
    if (!filteredTracks.length) return false;
    buildOrder(currentIndex !== -1 && filteredTracks.indexOf(currentIndex) !== -1 ? currentIndex : null);
    return order.length > 0;
  }

  function enqueueNext(tIndex) {
    const t = tracks[tIndex];
    if (!t) return;
    if (tIndex === currentIndex && pos !== -1) {
      toast("正在播放：" + t.title);
      return;
    }
    if (!order.length && filteredTracks.length) buildOrder(null);
    if (pos === -1) {
      const existing = order.indexOf(tIndex);
      if (existing !== -1) order.splice(existing, 1);
      order.unshift(tIndex);
    } else {
      for (let i = order.length - 1; i >= 0; i--) {
        if (i !== pos && order[i] === tIndex) {
          order.splice(i, 1);
          if (i < pos) pos--;
        }
      }
      order.splice(pos + 1, 0, tIndex);
    }
    updateQueueUI();
    if (!audio.paused) scheduleNextPreload();
    toast("已加入下一首播放：" + t.title);
  }

  function moveQueueItemNext(qIdx) {
    if (qIdx < 0 || qIdx >= order.length || qIdx === pos) return;
    const insertTarget = pos >= 0 ? pos + 1 : 0;
    if (qIdx === insertTarget) return;
    const item = order.splice(qIdx, 1)[0];
    let nextPos = pos;
    if (pos >= 0 && qIdx < pos) nextPos = pos - 1;
    const actualInsert = nextPos >= 0 ? Math.min(order.length, nextPos + 1) : 0;
    order.splice(actualInsert, 0, item);
    pos = nextPos;
    updateQueueUI();
    if (!audio.paused) scheduleNextPreload();
  }

  function removeQueueItem(qIdx) {
    if (qIdx < 0 || qIdx >= order.length) return;
    if (qIdx === pos) {
      toast("正在播放中的曲目不可移除");
      return;
    }
    order.splice(qIdx, 1);
    if (pos > qIdx) pos--;
    updateQueueUI();
    if (!audio.paused) scheduleNextPreload();
  }

  function reshuffleQueue() {
    if (order.length < 2) return;
    if (pos >= 0 && currentIndex !== -1 && order[pos] === currentIndex) {
      if (pos < order.length - 2) {
        const head = order.slice(0, pos + 1);
        const tail = shuffleInPlace(order.slice(pos + 1));
        order = head.concat(tail);
      } else {
        const rest = shuffleInPlace(order.filter((_, idx) => idx !== pos));
        order = [currentIndex].concat(rest);
        pos = 0;
      }
    } else {
      shuffleInPlace(order);
      pos = currentIndex !== -1 ? order.indexOf(currentIndex) : -1;
    }
    updateQueueUI();
    if (!audio.paused) scheduleNextPreload();
    if (els.queueReshuffleBtn && els.queueReshuffleBtn.disabled && document.activeElement === els.queueReshuffleBtn && els.queueCloseBtn) {
      els.queueCloseBtn.focus();
    }
    toast("已随机重排播放队列");
  }

  function clearUpcomingQueue() {
    if (!order.length) return;
    if (pos >= 0 && currentIndex !== -1 && order[pos] === currentIndex) {
      order = [currentIndex];
      pos = 0;
      toast("已清空当前曲目之外的待播队列");
    } else {
      order = [];
      pos = -1;
      toast("已清空播放队列");
    }
    updateQueueUI();
    cancelPreload();
    if (els.queueClearUpcomingBtn && els.queueClearUpcomingBtn.disabled && document.activeElement === els.queueClearUpcomingBtn && els.queueCloseBtn) {
      els.queueCloseBtn.focus();
    }
  }

  function updateQueueUI() {
    const len = order.length;
    if (els.queueCountBadge) {
      els.queueCountBadge.textContent = len > 99 ? "99+" : String(len);
      els.queueCountBadge.hidden = len === 0;
    }
    if (els.queueDrawerTitle) els.queueDrawerTitle.textContent = "播放队列 (" + len + " 首)";
    if (els.queueReshuffleBtn) els.queueReshuffleBtn.disabled = len < 2;
    if (els.queueClearUpcomingBtn) {
      els.queueClearUpcomingBtn.disabled = len === 0 || (len === 1 && pos === 0);
    }
    if (els.queueDrawer && !els.queueDrawer.hidden) renderQueueDrawer();
  }

  function renderQueueDrawer() {
    if (!els.queueList || !els.queueEmpty) return;
    if (!order.length) {
      queueRowCache.clear();
      els.queueList.replaceChildren();
      els.queueEmpty.hidden = false;
      return;
    }
    els.queueEmpty.hidden = true;
    const frag = document.createDocumentFragment();
    const seenKeys = new Set();
    const occCounts = new Map();
    const focusIdx = (pos >= 0 && pos < order.length) ? pos : 0;

    for (let i = 0; i < order.length; i++) {
      const t = tracks[order[i]];
      if (!t) continue;
      const tKey = t._canonKey || canonicalTrackKey(t.url);
      const occ = (occCounts.get(tKey) || 0) + 1;
      occCounts.set(tKey, occ);
      const cacheKey = tKey + "#" + occ;
      seenKeys.add(cacheKey);

      const isActive = i === pos;
      const isNext = pos >= 0 && i === pos + 1;
      const isPast = pos >= 0 && i < pos;
      const subText = t.artist || t.genre || "";
      const numText = isActive ? "\u25B6" : String(i + 1);

      let entry = queueRowCache.get(cacheKey);
      if (!entry) {
        const li = document.createElement("li");
        li.className = "queue-item";

        const playRowBtn = document.createElement("button");
        playRowBtn.type = "button";
        playRowBtn.className = "queue-item-play";

        const num = document.createElement("span");
        num.className = "queue-num";

        const info = document.createElement("span");
        info.className = "queue-item-info";

        const titleEl = document.createElement("span");
        titleEl.className = "queue-item-title";

        const subEl = document.createElement("span");
        subEl.className = "queue-item-sub";

        info.append(titleEl, subEl);
        playRowBtn.append(num, info);

        const actions = document.createElement("div");
        actions.className = "queue-item-actions";

        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "queue-act-btn queue-act-next";
        nextBtn.title = "置为下一首播放";
        nextBtn.textContent = "\u2191";

        const rmBtn = document.createElement("button");
        rmBtn.type = "button";
        rmBtn.className = "queue-act-btn queue-act-remove";
        rmBtn.title = "从队列移除";
        rmBtn.textContent = "\u00D7";

        actions.append(nextBtn, rmBtn);
        li.append(playRowBtn, actions);
        entry = {
          li,
          playRowBtn,
          num,
          titleEl,
          subEl,
          actions,
          nextBtn,
          rmBtn,
          _qidx: -1,
          _numText: null,
          _title: null,
          _sub: null,
          _actionsHidden: null,
          _nextHidden: null,
          _tabIndex: null,
        };
        queueRowCache.set(cacheKey, entry);
      }

      const rowTabIndex = i === focusIdx ? 0 : -1;
      if (entry._tabIndex !== rowTabIndex) {
        entry.playRowBtn.tabIndex = rowTabIndex;
        entry._tabIndex = rowTabIndex;
      }
      if (entry._qidx !== i) {
        entry.li.dataset.qidx = String(i);
        entry._qidx = i;
      }
      if (entry.li.classList.contains("active") !== isActive) entry.li.classList.toggle("active", isActive);
      if (entry.playRowBtn) {
        if (isActive) entry.playRowBtn.setAttribute("aria-current", "true");
        else entry.playRowBtn.removeAttribute("aria-current");
      }
      if (entry.li.classList.contains("past") !== isPast) entry.li.classList.toggle("past", isPast);
      if (entry._numText !== numText) {
        entry.num.textContent = numText;
        entry._numText = numText;
      }
      if (entry._title !== t.title) {
        entry.titleEl.textContent = t.title;
        entry.nextBtn.setAttribute("aria-label", "下一首播放 " + t.title);
        entry.rmBtn.setAttribute("aria-label", "移除 " + t.title);
        entry._title = t.title;
      }
      if (entry._sub !== subText) {
        entry.subEl.textContent = subText;
        entry._sub = subText;
      }
      if (entry._actionsHidden !== isActive) {
        entry.actions.hidden = isActive;
        entry._actionsHidden = isActive;
      }
      if (entry._nextHidden !== isNext) {
        entry.nextBtn.hidden = isNext;
        entry._nextHidden = isNext;
      }

      frag.appendChild(entry.li);
    }

    queueRowCache.forEach((_, key) => {
      if (!seenKeys.has(key)) queueRowCache.delete(key);
    });
    els.queueList.replaceChildren(frag);
  }

  function openQueueDrawer(triggerEl) {
    if (!els.queueDrawer) return;
    lyricsCtrl.closeMobile(false);
    if (studioCtrl && studioCtrl.isOpen()) studioCtrl.closeStudio(false);
    const active = document.activeElement;
    lastQueueTrigger = (triggerEl && triggerEl.nodeType === 1)
      ? triggerEl
      : (active && active !== document.body ? active : els.queueToggleBtn);

    if (els.queueBackdrop) els.queueBackdrop.hidden = false;
    els.queueDrawer.hidden = false;
    document.body.classList.add("queue-open");
    setPressedButtonState(els.queueToggleBtn, true);
    renderQueueDrawer();

    requestAnimationFrame(() => {
      const curItem = els.queueList.querySelector(".queue-item.active");
      if (curItem) curItem.scrollIntoView({ block: "nearest", behavior: "auto" });
      if (els.queueCloseBtn && typeof els.queueCloseBtn.focus === "function") {
        els.queueCloseBtn.focus();
      }
    });
  }

  function closeQueueDrawer(restoreFocus) {
    if (!els.queueDrawer || els.queueDrawer.hidden) return;
    els.queueDrawer.hidden = true;
    if (els.queueBackdrop) els.queueBackdrop.hidden = true;
    document.body.classList.remove("queue-open");
    setPressedButtonState(els.queueToggleBtn, false);
    if (restoreFocus) {
      const target = (lastQueueTrigger && lastQueueTrigger !== document.body && !lastQueueTrigger.hidden)
        ? lastQueueTrigger
        : els.queueToggleBtn;
      if (target && typeof target.focus === "function") target.focus();
    }
    lastQueueTrigger = null;
  }

  function toggleQueueDrawer(triggerEl) {
    if (!els.queueDrawer) return;
    if (els.queueDrawer.hidden) openQueueDrawer(triggerEl);
    else closeQueueDrawer(true);
  }

  if (els.queueToggleBtn) els.queueToggleBtn.addEventListener("click", () => toggleQueueDrawer(els.queueToggleBtn));
  if (els.queueCloseBtn) els.queueCloseBtn.addEventListener("click", () => closeQueueDrawer(true));
  if (els.queueBackdrop) els.queueBackdrop.addEventListener("click", () => closeQueueDrawer(true));
  if (els.queueReshuffleBtn) els.queueReshuffleBtn.addEventListener("click", reshuffleQueue);
  if (els.queueClearUpcomingBtn) els.queueClearUpcomingBtn.addEventListener("click", clearUpcomingQueue);
  if (els.queueList) {
    els.queueList.addEventListener("click", (e) => {
      const li = e.target.closest(".queue-item");
      if (!li) return;
      const qIdx = Number(li.dataset.qidx);
      if (isNaN(qIdx)) return;
      if (e.target.closest(".queue-act-next")) { moveQueueItemNext(qIdx); return; }
      if (e.target.closest(".queue-act-remove")) { removeQueueItem(qIdx); return; }
      if (e.target.closest(".queue-item-play")) {
        errorStreak = 0;
        playAt(qIdx);
      }
    });
    els.queueList.addEventListener("keydown", (e) => {
      const playBtn = e.target.closest(".queue-item-play");
      const actBtn = e.target.closest(".queue-act-btn");
      if (!playBtn && !actBtn) return;

      const syncQueueRovingFocus = (targetPlayBtn) => {
        const playBtns = Array.from(els.queueList.querySelectorAll(".queue-item-play"));
        playBtns.forEach((btn) => { btn.tabIndex = btn === targetPlayBtn ? 0 : -1; });
        queueRowCache.forEach((entry) => {
          if (entry && entry.playRowBtn) entry._tabIndex = entry.playRowBtn.tabIndex;
        });
      };

      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Home" || e.key === "End") {
        const playBtns = Array.from(els.queueList.querySelectorAll(".queue-item-play"));
        if (!playBtns.length) return;
        const curLi = (playBtn || actBtn).closest(".queue-item");
        const curPlayBtn = curLi ? curLi.querySelector(".queue-item-play") : null;
        const idx = curPlayBtn ? playBtns.indexOf(curPlayBtn) : -1;
        if (idx < 0) return;
        let nextIdx = idx;
        if (e.key === "ArrowDown") nextIdx = Math.min(playBtns.length - 1, idx + 1);
        else if (e.key === "ArrowUp") nextIdx = Math.max(0, idx - 1);
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = playBtns.length - 1;
        e.preventDefault();
        e.stopPropagation();
        syncQueueRovingFocus(playBtns[nextIdx]);
        playBtns[nextIdx].focus();
        return;
      }
      if (e.key === "ArrowRight") {
        e.preventDefault();
        e.stopPropagation();
        const li = (playBtn || actBtn).closest(".queue-item");
        const acts = li ? Array.from(li.querySelectorAll(".queue-act-btn")).filter((b) => !b.hidden) : [];
        if (playBtn && acts.length) {
          acts[0].focus();
        } else if (actBtn) {
          const curActIdx = acts.indexOf(actBtn);
          if (curActIdx !== -1 && curActIdx + 1 < acts.length) acts[curActIdx + 1].focus();
        }
        return;
      }
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        e.stopPropagation();
        const li = (playBtn || actBtn).closest(".queue-item");
        const rowPlay = li ? li.querySelector(".queue-item-play") : null;
        if (actBtn) {
          const acts = li ? Array.from(li.querySelectorAll(".queue-act-btn")).filter((b) => !b.hidden) : [];
          const curActIdx = acts.indexOf(actBtn);
          if (curActIdx > 0) acts[curActIdx - 1].focus();
          else if (rowPlay) rowPlay.focus();
        }
      }
    });
  }

  function playAt(p) {
    pos = p;
    currentIndex = order[p];
    startPlayback();
    updateQueueUI();
  }

  function playTrackByIndex(tIndex) {
    errorStreak = 0;
    buildOrder(tIndex);
    if (pos === -1) { order.unshift(tIndex); pos = 0; }
    playAt(pos);
  }

  function syncSlider(el) {
    if (!el) return;
    const min = Number(el.min) || 0;
    const rawMax = Number(el.max);
    const max = rawMax > min ? rawMax : min + 1;
    const val = rawMax > min ? Math.min(max, Math.max(min, Number(el.value) || 0)) : min;
    el.style.setProperty("--attr-min", min);
    el.style.setProperty("--attr-max", max);
    el.style.setProperty("--control-value", val);
  }

  function setPlayingUI(playing) {
    document.body.classList.toggle("is-playing", playing);
    els.iconPlay.style.display = playing ? "none" : "";
    els.iconPause.style.display = playing ? "" : "none";
    if (els.playBtn) {
      els.playBtn.setAttribute("aria-label", playing ? "暂停" : "播放");
      els.playBtn.title = playing ? "暂停 (空格)" : "播放 (空格)";
    }

    if (activePlaylistEl && activePlaylistEl.isConnected) {
      activePlaylistEl.classList.toggle("playing", playing && Number(activePlaylistEl.dataset.index) === currentIndex);
    } else if (currentIndex !== -1) {
      const curEl = els.playlist.querySelector('.playlist-item[data-index="' + currentIndex + '"]');
      if (curEl) {
        activePlaylistEl = curEl;
        curEl.classList.toggle("playing", playing);
      }
    }

    if (playing && currentIndex !== -1 && tracks[currentIndex]) {
      const t = tracks[currentIndex];
      document.title = "\u266B " + t.title + (t.artist ? " · " + t.artist : "") + " | GitHub 音乐盒";
    } else {
      document.title = DEFAULT_DOC_TITLE;
    }
    if ("mediaSession" in navigator) {
      navigator.mediaSession.playbackState = playing ? "playing" : "paused";
    }
  }

  function safePlay() {
    const p = audio.play();
    if (p && typeof p.catch === "function") {
      p.catch((e) => {
        if (!e || e.name === "AbortError") return;
        setPlayingUI(false);
        if (e.name === "NotAllowedError") toast("浏览器阻止了自动播放，请点击播放按钮", true);
      });
    }
  }

  function defaultTrackSub(t) {
    if (!t) return "轻触歌单或曲目，落针起奏";
    const subParts = [];
    if (t.artist) subParts.push(t.artist);
    if (t.genre) subParts.push(t.genre);
    return subParts.length ? subParts.join(" · ") : (t.album || t.dir || "/");
  }

  /* ---------------- smart next-track audio preloader ---------------- */

  function cancelPreload() {
    clearTimeout(preloadTimer);
    preloadTimer = null;
    clearTimeout(preloadAbortTimer);
    preloadAbortTimer = null;
    clearTimeout(swCacheTimer);
    swCacheTimer = null;
    activePreloadUrl = "";
    if (preloadAudioEl) {
      preloadAudioEl.oncanplaythrough = null;
      preloadAudioEl.onloadeddata = null;
      preloadAudioEl.onerror = null;
      preloadAudioEl.removeAttribute("src");
      try { preloadAudioEl.load(); } catch (e) { /* ignore */ }
    }
  }

  const R2_GATEWAY_ORIGIN = (() => {
    try { return DEFAULT_R2_GATEWAY ? new URL(DEFAULT_R2_GATEWAY).origin : ""; } catch (e) { return ""; }
  })();

  function isCacheableTrackUrl(url) {
    if (!url) return false;
    try {
      const parsed = new URL(url, window.location.href);
      if (parsed.origin === window.location.origin) return true;
      return !!(
        R2_GATEWAY_ORIGIN &&
        parsed.origin === R2_GATEWAY_ORIGIN &&
        parsed.pathname.indexOf("/media/") === 0 &&
        !parsed.searchParams.has("sig") &&
        !parsed.searchParams.has("exp")
      );
    } catch (e) {
      return false;
    }
  }

  function scheduleSwTrackCache() {
    clearTimeout(swCacheTimer);
    swCacheTimer = null;
    if (
      audio.paused ||
      currentIndex === -1 ||
      !tracks[currentIndex] ||
      !canNetworkPreload() ||
      !("serviceWorker" in navigator) ||
      !navigator.serviceWorker.controller
    ) {
      return;
    }
    const targetUrl = tracks[currentIndex].url;
    if (!targetUrl || swCachedUrls.has(targetUrl) || !isCacheableTrackUrl(targetUrl)) return;
    swCacheTimer = setTimeout(() => {
      swCacheTimer = null;
      if (
        audio.paused ||
        currentIndex === -1 ||
        !tracks[currentIndex] ||
        tracks[currentIndex].url !== targetUrl ||
        swCachedUrls.has(targetUrl) ||
        !canNetworkPreload() ||
        !navigator.serviceWorker.controller
      ) {
        return;
      }
      swCachedUrls.add(targetUrl);
      try {
        navigator.serviceWorker.controller.postMessage({
          type: "CACHE_TRACK",
          url: targetUrl,
        });
      } catch (e) { /* ignore */ }
    }, SW_CACHE_DELAY_MS);
  }

  function getNextPreloadTrack() {
    if (repeat === "one" || !order.length) return null;
    const nextPos = pos + 1 < order.length ? pos + 1 : (repeat === "all" && order.length > 1 ? 0 : -1);
    if (nextPos === -1) return null;
    const t = tracks[order[nextPos]];
    if (!t || !t.url) return null;
    const curTrack = currentIndex !== -1 ? tracks[currentIndex] : null;
    if (curTrack && t.url === curTrack.url) return null;
    if (preloadedUrls.has(t.url)) return null;
    return t;
  }

  function canNetworkPreload() {
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (!conn) return true;
    if (conn.saveData) return false;
    return conn.effectiveType !== "slow-2g" && conn.effectiveType !== "2g";
  }

  function rememberPreloadedUrl(url) {
    if (preloadedUrls.size >= MAX_PRELOAD_CACHE) {
      const oldest = preloadedUrls.values().next().value;
      if (oldest !== undefined) preloadedUrls.delete(oldest);
    }
    preloadedUrls.add(url);
  }

  function scheduleNextPreload() {
    clearTimeout(preloadTimer);
    if (audio.paused || !canNetworkPreload()) return;
    const nextTrackItem = getNextPreloadTrack();
    if (!nextTrackItem) return;

    preloadTimer = setTimeout(() => {
      preloadTimer = null;
      if (audio.paused) return;
      const targetTrack = getNextPreloadTrack();
      if (!targetTrack || targetTrack.url === activePreloadUrl) return;

      cancelPreload();
      if (!preloadAudioEl) {
        preloadAudioEl = new Audio();
        preloadAudioEl.crossOrigin = "anonymous";
        preloadAudioEl.preload = "auto";
        preloadAudioEl.muted = true;
        preloadAudioEl.volume = 0;
      }

      const targetUrl = targetTrack.url;
      activePreloadUrl = targetUrl;

      const releasePreloader = (remember) => {
        if (remember) rememberPreloadedUrl(targetUrl);
        if (activePreloadUrl === targetUrl) cancelPreload();
      };

      preloadAudioEl.onloadeddata = () => rememberPreloadedUrl(targetUrl);
      preloadAudioEl.oncanplaythrough = () => releasePreloader(true);
      preloadAudioEl.onerror = () => releasePreloader(false);
      preloadAbortTimer = setTimeout(() => releasePreloader(false), PRELOAD_TIMEOUT_MS);

      preloadAudioEl.src = targetUrl;
      try { preloadAudioEl.load(); } catch (e) { cancelPreload(); }
    }, PRELOAD_DELAY_MS);
  }

  /* ---------------- playback core ---------------- */

  function startPlayback() {
    const t = tracks[currentIndex];
    if (!t) return;
    hideResumeBar();
    cancelPreload();
    isSeeking = false;
    pendingSeekSec = 0;
    lastShownCurSec = -1;
    inTailFade = false;
    userState.clearAbLoop();
    if (typeof audioFx.setTrackReplayGain === "function") {
      audioFx.setTrackReplayGain(typeof t.gainDb === "number" ? t.gainDb : 0, true);
    }

    const xfade = studioCtrl.getCrossfadeSec();
    if (xfade > 0) {
      pendingFadeInMs = Math.min(xfade * 700, 2200);
      audioFx.setTransitionFadeFactor(0.05, true);
    } else {
      pendingFadeInMs = 0;
      audioFx.setTransitionFadeFactor(1, true);
    }

    audio.src = t.url;
    studioCtrl.applyPlaybackSpeed(studioCtrl.getPlaybackSpeed(), false);
    els.seek.max = 0;
    els.seek.value = 0;
    syncSlider(els.seek);
    els.curTime.textContent = "0:00";
    els.durTime.textContent = "0:00";
    safePlay();
    els.trackTitle.textContent = t.title;
    els.trackSub.textContent = defaultTrackSub(t);
    const cover = t.cover || libraryLoader.lookupCover(covers, t.dir);
    els.coverArt.src = cover || DEFAULT_COVER;
    highlightActive(true);
    updateMediaSession(t, cover);
    userState.recordRecent(t.url);
    userState.saveResume(t.url, 0, t.title, true);
    lyricsCtrl.loadForTrack(t);
  }

  function nextTrack(auto) {
    if (!ensureOrder()) return;
    if (pos < order.length - 1) { playAt(pos + 1); return; }
    if (auto === true && repeat !== "all") {
      if (inTailFade) {
        inTailFade = false;
        audioFx.setTransitionFadeFactor(1, true);
      }
      return;
    }
    if (shuffle && order.length > 1) {
      const last = order[order.length - 1];
      order = arrangeOrder(order, null);
      if (order[0] === last) order.push(order.shift());
    }
    playAt(0);
  }

  function prevTrack() {
    if (currentIndex !== -1 && audio.currentTime > 3) { restart(); return; }
    if (!ensureOrder()) return;
    if (pos > 0) { playAt(pos - 1); return; }
    if (currentIndex === -1 || pos === -1) { playAt(0); return; }
    if (repeat === "all" && order.length > 1) { playAt(order.length - 1); return; }
    restart();
  }

  function restart() {
    pendingFadeInMs = 0;
    inTailFade = false;
    audioFx.setTransitionFadeFactor(1, true);
    audio.currentTime = 0;
    lastShownCurSec = 0;
    lyricsCtrl.resetPosition();
    safePlay();
  }

  function togglePlay() {
    if (currentIndex === -1 && !audio.currentSrc) {
      if (ensureOrder()) playAt(pos >= 0 ? pos : 0);
      return;
    }
    if (audio.error && currentIndex !== -1) {
      errorStreak = 0;
      startPlayback();
      return;
    }
    if (audio.paused) {
      hideResumeBar();
      safePlay();
    } else {
      audio.pause();
    }
  }

  function toggleShuffle() {
    shuffle = !shuffle;
    storageSet(KEYS.SHUFFLE, shuffle ? "1" : "0");
    setPressedButtonState(els.shuffleBtn, shuffle);
    if (order.length) {
      const cur = currentIndex !== -1 ? currentIndex : null;
      if (shuffle) {
        order = arrangeOrder(order, cur);
      } else if (filteredTracks.length && (cur === null || filteredTracks.indexOf(cur) !== -1)) {
        order = filteredTracks.slice();
      } else {
        order = order.slice().sort((a, b) => a - b);
      }
      pos = cur == null ? -1 : order.indexOf(cur);
    }
    updateQueueUI();
    if (!audio.paused) scheduleNextPreload();
    toast(shuffle ? "已开启随机播放" : "已关闭随机播放");
  }

  function cycleRepeat() {
    const modes = ["none", "all", "one"];
    const labels = { none: "循环关闭", all: "列表循环", one: "单曲循环" };
    const i = modes.indexOf(repeat);
    repeat = modes[(i + 1) % modes.length];
    storageSet(KEYS.REPEAT, repeat);
    updateRepeatUI();
    if (!audio.paused) scheduleNextPreload();
    toast("循环模式：" + labels[repeat]);
  }

  function updateRepeatUI() {
    if (["none", "all", "one"].indexOf(repeat) === -1) repeat = "none";
    els.repeatBtn.classList.toggle("on", repeat !== "none");
    els.repeatBtn.classList.toggle("repeat-one", repeat === "one");
    const repeatLabel = repeat === "none" ? "循环模式：关闭" : repeat === "all" ? "循环模式：列表循环" : "循环模式：单曲循环";
    els.repeatBtn.title = repeatLabel;
    els.repeatBtn.setAttribute("aria-label", repeatLabel);
    els.repeatBtn.setAttribute("aria-pressed", repeat !== "none" ? "true" : "false");
  }

  function syncSeekAriaText(curSec) {
    if (!els.seek) return;
    const dur = isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 0;
    els.seek.setAttribute("aria-valuetext", fmtTime(curSec) + " / " + fmtTime(dur));
  }

  /* ---------------- audio events ---------------- */

  function updateDuration() {
    if (!isFinite(audio.duration)) return;
    const savedRate = studioCtrl.getPlaybackSpeed();
    if (Math.abs(audio.playbackRate - savedRate) > 0.005) {
      studioCtrl.applyPlaybackSpeed(savedRate, false);
    }
    els.seek.max = audio.duration;
    if (pendingSeekSec > 0) {
      const target = Math.min(Math.max(0, pendingSeekSec), Math.max(0, audio.duration - 0.5));
      pendingSeekSec = 0;
      audio.currentTime = target;
      els.seek.value = target;
      els.curTime.textContent = fmtTime(target);
      lastShownCurSec = Math.floor(target);
      lyricsCtrl.syncToTime(target, true);
    }
    syncSlider(els.seek);
    els.durTime.textContent = fmtTime(audio.duration);
    syncSeekAriaText(audio.currentTime || 0);
    updateMediaSessionPosition();
  }

  audio.addEventListener("loadedmetadata", updateDuration);
  audio.addEventListener("durationchange", updateDuration);

  audio.addEventListener("timeupdate", () => {
    if (pendingSeekSec > 0) {
      if (isFinite(audio.duration)) updateDuration();
      return;
    }
    const cur = audio.currentTime || 0;
    if (!isSeeking && isFinite(audio.duration)) {
      // A-B 复读检查
      const abJump = userState.getAbJumpTarget(cur);
      if (abJump !== null) {
        audio.currentTime = abJump;
        els.seek.value = abJump;
        syncSlider(els.seek);
        const jumpSec = Math.floor(abJump);
        lastShownCurSec = jumpSec;
        els.curTime.textContent = fmtTime(jumpSec);
        lyricsCtrl.syncToTime(abJump, true);
        updateMediaSessionPosition();
        return;
      }

      els.seek.value = cur;
      syncSlider(els.seek);
      const sec = Math.floor(cur);
      if (sec !== lastShownCurSec) {
        lastShownCurSec = sec;
        els.curTime.textContent = fmtTime(sec);
        syncSeekAriaText(sec);
      }

      // Crossfade 尾声平滑衰减（非单曲循环、存在下一曲且非“播完本曲即停”睡眠模式时生效）
      const xfade = studioCtrl.getCrossfadeSec();
      const rem = audio.duration - cur;
      const hasNextTrack = order.length > 0 && (pos < order.length - 1 || repeat === "all");
      const sleepMode = userState.getSleepSnapshot().mode;
      if (
        xfade > 0 &&
        !audio.paused &&
        repeat !== "one" &&
        hasNextTrack &&
        sleepMode !== "track_end" &&
        !userState.getAbLoopState().active &&
        audio.duration > xfade + 2 &&
        rem > 0 &&
        rem <= xfade
      ) {
        inTailFade = true;
        audioFx.setTransitionFadeFactor(Math.max(0.05, rem / xfade), false);
      } else if (inTailFade) {
        inTailFade = false;
        audioFx.setTransitionFadeFactor(1, false);
      }
    }

    if (!isSeeking) {
      lyricsCtrl.syncToTime(cur, false);
      if (!audio.paused && currentIndex !== -1 && tracks[currentIndex] && cur >= 2) {
        userState.saveResume(tracks[currentIndex].url, cur, tracks[currentIndex].title, false);
      }
    }
  });

  audio.addEventListener("seeked", () => {
    lastShownCurSec = Math.floor(audio.currentTime || 0);
    lyricsCtrl.syncToTime(audio.currentTime || 0, false);
    updateMediaSessionPosition();
  });

  audio.addEventListener("ratechange", updateMediaSessionPosition);

  audio.addEventListener("play", () => {
    setPlayingUI(true);
    if (userState.getSleepSnapshot().mode !== "countdown") {
      audioFx.setSleepFadeFactor(1);
    }
    audioFx.onPlay();
    updateMediaSessionPosition();
  });

  audio.addEventListener("playing", () => {
    errorStreak = 0;
    if (pendingFadeInMs > 0) {
      const ms = pendingFadeInMs;
      pendingFadeInMs = 0;
      audioFx.fadeInOver(ms);
    }
    audioFx.onPlaying();
    lyricsCtrl.updateCollapsedSubtitle();
    scheduleNextPreload();
    scheduleSwTrackCache();
  });

  audio.addEventListener("pause", () => {
    setPlayingUI(false);
    audioFx.onPauseOrEnd();
    updateMediaSessionPosition();
    lyricsCtrl.updateCollapsedSubtitle();
    clearTimeout(preloadTimer);
    preloadTimer = null;
    clearTimeout(swCacheTimer);
    swCacheTimer = null;
    if (currentIndex !== -1 && tracks[currentIndex]) {
      userState.saveResume(tracks[currentIndex].url, audio.currentTime || 0, tracks[currentIndex].title, true);
    }
  });

  audio.addEventListener("ended", () => {
    audioFx.onPauseOrEnd();
    if (userState.notifyTrackEndedForSleep()) {
      pendingFadeInMs = 0;
      inTailFade = false;
      audioFx.setTransitionFadeFactor(1, true);
      toast("本曲已播完，睡眠定时已停止播放");
      return;
    }
    if (repeat === "one") { restart(); return; }
    nextTrack(true);
  });

  audio.addEventListener("error", () => {
    if (currentIndex === -1 || !audio.error) return;
    setPlayingUI(false);
    audioFx.onPauseOrEnd();
    pendingFadeInMs = 0;
    inTailFade = false;
    audioFx.setTransitionFadeFactor(1, true);
    cancelPreload();
    const t = tracks[currentIndex];
    errorStreak++;
    if (order.length <= 1 || (pos >= order.length - 1 && repeat !== "all")) {
      toast("无法播放：" + (t ? t.title : ""), true);
      return;
    }
    if (errorStreak >= Math.min(order.length, MAX_ERROR_STREAK)) {
      toast("连续 " + errorStreak + " 首无法播放，已停止(请检查网络)", true);
      return;
    }
    toast("无法播放：" + (t ? t.title : ""), true);
    nextTrack(true);
  });

  /* ---------------- controls ---------------- */

  els.playBtn.addEventListener("click", togglePlay);
  els.nextBtn.addEventListener("click", () => nextTrack(false));
  els.prevBtn.addEventListener("click", prevTrack);
  els.shuffleBtn.addEventListener("click", toggleShuffle);
  els.repeatBtn.addEventListener("click", cycleRepeat);

  els.seek.addEventListener("input", () => {
    isSeeking = true;
    syncSlider(els.seek);
    const v = parseFloat(els.seek.value);
    els.curTime.textContent = fmtTime(v);
    syncSeekAriaText(v);
    lyricsCtrl.syncToTime(v, true);
  });
  els.seek.addEventListener("change", () => {
    const v = parseFloat(els.seek.value);
    if (isFinite(audio.duration)) audio.currentTime = v;
    syncSlider(els.seek);
    isSeeking = false;
    lastShownCurSec = Math.floor(v);
    lyricsCtrl.syncToTime(v, false);
  });

  function setVolume(v) {
    v = Math.max(0, Math.min(150, Math.round(Number(v) || 0)));
    els.volume.value = v;
    els.volume.title = v > 100
      ? "音量 " + v + "%（前级响度增强已开启）"
      : "音量 " + v + "%（向右可推至 150% 响度增强）";
    els.volume.setAttribute("aria-valuetext", v + "%");
    syncSlider(els.volume);
    baseVolume = Math.min(1, v / 100);
    applyEffectiveVolume();
    audioFx.setVolumeBoost(v > 100 ? v / 100 : 1, true);
    storageSet(KEYS.VOLUME, v);
    if (v > 0) lastVolume = v;
    setPressedButtonState(els.muteBtn, v === 0);
    audioFx.updateGraph(false);
  }

  els.volume.addEventListener("input", () => setVolume(els.volume.value));

  els.muteBtn.addEventListener("click", () => {
    if (Number(els.volume.value) > 0) setVolume(0);
    else setVolume(lastVolume || 100);
  });

  function playLuckyTrack() {
    if (!tracks.length) {
      toast("唱片库尚未就绪", true);
      return;
    }
    const fellBackToAll = !filteredTracks.length;
    const basePool = filteredTracks.length ? filteredTracks.slice() : tracks.map((_, i) => i);
    const candidates = (basePool.length > 1 && basePool.indexOf(currentIndex) !== -1)
      ? basePool.filter((idx) => idx !== currentIndex)
      : basePool;
    const pickedIdx = candidates[Math.floor(Math.random() * candidates.length)];
    order = arrangeOrder(basePool, pickedIdx);
    pos = order.indexOf(pickedIdx);
    errorStreak = 0;
    playAt(pos);
    toast("\uD83C\uDFB2 随缘落针：《" + tracks[pickedIdx].title + "》" + (fellBackToAll ? "（当前筛选无匹配，已从全馆随机）" : ""));
  }

  if (els.luckyPlayBtn) {
    els.luckyPlayBtn.addEventListener("click", playLuckyTrack);
  }

  function isShortcutsModalOpen() {
    const m = els.shortcutsModal;
    if (!m) return false;
    return typeof m.showModal === "function" ? !!m.open : (m.hasAttribute("open") && !m.hidden);
  }

  function openShortcutsModal() {
    const m = els.shortcutsModal;
    if (!m) return;
    if (studioCtrl.isOpen()) studioCtrl.closeStudio(false);
    if (typeof m.showModal === "function") {
      if (!m.open) m.showModal();
    } else {
      m.setAttribute("open", "");
      m.hidden = false;
    }
    if (els.closeShortcutsBtn) els.closeShortcutsBtn.focus();
  }

  function closeShortcutsModal() {
    const m = els.shortcutsModal;
    if (!m || !isShortcutsModalOpen()) return;
    if (typeof m.close === "function") {
      m.close();
    } else {
      m.removeAttribute("open");
      m.hidden = true;
    }
  }

  if (els.shortcutsModal && typeof els.shortcutsModal.showModal !== "function") {
    els.shortcutsModal.hidden = true;
  }
  if (els.shortcutsBtn) els.shortcutsBtn.addEventListener("click", openShortcutsModal);
  if (els.closeShortcutsBtn) els.closeShortcutsBtn.addEventListener("click", closeShortcutsModal);

  // Fallback light-dismiss for browsers without <dialog closedby="any">
  if (typeof HTMLDialogElement === "function" && !("closedBy" in HTMLDialogElement.prototype)) {
    const isOutsideDialog = (ev, dlg) => {
      const r = dlg.getBoundingClientRect();
      return ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom;
    };
    document.querySelectorAll('dialog[closedby="any"]').forEach((dlg) => {
      let pressedOutside = false;
      dlg.addEventListener("pointerdown", (ev) => { pressedOutside = isOutsideDialog(ev, dlg); });
      dlg.addEventListener("pointerup", (ev) => {
        if (pressedOutside && isOutsideDialog(ev, dlg) && dlg.open) dlg.close();
      });
    });
  }

  /* ---------------- media session ---------------- */

  function setupMediaSession() {
    if (!("mediaSession" in navigator)) return;
    const s = libraryLoader.getSettings();
    const handlers = {
      play: () => { if (audio.paused) togglePlay(); },
      pause: () => audio.pause(),
      previoustrack: prevTrack,
      nexttrack: () => nextTrack(false),
      seekto: (d) => {
        if (d && isFinite(d.seekTime) && isFinite(audio.duration)) {
          audio.currentTime = Math.max(0, Math.min(audio.duration, d.seekTime));
        }
      },
      seekbackward: (d) => {
        if (!isFinite(audio.duration)) return;
        const offset = (d && isFinite(d.seekOffset) && d.seekOffset > 0) ? d.seekOffset : 10;
        audio.currentTime = Math.max(0, audio.currentTime - offset);
      },
      seekforward: (d) => {
        if (!isFinite(audio.duration)) return;
        const offset = (d && isFinite(d.seekOffset) && d.seekOffset > 0) ? d.seekOffset : 10;
        audio.currentTime = Math.min(audio.duration, audio.currentTime + offset);
      },
      stop: () => {
        audio.pause();
        if (isFinite(audio.duration)) audio.currentTime = 0;
      },
    };
    Object.keys(handlers).forEach((k) => {
      try { navigator.mediaSession.setActionHandler(k, handlers[k]); } catch (e) { /* 不支持该动作 */ }
    });
    return s;
  }

  function updateMediaSessionPosition() {
    if (!("mediaSession" in navigator) || typeof navigator.mediaSession.setPositionState !== "function") return;
    if (!isFinite(audio.duration) || audio.duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration: audio.duration,
        playbackRate: Math.max(0.25, Math.min(4, audio.playbackRate || 1)),
        position: Math.max(0, Math.min(audio.duration, audio.currentTime || 0)),
      });
    } catch (e) { /* 忽略浏览器未就绪或不支持的字段异常 */ }
  }

  function inferArtworkMime(src) {
    if (!src) return undefined;
    if (src.startsWith("data:image/svg+xml")) return "image/svg+xml";
    if (src.startsWith("data:image/png")) return "image/png";
    if (src.startsWith("data:image/webp")) return "image/webp";
    if (src.startsWith("data:image/jpeg") || src.startsWith("data:image/jpg")) return "image/jpeg";
    const clean = src.split("?")[0].split("#")[0].toLowerCase();
    if (clean.endsWith(".svg")) return "image/svg+xml";
    if (clean.endsWith(".png")) return "image/png";
    if (clean.endsWith(".webp")) return "image/webp";
    if (clean.endsWith(".jpg") || clean.endsWith(".jpeg")) return "image/jpeg";
    return undefined;
  }

  function updateMediaSession(t, cover) {
    if (!("mediaSession" in navigator)) return;
    const s = libraryLoader.getSettings();
    try {
      const artSrc = cover || DEFAULT_COVER;
      const artType = inferArtworkMime(artSrc);
      const artEntry = artType ? { src: artSrc, sizes: "512x512", type: artType } : { src: artSrc, sizes: "512x512" };
      navigator.mediaSession.metadata = new MediaMetadata({
        title: t.title,
        artist: t.artist || (t.source === "r2" ? "Cloudflare R2" : s.owner),
        album: (t.album && t.album.toLowerCase() !== "unknown album" ? t.album : "") || t.genre || (t.source === "r2" ? "R2 云端私藏" : s.repo),
        artwork: artSrc ? [artEntry] : [],
      });
    } catch (e) { /* ignore */ }
  }

  /* ---------------- keyboard ---------------- */

  document.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (libraryLoader.isModalOpen()) {
      if (e.key === "Escape" && !(typeof libraryLoader.isNativeModal === "function" && libraryLoader.isNativeModal())) {
        libraryLoader.closeSettings();
      }
      return;
    }
    if (isShortcutsModalOpen()) {
      if (e.key === "Escape" && !(els.shortcutsModal && typeof els.shortcutsModal.showModal === "function")) {
        closeShortcutsModal();
      }
      return;
    }
    if (e.key === "Escape") {
      if (studioCtrl.isOpen()) { studioCtrl.closeStudio(true); return; }
      if (els.queueDrawer && !els.queueDrawer.hidden) { closeQueueDrawer(true); return; }
      if (lyricsCtrl.isMobileOpen()) { lyricsCtrl.closeMobile(true); return; }
    }
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const target = e.target;
    const tag = (target.tagName || "").toLowerCase();
    if (target.isContentEditable || tag === "textarea" || tag === "select") return;
    if (tag === "input") {
      if (target.type !== "range") return;
      if (e.key.indexOf("Arrow") === 0) return;
    }
    if ((tag === "button" || tag === "a") && (e.key === " " || e.key === "Enter")) return;
    if (
      target.closest &&
      target.closest(".playlist-item, #queueList, .queue-drawer") &&
      (e.key === " " || e.key === "Enter" || e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End")
    ) {
      return;
    }
    if (
      target.closest &&
      target.closest(".shelf-tab") &&
      (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home" || e.key === "End")
    ) {
      return;
    }
    if (
      target.closest &&
      target.closest("#lyricsScroll") &&
      (e.key === "ArrowUp" || e.key === "ArrowDown" || e.key === "PageUp" || e.key === "PageDown" || e.key === "Home" || e.key === "End")
    ) {
      lyricsCtrl.enterUserScrollMode();
      return;
    }
    if (e.repeat && e.key.indexOf("Arrow") !== 0) return;

    switch (e.key) {
      case " ": e.preventDefault(); togglePlay(); break;
      case "ArrowRight":
        if (isFinite(audio.duration)) { e.preventDefault(); audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); }
        break;
      case "ArrowLeft":
        if (isFinite(audio.duration)) { e.preventDefault(); audio.currentTime = Math.max(0, audio.currentTime - 5); }
        break;
      case "ArrowUp": e.preventDefault(); setVolume(Number(els.volume.value) + 5); break;
      case "ArrowDown": e.preventDefault(); setVolume(Number(els.volume.value) - 5); break;
      case "n": case "N": nextTrack(false); break;
      case "p": case "P": prevTrack(); break;
      case "m": case "M": els.muteBtn.click(); break;
      case "l": case "L": lyricsCtrl.togglePanel(); break;
      case "v": case "V": audioFx.toggleVinylFx(); break;
      case "s": case "S": audioFx.toggleSynthFx(); break;
      case "r": case "R": audioFx.toggleRadioFx(); break;
      case "q": case "Q": toggleQueueDrawer(els.queueToggleBtn); break;
      case "e": case "E": studioCtrl.toggleStudio(els.studioBtn); break;
      case "d": case "D": studioCtrl.toggleEyeCareTheme(); break;
      case "x": case "X": playLuckyTrack(); break;
      case "/":
        e.preventDefault();
        if (els.searchInput) {
          els.searchInput.focus();
          els.searchInput.select();
        }
        break;
      case "?":
        e.preventDefault();
        openShortcutsModal();
        break;
      case "f": case "F":
        if (currentIndex !== -1) toggleTrackFavoriteByIndex(currentIndex);
        else toast("请先选择一首曲目再收藏", true);
        break;
      case "[":
        if (currentIndex !== -1) {
          const st = userState.setAbPointA(audio.currentTime || 0);
          toast("已设定复读起点 A：" + fmtTime(st.a));
        }
        break;
      case "]":
        if (currentIndex !== -1) {
          const res = userState.setAbPointB(audio.currentTime || 0);
          if (res.error) toast(res.error, true);
          else toast("已设定复读终点 B：" + fmtTime(res.state.b) + "（开始复读）");
        }
        break;
      case "\\": {
        const ab = userState.getAbLoopState();
        if (ab.active || ab.a !== null || ab.b !== null) {
          userState.clearAbLoop();
          toast("已清除 A-B 复读区间");
        }
        break;
      }
    }
  });

  /* ---------------- shelf tabs ---------------- */

  function initShelfTabs() {
    const tabWrap = els.genreShelfTabs;
    if (!tabWrap) return null;
    const tabs = Array.from(tabWrap.querySelectorAll(".shelf-tab"));

    function sync(focusTab) {
      tabs.forEach((b) => {
        const on = b.dataset.category === shelfCategory;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on ? "true" : "false");
        b.tabIndex = on ? 0 : -1;
        if (on && els.genreShelf && b.id) {
          els.genreShelf.setAttribute("aria-labelledby", b.id);
        }
        if (on && typeof b.scrollIntoView === "function") {
          try { b.scrollIntoView({ block: "nearest", inline: "nearest" }); } catch (e) { /* ignore */ }
        }
        if (on && focusTab) b.focus();
      });
    }

    function activateShelfTab(catId, focusTab) {
      if (catId !== shelfCategory) {
        shelfCategory = catId;
        if (shelfCategory === "personal") {
          if (activeGenre !== COLLECTION_FAVORITES && activeGenre !== COLLECTION_RECENT) {
            activeGenre = "all";
          }
        } else if (shelfCategory === "laufey") {
          laufeyZoneView = "album";
          if (activeGenre !== "all" && !isLaufeyFilterId(activeGenre)) {
            activeGenre = "all";
          }
        } else if (shelfCategory === "tfr") {
          tfrZoneView = "album";
          if (activeGenre !== "all" && !isTfrFilterId(activeGenre)) {
            activeGenre = "all";
          }
        } else if (shelfCategory === "christmas") {
          christmasZoneView = "album";
          if (activeGenre !== "all" && !isChristmasFilterId(activeGenre)) {
            activeGenre = "all";
          }
        } else if (
          activeGenre !== "all" &&
          (
            isLaufeyFilterId(activeGenre) ||
            isTfrFilterId(activeGenre) ||
            isChristmasFilterId(activeGenre) ||
            (shelfCategory !== "all" && (
              activeGenre === COLLECTION_FAVORITES ||
              activeGenre === COLLECTION_RECENT ||
              genreCategory(activeGenre) !== shelfCategory
            ))
          )
        ) {
          activeGenre = "all";
        }
        syncViewToggleUI(getEffectiveView());
        renderGenreShelf();
        applyFilter();
      }
      sync(focusTab);
    }

    tabs.forEach((btn) => {
      btn.tabIndex = btn.dataset.category === shelfCategory ? 0 : -1;
      btn.addEventListener("click", () => activateShelfTab(btn.dataset.category || "all", false));
      btn.addEventListener("keydown", (e) => {
        const visTabs = tabs.filter((b) => !b.hidden);
        const curPos = visTabs.indexOf(btn);
        if (curPos === -1 || !visTabs.length) return;
        let nextIdx = -1;
        if (e.key === "ArrowRight") nextIdx = (curPos + 1) % visTabs.length;
        else if (e.key === "ArrowLeft") nextIdx = (curPos - 1 + visTabs.length) % visTabs.length;
        else if (e.key === "Home") nextIdx = 0;
        else if (e.key === "End") nextIdx = visTabs.length - 1;
        if (nextIdx !== -1) {
          e.preventDefault();
          activateShelfTab(visTabs[nextIdx].dataset.category || "all", true);
        }
      });
    });

    return { sync };
  }

  /* ---------------- init & PWA ---------------- */

  function registerServiceWorkerIfSupported() {
    if (!("serviceWorker" in navigator)) return;
    const proto = window.location && window.location.protocol;
    if (proto !== "http:" && proto !== "https:") return;
    navigator.serviceWorker.register("./sw.js").then((reg) => {
      if (reg && reg.update) reg.update().catch(() => {});
    }).catch(() => { /* ignore offline/restricted origin */ });
  }

  function init() {
    updateRepeatUI();
    setPressedButtonState(els.shuffleBtn, shuffle);
    setView(view);
    shelfTabsApi = initShelfTabs();

    let v = parseInt(storageGet(KEYS.VOLUME, ""), 10);
    if (!isNaN(v)) {
      if (v === 80 && !storageGet("gh-vol-v2-migrated", "")) {
        v = 100;
      }
      storageSet("gh-vol-v2-migrated", "1");
      if (v > 0) lastVolume = Math.min(150, v);
      setVolume(v);
    } else {
      storageSet("gh-vol-v2-migrated", "1");
      setVolume(100);
    }
    syncSlider(els.seek);

    lyricsCtrl.init();
    studioCtrl.init();
    audioFx.syncUI();
    if (els.vinylFxBtn) els.vinylFxBtn.addEventListener("click", audioFx.toggleVinylFx);
    if (els.synthFxBtn) els.synthFxBtn.addEventListener("click", audioFx.toggleSynthFx);
    if (els.radioFxBtn) els.radioFxBtn.addEventListener("click", audioFx.toggleRadioFx);
    if (els.festiveSnowToggleBtn) {
      els.festiveSnowToggleBtn.addEventListener("click", () => {
        festiveSnowPref = !festiveSnowPref;
        storageSet(KEYS.FESTIVE_FX, festiveSnowPref ? "1" : "0");
        syncChristmasAtmosphere();
        toast(festiveSnowPref ? "已开启圣诞冬日飘雪微效" : "已关闭页面飘雪微效");
      });
    }
    if (els.christmasFireplaceBtn && typeof studioCtrl.toggleFireplaceAmbient === "function") {
      els.christmasFireplaceBtn.addEventListener("click", studioCtrl.toggleFireplaceAmbient);
    }
    document.addEventListener("visibilitychange", syncChristmasAtmosphere);
    syncChristmasAtmosphere();

    updateQueueUI();
    setupMediaSession();
    registerServiceWorkerIfSupported();
    libraryLoader.loadLibrary(false);
  }

  init();
})();
