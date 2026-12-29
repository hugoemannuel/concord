import type { Channel } from '../api/channels'
import { channelMenuItems, hasChannelMenu, type ChannelMenuContext } from './channelMenu'

const context = (over: Partial<ChannelMenuContext> = {}, channel: Partial<Channel> = {}): ChannelMenuContext => ({
  channel: { type: 'text', ...channel },
  isPrimary: false,
  canManageChannels: false,
  canManageServer: false,
  canManageRolesHere: false,
  canInvite: false,
  ...over
})
const everything = { canManageChannels: true, canManageServer: true, canManageRolesHere: true, canInvite: true }

describe('channelMenuItems', () => {
  it('membro comum: convidar e, no canal de texto e no fórum, as notificações', () => {
    expect(channelMenuItems(context({ canInvite: true }))).toEqual(['invite', 'notifications'])
    expect(channelMenuItems(context({ canInvite: true }, { type: 'forum' }))).toEqual(['invite', 'notifications'])
    expect(channelMenuItems(context({ canInvite: true }, { type: 'voice' }))).toEqual(['invite'])
  })

  it('canal de voz para quem não pode nada: não há menu para abrir', () => {
    expect(hasChannelMenu(context({}, { type: 'voice' }))).toBe(false)
    expect(hasChannelMenu(context())).toBe(true)
    expect(hasChannelMenu(context({ canManageChannels: true }, { type: 'voice', managed: true }))).toBe(true)
  })

  it('quem gerencia vê tudo; o principal não se escolhe de novo', () => {
    expect(channelMenuItems(context(everything))).toEqual(['invite', 'notifications', 'make-primary', 'edit', 'permissions', 'delete'])
    expect(channelMenuItems(context({ ...everything, isPrimary: true }))).not.toContain('make-primary')
    expect(channelMenuItems(context(everything, { type: 'voice' }))).not.toContain('make-primary')
  })

  it('canal de sistema e sala de evento não se editam', () => {
    expect(channelMenuItems(context(everything, { is_system: true, system_kind: 'notices' }))).toEqual(['invite', 'notifications', 'make-primary', 'delete'])
    expect(channelMenuItems(context(everything, { type: 'voice', managed: true }))).toEqual(['invite'])
  })
})
