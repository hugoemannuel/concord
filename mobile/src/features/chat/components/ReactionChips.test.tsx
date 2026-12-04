import { fireEvent, render, screen } from '@testing-library/react-native'
import { ReactionChips } from './ReactionChips'

jest.mock('../store/mediaToken', () => ({ ensureMediaToken: jest.fn().mockResolvedValue('tk'), invalidateMediaToken: jest.fn() }))

const reactions = [
  { emoji: '👍', count: 2, user_ids: ['eu', 'ana'] },
  { emoji: '🔥', count: 1, user_ids: ['ana'] }
]

describe('ReactionChips', () => {
  it('mostra a contagem e marca a minha', async () => {
    await render(<ReactionChips reactions={reactions} meId="eu" canReact onToggle={jest.fn()} onAdd={jest.fn()} />)
    expect(screen.getByLabelText('👍: 2 reações')).toBeSelected()
    expect(screen.getByLabelText('🔥: 1 reação')).not.toBeSelected()
  })

  it('tocar no chip põe ou tira; o "+" abre os emojis', async () => {
    const onToggle = jest.fn()
    const onAdd = jest.fn()
    await render(<ReactionChips reactions={reactions} meId="eu" canReact onToggle={onToggle} onAdd={onAdd} />)
    await fireEvent.press(screen.getByLabelText('🔥: 1 reação'))
    expect(onToggle).toHaveBeenCalledWith('🔥')
    await fireEvent.press(screen.getByLabelText('Adicionar reação'))
    expect(onAdd).toHaveBeenCalled()
  })

  it('sem permissão: só a minha dá para tirar, e não há "+"', async () => {
    const onToggle = jest.fn()
    await render(<ReactionChips reactions={reactions} meId="eu" canReact={false} onToggle={onToggle} onAdd={jest.fn()} />)
    expect(screen.getByLabelText('🔥: 1 reação')).toBeDisabled()
    await fireEvent.press(screen.getByLabelText('👍: 2 reações'))
    expect(onToggle).toHaveBeenCalledWith('👍')
    expect(screen.queryByLabelText('Adicionar reação')).toBeNull()
  })
})
