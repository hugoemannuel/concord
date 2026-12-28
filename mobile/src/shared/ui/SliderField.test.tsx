import { fireEvent, render, screen } from '@testing-library/react-native'
import { SliderField } from './SliderField'

const at = (locationX: number) => ({ nativeEvent: { locationX, locationY: 10 } })

async function slider(value = 20) {
  const onChange = jest.fn()
  await render(<SliderField label="Opacidade" value={value} min={0} max={65} display={`${value}%`} onChange={onChange} />)
  const pad = screen.getByLabelText('Opacidade')
  await fireEvent(pad, 'layout', { nativeEvent: { layout: { width: 200, height: 44 } } })
  return { pad, onChange }
}

describe('SliderField', () => {
  it('tocar e arrastar escolhem o valor, sem passar dos limites', async () => {
    const { pad, onChange } = await slider()
    await fireEvent(pad, 'responderGrant', at(100))
    expect(onChange).toHaveBeenLastCalledWith(33)
    await fireEvent(pad, 'responderMove', at(900))
    expect(onChange).toHaveBeenLastCalledWith(65)
  })

  it('o dedo só queria rolar a tela: volta ao valor de antes', async () => {
    const { pad, onChange } = await slider(20)
    await fireEvent(pad, 'responderGrant', at(100))
    await fireEvent(pad, 'responderTerminate')
    expect(onChange).toHaveBeenLastCalledWith(20)
  })

  it('no leitor de tela, aumentar e diminuir', async () => {
    const { pad, onChange } = await slider(20)
    expect(pad.props.accessibilityValue).toEqual({ min: 0, max: 65, now: 20, text: '20%' })
    await fireEvent(pad, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(onChange).toHaveBeenLastCalledWith(23)
    await fireEvent(pad, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(onChange).toHaveBeenLastCalledWith(17)
  })
})
