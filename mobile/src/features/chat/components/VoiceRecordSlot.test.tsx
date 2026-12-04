import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { VoiceRecordSlot } from './VoiceRecordSlot'

const touch = (pageX: number, pageY = 0) => ({ nativeEvent: { pageX, pageY } })

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('VoiceRecordSlot', () => {
  it('segurar troca o campo pela faixa; soltar envia', async () => {
    const onRecorded = jest.fn()
    await render(
      <VoiceRecordSlot showMic onRecorded={onRecorded}>
        <Text>campo</Text>
      </VoiceRecordSlot>
    )
    const mic = screen.getByRole('button', { name: 'Gravar áudio' })
    await act(async () => fireEvent(mic, 'responderGrant', touch(100)))
    expect(screen.queryByText('campo')).toBeNull()
    expect(screen.getByText('Solte para enviar · arraste para fora para cancelar')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(1500))
    await act(async () => fireEvent(mic, 'responderRelease', touch(100)))
    expect(onRecorded).toHaveBeenCalled()
    expect(screen.getByText('campo')).toBeOnTheScreen()
  })

  it('arrastar para fora mostra "Solte para cancelar" e não envia', async () => {
    const onRecorded = jest.fn()
    await render(
      <VoiceRecordSlot showMic onRecorded={onRecorded}>
        <Text>campo</Text>
      </VoiceRecordSlot>
    )
    const mic = screen.getByRole('button', { name: 'Gravar áudio' })
    await act(async () => fireEvent(mic, 'responderGrant', touch(300)))
    await act(async () => jest.advanceTimersByTime(1500))
    await act(async () => fireEvent(mic, 'responderMove', touch(150)))
    expect(screen.getByText('Solte para cancelar')).toBeOnTheScreen()
    await act(async () => fireEvent(mic, 'responderRelease', touch(150)))
    expect(onRecorded).not.toHaveBeenCalled()
  })
})
