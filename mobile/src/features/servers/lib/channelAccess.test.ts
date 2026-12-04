import { channelPermsOf } from './channelAccess'
import { Perm } from './permissions'

const everyone = { id: 'e', position: 0, permissions: Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES | Perm.ADD_REACTIONS, is_default: true }
const mod = { id: 'mod', position: 2, permissions: Perm.MANAGE_MESSAGES, is_default: false }
const channel = { id: 'c1', type: 'text' as const, overwrites: [] }

describe('channelPermsOf', () => {
  it('soma o @everyone com os meus cargos', () => {
    const perms = channelPermsOf({ ownerId: 'dono', meId: 'ana', myRoleIds: ['mod'], roles: [everyone, mod], channel })
    expect(perms & Perm.MANAGE_MESSAGES).toBeTruthy()
    expect(perms & Perm.ADD_REACTIONS).toBeTruthy()
  })

  it('sobrescrita do canal tira a reação do @everyone', () => {
    const overwrites = [{ target_type: 'role' as const, target_id: 'e', allow: 0, deny: Perm.ADD_REACTIONS }]
    const perms = channelPermsOf({ ownerId: 'dono', meId: 'ana', myRoleIds: [], roles: [everyone], channel: { ...channel, overwrites } })
    expect(perms & Perm.ADD_REACTIONS).toBe(0)
    expect(perms & Perm.SEND_MESSAGES).toBeTruthy()
  })

  it('o dono pode tudo', () => {
    const perms = channelPermsOf({ ownerId: 'ana', meId: 'ana', myRoleIds: [], roles: [everyone], channel })
    expect(perms & Perm.MANAGE_MESSAGES).toBeTruthy()
  })

  it('sem conta ou sem canal: nada', () => {
    expect(channelPermsOf({ ownerId: 'dono', meId: undefined, myRoleIds: [], roles: [everyone], channel })).toBe(0)
    expect(channelPermsOf({ ownerId: 'dono', meId: 'ana', myRoleIds: [], roles: [everyone], channel: undefined })).toBe(0)
  })
})
