// Cópia das contas de frontend/src/renderer/src/features/servers/components/PermissionSwitches.tsx: mantenha iguais.
import { ALL_PERMISSIONS, Perm } from './permissions'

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
  canToggle: (bit: number) => boolean
): ItemState {
  if (isCurrentAdmin) {
    const allowed = canToggle(bit)
    return {
      allowed,
      checked: isAdminActive,
      title: allowed ? undefined : 'Você não tem essa permissão para dar a outros.'
    }
  }

  const allowed = !isAdminActive && canToggle(bit)
  const checked = isAdminActive || (currentValue & bit) !== 0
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
    const next = nextChecked ? value | Perm.ADMINISTRATOR | ALL_PERMISSIONS : value & ~Perm.ADMINISTRATOR
    return next >>> 0
  }
  return (nextChecked ? value | bit : value & ~bit) >>> 0
}
