import { fireEvent, render, screen } from '@testing-library/react-native'
import type { Message } from '../api/messages'
import type { MessageActions } from '../hooks/useMessageActions'
import { DIRECT_CHAT_PERMISSIONS } from '../lib/chatPermissions'
import { MessageActionsLayer } from './MessageActionsLayer'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const msg: Message = { id: 'm1', author_id: 'eu', content: 'oi', created_at: '2026-12-01T10:00:00Z', reactions: [{ emoji: '🔥', count: 1, user_ids: ['eu'] }] }
const base = (over: Partial<MessageActions>): MessageActions =>
  ({
    menuFor: null,
    pickerFor: null,
    deleting: null,
    toggleReaction: jest.fn(),
    runAction: jest.fn(),
    closeMenu: jest.fn(),
    closePicker: jest.fn(),
    closeDelete: jest.fn(),
    confirmDelete: jest.fn().mockResolvedValue(undefined),
    ...over
  }) as unknown as MessageActions

describe('MessageActionsLayer', () => {
  it('menu aberto: a minha reação vem marcada e os itens rodam a ação', async () => {
    const actions = base({ menuFor: msg })
    await render(<MessageActionsLayer actions={actions} meId="eu" permissions={DIRECT_CHAT_PERMISSIONS} />)
    expect(screen.getByLabelText('Tirar reação 🔥')).toBeSelected()
    await fireEvent.press(screen.getByText('Responder'))
    expect(actions.runAction).toHaveBeenCalledWith(msg, 'reply')
  })

  it('seletor de emoji reage na mensagem escolhida', async () => {
    const actions = base({ pickerFor: msg })
    await render(<MessageActionsLayer actions={actions} meId="eu" permissions={DIRECT_CHAT_PERMISSIONS} />)
    expect(screen.getByText('Adicionar reação')).toBeOnTheScreen()
    await fireEvent.press(screen.getByLabelText('Joinha'))
    expect(actions.toggleReaction).toHaveBeenCalledWith(msg, '👍')
  })

  it('confirmação de excluir mostra a prévia', async () => {
    const actions = base({ deleting: msg })
    await render(<MessageActionsLayer actions={actions} meId="eu" permissions={DIRECT_CHAT_PERMISSIONS} />)
    expect(screen.getByText(/oi/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Excluir' }))
    expect(actions.confirmDelete).toHaveBeenCalled()
  })
})
