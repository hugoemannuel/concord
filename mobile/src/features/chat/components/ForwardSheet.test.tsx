import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { useServersStore } from '../../servers/store/serversStore'
import { forwardMessage, listForwardTargets } from '../api/forward'
import type { Message } from '../api/messages'
import { useConversationsStore } from '../store/conversationsStore'
import { ForwardSheet } from './ForwardSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/forward', () => ({ forwardMessage: jest.fn(), listForwardTargets: jest.fn() }))

const msg: Message = { id: 'm1', author_id: 'a', channel_id: 'c9', content: 'bora raid', created_at: '2026-12-01T10:00:00Z' }

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  useServersStore.setState({ channelsByServer: {} })
  useConversationsStore.setState({
    status: 'ready',
    conversations: [{ id: 'g1', type: 'group', name: 'Turma', members: [], unread_count: 0, created_at: '', updated_at: '' }]
  })
  jest.mocked(listForwardTargets).mockResolvedValue([{ id: 's1', name: 'Salinha', channels: [{ id: 'c1', name: 'geral' }, { id: 'c2', name: 'adulto', age_restricted: true }] }])
})

describe('ForwardSheet', () => {
  it('escolhe o destino, comenta, encaminha e fecha', async () => {
    jest.mocked(forwardMessage).mockResolvedValue({ message: msg })
    const onClose = jest.fn()
    await render(<ForwardSheet message={msg} onClose={onClose} />)
    expect(screen.getByText('bora raid')).toBeOnTheScreen()
    await fireEvent.press(await screen.findByRole('button', { name: '#geral, Salinha' }))
    await fireEvent.changeText(screen.getByLabelText('Adicionar um comentário (opcional)'), ' olha isso ')
    await fireEvent.press(screen.getByRole('button', { name: 'Encaminhar' }))
    expect(forwardMessage).toHaveBeenCalledWith(msg, { channel_id: 'c1' }, 'olha isso')
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(useToastStore.getState().current?.text).toBe('Mensagem encaminhada')
  })

  it('falhou: avisa e continua aberta', async () => {
    jest.mocked(forwardMessage).mockRejectedValue(new Error('rede'))
    const onClose = jest.fn()
    await render(<ForwardSheet message={msg} onClose={onClose} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Turma, Grupo' }))
    await fireEvent.press(screen.getByRole('button', { name: 'Encaminhar' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Não foi possível encaminhar a mensagem.'))
    expect(onClose).not.toHaveBeenCalled()
  })

  it('mensagem de canal 18+ só mostra canais 18+; busca sem resultado avisa', async () => {
    useServersStore.setState({ channelsByServer: { s1: [{ id: 'c9', name: 'x', type: 'text', age_restricted: true } as never] } })
    await render(<ForwardSheet message={msg} onClose={jest.fn()} />)
    expect(await screen.findByRole('button', { name: '#adulto, Salinha' })).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Turma, Grupo' })).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Buscar canal ou conversa'), 'zzz')
    expect(screen.getByText('Nada encontrado.')).toBeOnTheScreen()
  })
})
