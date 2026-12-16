#!/usr/bin/env python3
"""Incrementally sync a local music folder to Cloudflare R2 and publish manifest.json / lyrics.json.

Reuses ID3 parsing, genre mapping, and online LRC lookup from .github/gen_music_json.py.
Uploaded objects are written to the configured R2 bucket using Wrangler CLI (--remote).

Examples:
  python cloudflare-r2/sync_r2.py --dry-run
  python cloudflare-r2/sync_r2.py --dir r2_music
  python cloudflare-r2/sync_r2.py --dir r2_music --prune --no-online
"""
import argparse
import concurrent.futures
import hashlib
import importlib.util
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from datetime import datetime, timezone

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.dirname(SCRIPT_DIR)
GEN_SCRIPT_PATH = os.path.join(REPO_ROOT, ".github", "gen_music_json.py")

spec = importlib.util.spec_from_file_location("gen_music_json", GEN_SCRIPT_PATH)
gen_music = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gen_music)

MEDIA_MIME = {
    ".mp3": "audio/mpeg",
    ".m4a": "audio/mp4",
    ".aac": "audio/aac",
    ".ogg": "audio/ogg",
    ".oga": "audio/ogg",
    ".opus": "audio/opus",
    ".wav": "audio/wav",
    ".flac": "audio/flac",
    ".webm": "audio/webm",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".gif": "image/gif",
}

KNOWN_CURATED_GENRES = set(gen_music.ARTIST_GENRE.values()) | set(gen_music.MANUAL_GENRE.values()) | {
    "TFR · 官方原声与超事件",
    "TFR · 东方之星 (Eastern Star)",
    "TFR · 俄罗斯之春 (Vesna)",
    "TFR · 十二月之子 (Deti Dekabrya)",
    "TFR · 雄伟欧洲 (Majestic Europe)",
    "TFR · 叛逆金属 (KISS)",
    "TFR · 都市浪潮 (Urban Currents)",
    "TFR · 东瀛电台 (Moshi Moshi)",
    "冬日圣诞 · 节日特辑",
}
CHRISTMAS_FOLDER_GENRE_MAP = {
    "01 - Fireside Vintage Jazz": "冬日圣诞 · 节日特辑",
    "02 - Modern Holiday Pop": "冬日圣诞 · 节日特辑",
    "03 - Winter Symphony & Screen": "冬日圣诞 · 节日特辑",
}
TFR_FOLDER_GENRE_MAP = {
    "TFR Official OST & Superevents": "TFR · 官方原声与超事件",
    "PLA Modern Anthems & EADI": "国歌军乐 · 中国",
    "Radio Eastern Star": "TFR · 东方之星 (Eastern Star)",
    "USA Factions & Civil War": "国歌军乐 · 美国",
    "Radio Vesna": "TFR · 俄罗斯之春 (Vesna)",
    "Radio Deti Dekabrya": "TFR · 十二月之子 (Deti Dekabrya)",
    "Radio Majestic Europe": "TFR · 雄伟欧洲 (Majestic Europe)",
    "Radio KISS": "TFR · 叛逆金属 (KISS)",
    "Radio Urban Currents": "TFR · 都市浪潮 (Urban Currents)",
    "Radio Moshi Moshi Nippon": "TFR · 东瀛电台 (Moshi Moshi)",
}
STATE_FILENAME = ".r2-sync-state.json"
LYRICS_CACHE_FILENAME = ".r2-lyrics-cache.json"


def resolve_ffmpeg_exe():
    try:
        import imageio_ffmpeg
        exe = imageio_ffmpeg.get_ffmpeg_exe()
        if exe and os.path.isfile(exe):
            return exe
    except Exception:
        pass
    return shutil.which("ffmpeg")


