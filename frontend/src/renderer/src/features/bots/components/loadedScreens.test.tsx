import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// As telas com os dados já carregados: o useLoad responde pelo que está em `data`.
const h = vi.hoisted(() => ({ data: {} as Record<string, unknown>, path: '/', team: true }))
vi.mock('../hooks/useLoad', () => ({
  useLoad: (key: string | null) => ({
    data: key === null ? null : (h.data[key] ?? null),
    failed: false,
    reload: () => undefined,
    change: () => undefined
  })
}))
vi.mock('../../activity/components/ProfileActivities', () => ({ ProfileActivities: () => null }))
vi.mock('../../../app/router', () => ({ default: { state: { location: { get pathname() { return h.path } } } } }))
vi.mock('../../announcements/store/avisosStore', () => ({
  useAvisosStore: (sel: (s: unknown) => unknown) => sel({ loaded: true, canManage: h.team })
}))
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import { BOT_ID, fullBot, publicBot } from '../lib/botFixture'
import BotReviewPage from '../pages/BotReviewPage'
import { useMyBotsStore } from '../store/myBotsStore'
import BotCardExtras from './card/BotCardExtras'
import QuickStart from './quickstart/QuickStart'
import MyBotsTab from './settings/MyBotsTab'

const html = (node: React.ReactNode): string => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const target = { id: 's1', name: 'Turma', icon_url: null, installed: true, permissions: 0 }

beforeEach(() => {
  h.data = {}
  h.path = '/'
  h.team = true
  useMyBotsStore.getState().reset()
})

describe('meus bots', () => {
  it('sem nenhum, abre o criar; com algum, a lista', () => {
    useMyBotsStore.setState({ bots: [] })
    expect(html(<MyBotsTab />)).toContain('Crie o seu primeiro bot')
    useMyBotsStore.setState({ bots: [fullBot({ visibility: 'private' })] })
    const out = html(<MyBotsTab />)
    expect(out).toContain('Ajudante')
    expect(out).toContain('Privado')
    expect(out).not.toContain('Nome do bot')
  })
})

describe('começo rápido', () => {
  it('servidor escolhido, os três caminhos e o token só quando acabou de nascer', () => {
    h.data = { [BOT_ID]: [target] }
    const out = html(<QuickStart bot={fullBot()} />)
    for (const text of ['Turma', 'Já está aqui', 'Sem código', 'Com IA', 'Com código']) expect(out).toContain(text)
    expect(out).not.toContain('Guarde o token do bot')
    useMyBotsStore.getState().keepToken(BOT_ID, 'sb_novo')
    expect(html(<QuickStart bot={fullBot()} />)).toContain('Guarde o token do bot')
  })
})

describe('cartão do bot', () => {
  it('num canal, mostra os comandos de lá; fora de servidor, não', () => {
    h.data = { [BOT_ID]: publicBot(), [`c1:${BOT_ID}`]: [{ name: 'sortear', description: 'x' }] }
    h.path = '/servers/s1/channels/c1'
    expect(html(<BotCardExtras botId={BOT_ID} close={() => undefined} />)).toContain('/sortear')
    h.path = '/dm/x'
    const out = html(<BotCardExtras botId={BOT_ID} close={() => undefined} />)
    expect(out).toContain('Adicionar ao servidor')
    expect(out).not.toContain('/sortear')
  })

  it('sem a ficha (privado de outro lugar), nada', () => {
    expect(html(<BotCardExtras botId={BOT_ID} close={() => undefined} />)).toBe('')
  })
})

describe('revisão do time', () => {
  it('mostra o que merece atenção, com aprovar e recusar', () => {
    h.data = { fila: [fullBot({ listing: 'pending', reads_messages: true, bio: 'oi' })] }
    const out = html(<BotReviewPage />)
    for (const text of ['Lê todas as mensagens', 'Bio: oi', 'Aprovar', 'Recusar']) expect(out).toContain(text)
  })

  it('fila vazia; e quem não é do time não vê a tela', () => {
    h.data = { fila: [] }
    expect(html(<BotReviewPage />)).toContain('Nenhum bot esperando.')
    h.team = false
    expect(html(<BotReviewPage />)).toBe('')
  })
})
