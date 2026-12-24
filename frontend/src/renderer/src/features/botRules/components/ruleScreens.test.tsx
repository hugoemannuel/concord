import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'

// O texto da mensagem puxa a chamada, e ela, o áudio do navegador.
vi.mock('../../call/lib/noiseSuppression', () => ({ openMicrophone: vi.fn() }))
vi.mock('../../call/lib/rtc', () => ({}))
vi.mock('../../../app/router', () => ({ default: { state: { location: { pathname: '/' } } } }))
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import { Perm } from '../../servers/lib/permissions'
import { fullBot } from '../../bots/lib/botFixture'
import { useMyBotsStore } from '../../bots/store/myBotsStore'
import type { BotRule, RuleAction, Trigger } from '../api/rules'
import type { BotPlace } from '../hooks/useBotPlace'
import { ACTIONS, TRIGGERS } from '../lib/catalog'
import { newAction, newRule, newTrigger } from '../lib/draft'
import { PLACES, rule } from '../lib/ruleFixture'
import { TEMPLATES } from '../lib/templates'
import EditorScreen, { type View } from './EditorScreen'
import ImportPanel from './ai/ImportPanel'
import RuleForm from './form/RuleForm'
import NewRule from './list/NewRule'
import RuleList from './list/RuleList'
import RulesEditor from './RulesEditor'
import TemplateSetup from './list/TemplateSetup'
import MessagePreview from './message/MessagePreview'

const html = (node: React.ReactNode): string => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const noop = (): void => undefined
const later = async (): Promise<void> => undefined
const bot = fullBot({ name: 'Porteiro' })
const all = { reads: true, permissions: Perm.ADMINISTRATOR }
const place = (over: Partial<BotPlace> = {}): BotPlace => ({
  places: PLACES,
  access: { asks: all, has: all },
  installed: true,
  fix: later,
  ...over
})

const list = (rules: BotRule[], over: Partial<BotPlace> = {}): string =>
  html(
    <RuleList
      rules={rules}
      place={place(over)}
      busy={false}
      onNew={noop}
      onEdit={noop}
      onImport={noop}
      onToggle={noop}
      onDelete={later}
      onUseTemplate={later}
    />
  )

const form = (initial: BotRule, over: { isNew?: boolean; rules?: BotRule[]; errors?: Record<string, string>; place?: BotPlace } = {}): string =>
  html(
    <RuleForm
      bot={bot}
      initial={initial}
      isNew={over.isNew ?? !initial.id}
      rules={over.rules ?? []}
      place={over.place ?? place()}
      errors={over.errors ?? {}}
      saving={false}
      onSave={noop}
      onRecheck={noop}
      onClose={noop}
    />
  )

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
  it('vazia: oferece os modelos', () => {
    const out = list([])
    expect(out).toContain('Comece por um modelo pronto')
    for (const t of TEMPLATES) expect(out).toContain(t.title)
    expect(out).not.toContain('Copiar as regras')
  })

  it('cada regra em frase, com o motivo da falha', () => {
    const failed = rule({ id: 'a', name: 'Porta', status: { last_run_at: null, last_error: 'O canal não existe mais.', last_error_at: null } })
    const out = list([failed, rule({ id: 'b', enabled: false, status: failed.status })])
    expect(out).toContain('Quando alguém entrar')
    expect(out).toContain('mande uma mensagem em #geral')
    expect(out.match(/Falhou da última vez/g)).toHaveLength(1)
    expect(out).toContain('aria-label="Ligar: Porta"')
    expect(out).toContain('Copiar as regras')
  })

  it('avisa do botão sem dono e do que falta ao bot', () => {
    const out = list([rule({ id: 'a', actions: [withButton] })], {
      access: { asks: { reads: false, permissions: 0 }, has: null }
    })
    expect(out).toContain('O botão “Quero” ainda não faz nada')
    expect(out).toContain('Falta ao bot a permissão Enviar mensagens')
  })

  it('no limite, não cria mais', () => {
    const out = list(Array.from({ length: 50 }, (_, i) => rule({ id: String(i) })))
    expect(out).toContain('que é o limite')
    expect(out).not.toContain('Ou use um modelo pronto')
  })
})

