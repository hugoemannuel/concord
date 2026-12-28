import { fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { hideKeyboard, placeViews, showKeyboard } from '../../../tests/mocks/keyboard'
import { KeyboardScreen } from './KeyboardScreen'
import { ModalSheet } from './ModalSheet'
import { SheetProvider, SheetScreen } from './sheet/sheetHost'

jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 48, bottom: 24, left: 0, right: 0 }) }))

const room = (
  <KeyboardScreen style={{ flex: 1 }}>
    <Text>conversa</Text>
  </KeyboardScreen>
)
const padding = () => screen.getByText('conversa', { includeHiddenElements: true }).parent

describe('KeyboardScreen', () => {
  afterEach(hideKeyboard)

  // Regressão: a conta era feita só com a área segura, e com uma faixa no topo (sem internet, e-mail não
  // confirmado, atualização) o campo de baixo ficava atrás do teclado.
  it('encolhe até o topo do teclado, com a faixa que houver em cima', async () => {
    placeViews(88, 688) // 48 da área segura + 40 de faixa; termina em 776, em cima da barra de navegação
    await render(room)
    await showKeyboard(500)
    expect(padding()).toHaveStyle({ paddingBottom: 276 })
    await hideKeyboard()
    expect(padding()).not.toHaveStyle({ paddingBottom: 276 })
  })

  it('a faixa que aparece com o teclado aberto entra na conta', async () => {
    placeViews(48, 728)
    await render(room)
    await showKeyboard(500)
    placeViews(48, 700)
    await fireEvent(padding()!, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 400, height: 700 } } })
    expect(padding()).toHaveStyle({ paddingBottom: 248 })
  })

  it('com uma folha por cima ou outra tela na frente, o teclado não é desta tela', async () => {
    placeViews(48, 728)
    const app = (focused: boolean, sheet: boolean) => (
      <GestureHandlerRootView>
        <SheetProvider>
          <SheetScreen focused={focused}>{room}</SheetScreen>
          {sheet ? <ModalSheet title="Folha">{null}</ModalSheet> : null}
        </SheetProvider>
      </GestureHandlerRootView>
    )
    const { rerender } = await render(app(true, true))
    await showKeyboard(500)
    expect(padding()).not.toHaveStyle({ paddingBottom: 276 })
    await rerender(app(false, false))
    expect(padding()).not.toHaveStyle({ paddingBottom: 276 })
    await rerender(app(true, false))
    expect(padding()).toHaveStyle({ paddingBottom: 276 })
  })
})
