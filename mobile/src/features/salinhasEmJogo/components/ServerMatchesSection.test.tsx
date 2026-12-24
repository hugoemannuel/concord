import { fireEvent, render, screen } from '@testing-library/react-native'
import { ServerMatchesView } from './ServerMatchesSection'

const handlers = () => ({ onPublish: jest.fn(), onOpen: jest.fn(), onOpenAll: jest.fn() })

describe('ServerMatchesView', () => {
  it('sem partida, some da lista de canais', async () => {
    await render(<ServerMatchesView rows={[]} {...handlers()} />)
    expect(screen.toJSON()).toBeNull()
  })

  it('abre a partida, publica pelo + e mostra todas', async () => {
    const on = handlers()
    await render(<ServerMatchesView rows={[{ id: 'm1', title: 'CS2 · desafio', sub: 'contra Toca, Hoje, 21:00', tag: 'ACEITO' }]} {...on} />)
    expect(screen.getByText('ACEITO')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('CS2 · desafio'))
    expect(on.onOpen).toHaveBeenCalledWith('m1')
    await fireEvent.press(screen.getByLabelText('Publicar partida'))
    expect(on.onPublish).toHaveBeenCalled()
    await fireEvent.press(screen.getByText('Ver todas as partidas'))
    expect(on.onOpenAll).toHaveBeenCalled()
  })
})
