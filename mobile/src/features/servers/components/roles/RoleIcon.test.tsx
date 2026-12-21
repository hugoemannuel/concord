import { render, screen } from '@testing-library/react-native'
import { RoleIcon } from './RoleIcon'

const role = { id: 'r', name: 'Artistas', position: 1, is_default: false }

describe('RoleIcon', () => {
  it('emoji ou imagem, com o nome do cargo para o leitor de tela', async () => {
    await render(<RoleIcon role={{ ...role, icon_emoji: '\u{1F3A8}' }} />)
    expect(screen.getByLabelText('Cargo: Artistas')).toBeOnTheScreen()
    expect(screen.getByText('\u{1F3A8}')).toBeOnTheScreen()
    await screen.rerender(<RoleIcon role={{ ...role, icon_url: '/api/role-icons/x' }} />)
    expect(screen.getByLabelText('Cargo: Artistas')).toBeOnTheScreen()
    expect(screen.queryByText('\u{1F3A8}')).toBeNull()
  })

  it('cargo sem ícone não ocupa lugar', async () => {
    await render(<RoleIcon role={role} />)
    expect(screen.queryByLabelText('Cargo: Artistas')).toBeNull()
  })
})
