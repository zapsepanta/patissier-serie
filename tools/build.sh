#!/usr/bin/env bash
# Build one episode end to end: timeline -> audio -> frames -> mp4 -> QA.
#   tools/build.sh episodes/005 [work/products.json]
set -euo pipefail
EP="${1:?episode dir}"; PRODUCTS="${2:-work/products.json}"
cd "$(dirname "$0")/.."
N=$(python3 -c "import json;print(json.load(open('$EP/episode.json'))['n'])")
TITLE=$(python3 -c "import json;print(json.load(open('$EP/episode.json'))['title'])")
OUT="$EP/Patissier - Folge $N - $TITLE.mp4"
python3 -I tools/timeline.py "$EP"
python3 -I tools/audio.py "$EP"
# fail fast: every shot must show its subject before spending ~5 min on frames
node tools/render.mjs "$EP" --vis --port "${PORT:-8771}"
python3 -I tools/qa.py "$EP" "$PRODUCTS" --vis-only
rm -rf "$EP/frames"
node tools/render.mjs "$EP" --port "${PORT:-8771}"
# high quality, capped so the file stays under 85 MiB (Publisher limit 90 MiB, Buffer 100 MB) at any length
MAXRATE=$(python3 -c "import json;print(int(85*8*1048576/json.load(open('$EP/timeline.json'))['dur']))")
# lossless PNG -> BT.709 YUV (accurate rounding, tagged, so phones show the colours we rendered); aq-mode 3 keeps night scenes free of banding
ffmpeg -v error -y -framerate 30 -i "$EP/frames/f%05d.png" -i "$EP/mix.wav" \
  -vf "scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int+full_chroma_inp,format=yuv420p" \
  -c:v libx264 -preset slow -tune animation -crf 12 -x264-params aq-mode=3 -profile:v high -level 4.2 \
  -maxrate "$MAXRATE" -bufsize "$((MAXRATE * 2))" \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$OUT"
python3 -I tools/qa.py "$EP" "$PRODUCTS"
echo "built: $OUT"
