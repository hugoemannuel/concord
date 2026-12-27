import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { getWelcome } from '../../boasvindas/api/boasVindas'
import { BoasVindasHost } from '../../boasvindas/components/BoasVindasHost'
import { useBoasVindasStore } from '../../boasvindas/store/boasVindasStore'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useSelectedServerStore } from '../../servers/store/selectedServerStore'
import { useServersStore } from '../../servers/store/serversStore'
import { answerOfficialIntro, getOfficialServer, joinOfficialServer, type OfficialServer } from '../api/officialServer'
import { useOfficialServerStore } from '../store/officialServerStore'
import { OfficialIntroHost } from './OfficialIntroHost'
import { OfficialServerButton } from './OfficialServerButton'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
const mockDismissTo = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ dismissTo: mockDismissTo, push: jest.fn() }) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: () => () => {} }))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: () => () => {} }))
jest.mock('../api/officialServer', () => ({ getOfficialServer: jest.fn(), joinOfficialServer: jest.fn(), answerOfficialIntro: jest.fn() }))
jest.mock('../../boasvindas/api/boasVindas', () => ({ getWelcome: jest.fn() }))

const official: OfficialServer = { server_id: 's1', name: 'Salinha Oficial', icon_url: null, member_count: 1234, level: 3, is_member: true, intro_pending: true }
const outside = { ...official, is_member: false, intro_pending: false }
const button = (name: string) => screen.getByRole('button', { name })
const press = (name: string) => act(async () => fireEvent.press(button(name)))
const toast = () => useToastStore.getState().current

beforeEach(() => {
  jest.clearAllMocks()
  useOfficialServerStore.getState().reset()
  useBoasVindasStore.getState().reset()
  useToastStore.setState({ current: null })
  useServersStore.setState({ servers: [{ id: 's1', name: 'Salinha Oficial', owner_id: 'dono', official: true }, { id: 's2', name: 'Turma', owner_id: 'eu' }], channelsByServer: {} })
  jest.mocked(getOfficialServer).mockResolvedValue(official)
  jest.mocked(getWelcome).mockResolvedValue({ enabled: true, show: true, rules_pending: true, completed: false, message: 'Que bom que você veio', channel_ids: [], rules: ['Respeito'], rules_version: 1, questions: [], answers: {} })
})

const visit = (serverId: string) => act(async () => useBoasVindasStore.getState().load(serverId))
const hosts = () =>
  render(
    <>
      <BoasVindasHost />
      <OfficialIntroHost />
    </>
  )

describe('a primeira vez no servidor oficial', () => {
  it('a janela vem antes das boas-vindas; continuar abre as boas-vindas', async () => {
    await hosts()
    await visit('s1')
    expect(await screen.findByText('Este é o servidor oficial da Salinha')).toBeOnTheScreen()
    expect(screen.getByText('1.234 pessoas')).toBeOnTheScreen()
    expect(screen.queryByText('Que bom que você veio')).toBeNull()

    jest.mocked(answerOfficialIntro).mockResolvedValue({ ...official, intro_pending: false })
    await press('Continuar no servidor')
    expect(answerOfficialIntro).toHaveBeenCalledWith(true)
    expect(screen.queryByText('Este é o servidor oficial da Salinha')).toBeNull()
    expect(screen.getByText('Que bom que você veio')).toBeOnTheScreen()
  })

  it('sair tira o servidor da lista e ensina a voltar', async () => {
    jest.mocked(answerOfficialIntro).mockResolvedValue(outside)
    await hosts()
    await visit('s1')
    await press('Sair do servidor')
    expect(useServersStore.getState().servers.map((s) => s.id)).toEqual(['s2'])
    expect(toast()?.text).toContain('rank de servidores')
  })

  it('sem conexão, a janela continua e nada muda', async () => {
    jest.mocked(answerOfficialIntro).mockRejectedValue(new Error('Sem conexão'))
    await hosts()
    await visit('s1')
    await press('Sair do servidor')
    expect(screen.getByText('Este é o servidor oficial da Salinha')).toBeOnTheScreen()
    expect(useServersStore.getState().servers).toHaveLength(2)
    expect(toast()?.tone).toBe('error')
  })

  it('nos outros servidores, nem pergunta', async () => {
    await hosts()
    await visit('s2')
    expect(getOfficialServer).not.toHaveBeenCalled()
    expect(screen.getByText('Que bom que você veio')).toBeOnTheScreen()
  })
})

describe('OfficialServerButton', () => {
  it('sem servidor oficial, não aparece', async () => {
    jest.mocked(getOfficialServer).mockResolvedValue(null)
    await render(<OfficialServerButton />)
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('quem saiu entra de novo e cai no servidor', async () => {
    const load = jest.fn().mockResolvedValue(undefined)
    const fetchSettings = jest.fn().mockResolvedValue(undefined)
    useServersStore.setState({ load })
    useNotifySettingsStore.setState({ fetchSettings })
    jest.mocked(getOfficialServer).mockResolvedValue(outside)
    jest.mocked(joinOfficialServer).mockResolvedValue({ ...official, intro_pending: false })
    await render(<OfficialServerButton />)
    await press('Entrar em Salinha Oficial')
    await waitFor(() => expect(mockDismissTo).toHaveBeenCalledWith('/'))
    expect(load).toHaveBeenCalled()
    expect(fetchSettings).toHaveBeenCalled()
    expect(useSelectedServerStore.getState().serverId).toBe('s1')
  })

  it('quem está nele só abre; banido fica sabendo', async () => {
    await render(<OfficialServerButton />)
    await press('Abrir Salinha Oficial')
    expect(joinOfficialServer).not.toHaveBeenCalled()
    expect(mockDismissTo).toHaveBeenCalledTimes(1)

    await act(async () => useOfficialServerStore.setState({ server: outside }))
    jest.mocked(joinOfficialServer).mockRejectedValue(Object.assign(new Error('banned'), { code: 'banned' }))
    await press('Entrar em Salinha Oficial')
    expect(toast()?.text).toBe('Você foi banido deste servidor.')
    expect(mockDismissTo).toHaveBeenCalledTimes(1)
  })
})
