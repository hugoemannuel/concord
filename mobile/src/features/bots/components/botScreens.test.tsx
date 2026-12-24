import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore, type User } from '../../auth/store/authStore'
import { useCommandStore } from '../../botMessages/store/commandStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { pickProfileImage } from '../../profile/lib/pickProfileImage'
import { ALL_PERMISSIONS, Perm } from '../../servers/lib/permissions'
import * as bots from '../api/bots'
import { BOT_ID, fullBot, publicBot } from '../lib/botFixture'
import { useBotInstallsStore } from '../store/botInstallsStore'
import { useMyBotsStore } from '../store/myBotsStore'
import { AddBotScreen } from './add/AddBotScreen'
import { BotCardExtras } from './card/BotCardExtras'
import { ServerBotsSection } from './server/ServerBotsSection'
import { BotsSection } from './settings/BotsSection'
import { MyBotScreen } from './settings/MyBotScreen'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), router: { push: jest.fn() } }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens')
jest.mock('../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))
jest.mock('../../botMessages/api/interactions', () => ({ listRoomCommands: jest.fn().mockResolvedValue([]), sendInteraction: jest.fn() }))
jest.mock('../api/bots')

const api = jest.mocked(bots)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const toast = () => useToastStore.getState().current?.text
const TALK = Perm.VIEW_CHANNEL | Perm.SEND_MESSAGES
const target = { id: 's1', name: 'Turma', icon_url: null, installed: false, permissions: TALK }

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'bia' } as User })
  useMyBotsStore.getState().reset()
  api.listDirectory.mockResolvedValue([])
})

