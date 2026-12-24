import { describe, expect, it } from 'vitest'
import { ALL_PERMISSIONS, Perm } from '../../servers/lib/permissions'
import {
  BOT_PRESETS,
  DEFAULT_BOT_PERMISSIONS,
  grantable,
  missingFrom,
  permissionLines,
  permissionSummary,
  presetOf,
  togglePermission
} from './botPermissions'

const TALK = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES

describe('o que o bot poderá fazer', () => {
  it('uma frase por permissão, com as delicadas marcadas', () => {
    const lines = permissionLines(TALK | Perm.BAN_MEMBERS)
    expect(lines.map((l) => l.name)).toEqual(['VIEW_CHANNEL', 'BAN_MEMBERS', 'SEND_MESSAGES'])
    expect(lines.filter((l) => l.strong).map((l) => l.name)).toEqual(['BAN_MEMBERS'])
    for (const l of lines) expect(l.label && l.description).toBeTruthy()
  })

  it('Administrador resume tudo numa linha só', () => {
    expect(permissionLines(ALL_PERMISSIONS).map((l) => l.name)).toEqual(['ADMINISTRATOR'])
  })

  it('a última permissão (bit 31) também aparece', () => {
    expect(permissionLines(Perm.USE_EXTERNAL_EMOJIS)).toHaveLength(1)
  })
})

describe('o que quem instala pode dar', () => {
  it('só as que a própria pessoa tem', () => {
    expect(grantable(Perm.MANAGE_SERVER | TALK, TALK | Perm.BAN_MEMBERS)).toBe(TALK)
    expect(grantable(Perm.MANAGE_SERVER, Perm.ADMINISTRATOR)).toBe(0)
    expect(missingFrom(Perm.MANAGE_SERVER | TALK, TALK | Perm.BAN_MEMBERS).map((l) => l.name)).toEqual(['BAN_MEMBERS'])
  })

  it('quem é administrador dá qualquer uma, sem sinal negativo', () => {
    expect(grantable(Perm.ADMINISTRATOR, ALL_PERMISSIONS)).toBe(ALL_PERMISSIONS)
    expect(missingFrom(ALL_PERMISSIONS, ALL_PERMISSIONS)).toEqual([])
  })

  it('liga e desliga uma', () => {
    expect(togglePermission(TALK, Perm.USE_EXTERNAL_EMOJIS)).toBeGreaterThan(0)
    expect(togglePermission(TALK, Perm.SEND_MESSAGES)).toBe(Perm.VIEW_CHANNEL)
  })
})

describe('conjuntos prontos', () => {
  it('o padrão é "Conversar", o mesmo do servidor', () => {
    expect(presetOf(DEFAULT_BOT_PERMISSIONS)?.id).toBe('conversar')
    expect(presetOf(Perm.BAN_MEMBERS)).toBeNull()
  })

  it('nenhum pede Administrador', () => {
    for (const p of BOT_PRESETS) expect(p.permissions & Perm.ADMINISTRATOR).toBe(0)
  })
})

describe('resumo numa linha', () => {
  it('mostra as primeiras e conta o resto', () => {
    expect(permissionSummary(0)).toBe('Nenhuma permissão')
    expect(permissionSummary(TALK)).toBe('Ver canais, Enviar mensagens')
    expect(permissionSummary(DEFAULT_BOT_PERMISSIONS)).toMatch(/ e mais \d+$/)
    expect(permissionSummary(Perm.ADMINISTRATOR)).toBe('Administrador (pode tudo)')
  })
})
