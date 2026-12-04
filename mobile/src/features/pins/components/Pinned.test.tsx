import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { unpinMessage } from '../../chat/api/messageActions'
import { listChannelPins, type PinnedMessage } from '../api/pins'
import { useChannelPins } from '../hooks/useChannelPins'
import { PinnedMessageBar } from './PinnedMessageBar'
import { PinnedMessagesSheet } from './PinnedMessagesSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/pins', () => ({ listChannelPins: jest.fn() }))
jest.mock('../../chat/api/messageActions', () => ({ unpinMessage: jest.fn() }))
let wsHandler: ((e: WsEvent) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn((l: (e: WsEvent) => void) => ((wsHandler = l), () => {})) }))

const pin = (id: string, content: string): PinnedMessage => ({
  id,
  author_id: 'u1',
  author: { id: 'u1', username: 'ana', display_name: 'Ana' },
  content,
  created_at: '2026-12-01T10:00:00Z',
  pinned_at: '2026-12-02T10:00:00Z',
  pinned_by: { id: 'u2', username: 'bia', display_name: 'Bia' }
})

function Harness({ canUnpin = true }: { canUnpin?: boolean }) {
  const { pins, loaded, unpin } = useChannelPins('c1')
  return (
    <>
      <PinnedMessageBar pins={pins} onJump={jest.fn()} onOpenList={jest.fn()} />
      <PinnedMessagesSheet pins={pins} loaded={loaded} canUnpin={canUnpin} onJump={jest.fn()} onUnpin={(id) => void unpin(id)} onClose={jest.fn()} />
    </>
  )
}

beforeEach(() => jest.clearAllMocks())

describe('fixadas do canal', () => {
  it('barra mostra a mais recente e "+N fixadas"; a lista mostra quem fixou', async () => {
    jest.mocked(listChannelPins).mockResolvedValue([pin('m2', 'regras do canal'), pin('m1', 'bem-vindos')])
    await render(<Harness />)
    expect(await screen.findByText('+1 fixada')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagem fixada de Ana: regras do canal')).toBeOnTheScreen()
    expect(screen.getByText('Mensagens fixadas · 2/50')).toBeOnTheScreen()
    expect(screen.getAllByText('Bia')).toHaveLength(2)
  })

  it('evento de fixar entra no topo; desafixar pela lista tira', async () => {
    jest.mocked(listChannelPins).mockResolvedValue([pin('m1', 'bem-vindos')])
    jest.mocked(unpinMessage).mockResolvedValue(undefined)
    await render(<Harness />)
    await screen.findByText('Mensagens fixadas · 1/50')
    await act(async () => wsHandler?.({ type: 'channel:pin:add', payload: { channel_id: 'c1', message: pin('m3', 'novidade') } }))
    expect(screen.getByLabelText('Mensagem fixada de Ana: novidade')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Desafixar' })[0])
    await waitFor(() => expect(screen.getByText('Mensagens fixadas · 1/50')).toBeOnTheScreen())
    expect(unpinMessage).toHaveBeenCalledWith('c1', 'm3')
  })

  it('sem fixadas: a barra some e a lista explica; sem permissão, não há Desafixar', async () => {
    jest.mocked(listChannelPins).mockResolvedValue([])
    await render(<Harness canUnpin={false} />)
    expect(await screen.findByText('Nenhuma mensagem fixada ainda')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Desafixar' })).toBeNull()
  })
})
