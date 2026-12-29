import { fromLocalInput } from '../../events/lib/eventTime'
import { createAdminXpEvent, updateAdminXpEvent } from '../api/xpEventsAdmin'
import type { XpEventDraft } from './xpEventsAdmin'

/** Grava o rascunho já conferido (`id` null = evento novo) e devolve o que dizer. Falha estoura para a folha. */
export async function saveXpEvent(draft: XpEventDraft, id: number | null): Promise<string> {
  const { kind, minutes } = draft
  const startsAt = draft.mode === 'schedule' ? (fromLocalInput(draft.startsAt) ?? undefined) : undefined
  if (id !== null && startsAt) {
    await updateAdminXpEvent(id, { kind, starts_at: startsAt, minutes })
    return 'Evento atualizado.'
  }
  await createAdminXpEvent({ kind, starts_at: startsAt, minutes })
  return startsAt ? 'Evento agendado.' : 'Evento disparado.'
}
