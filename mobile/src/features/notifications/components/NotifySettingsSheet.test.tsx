import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { setChannelNotifySettings, setServerNotifySettings } from '../api/notificationSettings'
import { useNotifySettingsStore } from '../store/notifySettingsStore'
import { muteLabel, NotifySettingsSheet } from './NotifySettingsSheet'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../api/notificationSettings', () => ({ getNotifySettings: jest.fn(), setServerNotifySettings: jest.fn(), setChannelNotifySettings: jest.fn() }))

const echo = (_s: string, a: unknown, b?: unknown) => Promise.resolve((b ?? a) as never)

beforeEach(() => {
  jest.clearAllMocks()
  useNotifySettingsStore.getState().reset()
  useToastStore.setState({ current: null })
  jest.mocked(setServerNotifySettings).mockImplementation(echo)
  jest.mocked(setChannelNotifySettings).mockImplementation((s, c, settings) => Promise.resolve(settings))
})

describe('NotifySettingsSheet', () => {
  it('servidor: silenciar por 1 hora mostra até quando e Reativar volta', async () => {
    useNotifySettingsStore.getState().openModal({ serverId: 's1', name: 'Sala' })
    await render(<NotifySettingsSheet />)
    expect(screen.getByText('Notificações — Sala')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Por 1 hora' }))
    await waitFor(() => expect(screen.getByText(/^Silenciado até /)).toBeOnTheScreen())
    expect(jest.mocked(setServerNotifySettings).mock.calls[0][1]).toEqual(expect.objectContaining({ muted: true }))
    await fireEvent.press(screen.getByRole('button', { name: 'Reativar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Por 1 hora' })).toBeOnTheScreen())
    expect(screen.getByLabelText('Ignorar @all e @here')).toBeOnTheScreen()
  })

  it('canal: nível "Só @menções", sem os interruptores do servidor', async () => {
    useNotifySettingsStore.getState().openModal({ serverId: 's1', channelId: 'c1', name: 'geral' })
    await render(<NotifySettingsSheet />)
    expect(screen.getByText('Notificações — #geral')).toBeOnTheScreen()
    expect(screen.queryByLabelText('Ignorar @all e @here')).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: 'Só @menções' }))
    await waitFor(() => expect(screen.getByRole('radio', { name: 'Só @menções' })).toBeChecked())
    expect(setChannelNotifySettings).toHaveBeenCalledWith('s1', 'c1', expect.objectContaining({ level: 'mentions' }))
  })

  it('falha ao salvar vira aviso', async () => {
    jest.mocked(setServerNotifySettings).mockRejectedValue(new Error('Sem conexão'))
    useNotifySettingsStore.getState().openModal({ serverId: 's1', name: 'Sala' })
    await render(<NotifySettingsSheet />)
    await fireEvent.press(screen.getByRole('button', { name: 'Até eu reativar' }))
    await waitFor(() => expect(useToastStore.getState().current?.text).toBe('Sem conexão'))
  })

  it('texto do prazo: hoje só a hora; outro dia com a data; sem prazo, até reativar', () => {
    const now = new Date(2026, 11, 4, 10, 0)
    expect(muteLabel({ muted: true, muted_until: new Date(2026, 11, 4, 14, 30).toISOString(), level: 'all', suppress_everyone: false }, now)).toBe('Silenciado até 14:30.')
    expect(muteLabel({ muted: true, muted_until: new Date(2026, 11, 5, 9, 5).toISOString(), level: 'all', suppress_everyone: false }, now)).toBe('Silenciado até 05/12/2026 09:05.')
    expect(muteLabel({ muted: true, muted_until: null, level: 'all', suppress_everyone: false }, now)).toBe('Silenciado até você reativar.')
  })

  it('tópico: sem # no nome e os textos falam dele', async () => {
    useNotifySettingsStore.getState().openModal({ serverId: 's1', channelId: 't1', name: 'Raid', kind: 'topic' })
    await render(<NotifySettingsSheet />)
    expect(screen.getByText('Notificações — Raid')).toBeOnTheScreen()
    expect(screen.getByText('Silenciar tópico')).toBeOnTheScreen()
    expect(screen.getByText('"Todas as mensagens" usa a opção do canal.')).toBeOnTheScreen()
  })
})
