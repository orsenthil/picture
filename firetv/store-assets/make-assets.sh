#!/usr/bin/env bash
# Turns two generated pictures into the exact files the Amazon Appstore listing needs.
#
#   ./make-assets.sh source/icon-art.png source/background-art.png
#
# Inputs: any size, roughly 16:9 (they are centre-cropped to 16:9 and scaled). Needs ImageMagick (magick).
# Output (final/): app-icon-1280x720.png, background-1920x1080.png, launcher-banner-640x360.png, icon-512.png
# Previews with the safe areas drawn in red (preview/): check these by eye before uploading.
#
# Optional settings (environment variables):
#   ICON_GRAVITY / BG_GRAVITY=north|center|south|northwest...   which part of a taller picture to keep (default center)
#   ICON_SHRINK=0.8       scale the icon art down on a background of its own corner colour (default 1)
#   ICON_TITLE="Picture of the Day"   add the app name under the art, inside the safe area
#   ICON_BOTTOM_CROP=0 / BG_BOTTOM_CROP=0   pixels to cut off the bottom of an input first (e.g. a caption)
set -euo pipefail

ICON_SRC=${1:?usage: make-assets.sh <icon-art> <background-art>}
BG_SRC=${2:?usage: make-assets.sh <icon-art> <background-art>}
SHRINK=${ICON_SHRINK:-1}
TITLE=${ICON_TITLE:-}
ICON_CUT=${ICON_BOTTOM_CROP:-0}
BG_CUT=${BG_BOTTOM_CROP:-0}
HERE=$(cd "$(dirname "$0")" && pwd)
OUT="$HERE/final"; PREV="$HERE/preview"
mkdir -p "$OUT" "$PREV"

# Cut the bottom off, take the largest centred 16:9 area, scale to WxH, drop any transparency
fit_16x9() { # src cut W H out
  local src=$1 cut=$2 w=$3 h=$4 out=$5 iw ih
  read -r iw ih <<<"$(magick identify -format "%w %h" "$src[0]")"
  ih=$((ih - cut))
  magick "$src[0]" -auto-orient -crop "${iw}x${ih}+0+0" +repage -gravity "${GRAVITY:-center}" -background black -alpha remove -alpha off \
    -resize "${w}x${h}^" -extent "${w}x${h}" +repage -strip -colorspace sRGB -depth 8 PNG24:"$out"
}

# --- Background: 1920x1080, main subject should sit in the middle 1214x830 -------------------
GRAVITY=${BG_GRAVITY:-center} fit_16x9 "$BG_SRC" "$BG_CUT" 1920 1080 "$OUT/background-1920x1080.png"

# --- App icon: 1280x720, subject and title inside the middle 882x448 ------------------------
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
GRAVITY=${ICON_GRAVITY:-center} fit_16x9 "$ICON_SRC" "$ICON_CUT" 1280 720 "$TMP/icon-full.png"
CORNER=$(magick "$TMP/icon-full.png" -format "%[pixel:p{4,4}]" info:)
if [ -n "$TITLE" ]; then
  # full-bleed art, a soft dark gradient along the bottom for legibility, the name inside the safe area
  magick "$TMP/icon-full.png" \
    \( -size 1280x300 gradient:'rgba(0,0,0,0)-rgba(0,0,0,0.72)' \) -gravity south -compose over -composite \
    -font DejaVu-Sans-Bold -pointsize 60 -fill white -stroke none -gravity south -annotate +0+150 "$TITLE" \
    -alpha off PNG24:"$OUT/app-icon-1280x720.png"
elif [ "$SHRINK" != "1" ]; then
  W=$(python3 -c "print(int(1280*$SHRINK))"); H=$(python3 -c "print(int(720*$SHRINK))")
  magick -size 1280x720 "xc:$CORNER" \( "$TMP/icon-full.png" -resize "${W}x${H}" \) -gravity center -composite \
    -alpha off PNG24:"$OUT/app-icon-1280x720.png"
else
  cp "$TMP/icon-full.png" "$OUT/app-icon-1280x720.png"
fi

# --- In-app images (not Amazon listing assets): Android TV launcher banner, and a square icon ----
magick "$OUT/app-icon-1280x720.png" -resize 640x360 -alpha off PNG24:"$OUT/launcher-banner-640x360.png"
magick "$OUT/app-icon-1280x720.png" -gravity center -crop 720x720+0+0 +repage -resize 512x512 PNG24:"$OUT/icon-512.png"

# --- Previews with the safe areas in red --------------------------------------------------------
draw_safe() { # image safeW safeH W H out
  local x0=$(( ($4 - $2) / 2 )) y0=$(( ($5 - $3) / 2 ))
  magick "$1" -fill none -stroke red -strokewidth 4 \
    -draw "rectangle $x0,$y0 $((x0 + $2)),$((y0 + $3))" "$6"
}
draw_safe "$OUT/app-icon-1280x720.png" 882 448 1280 720 "$PREV/app-icon-safe-area.png"
draw_safe "$OUT/background-1920x1080.png" 1214 830 1920 1080 "$PREV/background-safe-area.png"

echo "Done. Checking the files:"
for f in app-icon-1280x720.png background-1920x1080.png launcher-banner-640x360.png icon-512.png; do
  printf '  %-28s %s alpha=%s\n' "$f" "$(magick identify -format '%wx%h %m %[bit-depth]-bit' "$OUT/$f")" "$(magick identify -format '%A' "$OUT/$f")"
done
echo "Now open preview/*.png: the subject must be inside the red rectangle."
