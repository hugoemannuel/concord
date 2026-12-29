import { fireEvent, render, screen } from '@testing-library/react-native'
import * as api from '../api/apm'
import { query, queryDetail, route, routeDetail, screenDetail } from '../lib/apmFixtures'
import { apmDetail } from './ApmItem'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useIsFocused: () => true, router: { push: (href: string) => mockPush(href) } }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/ui/chart/LineChart', () => ({ LineChart: () => null }))
jest.mock('../api/apm')

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(api.fetchEndpointDetail).mockResolvedValue(routeDetail)
  jest.mocked(api.fetchQueryDetail).mockResolvedValue(queryDetail)
  jest.mocked(api.fetchRenderDetail).mockResolvedValue(screenDetail)
})

const open = (view: string, item: string) => {
  const { Component } = apmDetail(view)
  return render(<Component item={item} range="24h" />)
}

describe('item aberto na aba Desempenho', () => {
  it('a rota: erros por tipo, a repetição e a sequência do exemplo', async () => {
    await open('rotas', route.route)
    expect(api.fetchEndpointDetail).toHaveBeenCalledWith('range=24h&route=GET%20%2Fapi%2Fchannels%2F%3Aid%2Fmessages')
    expect(await screen.findByText('500: erro no servidor')).toBeOnTheScreen()
    // 8 erros, 7 com tipo: o que falta é da medição antiga.
    expect(screen.getByText('Sem detalhe (medição antiga)')).toBeOnTheScreen()
    expect(screen.getByText(/chegou a 14 vezes num pedido só/)).toBeOnTheScreen()

    await fireEvent.press(screen.getByRole('button', { name: '1,2 s, Mais lento' }))
    expect(screen.getByRole('button', { name: `${query.name}, 3 vezes, falhou, 150 ms` })).toBeOnTheScreen()
    await fireEvent(screen.getByLabelText('Juntar consultas iguais'), 'valueChange', false)
    expect(screen.getAllByRole('button', { name: new RegExp(`^${query.name}, .*50 ms$`) })).toHaveLength(3)
  })

  it('a faixa de tempo escolhida filtra os exemplos', async () => {
    await open('rotas', route.route)
    await screen.findByRole('button', { name: '1,2 s, Mais lento' })
    await fireEvent.press(screen.getByRole('radio', { name: 'Mais rápidos' }))
    expect(screen.getByText('Nenhum exemplo guardado nesta faixa de tempo.')).toBeOnTheScreen()
  })

  it('da consulta dá para ir à rota que a usa', async () => {
    await open('consultas', query.id)
    await fireEvent.press(await screen.findByRole('button', { name: route.route }))
    expect(mockPush).toHaveBeenCalledWith('/admin/desempenho/rotas?item=GET%20%2Fapi%2Fchannels%2F%3Aid%2Fmessages&periodo=24h')
  })

  it('a tela: o nome conhecido e os piores casos', async () => {
    await open('telas', 'AppShell')
    expect(await screen.findAllByText('Computador, 0.8.10')).toHaveLength(2)
    expect(screen.getByRole('header', { name: 'Página aberta (conversa, amigos e outras)' })).toBeOnTheScreen()
    expect(screen.getByText('Ao abrir')).toBeOnTheScreen()
  })

  it('visão desconhecida no endereço não quebra', () => {
    expect(apmDetail('xyz').title).toBe('Rota')
  })
})
