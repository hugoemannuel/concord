import { fireEvent, render, screen } from '@testing-library/react-native'
import { MentionSuggestions } from './MentionSuggestions'

describe('MentionSuggestions', () => {
  it('pessoa pelo apelido, @all com a explicação e cargo; tocar escolhe', async () => {
    const onPick = jest.fn()
    const items = [
      { kind: 'everyone' as const, username: 'all' as const, description: 'Notifica todos do canal' },
      { kind: 'user' as const, username: 'ana', display_name: 'Ana', nickname: 'Aninha' },
      { kind: 'role' as const, username: 'mods', id: 'r1', name: 'Mods', color: 0x00ff00 }
    ]
    await render(<MentionSuggestions items={items} onPick={onPick} />)
    expect(screen.getByText('Notifica todos do canal')).toBeOnTheScreen()
    expect(screen.getByText('@Mods')).toHaveStyle({ color: '#00ff00' })
    await fireEvent.press(screen.getByLabelText('Mencionar Aninha'))
    expect(onPick).toHaveBeenCalledWith(items[1])
  })

  it('sem itens, nada', async () => {
    await render(<MentionSuggestions items={[]} onPick={jest.fn()} />)
    expect(screen.queryByLabelText('Sugestões de menção')).toBeNull()
  })
})
