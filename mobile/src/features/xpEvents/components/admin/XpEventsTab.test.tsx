import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import * as api from '../../api/xpEventsAdmin'
import type { AdminXpEvent, AdminXpOverview } from '../../lib/xpEventsAdmin'
import { useXpEventStore } from '../../store/xpEventStore'
import { XpEventsTab } from './XpEventsTab'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../../shared/store/toastStore', () => ({ showToast: jest.fn() }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../api/xpEventsAdmin')

const event = (over: Partial<AdminXpEvent> = {}): AdminXpEvent => ({
  id: 6,
  kind: 'happy_hour',
  percent: 200,
  starts_at: '2099-10-10T22:00:00Z',
  ends_at: '2099-10-11T01:00:00Z',
  manual: false,
  status: 'scheduled',
  ...over
})
const overview: AdminXpOverview = { active: event({ id: 5, kind: 'surpresa', status: 'active' }), upcoming: [event()], next_holiday: null, history: [] }

const button = (name: string) => screen.getByRole('button', { name })

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(api.fetchAdminXpEvents).mockResolvedValue(overview)
})

describe('XpEventsTab', () => {
  it('encerrar o ativo confirma com o nome dele', async () => {
    jest.mocked(api.cancelAdminXpEvent).mockResolvedValue(undefined)
    await render(<XpEventsTab />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Encerrar agora' }))
    expect(screen.getByText('Encerrar evento agora?')).toBeOnTheScreen()
    expect(screen.getAllByText('Evento Surpresa')).toHaveLength(2)
    expect(api.cancelAdminXpEvent).not.toHaveBeenCalled()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Encerrar agora' })[1])
    expect(api.cancelAdminXpEvent).toHaveBeenCalledWith(5)
    await waitFor(() => expect(api.fetchAdminXpEvents).toHaveBeenCalledTimes(2))
  })

  it('disparar agora manda sem data; coincidiu com outro, a folha diz e fica aberta', async () => {
    jest.mocked(api.createAdminXpEvent).mockRejectedValue(new ApiError(409, 'x'))
    await render(<XpEventsTab />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Novo evento' }))
    await fireEvent.press(screen.getByRole('radio', { name: '1 h' }))
    await fireEvent.press(button('Disparar agora'))
    expect(api.createAdminXpEvent).toHaveBeenCalledWith({ kind: 'happy_hour', starts_at: undefined, minutes: 60 })
    expect(await screen.findByText('A data escolhida coincide com um feriado ou outro evento.')).toBeOnTheScreen()
  })

  it('mudar a data de um agendado grava no mesmo evento', async () => {
    jest.mocked(api.updateAdminXpEvent).mockResolvedValue(event())
    await render(<XpEventsTab />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Alterar data' }))
    await fireEvent.changeText(screen.getByLabelText('Hora'), '')
    await fireEvent.press(button('Salvar alteração'))
    expect(screen.getByText('Informe uma data e hora válidas.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Hora'), '1030')
    await fireEvent.press(button('Salvar alteração'))
    expect(api.updateAdminXpEvent).toHaveBeenCalledWith(6, expect.objectContaining({ kind: 'happy_hour', minutes: 180 }))
  })

  it('o evento do app mudou: busca de novo sem ninguém tocar', async () => {
    await render(<XpEventsTab />)
    await screen.findByText('Evento Surpresa')
    await act(async () => useXpEventStore.setState({ active: event({ kind: 'maratona' }) }))
    await waitFor(() => expect(api.fetchAdminXpEvents).toHaveBeenCalledTimes(2))
  })
})
