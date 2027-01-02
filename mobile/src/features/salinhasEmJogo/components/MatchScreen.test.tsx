import { fireEvent, render, screen } from '@testing-library/react-native'
import { pullToRefresh } from '../../../../tests/mocks/pull'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import { useServersStore } from '../../servers/store/serversStore'
import { useSalinhasStore } from '../store/salinhasStore'
import { MatchDetail, MatchScreen } from './MatchScreen'

jest.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => ({ busy: null }), joinMatchCall: jest.fn() }))
const mockCan = jest.fn()
jest.mock('../../servers/hooks/useServerSettingsAccess', () => ({ useServerSettingsAccess: (id: string | null) => ({ can: () => mockCan(id) }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const viewer = (userId: string, serverIds: string[] = []) => ({ userId, serverIds })

describe('MatchDetail', () => {
  it('carregando e partida que sumiu', async () => {
    const { rerender } = await render(<MatchDetail match={undefined} missing={false} viewer={viewer('ana')} actions={noActions()} />)
    expect(screen.getByText('Carregando…')).toBeOnTheScreen()
    await rerender(<MatchDetail match={undefined} missing viewer={viewer('ana')} actions={noActions()} />)
    expect(screen.getByText('Esta partida não está mais disponível.')).toBeOnTheScreen()
  })

  it('vagas: call, lugares com nome e o "(você)"', async () => {
    await render(<MatchDetail match={vagas({ note: 'Prata+', seats: [seat('a', 0, 'ana'), seat('a', 1, 'caio'), seat('a', 2, null, true), seat('a', 3)] })} missing={false} viewer={viewer('caio')} actions={noActions()} />)
    expect(screen.getByText('call Jogatina da Toca')).toBeOnTheScreen()
    expect(screen.getByText('CAIO (você)')).toBeOnTheScreen()
    expect(screen.getByText('Já está na call')).toBeOnTheScreen()
    expect(screen.getByText('Vaga livre')).toBeOnTheScreen()
    expect(screen.getByText('Sair do time')).toBeOnTheScreen()
  })

  it('duelo aceito: título, os dois servidores e desfazer o aceite com confirmação', async () => {
    const undo = jest.fn().mockResolvedValue(undefined)
    await render(<MatchDetail match={duelo(true)} missing={false} viewer={viewer('bia', ['cla'])} actions={{ ...noActions(), undo }} />)
    expect(screen.getByText('Duelo de Valorant · 2 contra 2')).toBeOnTheScreen()
    expect(screen.getByText('Clã')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Desfazer aceite'))
    expect(screen.getByText('Os lugares do seu servidor são liberados e o desafio volta a ficar aberto.')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByText('Desfazer aceite')[1])
    expect(undo).toHaveBeenCalled()
  })

  it('encerrada: sem ações', async () => {
    await render(<MatchDetail match={duelo(false, { status: 'cancelled' })} missing={false} viewer={viewer('ana', ['toca'])} actions={noActions()} />)
    expect(screen.getByText('call Jogatina da Toca · encerrada')).toBeOnTheScreen()
    expect(screen.queryByText('Remover partida')).toBeNull()
  })
})

describe('MatchScreen', () => {
  it('quem gerencia o servidor pelo cargo (sem ser dono) pode remover a partida dele', async () => {
    mockCan.mockImplementation((id) => id === 'toca')
    useServersStore.setState({ servers: [{ id: 'toca', name: 'Toca', owner_id: 'outra' }] })
    useSalinhasStore.setState({ byId: { m1: vagas() }, loadOne: jest.fn().mockResolvedValue(undefined) })
    await render(<MatchScreen id="m1" onBack={jest.fn()} />)
    expect(screen.getByText('Remover partida')).toBeOnTheScreen()
  })

  it('puxar para atualizar lê a partida de novo', async () => {
    const loadOne = jest.fn().mockResolvedValue(undefined)
    useSalinhasStore.setState({ byId: { m1: vagas() }, loadOne })
    await render(<MatchScreen id="m1" onBack={jest.fn()} />)
    await pullToRefresh('partida')
    expect(loadOne).toHaveBeenCalledTimes(2)
  })
})
