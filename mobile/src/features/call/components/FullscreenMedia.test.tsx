import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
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
})
