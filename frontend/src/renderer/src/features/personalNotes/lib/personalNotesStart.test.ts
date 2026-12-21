import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const load = vi.hoisted(() => vi.fn().mockResolvedValue([]))
vi.mock('../api/personalNotes', () => ({ listFriendNicknames: load }))

import { useConnectionStore } from '../../../shared/store/connectionStore'
import type { User } from '../../auth/store/authStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendStore } from '../../friends/store/friendStore'
import { friendNicknames, useFriendNicknameStore } from '../store/friendNicknameStore'
import { usePersonalNoteStore } from '../store/personalNoteStore'
import { handlePersonalEvent, startPersonalNotesSync } from './personalNotesStart'

const phase = (value: string): void => {
  const { ws } = useConnectionStore.getState()
  useConnectionStore.setState({ ws: { ...ws, phase: value } as typeof ws })
}
const friends = (...ids: string[]): void =>
  useFriendStore.setState({ friends: ids.map((id) => ({ id })) as never, loaded: true })
const login = (id: string | null): void => {
  useAuthStore.setState({ user: id ? ({ id } as User) : null })
}

let stop: () => void

beforeEach(() => {
  login('me')
  phase('idle')
  useFriendStore.getState().reset()
  useFriendNicknameStore.getState().reset()
  usePersonalNoteStore.getState().reset()
  stop = startPersonalNotesSync()
  load.mockClear()
})
afterEach(() => stop())

describe('startPersonalNotesSync', () => {
  it('carrega a cada conexão, uma vez por abertura', () => {
    phase('open')
    expect(load).toHaveBeenCalledTimes(1)
    phase('closed')
    phase('open')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('sem conta (visitante que saiu) não pede nada', () => {
    login(null)
    phase('open')
    expect(load).not.toHaveBeenCalled()
  })

  it('recarrega quando entra ou sai amigo, não quando a lista só chega ou muda de foto', () => {
    friends('ana', 'bia')
    expect(load).not.toHaveBeenCalled()
    friends('bia', 'ana')
    expect(load).not.toHaveBeenCalled()
    friends('bia')
    expect(load).toHaveBeenCalledTimes(1)
  })

  it('trocar de conta limpa apelidos e notas', () => {
    useFriendNicknameStore.getState().apply('ana', 'Prima')
    usePersonalNoteStore.getState().apply('ana', 'segredo')
    login('outra')
    expect(friendNicknames()).toEqual({})
    expect(usePersonalNoteStore.getState().notes).toEqual({})
  })
})

describe('handlePersonalEvent', () => {
  const send = (type: string, payload?: unknown): void => handlePersonalEvent({ type, payload } as never)

  it('apelido trocado em outro aparelho', () => {
    send('personal:nickname', { user_id: 'ana', nickname: 'Prima' })
    expect(friendNicknames()).toEqual({ ana: 'Prima' })
    send('personal:nickname', { user_id: 'ana', nickname: '' })
    expect(friendNicknames()).toEqual({})
  })

  it('nota: só atualiza a que já foi aberta aqui', () => {
    send('personal:note', { user_id: 'ana', note: 'x' })
    expect(usePersonalNoteStore.getState().notes).toEqual({})
    usePersonalNoteStore.getState().apply('ana', '')
    send('personal:note', { user_id: 'ana', note: 'x' })
    expect(usePersonalNoteStore.getState().notes).toEqual({ ana: 'x' })
  })

  it('ignora outros eventos e corpo sem pessoa', () => {
    send('user:update', { user_id: 'ana', nickname: 'X' })
    send('personal:nickname')
    expect(friendNicknames()).toEqual({})
  })
})
