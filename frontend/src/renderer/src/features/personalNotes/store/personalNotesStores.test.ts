import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  listFriendNicknames: vi.fn(),
  putFriendNickname: vi.fn(),
  getPersonalNote: vi.fn(),
  putPersonalNote: vi.fn()
}))
const session = vi.hoisted(() => ({ epoch: 0 }))
vi.mock('../api/personalNotes', () => api)
vi.mock('../../auth/lib/sessionGuard', () => ({
  sessionGuard: () => {
    const epoch = session.epoch
    return () => session.epoch === epoch
  }
}))

import { friendNicknames, useFriendNicknameStore } from './friendNicknameStore'
import { usePersonalNoteStore } from './personalNoteStore'

const nicks = useFriendNicknameStore.getState
const notes = usePersonalNoteStore.getState

/** Resposta que o teste solta quando quiser. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve!: (value: T) => void
  return { promise: new Promise<T>((r) => (resolve = r)), resolve }
}

beforeEach(() => {
  vi.resetAllMocks()
  nicks().reset()
  notes().reset()
})

describe('friendNicknameStore', () => {
  it('carrega, grava como o servidor devolveu e tira com vazio', async () => {
    api.listFriendNicknames.mockResolvedValue([{ user_id: 'ana', nickname: 'Prima' }])
    await nicks().load()
    expect(friendNicknames()).toEqual({ ana: 'Prima' })

    api.putFriendNickname.mockResolvedValue({ nickname: 'Mana' })
    await nicks().save('ana', ' Mana ')
    expect(friendNicknames()).toEqual({ ana: 'Mana' })

    api.putFriendNickname.mockResolvedValue({ nickname: '' })
    await nicks().save('ana', '')
    expect(friendNicknames()).toEqual({})
  })

  it('apelido trocado enquanto a lista vinha: lê de novo em vez de voltar ao velho', async () => {
    const slow = deferred<unknown>()
    api.listFriendNicknames.mockReturnValueOnce(slow.promise)
    api.listFriendNicknames.mockResolvedValue([{ user_id: 'ana', nickname: 'Novo' }])
    const loading = nicks().load()
    nicks().apply('ana', 'Novo')
    slow.resolve([{ user_id: 'ana', nickname: 'Velho' }])
    await loading
    expect(friendNicknames()).toEqual({ ana: 'Novo' })
  })

  it('resposta de outra conta é descartada, e a falha mantém o que havia', async () => {
    const slow = deferred<unknown>()
    api.listFriendNicknames.mockReturnValueOnce(slow.promise)
    const loading = nicks().load()
    session.epoch++
    slow.resolve([{ user_id: 'ana', nickname: 'De outra conta' }])
    await loading
    expect(friendNicknames()).toEqual({})

    nicks().apply('bia', 'Bibi')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    api.listFriendNicknames.mockRejectedValue(new Error('offline'))
    await nicks().load()
    expect(friendNicknames()).toEqual({ bia: 'Bibi' })
  })

  it('falha ao gravar não muda nada e chega a quem chamou', async () => {
    api.putFriendNickname.mockRejectedValue(new Error('offline'))
    await expect(nicks().save('ana', 'X')).rejects.toThrow('offline')
    expect(friendNicknames()).toEqual({})
  })
})

describe('personalNoteStore', () => {
  it('lê ao abrir e guarda o que o servidor devolveu ao gravar', async () => {
    api.getPersonalNote.mockResolvedValue({ note: 'deve um café' })
    await notes().load('ana')
    expect(notes().notes).toEqual({ ana: 'deve um café' })
    api.putPersonalNote.mockResolvedValue({ note: 'pagou' })
    await notes().save('ana', 'pagou ')
    expect(notes().notes.ana).toBe('pagou')
  })

  it('falha ao ler não vira nota vazia; tentar de novo limpa a falha', async () => {
    api.getPersonalNote.mockRejectedValueOnce(new Error('offline'))
    await notes().load('ana')
    expect(notes().notes.ana).toBeUndefined()
    expect(notes().failed.ana).toBe(true)
    api.getPersonalNote.mockResolvedValue({ note: '' })
    await notes().load('ana')
    expect(notes().failed.ana).toBe(false)
    expect(notes().notes.ana).toBe('')
  })

  it('a leitura que chega depois de gravar não desfaz a gravação', async () => {
    const slow = deferred<{ note: string }>()
    api.getPersonalNote.mockReturnValue(slow.promise)
    api.putPersonalNote.mockResolvedValue({ note: 'nova' })
    const loading = notes().load('ana')
    await notes().save('ana', 'nova')
    slow.resolve({ note: 'velha' })
    await loading
    expect(notes().notes.ana).toBe('nova')
  })
})
