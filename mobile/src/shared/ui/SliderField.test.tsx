import { fireEvent, render, screen } from '@testing-library/react-native'
import { SliderField } from './SliderField'

describe('SliderField', () => {
  it('mostra o nome e o valor, e a régua muda de um em um', async () => {
    const onChange = jest.fn()
    await render(<SliderField label="Opacidade" value={50} min={0} max={65} display="50%" onChange={onChange} />)
    expect(screen.getByText('Opacidade')).toBeOnTheScreen()
    expect(screen.getByText('50%')).toBeOnTheScreen()
    await fireEvent(screen.getByLabelText('Opacidade'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } })
    expect(onChange).toHaveBeenCalledWith(51)
  })
})
