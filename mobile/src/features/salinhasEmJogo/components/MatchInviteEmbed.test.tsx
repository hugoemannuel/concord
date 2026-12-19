import { fireEvent, render, screen } from '@testing-library/react-native'
import { duelo, vagas } from '../lib/fixtures.test-utils'
import { MatchInviteCardView, MatchInviteEmbed } from './MatchInviteEmbed'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('../hooks/useMatchActions', () => ({ joinMatchCall: jest.fn() }))

describe('MatchInviteEmbed', () => {
  it('mensagem de outra pessoa não vira cartão', async () => {
    await render(<MatchInviteEmbed content="https://x.app/salinhas/6f1c1b7e-8a5e-4a51-9f2a-111111111111" authorId="outra" />)
    expect(screen.toJSON()).toBeNull()
  })

  it('aberta: Entrar na call e Ver a partida', async () => {
    const onJoin = jest.fn()
    const onOpen = jest.fn()
    await render(<MatchInviteCardView match={vagas()} onJoin={onJoin} onOpen={onOpen} />)
    await fireEvent.press(screen.getByText('Entrar na call'))
    await fireEvent.press(screen.getByText('Ver a partida'))
    expect(onJoin).toHaveBeenCalled()
    expect(onOpen).toHaveBeenCalled()
  })

  it('duelo encerrado: os dois servidores e sem Entrar na call', async () => {
    await render(<MatchInviteCardView match={duelo(true, { status: 'ended' })} onJoin={jest.fn()} onOpen={jest.fn()} />)
    expect(screen.getByText('Toca x Clã')).toBeOnTheScreen()
    expect(screen.queryByText('Entrar na call')).toBeNull()
  })
})
