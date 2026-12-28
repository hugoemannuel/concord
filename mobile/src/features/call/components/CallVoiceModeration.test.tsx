import { render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useVoiceChannelsStore } from '../store/voiceChannelsStore'
import { CallVoiceModeration } from './CallVoiceModeration'

jest.mock('expo-secure-store')
jest.mock('../api/calls', () => ({ setServerMute: jest.fn(), setServerDeafen: jest.fn(), disconnectParticipant: jest.fn(), moveToVoiceChannel: jest.fn() }))
jest.mock('../../servers/hooks/useServerSettingsAccess', () => ({
  useServerSettingsAccess: () => ({
    canInChannel: (_c: string, want: number) => (want & ((1 << 19) | (1 << 20))) === want,
    canModerateVoiceMember: () => true
  })
}))

describe('CallVoiceModeration', () => {
  beforeEach(() => {
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'ana', display_name: 'Ana', email: 'a@b.co' } })
    useCallSessionStore.setState({ callId: 'c1', channelId: 'voz1', serverId: 's1' })
    useVoiceChannelsStore.getState().reset()
    useParticipantsStore.setState({ people: [{ id: 'u2', username: 'bia', display_name: 'Bia' }], voice: { u2: { muted: false, deafened: false, serverMuted: true, serverDeafened: false } } })
  })

  it('usa o estado de voz da própria call', async () => {
    await render(<CallVoiceModeration serverId="s1" userId="u2" name="Bia" onDone={jest.fn()} />)
    expect(screen.getByRole('menuitem', { name: 'Liberar a fala no servidor' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Ensurdecer no servidor' })).toBeOnTheScreen()
  })

  it('em outro canal de voz do servidor (pela lista), vale o estado de lá', async () => {
    useCallSessionStore.getState().reset()
    useParticipantsStore.getState().reset()
    const call = { id: 'c9', type: 'channel' as const, channel_id: 'voz9', server_id: 's1', initiator_id: 'u2', status: 'active' as const }
    useVoiceChannelsStore.setState({ channels: { voz9: { call, participants: [{ user_id: 'u2', server_deafened: true }] } } })
    await render(<CallVoiceModeration serverId="s1" userId="u2" name="Bia" onDone={jest.fn()} />)
    expect(screen.getByRole('menuitem', { name: 'Silenciar no servidor' })).toBeOnTheScreen()
  })

  it('num canal de voz de outro servidor: não aparece', async () => {
    useCallSessionStore.getState().reset()
    useParticipantsStore.getState().reset()
    const call = { id: 'c9', type: 'channel' as const, channel_id: 'voz9', server_id: 's2', initiator_id: 'u2', status: 'active' as const }
    useVoiceChannelsStore.setState({ channels: { voz9: { call, participants: [{ user_id: 'u2' }] } } })
    await render(<CallVoiceModeration serverId="s1" userId="u2" name="Bia" onDone={jest.fn()} />)
    expect(screen.queryByRole('menuitem')).toBeNull()
  })

  it('na minha própria folha não aparece', async () => {
    await render(<CallVoiceModeration serverId="s1" userId="me" name="Ana" onDone={jest.fn()} />)
    expect(screen.queryByRole('menuitem')).toBeNull()
  })

  it('fora de um canal (call de DM): não aparece', async () => {
    useCallSessionStore.setState({ channelId: null })
    await render(<CallVoiceModeration serverId="s1" userId="u2" name="Bia" onDone={jest.fn()} />)
    expect(screen.queryByRole('menuitem')).toBeNull()
  })
})
