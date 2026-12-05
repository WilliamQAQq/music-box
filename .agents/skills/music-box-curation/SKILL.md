---
name: music-box-curation
description: >-
  End-to-end audio sourcing, transcoding, ID3 tagging, synced LRC lyric alignment,
  ReplayGain loudness verification, and Cloudflare R2 syncing workflow for music-box.
  Use when adding songs or album zones, replacing low-quality/mono/wrong tracks,
  calibrating or fixing lyrics timing, or uploading and verifying audio in Cloudflare R2.
---

# Music Box Audio & Lyrics Curation Runbook

Use this workflow whenever ingesting, replacing, or auditing audio tracks and synced lyrics in `music-box`.

## 1. Storage Routing (GitHub vs Cloudflare R2)

- Check `music/` size before adding files: GitHub working tree must stay strictly `< 995 MiB` (already ~986 MiB).
- Route single-track hotfixes to `music/` only when replacing an existing file of comparable size; route all new albums, artist zones, or multi-track expansions to gitignored `r2_music/<Artist>/<Album>/`.
- Never delete pre-existing objects in the Cloudflare R2 bucket (`music-box-audio`) unless the user explicitly approves.

## 2. Local Windows Toolchain Conventions

- **PowerShell 5.1**: Do not use `&&` (chain with `; if ($?) { ... }`). Avoid bare `&` inside double-quoted command strings.
- **Python UTF-8**: Always invoke `python -X utf8` when processing non-ASCII filenames, lyrics, or emoji to avoid Windows GBK `UnicodeEncodeError`.
- **FFmpeg lookup**: `ffmpeg` is not guaranteed on system `PATH`; resolve the bundled binary via Python:
  `import imageio_ffmpeg; ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()`.
- **Wrangler**: Invoke via `npx.cmd wrangler --config cloudflare-r2/wrangler.toml`.

## 3. Sourcing & Version Integrity

- **Original stereo masters only**: Reject cover versions, mono rips, and low-bitrate re-encodes. Prefer official artist `/releases` album playlists or official Topic audio tracks.
- **Studio vs MV trap**: Official YouTube `/releases` playlists sometimes link `(Official Music Video)` entries with 5–63s intro/outro differences vs studio masters. Cross-check track duration against NetEase / LRCLIB / iTunes before finalizing.
- **Live & Duet protection**: Never overwrite an official live track (e.g., *Hollywood Bowl*, *Reykjavik Sessions*) or duet (e.g., *with Norah Jones*) by searching against studio or solo track durations. Lock the exact official playlist video ID, and verify distinct recordings against solo counterparts using audio envelope correlation (`r` should be low, not `> 0.95`).
- **Leading silence**: Trim abnormal 1–2s dead-air intros when requested or visibly broken, then align lyrics to the trimmed audio.

## 4. Transcoding, Loudness & ID3 Tagging

- Target format: **256 kbps CBR, 48 kHz, 2-channel stereo MP3** (`-c:a libmp3lame -b:a 256k -ar 48000 -ac 2`).
- For severely off-level masters, apply two-pass linear EBU R128 loudness normalization (`loudnorm=I=-15:TP=-1.5:LRA=13:linear=true`) instead of destructive single-pass dynamic compression.
- Write clean ID3v2 tags via `mutagen`: `TIT2` (title), `TPE1` (artist), `TALB` (album), `TRCK` (track number), `TDRC` (verify per-track release year—especially in singles/compilations!), `TCON` (genre).
- Place official `600x600` `cover.jpg` inside each album folder in `r2_music/`.

## 5. Synced Lyrics Sourcing & Alignment Calibration

- Store rich sidecars next to R2 audio as `<stem>.lyrics.json` (with `"type": "synced"`, `lrc`, optional `tlyric`) or `<stem>.lrc` + `<stem>.tlyric.lrc`. Mark pure instrumentals explicitly; never attach fake lyrics.
- **Credit-line & junk hygiene**: When shifting timestamps for live intros or master offsets, shift **vocal lines only**—keep `作曲 / 作词 / 编曲 / 制作` credit lines anchored at `<= 00:01.00`, strip punctuation-only junk lines (e.g., `[00:21.84].`), and verify zero orphan translation timestamps.
- **Acoustic calibration tips**:
  - For narrow-LRA / quiet tracks, use a 300–3400 Hz vocal bandpass envelope rather than raw full-band energy dips.
  - Do not misclassify legitimate 50–80s orchestral outros as truncated lyrics; cross-check against NetEase and LRCLIB first.

## 6. R2 Incremental Sync & Live Verification

1. Dry-run first to inspect diffs, 80% (`8.00 GiB`) quota guard, and EBU R128 ReplayGain `gainDb` calculation (`-16 LUFS` target, `-1.0 dBTP` ceiling):
   `python -X utf8 cloudflare-r2/sync_r2.py --dir r2_music --dry-run`
2. Upload verified changes:
   `python -X utf8 cloudflare-r2/sync_r2.py --dir r2_music`
3. **Live gateway check caveats**:
   - Requests to `https://music-box-r2-gateway.chattsun268.workers.dev` must include both a browser-like `User-Agent` (bare `Python-urllib` receives Cloudflare `403`) and `Origin: https://williamqaqq.github.io`.
   - `/lyrics.json` has a `120s` Edge Cache (`max-age=120`). Immediately after upload, verify `r2_music/.r2-lyrics-cache.json` locally before concluding the remote upload failed.
4. **Honest reporting**: Report exact measured metrics (bitrate, sample rate, channels, duration delta, envelope correlation, `gainDb` range, shifted credit count). Explicitly state when human-ear listening verification has not been performed and highlight tracks worth spot-checking.
