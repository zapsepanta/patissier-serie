#!/usr/bin/env bash
# One episode end to end: timeline -> sound -> picture -> mp4 -> checks.     tools/build.sh episodes/001
set -euo pipefail
cd "$(dirname "$0")/.."
EP="${1:?episode dir}"
python3 tools/timeline.py "$EP"
python3 tools/audio.py "$EP"
python3 tools/render.py "$EP" "$EP/picture.mp4" 2> >(grep -v setPreferableTarget >&2)
OUT="$EP/$(python3 -c "import json;e=json.load(open('$EP/episode.json'));print(f\"Der Patissier - Regel {e['rule']} - {e['title']}.mp4\")")"
# capped so the file stays under 85 MiB (Publisher limit 90 MiB, Buffer 100 MB)
RATE=$(python3 -c "import json;print(min(40000000,int(85*8*1048576/json.load(open('$EP/timeline.json'))['dur'])))")
ffmpeg -v error -y -i "$EP/picture.mp4" -i "$EP/mix.wav" \
  -vf "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p" \
  -c:v libx264 -preset medium -crf 14 -x264-params aq-mode=3 -profile:v high -level 4.2 -maxrate "$RATE" -bufsize "$((RATE * 2))" \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$OUT"
rm -f "$EP/picture.mp4"
python3 tools/qa.py "$EP"
echo "built: $OUT"
