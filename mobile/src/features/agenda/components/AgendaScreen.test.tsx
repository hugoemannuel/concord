import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { pullToRefresh } from '../../../../tests/mocks/pull'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import type { Message } from '../../chat/api/messages'
import { listMessageFavorites } from '../../messageFavorites/api/messageFavorites'
import * as api from '../api/agenda'
import { unseenFailures, unseenReminders } from '../lib/agendaAlerts'
import { dateField } from '../lib/quickTimes'
import { useAgendaStore } from '../store/agendaStore'
import { AgendaScreen, type AgendaTab } from './AgendaScreen'
import { ReminderSheet } from './ReminderSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/agenda')
jest.mock('../../messageFavorites/api/messageFavorites')
const server = jest.mocked(api)

const inDays = (days: number): string => new Date(Date.now() + days * 86_400_000).toISOString()
const reminder = (over: Partial<api.MessageReminder> = {}): api.MessageReminder => ({
  id: 'r1',
  message_id: 'm1',
  remind_at: inDays(3),
  state: 'ok',
  message: { id: 'm1', channel_id: 'c1', content: 'reunião', author: { display_name: 'Caio' } } as unknown as Message,
  origin: { server_name: 'Salinha', channel_name: 'geral' },
  ...over
})
const scheduled = (over: Partial<api.ScheduledMessage> = {}): api.ScheduledMessage => ({ id: 's1', channel_id: 'c1', content: 'oi gente', send_at: inDays(2), status: 'pending', origin: { channel_name: 'geral' }, ...over })

const onOpen = jest.fn()
const show = (tab: AgendaTab, lists: { reminders?: api.MessageReminder[]; scheduled?: api.ScheduledMessage[] } = {}) => {
  useAgendaStore.setState({ reminders: [], scheduled: [], loaded: true, failed: false, ...lists })
  // Ver os avisos recarrega a lista: o servidor devolve a mesma, já vista.
  if (unseenReminders(lists.reminders ?? []).length) server.listReminders.mockResolvedValueOnce((lists.reminders ?? []).map((r) => ({ ...r, seen_at: 'x' })))
  if (unseenFailures(lists.scheduled ?? []).length) server.listScheduled.mockResolvedValueOnce((lists.scheduled ?? []).map((m) => ({ ...m, seen_at: 'x' })))
  return render(<AgendaScreen initialTab={tab} onBack={jest.fn()} onOpenReminder={onOpen} />)
}
const press = (name: string) => fireEvent.press(screen.getByLabelText(name))
const toast = () => useToastStore.getState().current?.text

beforeEach(() => {
  jest.resetAllMocks()
  server.listReminders.mockResolvedValue([])
  server.listScheduled.mockResolvedValue([])
  server.seeReminders.mockResolvedValue(undefined)
  server.seeScheduled.mockResolvedValue(undefined)
  useToastStore.setState({ current: null })
})

describe('Lembretes', () => {
  it('puxar para atualizar traz o lembrete marcado em outro aparelho', async () => {
    await show('lembretes')
    server.listReminders.mockResolvedValue([reminder()])
    await pullToRefresh('agenda-lista')
    expect(screen.getByText('Caio: reunião')).toBeOnTheScreen()
    expect(server.listScheduled).toHaveBeenCalled()
  })

  it('mostra a mensagem, abre no chat e apaga', async () => {
    server.deleteReminder.mockResolvedValue(undefined)
    await show('lembretes', { reminders: [reminder()] })
    expect(screen.getByText('#geral · Salinha')).toBeOnTheScreen()
    await press('Ir para a mensagem')
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: 'r1' }))
    await press('Apagar lembrete')
    await waitFor(() => expect(screen.getByText(/Nenhum lembrete marcado/)).toBeOnTheScreen())
    expect(server.deleteReminder).toHaveBeenCalledWith('r1')
  })

  it('já avisou e a mensagem foi apagada: conta como visto, diz isso e não abre', async () => {
    await show('lembretes', { reminders: [reminder({ state: 'deleted', message: undefined, fired_at: inDays(-0.01) })] })
    expect(server.seeReminders).toHaveBeenCalled()
    expect(screen.getByText(/foi apagada/)).toBeOnTheScreen()
    expect(screen.queryByLabelText('Ir para a mensagem')).toBeNull()
  })

  it('lembrar de novo pelo atalho', async () => {
    server.moveReminder.mockResolvedValue(undefined)
    await show('lembretes', { reminders: [reminder({ fired_at: inDays(-1), seen_at: 'x' })] })
    await press('Lembrar de novo')
    await fireEvent.press(screen.getByText('Em 20 minutos'))
    await waitFor(() => expect(server.moveReminder).toHaveBeenCalled())
    const at = Date.parse(server.moveReminder.mock.calls[0][1])
    expect(Math.abs(at - Date.now() - 20 * 60_000)).toBeLessThan(5_000)
  })
})

