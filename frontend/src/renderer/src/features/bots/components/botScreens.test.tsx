import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// O cartão de perfil puxa a chamada, e ela, o áudio do navegador.
vi.mock('../../activity/components/ProfileActivities', () => ({ ProfileActivities: () => null }))
vi.mock('../../../app/router', () => ({ default: { state: { location: { pathname: '/' } } } }))
// SSR lê o estado atual do zustand (mesmo truque do ImageContextMenu.test).
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import { Perm } from '../../servers/lib/permissions'
import type { InstallTarget } from '../api/bots'
import type { Loaded } from '../hooks/useLoad'
import { BOT_ID, fullBot, publicBot } from '../lib/botFixture'
import { canAdd, chosenTarget } from '../lib/installPlan'
import { useAddBotStore } from '../store/addBotStore'
import { useMyBotsStore } from '../store/myBotsStore'
import AddBotForm from './add/AddBotForm'
import { BotCardView } from './card/BotCardExtras'
import BotHeading from './BotHeading'
import LoadGate from './LoadGate'
import { OnlineSign } from './quickstart/BotOnlineSign'
import AiPath from './quickstart/AiPath'
import CodePath from './quickstart/CodePath'
import NoCodePath from './quickstart/NoCodePath'
import ServerChooser from './quickstart/ServerChooser'
import AccessTab from './settings/AccessTab'
import AdvancedTab from './settings/AdvancedTab'
import BotProfileTab from './settings/BotProfileTab'
import CreateBotForm from './settings/CreateBotForm'
import ListingPanel from './settings/ListingPanel'
import PermissionPicker from './settings/PermissionPicker'

const html = (node: React.ReactNode): string => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const target = (over: Partial<InstallTarget> = {}): InstallTarget => ({
  id: 's1',
  name: 'Turma',
  icon_url: null,
  installed: false,
  permissions: Perm.MANAGE_SERVER | Perm.SEND_MESSAGES,
  ...over
})
const noop = (): void => undefined

beforeEach(() => {
  useMyBotsStore.setState({ tokens: {} })
  useAddBotStore.setState({ botId: BOT_ID, serverId: null })
})

describe('criar', () => {
  it('pede só o nome', () => {
    const out = html(<CreateBotForm first />)
    expect(out.match(/<input /g)).toHaveLength(1)
    expect(out).toContain('Crie o seu primeiro bot')
    expect(out).not.toContain('Cancelar')
  })
})

describe('adicionar a um servidor', () => {
  it('um servidor só: já marcado, com o que o bot vai poder fazer', () => {
    const bot = publicBot({ default_permissions: Perm.SEND_MESSAGES | Perm.BAN_MEMBERS })
    const out = html(<AddBotForm bot={bot} targets={[target()]} />)
    expect(out).toContain('Adicionar a Turma')
    expect(out).toContain('Enviar mensagens')
    expect(out).toContain('Ele também pede Banir membros')
    expect(out).toContain('não conferiu este bot')
    expect(out).not.toContain('Lê as mensagens')
    expect(out).not.toContain('pede Administrador')
  })

  it('avisa de Administrador e de quem lê as mensagens', () => {
    const bot = publicBot({ default_permissions: Perm.ADMINISTRATOR, reads_messages: true, verified: true })
    const out = html(<AddBotForm bot={bot} targets={[target({ permissions: Perm.ADMINISTRATOR })]} />)
    expect(out).toContain('Este bot pede Administrador')
    expect(out).toContain('Lê as mensagens')
    expect(out).toContain('Deixar ler as mensagens')
    expect(out).not.toContain('não conferiu este bot')
  })

  it('onde ele já está fica travado; sem servidor, diz o que fazer', () => {
    const out = html(<AddBotForm bot={publicBot()} targets={[target({ installed: true })]} />)
    expect(out).toContain('Já está aqui')
    expect(out).toContain('Escolha um servidor')
    expect(html(<AddBotForm bot={publicBot()} targets={[]} />)).toContain('Você não gerencia nenhum servidor')
  })
})

describe('começo rápido', () => {
  const path = { bot: fullBot(), target: target(), request: '', onRequest: noop, onPath: noop }

  it('o servidor: o escolhido, o primeiro com o bot ou o primeiro da lista', () => {
    const list = [target({ id: 'a' }), target({ id: 'b', installed: true })]
    expect(chosenTarget(null, 'a')).toBeNull()
    expect(chosenTarget(list, null)?.id).toBe('b')
    expect(chosenTarget(list, 'a')?.id).toBe('a')
    expect(chosenTarget([], null)).toBeNull()
  })

  it('oferece adicionar aqui, ou diz que já está', () => {
    const state = (data: InstallTarget[]): Loaded<InstallTarget[]> => ({ data, failed: false, reload: noop, change: noop })
    const chooser = (data: InstallTarget[], bot = fullBot()): string =>
      html(<ServerChooser bot={bot} targets={state(data)} target={data[0] ?? null} onPick={noop} />)
    expect(chooser([target()])).toContain('Adicionar aqui')
    expect(chooser([target({ installed: true })])).toContain('Já está aqui')
    expect(chooser([])).toContain('Copiar link')
    expect(chooser([], fullBot({ visibility: 'private' }))).not.toContain('Copiar link')
  })

  it('com código: o token recém-criado aparece escondido', () => {
    useMyBotsStore.setState({ tokens: { [BOT_ID]: 'sb_muitosecreto' } })
    const out = html(<CodePath {...path} />)
    expect(out).toContain('SALINHA_TOKEN=sb_••••••••')
    expect(out).not.toContain('sb_muitosecreto')
    expect(out).toContain('Esperando o bot se conectar')
  })

  it('com IA: o texto não leva o token, e diz onde colar a resposta', () => {
    useMyBotsStore.setState({ tokens: { [BOT_ID]: 'sb_muitosecreto' } })
    const out = html(<AiPath {...path} />)
    expect(out).not.toContain('sb_muitosecreto')
    expect(out).toContain('Copiar e abrir o Claude')
    expect(out).toContain('Copiar e abrir o ChatGPT')
    expect(out).toContain('Cole a resposta nas regras do bot')
  })

  it('sem código: enquanto o editor não chega, aponta os outros caminhos', () => {
    expect(html(<NoCodePath {...path} />)).toContain('crie com IA ou com código')
  })

  it('o sinal muda quando o bot liga', () => {
    expect(html(<OnlineSign online hint="Escreva /ola." />)).toContain('Seu bot está online!')
    expect(html(<OnlineSign online={false} hint="Escreva /ola." />)).not.toContain('Escreva /ola.')
  })
})