describe('criar', () => {
  it('primeiro o gatilho, depois o que cabe nele', () => {
    const first = html(<NewRule start={null} rules={[]} places={PLACES} onReady={noop} onClose={noop} />)
    for (const t of TRIGGERS) expect(first).toContain(t.label)
    const second = html(<NewRule start={{ type: 'member_join' }} rules={[]} places={PLACES} onReady={noop} onClose={noop} />)
    expect(second).toContain('Quando alguém entrar, o bot vai…')
    expect(second).toContain('Mandar no privado')
    expect(second).not.toContain('Apagar a mensagem')
  })

  it('o modelo mostra as frases e já vem com o canal', () => {
    const setup = (id: string, places: typeof PLACES | null): string =>
      html(
        <TemplateSetup template={TEMPLATES.find((t) => t.id === id)!} rules={[]} places={places} onUse={later} onEdit={noop} onClose={noop} />
      )
    expect(setup('boas-vindas', PLACES)).toContain('mande uma mensagem em #boas-vindas')
    expect(setup('cargo-por-botao', PLACES)).toContain('dê ou tire o cargo Vip')
    expect(setup('cargo-por-botao', PLACES)).not.toContain('Mudar antes')
    expect(setup('boas-vindas', null)).toContain('Escolha um servidor')
  })
})

describe('formulário', () => {
  it('abre com qualquer gatilho e qualquer ação', () => {
    for (const { type } of TRIGGERS) {
      expect(form(newRule(newTrigger(type), newAction('send_message', PLACES)))).toContain('Criar regra')
    }
    for (const { type } of ACTIONS) {
      expect(form(newRule({ type: 'message', match: 'contains', text: 'oi' }, newAction(type, PLACES)))).toContain('O bot vai')
    }
  })

  it('comando: nome com a barra, perguntas e a ficha da resposta', () => {
    const trigger: Trigger = {
      type: 'command',
      name: 'sorteio',
      description: 'x',
      options: [{ name: 'premio', description: 'O que ganha', type: 'string', required: true }]
    }
    const out = form(rule({ id: 'a', trigger, actions: [{ type: 'reply', content: '{opcao.premio}', ephemeral: true }] }))
    expect(out).toContain('value="/sorteio"')
    expect(out).toContain('O que veio em “premio”')
    expect(out).toContain('Só quem usou vê')
    expect(out).toContain('Salvar regra')
  })

  it('botão: escolhe entre os das mensagens do bot', () => {
    const handler = rule({ trigger: { type: 'button', custom_id: 'b1' }, actions: [{ type: 'toggle_role', role_id: 'r1' }] })
    expect(form(handler, { rules: [rule({ actions: [withButton] })] })).toContain('Quando alguém tocar no botão “Quero”')
    expect(form(handler)).toContain('ainda não tem botões')
  })

  it('montador: cartão com campos e botões, e o que ele não monta', () => {
    const embeds = [
      { title: 'T', color: 0xff0000, author: { name: 'Bia' }, image: { url: 'x' }, footer: { text: 'f' }, fields: [{ name: 'a', value: 'b' }] },
      { description: 'só texto' }
    ]
    const out = form(rule({ actions: [{ ...withButton, embeds }] }), {
      errors: { 'actions[0].embeds[0].image.url': 'Endereço ruim.', 'actions[0].components[0].components[1].url': 'Outro ruim.' }
    })
    expect(out).toContain('Tirar o campo 1')
    expect(out).toContain('Este cartão tem mais partes')
    expect(out).toContain('Endereço ruim.')
    expect(out).toContain('Outro ruim.')
    expect(out).toContain('Tirar o emoji')
    expect(out).toContain('Endereço do site')
    expect(out).toContain('Imagem, rodapé e campos')
  })

  it('mostra o que uma IA pôs e o editor não monta', () => {
    const choices = [{ name: 'Azul', value: 'a' }, { name: 'Verde', value: 'v' }]
    const command: Trigger = { type: 'command', name: 'cor', description: 'x', options: [{ name: 'qual', description: 'x', type: 'string', choices }] }
    expect(form(rule({ trigger: command, actions: [{ type: 'reply', content: 'x' }] }))).toContain('A pessoa escolhe entre: Azul ou Verde.')
    expect(form(rule({ trigger: { type: 'reaction', emoji: '👍', message_id: 'm1' }, actions: [{ type: 'dm', content: 'x' }] }))).toContain('Valer em todas')
  })

  it('horário: dias marcados ou intervalo que uma IA escolheu', () => {
    expect(form(rule({ trigger: { type: 'schedule', daily_at: '18:00', weekdays: [4] } }))).toContain('Toda quinta às 18:00')
    expect(form(rule({ trigger: { type: 'schedule', every_minutes: 45 } }))).toContain('45 minutos')
  })

  it('mostra os erros nos campos e quantos são', () => {
    const errors = { 'actions[0].channel_id': 'Escolha um canal.', 'actions[0].content': 'Escreva uma mensagem.' }
    const out = form(rule(), { errors })
    expect(out).toContain('Escolha um canal.')
    expect(out.match(/aria-invalid="true"/g)).toHaveLength(2)
    expect(out).toContain('Corrija os 2 campos marcados.')
  })

  it('limites já usados vêm abertos', () => {
    const conditions = { channel_ids: ['c1', 'apagado'], role_ids: ['r1'], cooldown_seconds: 42 }
    const out = form(rule({ trigger: { type: 'mention' }, conditions, actions: [{ type: 'reply', content: 'oi' }] }))
    expect(out).toContain('Só nestes canais')
    expect(out).toContain('De outro servidor ou apagado')
    expect(out).toContain('42 segundos')
  })

  it('sem servidor, diz como testar', () => {
    expect(form(rule(), { place: place({ places: null, installed: false }) })).toContain('Adicione o bot a um servidor')
  })
})

