import { useAuthStore, type User } from '../../auth/store/authStore'
import { createBot, deleteBot, listMyBots, type Bot } from '../api/bots'
import { BOT_ID, fullBot } from '../lib/botFixture'
import { useMyBotsStore } from './myBotsStore'

jest.mock('../../auth/lib/secureTokens')
jest.mock('../api/bots', () => ({ listMyBots: jest.fn(), createBot: jest.fn(), deleteBot: jest.fn() }))

const as = (id: string | null): void => {
  useAuthStore.setState({ user: id ? ({ id } as User) : null })
}

describe('meus bots', () => {
  beforeEach(() => {
    as('bia')
    useMyBotsStore.getState().reset()
    jest.mocked(listMyBots).mockReset()
  })

  it('criar põe na lista e guarda o token só até a ficha fechar', async () => {
    jest.mocked(createBot).mockResolvedValue({ bot: fullBot(), token: 'sb_x' })
    const bot = await useMyBotsStore.getState().create('  Ajudante ')
    expect(createBot).toHaveBeenCalledWith('Ajudante')
    expect(useMyBotsStore.getState().tokens[bot.id]).toBe('sb_x')
    useMyBotsStore.getState().forgetToken(bot.id)
    expect(useMyBotsStore.getState().tokens).toEqual({})
  })

  it('salvar troca a ficha e apagar tira da lista', async () => {
    jest.mocked(listMyBots).mockResolvedValue([fullBot()])
    await useMyBotsStore.getState().load()
    useMyBotsStore.getState().replace(fullBot({ name: 'Novo' }))
    expect(useMyBotsStore.getState().bots?.[0].name).toBe('Novo')
    await useMyBotsStore.getState().remove(BOT_ID)
    expect(deleteBot).toHaveBeenCalledWith(BOT_ID)
    expect(useMyBotsStore.getState().bots).toEqual([])
  })

  it('a lista pedida antes de criar não apaga o bot novo nem o token', async () => {
    let answer: (bots: Bot[]) => void = () => undefined
    jest.mocked(listMyBots).mockReturnValue(new Promise((done) => (answer = done)))
    jest.mocked(createBot).mockResolvedValue({ bot: fullBot(), token: 'sb_x' })
    const loading = useMyBotsStore.getState().load()
    await useMyBotsStore.getState().create('Novo')
    answer([])
    await loading
    expect(useMyBotsStore.getState().bots).toHaveLength(1)
    expect(useMyBotsStore.getState().tokens[BOT_ID]).toBe('sb_x')
  })

  it('falhou: avisa e deixa tentar de novo', async () => {
    jest.mocked(listMyBots).mockRejectedValue(new Error('x'))
    await useMyBotsStore.getState().load()
    expect(useMyBotsStore.getState()).toMatchObject({ failed: true, bots: null })
  })

  it('trocou de conta: some tudo, inclusive a resposta que chega atrasada', async () => {
    let answer: (bots: never[]) => void = () => undefined
    jest.mocked(listMyBots).mockReturnValue(new Promise((done) => (answer = done)))
    useMyBotsStore.getState().keepToken(BOT_ID, 'sb_x')
    const loading = useMyBotsStore.getState().load()
    as('caio')
    answer([fullBot()] as never[])
    await loading
    expect(useMyBotsStore.getState()).toMatchObject({ bots: null, tokens: {} })
  })
})
