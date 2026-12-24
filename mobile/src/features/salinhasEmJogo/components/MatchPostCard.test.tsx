import { fireEvent, render, screen } from '@testing-library/react-native'
import type { MatchView } from '../api/salinhas'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import type { PostAction } from '../lib/postAction'
import { MatchPostCardView } from './MatchPostCard'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const show = (match: MatchView, action: PostAction, canRemove = false, over = {}) =>
  render(<MatchPostCardView match={match} action={action} actions={{ ...noActions(), ...over }} canRemove={canRemove} onShowTeams={jest.fn()} />)

describe('MatchPostCardView', () => {
  it('vagas: o time, as vagas abertas e "Tô dentro" pega o lugar', async () => {
    const claim = jest.fn()
    await show(vagas({ note: 'Sem tóxico' }), { kind: 'join', label: 'Tô dentro' }, false, { claim })
    expect(screen.getByText('Valorant · vagas')).toBeOnTheScreen()
    expect(screen.getByText('2 de 4')).toBeOnTheScreen()
    expect(screen.getByText('2 vagas')).toBeOnTheScreen()
    expect(screen.getByText('Sem tóxico')).toBeOnTheScreen()
    expect(screen.queryByText('Remover partida')).toBeNull()
    await fireEvent.press(screen.getByText('Tô dentro'))
    expect(claim).toHaveBeenCalled()
  })

  it('desafio sem rival: espera, e quem gerencia aceita em nome do servidor', async () => {
    const accept = jest.fn()
    await show(duelo(), { kind: 'accept', serverId: 'cla', label: 'Aceitar desafio pelo Clã' }, false, { accept })
    expect(screen.getByText('Esperando rival')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Aceitar desafio pelo Clã'))
    expect(accept).toHaveBeenCalledWith(expect.anything(), 'cla')
  })

  it('desafio aceito: os dois times e quem já está dentro entra na call', async () => {
    const joinCall = jest.fn()
    await show(duelo(true), { kind: 'mine' }, false, { joinCall })
    expect(screen.getByText('Clã')).toBeOnTheScreen()
    expect(screen.getByText('Você está no time')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Entrar na call'))
    expect(joinCall).toHaveBeenCalled()
  })

  it('remover pelo próprio post pede confirmação', async () => {
    const cancel = jest.fn().mockResolvedValue(undefined)
    await show(vagas(), { kind: 'mine' }, true, { cancel })
    await fireEvent.press(screen.getByText('Remover partida'))
    expect(cancel).not.toHaveBeenCalled()
    await fireEvent.press(screen.getAllByText('Remover partida')[1])
    expect(cancel).toHaveBeenCalled()
  })

  it('cheia, só quem gerencia aceita, e partida fechada', async () => {
    const { rerender } = await show(vagas({ seats: [seat('a', 0, 'ana')] }), { kind: 'full' })
    expect(screen.getAllByText('Time completo')).toHaveLength(2)
    const props = { actions: noActions(), canRemove: false, onShowTeams: jest.fn() }
    await rerender(<MatchPostCardView match={duelo()} action={{ kind: 'needsManager' }} {...props} />)
    expect(screen.getByText(/Quem gerencia o servidor aceita/)).toBeOnTheScreen()
    await rerender(<MatchPostCardView match={vagas()} action={{ kind: 'closed', label: 'Partida cancelada' }} {...props} />)
    expect(screen.getByText('Partida cancelada')).toBeOnTheScreen()
  })
})