describe('a ficha', () => {
  it('perfil: prévia do cartão e nada para salvar sem mudança', () => {
    const out = html(<BotProfileTab bot={fullBot({ bio: 'Cuido da porta' })} />)
    expect(out).toContain('Como os outros veem')
    expect(out).toContain('Cuido da porta')
    expect(out).not.toContain('alterações não salvas')
  })

  it('acesso: explica o privado, a leitura e quem ainda precisa aceitar', () => {
    const out = html(<AccessTab bot={fullBot({ visibility: 'private' })} />)
    expect(out).toContain('Só você pode pôr este bot')
    expect(out).toContain(`/bots/${BOT_ID}/adicionar`)
    expect(out).not.toContain('ainda precisa aceitar')
    expect(html(<AccessTab bot={fullBot({ reads_messages: true })} />)).toContain('ainda precisa aceitar')
  })

  it('vitrine: pedir, desistir, recado do time', () => {
    expect(html(<ListingPanel bot={fullBot()} />)).toContain('Pedir para entrar na vitrine')
    expect(html(<ListingPanel bot={fullBot({ listing: 'pending' })} />)).toContain('Desistir do pedido')
    expect(html(<ListingPanel bot={fullBot({ listing: 'approved' })} />)).toContain('Tirar da vitrine')
    expect(html(<ListingPanel bot={fullBot({ listing: 'rejected', listing_note: 'Troque a foto' })} />)).toContain(
      'Recado do time: Troque a foto'
    )
  })

  it('permissões: marca o conjunto pronto ou resume a escolha própria', () => {
    expect(html(<PermissionPicker value={Perm.BAN_MEMBERS} saving={false} onSave={noop} />)).toContain(
      'Escolha própria: Banir membros.'
    )
  })

  it('avançado: avisa quando o endereço HTTP foi desligado', () => {
    const bot = fullBot({
      interactions_url: 'https://x.test',
      interactions_disabled_at: '2026-12-23T12:00:00Z',
      interactions_error: 'O endereço não respondeu.'
    })
    expect(html(<AdvancedTab bot={bot} />)).toContain('foi desligado. O endereço não respondeu.')
    expect(html(<AdvancedTab bot={fullBot()} />)).not.toContain('foi desligado')
  })

  it('avançado: o token só aparece logo depois de criado', () => {
    expect(html(<AdvancedTab bot={fullBot()} />)).not.toContain('Guarde o token')
    useMyBotsStore.setState({ tokens: { [BOT_ID]: 'sb_x' } })
    expect(html(<AdvancedTab bot={fullBot()} />)).toContain('sb_x')
  })
})

describe('cartão de perfil do bot', () => {
  const commands = Array.from({ length: 10 }, (_, i) => ({ name: `c${i}`, description: 'x' }))

  it('dono, conferência, comandos e adicionar', () => {
    const out = html(<BotCardView bot={publicBot()} commands={commands} addable onAdd={noop} />)
    expect(out).toContain('Bia')
    expect(out).toContain('não conferiu este bot')
    expect(out).toContain('/c7')
    expect(out).toContain('e mais 2')
    expect(out).toContain('Adicionar ao servidor')
  })

  it('privado: só o dono vê o botão', () => {
    const bot = publicBot({ visibility: 'private', verified: true, owner: null })
    expect(canAdd(bot, 'dona')).toBe(false)
    expect(canAdd(bot, undefined)).toBe(false)
    expect(canAdd(publicBot({ visibility: 'private' }), 'dona')).toBe(true)
    const out = html(<BotCardView bot={bot} commands={[]} addable={false} onAdd={noop} />)
    expect(out).toContain('Verificado pelo time')
    expect(out).toContain('Conta apagada')
    expect(out).not.toContain('Adicionar ao servidor')
    expect(out).not.toContain('Comandos')
  })
})

describe('peças', () => {
  it('cabeçalho com selos', () => {
    expect(html(<BotHeading bot={publicBot({ verified: true })} />)).toMatch(/Verificado[\s\S]*Criado por Bia · Em 3 servidores/)
    expect(html(<BotHeading bot={publicBot({ owner: null })} />)).toContain('Sem dono')
  })

  it('carregando, falhou e pronto', () => {
    const gate = (data: string | null, failed: boolean): string =>
      html(
        <LoadGate state={{ data, failed, reload: noop }} failedText="Falhou.">
          {(d) => d}
        </LoadGate>
      )
    expect(gate(null, false)).toContain('Carregando')
    expect(gate(null, true)).toContain('Tentar de novo')
    expect(gate('oi', true)).toBe('oi')
  })
})
