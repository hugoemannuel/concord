# Imagem para compilar o helper para Windows a partir do Linux (scripts/build-win.sh).
# Versão e digest fixos: com `rust:1`, o Rust 1.101 entrou sozinho no instalador 0.8.31 (29/12/2026) e o overlay de jogo
# passou a sair logo ao abrir (código 0x40010004) em 9 de cada 10 chamadas no Windows. Subir só depois de testar o modo
# `overlay` numa máquina Windows.
FROM rust:1.100.1-bookworm@sha256:ee8a3230f0354f37138a93947f3e75893448215e160623e125340aa2da114b1d
RUN apt-get -qq update && apt-get -qq install -y gcc-mingw-w64-x86-64 >/dev/null && rustup target add x86_64-pc-windows-gnu
