import { fireEvent, render, screen } from '@testing-library/react-native'
import { MessageActionsSheet } from './MessageActionsSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const groups = [
  [
    { action: 'react' as const, label: 'Adicionar reação' },
    { action: 'reply' as const, label: 'Responder' }
  ],
  [{ action: 'delete' as const, label: 'Excluir mensagem', danger: true }]
]

describe('MessageActionsSheet', () => {
  it('reação rápida reage e fecha; a minha aparece marcada', async () => {
    const onReact = jest.fn()
    const onClose = jest.fn()
    await render(<MessageActionsSheet groups={groups} quickReactions={['👍', '🔥']} myReactions={['🔥']} onReact={onReact} onAction={jest.fn()} onClose={onClose} />)
    expect(screen.getByLabelText('Tirar reação 🔥')).toBeSelected()
    await fireEvent.press(screen.getByLabelText('Reagir com 👍'))
    expect(onReact).toHaveBeenCalledWith('👍')
    expect(onClose).toHaveBeenCalled()
  })

  it('item do menu roda a ação e fecha', async () => {
    const onAction = jest.fn()
    const onClose = jest.fn()
    await render(<MessageActionsSheet groups={groups} quickReactions={[]} myReactions={[]} onReact={jest.fn()} onAction={onAction} onClose={onClose} />)
    await fireEvent.press(screen.getByText('Excluir mensagem'))
    expect(onAction).toHaveBeenCalledWith('delete')
    expect(onClose).toHaveBeenCalled()
  })

  it('sem permissão de reagir: sem a fileira de reações', async () => {
    await render(<MessageActionsSheet groups={groups} quickReactions={[]} myReactions={[]} onReact={jest.fn()} onAction={jest.fn()} onClose={jest.fn()} />)
    expect(screen.queryByLabelText(/Reagir com/)).toBeNull()
    expect(screen.getByText('Responder')).toBeOnTheScreen()
  })
})
