import assert from "node:assert/strict";
import test from "node:test";
import { handleRequest, handleScheduled } from "./src/worker.js";

function makeMockKv(initial = {}) {
  const store = new Map(Object.entries(initial));
  const stats = { gets: 0, puts: 0 };
  return {
    stats,
    store,
    async get(key) {
      stats.gets++;
      return store.has(key) ? store.get(key) : null;
    },
    async put(key, val) {
      stats.puts++;
      store.set(key, String(val));
    },
  };
}

function makeMockBucket(objects) {
  const store = new Map(Object.entries(objects || {}));
  const ops = { heads: 0, gets: 0 };

  function materialize(entry) {
    return entry.body instanceof Uint8Array
      ? entry.body
      : new TextEncoder().encode(
          typeof entry.body === "string" ? entry.body : JSON.stringify(entry.body)
        );
  }

  return {
    ops,
    async head(key) {
      ops.heads++;
      const entry = store.get(key);
      if (!entry) return null;
      const bytes = materialize(entry);
      return {
        key,
        size: bytes.byteLength,
        httpEtag: entry.etag || `"etag-${key}"`,
        writeHttpMetadata(headers) {
          if (entry.contentType) headers.set("Content-Type", entry.contentType);
        },
      };
    },
    async get(key, opts = {}) {
      ops.gets++;
      const entry = store.get(key);
      if (!entry) return null;
      const bytes = materialize(entry);
      const etag = entry.etag || `"etag-${key}"`;

      // Emulate Cloudflare R2 `onlyIf: Headers`
      if (opts && opts.onlyIf instanceof Headers) {
        const ifNoneMatch = opts.onlyIf.get("if-none-match");
        if (ifNoneMatch && ifNoneMatch === etag) {
          return {
            key,
            size: bytes.byteLength,
            httpEtag: etag,
            body: null,
            writeHttpMetadata(headers) {
              if (entry.contentType) headers.set("Content-Type", entry.contentType);
            },
          };
        }
      }

      let slice = bytes;
      let rangeMeta;
      if (opts && opts.range) {
        let offset = 0;
        let length = bytes.byteLength;
        if (opts.range instanceof Headers) {
          const rh = opts.range.get("range");
          if (rh) {
            const m = /^bytes=(\d*)-(\d*)$/i.exec(rh.trim());
            if (!m) throw new Error("10039 Invalid range header");
            if (m[1] === "") {
              const suffix = Number(m[2]);
              offset = Math.max(0, bytes.byteLength - suffix);
              length = bytes.byteLength - offset;
            } else {
              offset = Number(m[1]);
              const end = m[2] === "" ? bytes.byteLength - 1 : Math.min(Number(m[2]), bytes.byteLength - 1);
              if (offset >= bytes.byteLength) {
                return {
                  key,
                  size: bytes.byteLength,
                  httpEtag: etag,
                  range: { offset, length: 0 },
                  body: null,
                  writeHttpMetadata(headers) {
                    if (entry.contentType) headers.set("Content-Type", entry.contentType);
                  },
                };
              }
              length = end - offset + 1;
            }
          }
        } else if (Number.isFinite(opts.range.offset)) {
          offset = opts.range.offset;
          length = Number.isFinite(opts.range.length) ? opts.range.length : bytes.byteLength - offset;
        }
        slice = bytes.subarray(offset, offset + length);
        rangeMeta = { offset, length, end: offset + length - 1 };
      }

      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(slice);
          controller.close();
        },
      });
      return {
        key,
        size: bytes.byteLength,
        httpEtag: etag,
        range: rangeMeta,
        body: stream,
        async json() {
          return JSON.parse(new TextDecoder().decode(bytes));
        },
        writeHttpMetadata(headers) {
          if (entry.contentType) headers.set("Content-Type", entry.contentType);
        },
      };
    },
  };
}

function makeEnv(extra = {}) {
  const sampleAudio = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const sampleManifest = [
    {
      name: "Test Track.mp3",
      title: "Test Track",
      artist: "Tester",
      genre: "民谣诗篇",
      path: "民谣诗篇/Test Track.mp3",
      url: "民谣诗篇/Test Track.mp3",
      cover: "民谣诗篇/cover.jpg",
    },
  ];
  const sampleLyrics = {
    "民谣诗篇/Test Track.mp3": {
      type: "lrc",
      lrc: "[00:01.00]Hello R2",
    },
  };
  return Object.assign(
    {
      ALLOWED_ORIGINS: "https://williamqaqq.github.io",
      ALLOW_LOCALHOST: "1",
      MUSIC_BUCKET: makeMockBucket({
        "manifest.json": { body: sampleManifest, contentType: "application/json", etag: '"m1"' },
        "lyrics.json": { body: sampleLyrics, contentType: "application/json", etag: '"l1"' },
        "民谣诗篇/Test Track.mp3": { body: sampleAudio, contentType: "audio/mpeg", etag: '"a1"' },
        "民谣诗篇/cover.jpg": {
          body: new Uint8Array([255, 216, 255, 217]),
          contentType: "image/jpeg",
          etag: '"c1"',
        },
      }),
    },
    extra
  );
}

test("/health reports public or protected mode", async () => {
  const resPublic = await handleRequest(new Request("https://worker.example/health"), makeEnv());
  assert.equal(resPublic.status, 200);
  assert.deepEqual(await resPublic.json(), {
    ok: true,
    service: "music-box-r2-gateway",
    protected: false,
    shielded: false,
    reason: null,
  });

  const resProt = await handleRequest(
    new Request("https://worker.example/health"),
    makeEnv({ ACCESS_KEY: "secret-key" })
  );
  assert.equal((await resProt.json()).protected, true);
});

