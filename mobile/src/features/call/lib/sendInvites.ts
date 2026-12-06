import type { InviteResult } from '../api/callInvites'
import { INVITE_COPY } from './callInviteCopy'
import { chunk } from './invitePeople'

const BATCH = 20

export interface InviteOutcome {
  results: InviteResult[]
  /** O aviso do topo: todos, alguns ou nenhum. */
  summary: string
}

/** Manda em lotes de 20; um lote que falha vira "failed" para cada pessoa dele (os outros seguem). */
export async function sendInBatches(ids: string[], send: (ids: string[]) => Promise<InviteResult[]>): Promise<InviteOutcome> {
  const results: InviteResult[] = []
  for (const batch of chunk(ids, BATCH)) {
    try {
      results.push(...(await send(batch)))
    } catch {
      results.push(...batch.map((user_id) => ({ user_id, status: 'failed' as const })))
    }
  }
  const ok = results.filter((r) => r.status === 'sent').length
  let summary: string = INVITE_COPY.sentNone
  if (ok === results.length && ok > 0) summary = INVITE_COPY.sentAll(ok)
  else if (ok > 0) summary = INVITE_COPY.sentSome(ok, results.length)
  return { results, summary }
}
