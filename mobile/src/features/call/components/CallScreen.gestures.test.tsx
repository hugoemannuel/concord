import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import { Text, Vibration } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { SheetProvider } from '../../../shared/ui/sheet/sheetHost'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useParticipantsStore } from '../store/participantsStore'
import { useScreenShareStore } from '../store/screenShareStore'
import { CallScreen } from './CallScreen'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), router: { push: jest.fn() } }))

const person = (id: string) => ({ id, username: id, display_name: id })
const actions = { onBack: jest.fn(), onOpenList: jest.fn(), onLeave: jest.fn() }

const open = () =>
  render(
    <GestureHandlerRootView>
      <SheetProvider>
        <CallScreen {...actions} onStopWatching={jest.fn()} renderScreen={(id) => <Text>{`tela de ${id}`}</Text>} />
      </SheetProvider>
    </GestureHandlerRootView>
  )

const drag = (testID: string, move: { translationX?: number; translationY?: number }) =>
  act(async () => {
    const at = { translationX: 0, translationY: 0, velocityX: 0, velocityY: 0 }
    fireGestureHandler(getByGestureTestId(testID), [
      { state: State.BEGAN, ...at },
      { state: State.ACTIVE, ...at, ...move },
      { state: State.END, ...at, ...move }
    ])
  })

beforeEach(() => {
  jest.clearAllMocks()
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  useScreenShareStore.getState().reset()
  useParticipantsStore.getState().reset()
  useAuthStore.setState({ status: 'signedIn', user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
  useCallSessionStore.getState().reset()
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'v1', serverId: 's1', name: 'Geral' })
})

describe('CallScreen: gestos (#1038)', () => {
  it.each(['topo', 'pessoas'])('arrastar para baixo (%s) minimiza, sem sair da chamada', async (place) => {
    await open()
    await drag(`chamada-${place}-minimizar`, { translationY: 90 })
    expect(actions.onBack).toHaveBeenCalledTimes(1)
    expect(actions.onLeave).not.toHaveBeenCalled()
  })

  it('soltar antes do ponto não faz nada', async () => {
    await open()
    await drag('chamada-pessoas-minimizar', { translationY: 30 })
    expect(actions.onBack).not.toHaveBeenCalled()
  })

  it('para a direita vai para a lista de canais e conversas; para a esquerda, o chat do canal', async () => {
    await open()
    await drag('chamada-pessoas-lista', { translationX: 90 })
    expect(actions.onOpenList).toHaveBeenCalledTimes(1)
    await drag('chamada-pessoas-chat', { translationX: -90 })
    expect(router.push).toHaveBeenCalledWith({ pathname: '/canal/[channelId]', params: { channelId: 'v1', name: 'Geral', serverId: 's1' } })
  })

  it('chamada direta: não há chat do canal para abrir', async () => {
    useCallSessionStore.getState().begin({ callId: 'c1', kind: 'dm', phase: 'active', conversationId: 'd1', name: 'Ana' })
    await open()
    await drag('chamada-pessoas-chat', { translationX: -90 })
    expect(router.push).not.toHaveBeenCalled()
  })

  it('com tanta gente que a grade rola, arrastar nela para baixo só rola; o topo ainda minimiza', async () => {
    for (let i = 0; i < 40; i++) useParticipantsStore.getState().upsert(person(`p${i}`))
    await open()
    await drag('chamada-pessoas-minimizar', { translationY: 90 })
    expect(actions.onBack).not.toHaveBeenCalled()
    await drag('chamada-topo-minimizar', { translationY: 90 })
    expect(actions.onBack).toHaveBeenCalledTimes(1)
  })

  it('o botão de minimizar continua lá', async () => {
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Minimizar chamada' }))
    expect(actions.onBack).toHaveBeenCalledTimes(1)
  })
})
