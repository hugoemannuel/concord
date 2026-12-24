// Cópia do desktop (frontend/src/renderer/src/features/invitelinks/lib/inviteActions.ts): mantenha os dois iguais.
// Os pedidos das telas de convite: viram resultado ou null com o aviso já mostrado,
// para os hooks só cuidarem do estado.

import { showToast } from '../../../shared/store/toastStore'
import { commonMessage, statusOf } from '../../auth/lib/loginError'
import { permissionError } from '../../servers/lib/permissions'
import {
  checkInviteName,
  clearInviteName,
  createInviteLink,
  deleteInviteLink,
  setInviteName,
  type InviteLink,
  type InviteLinkOptions,
  type InviteName,
  type InviteNameCheck
} from '../api/inviteLinks'

const MESSAGES: Record<string, string> = {
  invite_name_invalid: 'Use de 3 a 25 letras, números ou hífen.',
  invite_name_reserved: 'Esse nome é reservado. Escolha outro.',
  invite_name_taken: 'Alguém acabou de pegar esse nome. Escolha outro.',
  invite_name_limit: 'Este servidor já trocou o link vezes demais hoje. Tente amanhã.',
  invite_links_limit: 'O servidor já tem 50 convites ativos. Revogue algum para criar outro.',
  invite_link_not_found: 'Esse convite não existe mais.'
}

/** A mensagem de um erro das rotas de convite, pelo código que o servidor manda. */
export function inviteActionMessage(err: unknown, fallback: string): string {
  const code = String((err as { code?: unknown } | null)?.code ?? '')
  return MESSAGES[code] ?? (permissionError(code, '') || (commonMessage(statusOf(err)) ?? fallback))
}

/** Roda o pedido; se falha, avisa e devolve null. */
async function attempt<T>(run: () => Promise<T>, fallback: string): Promise<T | null> {
  try {
    return await run()
  } catch (err) {
    showToast(inviteActionMessage(err, fallback), 'error')
    return null
  }
}

/** Pergunta se o nome está livre; 'failed' = não deu para saber (sem aviso: é a cada letra). */
export async function askName(serverId: string, name: string): Promise<InviteNameCheck | 'failed'> {
  try {
    return await checkInviteName(serverId, name)
  } catch {
    return 'failed'
  }
}

export async function saveName(serverId: string, name: string): Promise<InviteName | null> {
  const saved = await attempt(() => setInviteName(serverId, name), 'Não foi possível salvar o link próprio.')
  if (saved) showToast('Link próprio salvo.')
  return saved
}

export async function removeName(serverId: string): Promise<InviteName | null> {
  const saved = await attempt(() => clearInviteName(serverId), 'Não foi possível tirar o link próprio.')
  if (saved) showToast('O servidor não tem mais link próprio.')
  return saved
}

export function newLink(serverId: string, options: InviteLinkOptions): Promise<InviteLink | null> {
  return attempt(() => createInviteLink(serverId, options), 'Não foi possível criar o link.')
}

/** Revoga; true também se ele já não existia (some da lista do mesmo jeito). */
export async function revokeLink(serverId: string, linkId: string): Promise<boolean> {
  try {
    await deleteInviteLink(serverId, linkId)
    showToast('Convite revogado. O link não funciona mais.')
    return true
  } catch (err) {
    showToast(inviteActionMessage(err, 'Não foi possível revogar o convite.'), 'error')
    return statusOf(err) === 404
  }
}
