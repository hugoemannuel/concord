// Mesmas regras do desktop (frontend/.../features/linkpreview/lib/embedView.ts).

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

/** A cor da faixa do cartão (theme-color do site), ou null para a cor neutra. */
export function safeEmbedColor(color: string | null | undefined): string | null {
  return color && HEX_COLOR.test(color) ? color : null
}

/**
 * No celular o vídeo abre no app do YouTube (ou no navegador): nada é carregado do YouTube antes do toque, como o
 * player do desktop, que só aparece depois do clique.
 */
export function youtubeWatchUrl(id: string | null | undefined): string | null {
  if (!id || !YOUTUBE_ID.test(id)) return null
  return `https://www.youtube.com/watch?v=${id}`
}
