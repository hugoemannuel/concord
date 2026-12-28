import { fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { callController } from '../../call/lib/callRuntime'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useVoiceChannelsStore } from '../../call/store/voiceChannelsStore'
import { useServersStore } from '../../servers/store/serversStore'
import { ActiveNow } from './ActiveNow'

jest.mock('expo-secure-store')
const mockPush = jest.fn()
jest.mock('expo-router', () => ({ router: { push: (path: string) => mockPush(path) } }))
jest.mock('../../call/lib/callRuntime', () => ({ callController: { joinChannel: jest.fn() } }))

const ana = { id: 'ana', username: 'ana', display_name: 'Ana' }
const participant = (id: string) => ({ user_id: id, display_name: id })

beforeEach(() => {
  jest.clearAllMocks()
  useCallSessionStore.setState(useCallSessionStore.getInitialState(), true)
  useVoiceChannelsStore.setState({
    channels: { v1: { call: { id: 'c1', type: 'channel', channel_id: 'v1', server_id: 's1', initiator_id: 'ana', status: 'active' }, participants: [participant('ana'), participant('x')] } }
  })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Os Brabos', owner_id: 'x' }], channelsByServer: { s1: [{ id: 'v1', name: 'Geral', type: 'voice', server_id: 's1' }] } } as never)
})

describe('ActiveNow', () => {
  it('amigo num canal de voz: diz onde e com quantos; tocar entra e abre a chamada', async () => {
    await render(<ActiveNow friends={[ana]} />)
    expect(screen.getByText('Os Brabos · Geral')).toBeOnTheScreen()
    expect(screen.getByText('2 na call')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na call de Ana em Geral' }))
    expect(callController.joinChannel).toHaveBeenCalledWith({ id: 'v1', name: 'Geral', serverId: 's1' })
    expect(mockPush).toHaveBeenCalledWith('/chamada')
  })

  it('numa chamada direta: avisa e não troca', async () => {
    useCallSessionStore.setState({ phase: 'connected', kind: 'dm' } as never)
    await render(<ActiveNow friends={[ana]} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar na call de Ana em Geral' }))
    expect(callController.joinChannel).not.toHaveBeenCalled()
    expect(useToastStore.getState().current?.text).toBe('Você já está em uma chamada.')
  })

  it('ninguém na voz: diz que está quieto', async () => {
    await render(<ActiveNow friends={[{ ...ana, id: 'outra' }]} />)
    expect(screen.getByText('Por enquanto está tudo quieto…')).toBeOnTheScreen()
  })
})
