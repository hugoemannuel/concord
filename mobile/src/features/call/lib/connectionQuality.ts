// Qualidade da conexão de cada pessoa na chamada (o ConnectionQuality do LiveKit), como no desktop.

/** Valores do ConnectionQuality do LiveKit, mais 'unknown' (ainda sem medida). */
export type CallQuality = 'excellent' | 'good' | 'poor' | 'lost' | 'unknown'

export function asCallQuality(value: unknown): CallQuality {
  return value === 'excellent' || value === 'good' || value === 'poor' || value === 'lost' ? value : 'unknown'
}

/** Barrinhas acesas (de 3). */
export function qualityBars(quality: CallQuality): number {
  if (quality === 'excellent') return 3
  if (quality === 'good') return 2
  if (quality === 'poor') return 1
  return 0
}

export const isPoorQuality = (quality: CallQuality): boolean => quality === 'poor' || quality === 'lost'

/** O texto das barrinhas para o leitor de tela (e o aviso). `name` = null para mim. */
export function qualityLabel(quality: CallQuality, name: string | null): string {
  const self = name === null
  switch (quality) {
    case 'excellent':
      return self ? 'Sua conexão está excelente.' : `Conexão de ${name}: excelente.`
    case 'good':
      return self ? 'Sua conexão está boa.' : `Conexão de ${name}: boa.`
    case 'poor':
      return self ? 'Sua conexão está ruim: sua voz pode falhar ou chegar atrasada para os outros.' : `A conexão de ${name} está ruim: a voz pode falhar ou chegar atrasada.`
    case 'lost':
      return self ? 'Sua conexão caiu — tentando recuperar.' : `${name} perdeu a conexão — tentando recuperar.`
    default:
      return 'Medindo a conexão…'
  }
}

/** "mm:ss" ou "h:mm:ss" (o mesmo formato do desktop). */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds))
  const h = Math.floor(total / 3600)
  const mmss = `${String(Math.floor((total % 3600) / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
  return h > 0 ? `${h}:${mmss}` : mmss
}
