import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// O chatStore e o callStore de verdade puxam o resto do app (e o áudio).
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: (sel: (s: unknown) => unknown) => sel({ fetchPresenceFor: () => {} })
}))
vi.mock('../../call/store/callStore', () => ({
  useCallStore: (sel: (s: unknown) => unknown) =>
    sel({ status: 'idle', type: null, channelId: null, callId: null })
}))
// As peças da tela têm testes próprios: aqui importa o que aparece e onde.
vi.mock('../components/ServerMemberList', () => ({
  default: () => <aside data-membros="" />,
  ServerMemberGroups: () => null,
  MembersAside: ({ children }: { children: React.ReactNode }) => (
    <aside data-membros-esqueleto="">{children}</aside>
  )
}))
vi.mock('../components/ServerInviteModal', () => ({ default: () => <div data-convite="" /> }))
vi.mock('../components/ServerChannelContent', () => ({
  default: (p: { channelId?: string; channel?: { type?: string } }) => (
    <main data-conteudo={p.channelId ?? 'boas-vindas'} data-tipo={p.channel?.type ?? ''} />
  )
}))
vi.mock('../components/ChannelHeaderParts', () => ({
  ChannelTitle: ({ channel, fallback }: { channel?: { name: string }; fallback: string }) => (
    <h1>{channel?.name ?? fallback}</h1>
  ),
  ChannelActions: (p: { hasChat: boolean; invite: { kind: string } }) => (
    <div data-acoes={p.hasChat ? 'texto' : 'voz'} data-convida={String(p.invite.kind !== 'none')} />
  ),
  ServerSearch: () => <input data-busca="" />
}))
vi.mock('../../chat/components/SearchResultsPanel', () => ({
  default: () => <aside data-resultados="" />
}))
vi.mock('../../chat/components/VoiceChatPanel', () => ({
  VOICE_CHAT_WIDE_QUERY: '(min-width: 768px)',
  default: ({ channelId }: { channelId: string }) => <aside data-chat-call={channelId} />
}))

vi.mock('../../topics/components/TopicView', () => ({
  TopicBar: ({ open }: { open: { topic?: { name: string } } }) => <h1>{open.topic?.name ?? 'carregando'}</h1>,
  TopicPane: ({ open, full }: { open: { topic?: { id: string } }; full: boolean }) => (
    <section data-topico={open.topic?.id ?? ''} data-cheio={String(full)} />
  )
}))
vi.mock('../../topics/components/TopicsButton', () => ({ default: () => <button data-topicos="" /> }))
vi.mock('../../topics/components/TopicDialogs', () => ({ default: () => null }))

// SSR lê o estado atual do zustand (mesmo truque do ImageContextMenu.test).
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) =>
  getSnapshot()
)

import { useAuthStore } from '../../auth/store/authStore'
import { useAgeGateStore } from '../../agegate/store/ageGateStore'
import { useServerStore } from '../store/serverStore'
import { useSearchStore } from '../../chat/store/searchStore'
import { useVoiceChatPanelStore } from '../../chat/store/voiceChatPanelStore'
import { DEFAULT_EVERYONE } from '../lib/permissions'
import { ServerView } from './ServerView'
import { useTopicStore } from '../../topics/store/topicStore'
import { topicFixture } from '../../topics/lib/topicFixture'

function render(path = '/servers/s1/channels/t1'): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/servers/:id/channels/:channelId" element={<ServerView />} />
        <Route path="/servers/:id/channels/:channelId/topicos/:topicId" element={<ServerView />} />
        <Route path="/servers/:id" element={<ServerView />} />
      </Routes>
    </MemoryRouter>
  )
}