test("rejects disallowed methods and disallowed or missing origins", async () => {
  const env = makeEnv();

  const postRes = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      method: "POST",
      headers: { Origin: "https://williamqaqq.github.io" },
    }),
    env
  );
  assert.equal(postRes.status, 405);

  const evilRes = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      headers: { Origin: "https://evil-hotlink.example" },
    }),
    env
  );
  assert.equal(evilRes.status, 403);

  const noOriginRes = await handleRequest(new Request("https://worker.example/manifest.json"), env);
  assert.equal(noOriginRes.status, 403);

  const evilPreflight = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      method: "OPTIONS",
      headers: { Origin: "https://evil-hotlink.example" },
    }),
    env
  );
  assert.equal(evilPreflight.status, 403);

  const okPreflight = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      method: "OPTIONS",
      headers: { Origin: "https://williamqaqq.github.io" },
    }),
    env
  );
  assert.equal(okPreflight.status, 204);
  assert.equal(okPreflight.headers.get("Access-Control-Allow-Origin"), "https://williamqaqq.github.io");
});

test("allows Referer fallback and configured localhost origins", async () => {
  const env = makeEnv();
  const refRes = await handleRequest(
    new Request("https://worker.example/lyrics.json", {
      headers: { Referer: "https://williamqaqq.github.io/music-box/" },
    }),
    env
  );
  assert.equal(refRes.status, 200);
  const lyrics = await refRes.json();
  assert.equal(lyrics["民谣诗篇/Test Track.mp3"].lrc, "[00:01.00]Hello R2");

  const localRes = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      headers: { Origin: "http://127.0.0.1:8765" },
    }),
    env
  );
  assert.equal(localRes.status, 200);
  assert.equal(localRes.headers.get("Access-Control-Allow-Origin"), "http://127.0.0.1:8765");

  const localDenied = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      headers: { Origin: "http://127.0.0.1:8765" },
    }),
    makeEnv({ ALLOW_LOCALHOST: "0" })
  );
  assert.equal(localDenied.status, 403);
});

test("sanitizes /media/ paths against traversal, hidden files, and unsupported extensions", async () => {
  const env = makeEnv();
  const headers = { Origin: "https://williamqaqq.github.io" };

  // WHATWG URL resolves unencoded / encoded dot segments out of /media/ -> 404 catch-all
  for (const resolvedAway of ["/media/../secret.txt", "/media/%2e%2e/secret.mp3"]) {
    const res = await handleRequest(new Request(`https://worker.example${resolvedAway}`, { headers }), env);
    assert.equal(res.status, 404, `Expected 404 for ${resolvedAway}, got ${res.status}`);
  }

  for (const badPath of [
    "/media/folder%2f..%2fsecret.mp3",
    "/media/%2e/manifest.json",
    "/media/.r2-sync-state.json",
    "/media/notes.txt",
    "/media/sub%5cevil.mp3",
    "/media/",
  ]) {
    const res = await handleRequest(new Request(`https://worker.example${badPath}`, { headers }), env);
    assert.equal(res.status, 400, `Expected 400 for ${badPath}, got ${res.status}`);
  }
});

test("serves full GET, Byte-Range 206, 416, 304 ETag, and HEAD for media", async () => {
  const env = makeEnv();
  const mediaUrl =
    "https://worker.example/media/" + encodeURIComponent("民谣诗篇") + "/" + encodeURIComponent("Test Track.mp3");
  const originHeaders = { Origin: "https://williamqaqq.github.io" };

  const fullRes = await handleRequest(new Request(mediaUrl, { headers: originHeaders }), env);
  assert.equal(fullRes.status, 200);
  assert.equal(fullRes.headers.get("Content-Type"), "audio/mpeg");
  assert.equal(fullRes.headers.get("Accept-Ranges"), "bytes");
  assert.equal(fullRes.headers.get("Content-Length"), "10");
  assert.equal(fullRes.headers.get("Cross-Origin-Resource-Policy"), "cross-origin");
  assert.equal(fullRes.headers.get("X-Content-Type-Options"), "nosniff");
  assert.deepEqual(Array.from(new Uint8Array(await fullRes.arrayBuffer())), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);

  const rangeRes = await handleRequest(
    new Request(mediaUrl, { headers: { ...originHeaders, Range: "bytes=2-5" } }),
    env
  );
  assert.equal(rangeRes.status, 206);
  assert.equal(rangeRes.headers.get("Content-Range"), "bytes 2-5/10");
  assert.equal(rangeRes.headers.get("Content-Length"), "4");
  assert.deepEqual(Array.from(new Uint8Array(await rangeRes.arrayBuffer())), [2, 3, 4, 5]);

  const badRangeRes = await handleRequest(
    new Request(mediaUrl, { headers: { ...originHeaders, Range: "bytes=50-99" } }),
    env
  );
  assert.equal(badRangeRes.status, 416);
  assert.equal(badRangeRes.headers.get("Content-Range"), "bytes */10");

  const notModRes = await handleRequest(
    new Request(mediaUrl, { headers: { ...originHeaders, "If-None-Match": '"a1"' } }),
    env
  );
  assert.equal(notModRes.status, 304);

  const headRes = await handleRequest(
    new Request(mediaUrl, { method: "HEAD", headers: { ...originHeaders, Range: "bytes=0-3" } }),
    env
  );
  assert.equal(headRes.status, 206);
  assert.equal(headRes.headers.get("Content-Range"), "bytes 0-3/10");
});

