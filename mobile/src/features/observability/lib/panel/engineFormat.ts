// Cópia do desktop (frontend/src/renderer/src/features/observability/lib/engine/engineFormat.ts): mantenha os dois iguais.
import type { EngineGap, EngineNote, EngineRow } from '../../api/engineReport'
import { msLabel } from './deviceFormat'
import { eventLabel, numberLabel, pctLabel } from './reportFormat'

// Aba "Motor da live": rótulos e o que cada linha mostra. Puro.

const DASH = '—'

const ENGINES: Record<string, string> = { nativo: 'Motor nativo', chromium: 'Chromium' }

export const engineLabel = (engine: string): string => ENGINES[engine] ?? engine

const frameMs = (ms: number | null): string => (ms === null ? DASH : `${numberLabel(ms)} ms`)

/** Uma casa: 0,4% de quadros perdidos não pode virar "0%". */
const finePct = (ratio: number | null): string =>
  ratio === null ? DASH : `${numberLabel(ratio * 100)}%`

/** "3 de 40 (8%)"; o Chromium não tem para onde cair. */
export function fallsLabel(row: EngineRow): string {
  if (row.engine !== 'nativo' || row.lives === 0) return DASH
  return `${row.falls} de ${row.lives} (${pctLabel(row.falls / row.lives)})`
}

/** A comparação lado a lado: uma linha por medida. */
export const COMPARISON: { label: string; value: (row: EngineRow) => string }[] = [
  { label: 'Lives', value: (r) => String(r.lives) },
  { label: 'Pessoas', value: (r) => String(r.people) },
  { label: 'Caíram para o Chromium', value: fallsLabel },
  { label: 'Fps entregue ÷ escolhido', value: (r) => pctLabel(r.fps_ratio) },
  { label: 'Tempo até começar (mediana)', value: (r) => msLabel(r.start_ms) },
  { label: 'Captura, por quadro', value: (r) => frameMs(r.capture_ms) },
  { label: 'Conversão, por quadro', value: (r) => frameMs(r.convert_ms) },
  { label: 'Codificador, por quadro', value: (r) => frameMs(r.codec_ms) },
  { label: 'Quadros perdidos na captura', value: (r) => finePct(r.drop_capture_ratio) },
  { label: 'Quadros perdidos no codificador', value: (r) => finePct(r.drop_encode_ratio) },
  { label: 'Banda enviada ÷ pedida', value: (r) => pctLabel(r.sent_ratio) }
]

/** Como foi o tempo das lives, do normal ao que pede ação. */
export const GAPS: { gap: EngineGap; label: string }[] = [
  { gap: 'ok', label: 'No fps escolhido' },
  { gap: 'parada', label: 'Tela parada' },
  { gap: 'fonte', label: 'Jogo ou vídeo com menos quadros' },
  { gap: 'captura', label: 'Captura' },
  { gap: 'encoder', label: 'Codificador' },
  { gap: 'rede', label: 'Rede' },
  { gap: 'outro', label: 'Outro motivo' }
]

/** Não são defeito: a live está como a pessoa pediu ou a tela não tem mais a dar. */
const FINE = new Set<EngineGap>(['ok', 'parada', 'fonte'])

/** "Rede 12%": o que mais tirou fps dessas lives; travessão se nada tirou. */
export function mainGap(row: EngineRow): string {
  const worst = GAPS.filter(({ gap }) => !FINE.has(gap))
    .map(({ gap, label }) => ({ label, share: row.gaps[gap] ?? 0 }))
    .sort((a, b) => b.share - a.share)[0]
  return worst.share > 0 ? `${worst.label} ${pctLabel(worst.share)}` : DASH
}

/** Os motivos que o app manda (liveEngineLog.ts). */
const REASONS: Record<string, string> = {
  encoder_failed: 'O codificador ou a placa falhou',
  capture_failed: 'A captura falhou',
  capture_denied: 'O Windows negou a captura',
  publish_failed: 'O vídeo não foi publicado',
  connect_failed: 'Não conectou à sala',
  disconnected: 'A conexão com a sala caiu',
  token: 'O servidor não deu o acesso',
  recusou: 'O motor não abriu',
  helper_failed: 'O motor fechou sozinho',
  helper_exit: 'O motor fechou sozinho',
  timeout: 'O motor não respondeu',
  'sem helper': 'O app veio sem o motor',
  'windows antigo': 'Windows antigo',
  'borda amarela': 'O Windows não tira a borda amarela',
  'helper não respondeu': 'O motor não respondeu',
  'consulta demorou': 'A placa demorou a responder',
  'falhou antes': 'O motor já tinha falhado antes',
  vp8: 'A pessoa escolheu VP8',
  desligado: 'A pessoa desligou o motor'
}

const reasonLabel = (reason: string): string => REASONS[reason] ?? (reason || DASH)

const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

/** O que houve, quando (ou em qual codificador) e por quê. */
export function noteCells({ type, what, reason }: EngineNote): [string, string, string] {
  const label = eventLabel(type)
  return type === 'motor_nao_usado'
    ? [label, DASH, reasonLabel(what)]
    : [label, capital(what) || DASH, reasonLabel(reason)]
}
