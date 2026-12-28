import * as SecureStore from 'expo-secure-store'
import { useSelectedServerStore } from './selectedServerStore'

jest.mock('expo-secure-store')

const store = () => useSelectedServerStore.getState()

/** Abre o app de novo com o que ficou guardado. */
function reopen(saved: string | null) {
  jest.mocked(SecureStore.getItem).mockReturnValue(saved)
  let fresh = useSelectedServerStore
  jest.isolateModules(() => {
    fresh = (require('./selectedServerStore') as typeof import('./selectedServerStore')).useSelectedServerStore
  })
  return fresh
}

describe('selectedServerStore', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    store().reset()
  })

  it('sem escolha nenhuma, a lista carregada abre o primeiro servidor', () => {
    expect(store().serverId).toBeNull()
    store().ensureSelection(['a', 'b'])
    expect(store().serverId).toBe('a')
  })

  // Regressão: null queria dizer "DMs" e "nada escolhido"; a cada reconexão a lista recarregava e a pessoa que
  // estava nas DMs ia parar no primeiro servidor.
  it('quem escolheu as DMs fica nas DMs quando a lista de servidores recarrega', () => {
    store().select('a')
    store().select(null)
    store().ensureSelection(['a', 'b'])
    expect(store().serverId).toBeNull()
  })

  it('mantém a escolha que ainda existe', () => {
    store().select('b')
    store().ensureSelection(['a', 'b'])
    expect(store().serverId).toBe('b')
  })

  it('o servidor aberto sumiu (saiu, foi removido): vai para o primeiro; sem nenhum, DMs', () => {
    store().select('x')
    store().ensureSelection(['a'])
    expect(store().serverId).toBe('a')
    store().ensureSelection([])
    expect(store().serverId).toBeNull()
  })

  it('a escolha vale na próxima abertura, as DMs inclusive; guardado estragado conta como sem escolha', () => {
    store().select('b')
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('salinha.selected-server', '{"serverId":"b"}')
    expect(reopen('{"serverId":"b"}').getState()).toMatchObject({ serverId: 'b', chosen: true })
    expect(reopen('{"serverId":null}').getState()).toMatchObject({ serverId: null, chosen: true })
    expect(reopen('{quebrado').getState()).toMatchObject({ serverId: null, chosen: false })
  })

  it('saiu da conta: apaga a escolha guardada', () => {
    store().select('b')
    store().reset()
    expect(store()).toMatchObject({ serverId: null, chosen: false })
    expect(SecureStore.deleteItemAsync).toHaveBeenLastCalledWith('salinha.selected-server')
  })
})
