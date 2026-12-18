import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function createBrowserSandbox(initialStorage = {}) {
  const store = new Map(Object.entries(initialStorage));
  const windowObj = {
    location: {
      href: "https://williamqaqq.github.io/music-box/index.html#foo=1",
      protocol: "https:",
      origin: "https://williamqaqq.github.io",
      hash: "",
    },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    document: null,
    navigator: {},
    URLSearchParams,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  };
  windowObj.window = windowObj;
  windowObj.globalThis = windowObj;
  return { sandbox: vm.createContext(windowObj), store };
}

function loadScriptIntoSandbox(sandbox, relPath) {
  const code = fs.readFileSync(path.join(ROOT, relPath), "utf8");
  vm.runInContext(code, sandbox, { filename: relPath });
}

test("HTML/SW/CSS structural invariants & asset version v58", () => {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const sw = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "style.css"), "utf8");
  const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const lyricsJs = fs.readFileSync(path.join(ROOT, "js/lyrics.js"), "utf8");

  const expectedScripts = [
    "js/theme-init.js?v=58",
    "js/catalog-data.js?v=58",
    "js/user-state.js?v=58",
    "js/library-loader.js?v=58",
    "js/audio-fx.js?v=58",
    "js/lyrics.js?v=58",
    "js/studio-ui.js?v=58",
    "app.js?v=58",
  ];

  let lastPos = -1;
  for (const src of expectedScripts) {
    const idx = html.indexOf(`src="${src}"`);
    assert.ok(idx > lastPos, `Script ${src} missing or out of defer order in index.html`);
    lastPos = idx;
    assert.ok(sw.includes(src), `sw.js SHELL_ASSETS missing ${src}`);
  }
  assert.ok(
    html.includes('<link rel="preconnect" href="https://music-box-r2-gateway.chattsun268.workers.dev" crossorigin>'),
    "index.html missing R2 gateway preconnect hint"
  );
  assert.ok(html.includes('<meta name="color-scheme" content="light dark">'), "index.html missing light dark color-scheme meta");
  assert.ok(html.includes('href="style.css?v=58"'), "index.html missing style.css?v=58");
  assert.ok(html.includes('id="cinemaLinkBtn"') && html.includes('href="https://williamqaqq.github.io/video-box/"'), "index.html missing #cinemaLinkBtn cross-link");
  assert.ok(html.includes('class="skip-link visually-hidden"'), "index.html missing skip link for keyboard users");
  assert.ok(html.includes('<search class="toolbar" id="mainCatalog"'), "index.html must use semantic <search> landmark for toolbar");
  assert.ok(html.includes('id="lyricsScroll" role="region"'), "Scrollable #lyricsScroll must have role=region when aria-label is set");
  assert.ok(html.includes('<div class="queue-drawer" id="queueDrawer" role="dialog"'), "#queueDrawer should not override <aside> landmark with role=dialog");
  assert.ok(html.includes('<h3 class="studio-sec-title">'), "#studioPanel sections must use semantic <h3> headings");
  assert.ok(html.includes('id="themeToggleBtn"'), "index.html missing #themeToggleBtn eye-care dark toggle button");
  assert.ok(html.includes('data-theme="eyecare"') && html.includes('data-theme="light"') && html.includes('data-theme="dark"') && html.includes('data-theme="system"'), "index.html missing studio theme selector pills");
  assert.ok(html.includes('<dialog class="modal" id="settingsModal" closedby="any"'), "index.html must use native <dialog closedby=\"any\"> for settingsModal");
  assert.ok(html.includes('id="radioFxBtn"'), "index.html missing #radioFxBtn button");
  assert.ok(html.includes('id="radioMixRange"'), "index.html missing #radioMixRange slider");
  assert.ok(
    html.includes('data-radio-band="fm"') &&
    html.includes('data-radio-band="air"') &&
    html.includes('data-radio-band="marine"'),
    "index.html missing radio band buttons"
  );
  assert.ok(
    html.includes('data-radio-noise="obstacle"') &&
    html.includes('data-radio-noise="qrm"') &&
    html.includes('id="radioNoiseRange"'),
    "index.html missing radio noise controls"
  );
  assert.ok(
    html.includes('data-ambient="rain"') &&
    html.includes('data-ambient="thunder"') &&
    html.includes('data-ambient="wild"') &&
    html.includes('data-ambient="city"') &&
    html.includes('data-ambient="fireplace"') &&
    html.includes('id="ambientLevelRange"'),
    "index.html missing ambient soundscape controls"
  );
  assert.ok(html.includes('id="luckyPlayBtn"'), "index.html missing #luckyPlayBtn");
  assert.ok(html.includes('id="shortcutsBtn"'), "index.html missing #shortcutsBtn");
  assert.ok(html.includes('<dialog class="modal" id="shortcutsModal" closedby="any"'), "index.html missing native #shortcutsModal");
  assert.equal(html.includes('id="shortcutsModal" role="dialog"'), false, "Native #shortcutsModal must not set redundant role=dialog");
  assert.ok(html.includes('id="exportProfileBtn"') && html.includes('id="importProfileBtn"'), "index.html missing profile backup controls");
  assert.ok(html.includes('id="eqPreamp"'), "index.html missing #eqPreamp preamp slider");
  assert.ok(html.includes('http-equiv="Content-Security-Policy"'), "index.html missing Content-Security-Policy meta");
  assert.ok(html.includes("script-src 'self'"), "CSP must restrict script-src to 'self'");
  assert.ok(html.includes('name="referrer" content="strict-origin-when-cross-origin"'), "index.html missing referrer policy meta");
  assert.ok(html.includes('rel="manifest" href="manifest.webmanifest"'), "index.html missing manifest link");
  assert.ok(html.includes('<dialog id="studioPanel" class="studio-popover" popover="auto"'), "Missing <dialog popover=\"auto\">");
  assert.ok(html.includes('<fieldset class="source-mode-group">'), "Missing sourceMode radio fieldset");
  assert.ok(html.includes('id="setR2Url"'), "Missing #setR2Url input");
  assert.ok(html.includes('id="r2QuotaDetails"'), "Missing #r2QuotaDetails monitor panel");
  assert.ok(html.includes('id="quotaDailyBar"'), "Missing #quotaDailyBar <progress> meter");
  assert.ok(sw.includes('const VERSION = "v58";'), "sw.js VERSION must match v58");
  assert.ok(html.includes('<meta name="text-scale" content="scale">'), "index.html must opt in to OS text-scale");
  assert.ok(html.includes('app.js?v=58'), "index.html must reference ?v=58 assets");
  assert.ok(sw.includes("networkFirst(req, SHELL_CACHE)"), "sw.js must use networkFirst for HTML document navigation");
  assert.ok(sw.includes("cacheFirst(req, SHELL_CACHE)"), "sw.js must use cacheFirst for versioned CSS/JS assets");
  assert.ok(sw.includes("AUDIO_META_CACHE") && sw.includes("AUDIO_LRU_KEY") && sw.includes("ensureLruHydrated"), "sw.js must persist audio LRU metadata across SW upgrades and restarts");
  assert.ok(sw.includes("isAllowedAudioUrl(parsedUrl)") && sw.includes("parsedUrl.origin === self.location.origin"), "sw.js CACHE_TRACK must enforce strict origin allowlist");
  assert.ok(!sw.includes('return caches.match("./index.html");\n}'), "staleWhileRevalidate must not fall back to HTML for JS/CSS assets");
  assert.equal(lyricsJs.includes("innerHTML"), false, "lyrics.js must use replaceChildren() instead of innerHTML");
  assert.ok(css.includes("color-scheme: light dark;"), "style.css must declare color-scheme: light dark");
  assert.ok(css.includes(".lyrics-body:has(> .lyrics-scroll:focus-visible)"), "style.css must draw focus ring on unmasked .lyrics-body");
  assert.ok(css.includes(".ghost-btn:hover:not(:disabled)"), "style.css must gate .ghost-btn:hover with :not(:disabled)");
  assert.ok(css.includes("scroll-padding-bottom:") && css.includes("scroll-padding-top:"), "style.css must set scroll-padding on html so fixed bars never obscure focused controls");
  assert.ok(css.includes(".r2-quota-toggle::before") && css.includes(".r2-quota-panel[open] > .r2-quota-toggle::before"), "style.css must provide directional disclosure cue when hiding native summary marker");
  assert.ok(css.includes(".playlist-play-btn") && css.includes(".lyric-line-btn"), "style.css must style sibling native buttons for playlist rows and timed lyrics");
  assert.ok(css.includes('meta[name="color-scheme"][content="dark"]') && css.includes('meta[name="color-scheme"][content="light"]'), "style.css must map meta[name=color-scheme] back to :root");
  assert.ok(css.includes("light-dark("), "style.css must progressively enhance palette tokens with light-dark()");
  assert.ok(css.includes(':root[data-eye-care="1"]'), "style.css must define eye-care low-glare dark mode palette");
  assert.ok(css.includes("dialog.modal[open]") && css.includes("dialog:modal") && css.includes("dialog.modal::backdrop"), "style.css must scope native dialog layout to [open] and prevent modal/backdrop scroll chaining");
  assert.ok(css.includes("@media (forced-colors: active)"), "style.css must support forced-colors high contrast mode");
  assert.ok(css.includes("scrollbar-width: auto;"), "style.css must reset scrollbar-width inside @supports not (scrollbar-color: auto)");
  assert.ok(css.includes(".radio-fx-btn") && css.includes("body.radio-fx-active"), "style.css must style .radio-fx-btn and body.radio-fx-active");
  assert.ok(css.includes("[hidden] { display: none !important; }"), "style.css must preserve [hidden] override");
  assert.ok(css.includes(".studio-popover:is(:popover-open, .\\:popover-open, .studio-open)"), "Dialog display must be scoped to open state");
  assert.ok(css.includes("content-visibility: auto"), "Spectrum box must use content-visibility: auto");
  assert.equal(css.includes("background-attachment: fixed"), false, "style.css must not use paint-heavy background-attachment: fixed");
  assert.equal(css.includes("background-attachment: scroll"), false, "style.css must not keep dead background-attachment: scroll rule");
  assert.equal(appJs.includes(".innerHTML"), false, "app.js must not use innerHTML");
  assert.ok(appJs.includes("e.isComposing || e.keyCode === 229"), "app.js must guard CJK IME composition on keydown");
  assert.ok(lyricsJs.includes("e.isComposing || e.keyCode === 229"), "lyrics.js must guard CJK IME composition on search keydown");
  assert.ok(appJs.includes("order.slice().sort("), "app.js must use non-mutating slice().sort() for Safari compat");
  assert.ok(appJs.includes("playlist-play-btn") && lyricsJs.includes("lyric-line-btn"), "Track rows and timed lyrics must expose native sibling buttons instead of nested/non-button interactive li elements");
  assert.ok(sw.includes("touchAudioCacheEntry") && sw.includes("hasCachedAudioMetadataChanged"), "sw.js must refresh LRU order and revalidate cached audio metadata");
  assert.ok(css.includes("body::before") && css.includes("contain: strict"), "style.css must isolate fixed backdrop on body::before");
  assert.ok(css.includes(".queue-item") && css.includes("@supports not (content-visibility: auto)"), "style.css must gate queue item content-visibility cleanly");
  assert.ok(appJs.includes("ZH_COLLATOR") && appJs.includes("next._canonKey") && appJs.includes("next._genreRank"), "app.js must precompute lookup keys and genre sort metadata");
  assert.ok(css.includes('[aria-invalid="true"]'), "style.css must style aria-invalid form inputs");
  assert.ok(
    css.includes(".r2-quota-bar::-webkit-progress-value") && css.includes(".r2-quota-bar::-moz-progress-bar"),
    "style.css must define separate WebKit and Firefox progress bar rules"
  );
  assert.equal(
    /::-webkit-progress-value\s*,\s*[^\n]*::-moz-progress-bar/.test(css),
    false,
    "style.css must NOT group -webkit- and -moz- progress pseudo-elements"
  );
});

