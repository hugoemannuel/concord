import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import * as Clipboard from 'expo-clipboard'
import { BackHandler, Linking } from 'react-native'
import { useToastStore } from '../../../../shared/store/toastStore'
import { useAuthStore, type User } from '../../../auth/store/authStore'
import { getRulesSchema } from '../../../botRules/api/rules'
import { getProfile } from '../../../profile/api/users'
import { pickProfileImage } from '../../../profile/lib/pickProfileImage'
import { listChannels } from '../../../servers/api/channels'
import { getServerDetail } from '../../../servers/api/members'
import { Perm } from '../../../servers/lib/permissions'
import * as bots from '../../api/bots'
import { BOT_ID, fullBot } from '../../lib/botFixture'
import { useBotInstallsStore } from '../../store/botInstallsStore'
import { useMyBotsStore } from '../../store/myBotsStore'
import { BotsSection } from './BotsSection'
import { MyBotScreen } from './MyBotScreen'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), router: { push: jest.fn() } }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../auth/lib/secureTokens')
jest.mock('../../../profile/lib/pickProfileImage', () => ({ pickProfileImage: jest.fn() }))
jest.mock('../../../profile/api/users', () => ({ getProfile: jest.fn() }))
jest.mock('../../../botRules/api/rules', () => ({ getRulesSchema: jest.fn() }))
jest.mock('../../../servers/api/channels', () => ({ listChannels: jest.fn() }))
jest.mock('../../../servers/api/members', () => ({ getServerDetail: jest.fn() }))
jest.mock('../../api/bots')

const api = jest.mocked(bots)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))
const tab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }))
const pick = (name: string) => fireEvent.press(screen.getByRole('radio', { name }))
const toast = () => useToastStore.getState().current?.text
const target = { id: 's1', name: 'Turma', icon_url: null, installed: false, permissions: Perm.VIEW_CHANNEL }

beforeEach(() => {
  jest.clearAllMocks()
  useAuthStore.setState({ user: { id: 'bia' } as User })
  useMyBotsStore.getState().reset()
  api.listDirectory.mockResolvedValue([])
  api.listInstallTargets.mockResolvedValue([target, { ...target, id: 's2', name: 'Clube', installed: true }])
  api.updateBot.mockImplementation((_, patch) => Promise.resolve(fullBot({ ...patch } as never)))
  jest.mocked(getProfile).mockResolvedValue({ status: 'offline' } as never)
  jest.mocked(getRulesSchema).mockResolvedValue({} as never)
  jest.mocked(listChannels).mockResolvedValue([{ id: 'c1', name: 'geral', type: 'text' }] as never)
  jest.mocked(getServerDetail).mockResolvedValue({ server: { id: 's2', name: 'Clube' }, roles: [] } as never)
})

const open = async (over: Parameters<typeof fullBot>[0] = {}) => {
  api.listMyBots.mockResolvedValue([fullBot(over)])
  const props = { onBack: jest.fn(), onAdd: jest.fn(), onRules: jest.fn() }
  const view = await render(<MyBotScreen botId={BOT_ID} {...props} />)
  await screen.findByRole('tab', { name: 'Começar' })
  return { ...view, ...props }
}

describe('Começar', () => {
  it('já mostra o servidor em que ele está; outro dá para adicionar; as regras abrem com ele', async () => {
    const { onAdd, onRules } = await open()
    expect(await screen.findByText('Já está aqui')).toBeOnTheScreen()
    await press('Abrir as regras')
    expect(onRules).toHaveBeenCalledWith('s2')
    await fireEvent.press(screen.getByLabelText(/^Servidor/))
    await fireEvent.press(screen.getAllByText('Turma').at(-1)!)
    await press('Adicionar aqui')
    expect(onAdd).toHaveBeenCalledWith('s1')
    // Adicionou na outra tela: a lista se atualiza.
    api.listInstallTargets.mockResolvedValue([{ ...target, installed: true }])
    await act(async () => useBotInstallsStore.setState((s) => ({ version: s.version + 1 })))
    expect(await screen.findByText('Já está aqui')).toBeOnTheScreen()
  })

  it('sem servidor: diz o que fazer; bot público ganha o link', async () => {
    api.listInstallTargets.mockResolvedValue([])
    await open()
    expect(await screen.findByText(/Você ainda não gerencia nenhum servidor/)).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Copiar link' })).toBeOnTheScreen()
  })

  it('com IA: copia o pedido com os canais e abre o site; nunca leva o token', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined)
    useMyBotsStore.setState({ tokens: { [BOT_ID]: 'sb_segredo' } })
    const { onRules } = await open()
    await pick('Com IA')
    await fireEvent.changeText(screen.getByLabelText('O que o bot deve fazer'), 'lembre do futebol')
    await waitFor(() => expect(screen.getByText(/dos cargos de Clube/)).toBeOnTheScreen())
    await press('Copiar e abrir o Claude')
    const sent = jest.mocked(Clipboard.setStringAsync).mock.calls[0][0]
    expect(sent).toContain('lembre do futebol')
    expect(sent).toContain('#geral: c1')
    expect(sent).not.toContain('sb_segredo')
    expect(openURL).toHaveBeenCalled()
    await press('Abrir as regras')
    expect(onRules).toHaveBeenCalledWith('s2')
    // O pedido não se perde ao trocar de caminho; código manda para os passos.
    await pick('Um programa em código')
    await press('Ver os passos')
    expect(screen.getByText('bot.mjs')).toBeOnTheScreen()
    await pick('Com IA')
    expect(screen.getByLabelText('O que o bot deve fazer')).toHaveProp('value', 'lembre do futebol')
  })

  it('com código: o token vai no arquivo copiado, escondido na tela, e o sinal muda quando ele liga', async () => {
    jest.mocked(getProfile).mockResolvedValue({ status: 'online' } as never)
    useMyBotsStore.setState({ tokens: { [BOT_ID]: 'sb_segredo' } })
    await open()
    await pick('Com código')
    expect(screen.getByLabelText('.env')).not.toHaveTextContent(/sb_segredo/)
    await press('Copiar .env')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringContaining('SALINHA_TOKEN=sb_segredo'))
    expect(await screen.findByText(/Seu bot está online!/)).toBeOnTheScreen()
  })
})

