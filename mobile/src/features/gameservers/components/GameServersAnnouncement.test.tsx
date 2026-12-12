import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../shared/api/client'
import { sendGameSuggestion } from '../api/gameSuggestions'
import { GameServersAnnouncement } from './GameServersAnnouncement'

jest.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: jest.fn(), fetchGameSuggestions: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const send = sendGameSuggestion as jest.Mock
const PLACEHOLDER = 'Ex.: Valheim, Project Zomboid…'

const setup = async () => {
  const props = { onClose: jest.fn(), onOpen: jest.fn() }
  await render(<GameServersAnnouncement {...props} />)
  return props
}
const sendButton = () => screen.getByRole('button', { name: 'Enviar sugestão' })

beforeEach(() => {
  jest.clearAllMocks()
  send.mockResolvedValue({ id: 's1', game: 'Valheim', user_id: 'u1', created_at: '2026-12-10T12:00:00Z' })
})

describe('GameServersAnnouncement', () => {
  it('mostra os textos aprovados', async () => {
    await setup()
    expect(screen.getByText('Novidade')).toBeOnTheScreen()
    expect(screen.getByText('A Salinha agora tem servidores de jogos')).toBeOnTheScreen()
    expect(screen.getByText('Já dá para jogar Minecraft e Terraria nos servidores da Salinha. E é só o começo: vamos colocar mais jogos.')).toBeOnTheScreen()
    expect(screen.getByText('Qual jogo você quer ver por aqui?')).toBeOnTheScreen()
    expect(screen.getByPlaceholderText(PLACEHOLDER)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ver servidores' })).toBeOnTheScreen()
    expect(screen.getByText('Fechar')).toBeOnTheScreen()
  })

  it('Enviar sugestão fica desativado com o campo vazio ou só com espaços', async () => {
    await setup()
    expect(sendButton()).toBeDisabled()
    await fireEvent.changeText(screen.getByPlaceholderText(PLACEHOLDER), '   ')
    expect(sendButton()).toBeDisabled()
  })

  it('envia o nome aparado, agradece, limpa o campo e não fecha', async () => {
    const { onClose, onOpen } = await setup()
    await fireEvent.changeText(screen.getByPlaceholderText(PLACEHOLDER), '  Valheim ')
    await act(async () => fireEvent.press(sendButton()))
    expect(send).toHaveBeenCalledWith('Valheim')
    expect(screen.getByText('Valeu! Sua sugestão chegou para o time.')).toBeOnTheScreen()
    expect(screen.getByPlaceholderText(PLACEHOLDER).props.value).toBe('')
    expect(onClose).not.toHaveBeenCalled()
    expect(onOpen).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Ver servidores' })).toBeOnTheScreen()
  })

  it('escrever outra apaga o agradecimento e o erro da anterior', async () => {
    await setup()
    const input = screen.getByPlaceholderText(PLACEHOLDER)
    await fireEvent.changeText(input, 'Valheim')
    await act(async () => fireEvent.press(sendButton()))
    await fireEvent.changeText(input, 'R')
    expect(screen.queryByText('Valeu! Sua sugestão chegou para o time.')).toBeNull()

    send.mockRejectedValue(new ApiError(500, 'boom'))
    await act(async () => fireEvent.press(sendButton()))
    await fireEvent.changeText(input, 'Rust')
    expect(screen.queryByText('Não deu para enviar a sugestão. Tente de novo.')).toBeNull()
  })

  it('o enviar do teclado manda a sugestão, sem fechar', async () => {
    const { onClose } = await setup()
    const input = screen.getByPlaceholderText(PLACEHOLDER)
    expect(input.props.returnKeyType).toBe('send')
    expect(input.props.maxLength).toBe(80)
    await fireEvent.changeText(input, 'Project Zomboid')
    await act(async () => fireEvent(input, 'submitEditing'))
    expect(send).toHaveBeenCalledWith('Project Zomboid')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('o enviar do teclado com o campo vazio não manda nada', async () => {
    await setup()
    await act(async () => fireEvent(screen.getByPlaceholderText(PLACEHOLDER), 'submitEditing'))
    expect(send).not.toHaveBeenCalled()
  })

  it('erro ao enviar: mensagem curta e o texto fica no campo', async () => {
    send.mockRejectedValue(new ApiError(500, 'boom'))
    await setup()
    await fireEvent.changeText(screen.getByPlaceholderText(PLACEHOLDER), 'Valheim')
    await act(async () => fireEvent.press(sendButton()))
    expect(screen.getByText('Não deu para enviar a sugestão. Tente de novo.')).toBeOnTheScreen()
    expect(screen.getByPlaceholderText(PLACEHOLDER).props.value).toBe('Valheim')
  })

  it('no limite de envios mostra a mensagem do servidor', async () => {
    send.mockRejectedValue(new ApiError(429, 'muitas sugestões, espere um pouco'))
    await setup()
    await fireEvent.changeText(screen.getByPlaceholderText(PLACEHOLDER), 'Valheim')
    await act(async () => fireEvent.press(sendButton()))
    expect(screen.getByText('Muitas sugestões, espere um pouco.')).toBeOnTheScreen()
  })

  it('Ver servidores abre a tela; Fechar fecha', async () => {
    const { onClose, onOpen } = await setup()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver servidores' }))
    expect(onOpen).toHaveBeenCalledWith('/servidores-de-jogos')
    await fireEvent.press(screen.getByText('Fechar'))
    expect(onClose).toHaveBeenCalled()
  })
})
