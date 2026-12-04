import { render, screen } from '@testing-library/react-native'
import { TypingIndicator } from './TypingIndicator'

describe('TypingIndicator', () => {
  it('uma pessoa, duas e várias, com o texto do desktop', async () => {
    const view = await render(<TypingIndicator names={['Ana']} />)
    expect(screen.getByText('Ana está digitando…')).toBeOnTheScreen()
    await view.rerender(<TypingIndicator names={['Ana', 'Bia']} />)
    expect(screen.getByText('Ana e Bia estão digitando…')).toBeOnTheScreen()
    await view.rerender(<TypingIndicator names={['a', 'b', 'c', 'd']} />)
    expect(screen.getByText('Várias pessoas estão digitando…')).toBeOnTheScreen()
  })

  it('ninguém digitando: nada aparece', async () => {
    await render(<TypingIndicator names={[]} />)
    expect(screen.queryByText(/digitando/)).toBeNull()
  })
})
