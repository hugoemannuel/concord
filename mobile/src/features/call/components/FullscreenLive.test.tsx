import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../store/callSessionStore'
import { useDrawingStore } from '../store/drawingStore'
import { useLiveAspectStore } from '../store/liveAspectStore'
import { FullscreenLive } from './FullscreenLive'

jest.mock('expo-secure-store')
jest.mock('../../../shared/api/realtime', () => ({ realtime: { sendEvent: jest.fn(), subscribe: jest.fn(), unsubscribe: jest.fn() } }))

const show = (camera = false) =>
  render(
    <GestureHandlerRootView>
      <FullscreenLive userId="u1" camera={camera} onClose={jest.fn()}>
        <Text>vídeo</Text>
      </FullscreenLive>
    </GestureHandlerRootView>
  )
const area = () => screen.getByTestId('area-de-desenho')
const touch = (event: string, locationX: number, locationY: number) => fireEvent(area(), event, { nativeEvent: { locationX, locationY } })
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

beforeEach(() => {
  jest.clearAllMocks()
  useDrawingStore.getState().reset()
  useDrawingStore.getState().setPen({ tool: 'pen', color: '#ef4444', width: 4 })
  useAuthStore.setState({ user: { id: 'me' } as never })
  useCallSessionStore.getState().begin({ callId: 'c1', kind: 'channel', phase: 'active', channelId: 'ch', name: 'Geral' })
  useLiveAspectStore.getState().set('u1', { width: 200, height: 100 })
})

describe('desenhar na transmissão em tela cheia', () => {
  it('escolhe a caneta, desenha e o traço vai na posição da imagem, sem as faixas pretas', async () => {
    await show()
    await press('Desenhar')
    await fireEvent(area(), 'layout', { nativeEvent: { layout: { width: 200, height: 200 } } })
    await fireEvent.press(screen.getByRole('radio', { name: 'Marca-texto' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Azul' }))
    await touch('responderGrant', 0, 50)
    await touch('responderMove', 100, 100)
    await touch('responderRelease', 100, 100)
    expect(realtime.sendEvent).toHaveBeenCalledWith('call:screen_draw', {
      call_id: 'c1',
      sharer_id: 'u1',
      stroke: expect.objectContaining({ tool: 'highlighter', color: '#38bdf8', points: [{ x: 0, y: 0 }, { x: 0.5, y: 0.5 }] })
    })
    expect(screen.getByTestId('desenhos')).toBeOnTheScreen()
  })

  it('a borracha apaga o meu traço embaixo do dedo', async () => {
    await show()
    await press('Desenhar')
    await fireEvent(area(), 'layout', { nativeEvent: { layout: { width: 200, height: 100 } } })
    await touch('responderGrant', 100, 50)
    await touch('responderRelease', 100, 50)
    await fireEvent.press(screen.getByRole('radio', { name: 'Borracha' }))
    expect(screen.queryByRole('radio', { name: 'Azul' })).toBeNull()
    await touch('responderGrant', 101, 50)
    expect(realtime.sendEvent).toHaveBeenLastCalledWith('call:screen_draw_undo', { call_id: 'c1', sharer_id: 'u1', stroke_id: expect.any(String) })
    expect(screen.queryByTestId('desenhos')).toBeNull()
  })

  it('esconder tira os desenhos só para mim; começar a desenhar mostra de novo', async () => {
    await show()
    await act(async () => useDrawingStore.getState().add({ id: 'x', sharer_id: 'u1', user_id: 'u2', tool: 'laser', color: '#fff', width: 2, points: [{ x: 0, y: 0 }], created_at: 0 }))
    expect(screen.getByTestId('desenhos')).toBeOnTheScreen()
    await press('Ocultar desenhos (só para você)')
    expect(screen.queryByTestId('desenhos')).toBeNull()
    await press('Desenhar')
    expect(screen.getByTestId('desenhos')).toBeOnTheScreen()
    await press('Fechar ferramentas de desenho')
    expect(screen.queryByTestId('area-de-desenho')).toBeNull()
  })

  it('na câmera não há desenho', async () => {
    await show(true)
    expect(screen.queryByRole('button', { name: 'Desenhar' })).toBeNull()
  })
})
