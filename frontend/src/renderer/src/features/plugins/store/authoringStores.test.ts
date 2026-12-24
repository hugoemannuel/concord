import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  createPlugin: vi.fn(),
  publishVersion: vi.fn(),
  fetchVersion: vi.fn(),
  fetchMyPlugins: vi.fn(),
  deletePlugin: vi.fn(),
  createPreview: vi.fn()
}))
const review = vi.hoisted(() => ({ fetchReviewQueue: vi.fn(), reviewPlugin: vi.fn(), resolvePluginReports: vi.fn() }))
vi.mock('../api/authoring', () => api)
vi.mock('../api/review', () => review)

import { testHosted } from '../lib/pluginFixture'
import { useMyPluginsStore } from './myPluginsStore'
import { editorDirty, EMPTY_SOURCE, usePluginEditorStore } from './pluginEditorStore'
import { reviewStat, usePluginReviewStore } from './pluginReviewStore'
import { usePluginsStore } from './pluginsStore'
import { usePluginTestStore } from './pluginTestStore'
import { resetPlugins } from './resetPlugins'

const source = { ...EMPTY_SOURCE, name: 'Bolão', description: 'd', html: '<p>oi</p>' }
const editor = usePluginEditorStore.getState

beforeEach(() => {
  for (const f of [...Object.values(api), ...Object.values(review)]) f.mockReset()
  useMyPluginsStore.setState({ plugins: [], failed: false })
  editor().close()
  usePluginTestStore.getState().stop()
})

describe('editor', () => {
  it('plugin novo: salvar cria, entra na lista e deixa de ter mudança', async () => {
    api.createPlugin.mockResolvedValue(testHosted({ id: 'p1' }))
    editor().openNew(source)
    expect(editorDirty(editor())).toBe(true)
    await editor().save()
    expect(api.createPlugin).toHaveBeenCalledWith(source)
    expect(editorDirty(editor())).toBe(false)
    expect(useMyPluginsStore.getState().plugins?.map((p) => p.id)).toEqual(['p1'])
  })

  it('o que a pessoa digitou enquanto salvava continua como mudança', async () => {
    let finish!: (p: unknown) => void
    api.createPlugin.mockReturnValue(new Promise((r) => (finish = r)))
    editor().openNew(source)
    const saving = editor().save()
    editor().change({ name: 'Bolão 2' })
    finish(testHosted({ id: 'p1' }))
    await saving
    expect(editor().draft?.name).toBe('Bolão 2')
    expect(editorDirty(editor())).toBe(true)
  })

  it('salvar um que já existe publica versão', async () => {
    const plugin = testHosted({ id: 'p1', version: 2 })
    api.fetchVersion.mockResolvedValue({ ...source, version: 2, size: 1, created_at: 't' })
    api.publishVersion.mockResolvedValue({ ...plugin, version: 3 })
    await editor().openPlugin(plugin)
    expect(api.fetchVersion).toHaveBeenCalledWith('p1', 2)
    expect(editorDirty(editor())).toBe(false)
    editor().change({ name: 'Outro' })
    expect((await editor().save()).version).toBe(3)
    expect(api.publishVersion).toHaveBeenCalledWith('p1', { ...source, name: 'Outro' })
  })

  it('abrir uma versão antiga já conta como mudança a salvar', async () => {
    api.fetchVersion.mockResolvedValue({ ...source, version: 1 })
    await editor().openPlugin(testHosted({ version: 2 }), 1)
    expect(editorDirty(editor())).toBe(true)
  })

  it('falha ao salvar: nada se perde', async () => {
    api.createPlugin.mockRejectedValue(new Error('x'))
    editor().openNew(source)
    await expect(editor().save()).rejects.toThrow()
    expect(editor().draft).toEqual(source)
    editor().close()
    await expect(editor().save()).rejects.toThrow()
    editor().change({ name: 'x' })
    expect(editor().draft).toBeNull()
  })

  it('a ficha que o servidor devolve vale no editor e na lista', () => {
    usePluginEditorStore.setState({ draft: source, plugin: testHosted({ id: 'p1' }) })
    editor().setPlugin(testHosted({ id: 'p1', link_enabled: true }))
    editor().setPlugin(testHosted({ id: 'p2' }))
    expect(editor().plugin).toMatchObject({ id: 'p1', link_enabled: true })
    expect(useMyPluginsStore.getState().plugins?.map((p) => p.id)).toEqual(['p2', 'p1'])
  })
})

