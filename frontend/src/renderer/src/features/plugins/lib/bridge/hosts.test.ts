import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  send: vi.fn(),
  read: vi.fn(),
  write: vi.fn(),
  remove: vi.fn()
}))
vi.mock('../../api/messages', () => ({ sendPluginMessage: api.send }))
vi.mock('../../api/storage', () => ({ readStorage: api.read, writeStorage: api.write, deleteStorage: api.remove }))

import { ApiError } from '../../../../shared/api/client'
import { useToastStore } from '../../../../shared/store/toastStore'
import { createAppHost } from './appHost'
import { createPreviewHost } from './previewHost'
import { allowSendAlways, mentionsEveryone, sendAlwaysAllowed } from './sendConsent'

const memory = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => memory.set(k, v)
})

const context = () => ({
  servidor: { id: 's1', nome: 'S' },
  canal: { id: 'c1', nome: 'geral' },
  pessoa: { id: 'u1', nome: 'Ana' }
})

function host(confirm = vi.fn(async () => true)) {
  return {
    confirm,
    host: createAppHost({
      plugin: { id: 'p1', name: 'Enquete', version: 3 },
      context,
      confirmSend: confirm,
      resize: vi.fn()
    })
  }
}

beforeEach(() => {
  memory.clear()
  Object.values(api).forEach((f) => f.mockReset())
  api.send.mockResolvedValue({ id: 'm1', content: 'segredo' })
  useToastStore.setState({ toasts: [] })
})

describe('enviar mensagem', () => {
  it('pergunta antes e manda no canal aberto; o plugin só recebe o id', async () => {
    const h = host()
    expect(await h.host.sendMessage('oi')).toEqual({ id: 'm1' })
    expect(h.confirm).toHaveBeenCalledWith('oi')
    expect(api.send).toHaveBeenCalledWith('c1', 'oi')
  })

  it('a pessoa não quis: não manda', async () => {
    const h = host(vi.fn(async () => false))
    await expect(h.host.sendMessage('oi')).rejects.toMatchObject({ code: 'recusado' })
    expect(api.send).not.toHaveBeenCalled()
  })

  it('"sempre permitir" vale para esta conta e versão; @all pergunta sempre', async () => {
    allowSendAlways({ userId: 'u1', pluginId: 'p1', version: 3 })
    const h = host()
    await h.host.sendMessage('oi')
    expect(h.confirm).not.toHaveBeenCalled()
    await h.host.sendMessage('oi @all')
    expect(h.confirm).toHaveBeenCalledTimes(1)
    expect(sendAlwaysAllowed({ userId: 'u1', pluginId: 'p1', version: 4 })).toBe(false)
    expect(sendAlwaysAllowed({ userId: 'u2', pluginId: 'p1', version: 3 })).toBe(false)
  })

  it('armazenamento local estragado: volta a perguntar', () => {
    memory.set('salinha-plugins-envio:u1', '{')
    expect(sendAlwaysAllowed({ userId: 'u1', pluginId: 'p1', version: 3 })).toBe(false)
  })
})

describe('mentionsEveryone', () => {
  it.each([
    ['@all', true],
    ['gente, @here!', true],
    ['(@ALL)', true],
    ['fulano@all.com', false],
    ['@allan', false],
    ['tudo bem', false]
  ])('%s → %s', (text, expected) => expect(mentionsEveryone(text)).toBe(expected))
})

describe('armazenamento no app', () => {
  it('servidor e pessoa vão para o lugar certo', async () => {
    api.read.mockResolvedValue({ value: 1, version: 2 })
    api.write.mockResolvedValue({ version: 3 })
    const { host: h } = host()
    expect(await h.read('k', 'pessoa')).toEqual({ valor: 1, versao: 2 })
    expect(api.read).toHaveBeenCalledWith({ serverId: 's1', pluginId: 'p1', key: 'k', scope: 'me' })
    expect(await h.write('k', 'servidor', 9, 2)).toEqual({ versao: 3 })
    expect(api.write).toHaveBeenCalledWith({ serverId: 's1', pluginId: 'p1', key: 'k', scope: 'server' }, 9, 2)
  })

  it.each([
    [new ApiError(409, 'x', 'storage_conflict'), 'conflito'],
    [new ApiError(413, 'x', 'storage_full'), 'cheio'],
    [new ApiError(403, 'x', 'storage_denied'), 'sem_permissao'],
    [new ApiError(429, 'x'), 'limite'],
    [new ApiError(500, 'x', 'internal'), 'falhou']
  ])('erro do servidor vira código do plugin', async (err, code) => {
    api.remove.mockRejectedValue(err)
    await expect(host().host.remove('k', 'servidor')).rejects.toMatchObject({ code })
  })
})

it('o aviso leva o nome do plugin', () => {
  host().host.notice('Votação aberta', 'sucesso')
  expect(useToastStore.getState().toasts[0]).toMatchObject({ type: 'success', message: 'Enquete: Votação aberta' })
})

describe('prévia', () => {
  it('guarda na memória, com versão, e conta o que faria', async () => {
    const onAction = vi.fn()
    const emit = vi.fn()
    const h = createPreviewHost({ onAction, emit, resize: vi.fn() })
    expect(await h.read('k', 'servidor')).toEqual({ valor: null, versao: 0 })
    expect(await h.write('k', 'servidor', 1, 0)).toEqual({ versao: 1 })
    await expect(h.write('k', 'servidor', 2, 0)).rejects.toMatchObject({ code: 'conflito' })
    expect(await h.read('k', 'pessoa')).toEqual({ valor: null, versao: 0 })
    await h.remove('k', 'servidor')
    expect((await h.read('k', 'servidor')).versao).toBe(0)
    expect(emit).toHaveBeenCalledWith('armazenamento', { chave: 'k', de: 'servidor' })
    await h.sendMessage('oi')
    h.notice('pronto', 'info')
    expect(onAction.mock.calls).toEqual([['Mandaria no canal: oi'], ['Avisaria: pronto']])
    expect(api.send).not.toHaveBeenCalled()
    expect(h.context().canal.nome).toBe('geral')
  })
})
