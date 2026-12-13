import { fireEvent, render, screen } from '@testing-library/react-native'
import type { ServerRanking, ServerRankingEntry } from '../api/serverRanking'
import { useRankingStore } from '../store/rankingStore'
import { useServerRankingStore } from '../store/serverRankingStore'
import { RankingScreen } from './RankingScreen'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/ranking', () => ({ fetchRanking: jest.fn() }))
jest.mock('../api/serverRanking', () => ({ fetchServerRanking: jest.fn() }))
jest.mock('../../joinrequests/api/joinRequests', () => ({ fetchJoinStatus: jest.fn().mockResolvedValue({ state: 'none' }) }))

const entry = (position: number, over: Partial<ServerRankingEntry> = {}): ServerRankingEntry => ({
  position,
  server_id: `s${position}`,
  name: `Servidor ${position}`,
  icon_url: null,
  hidden: false,
  is_member: false,
  member_count: 12,
  level: 20 - position,
  xp: 50000 - position * 1000,
  ...over
})

const seedServers = (ranking: ServerRanking | null, extra: Partial<ReturnType<typeof useServerRankingStore.getState>> = {}) => {
  const fetch = jest.fn().mockResolvedValue(undefined)
  useServerRankingStore.setState({ ranking, loading: false, error: null, fetch, ...extra })
  return fetch
}

beforeEach(() => {
  jest.clearAllMocks()
  useRankingStore.setState({ ranking: { entries: [], me: null }, loading: false, error: null, fetch: jest.fn().mockResolvedValue(undefined) })
})

describe('RankingScreen: aba Servidores', () => {
  const props = { onBack: jest.fn(), onOpenProfile: jest.fn() }

  it('abre em Pessoas; tocar em Servidores carrega e mostra os servidores', async () => {
    const fetch = seedServers({ entries: [1, 2, 3, 4].map((p) => entry(p)), mine: [] })
    await render(<RankingScreen {...props} />)
    expect(screen.getByRole('tab', { name: 'Pessoas' })).toBeSelected()
    expect(fetch).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByRole('tab', { name: 'Servidores' }))
    expect(screen.getByRole('tab', { name: 'Servidores' })).toBeSelected()
    expect(fetch).toHaveBeenCalled()
    expect(screen.getByText('Servidor 1')).toBeOnTheScreen()
    expect(screen.getByText('Servidor 4')).toBeOnTheScreen()
    expect(screen.getAllByText('12 membros').length).toBeGreaterThan(0)
  })

  it('initialTab servidores abre direto na aba', async () => {
    seedServers({ entries: [entry(1)], mine: [] })
    await render(<RankingScreen {...props} initialTab="servidores" />)
    expect(screen.getByRole('tab', { name: 'Servidores' })).toBeSelected()
  })

  it('servidor oculto aparece como "Servidor oculto"; meus servidores no pé', async () => {
    seedServers({
      entries: [entry(1), entry(2), entry(3), entry(4, { hidden: true, server_id: '', name: '' })],
      mine: [{ server_id: 'a', name: 'Salinha', icon_url: null, position: 2, level: 9, xp: 5 }]
    })
    await render(<RankingScreen {...props} initialTab="servidores" />)
    expect(screen.getByText('Servidor oculto')).toBeOnTheScreen()
    expect(screen.getByText('Seus servidores')).toBeOnTheScreen()
    expect(screen.getByText('Salinha · 2º')).toBeOnTheScreen()
  })

  it('vazio e erro', async () => {
    seedServers({ entries: [], mine: [] })
    const { unmount } = await render(<RankingScreen {...props} initialTab="servidores" />)
    expect(screen.getByText('Nenhum servidor no rank ainda.')).toBeOnTheScreen()
    await unmount()
    const fetch = seedServers(null, { error: 'Não foi possível carregar o rank de servidores.' })
    await render(<RankingScreen {...props} initialTab="servidores" />)
    expect(screen.getByText('Não foi possível carregar o rank de servidores.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Tentar de novo'))
    expect(fetch).toHaveBeenCalledTimes(2)
  })
})

describe('RankingScreen: pedir para entrar', () => {
  const props = { onBack: jest.fn(), onOpenProfile: jest.fn() }

  it('tocar num servidor visível abre a folha; oculto e meu não são tocáveis', async () => {
    seedServers({
      entries: [1, 2, 3].map((p) => entry(p)).concat([
        entry(4),
        entry(5, { hidden: true, server_id: '', name: '' }),
        entry(6, { is_member: true })
      ]),
      mine: []
    })
    await render(<RankingScreen {...props} initialTab="servidores" />)
    expect(screen.queryByRole('button', { name: 'Servidor 6, 6º lugar' })).toBeNull()
    expect(screen.queryByRole('button', { name: /5º lugar/ })).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Servidor 4, 4º lugar' }))
    expect(await screen.findByText('4º no rank · Nível 16 · 12 membros')).toBeOnTheScreen()
  })
})