describe('meus plugins', () => {
  it('carrega, marca a falha e apaga', async () => {
    api.fetchMyPlugins.mockRejectedValueOnce(new Error('x')).mockResolvedValueOnce([testHosted({ id: 'p1' })])
    await useMyPluginsStore.getState().load()
    expect(useMyPluginsStore.getState().failed).toBe(true)
    await useMyPluginsStore.getState().load()
    expect(useMyPluginsStore.getState()).toMatchObject({ failed: false, plugins: [{ id: 'p1' }] })
    await useMyPluginsStore.getState().remove('p1')
    expect(useMyPluginsStore.getState().plugins).toEqual([])
  })
})

describe('testar num canal', () => {
  it('a versão no ar abre pelo endereço normal, com tudo que ela pede aceito', async () => {
    await usePluginTestStore.getState().start(testHosted({ permissions: ['contexto'], enabled: false }))
    expect(usePluginTestStore.getState().testing).toMatchObject({
      panel_url: '/api/plugin-pages/a?v=1',
      granted: ['contexto'],
      enabled: true
    })
    expect(api.createPreview).not.toHaveBeenCalled()
  })

  it('a que espera o time abre por uma prévia, com as permissões dela', async () => {
    api.fetchVersion.mockResolvedValue({ html: '<p>2</p>', permissions: ['avisos'] })
    api.createPreview.mockResolvedValue('/api/plugin-pages/preview?token=t')
    await usePluginTestStore.getState().start(testHosted({ status: 'approved', version: 2 }))
    expect(api.createPreview).toHaveBeenCalledWith({ html: '<p>2</p>', permissions: ['avisos'] }, true)
    expect(usePluginTestStore.getState().testing).toMatchObject({
      panel_url: '/api/plugin-pages/preview?token=t',
      granted: ['avisos']
    })
  })
})

describe('fila do time', () => {
  const report = { id: 'r1', plugin_id: 'a' }

  it('carrega, decide e recarrega', async () => {
    review.fetchReviewQueue
      .mockResolvedValueOnce({ pending: [testHosted()], reports: [report, { id: 'r2', plugin_id: 'b' }] })
      .mockResolvedValueOnce({ pending: [], reports: [] })
      .mockRejectedValueOnce(new Error('x'))
    await usePluginReviewStore.getState().load()
    await usePluginReviewStore.getState().resolveReports('a')
    expect(usePluginReviewStore.getState().reports.map((r) => r.id)).toEqual(['r2'])
    await usePluginReviewStore.getState().decide('a', { status: 'approved', version: 1 })
    expect(usePluginReviewStore.getState().pending).toEqual([])
    await usePluginReviewStore.getState().load()
    expect(usePluginReviewStore.getState().failed).toBe(true)
  })

  it('decisão recusada também recarrega: o cartão mostra a versão nova', async () => {
    review.reviewPlugin.mockRejectedValue(new Error('version_changed'))
    review.fetchReviewQueue.mockResolvedValue({ pending: [testHosted({ review_version: 9 })], reports: [] })
    await expect(usePluginReviewStore.getState().decide('a', { status: 'approved', version: 1 })).rejects.toThrow()
    expect(usePluginReviewStore.getState().pending?.[0].review_version).toBe(9)
  })

  it.each([
    [null, 0, null],
    [[], 0, '0 esperando'],
    [[testHosted()], 1, '1 esperando, 1 denúncia'],
    [[testHosted(), testHosted()], 2, '2 esperando, 2 denúncias']
  ])('card da área do time', (pending, reports, text) => expect(reviewStat(pending, reports)).toBe(text))
})

it('sair da conta não deixa nada para a próxima', async () => {
  editor().openNew(source)
  await usePluginTestStore.getState().start(testHosted())
  useMyPluginsStore.setState({ plugins: [testHosted()] })
  usePluginsStore.setState({ byServer: { s1: [testHosted()] }, catalog: [testHosted()] })
  usePluginReviewStore.setState({ pending: [testHosted()] })
  resetPlugins()
  expect(editor().draft).toBeNull()
  expect(usePluginTestStore.getState().testing).toBeNull()
  expect(useMyPluginsStore.getState().plugins).toBeNull()
  expect(usePluginsStore.getState()).toMatchObject({ byServer: {}, catalog: null })
  expect(usePluginReviewStore.getState().pending).toBeNull()
})
