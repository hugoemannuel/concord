import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ request: vi.fn() }))
vi.mock('../../../shared/api/client', () => ({ request: h.request }))

import * as authoring from './authoring'
import { sendPluginMessage } from './messages'
import * as plugins from './plugins'
import * as review from './review'
import * as storage from './storage'

const source = { html: '<p>', name: 'n', description: 'd', icon: 'dado' as const, permissions: ['avisos' as const] }
const sent = (): [string, string | undefined, unknown] => {
  const [path, options] = h.request.mock.lastCall as [string, RequestInit | undefined]
  return [path, options?.method, options?.body ? JSON.parse(options.body as string) : undefined]
}

beforeEach(() => h.request.mockReset().mockResolvedValue({ id: 'p1' }))

describe('fichas', () => {
  it('servidor antigo, sem os campos novos: vira plugin por URL sem permissão', async () => {
    h.request.mockResolvedValue([{ id: 'p1', enabled: true }])
    expect((await plugins.fetchServerPlugins('s1'))[0]).toMatchObject({
      source: 'url',
      permissions: [],
      granted: [],
      review_version: null
    })
    expect(sent()[0]).toBe('/servers/s1/plugins?hosted=1')
  })

  it('permissão que este app não conhece não aparece como aceita', async () => {
    h.request.mockResolvedValue({ id: 'p1', permissions: ['contexto', 'camera'] })
    expect((await plugins.fetchPlugin('p1')).permissions).toEqual(['contexto'])
  })
})

describe('rotas', () => {
  it.each<[string, () => Promise<unknown>, [string, string | undefined, unknown]]>([
    ['vitrine', () => (h.request.mockResolvedValue([]), plugins.fetchCatalog()), ['/plugins?hosted=1', undefined, undefined]],
    ['meus', () => (h.request.mockResolvedValue([]), authoring.fetchMyPlugins()), ['/plugins/mine', undefined, undefined]],
    ['onde instalar', () => plugins.fetchInstallTargets('p1'), ['/plugins/p1/servers', undefined, undefined]],
    ['instalar', () => plugins.installPlugin('s1', 'p1'), ['/servers/s1/plugins/p1', 'PUT', undefined]],
    ['desinstalar', () => plugins.uninstallPlugin('s1', 'p1'), ['/servers/s1/plugins/p1', 'DELETE', undefined]],
    ['ligar', () => plugins.setPluginEnabled('s1', 'p1', true, ['avisos']), ['/servers/s1/plugins/p1/me', 'PUT', { enabled: true, permissions: ['avisos'] }]],
    ['criar', () => authoring.createPlugin(source), ['/plugins', 'POST', { source: 'hosted', ...source }]],
    ['publicar', () => authoring.publishVersion('p1', source), ['/plugins/p1/versions', 'POST', { source: 'hosted', ...source }]],
    ['apagar', () => authoring.deletePlugin('p1'), ['/plugins/p1', 'DELETE', undefined]],
    ['link', () => authoring.setPluginLink('p1', true), ['/plugins/p1', 'PATCH', { link_enabled: true }]],
    ['pedir vitrine', () => authoring.requestListing('p1'), ['/plugins/p1/listing', 'POST', undefined]],
    ['desistir', () => authoring.cancelListing('p1'), ['/plugins/p1/listing', 'DELETE', undefined]],
    ['versões', () => authoring.fetchVersions('p1'), ['/plugins/p1/versions', undefined, undefined]],
    ['versão', () => authoring.fetchVersion('p1', 2), ['/plugins/p1/versions/2', undefined, undefined]],
    ['prévia', () => authoring.createPreview(source), ['/plugins/preview', 'POST', { html: '<p>', permissions: ['avisos'], test: false }]],
    ['revisar', () => review.reviewPlugin('p1', { status: 'approved', version: 2 }), ['/plugins/p1/review', 'PATCH', { status: 'approved', version: 2 }]],
    ['buscar', () => (h.request.mockResolvedValue([]), review.searchPlugins('a&b')), ['/plugins/review/search?q=a%26b', undefined, undefined]],
    ['resolver', () => review.resolvePluginReports('p1'), ['/plugins/p1/reports/resolve', 'POST', undefined]],
    ['denunciar', () => review.reportPlugin('p1', 'golpe', 'x'), ['/plugins/p1/reports', 'POST', { reason: 'golpe', details: 'x' }]],
    ['mensagem', () => sendPluginMessage('c1', '/tts oi'), ['/channels/c1/messages', 'POST', { content: '/tts oi' }]]
  ])('%s', async (_, call, expected) => {
    await call()
    expect(sent()).toEqual(expected)
  })

  it('fila do time lê as fichas', async () => {
    h.request.mockResolvedValue({ pending: [{ id: 'p1' }], reports: [] })
    expect((await review.fetchReviewQueue()).pending[0]).toMatchObject({ id: 'p1', permissions: [] })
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
