import { render, screen } from '@testing-library/react-native'
import { BadgeIcon } from './BadgeIcon'

describe('BadgeIcon (medalha do Coração da Salinha)', () => {
  it('com a posição, mostra a medalha com o número', async () => {
    await render(<BadgeIcon category="coracao" tier={1} size={44} value={3} />)
    expect(screen.getByTestId('coracao-medal')).toHaveTextContent('3')
  })
  it('sem a posição, só a arte', async () => {
    await render(<BadgeIcon category="coracao" tier={1} size={44} />)
    expect(screen.queryByTestId('coracao-medal')).toBeNull()
  })
})
