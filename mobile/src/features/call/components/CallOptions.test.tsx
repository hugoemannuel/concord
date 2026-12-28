import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { act } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useVoiceControlsStore } from '../../voice/store/voiceControlsStore'
import { useToastStore } from '../../../shared/store/toastStore'
import { resetCallStores } from '../lib/callController.fakes'
import { useAnnouncedLivesStore } from '../store/announcedLivesStore'
import { useCallLockAccessStore } from '../store/callLockAccessStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import { usePublishStore } from '../store/publishStore'
import { CallControls } from './CallControls'
import { CallOptionsButton } from './CallOptionsButton'
import { ScreenWatchers } from './ScreenWatchers'

const mockSend = jest.fn()
let mockCanLock = true
jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: (...args: unknown[]) => mockSend(...args) }, onRealtimeReconnect: () => () => {} }))
jest.mock('../api/calls', () => ({ getCallState: jest.fn(() => Promise.resolve({ call: { id: 'c1' }, participants: [], can_lock: mockCanLock })) }))
jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const user = (id: string, name: string) => ({ id, username: id, display_name: name })

beforeEach(() => {
  jest.clearAllMocks()
  mockCanLock = true
  resetCallStores()
  useCallLockAccessStore.getState().clear()
  usePublishStore.getState().reset()
  useVoiceControlsStore.setState({ muted: false, deafened: false })
  useAuthStore.setState({ status: 'signedIn', user: { ...user('me', 'Eu'), email: 'e@e.co' } })
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', serverId: 's1', name: 'Geral' })
})

describe('Mais opções: trancar a sala', () => {
  it('quem pode tranca pela folha; trancada, o item vira Destrancar', async () => {
    await render(<CallOptionsButton />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções' }))
    await fireEvent.press(await screen.findByRole('menuitem', { name: 'Trancar sala' }))
    expect(mockSend).toHaveBeenCalledWith('call:lock', { call_id: 'c1', locked: true })
    await act(async () => useCallLockAccessStore.getState().setLocked(true))
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções' }))
    expect(await screen.findByRole('menuitem', { name: 'Destrancar sala' })).toBeOnTheScreen()
  })

  it('quem não pode não vê a opção', async () => {
    mockCanLock = false
    await render(<CallOptionsButton />)
    await fireEvent.press(screen.getByRole('button', { name: 'Mais opções' }))
    await waitFor(() => expect(useCallLockAccessStore.getState().callId).toBe('c1'))
    expect(screen.queryByRole('menuitem', { name: 'Trancar sala' })).toBeNull()
  })
})

describe('botão do microfone impedido', () => {
  it.each([
    ['sem permissão de falar', () => usePublishStore.getState().set({ microphone: false, stream: true }), 'Você não tem permissão para falar neste canal.'],
    ['silenciado por moderador', () => useParticipantsStore.getState().setVoice('me', { muted: false, deafened: false, serverMuted: true, serverDeafened: false }), 'Um moderador silenciou você neste servidor.']
  ])('%s: fica desligado e o toque diz o motivo, sem mudar o meu mudo', async (_, block, message) => {
    block()
    await render(<CallControls sharing={false} onLeave={jest.fn()} />)
    await fireEvent.press(screen.getByRole('button', { name: 'Ativar microfone' }))
    expect(useToastStore.getState().current?.text).toBe(message)
    expect(useVoiceControlsStore.getState().muted).toBe(false)
  })
})

describe('quem está assistindo', () => {
  it('mostra o número, os nomes para o leitor de tela e o "+N" depois de quatro', async () => {
    useAnnouncedLivesStore.getState().setWatchers('u1', ['Ana', 'Bia', 'Caio', 'Dani', 'Edu', 'Fabi'].map((n) => user(n, n)))
    await render(<ScreenWatchers sharerId="u1" />)
    expect(screen.getByLabelText('Assistindo (6): Ana, Bia, Caio, Dani, Edu, Fabi')).toBeOnTheScreen()
    expect(screen.getByText('+2')).toBeOnTheScreen()
  })

  it('ninguém assistindo não aparece', async () => {
    await render(<ScreenWatchers sharerId="u1" />)
    expect(screen.queryByLabelText(/Assistindo/)).toBeNull()
  })
})
