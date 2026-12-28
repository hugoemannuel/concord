import { describe, expect, it } from 'vitest'
import { Perm, type Role } from './permissions'
import {
  AUTO_ASSIGN_COPY,
  adminPermBlockedReason,
  autoAssignFieldState
} from './roleAutoAssign'

const baseRole: Role = {
  id: 'r1',
  server_id: 's1',
  name: 'Novato',
  color: null,
  position: 1,
  permissions: 0,
  hoist: false,
  is_default: false,
  mentionable: false,
  auto_assign: false
}

describe('autoAssignFieldState', () => {
  it('cargo comum editável por administrador fica visível e liberado', () => {
    expect(
      autoAssignFieldState({ role: baseRole, draftPermissions: 0, canAdmin: true, manageable: true })
    ).toEqual({ visible: true, disabled: false })
  })

  it('oculta em @everyone, Bots e cargos próprios de bot', () => {
    for (const role of [
      { ...baseRole, is_default: true },
      { ...baseRole, is_system: true },
      { ...baseRole, bot_id: 'bot-1' }
    ]) {
      expect(
        autoAssignFieldState({ role, draftPermissions: 0, canAdmin: true, manageable: true })
      ).toEqual({ visible: false, disabled: true })
    }
  })

  it('cargo acima da hierarquia fica desabilitado sem motivo duplicado', () => {
    expect(
      autoAssignFieldState({ role: baseRole, draftPermissions: 0, canAdmin: true, manageable: false })
    ).toEqual({ visible: true, disabled: true })
  })

  it('cargo com permissão Administrador bloqueia a opção com motivo claro', () => {
    expect(
      autoAssignFieldState({
        role: baseRole,
        draftPermissions: Perm.ADMINISTRATOR,
        canAdmin: true,
        manageable: true
      })
    ).toEqual({ visible: true, disabled: true, reason: AUTO_ASSIGN_COPY.adminRoleReason })
  })

  it('editor sem permissão de Administrador vê a opção desabilitada com motivo', () => {
    expect(
      autoAssignFieldState({ role: baseRole, draftPermissions: 0, canAdmin: false, manageable: true })
    ).toEqual({ visible: true, disabled: true, reason: AUTO_ASSIGN_COPY.adminOnlyReason })
  })
})

describe('adminPermBlockedReason', () => {
  it('devolve motivo quando atribuição automática está ligada', () => {
    expect(adminPermBlockedReason(true)).toBe(AUTO_ASSIGN_COPY.adminPermReason)
    expect(adminPermBlockedReason(false)).toBeUndefined()
  })
})
