import { fireEvent, render, screen } from '@testing-library/react-native'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import { TeamsSheet } from './TeamsSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

describe('TeamsSheet', () => {
  it('vagas: quem criou tira os outros, nunca a si mesma', async () => {
    const kick = jest.fn()
    const match = vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, null, true), seat('a', 2, 'caio'), seat('a', 3)] })
    await render(<TeamsSheet match={match} me="ana" actions={{ ...noActions(), kick }} onClose={jest.fn()} />)
    expect(screen.getByText('CRIOU')).toBeOnTheScreen()
    expect(screen.getByText('ANA (você)')).toBeOnTheScreen()
    expect(screen.getByText('esperando alguém')).toBeOnTheScreen()
    expect(screen.queryByText('Sair do time')).toBeNull()
    expect(screen.queryByLabelText('Tirar ANA do time')).toBeNull()
    await fireEvent.press(screen.getByLabelText('Tirar CAIO do time'))
    expect(kick).toHaveBeenCalledWith(match, 'caio')
  })

  it('duelo aceito: os dois lados; quem entrou pode sair', async () => {
    const release = jest.fn()
    const match = duelo(true, { seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio'), seat('b', 0, 'bia'), seat('b', 1)] })
    await render(<TeamsSheet match={match} me="caio" actions={{ ...noActions(), release }} onClose={jest.fn()} />)
    expect(screen.getByText('ACEITOU')).toBeOnTheScreen()
    expect(screen.queryByLabelText(/Tirar/)).toBeNull()
    await fireEvent.press(screen.getByText('Sair do time'))
    expect(release).toHaveBeenCalled()
  })

  it('duelo sem rival: a coluna esperando', async () => {
    await render(<TeamsSheet match={duelo()} me={null} actions={noActions()} onClose={jest.fn()} />)
    expect(screen.getByText('Esperando rival')).toBeOnTheScreen()
  })
})
