// Cópia das contas de frontend/src/renderer/src/features/servers/components/PermissionSwitches.tsx: mantenha iguais.
import { ALL_PERMISSIONS, Perm, add, has, remove } from './permissions'

export interface ItemState {
  allowed: boolean
  checked: boolean
  title?: string
}

export function computeItemState(
  bit: number,
  isCurrentAdmin: boolean,
  isAdminActive: boolean,
  currentValue: number,
  canToggle: (bit: number) => boolean,
  adminBlockedReason?: string
): ItemState {
  if (isCurrentAdmin) {
    if (adminBlockedReason) {
      return {
        allowed: false,
        checked: isAdminActive,
        title: adminBlockedReason
      }
    }
    const allowed = canToggle(bit)
    return {
      allowed,
      checked: isAdminActive,
      title: allowed ? undefined : 'Você não tem essa permissão para dar a outros.'
    }
  }

  const allowed = !isAdminActive && canToggle(bit)
  const checked = isAdminActive || has(currentValue, bit)
  const title = isAdminActive
    ? 'Desabilitado para edição pois Administrador está ativo.'
    : allowed
      ? undefined
      : 'Você não tem essa permissão para dar a outros.'

  return { allowed, checked, title }
}

export function nextPermissionsValue(
  value: number,
  bit: number,
  isCurrentAdmin: boolean,
  nextChecked: boolean
): number {
  if (isCurrentAdmin) {
    return nextChecked
      ? add(add(value, Perm.ADMINISTRATOR), ALL_PERMISSIONS)
      : remove(value, Perm.ADMINISTRATOR)
  }
  return nextChecked ? add(value, bit) : remove(value, bit)
}
