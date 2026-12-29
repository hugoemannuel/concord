import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { addPending, failPending, pendingMessages, registerSender } from '../store/pendingStore'
import { PendingMessages } from './PendingMessages'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))

const ROOM = 'channel:c1'
const message = { content: 'oi', replyToId: null, mentionRoleIds: [] }

describe('PendingMessages', () => {
  beforeEach(() => pendingMessages.store.getState().clear())

  it('mostra "Enviando…"; se falhar, "Não enviada" com o motivo, e tentar de novo manda a mesma mensagem', async () => {
    const send = jest.fn().mockResolvedValue('ok')
    const stop = registerSender(ROOM, send)
    await render(<PendingMessages room={ROOM} />)
    expect(screen.queryByLabelText('Mensagens sendo enviadas')).toBeNull()
    let id = ''
    await act(async () => {
      id = addPending(ROOM, message)
    })
    expect(screen.getByText('oi')).toBeOnTheScreen()
    expect(screen.getByText('Enviando…')).toBeOnTheScreen()
    await act(async () => failPending(ROOM, id, 'Sem conexão.'))
    expect(screen.getByText('Não enviada — Sem conexão.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(send).toHaveBeenCalledWith('oi', undefined)
    expect(screen.queryByText('oi')).toBeNull()
    stop()
  })

  it('descartar tira a mensagem do chat', async () => {
    await render(<PendingMessages room={ROOM} />)
    await act(async () => failPending(ROOM, addPending(ROOM, message), 'Sem conexão.'))
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar' }))
    expect(screen.queryByText('oi')).toBeNull()
  })
})