test("catalog-data: share hash, LRC export, signature, search matching", () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  const cat = sandbox.__MusicBox.catalog;

  const built = cat.buildTrackShareUrl("music/01.爵士/曲目 1.mp3", 94.8);
  assert.ok(built.includes("#track="), "Should encode #track=");
  const hashPart = built.slice(built.indexOf("#"));
  const parsed = cat.parseTrackShareHash(hashPart);
  assert.deepEqual({ url: parsed.url, time: parsed.time }, { url: "music/01.爵士/曲目 1.mp3", time: 94 });
  assert.equal(cat.parseTrackShareHash("#other=1"), null);

  const lrcText = cat.formatLrcExport(
    { title: "Test Song", artist: "Tester", album: "Salon" },
    {
      type: "synced",
      lines: [
        { time: 5.5, text: "Line One", trans: "第一行" },
        { time: 65.25, text: "Line Two", trans: "" },
      ],
    },
    true
  );
  assert.ok(lrcText.includes("[ti:Test Song]"));
  assert.ok(lrcText.includes("[00:05.50]Line One / 第一行"));
  assert.ok(lrcText.includes("[01:05.25]Line Two"));

  const sig1 = cat.hashLibrarySignature([{ url: "a.mp3", title: "A", artist: "X", album: "", genre: "Jazz" }], new Map());
  const sig2 = cat.hashLibrarySignature([{ url: "a.mp3", title: "A", artist: "X", album: "", genre: "Jazz" }], new Map());
  const sig3 = cat.hashLibrarySignature([{ url: "b.mp3", title: "A", artist: "X", album: "", genre: "Jazz" }], new Map());
  assert.equal(sig1, sig2);
  assert.notEqual(sig1, sig3);

  const key = cat.buildSearchKey({ title: "Катюша", artist: "红旗歌舞团", genre: "俄罗斯军歌" });
  assert.equal(cat.matchesSearchTokens(key, cat.tokenizeQuery("红旗 军歌")), true);
  assert.equal(cat.matchesSearchTokens(key, cat.tokenizeQuery("红旗 爵士")), false);

  assert.equal(
    cat.normalizeR2BaseUrl("https://music-box-r2-gateway.demo.workers.dev///?foo=1#bar"),
    "https://music-box-r2-gateway.demo.workers.dev"
  );
  assert.ok(cat.DEFAULT_R2_GATEWAY.startsWith("https://"), "DEFAULT_R2_GATEWAY should point to deployed HTTPS gateway");
  assert.equal(cat.normalizeR2BaseUrl("javascript:alert(1)"), "");
  assert.equal(cat.normalizeR2BaseUrl("not a url"), "");

  const r2Unsigned = cat.resolveR2Track(
    {
      name: "Song A.mp3",
      title: "Song A",
      artist: "Tester",
      genre: "民谣诗篇",
      path: "民谣/Song A.mp3",
      url: "民谣/Song A.mp3",
      cover: "民谣/cover.jpg",
    },
    "https://gw.example.workers.dev/"
  );
  assert.equal(
    r2Unsigned.url,
    "https://gw.example.workers.dev/media/%E6%B0%91%E8%B0%A3/Song%20A.mp3"
  );
  assert.equal(
    r2Unsigned.cover,
    "https://gw.example.workers.dev/media/%E6%B0%91%E8%B0%A3/cover.jpg"
  );
  assert.equal(r2Unsigned.source, "r2");

  const r2Signed = cat.resolveR2Track(
    {
      title: "Signed Song",
      artist: "Tester",
      path: "Private/Signed.mp3",
      url: "https://gw.example.workers.dev/media/Private/Signed.mp3?exp=1999999999&sig=abcd",
    },
    "https://gw.example.workers.dev"
  );
  assert.equal(
    r2Signed.url,
    "https://gw.example.workers.dev/media/Private/Signed.mp3?exp=1999999999&sig=abcd"
  );
  assert.equal(r2Signed.path, "Private/Signed.mp3");

  assert.equal(
    cat.canonicalTrackKey("https://gw.example.workers.dev/media/Private/Signed.mp3?exp=1999999999&sig=abcd"),
    "https://gw.example.workers.dev/media/Private/Signed.mp3"
  );
  const signedShareUrl = cat.buildTrackShareUrl(
    "https://gw.example.workers.dev/media/Private/Signed.mp3?exp=1999999999&sig=abcd",
    42
  );
  const parsedSignedShare = cat.parseTrackShareHash(signedShareUrl.slice(signedShareUrl.indexOf("#")));
  assert.equal(parsedSignedShare.url, "https://gw.example.workers.dev/media/Private/Signed.mp3");
  assert.equal(parsedSignedShare.time, 42);

  // Rotating exp/sig query params should not alter hashLibrarySignature
  const sigSignedA = cat.hashLibrarySignature(
    [{ url: "https://gw.example.workers.dev/media/A.mp3?exp=1000&sig=111", title: "A", artist: "X", album: "", genre: "Jazz", cover: "https://gw.example.workers.dev/media/c.jpg?exp=1000&sig=111" }],
    new Map([["dir", "https://gw.example.workers.dev/media/c.jpg?exp=1000&sig=111"]])
  );
  const sigSignedB = cat.hashLibrarySignature(
    [{ url: "https://gw.example.workers.dev/media/A.mp3?exp=2000&sig=222", title: "A", artist: "X", album: "", genre: "Jazz", cover: "https://gw.example.workers.dev/media/c.jpg?exp=2000&sig=222" }],
    new Map([["dir", "https://gw.example.workers.dev/media/c.jpg?exp=2000&sig=222"]])
  );
  assert.equal(sigSignedA, sigSignedB, "Rotating HMAC exp/sig should not change catalog content signature");

  // inferGenre should handle unencoded fast-path, URL-encoded filenames, and malformed % escapes cleanly
  assert.equal(
    cat.inferGenre("", "", "music/LBI利比 - 跳楼机.mp3?exp=123#top"),
    "流金热浪 · 时代新声"
  );
  assert.equal(
    cat.inferGenre("", "", "https://gw.example.workers.dev/media/" + encodeURIComponent("LBI利比 - 跳楼机.mp3") + "?exp=123&sig=abc"),
    "流金热浪 · 时代新声"
  );
  assert.equal(
    cat.inferGenre("Unknown", "古典沙龙 · 剧场礼乐", "music/%ZZ_broken.mp3?v=1#t=2"),
    "古典沙龙 · 剧场礼乐"
  );

  // isSafeMediaUrl & parseTrackShareHash reject dangerous schemes (javascript:, data:, //)
  assert.equal(cat.isSafeMediaUrl("music/01.爵士/A.mp3"), true);
  assert.equal(cat.isSafeMediaUrl("https://gw.example.workers.dev/media/A.mp3"), true);
  assert.equal(cat.isSafeMediaUrl("javascript:alert(1)"), false);
  assert.equal(cat.isSafeMediaUrl("data:text/html,<script>alert(1)</script>"), false);
  assert.equal(cat.isSafeMediaUrl("//evil.example/a.mp3"), false);
  assert.equal(cat.parseTrackShareHash("#track=javascript:alert(1)&t=10"), null);
  assert.equal(cat.resolveR2Track({ url: "javascript:alert(1)" }, "https://gw.example.workers.dev"), null);
});

test("user-state: favorites, recent deduplication/cap, resume & A-B loop", () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/user-state.js");

  let lastSleepFade = 1;
  let sleepExpired = false;
  const ctrl = sandbox.__MusicBox.createUserStateController({
    onSleepFade: (f) => { lastSleepFade = f; },
    onSleepExpire: () => { sleepExpired = true; },
  });

  const events = [];
  const unsub = ctrl.subscribe("favorites", (p) => events.push(p));
  assert.equal(ctrl.toggleFavorite("t1.mp3"), true);
  assert.equal(ctrl.toggleFavorite("t2.mp3"), true);
  assert.equal(ctrl.isFavorite("t1.mp3"), true);
  assert.deepEqual(Array.from(ctrl.getFavoriteUrls()), ["t2.mp3", "t1.mp3"]);
  assert.equal(events.length, 2);
  assert.equal(ctrl.toggleFavorite("t1.mp3"), false);
  unsub();

  for (let i = 0; i < 50; i++) {
    ctrl.recordRecent(`song-${i}.mp3`);
  }
  assert.equal(ctrl.getRecentCount(), 45);
  assert.equal(ctrl.getRecentUrls()[0], "song-49.mp3");
  ctrl.recordRecent("song-40.mp3");
  assert.equal(ctrl.getRecentUrls()[0], "song-40.mp3");
  assert.equal(ctrl.getRecentCount(), 45);

  ctrl.saveResume("song-40.mp3", 77, "Song 40", true);
  const res = ctrl.getResume();
  assert.equal(res.url, "song-40.mp3");
  assert.equal(res.time, 77);

  ctrl.setAbPointA(12);
  const badB = ctrl.setAbPointB(12.2);
  assert.ok(badB.error, "Should reject B <= A + 0.4s");
  const goodB = ctrl.setAbPointB(24);
  assert.equal(goodB.state.active, true);
  assert.equal(ctrl.getAbJumpTarget(15), null);
  assert.equal(ctrl.getAbJumpTarget(24.1), 12);
  assert.equal(ctrl.getAbJumpTarget(5), 12);
  ctrl.clearAbLoop();
  assert.equal(ctrl.getAbLoopState().active, false);

  ctrl.setSleepTimer(60);
  assert.equal(ctrl.getSleepSnapshot().mode, "countdown");
  assert.equal(ctrl.getSleepSnapshot().targetMinutes, 60);
  ctrl.setSleepTimer("track_end");
  assert.equal(ctrl.getSleepSnapshot().targetMinutes, 0);
  assert.equal(ctrl.notifyTrackEndedForSleep(), true);
  assert.equal(ctrl.notifyTrackEndedForSleep(), false);
  assert.equal(lastSleepFade, 1);
  assert.equal(sleepExpired, false);

  // Signed R2 URLs with rotating exp/sig share the same canonical identity across refreshes
  assert.equal(ctrl.toggleFavorite("https://gw.example.workers.dev/media/Private/A.mp3?exp=1000&sig=old"), true);
  assert.equal(ctrl.isFavorite("https://gw.example.workers.dev/media/Private/A.mp3?exp=2000&sig=new"), true);
  ctrl.recordRecent("https://gw.example.workers.dev/media/Private/A.mp3?exp=1000&sig=old");
  assert.equal(ctrl.getRecentUrls()[0], "https://gw.example.workers.dev/media/Private/A.mp3");
  ctrl.saveResume("https://gw.example.workers.dev/media/Private/A.mp3?exp=2000&sig=new", 55, "Signed A", true);
  assert.equal(ctrl.getResume().url, "https://gw.example.workers.dev/media/Private/A.mp3");

  // Cross-tab storage sync updates favorites & recent without overwriting other tabs
  let storageHandler = null;
  const { sandbox: syncSb, store: syncStore } = createBrowserSandbox();
  syncSb.window.addEventListener = (ev, fn) => {
    if (ev === "storage") storageHandler = fn;
  };
  loadScriptIntoSandbox(syncSb, "js/catalog-data.js");
  loadScriptIntoSandbox(syncSb, "js/user-state.js");
  const syncCtrl = syncSb.__MusicBox.createUserStateController();
  const syncEvents = [];
  syncCtrl.subscribe("favorites", (p) => syncEvents.push(p));
  syncStore.set(syncSb.__MusicBox.catalog.KEYS.FAVORITES, JSON.stringify(["remote-tab.mp3"]));
  assert.equal(typeof storageHandler, "function");
  storageHandler({ key: syncSb.__MusicBox.catalog.KEYS.FAVORITES, storageArea: syncSb.localStorage });
  assert.equal(syncCtrl.isFavorite("remote-tab.mp3"), true);
  assert.equal(syncEvents[0] && syncEvents[0].crossTab, true);

  // Profile export & import merges safe URLs and rejects invalid/unsafe entries
  const exported = ctrl.exportProfileData();
  assert.equal(exported.app, "github-music-box");
  assert.ok(exported.favorites.length >= 1 && exported.recent.length >= 1);
  assert.equal(ctrl.importProfileData("bad").ok, false);
  const imported = ctrl.importProfileData({
    favorites: ["music/Imported.mp3", "javascript:alert(1)"],
    recent: ["music/RecentImport.mp3", "data:text/html,xss"],
  });
  assert.equal(imported.ok, true);
  assert.equal(ctrl.isFavorite("music/Imported.mp3"), true);
  assert.equal(ctrl.isFavorite("javascript:alert(1)"), false);
  assert.equal(ctrl.getRecentUrls()[0], "music/RecentImport.mp3");
});