def measure_replay_gain_db(path, ffmpeg_exe=None, target_lufs=-16.0, max_tp=-1.0):
    """Measure non-destructive EBU R128 ReplayGain adjustment (dB), clamped to avoid clipping."""
    exe = ffmpeg_exe or resolve_ffmpeg_exe()
    if not exe:
        return None
    try:
        proc = subprocess.run(
            [exe, "-v", "info", "-i", path, "-vn", "-af", "loudnorm=I=-16:TP=-1.0:LRA=11:print_format=json", "-f", "null", "-"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
        )
        m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", proc.stderr, re.S)
        if not m:
            return None
        st = json.loads(m.group(0))
        in_i = float(st.get("input_i"))
        in_tp = float(st.get("input_tp"))
        if not (-70.0 < in_i < 0.0):
            return None
        raw_gain = target_lufs - in_i
        safe_cap = max_tp - in_tp
        gain = max(-12.0, min(10.0, min(raw_gain, safe_cap)))
        return round(gain, 2)
    except Exception:
        return None


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        while True:
            chunk = fh.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


def resolve_wrangler_cmd():
    wrangler_bin = shutil.which("wrangler.cmd") or shutil.which("wrangler")
    if wrangler_bin:
        return [wrangler_bin]
    npx_bin = shutil.which("npx.cmd") or shutil.which("npx")
    if npx_bin:
        return [npx_bin, "wrangler"]
    raise RuntimeError("Neither wrangler nor npx was found on PATH. Install Node.js / Wrangler first.")


def run_wrangler(base_cmd, wrangler_args, dry_run=False):
    cmd = base_cmd + wrangler_args
    if dry_run:
        print("[dry-run]", " ".join(cmd))
        return
    proc = subprocess.run(cmd, cwd=REPO_ROOT, text=True)
    if proc.returncode != 0:
        raise RuntimeError(f"Wrangler command failed with exit code {proc.returncode}: {' '.join(cmd)}")


def load_json_safe(path, default):
    if not os.path.isfile(path):
        return default
    try:
        with open(path, "r", encoding="utf-8") as fh:
            data = json.load(fh)
        return data if isinstance(data, type(default)) else default
    except Exception:
        return default


def scan_library(root_dir, no_online=False, prev_meta=None, force_rehash=False, measure_loudness=True):
    existing_lyrics = dict(load_json_safe(os.path.join(REPO_ROOT, "lyrics.json"), {}))
    existing_lyrics.update(load_json_safe(os.path.join(REPO_ROOT, LYRICS_CACHE_FILENAME), {}))
    existing_lyrics.update(load_json_safe(os.path.join(root_dir, LYRICS_CACHE_FILENAME), {}))
    cached_meta = prev_meta if isinstance(prev_meta, dict) else {}
    next_meta = {}
    tracks = []
    covers = {}
    new_lyrics = {}
    media_files = {}  # key -> (abs_path, ext, sha256)
    loudness_todo = []  # (rel_key, full_path, track_obj)

    if not os.path.isdir(root_dir):
        return tracks, new_lyrics, media_files, next_meta

    real_root = os.path.realpath(root_dir)
    for current_root, dirs, files in os.walk(root_dir):
        # Skip hidden folders (.git, .wrangler, etc.) and symlinked directories
        dirs[:] = sorted(
            d for d in dirs
            if not d.startswith(".") and not os.path.islink(os.path.join(current_root, d))
        )
        for fname in sorted(files):
            if fname.startswith("."):
                continue
            ext = os.path.splitext(fname)[1].lower()
            full_path = os.path.join(current_root, fname)
            if os.path.islink(full_path):
                continue
            real_file = os.path.realpath(full_path)
            try:
                if os.path.commonpath([real_root, real_file]) != real_root:
                    continue
            except ValueError:
                continue
            rel_key = os.path.relpath(full_path, root_dir).replace("\\", "/")
            rel_dir = os.path.dirname(rel_key)

            try:
                st = os.stat(full_path)
                file_size = st.st_size
                file_mtime_ns = getattr(st, "st_mtime_ns", int(st.st_mtime * 1e9))
            except OSError:
                continue

            prev_entry = cached_meta.get(rel_key) if not force_rehash else None
            stat_hit = (
                isinstance(prev_entry, dict)
                and prev_entry.get("size") == file_size
                and prev_entry.get("mtime_ns") == file_mtime_ns
                and isinstance(prev_entry.get("sha256"), str)
            )

            if ext in gen_music.AUDIO_EXTS:
                embedded_lrc = ""
                dur = 0
                stem_path = os.path.splitext(full_path)[0]
                sidecar_json = stem_path + ".lyrics.json"
                sidecar_lrc = stem_path + ".lrc"
                sidecar_tlrc = stem_path + ".tlyric.lrc"
                sidecar_sig = []
                for sc_name, sc_path in (("json", sidecar_json), ("lrc", sidecar_lrc), ("tlrc", sidecar_tlrc)):
                    if os.path.isfile(sc_path):
                        try:
                            sidecar_sig.append([sc_name, getattr(os.stat(sc_path), "st_mtime_ns", int(os.path.getmtime(sc_path) * 1e9))])
                        except OSError:
                            pass
                sidecar_unchanged = prev_entry.get("sidecar_sig", []) == sidecar_sig if isinstance(prev_entry, dict) else False

                gain_db = None
                if stat_hit and isinstance(prev_entry.get("track"), dict):
                    saved_track = prev_entry["track"]
                    artist = str(saved_track.get("artist", ""))
                    album = str(saved_track.get("album", ""))
                    title = str(saved_track.get("title", ""))
                    genre = str(saved_track.get("genre", ""))
                    trk_no = int(saved_track.get("trackNo") or 0)
                    year = str(saved_track.get("year") or "")
                    if isinstance(saved_track.get("gainDb"), (int, float)):
                        gain_db = float(saved_track["gainDb"])
                    digest = prev_entry["sha256"]
                else:
                    artist, album, title, raw_genre, dur, embedded_lrc = gen_music.read_tags_and_info(full_path)
                    artist, title = gen_music.parse_stem_artist_title(fname, artist, title)
                    trk_no, year = gen_music.read_track_extra_tags(full_path)

                    genre = gen_music.resolve_genre(fname, artist, raw_genre)
                    if rel_dir:
                        parts = rel_dir.split("/")
                        if parts[0] == "TFR" and len(parts) >= 2:
                            if genre == "其他典藏":
                                genre = TFR_FOLDER_GENRE_MAP.get(parts[1], "其他典藏")
                        elif parts[0] == "Christmas" and len(parts) >= 2:
                            if genre == "其他典藏":
                                genre = CHRISTMAS_FOLDER_GENRE_MAP.get(parts[1], "冬日圣诞 · 节日特辑")
                        elif genre == "其他典藏" and parts[0] in KNOWN_CURATED_GENRES:
                            genre = parts[0]
                    digest = sha256_file(full_path)

                track_obj = {
                    "name": fname,
                    "title": title,
                    "artist": artist,
                    "album": album,
                    "genre": genre,
                    "path": rel_key,
                    "url": rel_key,
                    "dir": rel_dir,
                }
                if trk_no > 0:
                    track_obj["trackNo"] = trk_no
                if year:
                    track_obj["year"] = year
                if gain_db is not None:
                    track_obj["gainDb"] = gain_db
                elif measure_loudness:
                    loudness_todo.append((rel_key, full_path, track_obj))
                tracks.append(track_obj)
                media_files[rel_key] = (full_path, ext, digest)

                if os.path.isfile(sidecar_json):
                    sc_data = load_json_safe(sidecar_json, {})
                    if sc_data and isinstance(sc_data, dict) and sc_data.get("type"):
                        new_lyrics[rel_key] = sc_data
                elif os.path.isfile(sidecar_lrc):
                    with open(sidecar_lrc, "r", encoding="utf-8", errors="replace") as sf:
                        l_entry = {"type": "synced", "lrc": gen_music.clean_lrc_text(sf.read())}
                    if os.path.isfile(sidecar_tlrc):
                        with open(sidecar_tlrc, "r", encoding="utf-8", errors="replace") as tf:
                            tl_txt = gen_music.clean_lrc_text(tf.read())
                            if tl_txt:
                                l_entry["tlyric"] = tl_txt
                    new_lyrics[rel_key] = l_entry
                elif stat_hit and sidecar_unchanged and isinstance(prev_entry.get("lyric"), dict):
                    new_lyrics[rel_key] = prev_entry["lyric"]
                elif rel_key in existing_lyrics:
                    new_lyrics[rel_key] = existing_lyrics[rel_key]
                elif ("music/" + rel_key) in existing_lyrics:
                    new_lyrics[rel_key] = existing_lyrics["music/" + rel_key]
                elif embedded_lrc:
                    new_lyrics[rel_key] = {"type": "synced", "lrc": gen_music.clean_lrc_text(embedded_lrc)}
                elif not no_online:
                    if not dur and stat_hit:
                        _, _, _, _, dur, embedded_lrc = gen_music.read_tags_and_info(full_path)
                    if embedded_lrc:
                        new_lyrics[rel_key] = {"type": "synced", "lrc": gen_music.clean_lrc_text(embedded_lrc)}
                    else:
                        fetched = gen_music.fetch_online_lyrics(artist, title, album, dur)
                        if fetched:
                            new_lyrics[rel_key] = fetched

                meta_track = {
                    "artist": artist,
                    "album": album,
                    "title": title,
                    "genre": genre,
                }
                if trk_no > 0:
                    meta_track["trackNo"] = trk_no
                if year:
                    meta_track["year"] = year
                if gain_db is not None:
                    meta_track["gainDb"] = gain_db
                next_meta[rel_key] = {
                    "size": file_size,
                    "mtime_ns": file_mtime_ns,
                    "sha256": digest,
                    "sidecar_sig": sidecar_sig,
                    "track": meta_track,
                }
                if rel_key in new_lyrics:
                    next_meta[rel_key]["lyric"] = new_lyrics[rel_key]
            elif ext in gen_music.IMG_EXTS:
                base = os.path.splitext(fname)[0].lower()
                if base in gen_music.COVER_NAMES or rel_dir not in covers:
                    covers[rel_dir] = rel_key
                digest = prev_entry["sha256"] if stat_hit else sha256_file(full_path)
                media_files[rel_key] = (full_path, ext, digest)
                next_meta[rel_key] = {
                    "size": file_size,
                    "mtime_ns": file_mtime_ns,
                    "sha256": digest,
                }

    referenced_covers = set()
    for t in tracks:
        d = t["dir"]
        while True:
            if d in covers:
                t["cover"] = covers[d]
                referenced_covers.add(covers[d])
                break
            if not d:
                break
            d = os.path.dirname(d)

    # Only keep cover images that are actually referenced by at least one track (or all images? Keeping referenced avoids stray junk)
    media_files = {
        k: v
        for k, v in media_files.items()
        if os.path.splitext(k)[1].lower() in gen_music.AUDIO_EXTS or k in referenced_covers
    }

    if loudness_todo:
        ff_exe = resolve_ffmpeg_exe()
        if ff_exe:
            print(f"Measuring EBU R128 ReplayGain for {len(loudness_todo)} track(s)...", flush=True)
            with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:
                fmap = {pool.submit(measure_replay_gain_db, fp, ff_exe): (rk, tobj) for rk, fp, tobj in loudness_todo}
                for fut in concurrent.futures.as_completed(fmap):
                    rk, tobj = fmap[fut]
                    val = fut.result()
                    if val is not None:
                        tobj["gainDb"] = val
                        if rk in next_meta and isinstance(next_meta[rk].get("track"), dict):
                            next_meta[rk]["track"]["gainDb"] = val

    tracks.sort(key=lambda t: (t["artist"].lower(), t["artist"], t["title"].lower()))
    ordered_lyrics = {t["path"]: new_lyrics[t["path"]] for t in tracks if t["path"] in new_lyrics}
    return tracks, ordered_lyrics, media_files, next_meta


def main(argv=None):
    parser = argparse.ArgumentParser(description="Sync local audio directory to Cloudflare R2 bucket.")
    parser.add_argument("--dir", default=os.path.join(REPO_ROOT, "r2_music"), help="Local R2 staging folder (default: r2_music/)")
    parser.add_argument("--bucket", default="music-box-audio", help="Target Cloudflare R2 bucket name")
    parser.add_argument("--config", default=os.path.join(SCRIPT_DIR, "wrangler.toml"), help="Path to wrangler.toml")
    parser.add_argument("--dry-run", action="store_true", help="Print planned uploads without calling R2")
    parser.add_argument("--force", action="store_true", help="Upload all media even if unchanged in .r2-sync-state.json")
    parser.add_argument("--prune", action="store_true", help="Delete remote objects removed from local --dir")
    parser.add_argument("--no-online", action="store_true", help="Skip online LRC API lookups")
    parser.add_argument("--publish-empty", action="store_true", help="Upload empty manifest.json / lyrics.json when dir is empty or absent")
    parser.add_argument("--max-storage-gb", type=float, default=8.0, help="Hard 80%% free-tier storage cap in GiB (default: 8.0 GiB of 10 GiB)")
    parser.add_argument("--skip-kv", action="store_true", help="Skip pushing storage byte count to Workers KV quota:storage:v1")
    parser.add_argument("--skip-loudness", action="store_true", help="Skip EBU R128 ReplayGain measurement")
    parser.add_argument("--workers", type=int, default=6, help="Concurrent R2 upload workers (default: 6)")
    args = parser.parse_args(argv)

    root_dir = os.path.abspath(args.dir)
    if not os.path.isdir(root_dir) and not args.dry_run and not args.publish_empty:
        print(f"Staging folder not found: {root_dir}")
        print("Create it and place audio files inside, or pass --publish-empty to initialize empty R2 manifests.")
        return 1

    state_path = os.path.join(root_dir, STATE_FILENAME)
    prev_state = load_json_safe(state_path, {"files": {}, "meta": {}})
    prev_files = prev_state.get("files") if isinstance(prev_state.get("files"), dict) else {}
    prev_meta = prev_state.get("meta") if isinstance(prev_state.get("meta"), dict) else {}
    tracks, ordered_lyrics, media_files, next_meta = scan_library(
        root_dir,
        no_online=args.no_online,
        prev_meta=prev_meta,
        force_rehash=args.force,
        measure_loudness=not args.skip_loudness,
    )

    to_upload = []
    total_media_bytes = 0
    for rel_key, (abs_path, ext, digest) in sorted(media_files.items()):
        total_media_bytes += os.path.getsize(abs_path)
        if args.force or prev_files.get(rel_key) != digest:
            to_upload.append((rel_key, abs_path, MEDIA_MIME.get(ext, "application/octet-stream"), digest))

    to_prune = sorted(set(prev_files.keys()) - set(media_files.keys())) if args.prune else []
    unpruned_keys = set() if args.prune else (set(prev_files.keys()) - set(media_files.keys()))
    unpruned_bytes = 0
    for uk in unpruned_keys:
        pmeta = prev_meta.get(uk)
        if isinstance(pmeta, dict):
            next_meta.setdefault(uk, pmeta)
            unpruned_bytes += int(pmeta.get("size") or 0)

    manifest_bytes = json.dumps(tracks, ensure_ascii=False, indent=2).encode("utf-8")
    lyrics_bytes = json.dumps(ordered_lyrics, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    total_bytes = total_media_bytes + unpruned_bytes + len(manifest_bytes) + len(lyrics_bytes)
    max_storage_bytes = int(max(0.1, args.max_storage_gb) * (1024 ** 3))
    used_mib = total_bytes / (1024 ** 2)
    cap_gib = max_storage_bytes / (1024 ** 3)
    pct_of_cap = (total_bytes / max_storage_bytes) * 100.0 if max_storage_bytes else 100.0

    print(
        f"Scanned {len(tracks)} track(s), {len(ordered_lyrics)} lyric entry/entries, "
        f"{len(to_upload)} media file(s) to upload, {len(to_prune)} to prune."
    )
    print(f"Storage budget: {used_mib:.2f} MiB / {cap_gib:.2f} GiB safety cap ({pct_of_cap:.1f}% of 80% free-tier limit)")

    if total_bytes >= max_storage_bytes:
        print(
            f"ABORTED: Planned bucket footprint ({used_mib:.2f} MiB) reaches/exceeds "
            f"{cap_gib:.2f} GiB (80% of 10 GiB R2 Free Tier). No files were uploaded."
        )
        return 2

    if args.dry_run:
        for rel_key, _, mime, _ in to_upload:
            print(f"[dry-run] PUT {args.bucket}/{rel_key} ({mime})")
        for rel_key in to_prune:
            print(f"[dry-run] DELETE {args.bucket}/{rel_key}")
        print(f"[dry-run] PUT {args.bucket}/manifest.json ({len(tracks)} tracks)")
        print(f"[dry-run] PUT {args.bucket}/lyrics.json ({len(ordered_lyrics)} entries)")
        if not args.skip_kv:
            print(f"[dry-run] KV PUT MUSIC_QUOTA_KV/quota:storage:v1 ({total_bytes} bytes)")
        return 0

    wrangler_cmd = resolve_wrangler_cmd()
    config_flags = ["--config", args.config] if os.path.isfile(args.config) else []

    next_files = dict(prev_files)
    state_lock = threading.Lock()
    uploaded_counter = 0
    total_upload_count = len(to_upload)

    def upload_one(item):
        nonlocal uploaded_counter
        rel_key, abs_path, mime, digest = item
        run_wrangler(
            wrangler_cmd,
            config_flags
            + [
                "r2",
                "object",
                "put",
                f"{args.bucket}/{rel_key}",
                "--file",
                abs_path,
                "--ct",
                mime,
                "--cc",
                "public, max-age=86400",
                "--remote",
            ],
        )
        with state_lock:
            next_files[rel_key] = digest
            uploaded_counter += 1
            print(f"[{uploaded_counter}/{total_upload_count}] Uploaded {rel_key} ({mime})")
            if os.path.isdir(root_dir) and uploaded_counter % 10 == 0:
                with open(state_path, "w", encoding="utf-8", newline="\n") as sf:
                    json.dump({"files": next_files, "meta": next_meta}, sf, ensure_ascii=False, indent=2)

    try:
        if to_upload:
            workers = max(1, min(12, int(args.workers or 6)))
            with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
                futs = [pool.submit(upload_one, item) for item in to_upload]
                for fut in concurrent.futures.as_completed(futs):
                    fut.result()

        for rel_key in to_prune:
            print(f"Pruning remote object {rel_key}...")
            run_wrangler(
                wrangler_cmd,
                config_flags + ["r2", "object", "delete", f"{args.bucket}/{rel_key}", "--remote"],
            )
            next_files.pop(rel_key, None)
    finally:
        if os.path.isdir(root_dir) and (next_files != prev_files or next_meta != prev_meta):
            with open(state_path, "w", encoding="utf-8", newline="\n") as sf:
                json.dump({"files": next_files, "meta": next_meta}, sf, ensure_ascii=False, indent=2)

    with tempfile.TemporaryDirectory() as tmpdir:
        manifest_tmp = os.path.join(tmpdir, "manifest.json")
        lyrics_tmp = os.path.join(tmpdir, "lyrics.json")
        storage_kv_tmp = os.path.join(tmpdir, "quota-storage.json")
        with open(manifest_tmp, "wb") as mf:
            mf.write(manifest_bytes)
        with open(lyrics_tmp, "wb") as lf:
            lf.write(lyrics_bytes)
        with open(storage_kv_tmp, "w", encoding="utf-8", newline="\n") as kf:
            json.dump(
                {
                    "bytes": total_bytes,
                    "objects": len(media_files) + len(unpruned_keys) + 2,
                    "mode": "pruned" if args.prune else "incremental",
                    "updatedAt": datetime.now(timezone.utc).isoformat(),
                },
                kf,
            )

        print("Uploading manifest.json...")
        run_wrangler(
            wrangler_cmd,
            config_flags
            + [
                "r2",
                "object",
                "put",
                f"{args.bucket}/manifest.json",
                "--file",
                manifest_tmp,
                "--ct",
                "application/json; charset=utf-8",
                "--cc",
                "public, max-age=60",
                "--remote",
            ],
        )
        print("Uploading lyrics.json...")
        run_wrangler(
            wrangler_cmd,
            config_flags
            + [
                "r2",
                "object",
                "put",
                f"{args.bucket}/lyrics.json",
                "--file",
                lyrics_tmp,
                "--ct",
                "application/json; charset=utf-8",
                "--cc",
                "public, max-age=120",
                "--remote",
            ],
        )

        if not args.skip_kv:
            print("Updating MUSIC_QUOTA_KV storage footprint...")
            run_wrangler(
                wrangler_cmd,
                config_flags
                + [
                    "kv",
                    "key",
                    "put",
                    "quota:storage:v1",
                    "--path",
                    storage_kv_tmp,
                    "--binding",
                    "MUSIC_QUOTA_KV",
                    "--remote",
                ],
            )

    if os.path.isdir(root_dir):
        with open(state_path, "w", encoding="utf-8", newline="\n") as sf:
            json.dump({"files": next_files, "meta": next_meta}, sf, ensure_ascii=False, indent=2)
        with open(os.path.join(root_dir, LYRICS_CACHE_FILENAME), "w", encoding="utf-8", newline="\n") as lcf:
            json.dump(ordered_lyrics, lcf, ensure_ascii=False, separators=(",", ":"))

    print("Cloudflare R2 sync completed cleanly.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
