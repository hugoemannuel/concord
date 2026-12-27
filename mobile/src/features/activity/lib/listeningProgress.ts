// Barra de tempo da música e a linha curta da atividade (paridade com frontend/.../activity/lib: listeningActivity e presenceActivity).
import type { ListeningActivity, UserActivity } from './friendActivity'

export interface TrackProgress {
  /** "1:23" */
  elapsed: string
  /** "3:45"; null sem duração. */
  total: string | null
  /** 0..1 para a barra; null sem duração. */
  ratio: number | null
}

const pad = (n: number): string => String(n).padStart(2, '0')

/** "3:45" ou, de uma hora para cima, "1:02:05". */
function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${minutes}:${pad(seconds)}`
}

/** "1:23 ━━━━──── 3:45": quanto já tocou, sem passar do fim. */
export function trackProgress(startedAt: number, durationMs: number | undefined, now: number): TrackProgress {
  const played = Math.max(0, now - startedAt)
  if (!durationMs) return { elapsed: formatDuration(played), total: null, ratio: null }
  const elapsed = Math.min(played, durationMs)
  return { elapsed: formatDuration(elapsed), total: formatDuration(durationMs), ratio: elapsed / durationMs }
}

/** "Ouvindo Águas de Março" (ou "Ouvindo Spotify" no modo discreto). */
export function listeningLabel(listening: ListeningActivity): string {
  return `Ouvindo ${listening.details_hidden ? listening.app : listening.title}`
}

/** Tudo de uma vez, para o leitor de tela: "Ouvindo Águas de Março, de Elis Regina (Spotify)". */
export function listeningSummary(listening: ListeningActivity): string {
  if (listening.details_hidden) return listeningLabel(listening)
  const by = listening.artist ? `, de ${listening.artist}` : ''
  return `Ouvindo ${listening.title}${by} (${listening.app})`
}

export interface ActivityLineText {
  kind: 'game' | 'app' | 'listening'
  text: string
  spoken: string
}

/** A linha embaixo do nome nas listas: o jogo/app, senão a música; sem nenhum, nada. */
export function activityLine(activity: UserActivity | undefined): ActivityLineText | null {
  if (activity?.game) {
    const isApp = activity.game.kind === 'app'
    return {
      kind: isApp ? 'app' : 'game',
      text: activity.game.name,
      spoken: `${isApp ? 'Usando' : 'Jogando'} ${activity.game.name}`
    }
  }
  if (activity?.listening) return { kind: 'listening', text: listeningLabel(activity.listening), spoken: listeningSummary(activity.listening) }
  return null
}
