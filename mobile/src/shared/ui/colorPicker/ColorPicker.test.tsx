import { fireEvent, render, screen } from '@testing-library/react-native'
import { ColorPicker } from './ColorPicker'

const at = (locationX: number, locationY = 0) => ({ nativeEvent: { locationX, locationY } })
const box = { nativeEvent: { layout: { width: 100, height: 100 } } }

async function picker(value = '#ff0000') {
  const onChange = jest.fn()
  await render(<ColorPicker label="Cor do fundo" value={value} onChange={onChange} />)
  return onChange
}

describe('ColorPicker', () => {
  it('o dedo na área muda saturação e brilho; na barra, o matiz', async () => {
    const onChange = await picker()
    const area = screen.getByLabelText('Cor do fundo: saturação e brilho')
    expect(area.props.accessibilityValue).toEqual({ text: 'Saturação 100%, brilho 100%' })
    await fireEvent(area, 'layout', box)
    await fireEvent(area, 'responderGrant', at(0, 0))
    expect(onChange).toHaveBeenLastCalledWith('#ffffff')
    const hue = screen.getByLabelText('Cor do fundo: matiz')
    await fireEvent(hue, 'layout', box)
    await fireEvent(hue, 'responderMove', at(33.43))
    expect(onChange).toHaveBeenLastCalledWith('#00ff00')
  })

  it('o código aceita a forma curta; inválido não muda a cor e o campo volta ao sair', async () => {
    const onChange = await picker()
    const code = screen.getByLabelText('Cor do fundo: código HEX')
    await fireEvent.changeText(code, 'zzz')
    expect(onChange).not.toHaveBeenCalled()
    await fireEvent(code, 'blur')
    expect(screen.getByLabelText('Cor do fundo: código HEX').props.value).toBe('#ff0000')
    await fireEvent.changeText(code, '0AF')
    expect(onChange).toHaveBeenLastCalledWith('#00aaff')
  })

  it('no leitor de tela, aumentar e diminuir', async () => {
    const onChange = await picker()
    await fireEvent(screen.getByLabelText('Cor do fundo: saturação e brilho'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(onChange).toHaveBeenLastCalledWith('#e60000')
    await fireEvent(screen.getByLabelText('Cor do fundo: matiz'), 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } })
    expect(onChange).toHaveBeenLastCalledWith('#ff002b')
  })
})
