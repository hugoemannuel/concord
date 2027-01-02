import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text, Vibration } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { drag } from '../../../../tests/mocks/drag'
import { useScreenShareStore } from '../store/screenShareStore'
import { LiveMiniPlayer } from './LiveMiniPlayer'

const mockPush = jest.fn()
let mockPath = '/'
jest.mock('expo-router', () => ({ usePathname: () => mockPath, useRouter: () => ({ push: mockPush }) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const onStop = jest.fn((userId: string) => useScreenShareStore.getState().setWatching(useScreenShareStore.getState().watching.filter((id) => id !== userId)))
const open = () =>
  render(
    <GestureHandlerRootView>
      <LiveMiniPlayer onStop={onStop} renderScreen={(id) => <Text>{`tela de ${id}`}</Text>} />
    </GestureHandlerRootView>
  )

beforeEach(() => {
  jest.clearAllMocks()
  mockPath = '/'
  jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
  useScreenShareStore.getState().reset()
  useScreenShareStore.setState({ sharers: ['ana', 'bia'], watching: ['ana'], focused: 'ana' })
})

describe('LiveMiniPlayer', () => {
  it('tocar volta para a chamada; o X para de assistir', async () => {
    await open()
    await fireEvent.press(screen.getByRole('button', { name: /^Voltar para a chamada/ }))
    expect(mockPush).toHaveBeenCalledWith('/chamada')
    await fireEvent.press(screen.getByRole('button', { name: 'Parar de assistir' }))
    expect(onStop).toHaveBeenCalledWith('ana')
  })

  it('arrastar pela tela só muda de lugar', async () => {
    await open()
    await drag('miniatura-arrastar', { translationX: -100, translationY: -200 })
    expect(onStop).not.toHaveBeenCalled()
    expect(Vibration.vibrate).not.toHaveBeenCalled()
  })

  it('jogada para fora por um lado, vibra e para de assistir; a outra transmissão aparece no lugar', async () => {
    useScreenShareStore.setState({ watching: ['bia', 'ana'] })
    await open()
    await drag('miniatura-arrastar', { translationX: 150 })
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1)
    expect(onStop).toHaveBeenCalledWith('ana')
    expect(screen.getByText('tela de bia')).toBeOnTheScreen()
  })

  it('nas telas da chamada não aparece', async () => {
    mockPath = '/chamada'
    await open()
    expect(screen.queryByText('tela de ana')).toBeNull()
  })
})
