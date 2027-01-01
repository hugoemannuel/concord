import { fireEvent, render, screen } from '@testing-library/react-native'
import { Pressable, Text, Vibration } from 'react-native'
import { GestureHandlerRootView, State } from 'react-native-gesture-handler'
import { fireGestureHandler, getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { SheetProvider } from './sheet/sheetHost'
import { SwipeAction } from './SwipeAction'

const ui = (onTrigger: () => void, enabled = true, onPress = jest.fn()) => (
  <GestureHandlerRootView>
    <SheetProvider>
      <SwipeAction direction="left" icon="arrow-undo" onTrigger={onTrigger} enabled={enabled} testID="arrastar">
        <Pressable onPress={onPress}>
          <Text>oi</Text>
        </Pressable>
      </SwipeAction>
    </SheetProvider>
  </GestureHandlerRootView>
)

const drag = (moves: number[], velocityX = 0) =>
  fireGestureHandler(getByGestureTestId('arrastar'), [
    { state: State.BEGAN, translationX: 0, velocityX: 0 },
    { state: State.ACTIVE, translationX: moves[0], velocityX },
    ...moves.map((translationX) => ({ translationX, velocityX })),
    { state: State.END, translationX: moves.at(-1) ?? 0, velocityX }
  ])

describe('SwipeAction', () => {
  beforeEach(() => jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {}).mockClear())
  afterEach(() => jest.restoreAllMocks())

  it('passou do ponto: vibra uma vez e, ao soltar, dispara', async () => {
    const onTrigger = jest.fn()
    await render(ui(onTrigger))
    drag([-20, -70, -90])
    expect(Vibration.vibrate).toHaveBeenCalledTimes(1)
    expect(onTrigger).toHaveBeenCalledTimes(1)
  })

  it('soltou antes do ponto, ou voltou o dedo: não dispara', async () => {
    const onTrigger = jest.fn()
    await render(ui(onTrigger))
    drag([-20, -30])
    drag([-80, -10])
    expect(onTrigger).not.toHaveBeenCalled()
  })

  it('gesto cancelado (a lista ou o sistema tomou o dedo) não dispara', async () => {
    const onTrigger = jest.fn()
    await render(ui(onTrigger))
    fireGestureHandler(getByGestureTestId('arrastar'), [
      { state: State.BEGAN, translationX: 0 },
      { state: State.ACTIVE, translationX: -90 },
      { state: State.CANCELLED, translationX: -90 }
    ])
    expect(onTrigger).not.toHaveBeenCalled()
  })

  it('desligado não dispara, e o toque continua funcionando', async () => {
    const onTrigger = jest.fn()
    const onPress = jest.fn()
    await render(ui(onTrigger, false, onPress))
    drag([-90])
    expect(onTrigger).not.toHaveBeenCalled()
    await fireEvent.press(screen.getByText('oi'))
    expect(onPress).toHaveBeenCalled()
  })

  // No emulador, arrastar uma conversa já lida a abria: o arrasto dentro da linha valia como toque.
  it('sem o que fazer, fica com o dedo mas não dispara nem vibra', async () => {
    const onTrigger = jest.fn()
    await render(
      <GestureHandlerRootView>
        <SheetProvider>
          <SwipeAction direction="left" icon="checkmark-done" onTrigger={onTrigger} idle testID="arrastar">
            <Text>oi</Text>
          </SwipeAction>
        </SheetProvider>
      </GestureHandlerRootView>
    )
    drag([-20, -90])
    expect(onTrigger).not.toHaveBeenCalled()
    expect(Vibration.vibrate).not.toHaveBeenCalled()
    expect((getByGestureTestId('arrastar') as unknown as { config: { enabled: boolean } }).config.enabled).toBe(true)
  })

  it('fora da raiz do app (sem gestos) só mostra o conteúdo', async () => {
    await render(
      <SwipeAction direction="right" icon="arrow-back" onTrigger={jest.fn()} testID="arrastar">
        <Text>oi</Text>
      </SwipeAction>
    )
    expect(screen.getByText('oi')).toBeOnTheScreen()
  })
})
