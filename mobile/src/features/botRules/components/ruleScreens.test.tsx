import { fireEvent, render, screen } from '@testing-library/react-native'
import { fullBot } from '../../bots/lib/botFixture'
import { Perm } from '../../servers/lib/permissions'
import type { BotRule, RuleAction, Trigger } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import { ACTIONS, TRIGGERS } from '../lib/catalog'
import { newAction, newRule, newTrigger } from '../lib/draft'
import { PLACES, rule } from '../lib/ruleFixture'
import { TEMPLATES } from '../lib/templates'
import { RuleForm } from './form/RuleForm'
import { NewRule } from './list/NewRule'
import { RuleList } from './list/RuleList'
import { TemplateSetup } from './list/TemplateSetup'
import { MessagePreview } from './message/MessagePreview'

// As mesmas situações do desktop (botRules/components/ruleScreens.test.tsx).
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }), router: { push: jest.fn() } }))
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn().mockResolvedValue(true) }))
jest.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../auth/lib/secureTokens')

const noop = (): void => undefined
const later = async (): Promise<void> => undefined
const bot = fullBot({ name: 'Porteiro' })
const all = { reads: true, permissions: Perm.ADMINISTRATOR }
const place = (over: Partial<BotPlace> = {}): BotPlace => ({ places: PLACES, access: { asks: all, has: all }, installed: true, fix: later, ...over })
const see = (text: string | RegExp) => expect(screen.getAllByText(text).length).toBeGreaterThan(0)
const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }))

const list = (rules: BotRule[], over: Partial<BotPlace> = {}) =>
  render(<RuleList rules={rules} place={place(over)} busy={false} onNew={noop} onEdit={noop} onImport={noop} onToggle={noop} onDelete={later} onUseTemplate={later} />)

interface FormOver {
  rules?: BotRule[]
  errors?: Record<string, string>
  place?: BotPlace
}
const form = (initial: BotRule, over: FormOver = {}) =>
  render(<RuleForm bot={bot} initial={initial} isNew={!initial.id} rules={over.rules ?? []} place={over.place ?? place()} errors={over.errors ?? {}} refusals={0} saving={false} onSave={noop} onRecheck={noop} onClose={noop} />)

const withButton: RuleAction = {
  type: 'send_message',
  channel_id: 'c1',
  content: 'Oi',
  components: [
    {
      type: 1,
      components: [
        { type: 2, style: 3, label: 'Quero', custom_id: 'b1', emoji: '🎮' },
        { type: 2, style: 5, label: 'Site', url: 'https://a.com' }
      ]
    }
  ]
}

