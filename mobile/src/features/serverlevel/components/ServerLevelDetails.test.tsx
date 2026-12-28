import { render, screen } from '@testing-library/react-native'
import { useServerLevelStore } from '../store/serverLevelStore'
import { ServerLevelDetails } from './ServerLevelDetails'

jest.mock('../api/serverLevel', () => ({ fetchServerLevel: () => new Promise(() => {}) }))

const progress = { server_id: 's1', level: 3, xp: 1300, xp_into_level: 50, xp_for_next: 2250 }

describe('ServerLevelDetails', () => {
  it('sem dados, mostra o carregando', async () => {
    useServerLevelStore.setState({ byServer: {}, week: {} })
    await render(<ServerLevelDetails serverId="s1" />)
    expect(screen.getByLabelText('Carregando nível…')).toBeOnTheScreen()
  })

  it('quanto falta, a semana por fonte e como o servidor ganha XP', async () => {
    useServerLevelStore.setState({ byServer: { s1: progress }, week: { s1: [{ source: 'voz', xp: 120 }] } })
    await render(<ServerLevelDetails serverId="s1" />)
    expect(screen.getByText('Faltam 2.200 XP para o nível 4')).toBeOnTheScreen()
    expect(screen.getByLabelText('Tempo em call: 120 XP')).toBeOnTheScreen()
    expect(screen.getByLabelText('Figurinhas adicionadas: 10 cada, limite de 50 XP por dia')).toBeOnTheScreen()
    expect(screen.getByLabelText('Membros novos: 50 cada, 1 vez só')).toBeOnTheScreen()
    expect(screen.getByText(/Bots e visitantes não contam/)).toBeOnTheScreen()
    // Regra antiga (2026-12-27): e-mail sem confirmar não tira mais ninguém da conta.
    expect(screen.queryByText(/e-mail/)).toBeNull()
  })
})
