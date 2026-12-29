// Conversa com o player oficial do YouTube por postMessage, sem carregar script de fora: no app
// instalado a página tem acesso ao computador, e código de terceiros não roda nela.

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/
export const YOUTUBE_ORIGIN = 'https://www.youtube-nocookie.com'

/** Estados que o player informa (os da API do YouTube). */
export const PLAYER = { unstarted: -1, ended: 0, playing: 1, paused: 2, buffering: 3, cued: 5 } as const

/** O player parado no ponto certo; quem dá o play é a sincronia (youtubeSync.ts). */
export function musicEmbedSrc(videoId: string, startSec: number): string | null {
  if (!YOUTUBE_ID.test(videoId)) return null
  const params = new URLSearchParams({ enablejsapi: '1', playsinline: '1', rel: '0' })
  if (startSec >= 1) params.set('start', String(Math.floor(startSec)))
  return `${YOUTUBE_ORIGIN}/embed/${videoId}?${params}`
}

const envelope = (message: Record<string, unknown>): string =>
  JSON.stringify({ id: 'maestro', channel: 'widget', ...message })

/** Pede ao player que passe a avisar o que acontece nele. */
export const listenMessage = (): string => envelope({ event: 'listening' })

export type PlayerCommand = 'playVideo' | 'pauseVideo' | 'seekTo' | 'setVolume' | 'mute' | 'unMute'

export const commandMessage = (func: PlayerCommand, ...args: unknown[]): string =>
  envelope({ event: 'command', func, args })

export interface PlayerNews {
  state?: number
  time?: number
  /** O navegador não deixou tocar sozinho: a pessoa precisa dar o play. */
  blocked?: boolean
}

/** O que a mensagem do player traz de novo; null se não é dele ou não interessa. */
export function readPlayerMessage(origin: string, data: unknown): PlayerNews | null {
  if (origin !== YOUTUBE_ORIGIN || typeof data !== 'string') return null
  let message: { event?: string; info?: { playerState?: unknown; currentTime?: unknown } | null }
  try {
    message = JSON.parse(data)
  } catch {
    return null
  }
  if (message?.event === 'onAutoplayBlocked') return { blocked: true }
  const info = message?.info
  if (!info || typeof info !== 'object') return null
  const news: PlayerNews = {}
  if (typeof info.playerState === 'number') news.state = info.playerState
  if (typeof info.currentTime === 'number') news.time = info.currentTime
  return Object.keys(news).length > 0 ? news : null
}
