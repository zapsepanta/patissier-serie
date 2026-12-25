#!/usr/bin/env bash
# One episode end to end: timeline -> sound -> picture -> mp4 -> checks.     tools/build.sh episodes/025
set -euo pipefail
cd "$(dirname "$0")/.."
EP="${1:?episode dir}"
python3 tools/products.py pics "$EP"
python3 tools/timeline.py "$EP"
python3 tools/audio.py "$EP"
node tools/render.mjs "$EP" --check
node tools/render.mjs "$EP" "$EP/picture.mp4"
OUT="$EP/$(python3 -c "import json;e=json.load(open('$EP/episode.json'));print(f\"In dieser Stadt - {e['n']} - {e['title']}.mp4\")")"
rm -f "$EP"/In\ dieser\ Stadt*.mp4
ffmpeg -v error -y -i "$EP/picture.mp4" -i "$EP/mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 320k -ar 48000 -shortest -movflags +faststart "$OUT"
python3 tools/qa.py "$EP"
echo "built: $OUT"