test("music.json & lyrics.json integrity on disk", () => {
  const musicList = JSON.parse(fs.readFileSync(path.join(ROOT, "music.json"), "utf8"));
  assert.ok(Array.isArray(musicList) && musicList.length >= 226, "music.json should contain at least 226 tracks");
  let missingAudio = 0;
  let totalBytes = 0;
  const bySize = new Map();
  for (const item of musicList) {
    assert.ok(item.url && item.title, "Track must have url and title");
    const fullPath = path.join(ROOT, item.url);
    if (!fs.existsSync(fullPath)) {
      missingAudio++;
    } else {
      const sz = fs.statSync(fullPath).size;
      totalBytes += sz;
      const list = bySize.get(sz) || [];
      list.push(fullPath);
      bySize.set(sz, list);
    }
  }
  assert.equal(missingAudio, 0, "All music.json audio files must exist under repo root");
  assert.ok(totalBytes < 995 * 1024 * 1024, `music/ total bytes (${totalBytes}) must stay under 995 MiB`);
  const dupGroups = [];
  for (const paths of bySize.values()) {
    if (paths.length < 2) continue;
    const byHash = new Map();
    for (const p of paths) {
      const h = crypto.createHash("md5").update(fs.readFileSync(p)).digest("hex");
      const group = byHash.get(h) || [];
      group.push(path.basename(p));
      byHash.set(h, group);
    }
    for (const g of byHash.values()) {
      if (g.length > 1) dupGroups.push(g);
    }
  }
  assert.deepEqual(dupGroups, [], "music/ must not contain byte-identical duplicate audio files");

  const lyricsMap = JSON.parse(fs.readFileSync(path.join(ROOT, "lyrics.json"), "utf8"));
  assert.equal(typeof lyricsMap, "object");
  assert.ok(Object.keys(lyricsMap).length > 50, "lyrics.json must contain catalog entries");

  const swanKey = "music/Tchaikovsky Swan Lake Suite, Op. 20a I. Scene Swan Theme. Moderato - Berliner Philharmoniker.mp3";
  const swanTrack = musicList.find((t) => t.url === swanKey);
  assert.ok(swanTrack, "Swan Lake Suite track must exist in music.json");
  assert.equal(swanTrack.genre, "古典沙龙 · 剧场礼乐");
  assert.equal(swanTrack.artist, "Pyotr Ilyich Tchaikovsky, Berliner Philharmoniker");
  assert.equal(swanTrack.title, "Swan Lake Suite, Op. 20a: I. Scene (Swan Theme. Moderato)");
  assert.deepEqual(lyricsMap[swanKey], { type: "instrumental" });

  const gstkKey = "music/Band of the Grenadier Guards - God Save the King (天佑吾王 - 英国国歌).mp3";
  const gstkTrack = musicList.find((t) => t.url === gstkKey);
  assert.ok(gstkTrack, "God Save the King track must exist in music.json");
  assert.equal(gstkTrack.genre, "国歌军乐 · 英国");
  assert.equal(gstkTrack.artist, "Royal Philharmonic Orchestra, City of London Choir");
  assert.equal(lyricsMap[gstkKey].type, "synced");
  assert.ok(lyricsMap[gstkKey].lrc.includes("God save our gracious King"));
  assert.ok(lyricsMap[gstkKey].tlyric.includes("天佑吾王"));

  const genreCounts = new Map();
  for (const item of musicList) {
    genreCounts.set(item.genre, (genreCounts.get(item.genre) || 0) + 1);
    assert.ok(lyricsMap[item.url], `Missing lyrics.json entry for ${item.url}`);
  }
  assert.ok(genreCounts.get("国歌军乐 · 英国") >= 10, "UK National Anthem & Marches must have at least 10 tracks");
  assert.ok(genreCounts.get("光影留声 · 银幕经典") >= 5, "Film Scores genre must have at least 5 tracks");
  assert.ok(genreCounts.get("霓虹夜航 · 都市律动") >= 5, "City Pop & Synthwave genre must have at least 5 tracks");
  assert.ok(genreCounts.get("拉丁微醺 · 波萨香颂") >= 5, "Bossa Nova & Chanson genre must have at least 5 tracks");
  assert.ok(genreCounts.get("街巷叙事 · 民谣流行") >= 6, "Urban Folk genre must have at least 6 tracks");
});

