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
ffmpeg -v error -y -framerate 30 -i "$EP/frames/f%05d.jpg" -i "$EP/mix.wav" -c:v libx264 -preset slow -tune animation -crf 16 \
  -maxrate "$MAXRATE" -bufsize "$((MAXRATE * 2))" \
  -pix_fmt yuv420p -c:a aac -b:a 256k -shortest -movflags +faststart "$OUT"
python3 -I tools/qa.py "$EP" "$PRODUCTS"
echo "built: $OUT"