test("enforces optional ACCESS_KEY and verifies HMAC-SHA256 signed media URLs", async () => {
  const env = makeEnv({ ACCESS_KEY: "super-secret-passphrase" });
  const originHeaders = { Origin: "https://williamqaqq.github.io" };

  const noKeyManifest = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: originHeaders }),
    env
  );
  assert.equal(noKeyManifest.status, 401);

  const wrongKeyManifest = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      headers: { ...originHeaders, "X-Music-Key": "wrong" },
    }),
    env
  );
  assert.equal(wrongKeyManifest.status, 401);

  const signedManifestRes = await handleRequest(
    new Request("https://worker.example/manifest.json", {
      headers: { ...originHeaders, "X-Music-Key": "super-secret-passphrase" },
    }),
    env
  );
  assert.equal(signedManifestRes.status, 200);
  const signedList = await signedManifestRes.json();
  assert.equal(signedList.length, 1);
  assert.match(signedList[0].url, /^https:\/\/worker\.example\/media\/.*\?exp=\d+&sig=[0-9a-f]{64}$/);
  assert.match(signedList[0].cover, /^https:\/\/worker\.example\/media\/.*\?exp=\d+&sig=[0-9a-f]{64}$/);

  // Browser <audio> can stream signed media URL cleanly
  const signedAudioRes = await handleRequest(
    new Request(signedList[0].url, { headers: originHeaders }),
    env
  );
  assert.equal(signedAudioRes.status, 200);
  assert.equal(signedAudioRes.headers.get("Cache-Control"), "private, max-age=3600");

  // Tampered signature rejected
  const tamperedUrl = signedList[0].url.replace(/sig=([0-9a-f]{4})/, "sig=0000");
  const tamperedRes = await handleRequest(
    new Request(tamperedUrl === signedList[0].url ? `${signedList[0].url}0` : tamperedUrl, {
      headers: originHeaders,
    }),
    env
  );
  assert.equal(tamperedRes.status, 401);

  // Unsigned direct media access without key rejected
  const unsignedMediaRes = await handleRequest(
    new Request(
      "https://worker.example/media/" + encodeURIComponent("民谣诗篇") + "/" + encodeURIComponent("Test Track.mp3"),
      { headers: originHeaders }
    ),
    env
  );
  assert.equal(unsignedMediaRes.status, 401);
});

test("single atomic GET halves R2 Class B ops & 80% quota shield trips at limit cleanly", async () => {
  const originHeaders = { Origin: "https://williamqaqq.github.io" };
  const kv = makeMockKv();
  const env = makeEnv({
    MUSIC_QUOTA_KV: kv,
    MAX_DAILY_REQUESTS: "3",
    MAX_MONTHLY_CLASS_B: "8000000",
    MAX_STORAGE_BYTES: "8589934592",
    QUOTA_FLUSH_EVERY: "100",
  });
  const mediaUrl =
    "https://worker.example/media/" + encodeURIComponent("民谣诗篇") + "/" + encodeURIComponent("Test Track.mp3");

  // 1st + 2nd + 3rd requests succeed with ONLY 1 R2 .get() per GET and 0 .head() calls
  for (let i = 0; i < 3; i++) {
    const res = await handleRequest(new Request(mediaUrl, { headers: originHeaders }), env);
    assert.equal(res.status, 200);
  }
  assert.equal(env.MUSIC_BUCKET.ops.heads, 0, "GET /media/* must not call bucket.head()");
  assert.equal(env.MUSIC_BUCKET.ops.gets, 3, "Each GET /media/* uses exactly 1 R2 Class B get()");

  // 4th request must hit the 80% circuit breaker (503) BEFORE touching R2!
  const blockedRes = await handleRequest(new Request(mediaUrl, { headers: originHeaders }), env);
  assert.equal(blockedRes.status, 503);
  const blockedBody = await blockedRes.json();
  assert.equal(blockedBody.shielded, true);
  assert.equal(blockedBody.reason, "daily_requests");
  assert.equal(env.MUSIC_BUCKET.ops.gets, 3, "Bucket must NOT be touched after quota shield trips");
  assert.equal(blockedRes.headers.get("Access-Control-Allow-Origin"), "https://williamqaqq.github.io");

  // /quota endpoint stays accessible and reports 100% of cap reached
  const quotaRes = await handleRequest(
    new Request("https://worker.example/quota", { headers: originHeaders }),
    env
  );
  assert.equal(quotaRes.status, 200);
  const quotaInfo = await quotaRes.json();
  assert.equal(quotaInfo.shielded, true);
  assert.equal(quotaInfo.reason, "daily_requests");
  assert.equal(quotaInfo.usage.dailyReqs, 3);
});

test("trips 80% shield on storage limit, manual pause, and monthly Class B GraphQL cron sync", async () => {
  const originHeaders = { Origin: "https://williamqaqq.github.io" };

  // Manual kill-switch blocks immediately with 0 R2 ops
  const pausedEnv = makeEnv({ GATEWAY_PAUSED: "1" });
  const pausedRes = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: originHeaders }),
    pausedEnv
  );
  assert.equal(pausedRes.status, 503);
  assert.equal((await pausedRes.json()).reason, "manual_pause");
  assert.equal(pausedEnv.MUSIC_BUCKET.ops.gets, 0);

  // Storage cap via quota:storage:v1 KV key blocks when >= 8.0 GiB (custom threshold for unit test)
  const storageKv = makeMockKv({
    "quota:storage:v1": JSON.stringify({ bytes: 900 }),
  });
  const storageEnv = makeEnv({
    MUSIC_QUOTA_KV: storageKv,
    MAX_STORAGE_BYTES: "800",
  });
  const storageRes = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: originHeaders }),
    storageEnv
  );
  assert.equal(storageRes.status, 503);
  assert.equal((await storageRes.json()).reason, "storage_limit");
  assert.equal(storageEnv.MUSIC_BUCKET.ops.gets, 0);

  // Scheduled cron sync reconciles Cloudflare GraphQL telemetry & trips monthly Class B >= 80%
  const cronKv = makeMockKv();
  const cronEnv = makeEnv({
    MUSIC_QUOTA_KV: cronKv,
    CF_ANALYTICS_TOKEN: "dummy-analytics-token",
    CF_ACCOUNT_ID: "acct-123",
    MAX_MONTHLY_CLASS_B: "8000000",
  });
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), "https://api.cloudflare.com/client/v4/graphql");
    return new Response(
      JSON.stringify({
        data: {
          viewer: {
            accounts: [
              {
                r2OperationsAdaptiveGroups: [
                  { dimensions: { actionType: "GetObject" }, sum: { requests: 8000500 } },
                  { dimensions: { actionType: "PutObject" }, sum: { requests: 250 } },
                ],
                r2StorageAdaptiveGroups: [
                  { dimensions: { bucketName: "music-box-audio" }, max: { payloadSize: 5000000, metadataSize: 1024 } },
                ],
              },
            ],
          },
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  };
  try {
    await handleScheduled({}, cronEnv, {});
  } finally {
    globalThis.fetch = origFetch;
  }

  const afterCronRes = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: originHeaders }),
    cronEnv
  );
  assert.equal(afterCronRes.status, 503);
  const body = await afterCronRes.json();
  assert.equal(body.reason, "monthly_class_b");
  assert.equal(body.usage.monthlyClassB, 8000500);
  assert.equal(cronEnv.MUSIC_BUCKET.ops.gets, 0);
});

