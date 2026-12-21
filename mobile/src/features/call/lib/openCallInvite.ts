import { ApiError } from '../../../shared/api/client'
import { refusalMessage } from './callErrors'
import { INVITE_COPY } from './callInviteCopy'

/** O que "Abrir" usa (injetado: o teste não sobe a call nem o roteador). */
export interface OpenInviteDeps {
  /** Já está numa chamada de DM (não dá para trocar sem a pessoa desligar). */
  inDmCall: () => boolean
  open: (callId: string) => Promise<unknown>
  /** A call acabou: o cartão vira "Convite inválido". */
  invalid: (callId: string) => void
  /** Entra no canal de voz pelo fluxo normal (sai da call atual, se houver) e abre a tela da chamada. */
  join: (invite: OpenableInvite) => Promise<void>
}

/** Erro com texto pronto para a pessoa (vira aviso na tela). */
export class InviteOpenError extends Error {}

export interface OpenableInvite {
  call_id: string
  channel_id: string
  server_id?: string | null
  channel_name?: string
}

/**
 * Abrir = avisar o servidor (que dá o passe de entrada, valendo até em sala trancada) e então entrar pelo fluxo
 * normal do canal de voz, que valida permissão e "ocupado". Call que acabou (404) só marca o cartão.
 */
export async function openInviteAndJoin(invite: OpenableInvite, deps: OpenInviteDeps): Promise<void> {
  if (deps.inDmCall()) throw new InviteOpenError(INVITE_COPY.alreadyInDmCall)
  try {
    await deps.open(invite.call_id)
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return deps.invalid(invite.call_id)
    const refusal = refusalMessage(err)
    throw refusal ? new InviteOpenError(refusal) : err
  }
  await deps.join(invite)
}