function screen(wide: boolean): void {
  vi.stubGlobal('window', {
    matchMedia: () => ({
      matches: wide,
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  })
}

/** As classes da célula da grade que contém o marcador. */
function cellOf(html: string, marker: string): string {
  const at = html.indexOf(marker)
  const open = html.lastIndexOf('<div class="', at)
  return html.slice(open, html.indexOf('>', open))
}

describe('ServerView', () => {
  afterEach(() => vi.unstubAllGlobals())
  beforeEach(() => {
    useVoiceChatPanelStore.setState({ channelId: null })
    useAuthStore.setState({ user: { id: 'ana', username: 'ana' } as never })
    useSearchStore.setState({ scope: null })
    useServerStore.setState({
      loading: false,
      currentServer: { id: 's1', name: 'Salinha', owner_id: 'dono' } as never,
      currentMembers: [{ user_id: 'ana', role_ids: [] }] as never,
      roles: [
        {
          id: 'everyone',
          name: '@everyone',
          position: 0,
          permissions: DEFAULT_EVERYONE,
          is_default: true
        }
      ] as never,
      channels: [
        { id: 't1', server_id: 's1', name: 'geral', type: 'text' },
        { id: 'v1', server_id: 's1', name: 'Resenha', type: 'voice' }
      ] as never
    })
  })

  it('carregando: o esqueleto da tela, com a lista de membros', () => {
    useServerStore.setState({ loading: true })
    const html = render()
    expect(html).toContain('Carregando servidor…')
    expect(html).toContain('data-membros-esqueleto')
  })

  it('celular: a barra tem "voltar para a lista" e o botão da gaveta de membros', () => {
    screen(false)
    const html = render()
    expect(html).toContain('aria-label="Voltar para canais e conversas"')
    expect(html).toContain('aria-label="Membros"')
  })

  it('a barra de cima atravessa o conteúdo e a coluna de membros; a busca fica sobre ela', () => {
    const html = render()
    expect(html).toContain('data-coluna-direita="members"')
    expect(html).toMatch(/<header class="col-span-2[^"]*grid-cols-subgrid/)
    expect(html).toContain('<div class="@container relative flex h-14')
    expect(cellOf(html, 'data-busca')).toContain('lg:contain-inline-size')
    expect(cellOf(html, 'data-membros=""')).toContain('row-start-2')
  })

  it('chat da call aberto (tela larga): toma a coluna da direita de cima a baixo, sem membros', () => {
    screen(true)
    useVoiceChatPanelStore.setState({ channelId: 'v1' })
    const html = render('/servers/s1/channels/v1')
    expect(html).toContain('data-coluna-direita="voiceChat"')
    expect(cellOf(html, 'data-chat-call="v1"')).toContain('row-span-2')
    expect(html).toMatch(/<header class="col-start-1/)
    expect(html).not.toContain('data-membros=""')
  })

  it('chat da call em tela estreita: sobreposição, a grade continua com membros', () => {
    screen(false)
    useVoiceChatPanelStore.setState({ channelId: 'v1' })
    const html = render('/servers/s1/channels/v1')
    expect(html).toContain('data-coluna-direita="members"')
    expect(html).toContain('data-chat-call="v1"')
    expect(html).toContain('data-membros=""')
  })

  describe('canal 18+', () => {
    beforeEach(() => {
      screen(true)
      useVoiceChatPanelStore.setState({ channelId: 'v1' })
      useServerStore.setState({
        channels: [{ id: 'v1', server_id: 's1', name: 'noite', type: 'voice', age_restricted: true }] as never
      })
    })

    it('sem a idade confirmada: o aviso no lugar do canal, e nada do chat dele', () => {
      useAgeGateStore.setState({ ownerId: 'ana', state: { status: 'none' }, failed: false })
      const html = render('/servers/s1/channels/v1')
      expect(html).toContain('Este canal é para maiores de 18 anos')
      expect(html).not.toContain('data-conteudo')
      expect(html).not.toContain('data-chat-call')
    })

    it('endereço de um tópico ou post: o aviso cobre os dois, sem o nome do tópico', () => {
      useAgeGateStore.setState({ ownerId: 'ana', state: { status: 'none' }, failed: false })
      useTopicStore.setState({ byId: { top: topicFixture({ id: 'top', parent_id: 'f1', name: 'titulo-secreto' }) } })
      useServerStore.setState({
        channels: [{ id: 'f1', server_id: 's1', name: 'noite', type: 'forum', age_restricted: true }] as never
      })
      for (const path of ['/servers/s1/channels/f1/topicos/top', '/servers/s1/channels/f1/topicos/top?tela=cheia']) {
        const html = render(path)
        expect(html).toContain('Este canal é para maiores de 18 anos')
        expect(html).not.toContain('titulo-secreto')
        expect(html).not.toContain('data-topico')
        expect(html).not.toContain('data-topicos')
      }
    })

    it('a confirmação de outra conta não vale', () => {
      useAgeGateStore.setState({ ownerId: 'outra', state: { status: 'confirmed' }, failed: false })
      expect(render('/servers/s1/channels/v1')).not.toContain('data-conteudo')
    })

    it('confirmada: abre como qualquer canal', () => {
      useAgeGateStore.setState({ ownerId: 'ana', state: { status: 'confirmed' }, failed: false })
      const html = render('/servers/s1/channels/v1')
      expect(html).toContain('data-conteudo="v1"')
      expect(html).toContain('data-chat-call="v1"')
    })
  })

  it('chat de um canal de voz aberto, mas na tela de um canal de texto: só membros', () => {
    screen(true)
    useVoiceChatPanelStore.setState({ channelId: 'v1' })
    const html = render()
    expect(html).toContain('data-coluna-direita="members"')
    expect(html).not.toContain('data-chat-call')
  })

  it('canal de texto: barra com título, ações e busca; conteúdo; membros e convite', () => {
    const html = render()
    expect(html).toContain('<h1>geral</h1>')
    expect(html).toContain('data-acoes="texto" data-convida="true"')
    expect(html).toContain('data-busca')
    expect(html).toContain('data-conteudo="t1" data-tipo="text"')
    expect(html).toContain('data-membros=""')
    expect(html).toContain('data-convite')
    expect(html).not.toContain('data-resultados')
  })

  it('canal de voz: as ações sabem que é voz', () => {
    const html = render('/servers/s1/channels/v1')
    expect(html).toContain('data-acoes="voz"')
    expect(html).toContain('data-conteudo="v1" data-tipo="voice"')
  })

  it('com a busca do servidor aberta, os resultados tomam o lugar dos membros', () => {
    useSearchStore.setState({ scope: { kind: 'server', id: 's1' } })
    const html = render()
    expect(html).toContain('data-resultados')
    expect(html).not.toContain('data-membros=""')
  })

  describe('tópico', () => {
    const path = '/servers/s1/channels/t1/topicos/top'
    beforeEach(() => {
      useTopicStore.getState().receive(topicFixture({ id: 'top', parent_id: 't1', joined: true }))
    })

    it('tela larga: ao lado do canal, no lugar dos membros', () => {
      screen(true)
      const html = render(path)
      expect(html).toContain('data-coluna-direita="topic"')
      expect(html).toContain('data-conteudo="t1"')
      expect(html).toContain('data-topico="top" data-cheio="false"')
      expect(cellOf(html, 'data-topico="top"')).toContain('row-span-2')
      expect(html).not.toContain('data-membros=""')
    })

    it.each([
      ['tela cheia', true, `${path}?tela=cheia`],
      ['tela estreita', false, path]
    ])('%s: no lugar do canal, com o cabeçalho dele', (_, wide, to) => {
      screen(wide)
      const html = render(to)
      expect(html).toContain('data-topico="top" data-cheio="true"')
      expect(cellOf(html, 'data-topico="top"')).toContain('row-start-2')
      expect(html).toContain('<h1>Churrasco</h1>')
      expect(html).not.toContain('data-conteudo')
      expect(html).toContain('data-membros=""')
    })

    it('post em tela cheia: a lista do fórum fica montada por trás, escondida', () => {
      screen(false)
      useServerStore.setState({
        channels: [{ id: 'f1', server_id: 's1', name: 'duvidas', type: 'forum' }] as never
      })
      useTopicStore.getState().receive(topicFixture({ id: 'post', parent_id: 'f1', joined: true }))
      const html = render('/servers/s1/channels/f1/topicos/post')
      expect(html).toContain('<div class="hidden"><main data-conteudo="f1"')
      expect(html).toContain('data-topico="post"')
    })

    it('com a busca aberta o tópico vai para o lugar do canal e os resultados ficam ao lado', () => {
      screen(true)
      useSearchStore.setState({ scope: { kind: 'server', id: 's1' } })
      const html = render(path)
      expect(html).toContain('data-topico="top"')
      expect(html).toContain('data-resultados')
    })
  })

  it('sem canal e sem nenhum de texto: boas-vindas do servidor', () => {
    useServerStore.setState({ channels: [] })
    expect(render('/servers/s1')).toContain('data-conteudo="boas-vindas"')
  })

  it('servidor suspenso: mostra tela de suspensão sem barra de canal nem convite', () => {
    useServerStore.setState({
      currentServer: {
        id: 's1',
        name: 'Salinha',
        owner_id: 'dono',
        suspended_at: '2026-12-28T15:00:00Z',
        suspended_reason: 'Regra quebrada'
      } as never
    })
    const html = render('/servers/s1/channels/t1')
    expect(html).toContain('Este servidor foi suspenso')
    expect(html).toContain('Regra quebrada')
    expect(html).toContain('Sair do servidor')
    expect(html).not.toContain('data-conteudo')
    expect(html).not.toContain('data-convite')
    expect(html).not.toContain('data-membros=""')
  })
})
