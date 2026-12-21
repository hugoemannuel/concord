import { readFileSync } from 'fs'
import { join } from 'path'
import { ALL_PERMISSIONS, computeBase, computeChannel, has, normalize, Perm, rolesOfMember, type Role } from './permissions'
import { gateRules } from './rulesGate'

// Os mesmos casos que o backend e o desktop rodam (backend/internal/permission/testdata/vectors.json).
interface VectorOverwrite {
  target_type: 'role' | 'member'
  target_id: string
  allow: string[]
  deny: string[]
}
interface ComputeCase {
  name: string
  owner_id: string
  user_id: string
  everyone: string[]
  roles: { id: string; position: number; permissions: string[] }[]
  member_roles: string[]
  /** Ainda não aceitou as regras do servidor (ADR 0119). */
  rules_pending?: boolean
  channel: { type: 'text' | 'voice'; overwrites: VectorOverwrite[] }
  expect_base: string[]
  expect_channel: string[]
}
interface Vectors {
  bits: Record<string, number>
  compute: ComputeCase[]
}

const vectors: Vectors = JSON.parse(
  readFileSync(join(__dirname, '../../../../../backend/internal/permission/testdata/vectors.json'), 'utf8')
)

const bits = (names: string[]): number =>
  names.reduce((sum, n) => {
    if (n === 'ALL') return (sum | ALL_PERMISSIONS) >>> 0
    const bit = vectors.bits[n]
    if (bit === undefined) throw new Error(`permissão desconhecida ${n}`)
    return (sum | bit) >>> 0
  }, 0)

describe('bits compartilhados com o backend', () => {
  it('têm os mesmos nomes e valores', () => {
    expect(Perm).toEqual(vectors.bits)
  })

  it('has reconhece o bit 31, com ou sem sinal', () => {
    const perms = (Perm.VIEW_CHANNEL | Perm.USE_EXTERNAL_EMOJIS) >>> 0
    expect(has(perms, Perm.USE_EXTERNAL_EMOJIS)).toBe(true)
    expect(has(perms | 0, Perm.USE_EXTERNAL_EMOJIS)).toBe(true)
    expect(has(Perm.VIEW_CHANNEL, Perm.USE_EXTERNAL_EMOJIS)).toBe(false)
  })

  it('normalize descarta bits desconhecidos e devolve sem sinal', () => {
    expect(normalize(-2147483648)).toBe(Perm.USE_EXTERNAL_EMOJIS)
    expect(normalize(2 ** 32 + Perm.VIEW_CHANNEL)).toBe(Perm.VIEW_CHANNEL)
  })
})

describe('cálculo no servidor e no canal (casos do backend)', () => {
  for (const tc of vectors.compute) {
    it(tc.name, () => {
      const roles: Role[] = tc.roles.map((r) => ({ id: r.id, position: r.position, permissions: bits(r.permissions), is_default: false }))
      const base = computeBase(tc.owner_id, tc.user_id, bits(tc.everyone), rolesOfMember(roles, tc.member_roles))
      const pending = !!tc.rules_pending
      expect(gateRules(base, base, pending)).toBe(bits(tc.expect_base))
      const overwrites = tc.channel.overwrites.map((o) => ({ target_type: o.target_type, target_id: o.target_id, allow: bits(o.allow), deny: bits(o.deny) }))
      const inChannel = computeChannel(base, tc.channel.type, overwrites, 'everyone', tc.user_id, tc.member_roles)
      expect(gateRules(base, inChannel, pending)).toBe(bits(tc.expect_channel))
    })
  }
})
