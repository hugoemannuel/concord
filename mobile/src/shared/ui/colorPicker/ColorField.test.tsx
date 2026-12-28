import { fireEvent, render, screen } from '@testing-library/react-native'
import { useState } from 'react'
import { Pressable } from 'react-native'
import { ColorField } from './ColorField'

/** Um dono de verdade, com um botão que muda a cor por fora (uma predefinição, "Surpreenda-me"). */
function Owner({ start = '#5865f2', onColor }: { start?: string; onColor?: (c: string) => void }) {
  const [color, setColor] = useState(start)
  return (
    <>
      <ColorField
        label="Cor"
        value={color}
        onChange={(c) => {
          setColor(c)
          onColor?.(c)
        }}
      />
      <Pressable accessibilityRole="button" accessibilityLabel="Por fora" onPress={() => setColor('#ff0000')} />
    </>
  )
}

const open = () => fireEvent.press(screen.getByRole('button', { name: 'Cor' }))
const code = () => screen.getByLabelText('Cor (código)')
const area = () => screen.getByLabelText('Cor: saturação e brilho')
const touch = (x: number, y = 0) => ({ nativeEvent: { locationX: x, locationY: y } })

describe('ColorField', () => {
  it('o código e a área acompanham a cor que muda por fora', async () => {
    await render(<Owner />)
    await open()
    expect(code().props.value).toBe('#5865f2')
    await fireEvent.press(screen.getByRole('button', { name: 'Por fora' }))
    expect(code().props.value).toBe('#ff0000')
    expect(area().props.accessibilityValue.text).toBe('Saturação 100%, brilho 100%')
  })

  it('escolher uma cor não fecha o seletor', async () => {
    await render(<Owner />)
    await open()
    await fireEvent.press(screen.getByRole('button', { name: 'Cor: #dc2626' }))
    expect(code().props.value).toBe('#dc2626')
  })

  it('cor livre: arrastar na área e na barra de matiz muda a cor', async () => {
    const onColor = jest.fn()
    await render(<Owner start="#ff0000" onColor={onColor} />)
    await open()
    await fireEvent(area(), 'layout', { nativeEvent: { layout: { width: 200, height: 100 } } })
    await fireEvent(area(), 'responderGrant', touch(100, 0))
    expect(onColor).toHaveBeenLastCalledWith('#ff8080')
    await fireEvent(area(), 'responderRelease', touch(100, 0))
    const hue = screen.getByLabelText('Cor: matiz')
    await fireEvent(hue, 'layout', { nativeEvent: { layout: { width: 359, height: 44 } } })
    await fireEvent(hue, 'responderGrant', touch(120))
    await fireEvent(hue, 'responderRelease', touch(120))
    expect(onColor).toHaveBeenLastCalledWith('#80ff80')
  })

  it('o preto não perde o matiz escolhido', async () => {
    await render(<Owner start="#00ff00" />)
    await open()
    await fireEvent(area(), 'layout', { nativeEvent: { layout: { width: 200, height: 100 } } })
    await fireEvent(area(), 'responderGrant', touch(200, 100))
    await fireEvent(area(), 'responderRelease', touch(200, 100))
    expect(code().props.value).toBe('#000000')
    expect(screen.getByLabelText('Cor: matiz').props.accessibilityValue.text).toBe('120 graus')
  })

  it('código colado sem # vale; código inválido não muda a cor e volta ao sair do campo', async () => {
    const onColor = jest.fn()
    await render(<Owner onColor={onColor} />)
    await open()
    await fireEvent.changeText(code(), 'ABC')
    expect(onColor).toHaveBeenLastCalledWith('#aabbcc')
    onColor.mockClear()
    await fireEvent.changeText(code(), '#12')
    expect(onColor).not.toHaveBeenCalled()
    await fireEvent(code(), 'blur')
    expect(code().props.value).toBe('#aabbcc')
  })
})
