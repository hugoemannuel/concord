import * as SecureStore from 'expo-secure-store'

const mockApi = { send: jest.fn(), read: jest.fn(), write: jest.fn(), remove: jest.fn() }
jest.mock('../../api/messages', () => ({ sendPluginMessage: (...a: unknown[]) => mockApi.send(...a) }))
jest.mock('../../api/storage', () => ({
  readStorage: (...a: unknown[]) => mockApi.read(...a),
  writeStorage: (...a: unknown[]) => mockApi.write(...a),
  deleteStorage: (...a: unknown[]) => mockApi.remove(...a)
}))

const mockMemory = new Map<string, string>()
jest.mock('expo-secure-store', () => ({
  getItem: jest.fn((k: string) => mockMemory.get(k) ?? null),
  setItem: jest.fn((k: string, v: string) => mockMemory.set(k, v))
}))

import { ApiError } from '../../../../shared/api/client'
import { useToastStore } from '../../../../shared/store/toastStore'
import { createAppHost } from './appHost'
import { allowSendAlways, mentionsEveryone, sendAlwaysAllowed } from './sendConsent'

const context = () => ({ servidor: { id: 's1', nome: 'S' }, canal: { id: 'c1', nome: 'geral' }, pessoa: { id: 'u1', nome: 'Ana' } })

function host(confirm = jest.fn(async () => true)) {
  return { confirm, host: createAppHost({ plugin: { id: 'p1', name: 'Enquete', version: 3 }, context, confirmSend: confirm, resize: jest.fn() }) }
}

beforeEach(() => {
  mockMemory.clear()
  Object.values(mockApi).forEach((f) => f.mockReset())
  mockApi.send.mockResolvedValue({ id: 'm1', content: 'segredo' })
  useToastStore.setState({ current: null })
})

describe('enviar mensagem', () => {
  it('pergunta antes e manda no canal aberto; o plugin só recebe o id', async () => {
    const h = host()
    expect(await h.host.sendMessage('oi')).toEqual({ id: 'm1' })
    expect(h.confirm).toHaveBeenCalledWith('oi')
    expect(mockApi.send).toHaveBeenCalledWith('c1', 'oi')
  })

  it('a pessoa não quis: não manda', async () => {
    const h = host(jest.fn(async () => false))
    await expect(h.host.sendMessage('oi')).rejects.toMatchObject({ code: 'recusado' })
    expect(mockApi.send).not.toHaveBeenCalled()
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

  it('guardado estragado ou sem lugar para guardar: volta a perguntar', () => {
    mockMemory.set('salinha.plugins-envio.u1', '{')
    expect(sendAlwaysAllowed({ userId: 'u1', pluginId: 'p1', version: 3 })).toBe(false)
    jest.mocked(SecureStore.setItem).mockImplementationOnce(() => {
      throw new Error('cheio')
    })
    expect(() => allowSendAlways({ userId: 'u1', pluginId: 'p1', version: 3 })).not.toThrow()
  })

  it('a chave só usa letras que o guardador do aparelho aceita', () => {
    allowSendAlways({ userId: '0f8fad5b-d9cb-469f-a165-70867728950e', pluginId: 'p1', version: 1 })
    expect([...mockMemory.keys()][0]).toMatch(/^[\w.-]+$/)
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
    mockApi.read.mockResolvedValue({ value: 1, version: 2 })
    mockApi.write.mockResolvedValue({ version: 3 })
    const { host: h } = host()
    expect(await h.read('k', 'pessoa')).toEqual({ valor: 1, versao: 2 })
    expect(mockApi.read).toHaveBeenCalledWith({ serverId: 's1', pluginId: 'p1', key: 'k', scope: 'me' })
    expect(await h.write('k', 'servidor', 9, 2)).toEqual({ versao: 3 })
    expect(mockApi.write).toHaveBeenCalledWith({ serverId: 's1', pluginId: 'p1', key: 'k', scope: 'server' }, 9, 2)
  })

  it.each([
    [new ApiError(409, 'x', 'storage_conflict'), 'conflito'],
    [new ApiError(413, 'x', 'storage_full'), 'cheio'],
    [new ApiError(403, 'x', 'storage_denied'), 'sem_permissao'],
    [new ApiError(429, 'x'), 'limite'],
    [new ApiError(500, 'x', 'internal'), 'falhou']
  ])('erro do servidor vira código do plugin', async (err, code) => {
    mockApi.remove.mockRejectedValue(err)
    await expect(host().host.remove('k', 'servidor')).rejects.toMatchObject({ code })
  })
})

it('o aviso leva o nome do plugin', () => {
  host().host.notice('Votação aberta', 'sucesso')
  expect(useToastStore.getState().current).toMatchObject({ tone: 'info', text: 'Enquete: Votação aberta' })
  host().host.notice('Não deu', 'erro')
  expect(useToastStore.getState().current?.tone).toBe('error')
})
