// Batimento do WebSocket (porte de frontend/src/renderer/src/shared/lib/wsHeartbeat.ts, docs/adr/0037). Trocar de
// Wi-Fi para 4G deixa a conexão meio aberta: sem erro nem onclose, o app acha que está conectado enquanto o servidor
// já o deu como offline. O app manda {"type":"ping"} a cada tanto; se nada voltar no prazo, fecha e reconecta.

/** Intervalo entre pings. */
export const HEARTBEAT_EVERY_MS = 25_000
/** Prazo para o servidor responder (o pong ou qualquer outro evento). */
export const PONG_TIMEOUT_MS = 10_000
/** Prazo quando há motivo para desconfiar (a rede trocou, o app voltou para a frente). */
export const PROBE_TIMEOUT_MS = 5_000

interface HeartbeatPort {
  ping: () => void
  /** Nada voltou no prazo: a conexão está morta. */
  onDead: () => void
}

export interface Heartbeat {
  /** Conexão aberta: manda o primeiro ping e segue de tempos em tempos. */
  start: () => void
  stop: () => void
  /** Chegou qualquer coisa do servidor; `pong`: era a resposta do ping. */
  noteAlive: (pong: boolean) => void
  /** Confere agora, com prazo curto. */
  probe: () => void
}

export function createHeartbeat({ ping, onDead }: HeartbeatPort): Heartbeat {
  let beatTimer: ReturnType<typeof setInterval> | null = null
  let deadline: ReturnType<typeof setTimeout> | null = null
  /** O servidor já respondeu um pong nesta conexão: sem isso (servidor antigo) o silêncio não prova nada. */
  let pongSeen = false

  const clearDeadline = (): void => {
    if (deadline) clearTimeout(deadline)
    deadline = null
  }
  const stop = (): void => {
    if (beatTimer) clearInterval(beatTimer)
    beatTimer = null
    clearDeadline()
  }
  const beat = (timeout: number): void => {
    ping()
    clearDeadline()
    deadline = setTimeout(() => {
      deadline = null
      if (!pongSeen) return
      stop()
      onDead()
    }, timeout)
  }

  return {
    start: () => {
      stop()
      pongSeen = false
      beatTimer = setInterval(() => beat(PONG_TIMEOUT_MS), HEARTBEAT_EVERY_MS)
      beat(PONG_TIMEOUT_MS)
    },
    stop,
    noteAlive: (pong) => {
      if (pong) pongSeen = true
      clearDeadline()
    },
    probe: () => {
      if (beatTimer) beat(PROBE_TIMEOUT_MS)
    }
  }
}
