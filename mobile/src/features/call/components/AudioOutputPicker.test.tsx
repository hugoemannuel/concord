import { fireEvent, render, screen } from '@testing-library/react-native'
import { bindAudioOutput } from '../lib/audioOutput'
import { useAudioOutputStore } from '../store/audioOutputStore'
import { AudioOutputPicker } from './AudioOutputPicker'

const list = jest.fn()
const select = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  select.mockResolvedValue(undefined)
  useAudioOutputStore.getState().reset()
  bindAudioOutput({ list, select })
})

describe('saída de som', () => {
  it('mostra só o que está ligado, com a automática marcada; escolher troca na hora', async () => {
    list.mockResolvedValue(['speaker', 'earpiece', 'desconhecida'])
    await render(<AudioOutputPicker />)
    expect(await screen.findByRole('radio', { name: 'Viva-voz' })).toBeChecked()
    expect(screen.queryByRole('radio', { name: 'Bluetooth' })).toBeNull()
    await fireEvent.press(screen.getByRole('radio', { name: 'Telefone no ouvido' }))
    expect(select).toHaveBeenCalledWith('earpiece')
    expect(await screen.findByRole('radio', { name: 'Telefone no ouvido' })).toBeChecked()
  })

  it('o fone escolhido foi desligado: volta para a do aparelho', async () => {
    useAudioOutputStore.setState({ available: ['headset', 'speaker'], chosen: 'headset' })
    list.mockResolvedValue(['speaker', 'earpiece'])
    await render(<AudioOutputPicker />)
    expect(await screen.findByRole('radio', { name: 'Viva-voz' })).toBeChecked()
    expect(useAudioOutputStore.getState().chosen).toBeNull()
  })

  it('falhou ao ler: avisa e tenta de novo', async () => {
    list.mockRejectedValueOnce(new Error('x')).mockResolvedValue(['bluetooth', 'speaker'])
    await render(<AudioOutputPicker />)
    await fireEvent.press(await screen.findByRole('button', { name: 'Tentar de novo' }))
    expect(await screen.findByRole('radio', { name: 'Bluetooth' })).toBeChecked()
  })
})
