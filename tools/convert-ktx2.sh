#!/bin/bash
# Conversion KTX2 (Basis Universal) des textures et des modèles.
#   assets/tex/*.webp     -> assets/tex/*.ktx2
#   assets/models/*.glb   -> assets/models/ktx2/*.glb
# Prérequis : toktx 4.4 (KTX-Software, dans le PATH), Python 3 + Pillow, Node 18+.
# Usage : cd tools && npm install && ./convert-ktx2.sh
set -e
cd "$(dirname "$0")"; TOOLS=$PWD; SITE=$(cd .. && pwd)
GT=$TOOLS/node_modules/.bin/gltf-transform
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
mkdir -p "$SITE/assets/models/ktx2"
topng() { python3 -I -c "import sys; from PIL import Image; im=Image.open(sys.argv[1]).convert('RGB'); s=int(sys.argv[3]); im=im.resize((s,s), Image.LANCZOS) if s else im; im.save(sys.argv[2])" "$1" "$2" "${3:-0}"; }
for f in "$SITE"/assets/tex/*.webp; do
  b=$(basename "$f" .webp); png=$TMP/$b.png; out=$SITE/assets/tex/$b.ktx2
  case $b in
    *_nor)  topng "$f" "$png" 512   # normales : UASTC (pas d'artefacts de blocs), 512 px suffit
            toktx --t2 --encode uastc --uastc_quality 2 --uastc_rdo_l 4 --zcmp 22 --genmipmap --assign_oetf linear --lower_left_maps_to_s0t0 "$out" "$png" ;;
    *_diff) topng "$f" "$png"       # couleur : ETC1S sRGB
            toktx --t2 --encode etc1s --clevel 4 --qlevel 200 --genmipmap --assign_oetf srgb --lower_left_maps_to_s0t0 "$out" "$png" ;;
    *)      topng "$f" "$png"       # rugosité / AO : ETC1S linéaire
            toktx --t2 --encode etc1s --clevel 4 --qlevel 160 --genmipmap --assign_oetf linear --lower_left_maps_to_s0t0 "$out" "$png" ;;
  esac
  echo "tex $b $(stat -c%s "$f") -> $(stat -c%s "$out")"
done
# proportion de triangles conservée pour les objets décoratifs les plus lourds (213 k triangles pour un bougeoir…)
simp_ratio() {
  case "$1" in
    wooden_candlestick|potted_plant_01) echo 0.05 ;; potted_plant_02) echo 0.08 ;; book_encyclopedia_set_01) echo 0.15 ;;
    vintage_radio_transceiver|brass_candleholders) echo 0.3 ;; Lantern_01) echo 0.35 ;; wine_bottles_01|security_camera_01) echo 0.4 ;;
    mantel_clock_01) echo 0.45 ;; wicker_basket_01|brass_vase_01) echo 0.5 ;; metal_jerrycan) echo 0.6 ;;
  esac
}
for f in "$SITE"/assets/models/*.glb; do
  b=$(basename "$f")
  node webp2png.mjs "$f" "$TMP/p_$b"   # gltf-transform n'encode pas les WebP : on les repasse en PNG
  $GT resize "$TMP/p_$b" "$TMP/r_$b" --pattern "*nor*" --width 512 --height 512 >/dev/null
  $GT uastc  "$TMP/r_$b" "$TMP/a_$b" --slots "normalTexture" --level 2 --rdo 4 --zstd 22 >/dev/null
  $GT etc1s  "$TMP/a_$b" "$TMP/b_$b" --slots "!normalTexture" --quality 180 >/dev/null
  # petits objets très détaillés : maillage simplifié (meshoptimizer, erreur max 0,4 %) - le GLB d'origine n'est pas touché
  r=$(simp_ratio "${b%.glb}")
  if [ -n "$r" ]; then $GT simplify "$TMP/b_$b" "$TMP/s_$b" --ratio "$r" --error 0.004 >/dev/null; mv "$TMP/s_$b" "$TMP/b_$b"; fi
  $GT meshopt "$TMP/b_$b" "$SITE/assets/models/ktx2/$b" >/dev/null
  echo "glb $b $(stat -c%s "$f") -> $(stat -c%s "$SITE/assets/models/ktx2/$b")"
done
