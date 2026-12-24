import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { fetchSettings, saveSettings } from '../api/salinhas'
import { useServersStore } from '../../servers/store/serversStore'
import { SalinhasEmJogoSection } from './SalinhasEmJogoSection'

jest.mock('../api/salinhas', () => ({ fetchSettings: jest.fn(), saveSettings: jest.fn() }))

describe('SalinhasEmJogoSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useToastStore.setState({ current: null })
    ;(fetchSettings as jest.Mock).mockResolvedValue({ enabled: true, post_channel_id: null })
  })

  it('ligado mostra como funciona; desligar salva e avisa o que acontece', async () => {
    ;(saveSettings as jest.Mock).mockResolvedValue({ enabled: false })
    await render(<SalinhasEmJogoSection serverId="toca" />)
    await act(async () => {})
    expect(screen.getByText('O acesso do convidado acaba sozinho no fim da partida.')).toBeOnTheScreen()
    await fireEvent(screen.getByRole('switch'), 'valueChange', false)
    await act(async () => {})
    expect(saveSettings).toHaveBeenCalledWith('toca', { enabled: false })
    expect(screen.getByText('Fora de Salinhas em Jogo.')).toBeOnTheScreen()
  })

  it('falha ao salvar: volta ao valor de antes e mostra o erro', async () => {
    ;(saveSettings as jest.Mock).mockRejectedValue(new Error('você não pode fazer isso nesta partida'))
    await render(<SalinhasEmJogoSection serverId="toca" />)
    await act(async () => {})
    await fireEvent(screen.getByRole('switch'), 'valueChange', false)
    await act(async () => {})
    expect(screen.queryByText('Fora de Salinhas em Jogo.')).toBeNull()
    expect(useToastStore.getState().current?.text).toBe('Você não pode fazer isso nesta partida.')
  })

  it('escolhe o canal dos convites; os de voz e de sistema ficam de fora', async () => {
    const channel = (id: string, type: string, is_system = false) => ({ id, name: id, type, is_system, server_id: 'toca' }) as never
    useServersStore.setState({ channelsByServer: { toca: [channel('jogos', 'text'), channel('lobby', 'voice'), channel('clips', 'text', true)] } })
    ;(saveSettings as jest.Mock).mockResolvedValue({ enabled: true, post_channel_id: 'jogos' })
    await render(<SalinhasEmJogoSection serverId="toca" />)
    await act(async () => {})
    expect(screen.queryByLabelText('# lobby')).toBeNull()
    expect(screen.queryByLabelText('# clips')).toBeNull()
    await fireEvent.press(screen.getByLabelText('# jogos'))
    await act(async () => {})
    expect(saveSettings).toHaveBeenCalledWith('toca', { post_channel_id: 'jogos' })
    expect(screen.getByLabelText('# jogos')).toBeSelected()
  })
})
