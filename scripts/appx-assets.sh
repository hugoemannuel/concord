#!/usr/bin/env bash
# Gera os ícones e tiles do pacote da Microsoft Store (frontend/build/appx/) a
# partir de frontend/build/icon.png. Rode de novo quando o ícone mudar e
# commite os PNGs (o workflow da loja não gera nada: só empacota).
#
#   scripts/appx-assets.sh
#
# Precisa do ImageMagick 7 (`magick`). A cor de fundo dos tiles é a mesma do
# appx.backgroundColor em frontend/electron-builder.store.cjs.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/frontend/build/icon.png"
OUT="$ROOT/frontend/build/appx"
BG="${APPX_BACKGROUND:-#3a18a6}"
mkdir -p "$OUT"

# Ícone sozinho, fundo transparente (lista do Iniciar, barra de tarefas, loja).
icon() { magick "$SRC" -filter Lanczos -resize "$2x$2" -strip "PNG32:$OUT/$1"; }
# Tile: fundo da cor do app com o ícone no meio (ocupando $4 px).
tile() {
  magick -size "$2x$3" "xc:$BG" \( "$SRC" -filter Lanczos -resize "$4x$4" \) \
    -gravity center -composite -strip "PNG32:$OUT/$1"
}

icon StoreLogo.png 50
icon Square44x44Logo.png 44
tile SmallTile.png 71 71 48
tile Square150x150Logo.png 150 150 96
tile Wide310x150Logo.png 310 150 96
tile LargeTile.png 310 310 200
tile SplashScreen.png 620 300 200

ls -l "$OUT"
