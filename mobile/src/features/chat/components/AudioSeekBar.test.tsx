import { act, render, screen } from '@testing-library/react-native'
import { AudioSeekBar } from './AudioSeekBar'

describe('AudioSeekBar', () => {
  // Sem isto o Android deixaria o gesto de responder tomar o dedo no meio do arraste.
  it('ao tocar, a barra fica com o dedo e nenhum gesto em volta o toma', async () => {
    await render(<AudioSeekBar current={0} total={10} onSeek={jest.fn()} />)
    const { onResponderGrant, onResponderTerminationRequest } = screen.getByTestId('audio-barra').props
    expect(onResponderTerminationRequest()).toBe(false)
    let kept: unknown
    await act(async () => {
      kept = onResponderGrant({ nativeEvent: { locationX: 0 } })
    })
    expect(kept).toBe(true)
  })
})
