import { act, renderHook } from '@testing-library/react-native'
import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../api/messages'
import { markOwnSuper } from '../store/ownSuperReactions'
import { MAX_SUPER_BURSTS, useSuperBurstStore } from '../store/superBurstStore'
import { useSuperBursts } from './useSuperBursts'

let mockEmit: (event: WsEvent) => void = () => {}
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: (l: (e: WsEvent) => void) => ((mockEmit = l), () => {}) }))

const msg = (over: Partial<Message> = {}): Message => ({ id: 'm1', author_id: 'a', content: 'oi', created_at: '', ...over })
const event = (over: Record<string, unknown> = {}) => ({ type: 'message:reaction:add', payload: { channel_id: 'c1', message_id: 'm1', user_id: 'ana', emoji: '🔥', super: true, ...over } }) as unknown as WsEvent
const bursts = () => useSuperBurstStore.getState().bursts.map((b) => b.emoji)

beforeEach(() => {
  useSuperBurstStore.setState({ bursts: [] })
  useAuthStore.setState({ user: { id: 'eu', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})

describe('useSuperBursts', () => {
  it('super reação de alguém numa mensagem da tela estoura uma vez', async () => {
    await renderHook(() => useSuperBursts({ kind: 'channel', id: 'c1' }, [msg()]))
    await act(async () => mockEmit(event()))
    expect(bursts()).toEqual(['🔥'])
  })

  it('reação comum, de outro canal, mensagem fora da tela ou super repetida não', async () => {
    const boosted = msg({ reactions: [{ emoji: '🔥', count: 1, user_ids: ['ana'], super_user_ids: ['ana'] }] })
    await renderHook(() => useSuperBursts({ kind: 'channel', id: 'c1' }, [boosted]))
    await act(async () => {
      mockEmit(event())
      mockEmit(event({ super: false, user_id: 'bia' }))
      mockEmit(event({ channel_id: 'c2', user_id: 'bia' }))
      mockEmit(event({ message_id: 'm9', user_id: 'bia' }))
    })
    expect(bursts()).toEqual([])
  })

  it('o eco da minha não anima de novo; a que mandei de outro aparelho anima', async () => {
    await renderHook(() => useSuperBursts({ kind: 'channel', id: 'c1' }, [msg()]))
    markOwnSuper('m1', '🔥')
    await act(async () => mockEmit(event({ user_id: 'eu' })))
    expect(bursts()).toEqual([])
    await act(async () => mockEmit(event({ user_id: 'eu', emoji: '👍' })))
    expect(bursts()).toEqual(['👍'])
  })

  it('muitas de uma vez: só as primeiras entram em cena', () => {
    for (let i = 0; i < 10; i++) useSuperBurstStore.getState().play('m1', '🔥')
    expect(bursts()).toHaveLength(MAX_SUPER_BURSTS)
  })
})
