import { serverOutcomeText, type ServerOutcome } from '../../auth/lib/punishment'
import type { CaseEvent } from '../api/moderacao'
import { DEADLINES, DURATIONS, itemNames } from './rules'

export interface HistoryLine {
  text: string
  /** Texto escrito por alguém: a mensagem, a explicação ou o motivo. */
  quote?: string
  extra?: string[]
}

const label = (options: { value: number; label: string }[], value: unknown): string =>
  options.find((o) => o.value === value)?.label ?? String(value)

type Describe = (who: string, d: Record<string, unknown>) => HistoryLine

const text = (value: unknown): string | undefined => (typeof value === 'string' ? value : undefined)

const LINES: Record<string, Describe> = {
  aviso: (who, d) => ({ text: `${who} avisou a pessoa. Prazo: ${label(DEADLINES, d.days)}.`, quote: text(d.text) }),
  explicacao: (_, d) => ({
    text: d.late ? 'A pessoa se explicou depois do prazo.' : 'A pessoa se explicou.',
    quote: text(d.text)
  }),
  limpeza: (who, d) => ({ text: `${who} removeu do perfil: ${itemNames((d.items as string[]) ?? [])}.` }),
  suspensao: (who, d) => ({
    text: `${who} suspendeu a conta. Duração: ${label(DURATIONS, d.days).toLowerCase()}.`,
    quote: text(d.reason)
  }),
  banimento: (who, d) => ({
    text: `${who} baniu a conta.`,
    quote: text(d.reason),
    extra: ((d.servers as ServerOutcome[]) ?? []).map(
      (o) => serverOutcomeText(o) + (o.failed ? ' (a mudança falhou, confira o servidor)' : '')
    )
  }),
  reativacao: (who, d) => ({ text: d.expired ? 'O prazo acabou e a conta voltou.' : `${who} reativou a conta.` }),
  reabertura: (who) => ({ text: `${who} reabriu a denúncia.` })
}

/** Uma linha do histórico; ação que o app ainda não conhece aparece crua. */
export function historyLine(e: CaseEvent): HistoryLine {
  const describe = LINES[e.kind]
  return describe ? describe(e.actor_name ?? 'Alguém do time', e.detail ?? {}) : { text: e.kind }
}
