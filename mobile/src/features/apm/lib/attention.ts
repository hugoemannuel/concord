// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/attention.ts): mantenha os dois iguais.
// Os avisos de "O que arrumar primeiro", em português. Os limites que ligam cada
// aviso ficam no servidor (backend/internal/apmobs/limits.go). Puro.
import type { AttentionItem, AttentionKind } from '../api/apmTypes'
import { formatCount, formatDuration, formatPct } from './apmFormat'
import { screenName } from './apmNames'
import type { ApmView } from './apmUrl'

export interface AttentionText {
  title: string
  reason: string
  /** Onde ver o detalhe. */
  view: ApmView
  item: string
}

const times = (n: number): string =>
  `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} vezes`

const REASON: Record<AttentionKind, (i: AttentionItem) => { title: string; reason: string }> = {
  falhas: (i) => ({
    title: 'Está dando erro',
    reason: `${formatCount(i.count)} de ${formatCount(i.total)} pedidos falharam no servidor (${formatPct(i.pct)}).`
  }),
  piorou: (i) => ({
    title: 'Ficou mais lenta',
    reason: `Os pedidos mais lentos foram de ${formatDuration(i.previous_ms)} para ${formatDuration(i.ms)}${ratioText(i)}.`
  }),
  repeticao: (i) => ({
    title: 'Repete a mesma consulta',
    reason: `Em ${formatPct(i.pct)} dos pedidos, a mesma consulta roda várias vezes. São ${formatCount(i.count)} consultas e ${formatDuration(i.ms)} de banco por pedido.`
  }),
  consulta: (i) => ({
    title: 'Consulta pesada',
    reason: `Toma ${formatPct(i.pct)} do tempo de banco: rodou ${formatCount(i.count)} vezes, ${formatDuration(i.ms)} em média.`
  }),
  consumo: (i) => ({
    title: 'Ocupa boa parte do servidor',
    reason: `Sozinha, toma ${formatPct(i.pct)} do tempo de todas as rotas, em ${formatCount(i.total)} pedidos.`
  }),
  tela: (i) => ({
    title: 'Engasga na tela das pessoas',
    reason: `${formatPct(i.pct)} dos desenhos passaram de 16 ms; os mais lentos levam ${formatDuration(i.ms)}.`
  })
}

function ratioText({ ms, previous_ms: before }: AttentionItem): string {
  return before ? `: ${times(ms / before)} o tempo do período anterior` : ''
}

const TARGET: Record<AttentionKind, ApmView> = {
  falhas: 'rotas',
  piorou: 'rotas',
  repeticao: 'rotas',
  consumo: 'rotas',
  consulta: 'consultas',
  tela: 'telas'
}

export function attentionText(item: AttentionItem): AttentionText {
  const view = TARGET[item.kind]
  return { ...REASON[item.kind](item), view, item: idOf(item, view) }
}

function idOf(item: AttentionItem, view: ApmView): string {
  if (view === 'consultas') return item.query_id ?? ''
  return (view === 'telas' ? item.screen : item.route) ?? ''
}

/** De quem é o aviso: a rota, a consulta ou a tela. */
export function attentionSubject(item: AttentionItem): string {
  if (item.kind === 'tela') return screenName(item.screen ?? '')
  return (item.kind === 'consulta' ? item.query_name : item.route) ?? ''
}