describe('adicionar um bot pelo link', () => {
  const props = { wanted: null, onOpenServer: jest.fn(), onClose: jest.fn() }

  it('mostra o que ele vai poder fazer e se lê as mensagens, e manda só o que a pessoa deixou', async () => {
    api.getBot.mockResolvedValue(publicBot({ name: 'Dado', reads_messages: true, default_permissions: TALK | Perm.BAN_MEMBERS }))
    api.listInstallTargets.mockResolvedValue([target, { ...target, id: 's2', name: 'Outra', installed: true }])
    await render(<AddBotScreen botId={BOT_ID} {...props} />)
    // O único servidor que falta já vem marcado; onde ele está, travado.
    expect(await screen.findByRole('radio', { name: 'Turma' })).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Outra, já está aqui' })).toBeDisabled()
    expect(screen.getByText(/mas você não tem para dar/)).toBeOnTheScreen()
    await fireEvent(screen.getByLabelText('Enviar mensagens'), 'valueChange', false)
    await fireEvent(screen.getByLabelText('Deixar ler as mensagens'), 'valueChange', false)
    await press('Adicionar a Turma')
    expect(api.installBot).toHaveBeenCalledWith('s1', BOT_ID, { permissions: Perm.VIEW_CHANNEL, reads_messages: false })
    expect(await screen.findByText('Dado já está em Turma.')).toBeOnTheScreen()
    await press('Ir para o servidor')
    expect(props.onOpenServer).toHaveBeenCalledWith('s1')
  })

  it('o servidor recusou: o motivo em português, e a tela continua', async () => {
    api.getBot.mockResolvedValue(publicBot())
    api.listInstallTargets.mockResolvedValue([target])
    api.installBot.mockRejectedValueOnce(new ApiError(403, 'x', 'banned'))
    await render(<AddBotScreen botId={BOT_ID} {...props} />)
    await screen.findByRole('radio', { name: 'Turma' })
    await press('Adicionar a Turma')
    await waitFor(() => expect(toast()).toContain('banido'))
    expect(screen.getByRole('button', { name: 'Adicionar a Turma' })).toBeOnTheScreen()
  })

  it('link que não vale não pergunta nada ao servidor; bot privado diz e deixa tentar de novo', async () => {
    const view = await render(<AddBotScreen botId="../../time" {...props} />)
    expect(screen.getByText('Este link de bot não vale.')).toBeOnTheScreen()
    expect(api.getBot).not.toHaveBeenCalled()
    api.getBot.mockRejectedValue(new ApiError(404, 'x', 'bot_not_found'))
    await view.rerender(<AddBotScreen key="b" botId={BOT_ID} {...props} />)
    expect(await screen.findByText(/é privado/)).toBeOnTheScreen()
    await press('Tentar de novo')
    expect(api.getBot).toHaveBeenCalledTimes(2)
  })

  it('quem não gerencia servidor nenhum não tem onde pôr', async () => {
    api.getBot.mockResolvedValue(publicBot())
    api.listInstallTargets.mockResolvedValue([])
    await render(<AddBotScreen botId={BOT_ID} {...props} />)
    expect(await screen.findByText(/Você não gerencia nenhum servidor/)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Escolha um servidor' })).toBeDisabled()
  })
})

describe('no perfil do bot', () => {
  it('dono, selo, comandos da sala aberta e adicionar, já com o servidor', async () => {
    api.getBot.mockResolvedValue(publicBot({ owner: { id: 'caio', display_name: 'Caio' }, verified: true, visibility: 'public' }))
    useActiveRoomStore.getState().enter({ kind: 'channel', id: 'c1' })
    useCommandStore.setState({ byRoom: { 'channel:c1': [{ id: BOT_ID, username: 'b', display_name: 'B', commands: [{ name: 'rolar', description: '' }] }] } })
    await render(<BotCardExtras botId={BOT_ID} serverId="s1" />)
    expect(await screen.findByText('Caio')).toBeOnTheScreen()
    expect(screen.getByText('Verificado pelo time da Salinha')).toBeOnTheScreen()
    await press('Adicionar ao servidor')
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/bots/[botId]/adicionar', params: { botId: BOT_ID, servidor: 's1' } })
    useActiveRoomStore.getState().reset()
  })

  it('bot privado de outra pessoa: sem adicionar', async () => {
    api.getBot.mockResolvedValue(publicBot({ owner: { id: 'caio', display_name: 'Caio' }, visibility: 'private' }))
    await render(<BotCardExtras botId={BOT_ID} />)
    await screen.findByText('Caio')
    expect(screen.queryByRole('button', { name: 'Adicionar ao servidor' })).toBeNull()
  })
})

describe('bots do servidor', () => {
  const installed = (over: object = {}) => ({ bot: publicBot({ name: 'Dado', reads_messages: true }), role_id: 'r', permissions: TALK, reads_messages: true, installed_by: null, installed_at: '2026-12-23T15:00:00Z', ...over })

  it('lista, muda o que ele pode e tira', async () => {
    api.listInstalledBots.mockResolvedValue([installed()])
    api.installBot.mockResolvedValue(installed({ permissions: Perm.VIEW_CHANNEL, reads_messages: false }))
    await render(<ServerBotsSection serverId="s1" perms={ALL_PERMISSIONS} />)
    expect(await screen.findByText('Ver canais, Enviar mensagens')).toBeOnTheScreen()
    await press('Permissões de Dado')
    await fireEvent(screen.getByLabelText('Ler todas as mensagens'), 'valueChange', false)
    await fireEvent(screen.getByLabelText('Enviar mensagens'), 'valueChange', false)
    await press('Salvar')
    expect(api.installBot).toHaveBeenCalledWith('s1', BOT_ID, { permissions: Perm.VIEW_CHANNEL, reads_messages: false })
    expect(await screen.findByText('Ver canais')).toBeOnTheScreen()
    expect(screen.queryByText('Lê as mensagens dos canais que enxerga')).toBeNull()
    await press('Tirar Dado')
    await press('Tirar do servidor')
    expect(api.uninstallBot).toHaveBeenCalledWith('s1', BOT_ID)
    expect(await screen.findByText('Nenhum bot neste servidor ainda.')).toBeOnTheScreen()
  })

  it('recusa ao salvar aparece na própria folha', async () => {
    api.listInstalledBots.mockResolvedValue([installed()])
    api.installBot.mockRejectedValueOnce(new ApiError(403, 'x', 'role_hierarchy'))
    await render(<ServerBotsSection serverId="s1" perms={ALL_PERMISSIONS} />)
    await screen.findByText('Ver canais, Enviar mensagens')
    await press('Permissões de Dado')
    await press('Salvar')
    expect(await screen.findByText(/O cargo do bot está acima do seu/)).toBeOnTheScreen()
  })

  it('pelo link: abre a confirmação com este servidor; link errado avisa', async () => {
    api.listInstalledBots.mockResolvedValue([])
    await render(<ServerBotsSection serverId="s1" perms={ALL_PERMISSIONS} />)
    await fireEvent.changeText(screen.getByLabelText('Link do bot'), 'https://exemplo.com')
    await press('Adicionar pelo link')
    expect(screen.getByText('Não é um link de bot.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Link do bot'), `https://app-salinha.bhrx.com.br/bots/${BOT_ID}/adicionar`)
    await press('Adicionar pelo link')
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/bots/[botId]/adicionar', params: { botId: BOT_ID, servidor: 's1' } })
    // Voltou com um bot a mais: a lista é pedida de novo.
    await act(() => useBotInstallsStore.getState().bump())
    expect(api.listInstalledBots).toHaveBeenCalledTimes(2)
  })
})

describe('meus bots', () => {
  it('criar pede só o nome e abre a ficha; o que fica no computador está dito, com o link', async () => {
    api.listMyBots.mockResolvedValue([])
    api.createBot.mockResolvedValue({ bot: fullBot(), token: 'sb_segredo' })
    await render(<BotsSection />)
    await screen.findByText('Crie o seu primeiro bot')
    await press('Criar bot')
    expect(screen.getByText('Dê um nome ao bot.')).toBeOnTheScreen()
    await fireEvent.changeText(screen.getByLabelText('Nome do bot'), 'Dado')
    await press('Criar bot')
    expect(api.createBot).toHaveBeenCalledWith('Dado')
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/bots/[botId]', params: { botId: BOT_ID } })
    expect(screen.getByRole('link', { name: 'app-salinha.bhrx.com.br' })).toBeOnTheScreen()
  })

  const open = async () => {
    api.listMyBots.mockResolvedValue([fullBot({ name: 'Dado', bio: '', description: '' })])
    const props = { onBack: jest.fn(), onAdd: jest.fn() }
    const view = await render(<MyBotScreen botId={BOT_ID} {...props} />)
    await screen.findByText('Perfil')
    return { ...view, ...props }
  }

  it('foto salva na hora; nome no Salvar, só o que mudou', async () => {
    const file = { uri: 'file:///a.png', name: 'a.png', mimeType: 'image/png' }
    jest.mocked(pickProfileImage).mockResolvedValue({ file })
    api.uploadBotAvatar.mockResolvedValue(fullBot({ name: 'Dado', bio: '', description: '', avatar_url: '/api/x' }))
    api.updateBot.mockResolvedValue(fullBot({ name: 'Dadinho', bio: '', description: '' }))
    await open()
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    await press('Trocar foto')
    await waitFor(() => expect(api.uploadBotAvatar).toHaveBeenCalledWith(BOT_ID, file))
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Dadinho')
    await press('Salvar')
    expect(api.updateBot).toHaveBeenCalledWith(BOT_ID, { name: 'Dadinho' })
  })

  it('foto que não serve: diz o motivo e não manda', async () => {
    jest.mocked(pickProfileImage).mockResolvedValue({ error: 'A imagem pode ter até 10 MB.' })
    await open()
    await press('Trocar foto')
    await waitFor(() => expect(toast()).toBe('A imagem pode ter até 10 MB.'))
    expect(api.uploadBotAvatar).not.toHaveBeenCalled()
  })

  it('token novo aparece uma vez, dá para copiar, e some ao sair da ficha', async () => {
    api.newBotToken.mockResolvedValue({ token: 'sb_novo' })
    const { unmount } = await open()
    expect(screen.queryByText('Guarde o token do bot')).toBeNull()
    await press('Gerar novo token')
    await press('Gerar novo')
    expect(await screen.findByText('sb_novo')).toBeOnTheScreen()
    await press('Copiar token')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('sb_novo')
    await unmount()
    expect(useMyBotsStore.getState().tokens).toEqual({})
  })

  it('público, leitura e o que ele pede salvam na hora; o link se copia', async () => {
    api.updateBot.mockImplementation((_, patch) => Promise.resolve(fullBot({ name: 'Dado', ...patch } as never)))
    await open()
    await fireEvent(screen.getByLabelText('Ler todas as mensagens'), 'valueChange', true)
    await fireEvent.press(screen.getByRole('radio', { name: 'Dar cargos' }))
    await waitFor(() => expect(api.updateBot).toHaveBeenCalledWith(BOT_ID, { default_permissions: expect.any(Number) }))
    expect(api.updateBot).toHaveBeenCalledWith(BOT_ID, { reads_messages: true })
    await press('Copiar link')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(`https://app-salinha.bhrx.com.br/bots/${BOT_ID}/adicionar`)
  })

  it('apagar pede confirmação e volta para a lista; bot que não é meu não abre', async () => {
    const { onBack } = await open()
    await press('Apagar bot')
    await fireEvent.press(screen.getAllByRole('button', { name: 'Apagar bot' }).at(-1)!)
    await waitFor(() => expect(onBack).toHaveBeenCalled())
    expect(api.deleteBot).toHaveBeenCalledWith(BOT_ID)
    await render(<MyBotScreen botId="outro" onBack={jest.fn()} onAdd={jest.fn()} />)
    expect(screen.getByText('Não foi possível abrir este bot.')).toBeOnTheScreen()
  })
})
