import * as SecureStore from 'expo-secure-store'
import { useUnreadStore } from './unreadStore'

const state = () => useUnreadStore.getState()

jest.mock('expo-secure-store')

describe('unreadStore (servidores e canais, só neste aparelho)', () => {
  beforeEach(() => useUnreadStore.setState(useUnreadStore.getInitialState(), true))

  it('add conta no canal e no servidor', () => {
    state().add('c1', 's1')
    state().add('c1', 's1')
    state().add('c2', 's1')
    expect(state().byChannel).toEqual({ c1: 2, c2: 1 })
    expect(state().byServer).toEqual({ s1: 3 })
  })

  it('mensagem sem servidor conhecido conta só no canal', () => {
    state().add('c1', null)
    expect(state().byChannel).toEqual({ c1: 1 })
    expect(state().byServer).toEqual({})
  })

  it('clearChannel zera o canal e desconta do servidor, sem passar de zero', () => {
    state().add('c1', 's1')
    state().add('c1', 's1')
    state().add('c2', 's1')
    state().clearChannel('c1', 's1')
    expect(state().byChannel.c1).toBeUndefined()
    expect(state().byServer.s1).toBe(1)
    state().clearChannel('c2', 's1')
    expect(state().byServer.s1).toBeUndefined()
  })

  it('clearChannel de canal sem não lida não mexe em nada', () => {
    state().add('c1', 's1')
    state().clearChannel('zzz', 's1')
    expect(state().byServer.s1).toBe(1)
  })

  it('menção soma à parte: canal silenciado não acende a bolinha, mas mostra o número; abrir zera os dois', () => {
    state().add('c1', 's1', { unread: false, mention: true })
    expect(state().byServer).toEqual({})
    expect(state().mentionsByServer).toEqual({ s1: 1 })
    state().add('c1', 's1', { unread: true, mention: true })
    state().clearChannel('c1', 's1')
    expect(state()).toMatchObject({ byChannel: {}, byServer: {}, mentionsByChannel: {}, mentionsByServer: {} })
  })

  it('marcar o servidor como lido zera os canais dele, mesmo sem a lista de canais carregada, e só os dele', () => {
    state().add('c1', 's1')
    state().add('c2', 's1', { unread: true, mention: true })
    state().add('c3', 's2')
    state().forgetServer('s1')
    expect(state()).toMatchObject({ byChannel: { c3: 1 }, byServer: { s2: 1 }, mentionsByChannel: {}, mentionsByServer: {} })
  })

  it('o que ficou guardado volta na próxima abertura; estragado, começa do zero', () => {
    state().add('c1', 's1')
    state().save()
    const saved = jest.mocked(SecureStore.setItemAsync).mock.lastCall?.[1] ?? ''
    const reopen = (value: string) => {
      jest.mocked(SecureStore.getItem).mockReturnValue(value)
      let fresh = useUnreadStore
      jest.isolateModules(() => {
        fresh = (require('./unreadStore') as typeof import('./unreadStore')).useUnreadStore
      })
      return fresh.getState()
    }
    expect(reopen(saved)).toMatchObject({ byChannel: { c1: 1 }, byServer: { s1: 1 } })
    expect(reopen('"lixo"')).toMatchObject({ byChannel: {}, byServer: {} })
  })

  it('reset limpa tudo (logout)', () => {
    state().add('c1', 's1')
    state().reset()
    expect(state().byChannel).toEqual({})
    expect(state().byServer).toEqual({})
  })
})
