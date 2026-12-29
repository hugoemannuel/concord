import { fireEvent, render, screen, waitFor } from '@testing-library/react-native'
import { BackHandler } from 'react-native'
import { ApiError } from '../../../shared/api/client'
import { useToastStore } from '../../../shared/store/toastStore'
import { useAuthStore, type User } from '../../auth/store/authStore'
import * as bots from '../../bots/api/bots'
import { BOT_ID, fullBot } from '../../bots/lib/botFixture'
import { useMyBotsStore } from '../../bots/store/myBotsStore'
import { listChannels } from '../../servers/api/channels'
import { getServerDetail } from '../../servers/api/members'
import { Perm } from '../../servers/lib/permissions'
import * as rules from '../api/rules'
import type { BotRule } from '../api/rules'
import { rule } from '../lib/ruleFixture'
import { RulesScreen } from './RulesScreen'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }), router: { push: jest.fn() } }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens')
jest.mock('../../servers/api/channels', () => ({ listChannels: jest.fn() }))
jest.mock('../../servers/api/members', () => ({ getServerDetail: jest.fn() }))
jest.mock('../../bots/api/bots')
jest.mock('../api/rules')

const api = jest.mocked(rules)
const botApi = jest.mocked(bots)
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }))
const last = (name: string) => fireEvent.press(screen.getAllByRole('button', { name }).at(-1)!)
const toast = () => useToastStore.getState().current?.text
const ALL = Perm.ADMINISTRATOR
const target = { id: 's1', name: 'Turma', icon_url: null, installed: true, permissions: ALL }

/** O que está no servidor. */
let saved: BotRule[]

beforeEach(() => {
  jest.clearAllMocks()
  saved = [rule({ id: 'a', name: 'Porta' })]
  useAuthStore.setState({ user: { id: 'bia', username: 'bia' } as User })
  useMyBotsStore.getState().reset()
  const bot = fullBot({ name: 'Porteiro', default_permissions: ALL, reads_messages: true })
  botApi.listMyBots.mockResolvedValue([bot])
  botApi.listInstallTargets.mockResolvedValue([target])
  botApi.listInstalledBots.mockResolvedValue([{ bot, permissions: ALL, reads_messages: true } as never])
  jest.mocked(listChannels).mockResolvedValue([{ id: 'c1', name: 'geral', type: 'text' }] as never)
  jest.mocked(getServerDetail).mockResolvedValue({ server: { id: 's1', name: 'Turma' }, roles: [] } as never)
  api.getRules.mockImplementation(async () => saved)
  api.saveRules.mockImplementation(async (_, next) => (saved = next))
  api.validateRules.mockResolvedValue({ valid: true, errors: [], warnings: [] })
})

