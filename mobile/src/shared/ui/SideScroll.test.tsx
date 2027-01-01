import { fireEvent, render, screen } from '@testing-library/react-native'
import { FlatList, Text, Vibration } from 'react-native'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { getByGestureTestId } from 'react-native-gesture-handler/jest-utils'
import { drag } from '../../../tests/mocks/drag'
import { SheetProvider } from './sheet/sheetHost'
import { SideScroll } from './SideScroll'
import { SwipeAction } from './SwipeAction'

const show = async (content: number) => {
  await render(
    <GestureHandlerRootView>
      <SheetProvider>
        <SideScroll testID="codigo">
          <Text>const a = 1</Text>
        </SideScroll>
      </SheetProvider>
    </GestureHandlerRootView>
  )
  await fireEvent(screen.getByTestId('codigo'), 'layout', { nativeEvent: { layout: { width: 200, height: 40, x: 0, y: 0 } } })
  await fireEvent(screen.getByTestId('codigo'), 'contentSizeChange', content, 40)
}
const claim = () => (getByGestureTestId('codigo') as unknown as { config: { enabled: boolean; activeOffsetXStart: number; activeOffsetXEnd: number } }).config

describe('SideScroll', () => {
  // Regressão: no aparelho, arrastar devagar um código comprido respondia a mensagem em vez de rolar.
  it('com o que rolar, fica com o arrasto antes da SwipeAction (18), nos dois sentidos', async () => {
    await show(900)
    expect(claim().enabled).toBe(true)
    expect(claim().activeOffsetXStart).toBeGreaterThan(-18)
    expect(claim().activeOffsetXEnd).toBeLessThan(18)
  })

  it('se o conteúdo cabe, deixa o arrasto para quem está em volta', async () => {
    await show(150)
    expect(claim().enabled).toBe(false)
  })

  it('fora da raiz do app (sem gestos) continua mostrando o conteúdo', async () => {
    await render(
      <SideScroll>
        <Text>oi</Text>
      </SideScroll>
    )
    expect(screen.getByText('oi')).toBeOnTheScreen()
  })

  it('numa FlatList deitada, também fica com o arrasto', async () => {
    await render(
      <GestureHandlerRootView>
        <SheetProvider>
          <FlatList horizontal testID="codigo" data={['a', 'b']} renderItem={({ item }) => <Text>{item}</Text>} renderScrollComponent={(props) => <SideScroll {...props} />} />
        </SheetProvider>
      </GestureHandlerRootView>
    )
    expect(screen.getByText('b')).toBeOnTheScreen()
    await fireEvent(screen.getByTestId('codigo'), 'layout', { nativeEvent: { layout: { width: 200, height: 40, x: 0, y: 0 } } })
    await fireEvent(screen.getByTestId('codigo'), 'contentSizeChange', 900, 40)
    expect(claim().enabled).toBe(true)
  })

  describe('dentro da tela que volta com o dedo', () => {
    const scrollTo = (x: number) => fireEvent.scroll(screen.getByTestId('codigo'), { nativeEvent: { contentOffset: { x, y: 0 } } })
    const inScreen = async (direction: 'left' | 'right') => {
      const onTrigger = jest.fn()
      jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {})
      await render(
        <GestureHandlerRootView>
          <SheetProvider>
            <SwipeAction direction={direction} icon="arrow-back" onTrigger={onTrigger}>
              <SideScroll testID="codigo">
                <Text>abas</Text>
              </SideScroll>
            </SwipeAction>
          </SheetProvider>
        </GestureHandlerRootView>
      )
      await fireEvent(screen.getByTestId('codigo'), 'layout', { nativeEvent: { layout: { width: 200, height: 40, x: 0, y: 0 } } })
      await fireEvent(screen.getByTestId('codigo'), 'contentSizeChange', 900, 40)
      return onTrigger
    }

    it('parada na ponta esquerda, arrastar para a direita volta a tela', async () => {
      const onTrigger = await inScreen('right')
      await drag('codigo-sair', { translationX: 90 })
      expect(onTrigger).toHaveBeenCalledTimes(1)
      // Para o outro lado continua sendo a rolagem.
      expect(claim().activeOffsetXStart).toBeGreaterThan(-18)
    })

    it('já rolada, arrastar para a direita só rola', async () => {
      const onTrigger = await inScreen('right')
      await scrollTo(120)
      await drag('codigo-sair', { translationX: 90 })
      expect(onTrigger).not.toHaveBeenCalled()
      expect(claim().activeOffsetXEnd).toBeLessThan(18)
    })

    it('numa mensagem (que só se arrasta para a esquerda) nada muda', async () => {
      const onTrigger = await inScreen('left')
      await drag('codigo-sair', { translationX: 90 })
      expect(onTrigger).not.toHaveBeenCalled()
      expect(claim().activeOffsetXEnd).toBeLessThan(18)
    })
  })
})