test("sw.js: Blob Range slicing (206/416) & networkFirst 5xx cache fallback", async () => {
  const swCode = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const mockCacheStore = new Map();
  const mockCache = {
    async match(req) {
      const k = typeof req === "string" ? req : req.url;
      return mockCacheStore.get(k) || mockCacheStore.get("./index.html") || undefined;
    },
    async put(req, res) {
      const k = typeof req === "string" ? req : req.url;
      mockCacheStore.set(k, res);
    },
  };
  mockCacheStore.set("https://williamqaqq.github.io/music-box/", new Response("<html>cached-shell</html>", { status: 200 }));

  const swHandlers = {};
  let swFetchCount = 0;
  const swCtx = {
    location: { origin: "https://williamqaqq.github.io", href: "https://williamqaqq.github.io/music-box/sw.js" },
    addEventListener: (ev, fn) => { swHandlers[ev] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    caches: { open: async () => mockCache, keys: async () => [], delete: async () => true },
    fetch: async () => { swFetchCount++; return new Response("Upstream Bad Gateway", { status: 502 }); },
    Request,
    Response,
    Headers,
    Blob,
    URL,
    Promise,
    setTimeout,
    clearTimeout,
  };
  swCtx.self = swCtx;
  vm.createContext(swCtx);
  vm.runInContext(swCode, swCtx, { filename: "sw.js" });

  // Range via Blob slice (and strips Content-Encoding on decoded Blob slices)
  const fullAudio = new Response(new Uint8Array([10, 11, 12, 13, 14, 15, 16, 17, 18, 19]), {
    status: 200,
    headers: { "Content-Type": "audio/mpeg", "Content-Encoding": "gzip" },
  });
  const partRes = await swCtx.buildRangeResponse(fullAudio, "bytes=2-5");
  assert.equal(partRes.status, 206);
  assert.equal(partRes.headers.get("Content-Range"), "bytes 2-5/10");
  assert.equal(partRes.headers.get("Content-Length"), "4");
  assert.equal(partRes.headers.get("Content-Encoding"), null, "206 Blob range response must strip Content-Encoding");
  assert.deepEqual(Array.from(new Uint8Array(await partRes.arrayBuffer())), [12, 13, 14, 15]);

  const suffixRes = await swCtx.buildRangeResponse(
    new Response(new Uint8Array([0, 1, 2, 3, 4]), { status: 200, headers: { "Content-Type": "audio/mpeg" } }),
    "bytes=-2"
  );
  assert.equal(suffixRes.status, 206);
  assert.equal(suffixRes.headers.get("Content-Range"), "bytes 3-4/5");
  assert.deepEqual(Array.from(new Uint8Array(await suffixRes.arrayBuffer())), [3, 4]);

  const badRange = await swCtx.buildRangeResponse(
    new Response(new Uint8Array([0, 1, 2]), { status: 200 }),
    "bytes=99-"
  );
  assert.equal(badRange.status, 416);

  // networkFirst falls back to cached response when upstream returns >= 500
  const navReq = new Request("https://williamqaqq.github.io/music-box/");
  const fallbackRes = await swCtx.networkFirst(navReq, "music-box-shell-v37");
  assert.equal(fallbackRes.status, 200);
  assert.equal(await fallbackRes.text(), "<html>cached-shell</html>");

  // CACHE_TRACK must reject prefix-spoofed external origins like https://williamqaqq.github.io.evil.com/...
  const fetchBefore = swFetchCount;
  const pendingMsgs = [];
  swHandlers.message({
    data: { type: "CACHE_TRACK", url: "https://williamqaqq.github.io.evil.com/track.mp3" },
    waitUntil: (p) => pendingMsgs.push(p),
  });
  await Promise.all(pendingMsgs);
  assert.equal(swFetchCount, fetchBefore, "CACHE_TRACK must reject prefix-spoofed cross-origin URLs");

  // cacheFirst serves versioned CSS/JS from cache without network fetch, and LRU persists to DATA_CACHE
  const verReq = new Request("https://williamqaqq.github.io/music-box/app.js?v=48");
  mockCacheStore.set(verReq.url, new Response("/* cached v48 */", { status: 200 }));
  const fetchBeforeCf = swFetchCount;
  const cfRes = await swCtx.cacheFirst(verReq, "music-box-shell-v48");
  assert.equal(swFetchCount, fetchBeforeCf, "cacheFirst must serve cached versioned asset without fetching");
  assert.equal(await cfRes.text(), "/* cached v48 */");

  swCtx.touchAudioCacheEntry("https://williamqaqq.github.io/music-box/music/lru-test.mp3");
  await swCtx.persistAudioLru();
  const persistedLru = mockCacheStore.get("./__audio-lru-v1__");
  assert.ok(persistedLru, "persistAudioLru must write LRU state to DATA_CACHE");
  const lruJson = await persistedLru.json();
  assert.ok(
    Array.isArray(lruJson.entries) && lruJson.entries.some(([u]) => u.endsWith("lru-test.mp3")),
    "Persisted LRU must retain touched track URL"
  );
});

test("audio-fx: EQ & radio station DSP branches delay disconnect until gain ramp finishes", async () => {
  const { sandbox } = createBrowserSandbox();
  const makeParam = (initVal = 0) => ({
    value: initVal,
    setTargetAtTime(v) { this.value = v; },
    setValueAtTime(v) { this.value = v; },
    linearRampToValueAtTime(v) { this.value = v; },
    cancelScheduledValues() {},
  });
  const makeNode = () => ({
    connect() {},
    disconnect() {},
    start() {},
    stop() {},
    gain: makeParam(0),
    frequency: makeParam(440),
    Q: makeParam(1),
    delayTime: makeParam(0),
    threshold: makeParam(-20),
    knee: makeParam(10),
    ratio: makeParam(4),
    attack: makeParam(0.01),
    release: makeParam(0.1),
    type: "",
    loop: false,
    buffer: null,
    curve: null,
    oversample: "none",
  });
  let mockMusicLevel = 0.012;
  class MockAudioContext {
    constructor() {
      this.currentTime = 0;
      this.sampleRate = 8000;
      this.state = "running";
      this.destination = makeNode();
    }
    createGain() { return makeNode(); }
    createBiquadFilter() { return makeNode(); }
    createDelay() { return makeNode(); }
    createChannelSplitter() { return makeNode(); }
    createChannelMerger() { return makeNode(); }
    createWaveShaper() { return makeNode(); }
    createDynamicsCompressor() { return makeNode(); }
    createOscillator() { return makeNode(); }
    createBufferSource() { return makeNode(); }
    createBuffer(channels, length) {
      const chs = Array.from({ length: channels }, () => new Float32Array(length));
      return { getChannelData: (i) => chs[i] };
    }
    createMediaElementSource() { return makeNode(); }
    createAnalyser() {
      return {
        ...makeNode(),
        fftSize: 256,
        frequencyBinCount: 64,
        getByteFrequencyData() {},
        getFloatTimeDomainData(arr) { arr.fill(mockMusicLevel); },
      };
    }
    resume() { return Promise.resolve(); }
    suspend() { return Promise.resolve(); }
  }
  sandbox.AudioContext = MockAudioContext;
  sandbox.document = { body: { classList: { toggle() {} } } };
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/audio-fx.js");

  const mockAudio = {
    paused: false,
    volume: 0.8,
    addEventListener() {},
  };
  const fx = sandbox.__MusicBox.createAudioFxController({
    audio: mockAudio,
    vinylBtn: { classList: { toggle() {} }, setAttribute() {} },
    synthBtn: { classList: { toggle() {} }, setAttribute() {} },
    radioBtn: { classList: { toggle() {} }, setAttribute() {} },
  });

  fx.setEqBand("bass", 4);
  assert.equal(fx.isEqConnected(), true);
  fx.applyEqPreset("flat");
  assert.equal(fx.isEqConnected(), true, "EQ must stay connected briefly while ramping down to prevent click");
  await new Promise((r) => setTimeout(r, 190));
  assert.equal(fx.isEqConnected(), false, "EQ disconnects cleanly after BYPASS_DISCONNECT_DELAY_MS");

  // Radio station mode DSP branch connects on enable, updates mix, bands, and interference modes, and disconnects after ramp-down
  fx.toggleRadioFx();
  assert.equal(fx.isRadioEnabled(), true);
  assert.equal(fx.isRadioConnected(), true);
  fx.setFxMix("radio", 1.3);
  assert.equal(fx.getFxMix().radio, 1.3);
  for (const band of ["sw", "lw", "fm", "vhf", "air", "marine"]) {
    const t = fx.setRadioBand(band, false);
    assert.equal(t.band, band);
  }
  for (const noise of ["qrn", "qrm", "obstacle", "storm", "cockpit", "clean"]) {
    const t = fx.setRadioNoiseMode(noise, false);
    assert.equal(t.noiseMode, noise);
  }
  assert.equal(fx.setAmbientMode("fireplace", false).mode, "fireplace");
  assert.equal(fx.setAmbientMode("off", false).mode, "off");
  assert.equal(fx.setRadioNoiseLevel(1.5).noiseLevel, 1.5);
  fx.toggleRadioFx();
  assert.equal(fx.isRadioEnabled(), false);
  assert.equal(fx.isRadioConnected(), true, "Radio branch stays connected briefly during ramp-down");
  await new Promise((r) => setTimeout(r, 190));
  assert.equal(fx.isRadioConnected(), false, "Radio branch disconnects cleanly after BYPASS_DISCONNECT_DELAY_MS");

  // Preamp (+3 dB default, -6..+12 dB range) and 150% volume boost combine cleanly
  assert.equal(fx.getEqState().preamp, 3);
  fx.setEqBand("preamp", 6);
  assert.equal(fx.getEqState().preamp, 6);
  fx.setVolumeBoost(1.5);
  assert.equal(fx.getVolumeBoost(), 1.5);
  assert.ok(fx.getPreampLinear() > 2.9 && fx.getPreampLinear() < 3.1, "6 dB preamp * 1.5x boost should yield ~2.99x gain");

  // Ambient soundscape branch connects on rain/thunder/wild/city with spatial depth & music-coupled adaptive leveling
  mockMusicLevel = 0.01;
  for (const amb of ["rain", "thunder", "wild", "city"]) {
    const st = fx.setAmbientMode(amb, false);
    assert.equal(st.mode, amb);
    assert.equal(fx.isAmbientConnected(), true);
  }
  assert.equal(fx.isAmbientSpatialActive(), true, "Ambient DSP must engage spatial reflection & Mid-Side vocal-pocket matrix");
  await new Promise((r) => setTimeout(r, 280));
  const quietAdaptiveGain = fx.getAmbientAdaptiveGain();
  assert.ok(quietAdaptiveGain < 0.45, "Ambient adaptive level must tuck quietly behind soft solo piano tracks");

  mockMusicLevel = 0.14;
  await new Promise((r) => setTimeout(r, 420));
  const fullAdaptiveGain = fx.getAmbientAdaptiveGain();
  assert.ok(
    fullAdaptiveGain > quietAdaptiveGain * 1.4 && fullAdaptiveGain <= 1.55,
    "Ambient adaptive level must scale proportionally with fuller music without overpowering"
  );

  assert.equal(fx.setAmbientLevel(1.4).level, 1.4);
  fx.setAmbientMode("off", false);
  assert.equal(fx.getAmbientState().mode, "off");
  assert.equal(fx.isAmbientConnected(), true, "Ambient branch stays connected briefly during ramp-down");
  await new Promise((r) => setTimeout(r, 190));
  assert.equal(fx.isAmbientConnected(), false, "Ambient branch disconnects cleanly after BYPASS_DISCONNECT_DELAY_MS");
});

test("audio-fx: fallback fadeInOver ramps smoothly to 1 when AudioContext is uninitialized", async () => {
  const { sandbox } = createBrowserSandbox();
  sandbox.document = { body: { classList: { toggle() {} } } };
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/audio-fx.js");

  const gainHistory = [];
  const fx = sandbox.__MusicBox.createAudioFxController({
    audio: { paused: false, volume: 0.8, addEventListener() {} },
    vinylBtn: { classList: { toggle() {} }, setAttribute() {} },
    synthBtn: { classList: { toggle() {} }, setAttribute() {} },
    onFallbackGainChange: (g) => gainHistory.push(g),
  });

  fx.fadeInOver(140);
  assert.ok(gainHistory.length >= 1 && gainHistory[0] <= 0.1, "fadeInOver should start attenuated");
  await new Promise((r) => setTimeout(r, 200));
  const lastGain = gainHistory[gainHistory.length - 1];
  assert.ok(gainHistory.length >= 3, "fallback fadeInOver should step smoothly rather than jump once");
  assert.equal(lastGain, 1, "fallback fadeInOver must settle cleanly at full gain 1");
});

test("library-loader & lyrics: root-level path dir and async loadForTrack state reset", async () => {
  const { sandbox } = createBrowserSandbox();
  const makeEl = () => ({
    hidden: false,
    disabled: false,
    value: "",
    textContent: "",
    dataset: {},
    classList: { toggle() {}, add() {}, remove() {} },
    style: {},
    children: [],
    offsetTop: 0,
    offsetHeight: 20,
    clientHeight: 200,
    scrollTop: 0,
    scrollTo() { return Promise.resolve(); },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    replaceChildren(...nodes) { this.children = nodes; },
    focus() {},
    addEventListener() {},
    querySelectorAll() { return []; },
    querySelector() { return null; },
    setAttribute() {},
    removeAttribute() {},
    getAttribute() { return ""; },
  });
  sandbox.document = {
    body: { classList: { toggle() {} } },
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    getElementById: () => makeEl(),
  };
  sandbox.requestAnimationFrame = () => 0;
  sandbox.fetch = async (url) => {
    if (String(url).includes("/repos/o/r/git/trees/")) {
      return {
        ok: true,
        status: 200,
        async json() {
          return {
            truncated: false,
            tree: [
              { type: "blob", path: "SoloPiece.mp3" },
              { type: "blob", path: "cover.jpg" },
            ],
          };
        },
      };
    }
    if (String(url).includes("lyrics.json")) {
      return { ok: true, status: 200, async json() { return {}; } };
    }
    return { ok: false, status: 404, async json() { return {}; }, async text() { return ""; } };
  };

  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/library-loader.js");
  loadScriptIntoSandbox(sandbox, "js/lyrics.js");

  const makeElsBag = () => {
    const bag = {};
    return new Proxy({}, { get: (_, k) => (bag[k] ||= makeEl()) });
  };

  // Root-level file in GitHub API fallback must produce dir: "" (not truncated stem)
  let applied = null;
  const loaderEls = makeElsBag();
  const loader = sandbox.__MusicBox.createLibraryLoader({
    els: loaderEls,
    toast() {},
    onApplyLibrary(d) { applied = d; },
    onLoadingChange() {},
    onBannerChange() {},
  });
  // Configure GitHub-only mode pointed at mock repo o/r with empty root path
  const s = loader.getSettings();
  s.sourceMode = "github";
  s.owner = "o";
  s.repo = "r";
  s.branch = "main";
  s.path = "";
  await loader.loadLibrary(true);
  assert.ok(applied && applied.tracks.length === 1);
  assert.equal(applied.tracks[0].dir, "", "Root track without '/' must keep empty dir instead of slice(0, -1)");

  // Switching track during async lyrics fetch must clear stale lyrics before awaiting
  const lyricsEls = makeElsBag();
  const trackA = { title: "Track A", artist: "A", url: "a.mp3" };
  const trackB = { title: "Track B", artist: "B", url: "b.mp3" };
  let activeTrack = trackA;
  let resolveLyricsB;
  sandbox.fetch = async (url) => {
    if (String(url).includes("api.lrc.cx")) {
      return new Promise((r) => {
        resolveLyricsB = () => r({ ok: false, status: 404, async text() { return ""; } });
      });
    }
    return {
      ok: true,
      status: 200,
      async json() {
        return JSON.parse('{"a.mp3":{"type":"synced","lrc":"[00:00.00]Stale Lyric Line\\n[00:05.00]Second"},"__proto__":{"polluted":true}}');
      },
    };
  };
  const lyr = sandbox.__MusicBox.createLyricsController({
    audio: { paused: false, currentTime: 1, duration: 30, addEventListener() {} },
    els: lyricsEls,
    getCurrentTrack: () => activeTrack,
    defaultTrackSub: (t) => t.artist + " · Test",
    safePlay() {},
  });
  await lyr.loadForTrack(trackA);
  lyr.togglePanel();
  lyr.syncToTime(1, true);
  assert.ok(lyricsEls.trackSub.textContent.includes("Stale Lyric Line"));

  activeTrack = trackB;
  const pendingB = lyr.loadForTrack(trackB);
  lyr.syncToTime(1, true);
  lyr.updateCollapsedSubtitle();
  assert.equal(lyricsEls.trackSub.textContent, "B · Test", "Pending track switch must not reuse prior track lyrics");
  assert.equal(({}).polluted, undefined, "External lyrics.json must never pollute Object.prototype");
  if (resolveLyricsB) resolveLyricsB();
  await pendingB;
});

test("theme-init: system/light/dark/eyecare modes, OS change persistence & cross-tab sync", () => {
  const { sandbox, store } = createBrowserSandbox();
  let osIsDark = true;
  let schemeChangeCb = null;
  let storageCb = null;
  const attrs = new Map();
  const metaScheme = { content: "light dark" };
  const metaThemeColor = { content: "#190f0a" };

  sandbox.document = {
    documentElement: {
      setAttribute(k, v) { attrs.set(k, String(v)); },
      removeAttribute(k) { attrs.delete(k); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
    },
    querySelector(sel) {
      if (sel === 'meta[name="color-scheme"]') return metaScheme;
      if (sel === 'meta[name="theme-color"]') return metaThemeColor;
      return null;
    },
  };
  sandbox.matchMedia = () => ({
    get matches() { return osIsDark; },
    addEventListener(ev, fn) { if (ev === "change") schemeChangeCb = fn; },
  });
  sandbox.addEventListener = (ev, fn) => {
    if (ev === "storage") storageCb = fn;
  };

  loadScriptIntoSandbox(sandbox, "js/theme-init.js");
  const api = sandbox.__MusicBox.theme;
  assert.ok(api, "theme-init must expose window.__MusicBox.theme");

  // Default: follows OS (dark) without storing a key
  let snap = api.getSnapshot();
  assert.equal(snap.mode, "system");
  assert.equal(snap.effective, "dark");
  assert.equal(metaScheme.content, "light dark");
  assert.equal(attrs.get("data-eye-care"), undefined);
  assert.equal(store.has(api.KEY), false);

  // Toggle eye-care dark mode ON
  let notified = null;
  api.subscribe((s) => { notified = s; });
  snap = api.toggleEyeCareDark();
  assert.equal(snap.mode, "eyecare");
  assert.equal(snap.effective, "eyecare");
  assert.equal(snap.isEyeCare, true);
  assert.equal(metaScheme.content, "dark");
  assert.equal(metaThemeColor.content, "#131210");
  assert.equal(attrs.get("data-eye-care"), "1");
  assert.equal(store.get(api.KEY), "eyecare");
  assert.equal(notified && notified.mode, "eyecare");

  // OS switches to light: pinned eyecare override MUST NOT be deleted!
  osIsDark = false;
  assert.equal(typeof schemeChangeCb, "function");
  schemeChangeCb();
  snap = api.getSnapshot();
  assert.equal(snap.mode, "eyecare", "OS color-scheme change must never discard pinned user theme override");
  assert.equal(snap.systemScheme, "light");
  assert.equal(store.get(api.KEY), "eyecare");
  assert.equal(attrs.get("data-eye-care"), "1");

  // Switch explicitly to light
  snap = api.setMode("light");
  assert.equal(snap.mode, "light");
  assert.equal(metaScheme.content, "light");
  assert.equal(metaThemeColor.content, "#ebe0ca");
  assert.equal(attrs.get("data-eye-care"), undefined);
  assert.equal(store.get(api.KEY), "light");

  // Switch back to system removes localStorage key and follows OS (light)
  snap = api.setMode("system");
  assert.equal(snap.mode, "system");
  assert.equal(snap.effective, "light");
  assert.equal(metaScheme.content, "light dark");
  assert.equal(metaThemeColor.content, "#ebe0ca");
  assert.equal(store.has(api.KEY), false);

  // Cross-tab storage event updates live state
  store.set(api.KEY, "eyecare");
  assert.equal(typeof storageCb, "function");
  storageCb({ key: api.KEY });
  assert.equal(api.getSnapshot().mode, "eyecare");
  assert.equal(attrs.get("data-eye-care"), "1");
});

test("v50 regression: genre tag inference word boundaries & precedence", () => {
  const catalogCode = fs.readFileSync(path.join(ROOT, "js/catalog-data.js"), "utf8");
  const sandbox = { window: {}, console };
  vm.createContext(sandbox);
  vm.runInContext(catalogCode, sandbox);
  const inferGenre = sandbox.window.__MusicBox.catalog.inferGenre;

  assert.equal(inferGenre("", "Post-Rock"), "先锋浪潮 · 独立摇滚");
  assert.equal(inferGenre("", "post-punk"), "先锋浪潮 · 独立摇滚");
  assert.equal(inferGenre("", "Soundtrack"), "光影留声 · 银幕经典");
  assert.equal(inferGenre("", "Original Soundtrack (OST)"), "光影留声 · 银幕经典");
  assert.equal(inferGenre("", "Ghost"), "Ghost", "Ghost must not match ost");
  assert.equal(inferGenre("", "Frost"), "Frost", "Frost must not match ost");
  assert.equal(inferGenre("", "Lost Songs"), "Lost Songs", "Lost Songs must not match ost");
});

test("v50 regression: synced lyric integrity (Chengdu, Jerusalem, I Vow, Aguas, Miki)", () => {
  const lyricsMap = JSON.parse(fs.readFileSync(path.join(ROOT, "lyrics.json"), "utf8"));
  const musicList = JSON.parse(fs.readFileSync(path.join(ROOT, "music.json"), "utf8"));
  const parse = (txt) => String(txt || "").split("\n").filter((l) => /^\[\d+:\d+(\.\d+)?\]/.test(l)).map((l) => {
    const m = l.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    return { tag: l.slice(0, l.indexOf("]") + 1), t: Number(m[1]) * 60 + Number(m[2]), text: m[3] };
  });

  const keys = {
    chengdu: "music/赵雷 - 成都.mp3",
    jerusalem: "music/Royal Choral Society - Jerusalem (耶路撒冷 - 英格兰颂歌).mp3",
    vow: "music/Royal Choral Society - I Vow to Thee, My Country (我向祖国起誓).mp3",
    aguas: "music/Antônio Carlos Jobim, Elis Regina - Águas de Março (三月之水).mp3",
  };
  for (const [name, key] of Object.entries(keys)) {
    const e = lyricsMap[key];
    assert.ok(e, `${name}: lyrics entry missing`);
    assert.equal(e.type, "synced", `${name}: must declare type synced`);
    const L = parse(e.lrc);
    for (let i = 1; i < L.length; i++) assert.ok(L[i].t > L[i - 1].t, `${name}: timestamps must strictly increase at line ${i + 1}`);
    if (e.tlyric) {
      const T = parse(e.tlyric);
      assert.deepEqual(T.map((x) => x.tag), L.map((x) => x.tag), `${name}: tlyric timestamps must match lrc 1:1`);
    }
  }

  // Chengdu: complete song with half-line granularity, ends after 4:30 (audio is ~328s, was truncated at 270s)
  const cd = parse(lyricsMap[keys.chengdu].lrc);
  assert.ok(cd.length >= 40, "Chengdu must keep half-line granularity (>=40 lines)");
  assert.ok(cd[cd.length - 1].t > 270, "Chengdu lyrics must extend past the old 270s truncation");
  assert.ok(cd[0].t > 17.9, "Chengdu first line must not precede the vocal entry (shifted +0.65s)");
  const cdSize = fs.statSync(path.join(ROOT, keys.chengdu)).size;
  assert.ok(cdSize > 3000000, "Chengdu audio must be the full-length encode, not the 270s cut");

  // Aguas: 46 lines 1:1 with translation
  assert.equal(parse(lyricsMap[keys.aguas].lrc).length, 46);

  // Every entry in the catalog: translation timestamps must exist in the main lrc
  const orphans = [];
  for (const item of musicList) {
    const e = lyricsMap[item.url];
    if (!e || !e.tlyric) continue;
    const have = new Set(parse(e.lrc).map((x) => x.tag));
    const bad = parse(e.tlyric).filter((x) => x.text.trim() && !have.has(x.tag));
    if (bad.length) orphans.push(`${item.url}: ${bad.length}`);
  }
  assert.deepEqual(orphans, [], "tlyric lines with no matching lrc timestamp would be silently dropped");
});

test("v50 regression: shortcuts modal fallback uses the real app.js implementation", () => {
  const src = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  const grab = (name) => {
    const m = src.match(new RegExp(`function ${name}\\(\\) \\{[\\s\\S]*?\\r?\\n  \\}\\r?\\n`));
    assert.ok(m, `app.js must define ${name}()`);
    return m[0];
  };
  const attrs = new Set();
  const modal = {
    hidden: true,
    showModal: undefined, // legacy browser: no native <dialog>
    close: undefined,
    hasAttribute: (n) => attrs.has(n),
    setAttribute: (n) => attrs.add(n),
    removeAttribute: (n) => attrs.delete(n),
  };
  const ctx = {
    els: { shortcutsModal: modal, closeShortcutsBtn: { focus() {} } },
    studioCtrl: { isOpen: () => false, closeStudio() {} },
  };
  vm.createContext(ctx);
  vm.runInContext(
    [grab("isShortcutsModalOpen"), grab("openShortcutsModal"), grab("closeShortcutsModal")].join("\n") +
      "\nthis.api = { isOpen: isShortcutsModalOpen, open: openShortcutsModal, close: closeShortcutsModal };",
    ctx
  );
  assert.equal(ctx.api.isOpen(), false, "closed by default: the keydown handler must not early-return and lock shortcuts");
  ctx.api.open();
  assert.equal(ctx.api.isOpen(), true);
  ctx.api.close();
  assert.equal(ctx.api.isOpen(), false);
  assert.equal(modal.hidden, true);
});

test("v51 regression: sw.js AUDIO_META_CACHE persistence & cold-start CACHE_TRACK hydration", async () => {
  const swCode = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const cachesByName = new Map();
  const ensureBucket = (name) => {
    if (!cachesByName.has(name)) cachesByName.set(name, new Map());
    return cachesByName.get(name);
  };
  // Pre-populate old v50 caches + surviving audio caches + cold-start LRU metadata
  ensureBucket("music-box-shell-v50").set("./index.html", new Response("old shell"));
  ensureBucket("music-box-data-v50").set("./music.json", new Response("[]"));
  const audioBucket = ensureBucket("music-box-audio-v3");
  const trackCurUrl = "https://williamqaqq.github.io/music-box/music/track-cur.mp3";
  const trackOldUrl = "https://williamqaqq.github.io/music-box/music/track-old.mp3";
  audioBucket.set(trackCurUrl, new Response("audio-bytes", {
    status: 200,
    headers: { etag: "\"v1\"", "content-length": "11" },
  }));
  ensureBucket("music-box-audio-meta-v1").set(
    "./__audio-lru-v1__",
    new Response(JSON.stringify({ tick: 5, entries: [[trackOldUrl, 5]] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  );

  const swHandlers = {};
  const swCtx = {
    location: { origin: "https://williamqaqq.github.io", href: "https://williamqaqq.github.io/music-box/sw.js" },
    addEventListener: (ev, fn) => { swHandlers[ev] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    caches: {
      async open(name) {
        const bucket = ensureBucket(name);
        return {
          match: async (req) => bucket.get(typeof req === "string" ? req : req.url),
          put: async (req, res) => { bucket.set(typeof req === "string" ? req : req.url, res); },
          delete: async (req) => bucket.delete(typeof req === "string" ? req : req.url),
          keys: async () => Array.from(bucket.keys()).map((u) => new Request(u)),
        };
      },
      keys: async () => Array.from(cachesByName.keys()),
      delete: async (name) => cachesByName.delete(name),
    },
    fetch: async (_url, opts) => {
      if (opts && opts.method === "HEAD") {
        return new Response(null, { status: 200, headers: { etag: "\"v1\"", "content-length": "11" } });
      }
      return new Response("audio-bytes", { status: 200 });
    },
    Request,
    Response,
    Headers,
    Blob,
    URL,
    Promise,
    setTimeout,
    clearTimeout,
  };
  swCtx.self = swCtx;
  vm.createContext(swCtx);
  vm.runInContext(swCode, swCtx, { filename: "sw.js" });

  // 1. activate deletes v50 shell/data caches while preserving audio + audio-meta caches
  const activateWaits = [];
  swHandlers.activate({ waitUntil: (p) => activateWaits.push(p) });
  await Promise.all(activateWaits);
  assert.equal(cachesByName.has("music-box-shell-v50"), false, "old shell cache must be pruned");
  assert.equal(cachesByName.has("music-box-data-v50"), false, "old data cache must be pruned");
  assert.equal(cachesByName.has("music-box-audio-v3"), true, "AUDIO_CACHE must survive upgrade");
  assert.equal(cachesByName.has("music-box-audio-meta-v1"), true, "AUDIO_META_CACHE must survive upgrade");

  // 2. Cold-start CACHE_TRACK must hydrate existing LRU before touching & persisting
  const msgWaits = [];
  swHandlers.message({
    data: { type: "CACHE_TRACK", url: "music/track-cur.mp3" },
    waitUntil: (p) => msgWaits.push(p),
  });
  await Promise.all(msgWaits);
  await swCtx.persistAudioLru();
  const metaRes = ensureBucket("music-box-audio-meta-v1").get("./__audio-lru-v1__");
  assert.ok(metaRes, "LRU metadata must be written to AUDIO_META_CACHE");
  const metaJson = await metaRes.json();
  const urls = new Map(metaJson.entries);
  assert.ok(urls.has(trackOldUrl), "cold-start CACHE_TRACK must preserve pre-existing LRU entries");
  assert.ok(urls.has(trackCurUrl), "cold-start CACHE_TRACK must record touched track");

  // 3. CLEAR_AUDIO_CACHE deletes both AUDIO_CACHE and AUDIO_META_CACHE
  const clearWaits = [];
  swHandlers.message({
    data: { type: "CLEAR_AUDIO_CACHE" },
    waitUntil: (p) => clearWaits.push(p),
  });
  await Promise.all(clearWaits);
  assert.equal(cachesByName.has("music-box-audio-v3"), false, "CLEAR_AUDIO_CACHE must delete AUDIO_CACHE");
  assert.equal(cachesByName.has("music-box-audio-meta-v1"), false, "CLEAR_AUDIO_CACHE must delete AUDIO_META_CACHE");
});

test("v51 regression: frontend scripts avoid ES2022/ES2023+ Safari compat hazards", () => {
  const jsFiles = [
    "app.js",
    "sw.js",
    ...fs.readdirSync(path.join(ROOT, "js")).filter((f) => f.endsWith(".js")).map((f) => path.join("js", f)),
  ];
  const forbidden = /\.(toSorted|toSpliced|toReversed)\b|\bObject\.hasOwn\b/;
  const hits = [];
  for (const rel of jsFiles) {
    const content = fs.readFileSync(path.join(ROOT, rel), "utf8");
    const m = content.match(forbidden);
    if (m) hits.push(`${rel}: ${m[0]}`);
  }
  assert.deepEqual(hits, [], "Scripts must not use ES2022/ES2023+ APIs unsupported on older Safari/iPadOS");
});

test("v52 feature: Laufey album metadata, resolveR2Track trackNo/year & album view UI", () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  const cat = sandbox.__MusicBox.catalog;

  assert.ok(Array.isArray(cat.LAUFEY_ALBUMS) && cat.LAUFEY_ALBUMS.length >= 9, "LAUFEY_ALBUMS must define canonical albums");
  assert.equal(cat.isLaufeyTrack({ artist: "Laufey, Los Angeles Philharmonic" }), true);
  assert.equal(cat.isLaufeyTrack({ artist: "Billie Holiday" }), false);
  assert.equal(cat.canonicalLaufeyAlbum({ artist: "Laufey", album: "Bewitched" }), "Bewitched: The Goddess Edition");
  assert.equal(cat.canonicalLaufeyAlbum({ artist: "Norah Jones, Laufey", album: "Christmas With You" }), "A Very Laufey Holiday");
  assert.equal(cat.canonicalLaufeyAlbum({ artist: "Laufey", album: "" }), "Laufey · Singles & Collaborations");
  assert.ok(
    cat.laufeyAlbumRank("A Matter of Time: The Final Hour") < cat.laufeyAlbumRank("Typical of Me"),
    "Newer Laufey albums must sort before earlier releases"
  );

  const r2Item = cat.resolveR2Track(
    {
      path: "Laufey/03 - Bewitched/10 - From the Start.mp3",
      title: "From the Start",
      artist: "Laufey",
      album: "Bewitched: The Goddess Edition",
      trackNo: 10,
      year: "2024",
      cover: "Laufey/03 - Bewitched/cover.jpg",
    },
    "https://music-box-r2-gateway.chattsun268.workers.dev"
  );
  assert.equal(r2Item.trackNo, 10);
  assert.equal(r2Item.year, "2024");
  assert.ok(r2Item.cover.endsWith("/media/Laufey/03%20-%20Bewitched/cover.jpg"));

  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  assert.ok(html.includes('id="shelfTabLaufey"') && html.includes('data-category="laufey"'), "index.html must include Laufey shelf tab");
  assert.ok(html.includes('data-view="album"'), "index.html must include album view toggle button");
  assert.ok(appJs.includes("COLLECTION_ALBUM_PREFIX") && appJs.includes("isAlbumGrouped"), "app.js must support album-grouped Laufey zone");
  assert.ok(appJs.includes('els.coverArt.addEventListener("error"'), "app.js must guard #coverArt with error fallback to DEFAULT_COVER");
});

test("v53 regression: sw.js R2 gateway audio allowlist, signed-URL skip & spoof rejection", async () => {
  const swCode = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const cachesByName = new Map();
  const ensureBucket = (name) => {
    if (!cachesByName.has(name)) cachesByName.set(name, new Map());
    return cachesByName.get(name);
  };
  const swHandlers = {};
  const fetchedUrls = [];
  const swCtx = {
    location: { origin: "https://williamqaqq.github.io", href: "https://williamqaqq.github.io/music-box/sw.js" },
    addEventListener: (ev, fn) => { swHandlers[ev] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    caches: {
      async open(name) {
        const bucket = ensureBucket(name);
        return {
          match: async (req) => bucket.get(typeof req === "string" ? req : req.url),
          put: async (req, res) => { bucket.set(typeof req === "string" ? req : req.url, res); },
          delete: async (req) => bucket.delete(typeof req === "string" ? req : req.url),
          keys: async () => Array.from(bucket.keys()).map((u) => new Request(u)),
        };
      },
      keys: async () => Array.from(cachesByName.keys()),
      delete: async (name) => cachesByName.delete(name),
    },
    fetch: async (url) => {
      fetchedUrls.push(String(url));
      const res = new Response(new Uint8Array([1, 2, 3, 4, 5, 6]), {
        status: 200,
        headers: { "Content-Type": "audio/mpeg", "Content-Length": "6" },
      });
      Object.defineProperty(res, "type", { value: "cors" });
      return res;
    },
    Request,
    Response,
    Headers,
    Blob,
    URL,
    Promise,
    setTimeout,
    clearTimeout,
  };
  swCtx.self = swCtx;
  vm.createContext(swCtx);
  vm.runInContext(swCode, swCtx, { filename: "sw.js" });

  // 1. Public R2 /media/ audio URL is allowed and cached
  const r2Public = "https://music-box-r2-gateway.chattsun268.workers.dev/media/Laufey/01/01.mp3";
  const w1 = [];
  swHandlers.message({ data: { type: "CACHE_TRACK", url: r2Public }, waitUntil: (p) => w1.push(p) });
  await Promise.all(w1);
  assert.ok(ensureBucket("music-box-audio-v3").has(r2Public), "Public R2 gateway /media/ audio must be cached");

  // 2. Signed R2 URL (?exp=&sig=) must NOT be cached
  const beforeSigned = fetchedUrls.length;
  const w2 = [];
  swHandlers.message({
    data: { type: "CACHE_TRACK", url: r2Public + "?exp=9999999999&sig=deadbeef" },
    waitUntil: (p) => w2.push(p),
  });
  await Promise.all(w2);
  assert.equal(fetchedUrls.length, beforeSigned, "Signed private R2 URLs must not be cached by SW");

  // 3. Prefix-spoofed R2 gateway origin must be rejected
  const w3 = [];
  swHandlers.message({
    data: { type: "CACHE_TRACK", url: "https://music-box-r2-gateway.chattsun268.workers.dev.evil.com/media/a.mp3" },
    waitUntil: (p) => w3.push(p),
  });
  await Promise.all(w3);
  assert.equal(fetchedUrls.length, beforeSigned, "Prefix-spoofed R2 origin must be rejected");
});

test("v53 regression: resolveR2Track gainDb clamping & audio-fx ReplayGain leveling", () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/audio-fx.js");
  const cat = sandbox.__MusicBox.catalog;

  const t1 = cat.resolveR2Track(
    { path: "Laufey/01/01.mp3", title: "Hot", artist: "Laufey", gainDb: -7.31 },
    "https://music-box-r2-gateway.chattsun268.workers.dev"
  );
  assert.equal(t1.gainDb, -7.31);
  const t2 = cat.resolveR2Track(
    { path: "Laufey/01/02.mp3", title: "Clamp", artist: "Laufey", gainDb: 99 },
    "https://music-box-r2-gateway.chattsun268.workers.dev"
  );
  assert.equal(t2.gainDb, 10, "gainDb must clamp at +10 dB ceiling");

  let lastFallbackGain = 1;
  const fx = sandbox.__MusicBox.createAudioFxController({
    audio: { paused: true, muted: false, volume: 1 },
    onFallbackGainChange: (g) => { lastFallbackGain = g; },
  });
  assert.equal(fx.isLoudnessNormEnabled(), true, "Loudness normalization should default on");
  fx.setTrackReplayGain(-6);
  assert.ok(lastFallbackGain < 0.6 && lastFallbackGain > 0.45, "Negative gainDb must attenuate fallback gain (~0.50)");
  fx.setLoudnessNorm(false);
  assert.equal(lastFallbackGain, 1, "Disabling loudness normalization must restore unity gain");
});

test("v54 regression: By-Album view works inside active genre & honors Laufey #viewToggle", () => {
  const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  assert.ok(
    appJs.includes('const isAlbumSort = isZoneSubFiltered || (activeView === "album" && !isPersonalTabAll);'),
    "applyFilter must sort by album when view==='album' even with an active genre card selected"
  );
  assert.ok(
    appJs.includes('const isAlbumGrouped = activeView === "album" && !isZoneFiltered && !isPersonalView;'),
    "renderPlaylist must render album headers when view==='album' inside an active genre"
  );
  assert.ok(
    appJs.includes('shelfCategory === "laufey" && laufeyTrackCount === 0'),
    "collectGenreItems must recover from empty laufey shelfCategory instead of showing a dead empty list"
  );
  assert.ok(
    appJs.includes('function getEffectiveView()') &&
    appJs.includes('activeView === "artist" && !isPersonalTabAll') &&
    appJs.includes('activeGenre === COLLECTION_FAVORITES ||') &&
    appJs.includes('parsed.origin === R2_GATEWAY_ORIGIN'),
    "app.js must expose effective Laufey view toggle, contiguous artist sorting, personal->salon filter reset, and unsigned R2 SW cache allowlist"
  );
});

test("v54 regression: audio-fx resets fallback volume after baseGraph creation during fadeInOver", () => {
  const { sandbox } = createBrowserSandbox();
  sandbox.window.AudioContext = class FakeAudioContext {
    constructor() {
      this.currentTime = 0;
      this.state = "running";
      this.destination = { connect() {} };
    }
    createMediaElementSource() { return { connect() {}, disconnect() {} }; }
    createGain() {
      return {
        gain: {
          value: 1,
          cancelScheduledValues() {},
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          setTargetAtTime() {},
        },
        connect() {},
        disconnect() {},
      };
    }
    createBiquadFilter() {
      return {
        type: "peaking",
        frequency: { value: 0 },
        Q: { value: 0 },
        gain: { value: 0 },
        connect() {},
        disconnect() {},
      };
    }
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 1 },
        attack: { value: 0 },
        release: { value: 0 },
        connect() {},
        disconnect() {},
      };
    }
    resume() { return Promise.resolve(); }
  };
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/audio-fx.js");

  const fallbackHistory = [];
  const mockAudio = { paused: true, muted: false, volume: 1 };
  const fx = sandbox.__MusicBox.createAudioFxController({
    audio: mockAudio,
    onFallbackGainChange: (g) => { fallbackHistory.push(g); },
  });
  fx.setVolumeBoost(150);
  fx.fadeInOver(1500);
  assert.ok(fallbackHistory.includes(0.05), "Before baseGraph initialization fadeInOver drops fallback gain to 0.05");
  mockAudio.paused = false;
  fx.onPlay();
  assert.equal(
    fallbackHistory[fallbackHistory.length - 1],
    1,
    "Once baseGraph initializes on play, fallback gain must reset to 1 instead of locking audio.volume at 0.05"
  );
});

test("v54 regression: lyrics controller retries failed R2 lyrics.json independently & honors reloadCatalog", async () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/lyrics.js");

  let r2Attempts = 0;
  let localAttempts = 0;
  let r2ShouldSucceed = false;
  sandbox.__mockNow = 100000;
  vm.runInContext("Date.now = () => __mockNow;", sandbox);
  sandbox.fetch = async (url) => {
    const s = String(url);
    if (s === "lyrics.json") {
      localAttempts++;
      return { ok: true, json: async () => ({ "music/local.mp3": { type: "synced", lrc: "[00:01.00]Local Line" } }) };
    }
    if (s.endsWith("/lyrics.json")) {
      r2Attempts++;
      if (!r2ShouldSucceed) return { ok: false, status: 503 };
      return { ok: true, json: async () => ({ "Laufey/track.mp3": { type: "synced", lrc: "[00:01.00]R2 Line" } }) };
    }
    return { ok: false, status: 404 };
  };

  let currentTrack = { title: "Local", artist: "Artist", path: "music/local.mp3", url: "music/local.mp3" };
  const makeEl = () => ({
    hidden: false,
    disabled: false,
    textContent: "",
    value: "",
    title: "",
    dataset: {},
    style: {},
    children: [],
    offsetTop: 0,
    offsetHeight: 20,
    scrollTop: 0,
    clientHeight: 200,
    scrollHeight: 200,
    scrollTo() { return Promise.resolve(); },
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {},
    removeAttribute() {},
    addEventListener() {},
    appendChild(c) { this.children.push(c); return c; },
    replaceChildren(...children) { this.children = children; },
    append(...children) { this.children = (this.children || []).concat(children); },
  });
  sandbox.document = {
    body: { classList: { toggle() {} } },
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    getElementById: () => makeEl(),
  };
  sandbox.requestAnimationFrame = () => 0;
  const els = new Proxy({
    lyricsPanel: makeEl(),
    lyricsCard: makeEl(),
    lyricsTrackName: makeEl(),
    lyricsScroll: makeEl(),
    lyricsToggleBtn: makeEl(),
    lyricsCloseBtn: makeEl(),
    lyricsTransBtn: makeEl(),
    lyricsExportBtn: makeEl(),
    lyricsSearchBtn: makeEl(),
    lyricsSearchBar: makeEl(),
    lyricsSearchInput: makeEl(),
    lyricsSearchCount: makeEl(),
    trackSub: makeEl(),
  }, { get(target, prop) { return (target[prop] ||= makeEl()); } });

  const ctrl = sandbox.__MusicBox.createLyricsController({
    audio: { currentTime: 0, paused: true },
    els,
    getCurrentTrack: () => currentTrack,
    defaultTrackSub: () => "sub",
    safePlay: () => {},
    toast: () => {},
  });
  ctrl.setExternalLyricsSource("https://music-box-r2-gateway.chattsun268.workers.dev", "", "hybrid");

  currentTrack = { title: "R2 Track", artist: "Laufey", path: "Laufey/track.mp3", url: "https://music-box-r2-gateway.chattsun268.workers.dev/media/Laufey/track.mp3" };
  await ctrl.loadForTrack(currentTrack);
  assert.equal(localAttempts, 1);
  assert.equal(r2Attempts, 1);

  sandbox.__mockNow += 3000;
  await ctrl.loadForTrack(currentTrack);
  assert.equal(r2Attempts, 1, "Failed R2 catalog must respect cooldown window");

  r2ShouldSucceed = true;
  sandbox.__mockNow += 15000;
  await ctrl.loadForTrack(currentTrack);
  assert.equal(localAttempts, 1, "Already-loaded local lyrics.json must not be refetched on partial R2 recovery");
  assert.equal(r2Attempts, 2, "Missing R2 /lyrics.json must retry automatically once cooldown elapses");
  const collectText = (n) => (!n ? "" : [n.textContent || "", ...(n.children || []).map(collectText)].join("\n"));
  const renderedText = collectText(els.lyricsList);
  assert.ok(renderedText.includes("R2 Line"), `Expected recovered R2 lyrics to render, got: ${renderedText}`);

  await ctrl.reloadCatalog();
  assert.equal(localAttempts, 2);
  assert.equal(r2Attempts, 3);
});

test("v54 regression: GitHub API fallback parses Live/Version/Orchestra suffixes without mislabeling Title as Artist", async () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/library-loader.js");

  sandbox.fetch = async (url) => {
    const s = String(url);
    if (s.includes("/repos/")) {
      if (s.includes("/git/trees/")) {
        return {
          ok: true,
          json: async () => ({
            truncated: false,
            tree: [
              { type: "blob", path: "music/Beautiful Stranger - Live at The Symphony_spotdown.org.mp3" },
              { type: "blob", path: "music/But Not For Me - Vocal Version_spotdown.org.mp3" },
              { type: "blob", path: "music/Tchaikovsky Swan Lake Suite, Op. 20a I. Scene Swan Theme. Moderato - Berliner Philharmoniker.mp3" },
              { type: "blob", path: "music/Édith Piaf - La Vie en rose.mp3" },
            ],
          }),
        };
      }
      return { ok: true, json: async () => ({ default_branch: "main" }) };
    }
    return { ok: false, status: 404 };
  };

  let applied = null;
  let forceReloadCalls = 0;
  const makeEl = () => ({ hidden: false, textContent: "", value: "", addEventListener() {}, querySelectorAll() { return []; }, setAttribute() {}, removeAttribute() {}, focus() {}, classList: { toggle() {} } });
  const loaderEls = new Proxy({}, { get(t, k) { return (t[k] ||= makeEl()); } });
  const loader = sandbox.__MusicBox.createLibraryLoader({
    els: loaderEls,
    toast: () => {},
    onApplyLibrary: (d) => { applied = d; },
    onLoadingChange: () => {},
    onBannerChange: () => {},
    onBeforeModalOpen: () => {},
    onSettingsResetFilter: () => {},
    onExternalLyricsChange: () => {},
    onForceReload: () => { forceReloadCalls++; },
  });

  const s = loader.getSettings();
  s.owner = "WilliamQAQq";
  s.repo = "music-box";
  s.branch = "main";
  s.path = "music";
  s.sourceMode = "github";
  s.r2Url = "";
  s.r2Key = "";
  await loader.loadLibrary(true);

  assert.equal(forceReloadCalls, 1, "loadLibrary(true) must invoke onForceReload callback");
  assert.ok(applied && applied.tracks.length === 4);
  const byPath = new Map(applied.tracks.map((t) => [t.path, t]));

  const symph = byPath.get("music/Beautiful Stranger - Live at The Symphony_spotdown.org.mp3");
  assert.equal(symph.artist, "Laufey");
  assert.equal(symph.title, "Beautiful Stranger (Live at The Symphony)");

  const vocal = byPath.get("music/But Not For Me - Vocal Version_spotdown.org.mp3");
  assert.equal(vocal.artist, "");
  assert.equal(vocal.title, "But Not For Me (Vocal Version)");

  const orch = byPath.get("music/Tchaikovsky Swan Lake Suite, Op. 20a I. Scene Swan Theme. Moderato - Berliner Philharmoniker.mp3");
  assert.equal(orch.artist, "Berliner Philharmoniker");
  assert.ok(orch.title.includes("Tchaikovsky Swan Lake"));

  const standard = byPath.get("music/Édith Piaf - La Vie en rose.mp3");
  assert.equal(standard.artist, "Édith Piaf");
  assert.equal(standard.title, "La Vie en rose");
});

