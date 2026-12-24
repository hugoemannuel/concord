import { fireEvent, render, screen } from '@testing-library/react-native'
import { duelo, noActions, seat, vagas } from '../lib/fixtures.test-utils'
import { MatchCard } from './MatchCard'

const actions = () => ({ ...noActions(), claim: jest.fn(), accept: jest.fn(), joinCall: jest.fn() })

describe('MatchCard', () => {
  it('vagas: jogo, quem publicou, vagas livres e Aceitar vaga', async () => {
    const a = actions()
    await render(<MatchCard match={vagas({ note: 'Prata+' })} viewer={{ userId: 'bia', serverIds: [] }} actions={a} onOpen={jest.fn()} />)
    expect(screen.getByText('por Toca')).toBeOnTheScreen()
    expect(screen.getByText('2 vagas livres')).toBeOnTheScreen()
    expect(screen.getByLabelText('2 de 4 lugares preenchidos')).toBeOnTheScreen()
    expect(screen.getByText('Prata+')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Aceitar vaga'))
    expect(a.claim).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }), undefined)
  })

  it('duelo sem adversário: Quem aceita? e Aceitar desafio em nome do servidor', async () => {
    const a = actions()
    await render(<MatchCard match={duelo()} viewer={{ userId: 'bia', serverIds: ['cla'], manages: ['cla'] }} actions={a} onOpen={jest.fn()} />)
    expect(screen.getByText('Quem aceita?')).toBeOnTheScreen()
    expect(screen.getByText('1 de 4 confirmados')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Aceitar desafio'))
    expect(a.accept).toHaveBeenCalledWith(expect.objectContaining({ id: 'm1' }), 'cla')
  })

  it('membro sem Gerenciar servidor: quem gerencia é que aceita', async () => {
    await render(<MatchCard match={duelo()} viewer={{ userId: 'bia', serverIds: ['cla'] }} actions={actions()} onOpen={jest.fn()} />)
    expect(screen.queryByText('Aceitar desafio')).toBeNull()
    expect(screen.getByText(/Quem gerencia o seu servidor aceita/)).toBeOnTheScreen()
  })

  it('quem já está entra na call; time completo abre a partida', async () => {
    const a = actions()
    const onOpen = jest.fn()
    const { rerender } = await render(<MatchCard match={vagas()} viewer={{ userId: 'ana', serverIds: ['toca'] }} actions={a} onOpen={onOpen} />)
    expect(screen.getByText('Você está nessa')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Entrar na call'))
    expect(a.joinCall).toHaveBeenCalled()
    await rerender(<MatchCard match={vagas({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'bia')] })} viewer={{ userId: 'caio', serverIds: [] }} actions={a} onOpen={onOpen} />)
    await fireEvent.press(screen.getByText('Time completo · ver partida'))
    expect(onOpen).toHaveBeenCalled()
  })

  it('o título abre a partida', async () => {
    const onOpen = jest.fn()
    await render(<MatchCard match={duelo(true)} viewer={{ userId: 'zeca', serverIds: [] }} actions={noActions()} onOpen={onOpen} />)
    await fireEvent.press(screen.getByLabelText('Abrir a partida de Valorant'))
    expect(onOpen).toHaveBeenCalled()
    expect(screen.getByText('Ver partida')).toBeOnTheScreen()
  })
})