describe('lista de regras', () => {
  it('vazia: oferece os modelos', async () => {
    await list([])
    see('Comece por um modelo pronto')
    for (const t of TEMPLATES) see(t.title)
    expect(screen.queryByText('Copiar as regras')).toBeNull()
  })

  it('cada regra em frase, com o motivo da falha só na ligada', async () => {
    const status = { last_run_at: null, last_error: 'O canal não existe mais.', last_error_at: null }
    await list([rule({ id: 'a', name: 'Porta', status }), rule({ id: 'b', enabled: false, status })])
    expect(screen.getAllByRole('button', { name: /Quando alguém entrar.*mande uma mensagem em #geral/ })).toHaveLength(2)
    expect(screen.getAllByText(/Falhou da última vez/)).toHaveLength(1)
    expect(screen.getByLabelText('Ligar: Porta')).toHaveProp('value', true)
    see('Copiar as regras')
  })

  it('avisa do botão sem dono e do que falta ao bot', async () => {
    await list([rule({ id: 'a', actions: [withButton] })], { access: { asks: { reads: false, permissions: 0 }, has: null } })
    see('O botão “Quero” ainda não faz nada.')
    see(/Falta ao bot a permissão Enviar mensagens/)
  })

  it('no limite, não cria mais', async () => {
    await list(Array.from({ length: 50 }, (_, i) => rule({ id: String(i) })))
    see(/que é o limite/)
    expect(screen.getByRole('button', { name: 'Nova regra' })).toBeDisabled()
    expect(screen.queryByText('Ou use um modelo pronto')).toBeNull()
  })
})

describe('criar', () => {
  it('primeiro o gatilho, depois o que cabe nele', async () => {
    const onReady = jest.fn()
    await render(<NewRule start={null} rules={[]} places={PLACES} onReady={onReady} onClose={noop} />)
    for (const t of TRIGGERS) see(t.label)
    await press(TRIGGERS.find((t) => t.type === 'member_join')!.label)
    see('Quando alguém entrar, o bot vai…')
    expect(screen.queryByText('Apagar a mensagem')).toBeNull()
    await press('Mandar no privado')
    expect(onReady).toHaveBeenCalledWith(expect.objectContaining({ trigger: { type: 'member_join' }, actions: [expect.objectContaining({ type: 'dm' })] }))
  })

  it('o modelo mostra as frases e já vem com o canal', async () => {
    const setup = (id: string, places: typeof PLACES | null) =>
      render(<TemplateSetup template={TEMPLATES.find((t) => t.id === id)!} rules={[]} places={places} onUse={later} onEdit={noop} onClose={noop} />)
    await setup('boas-vindas', PLACES)
    see(/mande uma mensagem em #boas-vindas/)
    await screen.unmount()
    await setup('cargo-por-botao', PLACES)
    see(/dê ou tire o cargo Vip/)
    expect(screen.queryByText('Mudar antes')).toBeNull()
    await screen.unmount()
    await setup('boas-vindas', null)
    see(/Escolha um servidor/)
    expect(screen.getByRole('button', { name: 'Usar este modelo' })).toBeDisabled()
  })
})

describe('formulário', () => {
  it.each(TRIGGERS.map((t) => t.type))('abre com o gatilho %s', async (type) => {
    await form(newRule(newTrigger(type), newAction('send_message', PLACES)))
    see('Criar regra')
  })

  it.each(ACTIONS.map((a) => a.type))('abre com a ação %s', async (type) => {
    await form(newRule({ type: 'message', match: 'contains', text: 'oi' }, newAction(type, PLACES)))
    see('O bot vai')
  })

  it('comando: nome com a barra, perguntas e a ficha da resposta', async () => {
    const trigger: Trigger = { type: 'command', name: 'sorteio', description: 'x', options: [{ name: 'premio', description: 'O que ganha', type: 'string', required: true }] }
    await form(rule({ id: 'a', trigger, actions: [{ type: 'reply', content: '{opcao.premio}', ephemeral: true }] }))
    expect(screen.getByDisplayValue('/sorteio')).toBeOnTheScreen()
    see(/O que veio em “premio”/)
    expect(screen.getByLabelText('Só quem usou vê')).toHaveProp('value', true)
    see('Salvar regra')
  })

  it('botão: escolhe entre os das mensagens do bot', async () => {
    const handler = rule({ trigger: { type: 'button', custom_id: 'b1' }, actions: [{ type: 'toggle_role', role_id: 'r1' }] })
    await form(handler, { rules: [rule({ actions: [withButton] })] })
    see('Quando alguém tocar no botão “Quero”')
    await screen.unmount()
    await form(handler)
    see(/ainda não tem botões/)
  })

  it('cartão e botões: o erro aparece na linha e no campo da folha', async () => {
    const embeds = [
      { title: 'T', color: 0xff0000, author: { name: 'Bia' }, image: { url: 'x' }, footer: { text: 'f' }, fields: [{ name: 'a', value: 'b' }] },
      { description: 'só texto' }
    ]
    await form(rule({ actions: [{ ...withButton, embeds }] }), { errors: { 'actions[0].embeds[0].image.url': 'Endereço ruim.', 'actions[0].components[0].components[1].url': 'Outro ruim.' } })
    see('Corrija os 2 campos marcados.')
    await press('Cartão: T')
    see('Tirar o campo 1')
    see(/Este cartão tem mais partes/)
    expect(screen.getAllByText('Endereço ruim.').length).toBeGreaterThan(1)
    await press('Fechar')
    await press('Botão: Site')
    see('Outro ruim.')
    expect(screen.getByLabelText('Endereço do site')).toHaveProp('value', 'https://a.com')
    await press('Fechar')
    await press('Botão: Quero')
    see('Tirar o emoji')
  })

  it('mostra o que uma IA pôs e o editor não monta', async () => {
    const choices = [{ name: 'Azul', value: 'a' }, { name: 'Verde', value: 'v' }]
    const command: Trigger = { type: 'command', name: 'cor', description: 'x', options: [{ name: 'qual', description: 'x', type: 'string', choices }] }
    await form(rule({ trigger: command, actions: [{ type: 'reply', content: 'x' }] }))
    see(/A pessoa escolhe entre: Azul ou Verde\./)
    await screen.unmount()
    await form(rule({ trigger: { type: 'reaction', emoji: '👍', message_id: 'm1' }, actions: [{ type: 'dm', content: 'x' }] }))
    see('Valer em todas')
  })

  it('horário: dias marcados ou intervalo que uma IA escolheu', async () => {
    await form(rule({ trigger: { type: 'schedule', daily_at: '18:00', weekdays: [4] } }))
    see('Toda quinta às 18:00')
    await screen.unmount()
    await form(rule({ trigger: { type: 'schedule', every_minutes: 45 } }))
    see(/45 minutos/)
  })

  it('um erro só aparece por extenso; vários, quantos são', async () => {
    await form(rule(), { errors: { 'actions[0].channel_id': 'Escolha um canal.', 'actions[0].content': 'Escreva uma mensagem.' } })
    see('Escolha um canal.')
    see('Escreva uma mensagem.')
    see('Corrija os 2 campos marcados.')
  })

  it('limites já usados vêm abertos', async () => {
    const conditions = { channel_ids: ['c1', 'apagado'], role_ids: ['r1'], cooldown_seconds: 42 }
    await form(rule({ trigger: { type: 'mention' }, conditions, actions: [{ type: 'reply', content: 'oi' }] }))
    see('Só nestes canais')
    see(/De outro servidor ou apagado/)
    see(/42 segundos/)
  })

  it('ticket: escolhe quem atende, com a mensagem e a prévia; fechar avisa que apaga', async () => {
    const button: Trigger = { type: 'button', custom_id: 'b1' }
    await form(rule({ trigger: button, actions: [{ type: 'open_ticket', content: 'Conte aqui' }] }))
    see('Quem atende, além de quem abriu')
    see('Sem escolher, atende quem modera o servidor.')
    see('Como vai sair')
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Vip' }))
    expect(screen.getByRole('checkbox', { name: 'Vip' })).toBeChecked()
    expect(screen.queryByText('Sem escolher, atende quem modera o servidor.')).toBeNull()
    await screen.unmount()
    await form(rule({ trigger: button, actions: [{ type: 'close_ticket' }] }))
    see('O canal do ticket é apagado com as mensagens dele. Não dá para desfazer.')
    expect(screen.queryByText('Como vai sair')).toBeNull()
  })

  it('só quem gerencia: já ligado vem aberto; não aparece onde não há quem disparou', async () => {
    const conditions = { channel_ids: [], role_ids: [], cooldown_seconds: 0, managers_only: true }
    await form(rule({ trigger: { type: 'command', name: 'painel', description: 'x' }, conditions, actions: [{ type: 'reply', content: 'oi' }] }))
    const toggle = screen.getByLabelText('Só quem gerencia o servidor')
    expect(toggle).toHaveProp('value', true)
    see('Os outros recebem um aviso e a regra não roda.')
    await fireEvent(toggle, 'valueChange', false)
    expect(screen.getByLabelText('Só quem gerencia o servidor')).toHaveProp('value', false)
    await screen.unmount()
    await form(rule({ trigger: { type: 'member_join' }, conditions, actions: [{ type: 'dm', content: 'oi' }] }))
    expect(screen.queryByLabelText('Só quem gerencia o servidor')).toBeNull()
  })

  it('sem servidor, diz como testar', async () => {
    await form(rule(), { place: place({ places: null, installed: false }) })
    see('Adicione o bot a um servidor para poder testar.')
  })
})

it('a prévia mostra a mensagem como no chat', async () => {
  const context = { username: 'bia', displayName: 'Bia', serverName: 'Turma', channelName: 'geral' }
  const action: RuleAction = { ...withButton, content: '**Oi**, {usuario.nome}', embeds: [{ title: 'Regras de {servidor}', image: { url: 'https://a.com/x.png' } }] }
  await render(<MessagePreview bot={bot} action={action} context={context} />)
  see('Regras de Turma')
  see(/A imagem do cartão aparece quando/)
  await screen.unmount()
  await render(<MessagePreview bot={bot} action={{ type: 'reply' }} context={context} />)
  see(/enquanto você escreve/)
})