test("v55 regression: lyrics.json timestamps are strictly monotonic across all entries (incl. Tipperary)", () => {
  const lyricsMap = JSON.parse(fs.readFileSync(path.join(ROOT, "lyrics.json"), "utf8"));
  const tsRe = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/;
  const issues = [];
  for (const [k, entry] of Object.entries(lyricsMap)) {
    for (const fld of ["lrc", "tlyric"]) {
      const txt = entry && entry[fld];
      if (!txt) continue;
      let prev = -1;
      for (const ln of txt.split(/\r?\n/)) {
        const m = tsRe.exec(ln);
        if (!m) continue;
        const frac = m[3] ? Number(m[3]) / Math.pow(10, m[3].length) : 0;
        const t = Number(m[1]) * 60 + Number(m[2]) + frac;
        if (t < prev) issues.push(`${k} (${fld}): ${t} < ${prev}`);
        prev = t;
      }
    }
  }
  assert.deepEqual(issues, [], `Found non-monotonic timestamps: ${issues.join("; ")}`);
});

test("v55 regression: sleep timer expiration delays gain restore past 300ms WebAudio suspend window", async () => {
  const { sandbox } = createBrowserSandbox();
  sandbox.__mockNow = 1000000;
  vm.runInContext("Date.now = () => __mockNow;", sandbox);
  let tickFn = null;
  let restoreTimerFn = null;
  sandbox.setInterval = (fn) => { tickFn = fn; return 101; };
  sandbox.clearInterval = (id) => { if (id === 101) tickFn = null; };
  sandbox.setTimeout = (fn) => { restoreTimerFn = fn; return 202; };
  sandbox.clearTimeout = (id) => { if (id === 202) restoreTimerFn = null; };

  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/user-state.js");

  const fades = [];
  let expired = 0;
  const ctrl = sandbox.__MusicBox.createUserStateController({
    onSleepFade: (f) => fades.push(f),
    onSleepExpire: () => { expired++; },
  });
  ctrl.setSleepTimer(1); // 60s countdown
  assert.ok(typeof tickFn === "function", "Sleep timer must register polling interval");

  // 4s remaining (< 10s fadeout window): fade attenuates
  sandbox.__mockNow += 56000;
  tickFn();
  assert.ok(fades[fades.length - 1] < 0.5, "Should attenuate during last 10s fadeout");

  // Timer expires: onSleepExpire fires AND sleepFadeFactor MUST NOT synchronously restore to 1 yet
  sandbox.__mockNow += 5000;
  tickFn();
  assert.equal(expired, 1);
  assert.ok(fades[fades.length - 1] < 0.5, "Must keep attenuated gain through 300ms WebAudio suspend window");
  assert.ok(typeof restoreTimerFn === "function", "Must schedule delayed fade restoration past suspend window");

  // Delayed restore timer fires cleanly once suspend completes
  restoreTimerFn();
  assert.equal(fades[fades.length - 1], 1, "After suspend window, sleepFadeFactor restores to 1");
});

