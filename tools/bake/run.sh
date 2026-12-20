#!/usr/bin/env bash
# Précalcul complet de l'éclairage intérieur (voir README, « Éclairage précalculé »).
# Prérequis : Blender 4.2 officiel (avec OpenImageDenoise), oidnDenoise et toktx (KTX-Software 4.x) dans le PATH
# ou indiqués par BLENDER / OIDN / TOKTX, Node 18+ avec Playwright, Python 3 + numpy + Pillow.
# Le site doit être servi en local : python3 -m http.server 8000 (à la racine du dépôt).
set -euo pipefail
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-blender}
SAMPLES=${SAMPLES:-96}
node tools/bake/export.mjs
for SET in day eve; do "$BLENDER" -b -P tools/bake/bake.py -- --set "$SET" --samples "$SAMPLES" ${ROOMS:+--rooms "$ROOMS"} | grep -E '^[a-zA-Z].*(px|total|ciel|import)'; done
python3 tools/bake/post.py
