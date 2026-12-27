import { computeItemState, nextPermissionsValue } from './permissionSwitches'
import { ALL_PERMISSIONS, Perm, remove } from './permissions'

describe('permissionSwitches', () => {
  it('sem Administrador: liga conforme o valor e trava o que a pessoa não pode dar', () => {
    expect(computeItemState(Perm.VIEW_CHANNEL, false, false, Perm.VIEW_CHANNEL, () => true)).toEqual({ allowed: true, checked: true, title: undefined })
    expect(computeItemState(Perm.VIEW_CHANNEL, false, false, 0, () => false)).toEqual({ allowed: false, checked: false, title: 'Você não tem essa permissão para dar a outros.' })
  })

  it('com Administrador ligado: tudo marcado e travado', () => {
    expect(computeItemState(Perm.KICK_MEMBERS, false, true, Perm.ADMINISTRATOR, () => true)).toEqual({ allowed: false, checked: true, title: 'Desabilitado para edição pois Administrador está ativo.' })
    expect(computeItemState(Perm.ADMINISTRATOR, true, true, Perm.ADMINISTRATOR, () => false).title).toBe('Você não tem essa permissão para dar a outros.')
    expect(computeItemState(Perm.ADMINISTRATOR, true, false, 0, () => true)).toEqual({ allowed: true, checked: false, title: undefined })
  })

  it('nextPermissionsValue: liga e desliga o bit (inclusive bit 32); Administrador liga todas', () => {
    expect(nextPermissionsValue(0, Perm.SPEAK, false, true)).toBe(Perm.SPEAK)
    expect(nextPermissionsValue(Perm.SPEAK, Perm.SPEAK, false, false)).toBe(0)
    expect(nextPermissionsValue(0, Perm.LOCK_VOICE_CHANNEL, false, true)).toBe(Perm.LOCK_VOICE_CHANNEL)
    expect(nextPermissionsValue(Perm.LOCK_VOICE_CHANNEL, Perm.LOCK_VOICE_CHANNEL, false, false)).toBe(0)
    expect(nextPermissionsValue(0, Perm.ADMINISTRATOR, true, true)).toBe(ALL_PERMISSIONS)
    expect(nextPermissionsValue(ALL_PERMISSIONS, Perm.ADMINISTRATOR, true, false)).toBe(remove(ALL_PERMISSIONS, Perm.ADMINISTRATOR))
  })
})
