import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { fetchOptIn, saveOptIn } from '../api/salinhas'
import { SalinhasEmJogoSection } from './SalinhasEmJogoSection'

jest.mock('../api/salinhas', () => ({ fetchOptIn: jest.fn(), saveOptIn: jest.fn() }))

describe('SalinhasEmJogoSection', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    useToastStore.setState({ current: null })
    ;(fetchOptIn as jest.Mock).mockResolvedValue({ enabled: true })
  })

  it('ligado mostra como funciona; desligar salva e avisa o que acontece', async () => {
    ;(saveOptIn as jest.Mock).mockResolvedValue({ enabled: false })
    await render(<SalinhasEmJogoSection serverId="toca" />)
    await act(async () => {})
    expect(screen.getByText('O acesso do convidado acaba sozinho no fim da partida.')).toBeOnTheScreen()
    await fireEvent(screen.getByRole('switch'), 'valueChange', false)
    await act(async () => {})
    expect(saveOptIn).toHaveBeenCalledWith('toca', false)
    expect(screen.getByText('Fora de Salinhas em Jogo.')).toBeOnTheScreen()
  })

  it('falha ao salvar: volta ao valor de antes e mostra o erro', async () => {
    ;(saveOptIn as jest.Mock).mockRejectedValue(new Error('você não pode fazer isso nesta partida'))
    await render(<SalinhasEmJogoSection serverId="toca" />)
    await act(async () => {})
    await fireEvent(screen.getByRole('switch'), 'valueChange', false)
    await act(async () => {})
    expect(screen.queryByText('Fora de Salinhas em Jogo.')).toBeNull()
    expect(useToastStore.getState().current?.text).toBe('Você não pode fazer isso nesta partida.')
  })
})
