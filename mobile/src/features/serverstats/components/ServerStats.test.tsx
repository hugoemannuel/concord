import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { fetchServerStats, type ServerStats } from '../api/serverStats'
import { ServerStatsSection } from './ServerStatsSection'

jest.mock('../api/serverStats', () => ({ fetchServerStats: jest.fn() }))

const total = (value: number, previous: number | null = null) => ({ value, previous })
const day = (d: string, messages: number) => ({ day: d, messages, active: 5, joins: 1, leaves: 0, voice_seconds: 7200 })
const stats = (over: Partial<ServerStats> = {}): ServerStats => ({
  days: 30,
  from: '2026-11-24',
  to: '2026-12-23',
  since: '2026-12-01',
  min_people: 3,
  members: total(120, 100),
  joins: total(20),
  leaves: total(2),
  messages: total(900, 450),
  active: total(12),
  voice_seconds: total(36000),
  series: [day('2026-12-22', 10), day('2026-12-23', 20)],
  channels: [{ id: 'c1', name: 'geral', type: 'text', people: 9, messages: 400, voice_seconds: 0 }],
  hours: Array.from({ length: 24 }, (_, h) => (h === 21 ? 6 : null)),
  newcomers: null,
  ...over
})

describe('Estatísticas do servidor', () => {
  it('totais, gráficos, horários e canais; trocar o período busca de novo', async () => {
    jest.mocked(fetchServerStats).mockResolvedValue(stats())
    await render(<ServerStatsSection serverId="s1" />)
    await act(async () => {})
    expect(fetchServerStats).toHaveBeenCalledWith('s1', 30)
    expect(screen.getByText('120')).toBeOnTheScreen()
    expect(screen.getByText('Mais movimento às 21h: 6 pessoas ativas, em média.')).toBeOnTheScreen()
    expect(screen.getByText('9 pessoas · 400 mensagens')).toBeOnTheScreen()
    expect(screen.getByLabelText('Mensagens por dia')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: '7 dias' }))
    await act(async () => {})
    expect(fetchServerStats).toHaveBeenLastCalledWith('s1', 7)
  })

  it('tocar no gráfico mostra o dia e o valor', async () => {
    jest.mocked(fetchServerStats).mockResolvedValue(stats())
    await render(<ServerStatsSection serverId="s1" />)
    await act(async () => {})
    const chart = screen.getByLabelText('Mensagens por dia')
    await fireEvent(chart, 'layout', { nativeEvent: { layout: { width: 300, height: 140 } } })
    await fireEvent.press(chart, { nativeEvent: { locationX: 290 } })
    expect(screen.getByText('Mensagens 20')).toBeOnTheScreen()
  })

  it('os mesmos números em tabela: os dias, do mais novo para o mais antigo, e os horários', async () => {
    jest.mocked(fetchServerStats).mockResolvedValue(stats())
    await render(<ServerStatsSection serverId="s1" />)
    await act(async () => {})
    expect(screen.queryByLabelText('Números de cada dia')).toBeNull()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver os dias em tabela' }))
    const days = screen.getAllByLabelText(/Mensagens: /).map((row) => row.props.accessibilityLabel as string)
    expect(days).toHaveLength(2)
    expect(days[0]).toContain('Mensagens: 20, Pessoas ativas: 5, Voz: 2 h, Entradas: 1, Saídas: 0')
    await fireEvent.press(screen.getByRole('button', { name: 'Ver os horários em tabela' }))
    expect(screen.getByLabelText('21h, Pessoas ativas, em média: 6')).toBeOnTheScreen()
    expect(screen.getAllByLabelText(/Pessoas ativas, em média: menos de 3 pessoas/)).toHaveLength(23)
  })

  it('servidor parado e falha de rede', async () => {
    const quiet = { day: '2026-12-23', messages: 0, active: 0, joins: 0, leaves: 0, voice_seconds: 0 }
    jest.mocked(fetchServerStats).mockRejectedValueOnce(new Error('x')).mockResolvedValue(stats({ series: [quiet] }))
    await render(<ServerStatsSection serverId="s1" />)
    await act(async () => {})
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }))
    await act(async () => {})
    expect(screen.getByText('Ainda não há o que mostrar')).toBeOnTheScreen()
  })
})
