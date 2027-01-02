import { fireEvent, render, screen } from '@testing-library/react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { SheetProvider } from './sheet/sheetHost'
import { Slider } from './Slider'

const ruler = (onChange = jest.fn()) => <Slider label="Vidro" display="50%" value={50} min={0} max={100} step={5} onChange={onChange} />

describe('SideClaim (em volta da régua)', () => {
  it('na tela que volta com o dedo, fica com o arrasto antes dela (18), sem tirar o toque do controle', async () => {
    const onChange = jest.fn()
    await render(
      <GestureHandlerRootView>
        <SheetProvider>{ruler(onChange)}</SheetProvider>
      </GestureHandlerRootView>
    )
    const { config } = getByGestureTestId('dedo-do-controle') as unknown as { config: Record<string, unknown> }
    expect(config).toMatchObject({ cancelsJSResponder: false })
    expect(JSON.stringify(config)).toContain('-6')
    const slider = screen.getByRole('adjustable', { name: 'Vidro' })
    await fireEvent(slider.parent!, 'layout', { nativeEvent: { layout: { width: 200, height: 44 } } })
    await fireEvent.press(slider, { nativeEvent: { locationX: 150 } })
    expect(onChange).toHaveBeenLastCalledWith(75)
  })

  it('fora da raiz do app (sem gestos) só mostra o controle', async () => {
    await render(ruler())
    expect(screen.getByRole('adjustable', { name: 'Vidro' })).toBeOnTheScreen()
  })
})
