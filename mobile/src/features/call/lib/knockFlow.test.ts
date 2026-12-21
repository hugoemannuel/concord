import { ApiError } from '../../../shared/api/client'
import { useCallNoticeStore } from '../store/callNoticeStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useKnockStore } from '../store/knockStore'
import { askToJoin, cancelAsk, isLockedError, KNOCK_HANDLERS, respondToKnock, setKnockDeps, type KnockDeps } from './knockFlow'

jest.mock('expo-secure-store')

const target = { channelId: 'v1', serverId: 's1', name: 'Geral' }
const ana = { id: 'u2', username: 'ana', display_name: 'Ana' }
const fire = (type: string, payload: unknown) => KNOCK_HANDLERS[type](payload as never)

let deps: jest.Mocked<KnockDeps>
beforeEach(() => {
  deps = { send: jest.fn(), findCallId: jest.fn().mockResolvedValue('c1'), join: jest.fn().mockResolvedValue(undefined), knockSound: jest.fn() }
  setKnockDeps(deps)
  useKnockStore.setState({ mine: null, requests: [] })
  useCallNoticeStore.setState({ message: null })
  useCallSessionStore.getState().reset()
})

describe('quem bate na porta', () => {
  it('423 é sala trancada', () => {
    expect(isLockedError(new ApiError(423, 'x'))).toBe(true)
    expect(isLockedError(new ApiError(403, 'x'))).toBe(false)
  })

  it('pede, espera e entra quando aceitam', async () => {
    useKnockStore.getState().offer(target)
    await askToJoin()
    expect(deps.send).toHaveBeenCalledWith('call:knock', { call_id: 'c1' })
    expect(useKnockStore.getState().mine?.status).toBe('waiting')
    fire('call:knock_accepted', { call_id: 'outra' })
    expect(deps.join).not.toHaveBeenCalled()
    fire('call:knock_accepted', { call_id: 'c1' })
    expect(deps.join).toHaveBeenCalledWith({ ...target, callId: 'c1' })
    expect(useKnockStore.getState().mine).toBeNull()
  })

  it('recusado ou sem resposta: avisa o motivo', async () => {
    useKnockStore.getState().offer(target)
    await askToJoin()
    fire('call:knock_declined', { call_id: 'c1', reason: 'expired' })
    expect(useCallNoticeStore.getState().message).toBe('Ninguém respondeu ao seu pedido.')
    expect(useKnockStore.getState().mine).toBeNull()
  })

  it('servidor recusou o pedido (sala encheu): avisa e não fica esperando', async () => {
    useKnockStore.getState().offer(target)
    await askToJoin()
    fire('call:knock_error', { call_id: 'outra', message: 'x' })
    expect(useKnockStore.getState().mine?.status).toBe('waiting')
    fire('call:knock_error', { call_id: 'c1', message: 'Esse canal está cheio' })
    expect(useKnockStore.getState().mine).toBeNull()
    expect(useCallNoticeStore.getState().message).toBe('Esse canal está cheio')
  })

  it('call já acabou: avisa sem pedir', async () => {
    deps.findCallId.mockResolvedValue(null)
    useKnockStore.getState().offer(target)
    await askToJoin()
    expect(deps.send).not.toHaveBeenCalled()
    expect(useCallNoticeStore.getState().message).toBe('A chamada acabou.')
  })

  it('falha de rede: avisa e mantém a oferta', async () => {
    deps.findCallId.mockRejectedValue(new Error('rede'))
    useKnockStore.getState().offer(target)
    await askToJoin()
    expect(useCallNoticeStore.getState().message).toBe('Não foi possível pedir para entrar. Tente de novo.')
    expect(useKnockStore.getState().mine?.status).toBe('offer')
  })

  it('cancelar avisa o servidor', async () => {
    useKnockStore.getState().offer(target)
    await askToJoin()
    cancelAsk()
    expect(deps.send).toHaveBeenLastCalledWith('call:knock_cancel', { call_id: 'c1' })
    expect(useKnockStore.getState().mine).toBeNull()
  })
})

describe('quem está dentro', () => {
  beforeEach(() => useCallSessionStore.setState({ callId: 'c1', phase: 'active' }))

  it('pedido chega uma vez com som; resolvido sai; responder manda ao servidor', () => {
    fire('call:knock', { call_id: 'c1', user: ana })
    fire('call:knock', { call_id: 'c1', user: ana })
    fire('call:knock', { call_id: 'outra', user: { ...ana, id: 'u9' } })
    expect(useKnockStore.getState().requests).toEqual([ana])
    expect(deps.knockSound).toHaveBeenCalledTimes(1)
    respondToKnock('u2', true)
    expect(deps.send).toHaveBeenCalledWith('call:knock_respond', { call_id: 'c1', user_id: 'u2', accept: true })
    expect(useKnockStore.getState().requests).toEqual([])
    fire('call:knock', { call_id: 'c1', user: ana })
    fire('call:knock_resolved', { call_id: 'c1', user_id: 'u2' })
    expect(useKnockStore.getState().requests).toEqual([])
  })

  it('sair da call limpa os pedidos', () => {
    fire('call:knock', { call_id: 'c1', user: ana })
    useCallSessionStore.getState().reset()
    expect(useKnockStore.getState().requests).toEqual([])
  })
})