describe('o editor inteiro', () => {
  it('começa carregando as regras; bot que não é da pessoa não abre nada', () => {
    useMyBotsStore.setState({ bots: [bot] })
    expect(html(<RulesEditor botId={bot.id} serverId="s1" />)).toContain('Carregando')
    expect(html(<RulesEditor botId={bot.id} serverId={null} />)).toContain('Carregando')
    expect(html(<RulesEditor botId="outro" serverId={null} />)).toBe('')
  })
})

describe('telas do editor', () => {
  const screen = (view: View): string =>
    html(
      <EditorScreen
        bot={bot}
        view={view}
        rules={[rule({ id: 'a' })]}
        place={place()}
        busy={false}
        form={{ errors: {}, refusals: 0, saving: false, recheck: noop }}
        onSubmit={noop}
        onImported={later}
        onClose={noop}
        onNew={noop}
        onEdit={noop}
        onImport={noop}
        onToggle={noop}
        onDelete={later}
        onUseTemplate={later}
      />
    )
  it.each<[View, string]>([
    [{ kind: 'list' }, 'Nova regra'],
    [{ kind: 'new', trigger: null }, 'Quando…'],
    [{ kind: 'edit', rule: rule({ id: 'a' }), isNew: false }, 'Salvar regra'],
    [{ kind: 'edit', rule: rule({ id: 'n' }), isNew: true }, 'Criar regra'],
    [{ kind: 'import' }, 'Resposta da IA']
  ])('%o', (view, text) => expect(screen(view)).toContain(text))
})

describe('prévia e importação', () => {
  const context = { username: 'bia', displayName: 'Bia', serverName: 'Turma', channelName: 'geral' }

  it('a mensagem aparece como no chat, com botões que não se tocam', () => {
    const action: RuleAction = { ...withButton, content: '**Oi**, {usuario.nome}', embeds: [{ title: 'Regras de {servidor}', image: { url: 'https://a.com/x.png' } }] }
    const out = html(<MessagePreview bot={bot} action={action} context={context} />)
    expect(out).toContain('<strong')
    expect(out).toContain('Regras de Turma')
    expect(out).toContain('inert')
    expect(out).toContain('A imagem do cartão aparece quando')
    expect(html(<MessagePreview bot={bot} action={{ type: 'reply' }} context={context} />)).toContain('enquanto você escreve')
  })

  it('colar da IA começa pelo texto', () => {
    const out = html(<ImportPanel botId="b" rules={[]} places={PLACES} onSave={later} onClose={noop} />)
    expect(out).toContain('Resposta da IA')
    expect(out).toContain('Conferir')
  })
})
