import { describe, expect, it } from 'vitest'
import { memberLookMap, serverMemberLook } from './memberLook'
import type { Role } from './permissions'

const role = (id: string, position: number, extra: Partial<Role> = {}): Role => ({
  id,
  server_id: 's1',
  name: id.toUpperCase(),
  color: null,
  position,
  permissions: 0,
  hoist: false,
  is_default: false,
  ...extra
})
const member = (id: string, ...roleIds: string[]): { user_id: string; role_ids: string[] } => ({
  user_id: id,
  role_ids: roleIds
})

const mod = role('mod', 4, { color: 0x00ff00 })
const vip = role('vip', 3, { color: 0xff00ff, icon_emoji: '\u{1F48E}' })
const artist = role('artista', 2, {
  color: 0x0000ff,
  color_style: 'gradient',
  color_secondary: 0xff0000,
  icon_url: '/api/role-icons/x'
})
const roles = [role('sem-cor', 5), mod, vip, artist, role('everyone', 0, { is_default: true })]
const members = [
  member('vipmod', 'vip', 'mod', 'sem-cor'),
  member('vipartista', 'artista', 'vip'),
  member('artista', 'artista'),
  member('ana'),
  member('sem-cor', 'sem-cor')
]

describe('memberLookMap', () => {
  const map = memberLookMap(members, roles)

  it('a cor é a do cargo mais alto com cor; o ícone, a do mais alto com ícone', () => {
    expect(map.get('vipmod')?.paint?.color).toBe('#00ff00')
    expect(map.get('vipmod')?.iconRole?.name).toBe('VIP')
    expect(map.get('vipartista')?.iconRole?.name).toBe('VIP')
    expect(map.get('artista')?.iconRole?.icon_url).toBe('/api/role-icons/x')
    expect(map.get('artista')?.paint?.vars).toBeDefined()
  })

  it('sem cargo com cor nem ícone, fica de fora', () => {
    expect(map.has('ana')).toBe(false)
    expect(map.has('sem-cor')).toBe(false)
    expect(map.has('desconhecido')).toBe(false)
  })

  it('calcula uma vez por par (membros, cargos) e refaz quando um dos dois muda', () => {
    expect(memberLookMap(members, roles)).toBe(map)
    expect(memberLookMap([...members], roles)).not.toBe(map)
    expect(memberLookMap(members, [...roles])).not.toBe(map)
  })

  it('cargos relidos do servidor, iguais: cor e ícone são os mesmos objetos (a linha não redesenha)', () => {
    const next = memberLookMap([...members], structuredClone(roles))
    expect(next.get('artista')?.paint).toBe(map.get('artista')?.paint)
    expect(next.get('vipmod')?.paint).toBe(map.get('vipmod')?.paint)
    expect(next.get('vipmod')?.iconRole).toBe(map.get('vipmod')?.iconRole)
  })

  it('com user_id repetido, vale o primeiro', () => {
    const repeated = memberLookMap([member('x', 'mod'), member('x')], roles)
    expect(repeated.get('x')?.paint?.color).toBe('#00ff00')
  })
})

describe('serverMemberLook', () => {
  const base = { serverId: 's1', currentServerId: 's1', userId: 'vipmod', members, roles }

  it('no servidor aberto, o que os cargos dão', () => {
    expect(serverMemberLook(base)?.paint?.color).toBe('#00ff00')
  })

  it('fora de servidor, noutro servidor ou sem pessoa: nada', () => {
    expect(serverMemberLook({ ...base, serverId: undefined })).toBeUndefined()
    expect(serverMemberLook({ ...base, serverId: 's2' })).toBeUndefined()
    expect(serverMemberLook({ ...base, userId: undefined })).toBeUndefined()
    expect(serverMemberLook({ ...base, userId: 'ana' })).toBeUndefined()
  })
})
