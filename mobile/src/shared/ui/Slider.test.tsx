import { fireEvent, render, screen } from '@testing-library/react-native'
import { goesSideways } from './dragPoint'
import { Slider } from './Slider'

const slider = () => screen.getByRole('adjustable', { name: 'Vidro' })

describe('Slider', () => {
  it('tocar num ponto escolhe o valor dele; no mesmo valor não avisa de novo', async () => {
    const onChange = jest.fn()
    await render(<Slider label="Vidro" display="50%" value={50} min={0} max={100} step={5} onChange={onChange} />)
    await fireEvent(slider().parent!, 'layout', { nativeEvent: { layout: { width: 200, height: 44 } } })
    await fireEvent.press(slider(), { nativeEvent: { locationX: 150 } })
    expect(onChange).toHaveBeenLastCalledWith(75)
    onChange.mockClear()
    await fireEvent.press(slider(), { nativeEvent: { locationX: 100 } })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('leitor de tela: um passo de cada vez, sem passar das pontas', async () => {
    const onChange = jest.fn()
    await render(<Slider label="Vidro" display="98%" value={98} min={0} max={100} step={5} onChange={onChange} />)
    await fireEvent(slider(), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(onChange).toHaveBeenLastCalledWith(100)
    await fireEvent(slider(), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(onChange).toHaveBeenLastCalledWith(93)
  })

  it('só pega o dedo que anda para os lados (para cima e para baixo a tela rola)', () => {
    expect(goesSideways({ x: 0, y: 0 }, { x: 12, y: 3 })).toBe(true)
    expect(goesSideways({ x: 0, y: 0 }, { x: 12, y: 20 })).toBe(false)
    expect(goesSideways({ x: 0, y: 0 }, { x: 3, y: 0 })).toBe(false)
  })
})
