import { fireEvent, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { listServerCalls } from '../../call/api/calls'
import { Perm } from '../../servers/lib/permissions'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useServersStore } from '../../servers/store/serversStore'
import type { ProfileData } from '../lib/profileTypes'
import { PersonServerSection } from './PersonServerSection'

jest.mock('expo-secure-store')
jest.mock('../../castigo/components/CastigoActions', () => ({ CastigoActions: () => null }))
jest.mock('../../call/api/calls', () => ({ listServerCalls: jest.fn() }))

let mockPerms = 0
let mockCanAct = true
jest.mock('../../servers/hooks/useServerSettingsAccess', () => ({
  useServerSettingsAccess: () => ({
    can: (want: number) => (mockPerms & want) === want,
    canInChannel: (_c: string, want: number) => (mockPerms & want) === want,
    canActOnMember: () => mockCanAct,
    canModerateVoiceMember: () => mockCanAct,
    canChangeNickname: () => mockCanAct && (mockPerms & (1 << 27)) !== 0,
    canEditRolesOf: () => false
  })
}))

const bia = { id: 'u2', username: 'bia', display_name: 'Bia' } as ProfileData

describe('PersonServerSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    mockPerms = 0
    mockCanAct = true
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'ana', display_name: 'Ana', email: 'a@b.co' } })
    useServerMembersStore.setState({ byServer: { s1: [{ user_id: 'u2', username: 'bia', display_name: 'Bia', nickname: 'Bibi' }] } })
    useServersStore.setState({ channelsByServer: { s1: [{ id: 'voz1', name: 'Geral', type: 'voice' }] } } as never)
    jest.mocked(listServerCalls).mockResolvedValue([])
  })

  it('sem permissão: nada do servidor', async () => {
    await render(<PersonServerSection serverId="s1" profile={bia} onAsk={jest.fn()} onDone={jest.fn()} />)
    expect(screen.queryByRole('menuitem')).toBeNull()
  })

  it('com permissão: apelido, expulsar e banir com o nome do servidor', async () => {
    mockPerms = Perm.KICK_MEMBERS | Perm.BAN_MEMBERS | Perm.MANAGE_NICKNAMES
    const onAsk = jest.fn()
    await render(<PersonServerSection serverId="s1" profile={bia} onAsk={onAsk} onDone={jest.fn()} />)
    expect(screen.getByRole('menuitem', { name: 'Banir Bibi' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Expulsar Bibi' }))
    expect(onAsk).toHaveBeenCalledWith({ kind: 'kick', target: { serverId: 's1', userId: 'u2', name: 'Bibi' } })
    await fireEvent.press(screen.getByRole('menuitem', { name: 'Alterar apelido' }))
    expect(onAsk).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'nickname', target: expect.objectContaining({ nickname: 'Bibi', self: false }) }))
  })

  it('em canal de voz: a moderação de voz aparece', async () => {
    mockPerms = Perm.MUTE_MEMBERS
    jest.mocked(listServerCalls).mockResolvedValue([
      { call: { id: 'c1', channel_id: 'voz1', status: 'active', type: 'channel', initiator_id: 'x' }, participants: [{ user_id: 'u2' }] }
    ])
    await render(<PersonServerSection serverId="s1" profile={bia} onAsk={jest.fn()} onDone={jest.fn()} />)
    expect(await screen.findByRole('menuitem', { name: 'Silenciar no servidor' })).toBeOnTheScreen()
  })

  it('quem não é membro do servidor: nada', async () => {
    mockPerms = Perm.KICK_MEMBERS
    await render(<PersonServerSection serverId="s1" profile={{ ...bia, id: 'u9' }} onAsk={jest.fn()} onDone={jest.fn()} />)
    expect(screen.queryByRole('menuitem')).toBeNull()
  })
})
