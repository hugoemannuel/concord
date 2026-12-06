import { render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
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
    useParticipantsStore.setState({ voice: { u2: { muted: false, deafened: false, serverMuted: true, serverDeafened: false } } })
  })

  it('usa o estado de voz da própria call', async () => {
    await render(<CallVoiceModeration serverId="s1" userId="u2" name="Bia" onDone={jest.fn()} />)
    expect(screen.getByRole('menuitem', { name: 'Liberar a fala no servidor' })).toBeOnTheScreen()
    expect(screen.getByRole('menuitem', { name: 'Ensurdecer no servidor' })).toBeOnTheScreen()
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