test("v55 regression: lyrics.js preserves async loadForTrack & reloadCatalog across rebuilt track objects", async () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/lyrics.js");

  let activeTrack = { title: "Song", artist: "Artist", path: "Artist/Song.mp3", url: "https://music-box-r2-gateway.chattsun268.workers.dev/media/Artist/Song.mp3?exp=100&sig=aaa" };
  let releaseFetch;
  sandbox.fetch = async (url) => {
    const s = String(url);
    if (s.includes("lyrics.json")) {
      return new Promise((r) => {
        releaseFetch = () => r({
          ok: true,
          json: async () => ({
            "https://music-box-r2-gateway.chattsun268.workers.dev/media/Artist/Song.mp3": { type: "synced", lrc: "[00:01.00]Revalidated Line" },
          }),
        });
      });
    }
    return { ok: false, status: 404 };
  };

  const makeEl = () => ({
    hidden: false, disabled: false, textContent: "", value: "", title: "", dataset: {}, style: {}, children: [],
    offsetTop: 0, offsetHeight: 20, scrollTop: 0, clientHeight: 200, scrollHeight: 200,
    scrollTo() { return Promise.resolve(); },
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {}, removeAttribute() {}, addEventListener() {},
    appendChild(c) { this.children.push(c); return c; },
    replaceChildren(...children) { this.children = children; },
    append(...children) { this.children = (this.children || []).concat(children); },
  });
  sandbox.document = {
    body: { classList: { toggle() {} } },
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    getElementById: () => makeEl(),
  };
  sandbox.requestAnimationFrame = () => 0;

  const els = new Proxy({}, { get(t, k) { return (t[k] ||= makeEl()); } });
  const ctrl = sandbox.__MusicBox.createLyricsController({
    audio: { currentTime: 0, paused: true },
    els,
    getCurrentTrack: () => activeTrack,
    defaultTrackSub: () => "sub",
    safePlay: () => {},
    toast: () => {},
  });

  const p = ctrl.loadForTrack(activeTrack);
  // Simulate concurrent applyLibrary() rebuilding track object with rotated signed URL
  activeTrack = { title: "Song", artist: "Artist", path: "Artist/Song.mp3", url: "https://music-box-r2-gateway.chattsun268.workers.dev/media/Artist/Song.mp3?exp=200&sig=bbb" };
  releaseFetch();
  await p;
  const collectText = (n) => (!n ? "" : [n.textContent || "", ...(n.children || []).map(collectText)].join("\n"));
  assert.ok(collectText(els.lyricsList).includes("Revalidated Line"), "Lyrics fetch must complete when canonical track matches rebuilt object");
});

