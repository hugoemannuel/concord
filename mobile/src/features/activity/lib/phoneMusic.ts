import { oneLine } from './phoneGames'

// A música tocando neste celular (ADR 0164), a partir das sessões de mídia do Android. Puro.

/** O que um player tem agora (mobile/modules/phone-activity). */
export interface PlayerState {
  /** O pacote do player ("com.spotify.music"). */
  app: string
  title: string
  artist: string
  album: string
  playing: boolean
  /** Negativo = o player não informa. */
  positionMs: number
  /** Zero ou negativo = o player não informa. */
  durationMs: number
}

export interface PhoneTrack {
  /** Nome exibido ("Ouvindo Spotify"). */
  app: string
  title: string
  artist: string
  album: string
  durationMs: number
  /** Unix em ms de quando a faixa começou (agora - posição). */
  startedAt: number
  /** O player não diz em que ponto está: `startedAt` é só a hora em que a Salinha viu a faixa. */
  guessed?: true
}

/** O mesmo limite do servidor (listening.go). */
const MAX_TEXT = 128
/** Diferença de começo abaixo disso é deslize do relógio, não um pulo na faixa. */
export const SEEK_TOLERANCE_MS = 3_000

/**
 * Só estes viram "Ouvindo", com os nomes do desktop (frontend/src/shared/musicApps.ts). Quem também toca vídeo (o
 * VLC, o YouTube, o navegador) fica de fora: no celular não dá para separar a música do resto.
 */
export const PHONE_PLAYERS: Readonly<Record<string, string>> = {
  'com.spotify.music': 'Spotify',
  'com.google.android.apps.youtube.music': 'YouTube Music',
  'deezer.android.app': 'Deezer',
  'com.apple.android.music': 'Apple Music',
  'com.amazon.mp3': 'Amazon Music',
  'com.aspiro.tidal': 'TIDAL',
  'com.soundcloud.android': 'SoundCloud',
  'com.sec.android.app.music': 'Samsung Music'
}

/** A faixa que está tocando agora; pausada, sem título ou de outro app, null. */
export function playingTrack(states: readonly PlayerState[], now: number): PhoneTrack | null {
  const state = states.find((s) => s.playing && PHONE_PLAYERS[s.app] && oneLine(s.title, MAX_TEXT))
  if (!state) return null
  return {
    app: PHONE_PLAYERS[state.app],
    title: oneLine(state.title, MAX_TEXT),
    artist: oneLine(state.artist, MAX_TEXT),
    album: oneLine(state.album, MAX_TEXT),
    durationMs: Math.max(0, Math.round(state.durationMs)),
    startedAt: now - Math.max(0, Math.round(state.positionMs)),
    ...(state.positionMs < 0 ? { guessed: true as const } : {})
  }
}

function sameSong(a: PhoneTrack, b: PhoneTrack): boolean {
  return a.app === b.app && a.title === b.title && a.artist === b.artist && a.album === b.album && Math.abs(a.durationMs - b.durationMs) < 1000
}

/** O que muda para quem vê: outra faixa, ou a mesma em outro ponto (pulou, voltou da pausa). */
export function trackChanged(prev: PhoneTrack | null, next: PhoneTrack): boolean {
  if (!prev || !sameSong(prev, next)) return true
  // Sem a posição, cada leitura parece um recomeço: vale o começo que já se tinha.
  return !next.guessed && Math.abs(prev.startedAt - next.startedAt) > SEEK_TOLERANCE_MS
}
