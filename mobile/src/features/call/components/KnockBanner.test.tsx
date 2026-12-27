import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { setKnockDeps } from '../lib/knockFlow'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useKnockStore } from '../store/knockStore'
import { JoinRequests } from './JoinRequests'
import { KnockBanner } from './KnockBanner'

jest.mock('expo-secure-store')
const mockCanLock = { value: true }
jest.mock('../api/calls', () => ({
  getCallState: jest.fn(() => Promise.resolve({ call: null, participants: [], can_lock: mockCanLock.value }))
}))

const send = jest.fn()
beforeEach(() => {
  send.mockReset()
  setKnockDeps({ send, findCallId: jest.fn().mockResolvedValue('c1'), join: jest.fn(), knockSound: jest.fn() })
  useKnockStore.setState({ mine: null, requests: [] })
  useCallLockAccessStore.getState().clear()
  mockCanLock.value = true
})

describe('KnockBanner', () => {
  it('sala trancada: pedir, esperar e cancelar', async () => {
    useKnockStore.getState().offer({ channelId: 'v1', serverId: 's1', name: 'Geral' })
    await render(<KnockBanner />)
    expect(screen.getByText('Sala trancada. Geral')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Pedir para entrar' }))
    await waitFor(() => expect(screen.getByText('Pedido enviado. Esperando alguém abrir…')).toBeOnTheScreen())
    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar pedido' }))
    expect(screen.queryByText('Pedido enviado. Esperando alguém abrir…')).toBeNull()
  })

  it('sem pedido: nada', async () => {
    await render(<KnockBanner />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('JoinRequests', () => {
  it('aceitar e recusar', async () => {
    useCallSessionStore.setState({ callId: 'c1', kind: 'channel', phase: 'active' })
    useCallLockAccessStore.getState().set('c1', null, true)
    useKnockStore.setState({ requests: [{ id: 'u2', username: 'ana', display_name: 'Ana' }, { id: 'u3', username: 'bia', display_name: '' }] })
    await render(<JoinRequests />)
    expect(screen.getByText('bia quer entrar')).toBeOnTheScreen()
    await fireEvent.press(screen.getAllByRole('button', { name: 'Aceitar' })[0])
    expect(send).toHaveBeenCalledWith('call:knock_respond', { call_id: 'c1', user_id: 'u2', accept: true })
    await fireEvent.press(screen.getByRole('button', { name: 'Recusar' }))
    expect(send).toHaveBeenLastCalledWith('call:knock_respond', { call_id: 'c1', user_id: 'u3', accept: false })
    expect(screen.queryByText('bia quer entrar')).toBeNull()
  })

  it('não mostra pedidos sem permissão de trancar a sala', async () => {
    mockCanLock.value = false
    useCallSessionStore.setState({ callId: 'c1', kind: 'channel', phase: 'active' })
    useCallLockAccessStore.getState().set('c1', null, false)
    useKnockStore.setState({ requests: [{ id: 'u2', username: 'ana', display_name: 'Ana' }] })
    await render(<JoinRequests />)
    expect(screen.queryByText('Ana quer entrar')).toBeNull()
  })
})