test("auto-clears storage_limit trip after pruning and survives transient KV write errors", async () => {
  const originHeaders = { Origin: "https://williamqaqq.github.io" };

  // Start with latched storage_limit trip from prior overload, then simulate --prune reducing bytes below cap
  const kv = makeMockKv({
    "quota:state:v1": JSON.stringify({
      day: new Date().toISOString().slice(0, 10),
      month: new Date().toISOString().slice(0, 7),
      dailyReqs: 5,
      dailyKvWrites: 1,
      monthlyClassB: 5,
      monthlyClassA: 0,
      storageBytes: 950,
      analyticsSyncedAt: "2026-11-01T00:00:00.000Z",
      tripped: true,
      reason: "storage_limit",
      trippedAt: "2026-11-01T00:00:00.000Z",
    }),
    "quota:storage:v1": JSON.stringify({
      bytes: 400,
      updatedAt: "2026-11-10T00:00:00.000Z",
    }),
  });
  const env = makeEnv({
    MUSIC_QUOTA_KV: kv,
    MAX_STORAGE_BYTES: "800",
    QUOTA_CACHE_MS: "0",
  });

  const healedRes = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: originHeaders }),
    env
  );
  assert.equal(healedRes.status, 200, "Pruning storage below 80% cap must auto-clear tripped storage_limit");

  // Transient KV put failure must NOT crash media playback with 500
  const flakyKv = makeMockKv();
  flakyKv.put = async () => {
    throw new Error("KV temporary unavailable");
  };
  const flakyEnv = makeEnv({
    MUSIC_QUOTA_KV: flakyKv,
    QUOTA_FLUSH_EVERY: "1",
  });
  const playRes = await handleRequest(
    new Request("https://worker.example/media/%E6%B0%91%E8%B0%A3%E8%AF%97%E7%AF%87/Test%20Track.mp3", {
      headers: originHeaders,
    }),
    flakyEnv
  );
  assert.equal(playRes.status, 200);

  // Direct /quota visit without Origin returns 403 with helpful hint
  const directQuotaRes = await handleRequest(new Request("https://worker.example/quota"), makeEnv());
  assert.equal(directQuotaRes.status, 403);
  const directBody = await directQuotaRes.json();
  assert.equal(directBody.error, "Forbidden origin");
  assert.ok(typeof directBody.hint === "string" && directBody.hint.length > 0);
});

