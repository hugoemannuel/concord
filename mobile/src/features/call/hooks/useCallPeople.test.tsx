import { renderHook } from '@testing-library/react-native'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useCallPeople } from './useCallPeople'

const ana = { id: 'u1', username: 'ana', display_name: 'Ana' }

it('o apelido que dei vale na chamada direta, não no canal de voz', async () => {
  useFriendNicknameStore.setState({ nicknames: { u1: 'Prima' } })
  useParticipantsStore.getState().upsert(ana)
  const begin = (kind: 'dm' | 'channel') => useCallSessionStore.getState().begin({ callId: 'c1', kind, phase: 'active', name: 'x' })
  begin('dm')
  expect((await renderHook(() => useCallPeople())).result.current[0].display_name).toBe('Prima')
  begin('channel')
  expect((await renderHook(() => useCallPeople())).result.current[0].display_name).toBe('Ana')
})
