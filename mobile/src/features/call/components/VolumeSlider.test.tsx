import { act, render, screen } from '@testing-library/react-native'
import { VolumeSlider } from './VolumeSlider'

describe('VolumeSlider', () => {
  // Em Configurações → Voz, a tela inteira se arrasta para voltar: aumentar o volume sairia dela.
  it('fica com o dedo desde o toque (o `true` do grant)', async () => {
    await render(<VolumeSlider label="Volume de saída" value={1} onChange={jest.fn()} />)
    let kept: unknown
    await act(async () => {
      kept = screen.getByRole('adjustable', { name: 'Volume de saída' }).props.onResponderGrant({ nativeEvent: { locationX: 10 } })
    })
    expect(kept).toBe(true)
  })
})
