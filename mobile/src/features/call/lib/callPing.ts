// O histórico do ping na folha "Conexão de voz" (cópia adaptada do desktop, call/lib/connectionStats). Puro.

export const PING_SAMPLE_MS = 2000
export const PING_HISTORY = 30

export interface PingSample {
  time: number
  ms: number | null
}

export const appendPing = (history: PingSample[], sample: PingSample): PingSample[] => [...history, sample].slice(-PING_HISTORY)

export function averagePing(history: PingSample[]): number | null {
  const values = history.flatMap((s) => (s.ms === null ? [] : [s.ms]))
  return values.length > 0 ? values.reduce((sum, ms) => sum + ms, 0) / values.length : null
}

/** "42 ms"; sem nenhuma leitura ainda, "Medindo…". */
export function pingText(ms: number | null, history: PingSample[]): string {
  if (history.length === 0) return 'Medindo…'
  return ms === null ? 'Sem dados' : `${Math.round(ms)} ms`
}
