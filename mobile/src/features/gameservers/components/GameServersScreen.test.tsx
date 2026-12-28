import { act, fireEvent, render, screen } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { Linking } from 'react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import { fetchGameSuggestions, sendGameSuggestion } from '../api/gameSuggestions'
import { GameServersScreen } from './GameServersScreen'

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: jest.fn(), fetchGameSuggestions: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const list = fetchGameSuggestions as jest.Mock
const send = sendGameSuggestion as jest.Mock

const suggestion = { id: 's1', game: 'Valheim', user_id: 'u1', username: 'ana', display_name: 'Ana', created_at: '2026-12-10T15:04:00Z' }

const setup = async () => {
  const onBack = jest.fn()
  await render(<GameServersScreen onBack={onBack} />)
  await act(async () => {})
  return onBack
}

beforeEach(() => {
  jest.clearAllMocks()
  useToastStore.setState({ current: null })
  list.mockResolvedValue({ suggestions: [], can_view: false })
  send.mockResolvedValue({ id: 's2', game: 'Valheim', user_id: 'u1', created_at: '2026-12-10T12:00:00Z' })
})

describe('GameServersScreen', () => {
  it('título, introdução e um cartão por servidor (porta só no Terraria)', async () => {
    await setup()
    expect(screen.getByText('Servidores de Jogos')).toBeOnTheScreen()
    expect(screen.getByText('Servidores da Salinha para jogar com a galera. Copie o endereço e entre pelo jogo.')).toBeOnTheScreen()
    expect(screen.getByText('Minecraft')).toBeOnTheScreen()
    expect(screen.getByText('Versão Java 26.3 e Bedrock')).toBeOnTheScreen()
    expect(screen.getByText('mine-salinha.bhrx.com.br')).toBeOnTheScreen()
    expect(screen.getAllByText('No Bedrock (celular e Windows), use o mesmo endereço. A porta já vem preenchida.')).toHaveLength(1)
    expect(screen.getByText('Terraria')).toBeOnTheScreen()
    expect(screen.getByText('Versão 1.4.6.2')).toBeOnTheScreen()
    expect(screen.getByText('terraria-salinha.bhrx.com.br')).toBeOnTheScreen()
    expect(screen.getByText('7777')).toBeOnTheScreen()
    expect(screen.getAllByText('Porta')).toHaveLength(1)
  })

  it('o Cobbleverse tem o instalador de mods, que abre o link fora do app', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never)
    await setup()
    expect(screen.getByText('Minecraft Cobbleverse')).toBeOnTheScreen()
    expect(screen.getByText('Versão Java 1.21.1')).toBeOnTheScreen()
    expect(screen.getByText('cobbleverse-salinha.bhrx.com.br')).toBeOnTheScreen()
    expect(screen.getAllByRole('button', { name: 'Baixar instalador de mods' })).toHaveLength(1)
    expect(screen.getAllByText('Para Windows. Baixa e instala todos os mods sozinho.')).toHaveLength(1)
    await fireEvent.press(screen.getByRole('button', { name: 'Baixar instalador de mods' }))
    expect(openURL).toHaveBeenCalledWith('https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat')
    openURL.mockRestore()
  })

  it('Copiar copia só o endereço e avisa', async () => {
    await setup()
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Copiar endereço do Terraria' })))
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('terraria-salinha.bhrx.com.br')
    expect(useToastStore.getState().current?.text).toBe('Endereço copiado!')
  })

  it('voltar volta', async () => {
    const onBack = await setup()
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }))
    expect(onBack).toHaveBeenCalled()
  })

  it('tem a caixa de sugestão, que envia', async () => {
    await setup()
    expect(screen.getByText('Qual jogo você quer ver por aqui?')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByPlaceholderText('Ex.: Valheim, Project Zomboid…'), 'Valheim')
    await act(async () => fireEvent.press(screen.getByRole('button', { name: 'Enviar sugestão' })))
    expect(send).toHaveBeenCalledWith('Valheim')
    expect(screen.getByText('Valeu! Sua sugestão chegou para o time.')).toBeOnTheScreen()
  })

  it('quem não é do time não vê as sugestões recebidas', async () => {
    await setup()
    expect(screen.queryByText('Sugestões recebidas')).toBeNull()
  })

  it('o time vê cada jogo uma vez, busca por qualquer grafia e abre a linha para ver quem pediu', async () => {
    list.mockResolvedValue({
      suggestions: [suggestion],
      groups: [
        {
          game: 'Minecraft',
          people: 2,
          requests: 2,
          last_at: suggestion.created_at,
          spellings: ['Mine craft'],
          suggesters: [
            { user_id: 'u1', username: 'ana', display_name: 'Ana' },
            { user_id: 'u2', username: 'bia', display_name: 'Bia' }
          ]
        }
      ],
      total: 2,
      can_view: true
    })
    await setup()
    expect(screen.getByText('Sugestões recebidas')).toBeOnTheScreen()
    expect(screen.getByText('2 sugestões · 1 jogo')).toBeOnTheScreen()
    expect(screen.getByText(/^último pedido em/)).toBeOnTheScreen()
    expect(screen.queryByText('Também escrito como: Mine craft')).toBeNull()
    await fireEvent.changeText(screen.getByLabelText('Buscar jogo'), 'zelda')
    expect(screen.getByText('Nenhum jogo encontrado.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Buscar jogo'), 'mine CRAFT')
    await fireEvent.press(screen.getByRole('button', { name: 'Minecraft, 2 pessoas' }))
    expect(screen.getByText('Também escrito como: Mine craft')).toBeOnTheScreen()
    expect(screen.getByText('Ana @ana')).toBeOnTheScreen()
    expect(screen.getByText('Bia @bia')).toBeOnTheScreen()
  })

  it('servidor antigo (sem grupos): cada sugestão aparece como um jogo', async () => {
    list.mockResolvedValue({ suggestions: [suggestion], can_view: true })
    await setup()
    await fireEvent.press(screen.getByRole('button', { name: 'Valheim, 1 pessoa' }))
    expect(screen.getByText('Ana @ana')).toBeOnTheScreen()
  })

  it('o time sem nenhuma sugestão vê o aviso de vazio', async () => {
    list.mockResolvedValue({ suggestions: [], can_view: true })
    await setup()
    expect(screen.getByText('Nenhuma sugestão ainda.')).toBeOnTheScreen()
  })

  it('a lista não carregou: some a seção, o resto continua', async () => {
    list.mockRejectedValue(new Error('rede'))
    await setup()
    expect(screen.queryByText('Sugestões recebidas')).toBeNull()
    expect(screen.getByText('Minecraft')).toBeOnTheScreen()
  })
})
