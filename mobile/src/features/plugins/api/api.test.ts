import { request } from '../../../shared/api/client'
import * as authoring from './authoring'
import { sendPluginMessage } from './messages'
import * as plugins from './plugins'
import * as review from './review'
import * as storage from './storage'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn() }))

const mocked = jest.mocked(request)
const answers = (value: unknown) => mocked.mockResolvedValue(value as never)
const sent = (): [string, string | undefined, unknown] => {
  const [path, options] = mocked.mock.lastCall as [string, RequestInit | undefined]
  return [path, options?.method, options?.body ? JSON.parse(options.body as string) : undefined]
}

beforeEach(() => {
  mocked.mockReset()
  answers({ id: 'p1' })
})

describe('fichas', () => {
  it('servidor antigo, sem os campos novos: vira plugin por URL sem permissão', async () => {
    answers([{ id: 'p1', enabled: true }])
    expect((await plugins.fetchServerPlugins('s1'))[0]).toMatchObject({ source: 'url', permissions: [], granted: [], review_version: null })
    expect(sent()[0]).toBe('/servers/s1/plugins?hosted=1')
  })

  it('permissão que este app não conhece não aparece como aceita', async () => {
    answers({ id: 'p1', permissions: ['contexto', 'camera'] })
    expect((await plugins.fetchPlugin('p1')).permissions).toEqual(['contexto'])
  })
})

describe('rotas', () => {
  it.each<[string, () => Promise<unknown>, [string, string | undefined, unknown]]>([
    ['vitrine', () => (answers([]), plugins.fetchCatalog()), ['/plugins?hosted=1', undefined, undefined]],
    ['meus', () => (answers([]), authoring.fetchMyPlugins()), ['/plugins/mine', undefined, undefined]],
    ['onde instalar', () => plugins.fetchInstallTargets('p1'), ['/plugins/p1/servers', undefined, undefined]],
    ['instalar', () => plugins.installPlugin('s1', 'p1'), ['/servers/s1/plugins/p1', 'PUT', undefined]],
    ['desinstalar', () => plugins.uninstallPlugin('s1', 'p1'), ['/servers/s1/plugins/p1', 'DELETE', undefined]],
    ['ligar', () => plugins.setPluginEnabled('s1', 'p1', true, ['avisos']), ['/servers/s1/plugins/p1/me', 'PUT', { enabled: true, permissions: ['avisos'] }]],
    ['apagar', () => authoring.deletePlugin('p1'), ['/plugins/p1', 'DELETE', undefined]],
    ['link', () => authoring.setPluginLink('p1', true), ['/plugins/p1', 'PATCH', { link_enabled: true }]],
    ['pedir vitrine', () => authoring.requestListing('p1'), ['/plugins/p1/listing', 'POST', undefined]],
    ['desistir', () => authoring.cancelListing('p1'), ['/plugins/p1/listing', 'DELETE', undefined]],
    ['denunciar', () => review.reportPlugin('p1', 'golpe', 'x'), ['/plugins/p1/reports', 'POST', { reason: 'golpe', details: 'x' }]],
    ['mensagem', () => sendPluginMessage('c1', '/tts oi'), ['/channels/c1/messages', 'POST', { content: '/tts oi' }]]
  ])('%s', async (_, call, expected) => {
    await call()
    expect(sent()).toEqual(expected)
  })

  it('armazenamento: chave, escopo e versão esperada', async () => {
    const slot = { serverId: 's1', pluginId: 'p1', key: 'a:b', scope: 'me' as const }
    const path = '/servers/s1/plugins/p1/storage/a%3Ab?scope=me'
    await storage.readStorage(slot)
    expect(sent()).toEqual([path, undefined, undefined])
    await storage.writeStorage(slot, [1], 0)
    expect(sent()).toEqual([path, 'PUT', { value: [1], if_version: 0 }])
    await storage.deleteStorage(slot)
    expect(sent()).toEqual([path, 'DELETE', undefined])
  })
})
