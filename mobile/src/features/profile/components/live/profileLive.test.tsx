import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useAuthStore } from '../../../auth/store/authStore'
import { listServerCalls } from '../../../call/api/calls'
import { useCallSessionStore } from '../../../call/store/callSessionStore'
import { useServersStore } from '../../../servers/store/serversStore'
import { getScreenPreview } from '../../api/screenPreview'
import { getProfile } from '../../api/users'
import { watchLive } from '../../lib/live/watchLive'
import { useProfileCardStore } from '../../store/profileCardStore'
import { ProfileScreen } from '../ProfileScreen'

jest.mock('expo-secure-store')
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../api/users')
jest.mock('../../api/screenPreview')
jest.mock('../../lib/live/watchLive', () => ({ watchLive: jest.fn().mockResolvedValue(undefined) }))
jest.mock('../../../call/api/calls', () => ({ listServerCalls: jest.fn() }))
jest.mock('../../../servers/hooks/useServerSettingsAccess', () => ({ useServerSettingsAccess: () => ({ canInChannel: () => true, canChangeNickname: () => false }) }))
jest.mock('../../../friends/api/friends', () => ({
  listFriends: jest.fn().mockResolvedValue([]),
  listPending: jest.fn().mockResolvedValue([]),
  listBlocked: jest.fn().mockResolvedValue([]),
  getRelationship: jest.fn().mockResolvedValue({ type: 'none', mutual_friends: [], mutual_servers: [] })
}))

const nav = { onBack: jest.fn(), onOpenConversation: jest.fn(), onCalling: jest.fn() }
const callsWith = (sharing: string[]) => [{ call: { id: 'c1', type: 'channel', channel_id: 'v1', initiator_id: 'u2', status: 'active' }, participants: [{ user_id: 'u2' }], screen_sharing: sharing }]
const mount = () => render(<ProfileScreen userId="u2" serverId="s1" {...nav} />)

describe('perfil de quem está em call', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useProfileCardStore.getState().reset()
    useCallSessionStore.getState().reset()
    useAuthStore.setState({ ...useAuthStore.getInitialState(), user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@x.co' } })
    useServersStore.setState({ servers: [{ id: 's1', name: 'BH', owner_id: 'u9' }] as never, channelsByServer: { s1: [{ id: 'v1', name: 'Geral', type: 'voice' }] } as never })
    jest.mocked(getProfile).mockResolvedValue({ id: 'u2', username: 'ana', display_name: 'Ana' })
    jest.mocked(getScreenPreview).mockResolvedValue({ image: 'abc' })
  })

  it('mostra "Em call" com o canal; sem transmissão, sem prévia', async () => {
    jest.mocked(listServerCalls).mockResolvedValue(callsWith([]) as never)
    await mount()
    expect(await screen.findByText('Geral')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Entrar na transmissão' })).toBeNull()
  })

  it('transmitindo: a prévia e "Entrar na transmissão"', async () => {
    jest.mocked(listServerCalls).mockResolvedValue(callsWith(['u2']) as never)
    await mount()
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar na transmissão' }))
    expect(watchLive).toHaveBeenCalledWith({ userId: 'u2', target: { kind: 'join', callId: 'c1', channelId: 'v1' }, channel: { name: 'Geral', serverId: 's1' } }, nav.onCalling)
    await waitFor(() => expect(screen.getByLabelText('Prévia da transmissão de Ana').props.source.uri).toContain('abc'))
  })

  it('em outra chamada: pergunta antes de sair dela', async () => {
    useCallSessionStore.getState().begin({ callId: 'c9', kind: 'dm', phase: 'active', conversationId: 'd1' })
    jest.mocked(listServerCalls).mockResolvedValue(callsWith(['u2']) as never)
    await mount()
    await fireEvent.press(await screen.findByRole('button', { name: 'Entrar na transmissão' }))
    expect(watchLive).not.toHaveBeenCalled()
    expect(screen.getByText('Sair da chamada atual?')).toBeOnTheScreen()
  })
})
