import { useAuthStore } from '../../auth/store/authStore'

import * as settingsApi from '../api/notificationSettings'
import { useNotifySettingsStore } from './notifySettingsStore'

jest.mock('../api/notificationSettings', () => ({ getNotifySettings: jest.fn(), setChannelNotifySettings: jest.fn(), setServerNotifySettings: jest.fn() }))
// As respostas do teste são parciais (como o servidor pode mandar): sem os tipos estritos da API.
const api = settingsApi as unknown as Record<keyof typeof settingsApi, jest.Mock>

const muted = { muted: true, level: 'all', suppress_everyone: false }

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(console, 'error').mockImplementation(() => {})
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  useNotifySettingsStore.getState().reset()
  useAuthStore.setState({ status: 'signedIn', accessToken: 'A', refreshToken: 'R1', user: { id: 'u1' } as never })
})

describe('notifySettingsStore.fetchSettings', () => {
  it('guarda servidores e canais (ausente vira vazio), mesmo com o token renovado no meio', async () => {
    api.getNotifySettings.mockImplementation(async () => {
      useAuthStore.setState({ accessToken: 'B', refreshToken: 'R2' })
      return { servers: { s1: muted } }
    })
    await useNotifySettingsStore.getState().fetchSettings()
    expect(useNotifySettingsStore.getState().servers).toEqual({ s1: muted })
    expect(useNotifySettingsStore.getState().channels).toEqual({})
  })

  it('sair da conta no meio descarta a resposta', async () => {
    api.getNotifySettings.mockImplementation(async () => {
      useAuthStore.setState({ status: 'signedOut', accessToken: null, refreshToken: null, user: null })
      return { servers: { s1: muted }, channels: { c1: muted } }
    })
    await useNotifySettingsStore.getState().fetchSettings()
    expect(useNotifySettingsStore.getState().servers).toEqual({})
    expect(useNotifySettingsStore.getState().channels).toEqual({})
  })

  it('erro só loga e mantém o que havia', async () => {
    useNotifySettingsStore.setState({ servers: { s1: muted } as never })
    api.getNotifySettings.mockRejectedValue(new Error('x'))
    await useNotifySettingsStore.getState().fetchSettings()
    expect(useNotifySettingsStore.getState().servers).toEqual({ s1: muted })
  })
})

describe('notifySettingsStore.handleWsEvent', () => {
  const on = { muted: true, muted_until: null, level: 'all', suppress_everyone: false }
  const off = { muted: false, muted_until: null, level: 'all', suppress_everyone: false }

  it('outro aparelho mudou: servidor e canal entram; voltar ao padrão tira da lista', () => {
    const store = useNotifySettingsStore.getState()
    store.handleWsEvent({ type: 'notification-settings:update', payload: { scope: 'server', id: 's1', settings: on } })
    store.handleWsEvent({ type: 'notification-settings:update', payload: { scope: 'channel', id: 'c1', settings: { level: 'mentions' } } })
    expect(useNotifySettingsStore.getState().servers.s1?.muted).toBe(true)
    expect(useNotifySettingsStore.getState().channels.c1?.level).toBe('mentions')
    store.handleWsEvent({ type: 'notification-settings:update', payload: { scope: 'server', id: 's1', settings: off } })
    expect(useNotifySettingsStore.getState().servers.s1).toBeUndefined()
  })

  it('outro evento ou sem dados: nada muda', () => {
    const store = useNotifySettingsStore.getState()
    store.handleWsEvent({ type: 'message:create', payload: { scope: 'server', id: 's1', settings: on } })
    store.handleWsEvent({ type: 'notification-settings:update', payload: { scope: 'server', id: 's1' } })
    store.handleWsEvent({ type: 'notification-settings:update', payload: null })
    store.handleWsEvent({ type: 'notification-settings:update', payload: { scope: 'outro', id: 's1', settings: on } })
    expect(useNotifySettingsStore.getState().servers).toEqual({})
    expect(useNotifySettingsStore.getState().channels).toEqual({})
  })
})
