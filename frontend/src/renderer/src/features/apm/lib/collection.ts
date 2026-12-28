// Como anda a medição: o que dizer quando a tela está vazia ou parada. Puro.
import type { ApmRange, ApmSummary } from '../api/apmTypes'
import { formatSince, formatWhen } from './apmFormat'
import type { ApmView, ApmZoom } from './apmUrl'

/** O servidor grava de minuto em minuto; dois atrasados ainda é normal. */
const STOPPED_AFTER_MS = 4 * 60_000

export interface CollectionNote {
  text: string
  warn: boolean
}

/** Só no período que termina agora (`to` é o relógio do servidor, não o da pessoa). */
export function collectionNote({ zoomed, to, collection }: ApmSummary): CollectionNote {
  const last = collection.last_at
  if (!last) return { text: 'O servidor ainda não mediu nada', warn: false }
  const stopped = !zoomed && Date.parse(to) - Date.parse(last) > STOPPED_AFTER_MS
  if (stopped) return { text: `O servidor parou de medir ${formatSince(last, to)}`, warn: true }
  return { text: `Última medição ${formatSince(last, to)}`, warn: false }
}

/** Aviso honesto quando o período pega a medição de antes desta versão. */
export function oldDataNote({ from, collection }: ApmSummary): string | null {
  const { first_at: first, detailed_since: since } = collection
  if (
    !first ||
    !since ||
    Date.parse(first) >= Date.parse(since) ||
    Date.parse(from) >= Date.parse(since)
  )
    return null
  return `Antes de ${formatWhen(since)} a medição era mais simples: falhas do servidor aparecem como recusas, e a repetição de consultas pode estar exagerada.`
}

/** De onde vêm os números de cada visão, para o estado vazio. */
export const COLLECTION_HOW: Record<ApmView, { empty: string; how: string }> = {
  geral: {
    empty: 'Nenhum pedido medido neste período',
    how: 'O servidor soma os pedidos e grava um resumo a cada minuto. Depois de reiniciar, os primeiros números aparecem em cerca de um minuto.'
  },
  rotas: {
    empty: 'Nenhuma rota usada neste período',
    how: 'A cada minuto, o servidor grava as 30 rotas que mais falharam ou gastaram tempo. Os exemplos entram de 5 em 5 minutos.'
  },
  consultas: {
    empty: 'Nenhuma consulta medida neste período',
    how: 'De 5 em 5 minutos, o servidor grava as consultas que mais gastaram tempo. Num período curto, espere a próxima gravação.'
  },
  telas: {
    empty: 'Nenhuma tela medida neste período',
    how: 'Cada app aberto manda as medições dele de 2 em 2 minutos. Sem ninguém com o app aberto, não entra nada.'
  }
}

/** De quanto em quanto tempo a tela se atualiza; null num trecho escolhido (já passou). */
export function refreshEvery(range: ApmRange, zoom: ApmZoom | null): number | null {
  if (zoom) return null
  // Períodos longos mudam pouco e custam mais ao servidor.
  return ['3d', '7d', '14d'].includes(range) ? 5 * 60_000 : 60_000
}