describe('Perfil', () => {
  it('mudou e não salvou: não troca de aba nem sai, nem pelo botão do Android', async () => {
    const back = jest.spyOn(BackHandler, 'addEventListener')
    const { onBack } = await open()
    await tab('Perfil')
    await fireEvent.changeText(screen.getByLabelText('Nome'), 'Dadinho')
    await tab('Acesso')
    expect(toast()).toBe('Salve ou redefina as mudanças antes de sair.')
    expect(screen.getByLabelText('Nome')).toBeOnTheScreen()
    await press('Voltar')
    expect((back.mock.calls.at(-1)?.[1] as () => boolean)()).toBe(true)
    expect(onBack).not.toHaveBeenCalled()
    await press('Redefinir')
    await press('Voltar')
    expect(onBack).toHaveBeenCalled()
  })

  it('cor vai no Salvar; banner salva na hora', async () => {
    const file = { uri: 'file:///b.png', name: 'b.png', mimeType: 'image/png' }
    jest.mocked(pickProfileImage).mockResolvedValue({ file })
    api.uploadBotImage.mockResolvedValue(fullBot({ accent_color: '#112233', banner_url: '/api/b' }))
    await open({ accent_color: '#112233' })
    await tab('Perfil')
    await press('Escolher banner')
    await waitFor(() => expect(api.uploadBotImage).toHaveBeenCalledWith(BOT_ID, 'banner', file))
    expect(await screen.findByRole('button', { name: 'Tirar banner' })).toBeOnTheScreen()
    await press('Usar a cor padrão')
    await press('Salvar')
    expect(api.updateBot).toHaveBeenCalledWith(BOT_ID, { accent_color: '' })
  })
})

describe('Acesso', () => {
  it('permissões uma por uma só valem no Salvar', async () => {
    await open({ default_permissions: 0 })
    await tab('Acesso')
    await press('Escolher uma por uma')
    await fireEvent(screen.getByLabelText('Banir membros'), 'valueChange', true)
    expect(api.updateBot).not.toHaveBeenCalled()
    await press('Salvar permissões')
    expect(api.updateBot).toHaveBeenCalledWith(BOT_ID, { default_permissions: Perm.BAN_MEMBERS })
  })

  it('vitrine: pedir, desistir, recado do time e o que falta', async () => {
    api.requestListing.mockResolvedValue(fullBot({ listing: 'pending' }))
    api.withdrawListing.mockResolvedValue(fullBot({ listing: 'rejected', listing_note: 'Troque a foto.', description: '' }))
    await open()
    await tab('Acesso')
    await press('Pedir para entrar na vitrine')
    await press('Desistir do pedido')
    expect(screen.getByText('Recado do time: Troque a foto.')).toBeOnTheScreen()
    expect(screen.getByRole('button', { name: 'Pedir para entrar na vitrine' })).toBeDisabled()
    expect(screen.getByText('Escreva uma descrição na aba Perfil para poder pedir.')).toBeOnTheScreen()
  })
})

describe('Avançado', () => {
  it('endereço dos comandos: salva, e o desligado deixa salvar de novo', async () => {
    await open({ interactions_url: 'https://eu.casa', interactions_disabled_at: '2026-12-28T10:00:00Z', interactions_error: 'Respondeu 500.' })
    await tab('Avançado')
    expect(screen.getByText('Este endereço falhou muitas vezes seguidas e foi desligado. Respondeu 500. Arrume e salve de novo para religar.')).toBeOnTheScreen()
    await press('Salvar')
    expect(api.updateBot).toHaveBeenCalledWith(BOT_ID, { interactions_url: 'https://eu.casa' })
    expect(toast()).toBe('Endereço salvo.')
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled()
    await press('Copiar id')
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(BOT_ID)
  })
})

it('Bots e API: a vitrine está a uma aba', async () => {
  api.listMyBots.mockResolvedValue([])
  api.listDirectory.mockResolvedValue([fullBot({ name: 'Porteiro' })])
  await render(<BotsSection />)
  await tab('Vitrine')
  await fireEvent.press(await screen.findByRole('button', { name: 'Adicionar Porteiro' }))
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/bots/[botId]/adicionar', params: { botId: BOT_ID } })
})
