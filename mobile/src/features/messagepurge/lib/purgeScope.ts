// Cópia do desktop (frontend/src/renderer/src/features/messagepurge/lib/purgeScope.ts): mantenha os dois iguais.
// Alcance da limpeza das próprias mensagens e os textos com número
// (docs/superpowers/specs/2026-12-13-apagar-minhas-mensagens-design.md).

export type PurgeWhere = 'all' | 'dms' | 'dm' | 'server'
export type PurgeSince = '1h' | '24h' | '7d' | '30d' | 'all'

export interface PurgeScope {
  where: PurgeWhere
  targetId?: string
  since: PurgeSince
}

export const WHERE_OPTIONS: { id: PurgeWhere; label: string }[] = [
  { id: 'all', label: 'Tudo' },
  { id: 'dms', label: 'Todas as DMs' },
  { id: 'dm', label: 'Uma DM' },
  { id: 'server', label: 'Um servidor' }
]

export const SINCE_OPTIONS: { id: PurgeSince; label: string }[] = [
  { id: '1h', label: 'Última hora' },
  { id: '24h', label: '24 horas' },
  { id: '7d', label: '7 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'all', label: 'Desde sempre' }
]

export const needsTarget = (where: PurgeWhere): boolean => where === 'dm' || where === 'server'

export const isScopeComplete = (s: PurgeScope): boolean => !needsTarget(s.where) || Boolean(s.targetId)

export function scopeQuery(s: PurgeScope): string {
  const q = new URLSearchParams({ where: s.where })
  if (needsTarget(s.where) && s.targetId) q.set('target_id', s.targetId)
  q.set('since', s.since)
  return q.toString()
}

const num = (n: number): string => n.toLocaleString('pt-BR')

/** "4.500 mensagens" / "1 mensagem". */
export const countLabel = (n: number): string => `${num(n)} ${n === 1 ? 'mensagem' : 'mensagens'}`

/** O resto da frase da contagem, depois do número em destaque. */
export const countSentence = (n: number): string =>
  n === 1
    ? 'será apagada, com os anexos. Ela some para todo mundo e não dá para desfazer.'
    : 'serão apagadas, com os anexos. Elas somem para todo mundo e não dá para desfazer.'

export const confirmLabel = (n: number): string => `Apagar ${countLabel(n)}`

export const doneToast = (n: number): string => `Pronto, ${countLabel(n)} ${n === 1 ? 'apagada' : 'apagadas'}.`

/** "120 de 312"; sem o total (backend reiniciou), "faltam 192". */
export const progressText = (remaining: number, total?: number): string =>
  total === undefined ? `faltam ${num(remaining)}` : `${num(Math.max(0, total - remaining))} de ${num(total)}`