test("v55 regression: sw.js persists LRU metadata even when cache size <= MAX_CACHED_AUDIO", async () => {
  const swCode = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const audioStore = new Map();
  const metaStore = new Map();
  const swHandlers = {};
  const ctx = {
    location: { origin: "https://williamqaqq.github.io", href: "https://williamqaqq.github.io/music-box/sw.js" },
    addEventListener: (ev, fn) => { swHandlers[ev] = fn; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
    caches: {
      open: async (name) => ({
        async match(req) {
          const k = typeof req === "string" ? req : req.url;
          return name.includes("meta") ? metaStore.get(k) : audioStore.get(k);
        },
        async put(req, res) {
          const k = typeof req === "string" ? req : req.url;
          if (name.includes("meta")) metaStore.set(k, res);
          else audioStore.set(k, res);
        },
        async keys() {
          return Array.from(audioStore.keys()).map((u) => new Request(u));
        },
        async delete(req) {
          const k = typeof req === "string" ? req : req.url;
          audioStore.delete(k);
        },
      }),
      keys: async () => [],
      delete: async () => true,
    },
    fetch: async () => {
      const r = new Response("MP3", { status: 200 });
      Object.defineProperty(r, "type", { value: "basic" });
      return r;
    },
    Request, Response, Headers, URL,
    setTimeout: () => { throw new Error("Must await persistAudioLru inside waitUntil rather than deferring to timer"); },
    clearTimeout: () => {},
  };
  ctx.self = ctx;
  vm.runInNewContext(swCode, ctx);

  const waits = [];
  swHandlers.message({
    data: { type: "CACHE_TRACK", url: "https://williamqaqq.github.io/music-box/music/a.mp3" },
    waitUntil: (p) => waits.push(p),
  });
  await Promise.all(waits);
  const persisted = await metaStore.get("./__audio-lru-v1__").json();
  assert.equal(persisted.entries.length, 1, "Single-track CACHE_TRACK (<= 18) must persist LRU immediately inside waitUntil");
});

test("v55 regression: app.js queue nav, filtered deep-link queue insertion, reload restore & view sync invariants", () => {
  const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  assert.ok(
    appJs.includes('target.closest(".playlist-item, #queueList, .queue-drawer")'),
    "Global keydown handler must exempt #queueList and .queue-drawer arrows"
  );
  assert.ok(
    appJs.includes('entry._tabIndex = entry.playRowBtn.tabIndex;'),
    "Queue keyboard navigation must synchronize queueRowCache _tabIndex"
  );
  assert.ok(
    appJs.includes('if (pos === -1) {\r\n      order.unshift(tIndex);\r\n      pos = 0;\r\n    }') ||
    appJs.includes('if (pos === -1) {\n      order.unshift(tIndex);\n      pos = 0;\n    }'),
    "prepareTrackAtTime must prepend filtered tracks into order so pos !== -1"
  );
  assert.ok(
    appJs.includes('if (!els.playlist.children.length && tracks.length) {\r\n          applyFilter();\r\n        }') ||
    appJs.includes('if (!els.playlist.children.length && tracks.length) {\n          applyFilter();\n        }'),
    "setLoading(false) must restore playlist when reload fails with cached tracks in memory"
  );
  assert.ok(
    appJs.includes('else if (activeView === "artist" && !isPersonalView)'),
    "renderPlaylist must not emit fragmented artist headers inside personal collection view"
  );
  assert.ok(
    appJs.includes('else if (!parseTrackShareHash(window.location.hash))'),
    "initialDeepLinkHandled must wait for fresh revalidation if #track= hash target is missing from stale cache"
  );
});

test("v56 feature: TFR Zone taxonomy, inferTfrStation, plain bilingual lyrics & fallback invariants", async () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  loadScriptIntoSandbox(sandbox, "js/lyrics.js");
  const cat = sandbox.__MusicBox.catalog;

  assert.ok(Array.isArray(cat.TFR_STATIONS) && cat.TFR_STATIONS.length >= 10, "Should define 10 curated TFR station cards");
  assert.equal(
    cat.inferTfrStation({ path: "TFR/Radio Vesna/Lyube - Soldier.mp3", album: "Vesna" }),
    'Radio "Vesna"'
  );
  assert.equal(
    cat.inferTfrStation({ path: "TFR/PLA Modern Anthems & EADI/强军战歌.mp3", genre: "国歌军乐 · 中国" }),
    "人民解放军现代军歌 · EADI"
  );
  assert.equal(
    cat.inferTfrStation({ title: "Call to Muster and Battle Cry of Freedom", album: "Lincoln" }),
    "TFR USA · 联邦与内战电台"
  );
  assert.equal(
    cat.inferGenre("Artist", "TFR · 官方原声与超事件", "TFR/TFR Official OST & Superevents/The Fire Rises.mp3"),
    "TFR · 官方原声与超事件"
  );

  // Verify untimed plain lyrics bundle preserves bilingual Chinese translation & exports cleanly
  sandbox.fetch = async (url) => {
    if (String(url) === "lyrics.json") {
      return {
        ok: true,
        json: async () => ({
          "TFR/Radio Deti Dekabrya/Underground.mp3": {
            type: "plain",
            lrc: "Мы ждём перемен\nТёмная ночь",
            tlyric: "我们在等待变革\n黑暗之夜",
          },
        }),
      };
    }
    return { ok: false, status: 404 };
  };
  const makeEl = () => ({
    hidden: false, disabled: false, textContent: "", value: "", title: "", dataset: {}, style: {}, children: [],
    offsetTop: 0, offsetHeight: 20, scrollTop: 0, clientHeight: 200, scrollHeight: 200,
    scrollTo() { return Promise.resolve(); },
    classList: { toggle() {}, add() {}, remove() {} },
    setAttribute() {}, removeAttribute() {}, addEventListener() {},
    appendChild(c) { this.children.push(c); return c; },
    replaceChildren(...children) { this.children = children; },
    append(...children) { this.children = (this.children || []).concat(children); },
  });
  sandbox.document = {
    body: { classList: { toggle() {} } },
    createElement: () => makeEl(),
    createDocumentFragment: () => makeEl(),
    getElementById: () => makeEl(),
  };
  sandbox.requestAnimationFrame = () => 0;
  const els = new Proxy({}, { get(t, k) { return (t[k] ||= makeEl()); } });
  const trackObj = {
    title: "Underground",
    artist: "Band",
    path: "TFR/Radio Deti Dekabrya/Underground.mp3",
    url: "TFR/Radio Deti Dekabrya/Underground.mp3",
  };
  const ctrl = sandbox.__MusicBox.createLyricsController({
    audio: { currentTime: 0, paused: true, duration: 120 },
    els,
    getCurrentTrack: () => trackObj,
    defaultTrackSub: () => "sub",
    safePlay: () => {},
    toast: () => {},
  });
  await ctrl.loadForTrack(trackObj);
  const collectText = (n) => (!n ? "" : [n.textContent || "", ...(n.children || []).map(collectText)].join("\n"));
  const rendered = collectText(els.lyricsList);
  assert.ok(rendered.includes("Мы ждём перемен") && rendered.includes("我们在等待变革"), "Plain lyrics must render bilingual translations");
  assert.equal(els.lyricsTransBtn.hidden, false, "Bilingual plain lyrics must keep translation toggle visible");

  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  assert.ok(html.includes('id="shelfTabTfr"') && html.includes('data-category="tfr"'), "index.html must include TFR shelf tab");
  assert.ok(appJs.includes("COLLECTION_TFR_PREFIX") && appJs.includes('shelfCategory === "tfr" && tfrTrackCount === 0'), "app.js must implement TFR Zone & empty-track auto-fallback");
});