describe('Agendadas', () => {
  it('a que não saiu diz por quê e deixa reagendar numa data digitada', async () => {
    server.updateScheduled.mockResolvedValue(undefined)
    await show('agendadas', { scheduled: [scheduled({ status: 'failed', fail_reason: 'slowmode' })] })
    expect(server.seeScheduled).toHaveBeenCalled()
    expect(screen.getByText(/Não foi enviada\. O canal está em modo lento/)).toBeOnTheScreen()
    await press('Reagendar')
    await fireEvent.changeText(screen.getByLabelText('Data'), '31022099')
    await press('Agendar')
    expect(screen.getByText('Confira a data e a hora.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Data'), dateField(new Date(Date.now() + 5 * 86_400_000)))
    await fireEvent.changeText(screen.getByLabelText('Hora'), '0930')
    await press('Agendar')
    await waitFor(() => expect(server.updateScheduled).toHaveBeenCalledWith('s1', { send_at: expect.any(String) }))
    expect(new Date(server.updateScheduled.mock.calls[0][1].send_at ?? '').getMinutes()).toBe(30)
  })

  it('editar e enviar agora; a recusa vira aviso', async () => {
    server.updateScheduled.mockResolvedValue(undefined)
    server.sendScheduledNow.mockRejectedValue(new ApiError(403, 'x', 'no_permission'))
    server.listScheduled.mockResolvedValue([scheduled()])
    await show('agendadas', { scheduled: [scheduled()] })
    await press('Editar texto')
    await fireEvent.changeText(screen.getByLabelText('Texto da mensagem'), 'oi, gente ')
    await press('Salvar')
    await waitFor(() => expect(server.updateScheduled).toHaveBeenCalledWith('s1', { content: 'oi, gente' }))
    await waitFor(() => expect(screen.queryByLabelText('Texto da mensagem')).toBeNull())
    await press('Enviar agora')
    await waitFor(() => expect(toast()).toBe('Você não pode mais mandar mensagem nesse canal ou tópico.'))
  })

  it('saindo agora não tem ações; vazia e com erro', async () => {
    await show('agendadas', { scheduled: [scheduled({ status: 'sending', origin: undefined })] })
    expect(screen.getByText('Conversa indisponível')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Enviar agora')).toBeNull()
    await act(async () => useAgendaStore.setState({ scheduled: [] }))
    expect(screen.getByText(/Nenhuma mensagem agendada/)).toBeOnTheScreen()
    await act(async () => useAgendaStore.setState({ failed: true }))
    await press('Tentar de novo')
    await waitFor(() => expect(server.listScheduled).toHaveBeenCalled())
  })

  it('troca de aba', async () => {
    await show('lembretes', { scheduled: [scheduled()] })
    await fireEvent.press(screen.getByRole('tab', { name: 'Agendadas' }))
    expect(screen.getByText('oi gente')).toBeOnTheScreen()
  })
})

describe('Favoritas', () => {
  it('abre a mensagem pelo mesmo caminho do lembrete', async () => {
    const message = { id: 'm9', author_id: 'u1', content: 'guardada', channel_id: 'c1', created_at: '2026-10-28T09:05:00Z' } as Message
    jest.mocked(listMessageFavorites).mockResolvedValue([{ message_id: 'm9', favorited_at: '', message, origin: { server_id: 's1', channel_name: 'geral' } }])
    await show('favoritas')
    await fireEvent.press(await screen.findByText('guardada'))
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ state: 'ok', message }))
  })
})

describe('ReminderSheet', () => {
  it('marca o lembrete; se já tem, mostra o horário e apaga', async () => {
    server.setReminder.mockResolvedValue(undefined)
    server.deleteReminder.mockResolvedValue(undefined)
    const onClose = jest.fn()
    useAgendaStore.setState({ reminders: [reminder()], loaded: true })
    await render(<ReminderSheet messageId="m1" onClose={onClose} />)
    expect(screen.getByText(/Lembrete marcado para/)).toBeOnTheScreen()
    await fireEvent.press(screen.getByText('Em 1 hora'))
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1))
    expect(server.setReminder).toHaveBeenCalledWith('m1', expect.any(String))
  })
})
