// Apertar para falar no celular: um botão na tela no lugar da tecla do desktop (ADR 0110). Puro.

/** voice = microfone aberto (padrão); push = só enquanto o dedo segura o botão. */
export type InputMode = 'voice' | 'push'

export interface PushToTalkPrefs {
  mode: InputMode
  /** Quanto o microfone segue aberto depois de soltar, em ms. */
  releaseMs: number
}

/** As opções de "Atraso ao soltar" (no desktop é uma barra de 0 a 2000). */
export const RELEASE_OPTIONS = [0, 200, 500, 1000] as const

export const PUSH_TO_TALK_DEFAULTS: PushToTalkPrefs = { mode: 'voice', releaseMs: 200 }

/** Valor salvo -> preferências válidas. */
export function normalizePushToTalk(raw: unknown): PushToTalkPrefs {
  const saved = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const releaseMs = RELEASE_OPTIONS.find((ms) => ms === saved.releaseMs) ?? PUSH_TO_TALK_DEFAULTS.releaseMs
  return { mode: saved.mode === 'push' ? 'push' : 'voice', releaseMs }
}
