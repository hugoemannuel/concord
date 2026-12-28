import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import {
  cleanAdminServer,
  deleteAdminServer,
  reactivateServer,
  renameAdminServer,
  revokeAdminServerInvites,
  suspendServer,
  transferAdminServerOwner,
  type ActionResult,
  type ServerCleanItem,
  type ServerDetail,
  type ServerRow
} from '../api/admin'
import {
  cleanServerPayload,
  cleanServerRowPatch,
  deleteServerPayload,
  performServerAction,
  renameServerPayload,
  revokeInvitesPayload,
  suspendServerPayload,
  transferOwnerPayload,
  transferOwnerRowPatch,
  type ServerActionKind
} from '../lib/serverActions'
import type { EditOutcome } from '../lib/userModeration'

const SKIPPED: EditOutcome = { ok: false, changed: false, error: null }

export interface ServerActionRunner {
  pending: ServerActionKind | null
  suspend: (reason: string) => Promise<EditOutcome>
  reactivate: () => Promise<EditOutcome>
  rename: (name: string, reason: string) => Promise<EditOutcome>
  clean: (items: ServerCleanItem[], reason: string) => Promise<EditOutcome>
  transferOwner: (newOwnerId: string, reason: string) => Promise<EditOutcome>
  revokeInvites: (reason: string) => Promise<EditOutcome>
  remove: (confirmation: string, reason: string) => Promise<EditOutcome>
}

/**
 * Executa as 7 ações de moderação de servidor com estado `pending`, toast e
 * callbacks para atualizar a linha/recarregar o detalhe ou remover da lista ao apagar.
 */
export function useServerAction(
  server: ServerDetail,
  onPatched: (patch: Partial<ServerRow>) => void,
  onDeleted: () => void
): ServerActionRunner {
  const [pending, setPending] = useState<ServerActionKind | null>(null)

  const exec = async (
    kind: ServerActionKind,
    send: () => Promise<ActionResult>,
    afterOk: (changed: boolean) => void
  ): Promise<EditOutcome> => {
    if (pending !== null) return SKIPPED
    setPending(kind)
    const outcome = await performServerAction(kind, send, showToast)
    setPending(null)
    if (outcome.ok) afterOk(outcome.changed)
    return outcome
  }

  const patchAfter =
    (rowPatch: Partial<ServerRow>) =>
    (changed: boolean): void =>
      onPatched(changed ? rowPatch : {})

  return {
    pending,
    suspend: (reason) => {
      const body = suspendServerPayload(reason)
      return exec(
        'suspender',
        () => suspendServer(server.id, body),
        patchAfter({ suspended_at: new Date().toISOString() })
      )
    },
    reactivate: () =>
      exec('reativar', () => reactivateServer(server.id), patchAfter({ suspended_at: null })),
    rename: (name, reason) => {
      const body = renameServerPayload(name, reason)
      return exec('renomear', () => renameAdminServer(server.id, body), patchAfter({ name: body.nome }))
    },
    clean: (items, reason) => {
      const body = cleanServerPayload(items, reason)
      return exec(
        'limpar',
        () => cleanAdminServer(server.id, body),
        patchAfter(cleanServerRowPatch(body.itens))
      )
    },
    transferOwner: (newOwnerId, reason) => {
      const body = transferOwnerPayload(newOwnerId, reason)
      const candidate = (server.members_list ?? []).find((m) => m.id === body.novo_dono_id)
      return exec(
        'transferir-posse',
        () => transferAdminServerOwner(server.id, body),
        patchAfter(transferOwnerRowPatch(candidate))
      )
    },
    revokeInvites: (reason) => {
      const body = revokeInvitesPayload(reason)
      return exec('revogar-convites', () => revokeAdminServerInvites(server.id, body), patchAfter({}))
    },
    remove: (confirmation, reason) => {
      const body = deleteServerPayload(confirmation, reason)
      return exec('apagar', () => deleteAdminServer(server.id, body), () => onDeleted())
    }
  }
}
