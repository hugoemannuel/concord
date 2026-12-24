import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/bots', () => ({ listMyBots: vi.fn(), createBot: vi.fn(), deleteBot: vi.fn() }))

const memory = new Map<string, string>()
vi.stubGlobal('sessionStorage', {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => memory.set(k, v),
  removeItem: (k: string) => memory.delete(k)
})

import { useAuthStore, type User } from '../../auth/store/authStore'
import { createBot, deleteBot, listMyBots } from '../api/bots'
import { BOT_ID, fullBot } from '../lib/botFixture'
import { useSettingsStore } from '../../settings/store/settingsStore'
import { useAddBotStore } from './addBotStore'
import { useBotsPageStore } from './botsPageStore'
import { useMyBotsStore } from './myBotsStore'

const as = (id: string | null): void => useAuthStore.setState({ user: id ? ({ id } as User) : null })

describe('meus bots', () => {
  beforeEach(() => {
    as('bia')
    useMyBotsStore.getState().reset()
    vi.mocked(listMyBots).mockReset()
  })

  it('criar põe na lista e guarda o token só até a ficha fechar', async () => {
    vi.mocked(createBot).mockResolvedValue({ bot: fullBot(), token: 'sb_x' })
    const bot = await useMyBotsStore.getState().create('  Ajudante ')
    expect(createBot).toHaveBeenCalledWith('Ajudante')
    expect(useMyBotsStore.getState().tokens[bot.id]).toBe('sb_x')
    useBotsPageStore.getState().openBot(bot.id)
    useBotsPageStore.getState().close()
    expect(useMyBotsStore.getState().tokens).toEqual({})
    expect(useBotsPageStore.getState().botId).toBeNull()
  })

  it('fechar as Configurações com a ficha aberta também esquece o token', () => {
    useSettingsStore.setState({ open: true })
    useMyBotsStore.getState().keepToken(BOT_ID, 'sb_x')
    useBotsPageStore.getState().openBot(BOT_ID, 'avancado')
    useSettingsStore.getState().forceClose()
    expect(useMyBotsStore.getState().tokens).toEqual({})
    expect(useBotsPageStore.getState()).toMatchObject({ botId: null, tab: 'comecar' })
  })

  it('salvar troca a ficha e apagar tira da lista', async () => {
    vi.mocked(listMyBots).mockResolvedValue([fullBot()])
    await useMyBotsStore.getState().load()
    useMyBotsStore.getState().replace(fullBot({ name: 'Novo' }))
    expect(useMyBotsStore.getState().bots?.[0].name).toBe('Novo')
    await useMyBotsStore.getState().remove(BOT_ID)
    expect(deleteBot).toHaveBeenCalledWith(BOT_ID)
    expect(useMyBotsStore.getState().bots).toEqual([])
  })

  it('falhou: avisa e deixa tentar de novo', async () => {
    vi.mocked(listMyBots).mockRejectedValue(new Error('x'))
    await useMyBotsStore.getState().load()
    expect(useMyBotsStore.getState()).toMatchObject({ failed: true, bots: null })
  })

  it('trocou de conta: some tudo, inclusive a resposta que chega atrasada', async () => {
    let answer: (bots: never[]) => void = () => undefined
    vi.mocked(listMyBots).mockReturnValue(new Promise((done) => (answer = done)))
    useMyBotsStore.getState().keepToken(BOT_ID, 'sb_x')
    const loading = useMyBotsStore.getState().load()
    as('caio')
    answer([fullBot()] as never[])
    await loading
    expect(useMyBotsStore.getState()).toMatchObject({ bots: null, tokens: {} })
  })
})

describe('bot esperando para ser adicionado', () => {
  it('sobrevive ao login na mesma aba e some ao fechar', async () => {
    useAddBotStore.getState().open(BOT_ID, 's1')
    expect(useAddBotStore.getState()).toMatchObject({ botId: BOT_ID, serverId: 's1' })
    vi.resetModules()
    const again = await import('./addBotStore')
    expect(again.useAddBotStore.getState().botId).toBe(BOT_ID)
    useAddBotStore.getState().close()
    expect(memory.size).toBe(0)
  })

  it('lixo no armazenamento não abre nada', async () => {
    memory.set('salinha-add-bot', '../../time')
    vi.resetModules()
    const again = await import('./addBotStore')
    expect(again.useAddBotStore.getState().botId).toBeNull()
  })
})