test("v57 feature: Christmas Zone taxonomy, inferChristmasAlbum, Laufey crossover, snowfall FX & fallback invariants", () => {
  const { sandbox } = createBrowserSandbox();
  loadScriptIntoSandbox(sandbox, "js/catalog-data.js");
  const cat = sandbox.__MusicBox.catalog;

  assert.ok(Array.isArray(cat.CHRISTMAS_ALBUMS) && cat.CHRISTMAS_ALBUMS.length === 3, "Should define 3 curated Christmas collection cards");
  assert.equal(
    cat.inferChristmasAlbum({ path: "Christmas/01 - Fireside Vintage Jazz/01 - Bing Crosby - White Christmas (1947 Master).mp3" }),
    "炉火经典 · 黄金爵士圣诞"
  );
  assert.equal(
    cat.inferChristmasAlbum({ path: "Christmas/02 - Modern Holiday Pop/01 - Wham! - Last Christmas.mp3" }),
    "现代流行 · 霓虹冬夜与欢庆"
  );
  assert.equal(
    cat.inferChristmasAlbum({ path: "Christmas/03 - Winter Symphony & Screen/02 - Berliner Philharmoniker (Tchaikovsky) - Dance of the Sugar Plum Fairy.mp3" }),
    "冬日古典管弦与银幕暖曲"
  );
  assert.equal(
    cat.inferChristmasAlbum({ artist: "Laufey", album: "A Very Laufey Holiday", title: "Winter Wonderland", path: "Laufey/04 - A Very Laufey Holiday/03 - Winter Wonderland.mp3" }),
    "冬日古典管弦与银幕暖曲",
    "Existing R2 Laufey Holiday album must cross-link into Christmas Card 3 with zero duplication"
  );
  assert.equal(
    cat.inferChristmasAlbum({ artist: "Ryuichi Sakamoto", title: "Merry Christmas Mr. Lawrence (圣诞快乐，劳伦斯先生)" }),
    "冬日古典管弦与银幕暖曲",
    "Existing local Merry Christmas Mr. Lawrence must cross-link into Christmas Card 3"
  );
  assert.equal(
    cat.inferChristmasAlbum({ artist: "Billie Holiday", album: "Solitude", title: "Blue Moon", path: "music/Billie Holiday - Blue Moon.mp3" }),
    "",
    "Non-holiday track must not be misclassified into Christmas Zone"
  );
  assert.equal(
    cat.inferGenre("Mariah Carey", "冬日圣诞 · 节日特辑", "Christmas/02 - Modern Holiday Pop/02 - Mariah Carey - All I Want for Christmas Is You.mp3"),
    "冬日圣诞 · 节日特辑"
  );
  assert.equal(cat.genreCategory("冬日圣诞 · 节日特辑"), "salon");

  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const css = fs.readFileSync(path.join(ROOT, "style.css"), "utf8");
  const appJs = fs.readFileSync(path.join(ROOT, "app.js"), "utf8");
  assert.ok(html.includes('id="shelfTabChristmas"') && html.includes('data-category="christmas"'), "index.html must include Christmas shelf tab");
  assert.ok(html.includes('id="festiveSnowLayer"') && html.includes('id="christmasAtmosphereBar"'), "index.html must include festive snow & atmosphere bar");
  assert.ok(html.includes('id="festiveSnowToggleBtn"') && html.includes('id="christmasFireplaceBtn"'), "index.html must include snowfall and fireplace quick toggles");
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce)") && css.includes(".festive-snow-layer"), "style.css must respect prefers-reduced-motion for snowfall");
  assert.ok(appJs.includes("COLLECTION_CHRISTMAS_PREFIX") && appJs.includes('shelfCategory === "christmas" && christmasTrackCount === 0'), "app.js must implement Christmas Zone & empty-track auto-fallback");
});
