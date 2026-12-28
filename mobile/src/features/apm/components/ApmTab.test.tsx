import { fireEvent, render, screen, waitFor, within } from '@testing-library/react-native'
import * as api from '../api/apm'
import { query, route, screens, summary } from '../lib/apmFixtures'
import { ApmTab } from './ApmTab'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useIsFocused: () => true, router: { push: (href: string) => mockPush(href) } }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/ui/chart/LineChart', () => ({ LineChart: () => null }))
jest.mock('../api/apm')

const other = { ...route, route: 'POST /api/amigos', errors: 0, errors_5xx: 0, has_n_plus_one: false, agony: 1, problem_ms: 900, prev_problem_ms: null }

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(api.fetchSummary).mockResolvedValue(summary)
  jest.mocked(api.fetchAttention).mockResolvedValue([{ kind: 'falhas', severity: 'alta', route: route.route, count: 2, total: 300, pct: 0.67, ms: 0 }])
  jest.mocked(api.fetchEndpoints).mockResolvedValue({ ...summary, endpoints: [route, other] })
  jest.mocked(api.fetchQueries).mockResolvedValue({ ...summary, db_total_ms: 12_000, queries: [query] })
  jest.mocked(api.fetchRenderOverview).mockResolvedValue(screens)
})

const openView = (name: string) => fireEvent.press(screen.getByRole('tab', { name }))
const names = () => screen.getAllByRole('button', { name: /^(GET|POST) / }).map((b) => b.props.accessibilityLabel)

describe('ApmTab', () => {
  it('a visão geral mostra os números e o aviso leva à rota, no mesmo período', async () => {
    await render(<ApmTab />)
    expect(await screen.findByLabelText('95% em até, 180 ms, piorou, antes 90 ms')).toBeOnTheScreen()
    await fireEvent.press(await screen.findByRole('button', { name: /^Urgente\. Está dando erro/ }))
    expect(mockPush).toHaveBeenCalledWith('/admin/desempenho/rotas?item=GET%20%2Fapi%2Fchannels%2F%3Aid%2Fmessages&periodo=6h')
  })

  it('trocar o período vale para a visão aberta e para as outras', async () => {
    await render(<ApmTab />)
    await openView('Rotas')
    await fireEvent.press(await screen.findByRole('button', { name: 'Período: Últimas 6 horas' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Últimos 7 dias' }))
    await waitFor(() => expect(api.fetchEndpoints).toHaveBeenLastCalledWith('range=7d'))
    await openView('Consultas ao banco')
    expect(api.fetchQueries).toHaveBeenCalledWith('range=7d')
  })

  it('as rotas começam pela que mais dói; filtro, ordem e busca mexem na lista', async () => {
    await render(<ApmTab />)
    await openView('Rotas')
    await screen.findByText('2 rotas')
    expect(names()).toEqual(['GET /channels/:id/messages', 'POST /amigos'])

    await fireEvent.press(screen.getByRole('button', { name: 'Ordenar por: Agonia' }))
    await fireEvent.press(screen.getByRole('radio', { name: '95% em até' }))
    expect(names()).toEqual(['POST /amigos', 'GET /channels/:id/messages'])

    await fireEvent.press(screen.getByRole('checkbox', { name: 'Com falha (1)' }))
    expect(screen.getByText('1 de 2 rotas')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Buscar rota'), 'amigos')
    expect(screen.getByText('Nenhuma rota com estes filtros.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('link', { name: 'Limpar filtros' }))
    expect(names()).toHaveLength(2)
  })

  it('a consulta avisa que repete e abre o detalhe', async () => {
    await render(<ApmTab />)
    await openView('Consultas ao banco')
    const card = await screen.findByRole('button', { name: query.name })
    expect(within(card).getByText('Repete até 14 vezes num pedido')).toBeOnTheScreen()
    await fireEvent.press(card)
    expect(mockPush).toHaveBeenCalledWith('/admin/desempenho/consultas?item=00000000000000ab&periodo=6h')
  })

  it('as telas aparecem pelo nome que a pessoa conhece', async () => {
    await render(<ApmTab />)
    await openView('Telas do app')
    expect(await screen.findByRole('button', { name: 'Página aberta (conversa, amigos e outras)' })).toBeOnTheScreen()
    expect(screen.getByText('Navegador, Outra versão')).toBeOnTheScreen()
  })

  it('falhou: diz o que faltou e tenta de novo', async () => {
    jest.mocked(api.fetchEndpoints).mockRejectedValueOnce(new Error('rede'))
    await render(<ApmTab />)
    await openView('Rotas')
    expect(await screen.findByText('Não deu para carregar as rotas.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByText('2 rotas')).toBeOnTheScreen()
  })

  it('sem nenhuma rota: explica de onde vêm os dados', async () => {
    jest.mocked(api.fetchEndpoints).mockResolvedValue({ ...summary, endpoints: [] })
    await render(<ApmTab />)
    await openView('Rotas')
    expect(await screen.findByText('Nenhuma rota usada neste período')).toBeOnTheScreen()
  })
})
