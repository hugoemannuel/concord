import { fireEvent, render, screen } from '@testing-library/react-native'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { SalinhasEmJogoAnnouncement } from './SalinhasEmJogoAnnouncement'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('anúncio do Salinhas em Jogo', () => {
  it('textos aprovados e Ver as partidas abre o painel', async () => {
    const onOpen = jest.fn()
    await render(<SalinhasEmJogoAnnouncement onClose={jest.fn()} onOpen={onOpen} />)
    expect(screen.getByText('Chegou o Salinhas em Jogo')).toBeOnTheScreen()
    expect(screen.getByText('Configurações do servidor › Salinhas em Jogo')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Ver as partidas'))
    expect(onOpen).toHaveBeenCalledWith('/salinhas-em-jogo')
  })

  it('entra no fim da lista', () => {
    expect(ANNOUNCEMENTS[ANNOUNCEMENTS.length - 1].id).toBe('salinhas-em-jogo')
  })
})