const open = async () => {
  const props = { onBack: jest.fn(), onAdd: jest.fn() }
  await render(<RulesScreen botId={BOT_ID} wanted="s1" {...props} />)
  await screen.findByRole('button', { name: /mande uma mensagem em #geral/ })
  return props
}

it('desligar e apagar: vale na hora, e apagar pergunta antes', async () => {
  await open()
  expect(screen.getByText('Regras de Porteiro')).toBeOnTheScreen()
  await fireEvent(screen.getByLabelText('Ligar: Porta'), 'valueChange', false)
  await waitFor(() => expect(saved[0].enabled).toBe(false))
  await press('Mais ações de Porta')
  await fireEvent.press(screen.getByRole('menuitem', { name: 'Apagar' }))
  await press('Apagar regra')
  await waitFor(() => expect(saved).toEqual([]))
  expect(await screen.findByText('Comece por um modelo pronto')).toBeOnTheScreen()
})

it('não deu para desligar: avisa, e a regra fica como estava', async () => {
  api.saveRules.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await open()
  await fireEvent(screen.getByLabelText('Ligar: Porta'), 'valueChange', false)
  await waitFor(() => expect(toast()).toBeTruthy())
  expect(screen.getByLabelText('Ligar: Porta')).toHaveProp('value', true)
})

it('nova regra: gatilho, ação, mensagem; o servidor recusa um campo, e depois aceita', async () => {
  await open()
  await press('Nova regra')
  await press('Alguém sair')
  await press('Mandar uma mensagem num canal')
  await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'Tchau!')
  const problems = { errors: [{ path: 'rules[1].actions[0].content', message: 'Escreva uma mensagem.' }] }
  api.saveRules.mockRejectedValueOnce(new ApiError(400, 'invalid_rules', 'invalid_rules', problems))
  await press('Criar regra')
  expect((await screen.findAllByText('Escreva uma mensagem.')).length).toBeGreaterThan(1)
  await press('Criar regra')
  await waitFor(() => expect(saved).toHaveLength(2))
  expect(saved[1]).toMatchObject({ trigger: { type: 'member_leave' }, actions: [{ type: 'send_message', channel_id: 'c1', content: 'Tchau!' }] })
  expect(toast()).toBe('Regra criada. O bot já está fazendo isto.')
  expect(await screen.findByText('Regras de Porteiro')).toBeOnTheScreen()
})

it('mexeu e não salvou: voltar avisa e fica; Descartar sai sem gravar', async () => {
  const back = jest.spyOn(BackHandler, 'addEventListener')
  await open()
  await press(/mande uma mensagem em #geral/)
  await fireEvent.changeText(screen.getByLabelText('Mensagem'), 'Outra')
  expect((back.mock.calls.at(-1)?.[1] as () => boolean)()).toBe(true)
  expect(toast()).toBe('Salve ou redefina as mudanças antes de sair.')
  expect(screen.getByLabelText('Mensagem')).toHaveProp('value', 'Outra')
  await press('Descartar e voltar')
  expect(await screen.findByText('Regras de Porteiro')).toBeOnTheScreen()
  expect(api.saveRules).not.toHaveBeenCalled()
})

it('testar agora mostra o que o bot fez e o que falhou', async () => {
  api.tryRule.mockResolvedValue([{ action: 'send_message', status: 'failed', detail: 'O canal não existe mais.' }])
  await open()
  await press(/mande uma mensagem em #geral/)
  await press('Testar agora')
  expect(await screen.findByText(/O canal não existe mais\./)).toBeOnTheScreen()
  expect(api.tryRule).toHaveBeenCalledWith(BOT_ID, expect.objectContaining({ id: 'a' }), 's1', '')
})

it('modelo pronto entra com um toque', async () => {
  saved = []
  await render(<RulesScreen botId={BOT_ID} wanted="s1" onBack={jest.fn()} onAdd={jest.fn()} />)
  const [first] = await screen.findAllByRole('button', { name: /oas-vindas/ })
  await fireEvent.press(first)
  await press('Usar este modelo')
  await waitFor(() => expect(saved.length).toBeGreaterThan(0))
})

it('colar da IA: sem regras, com problema e o que vai mudar antes de salvar', async () => {
  await open()
  await press('Colar da IA')
  const paste = (text: string) => fireEvent.changeText(screen.getByLabelText('Resposta da IA'), text)
  await paste('não sei')
  await press('Conferir')
  expect(await screen.findByText(/Não achei as regras neste texto/)).toBeOnTheScreen()
  const answer = JSON.stringify([rule({ name: 'Da IA', trigger: { type: 'member_leave' } })])
  await paste(`Aqui está:\n\`\`\`json\n${answer}\n\`\`\``)
  api.validateRules.mockResolvedValueOnce({ valid: false, errors: [{ path: 'rules[0].name', message: 'Nome longo.' }], warnings: [] })
  await press('Conferir')
  expect(await screen.findByText('Copiar o recado para a IA')).toBeOnTheScreen()
  await press('Conferir')
  expect(await screen.findByText('Confira o que vai mudar')).toBeOnTheScreen()
  expect(api.saveRules).not.toHaveBeenCalled()
  await press('Salvar no bot')
  await waitFor(() => expect(saved.map((r) => r.name)).toEqual(['Porta', 'Da IA']))
  expect(toast()).toBe('Regras salvas. O bot já está usando.')
})

it('bot que não é meu não abre; sem carregar, deixa tentar de novo', async () => {
  api.getRules.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  await render(<RulesScreen botId={BOT_ID} wanted={null} onBack={jest.fn()} onAdd={jest.fn()} />)
  expect(await screen.findByText('Não foi possível carregar as regras.')).toBeOnTheScreen()
  await last('Tentar de novo')
  await screen.findByRole('button', { name: /mande uma mensagem em #geral/ })
  await screen.unmount()
  await render(<RulesScreen botId="outro" wanted={null} onBack={jest.fn()} onAdd={jest.fn()} />)
  expect(await screen.findByText('Não foi possível abrir este bot.')).toBeOnTheScreen()
})
