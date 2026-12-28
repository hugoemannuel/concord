import { fireEvent, render, screen } from '@testing-library/react-native'
import { useServersStore } from '../../servers/store/serversStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useVoiceListStore } from '../store/voiceListStore'
import { VoiceLobby } from './VoiceLobby'

const channel = (type: 'voice' | 'text', user_limit = 0) => ({ id: 'v1', server_id: 's1', name: 'Geral', type, user_limit, created_by: 'u', created_at: '', updated_at: '' })
const setChannel = (...args: Parameters<typeof channel>) => useServersStore.setState({ channelsByServer: { s1: [channel(...args)] } })
const onJoin = jest.fn()
const show = () => render(<VoiceLobby channelId="v1" serverId="s1" onJoin={onJoin} />)

beforeEach(() => {
  jest.clearAllMocks()
  useCallSessionStore.getState().reset()
  setChannel('voice')
  const call = { id: 'c1', type: 'channel' as const, channel_id: 'v1', initiator_id: 'u1', status: 'active' as const }
  useVoiceListStore.setState({ serverId: 's1', calls: { v1: { call, participants: [{ user_id: 'u1', display_name: 'Ana' }, { user_id: 'u2', display_name: 'Bia' }], screen_sharing: ['u2'] } } })
})

describe('VoiceLobby', () => {
  it('mostra quem está no canal antes de entrar e o botão de entrar', async () => {
    await show()
    expect(screen.getByLabelText('Ana')).toBeOnTheScreen()
    expect(screen.getByLabelText('Bia, ao vivo')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na voz' }))
    expect(onJoin).toHaveBeenCalled()
  })

  it('vazio e cheio dizem isso', async () => {
    setChannel('voice', 2)
    const { rerender } = await show()
    expect(screen.getByRole('button', { name: 'Canal cheio: tentar entrar' })).toBeOnTheScreen()
    useVoiceListStore.setState({ calls: {} })
    await rerender(<VoiceLobby channelId="v1" serverId="s1" onJoin={onJoin} />)
    expect(screen.getByText('Ninguém aqui ainda')).toBeOnTheScreen()
  })

  it.each([
    ['canal de texto', () => setChannel('text')],
    ['já estou dentro', () => useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', name: 'Geral' })]
  ])('%s: não aparece', async (_, arrange) => {
    arrange()
    await show()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
