#!/usr/bin/env python3
"""Machine layer of the Egyptian speech leaderboard.

No ears needed: duration, pace, pause structure, levels, clipping. The ear
layer (ج ث ذ ق, dialect authenticity, naturalness) is scored by a human in
leaderboard.json and is not computed here.

Usage:
  python3 voice/measure.py --line voice/test-line.txt audio/a.wav audio/b.mp3
  python3 voice/measure.py --line voice/test-line.txt --noise -35dB --min-pause 0.25 audio/*.wav
"""
import argparse, json, os, re, subprocess, sys

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

def probe(path):
    out = run(["ffprobe", "-v", "error", "-show_entries",
               "format=duration:stream=sample_rate,channels,codec_name", "-of", "json", path]).stdout
    j = json.loads(out or "{}")
    st = (j.get("streams") or [{}])[0]
    return {"duration_s": round(float(j.get("format", {}).get("duration") or 0), 2),
            "sample_rate": int(st["sample_rate"]) if st.get("sample_rate") else None,
            "channels": st.get("channels"), "codec": st.get("codec_name")}

def silences(path, noise, min_pause):
    err = run(["ffmpeg", "-hide_banner", "-i", path, "-af",
               f"silencedetect=noise={noise}:d={min_pause}", "-f", "null", "-"]).stderr
    starts = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", err)]
    ends = [float(x) for x in re.findall(r"silence_end: ([\d.]+)", err)]
    return list(zip(starts, ends))

def stats(path):
    err = run(["ffmpeg", "-hide_banner", "-i", path, "-af", "volumedetect", "-f", "null", "-"]).stderr
    mean = re.search(r"mean_volume: (-?[\d.]+) dB", err)
    mx = re.search(r"max_volume: (-?[\d.]+) dB", err)
    ast = run(["ffmpeg", "-hide_banner", "-i", path, "-af", "astats=metadata=1:reset=0", "-f", "null", "-"]).stderr
    peak = re.search(r"Peak level dB: (-?[\d.]+)", ast)
    flat = re.search(r"Flat factor: ([\d.]+)", ast)
    return {"mean_db": float(mean.group(1)) if mean else None,
            "max_db": float(mx.group(1)) if mx else None,
            "peak_dbfs": float(peak.group(1)) if peak else None,
            "flat_factor": float(flat.group(1)) if flat else None,
            "clipped": bool(peak and float(peak.group(1)) >= -0.1)}

def measure(path, words, noise, min_pause):
    m = probe(path)
    dur = m["duration_s"]
    if dur <= 0:
        m.update({"file": os.path.basename(path), "error": "no audio decoded"})
        return m
    sil = silences(path, noise, min_pause)
    pause_total = sum(e - s for s, e in sil)
    speech = max(dur - pause_total, 0.001)
    m.update({
        "file": os.path.basename(path),
        "bytes": os.path.getsize(path),
        "words": words,
        "wpm_total": round(words / (dur / 60), 1),
        "wpm_speaking": round(words / (speech / 60), 1),
        "pause_count": len(sil),
        "pause_total_s": round(pause_total, 2),
        "longest_pause_s": round(max((e - s for s, e in sil), default=0), 2),
        "pause_starts_s": [round(s, 2) for s, _ in sil],
        "pause_durations_s": [round(e - s, 2) for s, e in sil],
        "speech_s": round(speech, 2),
        "levels": stats(path),
        "settings": {"noise": noise, "min_pause_s": min_pause},
    })
    return m

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--line", required=True, help="reference text file; word count comes from it")
    ap.add_argument("--noise", default="-35dB")
    ap.add_argument("--min-pause", type=float, default=0.25)
    a = ap.parse_args()
    words = len(open(a.line, encoding="utf-8").read().split())
    for f in a.files:
        print(json.dumps(measure(f, words, a.noise, a.min_pause), ensure_ascii=False))

if __name__ == "__main__":
    main()