test("monotonic quota merge prevents lagging KV from rolling counters backward and shields 403 before 503", async () => {
  const originHeaders = { Origin: "https://williamqaqq.github.io" };
  const today = new Date().toISOString().slice(0, 10);
  const month = new Date().toISOString().slice(0, 7);

  // Simulate KV capped at MAX_DAILY_KV_WRITES so subsequent flushes read an older KV state (dailyReqs: 2)
  const kv = makeMockKv({
    "quota:state:v1": JSON.stringify({
      day: today,
      month,
      dailyReqs: 2,
      dailyKvWrites: 850,
      monthlyClassB: 2,
      monthlyClassA: 0,
      storageBytes: 100,
      tripped: false,
      reason: "",
    }),
  });
  const env = makeEnv({
    MUSIC_QUOTA_KV: kv,
    MAX_DAILY_REQUESTS: "5",
    QUOTA_FLUSH_EVERY: "1",
    QUOTA_CACHE_MS: "0",
  });

  // Requests 3, 4, 5 succeed; even though KV writes are capped at 850 and KV still returns dailyReqs=2,
  // in-memory monotonic merge must keep advancing (3 -> 4 -> 5) and trip at request 6!
  for (let i = 0; i < 3; i++) {
    const okRes = await handleRequest(
      new Request("https://worker.example/manifest.json", { headers: originHeaders }),
      env
    );
    assert.equal(okRes.status, 200);
    assert.ok(okRes.headers.get("etag"), "/manifest.json should include ETag header in public mode");
  }

  const shieldRes = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: originHeaders }),
    env
  );
  assert.equal(shieldRes.status, 503, "Monotonic counter merge must trip 503 even when KV reads lag behind");

  // Unauthenticated caller without allowed Origin must still receive 403 Forbidden origin (no 503 telemetry leak)
  const unauthDuringShield = await handleRequest(
    new Request("https://worker.example/manifest.json", { headers: { Origin: "https://evil.example" } }),
    env
  );
  assert.equal(unauthDuringShield.status, 403, "Disallowed origin must receive 403 even while quota shield is active");

  // Stale KV remoteState with storageBytes: 0 must not erase newer GraphQL storageBytes cached in isolate
  const origFetch = globalThis.fetch;
  try {
    const cronKv = makeMockKv({
      "quota:state:v1": JSON.stringify({
        day: today,
        month,
        dailyReqs: 1,
        dailyKvWrites: 1,
        monthlyClassB: 1,
        monthlyClassA: 0,
        storageBytes: 0,
        analyticsSyncedAt: "",
        updatedAt: "2026-01-01T00:00:00.000Z",
        tripped: false,
        reason: "",
      }),
    });
    const cronEnv = makeEnv({
      MUSIC_QUOTA_KV: cronKv,
      CF_ANALYTICS_TOKEN: "tok",
      CF_ACCOUNT_ID: "acct",
      QUOTA_CACHE_MS: "0",
    });
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          data: {
            viewer: {
              accounts: [
                {
                  r2OperationsAdaptiveGroups: [],
                  r2StorageAdaptiveGroups: [{ dimensions: { bucketName: "music-box-audio" }, max: { payloadSize: 500000, metadataSize: 123 } }],
                },
              ],
            },
          },
        }),
        { status: 200 }
      );
    await handleScheduled({}, cronEnv);
    // Simulate a lagging edge KV read returning the old 0-byte snapshot while isolate holds 500123
    cronKv.store.set(
      "quota:state:v1",
      JSON.stringify({
        day: today,
        month,
        dailyReqs: 1,
        dailyKvWrites: 1,
        monthlyClassB: 1,
        monthlyClassA: 0,
        storageBytes: 0,
        analyticsSyncedAt: "",
        updatedAt: "2026-01-01T00:00:00.000Z",
        tripped: false,
        reason: "",
      })
    );
    const quotaAfterLagRes = await handleRequest(
      new Request("https://worker.example/quota", { headers: originHeaders }),
      cronEnv
    );
    const quotaAfterLag = await quotaAfterLagRes.json();
    assert.equal(quotaAfterLag.usage.storageBytes, 500123, "Stale KV snapshot must not erase newer GraphQL storageBytes");

    // Suffix Range (bytes=-4) must return valid 206 Content-Range even if R2 object.range only carries suffix
    const suffixBucket = {
      async get(key, opts) {
        if (key === "Test.mp3" && opts && opts.range) {
          return {
            size: 10,
            etag: "etag-10",
            httpEtag: '"etag-10"',
            range: { suffix: 4 },
            body: "6789",
            writeHttpMetadata() {},
          };
        }
        return null;
      },
    };
    const suffixEnv = makeEnv({ MUSIC_BUCKET: suffixBucket });
    const suffixRes = await handleRequest(
      new Request("https://worker.example/media/Test.mp3", {
        headers: { ...originHeaders, Range: "bytes=-4" },
      }),
      suffixEnv
    );
    assert.equal(suffixRes.status, 206);
    assert.equal(suffixRes.headers.get("Content-Range"), "bytes 6-9/10");
    assert.equal(suffixRes.headers.get("Content-Length"), "4");

    // Sec-Fetch-Site: cross-site blocks third-party no-referrer hotlinks even when ALLOW_DIRECT_MEDIA="1"
    const directMediaEnv = makeEnv({ ALLOW_DIRECT_MEDIA: "1" });
    const crossSiteHotlink = await handleRequest(
      new Request("https://worker.example/media/%E6%B0%91%E8%B0%A3%E8%AF%97%E7%AF%87/Test%20Track.mp3", {
        headers: { "Sec-Fetch-Site": "cross-site" },
      }),
      directMediaEnv
    );
    assert.equal(crossSiteHotlink.status, 403, "Sec-Fetch-Site: cross-site without allowed Origin/Referer must be blocked");

    // 304 Not Modified on /manifest.json and /lyrics.json when If-None-Match matches ETag
    const manifest200 = await handleRequest(
      new Request("https://worker.example/manifest.json", { headers: originHeaders }),
      makeEnv()
    );
    assert.equal(manifest200.status, 200);
    const manifestEtag = manifest200.headers.get("ETag");
    assert.ok(manifestEtag);
    const manifest304 = await handleRequest(
      new Request("https://worker.example/manifest.json", {
        headers: { ...originHeaders, "If-None-Match": manifestEtag },
      }),
      makeEnv()
    );
    assert.equal(manifest304.status, 304);

    const lyrics200 = await handleRequest(
      new Request("https://worker.example/lyrics.json", { headers: originHeaders }),
      makeEnv()
    );
    assert.equal(lyrics200.status, 200);
    const lyricsEtag = lyrics200.headers.get("ETag");
    assert.ok(lyricsEtag);
    const lyrics304 = await handleRequest(
      new Request("https://worker.example/lyrics.json", {
        headers: { ...originHeaders, "If-None-Match": lyricsEtag },
      }),
      makeEnv()
    );
    assert.equal(lyrics304.status, 304);

    // UTF-8 percent-encoded CJK key > 512 raw chars but <= 512 decoded chars succeeds
    const cjkKey = `${"流派".repeat(45)}/${"交响曲".repeat(15)}.mp3`; // 138 decoded chars, > 1200 encoded chars
    const cjkEnv = makeEnv({
      MUSIC_BUCKET: makeMockBucket({
        [cjkKey]: { body: new Uint8Array([1, 2, 3, 4]), contentType: "audio/mpeg", etag: '"cjk"' },
      }),
    });
    const encodedCjkPath = cjkKey.split("/").map(encodeURIComponent).join("/");
    assert.ok(encodedCjkPath.length > 512 && encodedCjkPath.length <= 1536);
    const cjkRes = await handleRequest(
      new Request(`https://worker.example/media/${encodedCjkPath}`, { headers: originHeaders }),
      cjkEnv
    );
    assert.equal(cjkRes.status, 200, "Valid UTF-8 encoded key <= 512 decoded chars must be accepted");

    // Too-long decoded key (> 512 decoded chars) is rejected with 400
    const tooLongDecoded = `${"a".repeat(510)}.mp3`;
    const tooLongRes = await handleRequest(
      new Request(`https://worker.example/media/${tooLongDecoded}`, { headers: originHeaders }),
      makeEnv()
    );
    assert.equal(tooLongRes.status, 400);

    // Overflowing Range integers (> MAX_SAFE_INTEGER) rejected cleanly with 416
    const overflowRangeRes = await handleRequest(
      new Request("https://worker.example/media/%E6%B0%91%E8%B0%A3%E8%AF%97%E7%AF%87/Test%20Track.mp3", {
        headers: { ...originHeaders, Range: "bytes=99999999999999999999-999999999999999999999" },
      }),
      makeEnv()
    );
    assert.equal(overflowRangeRes.status, 416);

    // HEAD /manifest.json in ACCESS_KEY mode returns 200 with private no-store & empty body
    const headSecretRes = await handleRequest(
      new Request("https://worker.example/manifest.json", {
        method: "HEAD",
        headers: { ...originHeaders, "X-Music-Key": "secret-key" },
      }),
      makeEnv({ ACCESS_KEY: "secret-key" })
    );
    assert.equal(headSecretRes.status, 200);
    assert.equal(headSecretRes.headers.get("Cache-Control"), "private, no-store");
    assert.equal(await headSecretRes.text(), "");
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Edge Cache serves public JSON with zero R2 reads while preserving CORS isolation, quota shield, and ACCESS_KEY privacy", async () => {
  const origCaches = globalThis.caches;
  const cacheStore = new Map();
  let cacheMatches = 0;
  let cachePuts = 0;

  globalThis.caches = {
    default: {
      async match(req) {
        cacheMatches += 1;
        const key = typeof req === "string" ? req : req.url;
        const entry = cacheStore.get(key);
        if (!entry) return undefined;
        return new Response(entry.body.slice(0), { status: entry.status, headers: entry.headers });
      },
      async put(req, res) {
        cachePuts += 1;
        const key = typeof req === "string" ? req : req.url;
        const bytes = await res.arrayBuffer();
        cacheStore.set(key, {
          status: res.status,
          headers: Array.from(res.headers.entries()),
          body: bytes,
        });
      },
    },
  };

  try {
    const manifestBytes = new TextEncoder().encode(
      JSON.stringify([{ title: "Canon in D", artist: "Pachelbel", path: "a/canon.mp3" }])
    );
    const lyricsBytes = new TextEncoder().encode(JSON.stringify({ "a/canon.mp3": { lrc: "[00:00.00]Canon" } }));
    let r2GetCount = 0;

    const baseEnv = makeEnv({
      ALLOW_LOCALHOST: "1",
      MUSIC_BUCKET: makeMockBucket({
        "manifest.json": { body: manifestBytes, contentType: "application/json", etag: '"m-etag-1"' },
        "lyrics.json": { body: lyricsBytes, contentType: "application/json", etag: '"l-etag-1"' },
      }),
    });
    const origGet = baseEnv.MUSIC_BUCKET.get.bind(baseEnv.MUSIC_BUCKET);
    baseEnv.MUSIC_BUCKET.get = async (...args) => {
      r2GetCount += 1;
      return origGet(...args);
    };

    const runWithCtx = async (req, env = baseEnv) => {
      const pending = [];
      const res = await handleRequest(req, env, { waitUntil: (p) => pending.push(p) });
      await Promise.all(pending);
      return res;
    };

    // 1. First public GET /manifest.json misses Edge Cache, hits R2 once, stores CORS-stripped entry
    const r1 = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io" },
      })
    );
    assert.equal(r1.status, 200);
    assert.equal(r1.headers.get("X-Edge-Cache"), "MISS");
    assert.equal(r1.headers.get("Access-Control-Allow-Origin"), "https://williamqaqq.github.io");
    assert.equal(r2GetCount, 1);
    assert.equal(cachePuts, 1);
    const cachedManifest = cacheStore.get("https://worker.example/manifest.json");
    assert.ok(cachedManifest, "manifest.json must be stored under normalized cache key");
    assert.equal(
      new Headers(cachedManifest.headers).get("access-control-allow-origin"),
      null,
      "shared Edge Cache must never persist Access-Control-Allow-Origin"
    );
    await r1.json();

    // 2. Second request from localhost hits Edge Cache with 0 R2 reads and gets localhost CORS header
    const r2 = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "http://localhost:8080" },
      })
    );
    assert.equal(r2.status, 200);
    assert.equal(r2.headers.get("X-Edge-Cache"), "HIT");
    assert.equal(r2.headers.get("Access-Control-Allow-Origin"), "http://localhost:8080");
    assert.equal(r2GetCount, 1, "Edge Cache HIT must make 0 R2 Class B reads");
    const r2Json = await r2.json();
    assert.equal(r2Json[0].title, "Canon in D");

    // 3. Conditional ETag request on warm Edge Cache returns 304 locally with 0 R2 reads
    const r3 = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io", "If-None-Match": '"m-etag-1"' },
      })
    );
    assert.equal(r3.status, 304);
    assert.equal(r3.headers.get("X-Edge-Cache"), "HIT");
    assert.equal(r2GetCount, 1);

    // 4. Cache-Control: no-store bypasses Edge Cache read and avoids writing stale cache
    const r4 = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io", "Cache-Control": "no-store" },
      })
    );
    assert.equal(r4.status, 200);
    assert.equal(r4.headers.get("X-Edge-Cache"), "BYPASS");
    assert.equal(r2GetCount, 2);
    assert.equal(cachePuts, 1);

    // 5. Public /lyrics.json also caches cleanly on second request
    const l1 = await runWithCtx(
      new Request("https://worker.example/lyrics.json", {
        headers: { Origin: "https://williamqaqq.github.io" },
      })
    );
    assert.equal(l1.status, 200);
    assert.equal(l1.headers.get("X-Edge-Cache"), "MISS");
    assert.equal(r2GetCount, 3);
    assert.equal(cachePuts, 2);

    const l2 = await runWithCtx(
      new Request("https://worker.example/lyrics.json", {
        headers: { Origin: "http://localhost:8080" },
      })
    );
    assert.equal(l2.status, 200);
    assert.equal(l2.headers.get("X-Edge-Cache"), "HIT");
    assert.equal(l2.headers.get("Access-Control-Allow-Origin"), "http://localhost:8080");
    assert.equal(r2GetCount, 3);

    // 6. Security guards run BEFORE Edge Cache: bad Origin -> 403, quota shield -> 503
    const matchesBeforeGuards = cacheMatches;
    const forbiddenRes = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://evil.example" },
      })
    );
    assert.equal(forbiddenRes.status, 403);
    assert.equal(cacheMatches, matchesBeforeGuards, "Forbidden origin must not probe Edge Cache");

    const pausedEnv = { ...baseEnv, GATEWAY_PAUSED: "1" };
    const shieldRes = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io" },
      }),
      pausedEnv
    );
    assert.equal(shieldRes.status, 503);
    assert.equal(cacheMatches, matchesBeforeGuards, "Quota-shielded request must not serve from Edge Cache");

    // 7. ACCESS_KEY secret mode NEVER reads or writes Edge Cache on /manifest.json or /lyrics.json
    const secretEnv = { ...baseEnv, ACCESS_KEY: "top-secret-key" };
    const putsBeforeSecret = cachePuts;
    const sm1 = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io", "X-Music-Key": "top-secret-key" },
      }),
      secretEnv
    );
    assert.equal(sm1.status, 200);
    assert.equal(sm1.headers.get("Cache-Control"), "private, no-store");
    assert.equal(cacheMatches, matchesBeforeGuards);
    assert.equal(cachePuts, putsBeforeSecret);
    const smJson = await sm1.json();
    assert.ok(String(smJson[0].url || "").includes("sig="), "secret manifest must still sign media URLs");

    const sl1 = await runWithCtx(
      new Request("https://worker.example/lyrics.json", {
        headers: { Origin: "https://williamqaqq.github.io", "X-Music-Key": "top-secret-key" },
      }),
      secretEnv
    );
    assert.equal(sl1.status, 200);
    assert.equal(sl1.headers.get("Cache-Control"), "private, max-age=120");
    assert.equal(cacheMatches, matchesBeforeGuards);
    assert.equal(cachePuts, putsBeforeSecret);

    // 8. Weak / multi-tag If-None-Match matches warm Edge Cache ETag with 0 R2 reads
    const weak304 = await runWithCtx(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io", "If-None-Match": '"stale", W/"m-etag-1"' },
      })
    );
    assert.equal(weak304.status, 304);
    assert.equal(weak304.headers.get("X-Edge-Cache"), "HIT");

    // 9. Non-integer signed URL expiry parameter is rejected even before HMAC compare
    const floatExpRes = await runWithCtx(
      new Request("https://worker.example/media/track.mp3?exp=1999999999.5&sig=abcd", {
        headers: { Origin: "https://williamqaqq.github.io" },
      }),
      secretEnv
    );
    assert.equal(floatExpRes.status, 401);

    // 10. Transient Edge Cache put failure never breaks /manifest.json delivery
    cacheStore.clear();
    const origPut = globalThis.caches.default.put;
    globalThis.caches.default.put = async () => {
      throw new Error("Simulated Edge Cache quota failure");
    };
    try {
      const resilientRes = await runWithCtx(
        new Request("https://worker.example/manifest.json", {
          headers: { Origin: "https://williamqaqq.github.io" },
        })
      );
      assert.equal(resilientRes.status, 200);
      const data = await resilientRes.json();
      assert.equal(data[0].title, "Canon in D");
    } finally {
      globalThis.caches.default.put = origPut;
    }

    // 11. Signed /media/* URLs reject explicit disallowed Origin/Referer while allowing headerless or allowed-origin requests
    const signedMediaUrl = smJson[0].url;
    const signedEvilOriginRes = await runWithCtx(
      new Request(signedMediaUrl, {
        headers: { Origin: "https://evil-hotlink.example" },
      }),
      secretEnv
    );
    assert.equal(signedEvilOriginRes.status, 403, "Signed media URL must still block explicit disallowed Origin");

    const signedEvilRefererRes = await runWithCtx(
      new Request(signedMediaUrl, {
        headers: { Referer: "https://evil-hotlink.example/embed" },
      }),
      secretEnv
    );
    assert.equal(signedEvilRefererRes.status, 403, "Signed media URL must still block explicit disallowed Referer");

    // 12. Emergency KV write headroom persists tripped: true even when dailyKvWrites is at MAX_DAILY_KV_WRITES (850)
    const nowDate = new Date("2026-11-18T12:00:00Z");
    const kvHeadroom = makeMockKv({
      "quota:state:v1": JSON.stringify({
        day: nowDate.toISOString().slice(0, 10),
        month: nowDate.toISOString().slice(0, 7),
        dailyReqs: 5,
        monthlyClassB: 0,
        monthlyClassA: 0,
        dailyKvWrites: 850,
        storageBytes: 0,
        tripped: false,
        reason: "",
      }),
    });
    const kvHeadroomEnv = makeEnv({
      MAX_DAILY_REQUESTS: "5",
      MUSIC_QUOTA_KV: kvHeadroom,
    });
    const tripAtCapRes = await handleRequest(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io" },
      }),
      kvHeadroomEnv,
      null,
      nowDate
    );
    assert.equal(tripAtCapRes.status, 503);
    const persistedAfterTrip = JSON.parse(kvHeadroom.store.get("quota:state:v1"));
    assert.equal(persistedAfterTrip.tripped, true, "Emergency KV write headroom must persist tripped state past 850 writes");
    assert.equal(persistedAfterTrip.dailyKvWrites, 851);

    // 13. HEAD /media/* honors If-None-Match (304), private empty manifest/lyrics send private no-store, and /health counts toward dailyReqs
    const mediaPath =
      "https://worker.example/media/" + encodeURIComponent("民谣诗篇") + "/" + encodeURIComponent("Test Track.mp3");
    const head304 = await handleRequest(
      new Request(mediaPath, {
        method: "HEAD",
        headers: { Origin: "https://williamqaqq.github.io", "If-None-Match": '"a1"' },
      }),
      makeEnv()
    );
    assert.equal(head304.status, 304, "HEAD /media/* must return 304 when If-None-Match matches ETag");

    const emptyPrivateEnv = makeEnv({ ACCESS_KEY: "priv-key-123", MUSIC_BUCKET: makeMockBucket({}) });
    const emptyPrivManifest = await handleRequest(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io", "X-Music-Key": "priv-key-123" },
      }),
      emptyPrivateEnv
    );
    assert.equal(emptyPrivManifest.status, 200);
    assert.equal(emptyPrivManifest.headers.get("Cache-Control"), "private, no-store");

    const emptyPrivLyrics = await handleRequest(
      new Request("https://worker.example/lyrics.json", {
        headers: { Origin: "https://williamqaqq.github.io", "X-Music-Key": "priv-key-123" },
      }),
      emptyPrivateEnv
    );
    assert.equal(emptyPrivLyrics.status, 200);
    assert.equal(emptyPrivLyrics.headers.get("Cache-Control"), "private, no-store");

    const healthQuotaEnv = makeEnv({ MAX_DAILY_REQUESTS: "2" });
    await handleRequest(new Request("https://worker.example/health"), healthQuotaEnv);
    await handleRequest(new Request("https://worker.example/health"), healthQuotaEnv);
    const afterHealthManifest = await handleRequest(
      new Request("https://worker.example/manifest.json", {
        headers: { Origin: "https://williamqaqq.github.io" },
      }),
      healthQuotaEnv
    );
    assert.equal(afterHealthManifest.status, 503, "/health requests must count toward daily request quota shield");

    // 14. Concurrent requests crossing QUOTA_FLUSH_EVERY serialize KV writes with exact dailyKvWrites accounting
    const asyncKvStore = new Map();
    const asyncKvStats = { gets: 0, puts: 0 };
    const asyncKv = {
      async get(key) {
        asyncKvStats.gets++;
        await new Promise((r) => setTimeout(r, 15));
        return asyncKvStore.has(key) ? asyncKvStore.get(key) : null;
      },
      async put(key, val) {
        asyncKvStats.puts++;
        await new Promise((r) => setTimeout(r, 10));
        asyncKvStore.set(key, String(val));
      },
    };
    const raceEnv = makeEnv({
      MUSIC_QUOTA_KV: asyncKv,
      QUOTA_FLUSH_EVERY: "5",
      QUOTA_CACHE_MS: "15000",
    });
    for (let i = 0; i < 4; i++) {
      await handleRequest(new Request("https://worker.example/health"), raceEnv);
    }
    await Promise.all(
      Array.from({ length: 6 }, () => handleRequest(new Request("https://worker.example/health"), raceEnv))
    );
    // Flush any remaining pendingReqs with a follow-up batch or verify exact KV write consistency
    const persistedRace = JSON.parse(asyncKvStore.get("quota:state:v1") || "{}");
    assert.equal(asyncKvStats.puts, persistedRace.dailyKvWrites, "dailyKvWrites must match actual kv.put calls under concurrency");
    assert.ok(asyncKvStats.puts <= 2, `Expected <=2 serialized KV puts across 10 reqs (threshold 5), got ${asyncKvStats.puts}`);
    assert.equal(persistedRace.dailyReqs, 10, "All 10 requests must be counted accurately across concurrent flushes");
  } finally {
    globalThis.caches = origCaches;
  }
});

