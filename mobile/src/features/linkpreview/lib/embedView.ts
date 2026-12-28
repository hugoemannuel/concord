// Mesmas regras do desktop (frontend/.../features/linkpreview/lib/embedView.ts).

const HEX_COLOR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/

/** A cor da faixa do cartão (theme-color do site), ou null para a cor neutra. */
export function safeEmbedColor(color: string | null | undefined): string | null {
  return color && HEX_COLOR.test(color) ? color : null
}

const YOUTUBE_PLAYER = 'https://www.youtube-nocookie.com/embed/'

/** Player do vídeo, já tocando; null = id inválido. Nada é carregado do YouTube antes do toque. */
export function youtubeEmbedSrc(id: string | null | undefined): string | null {
  return id && YOUTUBE_ID.test(id) ? `${YOUTUBE_PLAYER}${id}?autoplay=1` : null
}

/** Só o player abre dentro da conversa; o resto (o logo, "assistir no YouTube") abre fora. */
export const isPlayerUrl = (url: string): boolean => url.startsWith(YOUTUBE_PLAYER) || url === 'about:blank'
