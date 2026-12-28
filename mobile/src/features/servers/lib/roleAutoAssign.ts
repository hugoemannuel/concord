// Adaptado do desktop (frontend/src/renderer/src/features/servers/lib/roleAutoAssign.ts). Mudou lá, mude aqui.
import { Perm, has, type Role } from './permissions'

/** Textos aprovados para a atribuição automática de cargos (issue #975). */
export const AUTO_ASSIGN_COPY = {
  label: 'Atribuir automaticamente a novos membros',
  description: 'Todo novo membro recebe este cargo ao entrar no servidor.',
  adminRoleReason:
    'Cargos com permissão de Administrador não podem ser atribuídos automaticamente.',
  adminOnlyReason: 'Apenas administradores podem configurar esta opção.',
  adminPermReason:
    'Desative a atribuição automática na aba Exibição para habilitar Administrador.'
} as const

export interface AutoAssignFieldState {
  visible: boolean
  disabled: boolean
  reason?: string
}

/** Estado visual e bloqueio do switch de atribuição automática na aba Exibição. */
export function autoAssignFieldState(opts: {
  role: Role
  draftPermissions: number
  canAdmin: boolean
  manageable: boolean
}): AutoAssignFieldState {
  const { role, draftPermissions, canAdmin, manageable } = opts
  const visible = !role.is_default && !role.is_system && !role.bot_id
  if (!visible) return { visible: false, disabled: true }
  if (!manageable) return { visible: true, disabled: true }
  if (has(draftPermissions, Perm.ADMINISTRATOR)) {
    return { visible: true, disabled: true, reason: AUTO_ASSIGN_COPY.adminRoleReason }
  }
  if (!canAdmin) {
    return { visible: true, disabled: true, reason: AUTO_ASSIGN_COPY.adminOnlyReason }
  }
  return { visible: true, disabled: false }
}

/** Motivo de bloqueio do switch Administrador quando a atribuição automática está ligada. */
export function adminPermBlockedReason(autoAssign: boolean): string | undefined {
  return autoAssign ? AUTO_ASSIGN_COPY.adminPermReason : undefined
}
