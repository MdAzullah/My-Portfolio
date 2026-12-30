#!/bin/sh
# Final pass after encode-flight.mjs / encode-land.mjs: the same pictures in about 30% fewer bytes.
# CRF 23 keeps the transparency half clean (checked side by side); faststart lets playback begin before the end arrives.
set -e
for f in "${1:-public/drone}"/*/*.mp4; do
  ffmpeg -v error -y -i "$f" -an -c:v libx264 -preset veryslow -crf 23 -pix_fmt yuv420p -profile:v high -movflags +faststart "$f.tmp.mp4"
  mv "$f.tmp.mp4" "$f"
done
