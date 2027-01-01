import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Text } from 'react-native'
import { VoiceRecordSlot } from './VoiceRecordSlot'

const touch = (pageX: number, pageY = 0) => ({ nativeEvent: { pageX, pageY } })

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.useRealTimers())

describe('VoiceRecordSlot', () => {
  it('segurar troca o campo pela faixa; soltar envia', async () => {
    const onRecorded = jest.fn().mockResolvedValue(true)
    await render(
      <VoiceRecordSlot showMic onRecorded={onRecorded}>
        <Text>campo</Text>
      </VoiceRecordSlot>
    )
    const mic = screen.getByRole('button', { name: 'Gravar áudio' })
    await act(async () => fireEvent(mic, 'responderGrant', touch(100)))
    expect(screen.queryByText('campo')).toBeNull()
    expect(screen.getByText('Solte para enviar')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(1500))
    await act(async () => fireEvent(mic, 'responderRelease', touch(100)))
    expect(onRecorded).toHaveBeenCalled()
    expect(screen.getByText('campo')).toBeOnTheScreen()
  })

  it('arrastar para fora mostra "Solte para cancelar" e não envia', async () => {
    const onRecorded = jest.fn().mockResolvedValue(true)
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

  // Na proposta, a tela inteira volta ao arrastar para a direita: gravando, o dedo é só do microfone.
  it('fica com o dedo desde o toque (o `true` do grant)', async () => {
    await render(
      <VoiceRecordSlot showMic onRecorded={jest.fn()}>
        <Text>campo</Text>
      </VoiceRecordSlot>
    )
    let kept: unknown
    await act(async () => {
      kept = screen.getByRole('button', { name: 'Gravar áudio' }).props.onResponderGrant(touch(100))
    })
    expect(kept).toBe(true)
  })

  it('arrastar para cima guarda a gravação para ouvir; dali envia ou descarta', async () => {
    const onRecorded = jest.fn().mockResolvedValue(true)
    await render(
      <VoiceRecordSlot showMic onRecorded={onRecorded}>
        <Text>campo</Text>
      </VoiceRecordSlot>
    )
    const record = async () => {
      const mic = screen.getByRole('button', { name: 'Gravar áudio' })
      await act(async () => fireEvent(mic, 'responderGrant', touch(300, 700)))
      await act(async () => jest.advanceTimersByTime(3000))
      await act(async () => fireEvent(mic, 'responderMove', touch(290, 560)))
      expect(screen.getByText('Solte para ouvir antes de enviar')).toBeOnTheScreen()
      await act(async () => fireEvent(mic, 'responderRelease', touch(290, 560)))
    }
    await record()
    expect(onRecorded).not.toHaveBeenCalled()
    expect(screen.getByText('0:03')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Descartar gravação' }))
    expect(screen.getByText('campo')).toBeOnTheScreen()
    await record()
    // Falhou: a gravação não se perde.
    onRecorded.mockResolvedValueOnce(false)
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar gravação' }))
    expect(screen.getByRole('button', { name: 'Tocar' })).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar gravação' }))
    expect(onRecorded).toHaveBeenCalledTimes(2)
    expect(onRecorded).toHaveBeenCalledWith(expect.objectContaining({ name: 'gravacao.m4a' }))
    expect(screen.getByText('campo')).toBeOnTheScreen()
  })
})