test("v55 regression: pruned storage ignores stale 24h peak across Cron & incremental sync never undercounts", async () => {
  const originHeaders = { Origin: "https://williamqaqq.github.io" };
  const nowIso = new Date().toISOString();
  const prunedIso = new Date(Date.now() - 60 * 1000).toISOString();
  const today = nowIso.slice(0, 10);
  const month = nowIso.slice(0, 7);

  const kv = makeMockKv({
    "quota:state:v1": JSON.stringify({
      day: today,
      month,
      dailyReqs: 1,
      dailyKvWrites: 1,
      monthlyClassB: 0,
      monthlyClassA: 0,
      storageBytes: 950,
      tripped: true,
      reason: "storage_limit",
      trippedAt: prunedIso,
    }),
    "quota:storage:v1": JSON.stringify({
      bytes: 400,
      mode: "pruned",
      updatedAt: prunedIso,
    }),
  });
  const env = makeEnv({
    MUSIC_QUOTA_KV: kv,
    CF_ANALYTICS_TOKEN: "tok",
    CF_ACCOUNT_ID: "acct",
    MAX_STORAGE_BYTES: "800",
    QUOTA_FLUSH_EVERY: "1",
    QUOTA_CACHE_MS: "0",
  });

  const origFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        data: {
          viewer: {
            accounts: [
              {
                r2OperationsAdaptiveGroups: [],
                r2StorageAdaptiveGroups: [
                  { dimensions: { bucketName: "music-box-audio" }, max: { payloadSize: 950, metadataSize: 0 } },
                ],
              },
            ],
          },
        },
      }),
      { status: 200 }
    );
  try {
    await handleScheduled({}, env);
  } finally {
    globalThis.fetch = origFetch;
  }

  const quotaRes = await handleRequest(
    new Request("https://worker.example/quota", { headers: originHeaders }),
    env
  );
  assert.equal(quotaRes.status, 200);
  const qJson = await quotaRes.json();
  assert.equal(qJson.usage.storageBytes, 400, "Cron within 24h after --prune must not roll storage back up to pre-prune 24h peak");
  assert.equal(qJson.shielded, false, "storage_limit must stay cleared after Cron reconciliation");
  assert.equal(qJson.usage.dailyReqs, 1, "Monitoring /quota 200 must keep dailyReqs accurate without inflating blocked count");

  // Incremental mode without --prune must never erase higher existing storage telemetry
  await kv.put("quota:storage:v1", JSON.stringify({ bytes: 120, mode: "incremental", updatedAt: new Date().toISOString() }));
  const incRes = await handleRequest(
    new Request("https://worker.example/quota", { headers: originHeaders }),
    makeEnv({
      MUSIC_QUOTA_KV: kv,
      MAX_STORAGE_BYTES: "800",
      QUOTA_FLUSH_EVERY: "1",
      QUOTA_CACHE_MS: "0",
    })
  );
  const incJson = await incRes.json();
  assert.equal(incJson.usage.storageBytes, 400, "Incremental sync must not shrink known bucket storageBytes");
});
