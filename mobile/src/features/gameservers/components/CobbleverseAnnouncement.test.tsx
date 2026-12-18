import { fireEvent, render, screen } from '@testing-library/react-native'
import { Linking } from 'react-native'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { CobbleverseAnnouncement } from './CobbleverseAnnouncement'
import { GameServersAnnouncement } from './GameServersAnnouncement'

jest.mock('../api/gameSuggestions', () => ({ sendGameSuggestion: jest.fn(), fetchGameSuggestions: jest.fn() }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))

const TEXT =
  'Agora também temos um servidor de Minecraft com Pokémon: capture, batalhe, desafie ginásios e enfrente raids com a galera. No Windows, o instalador baixa e instala todos os mods sozinho, no Minecraft original ou alternativo.'

const setup = async () => {
  const props = { onClose: jest.fn(), onOpen: jest.fn() }
  await render(<CobbleverseAnnouncement {...props} />)
  return props
}

afterEach(() => {
  jest.restoreAllMocks()
})

describe('CobbleverseAnnouncement', () => {
  it('mostra os textos aprovados, sem a caixa de sugestão de jogo', async () => {
    await setup()
    expect(screen.getByText('Novidade')).toBeOnTheScreen()
    expect(screen.getByText('Chegou o Cobbleverse da Salinha!')).toBeOnTheScreen()
    expect(screen.getByText(TEXT)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Baixar instalador' })).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Ver jogos da Salinha' })).toBeOnTheScreen()
    expect(screen.getByText('Fechar')).toBeOnTheScreen()
    expect(screen.queryByText('Qual jogo você quer ver por aqui?')).toBeNull()
  })

  it('Baixar instalador abre o link fora do app e não fecha', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never)
    const { onClose } = await setup()
    await fireEvent.press(screen.getByRole('button', { name: 'Baixar instalador' }))
    expect(openURL).toHaveBeenCalledWith('https://salinha.bhrx.com.br/cobbleverse/instalar-cobbleverse.bat')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('Ver jogos da Salinha abre a tela; Fechar fecha', async () => {
    const { onClose, onOpen } = await setup()
    await fireEvent.press(screen.getByRole('button', { name: 'Ver jogos da Salinha' }))
    expect(onOpen).toHaveBeenCalledWith('/servidores-de-jogos')
    await fireEvent.press(screen.getByText('Fechar'))
    expect(onClose).toHaveBeenCalled()
  })
})

describe('registro', () => {
  it('o anúncio do Cobbleverse vem depois do dos servidores de jogos e continua na lista', () => {
    const ids = ANNOUNCEMENTS.map((a) => a.id)
    expect(ids.indexOf('cobbleverse-da-salinha')).toBeGreaterThan(ids.indexOf('servidores-de-jogos'))
    expect(ANNOUNCEMENTS.find((a) => a.id === 'cobbleverse-da-salinha')?.Content).toBe(CobbleverseAnnouncement)
    expect(ANNOUNCEMENTS.find((a) => a.id === 'servidores-de-jogos')?.Content).toBe(GameServersAnnouncement)
  })
})
