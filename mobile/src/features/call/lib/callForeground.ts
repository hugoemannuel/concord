import type { CallPhase } from './callTypes'

/** O que a chamada usa com o app em segundo plano: o Android só libera o que o serviço declara. */
export type ServiceUse = 'microphone' | 'camera' | 'playback'

export interface ServiceInfo {
  title: string
  uses: ServiceUse[]
}

/** O serviço em primeiro plano do Android (ADR 0030). Porta: só `notifeeForeground.ts` fala com o notifee. */
export interface ForegroundPort {
  /** Liga o serviço ou, já ligado, troca o que ele declara. */
  start(info: ServiceInfo): Promise<void>
  stop(): Promise<void>
}

export interface ForegroundCall {
  phase: CallPhase
  name: string
  micDenied?: boolean
  cameraOn?: boolean
}

// Fases em que a chamada precisa continuar viva com o app em segundo plano (tocando para mim ainda não conta).
const KEEP_ALIVE: CallPhase[] = ['outgoing', 'connecting', 'active', 'reconnecting']

/** Sem a permissão do microfone o serviço não pode ser do tipo microfone (o Android 14 derruba o app): sobe só para ouvir. */
function usesOf({ micDenied = false, cameraOn = false }: ForegroundCall): ServiceUse[] {
  const uses: ServiceUse[] = [micDenied ? 'playback' : 'microphone']
  return cameraOn ? [...uses, 'camera'] : uses
}

/**
 * Liga o serviço ao entrar na chamada e desliga ao sair. Sem ele o Android pausa o JavaScript e corta o
 * microfone em segundo plano, e a chamada cai uns 30 s depois de ir para outra tela.
 */
export function createCallForeground(port: ForegroundPort) {
  /** O que o serviço está mostrando e declarando; null = desligado. */
  let running: string | null = null
  return {
    sync(call: ForegroundCall): void {
      const info: ServiceInfo | null = KEEP_ALIVE.includes(call.phase) ? { title: call.name, uses: usesOf(call) } : null
      const next = info && JSON.stringify(info)
      if (next === running) return
      running = next
      const done = info ? port.start(info) : port.stop()
      done.catch((err: unknown) => console.warn('[call] serviço em primeiro plano:', err))
    }
  }
}
