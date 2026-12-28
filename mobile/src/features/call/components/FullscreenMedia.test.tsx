import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { FullscreenMedia } from './FullscreenMedia'

describe('FullscreenMedia', () => {
  it('os botões somem e voltam (toque ou leitor de tela) e o de sair fecha', async () => {
    const onClose = jest.fn()
    await render(
      <GestureHandlerRootView>
        <FullscreenMedia name="Ana" onClose={onClose} controls={<Text>som</Text>}>
          <Text>vídeo</Text>
        </FullscreenMedia>
      </GestureHandlerRootView>
    )
    expect(screen.getByText('som')).toBeOnTheScreen()
    await fireEvent(screen.getByRole('button', { name: 'Esconder botões' }), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    expect(screen.queryByText('som')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Sair da tela cheia' })).toBeNull()
    await fireEvent(screen.getByRole('button', { name: 'Mostrar botões' }), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
    await fireEvent.press(screen.getByRole('button', { name: 'Sair da tela cheia' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('o toque só mostra e esconde os botões; arrastar para baixo sai', async () => {
    const onClose = jest.fn()
    await render(
      <GestureHandlerRootView>
        <FullscreenMedia name="Ana" onClose={onClose}>
          <Text>vídeo</Text>
        </FullscreenMedia>
      </GestureHandlerRootView>
    )
    await act(async () => fireGestureHandler(getByGestureTestId('lightbox-toque')))
    expect(screen.getByRole('button', { name: 'Mostrar botões' })).toBeOnTheScreen()
    expect(onClose).not.toHaveBeenCalled()
    const end = { translationX: 0, translationY: 900, velocityX: 0, velocityY: 0 }
    await act(async () => fireGestureHandler(getByGestureTestId('lightbox-arraste'), [{ state: State.BEGAN }, { state: State.ACTIVE }, { state: State.ACTIVE, ...end }, { state: State.END, ...end }]))
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
