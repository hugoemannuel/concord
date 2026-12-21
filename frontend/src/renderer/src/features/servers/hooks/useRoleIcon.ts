import { useState } from 'react'
import { showToast } from '../../../shared/store/toastStore'
import { removeRoleIcon, setRoleEmoji, uploadRoleIcon } from '../api/roleIcon'
import { actionErrorMessage } from '../lib/permissionErrors'
import type { Role } from '../lib/permissions'
import { useServerStore } from '../store/serverStore'

export interface RoleIconActions {
  busy: boolean
  setImage: (file: Blob) => Promise<void>
  setEmoji: (emoji: string) => Promise<void>
  remove: () => Promise<void>
}

/** Troca o ícone de um cargo. Vale na hora, sem passar pelo "Salvar alterações". */
export function useRoleIcon(serverId: string, roleId: string): RoleIconActions {
  const [busy, setBusy] = useState(false)
  const run = async (action: Promise<Role>, fallback: string): Promise<void> => {
    setBusy(true)
    try {
      useServerStore.getState().upsertLocalRole(serverId, await action)
    } catch (err) {
      showToast.error(actionErrorMessage(err, fallback))
    } finally {
      setBusy(false)
    }
  }
  const failed = 'Não foi possível trocar o ícone.'
  return {
    busy,
    setImage: (file) => run(uploadRoleIcon(serverId, roleId, file), failed),
    setEmoji: (emoji) => run(setRoleEmoji(serverId, roleId, emoji), failed),
    remove: () => run(removeRoleIcon(serverId, roleId), 'Não foi possível tirar o ícone.')
  }
}
