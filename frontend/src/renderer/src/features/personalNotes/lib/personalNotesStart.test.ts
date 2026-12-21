import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const load = vi.hoisted(() => vi.fn(async () => []))
vi.mock('../api/personalNotes', () => ({ listFriendNicknames: load }))

import { useConnectionStore } from '../../../shared/store/connectionStore'
import type { User } from '../../auth/store/authStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useFriendStore } from '../../friends/store/friendStore'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { useProfileCardStore } from '../../profile/store/profileCardStore'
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
  useAuthStore.setState({ user: id ? ({ id } as User) : null, accessToken: id && 'token' })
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
  it('carrega ao abrir o app já logado e ao entrar em outra conta', () => {
    stop()
    stop = startPersonalNotesSync()
    expect(load).toHaveBeenCalledTimes(1)
    login('outra')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('visitante sem conta não pede nada', () => {
    useGuestSessionStore.setState({ anonymous: true })
    phase('open')
    expect(load).not.toHaveBeenCalled()
    useGuestSessionStore.setState({ anonymous: false })
  })

  it('carrega a cada conexão, uma vez por abertura', () => {
    phase('open')
    expect(load).toHaveBeenCalledTimes(1)
    phase('closed')
    phase('open')
    expect(load).toHaveBeenCalledTimes(2)
  })

  it('sem login não pede nada', () => {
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

  it('trocar de conta limpa apelidos, notas e o cartão com rascunho', () => {
    useProfileCardStore.getState().open({ userId: 'ana' } as never)
    useFriendNicknameStore.getState().apply('ana', 'Prima')
    usePersonalNoteStore.getState().apply('ana', 'segredo')
    login('outra')
    expect(friendNicknames()).toEqual({})
    expect(usePersonalNoteStore.getState().notes).toEqual({})
    expect(useProfileCardStore.getState().target).toBeNull()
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
