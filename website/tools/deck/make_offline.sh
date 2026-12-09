#!/bin/sh
# Build the offline presentation: a self-contained folder (and zip) that runs from disk with no network.
set -e
cd "$(dirname "$0")/../.."
OUT=offline-presentation
rm -rf "$OUT" BA810_offline_presentation.zip
mkdir -p "$OUT"
cp -R public/deck/ "$OUT/"
cat > "$OUT/READ ME FIRST.txt" <<'TXT'
BA810 Team B1-09 - offline presentation
=======================================

This folder is the complete presentation: the 18 original PowerPoint slides (exported by
PowerPoint itself), one narration recording per slide, captions and the controls.
It needs no internet connection.

HOW TO OPEN
  Double-click index.html. It opens in your browser (Chrome, Edge, Safari or Firefox).
  Press F for full screen.

DURING THE GROUP PRESENTATION (manual mode, the default)
  Right arrow / clicker   next click-build, then next slide
  Left arrow              previous slide
  Space or P              play or pause the narration for THIS slide
  R                       replay it        S   stop it
  Nothing plays unless you press Play. When a narration ends the slide stays where it is.
  Changing slide always stops the narration, and the next slide is silent.

OTHER KEYS
  C captions   N transcript   O all slides   H hide/show the controls   ? help
  Type a slide number then Enter to jump (for example 1 2 Enter).
  "Automatic" plays slides 1 to 17 one after another (for rehearsal only).

Copy the WHOLE folder to a USB stick; do not move index.html out of it.
The original BA810_Phase2_Presentation_FINAL.pptx remains the backup of last resort.
TXT
zip -q -r -X BA810_offline_presentation.zip "$OUT"
du -sh "$OUT" BA810_offline_presentation.zip
