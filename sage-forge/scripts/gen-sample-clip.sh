#!/usr/bin/env bash
# Regenerates the built-in Replay viewer sample clip:
#   apps/web/public/samples/forge-sample-clip.webm
#
# It is a SYNTHETIC test pattern (moving block, burned-in frame number and
# timecode, a quiet 330 Hz tone) — not Brawlhalla footage and not a recording of
# anyone's match. 8 s, 640x360, 30 fps, VP9 + Opus, no dependencies beyond
# ffmpeg. The frame number is burned in so frame stepping can be checked by eye.
#
# Usage:  scripts/gen-sample-clip.sh          (set FORGE_FONT to override the font path)
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=apps/web/public/samples/forge-sample-clip.webm

FONT="${FORGE_FONT:-}"
if [ -z "$FONT" ]; then
  for f in \
    /usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf \
    /usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf \
    /usr/share/fonts/truetype/liberation2/LiberationSans-Bold.ttf \
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf" \
    "C:/Windows/Fonts/arialbd.ttf"; do
    if [ -f "$f" ]; then FONT="$f"; break; fi
  done
fi
if [ -z "$FONT" ]; then
  echo "No bold TTF found. Set FORGE_FONT=/path/to/font.ttf and run again." >&2
  exit 1
fi

mkdir -p "$(dirname "$OUT")"
ffmpeg -hide_banner -loglevel error -y \
  -f lavfi -i "color=c=0x0b1220:s=640x360:r=30:d=8" \
  -f lavfi -i "color=c=0xf2a33a:s=48x48:r=30:d=8" \
  -f lavfi -i "sine=frequency=330:sample_rate=48000:duration=8" \
  -filter_complex "[0:v]drawbox=x=48:y=294:w=544:h=2:color=0x2a3a5c:t=fill,drawtext=fontfile='$FONT':text='SAGE FORGE · SAMPLE CLIP':fontcolor=white:fontsize=26:x=(w-text_w)/2:y=22,drawtext=fontfile='$FONT':text='Synthetic test pattern - not gameplay':fontcolor=0x9fb0c9:fontsize=15:x=(w-text_w)/2:y=58,drawtext=fontfile='$FONT':text='frame %{n}':fontcolor=white:fontsize=56:x=(w-text_w)/2:y=96,drawtext=fontfile='$FONT':text='%{pts\\:hms}':fontcolor=0x9db4ff:fontsize=22:x=(w-text_w)/2:y=164[bg];[bg][1:v]overlay=x='-48+mod(t*110,640+48)':y=226:shortest=1[v]" \
  -map "[v]" -map 2:a \
  -c:v libvpx-vp9 -crf 38 -b:v 0 -g 30 -deadline realtime -cpu-used 5 -row-mt 1 -pix_fmt yuv420p \
  -c:a libopus -b:a 24k -ac 1 -af "volume=0.12" -shortest "$OUT"

ls -l "$OUT"
