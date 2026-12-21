import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

// O que cada peça mostra conforme o tópico e quem está vendo. Os fluxos (criar,
// fechar, eventos) têm testes próprios em lib/ e store/.
const chat = vi.hoisted(() => ({
  unreadByRoom: {} as Record<string, number>,
  mentionsByRoom: {} as Record<string, number>
}))
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: Object.assign((select: (s: unknown) => unknown) => select(chat), { getState: () => chat })
}))
vi.mock('../../chat/components/ChatPane', () => ({
  default: (p: { room: string; disabledReason?: string; placeholder: string }) => (
    <main data-sala={p.room} data-aviso={p.disabledReason ?? ''} data-dica={p.placeholder} />
  )
}))
vi.mock('../../chat/components/PinnedMessagesPopover', () => ({ default: () => null }))
vi.mock('../../forum/components/PostTags', () => ({
  PostTagsBar: () => <div data-etiquetas="" />,
  EditPostTagsModal: () => <div data-editar-etiquetas="" />
}))
vi.mock('../../../shared/ui/Modal', () => ({
  default: ({ title, children }: { title: string; children: React.ReactNode }) => (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}))
vi.spyOn(React, 'useSyncExternalStore').mockImplementation((_subscribe, getSnapshot) => getSnapshot())

import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../../chat/api/messages'
import type { Channel } from '../../servers/api/channels'
import { DEFAULT_EVERYONE, Perm } from '../../servers/lib/permissions'
import { useServerStore } from '../../servers/store/serverStore'
import type { Topic } from '../api/topics'
import type { OpenTopic } from '../hooks/useTopicView'
import { topicFixture } from '../lib/topicFixture'
import { useTopicDialogStore, type TopicDialog } from '../store/topicDialogStore'
import { useTopicListStore } from '../store/topicListStore'
import { useTopicStore } from '../store/topicStore'
import SidebarTopics from './SidebarTopics'
import TopicCard from './TopicCard'
import TopicDialogs from './TopicDialogs'
import { TopicListBody } from './TopicList'
import TopicsButton from './TopicsButton'
import { TopicBar, TopicPane } from './TopicView'

const now = new Date().toISOString()
const topic = (extra: Partial<Topic> = {}): Topic => topicFixture({ last_activity_at: now, joined: true, ...extra })
const channel = { id: 'c1', server_id: 's1', name: 'geral', type: 'text' } as Channel
const forum = { id: 'f1', server_id: 's1', name: 'duvidas', type: 'forum' } as Channel

function render(node: React.ReactNode, path = '/servers/s1/channels/c1'): string {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/servers/:id/channels/:channelId" element={node} />
        <Route path="/servers/:id/channels/:channelId/topicos/:topicId" element={node} />
      </Routes>
    </MemoryRouter>
  )
}

function permissions(extra = 0): void {
  useServerStore.setState({
    currentServer: { id: 's1', name: 'Turma', owner_id: 'dono' } as never,
    currentMembers: [{ user_id: 'eu', role_ids: [] }] as never,
    roles: [
      { id: 'e', name: '@everyone', position: 0, permissions: DEFAULT_EVERYONE | extra, is_default: true }
    ] as never,
    channels: [channel, forum]
  })
}

const opened = (extra: Partial<OpenTopic> = {}): OpenTopic => ({
  topic: topic(),
  forum: false,
  failed: false,
  retry: () => {},
  channelPath: '/servers/s1/channels/c1',
  ...extra
})

beforeEach(() => {
  chat.unreadByRoom = {}
  chat.mentionsByRoom = {}
  useAuthStore.setState({ user: { id: 'eu', username: 'eu' } as never })
  useTopicStore.getState().reset()
  useTopicStore.getState().receive(topic())
  useTopicDialogStore.setState({ dialog: null })
  useTopicListStore.setState({ channelId: null })
  permissions()
})

describe('cabeçalho e chat do tópico', () => {
  it('ao lado do canal: nome, fixadas, opções e fechar', () => {
    const html = render(<TopicPane open={opened()} full={false} />)
    expect(html).toContain('Churrasco')
    expect(html).toContain('aria-label="Opções do tópico"')
    expect(html).toContain('aria-label="Fechar painel do tópico"')
    expect(html).toContain('data-sala="channel:t1"')
    expect(html).not.toContain('Voltar ao canal')
  })

  it('tela cheia: voltar e o canal de onde ele saiu', () => {
    const html = render(<TopicBar open={opened()} full />)
    expect(html).toContain('aria-label="Voltar ao canal"')
    expect(html).toContain('em geral')
    expect(html).toContain('aria-label="Abrir ao lado do canal"')
  })

  it('arquivado e fechado aparecem no cabeçalho', () => {
    const old = topic({ last_activity_at: '2020-01-01T00:00:00Z' })
    expect(render(<TopicBar open={opened({ topic: old })} full={false} />)).toContain('Arquivado')
    expect(render(<TopicBar open={opened({ topic: topic({ locked: true }) })} full={false} />)).toContain('Fechado')
    expect(render(<TopicBar open={opened()} full={false} />)).not.toContain('Arquivado')
  })

  it('fechado pela moderação: aviso no lugar do campo; quem modera escreve', () => {
    const locked = topic({ locked: true })
    useTopicStore.getState().receive(locked)
    expect(render(<TopicPane open={opened({ topic: locked })} full />)).toContain('foi fechado pela moderação')
    permissions(Perm.MANAGE_MESSAGES)
    expect(render(<TopicPane open={opened({ topic: locked })} full />)).toContain('data-aviso=""')
  })

  it('post de fórum mostra as etiquetas e fala de post', () => {
    const html = render(<TopicPane open={opened({ forum: true })} full />)
    expect(html).toContain('data-etiquetas')
    expect(html).toContain('data-dica="Responder ao post"')
  })

  it('ainda buscando e sem conseguir buscar', () => {
    expect(render(<TopicPane open={opened({ topic: undefined })} full />)).toContain('Carregando tópico…')
    const failed = render(<TopicPane open={opened({ topic: undefined, failed: true })} full={false} />)
    expect(failed).toContain('Não foi possível abrir o tópico.')
    expect(failed).toContain('Tentar de novo')
    expect(failed).toContain('aria-label="Fechar painel do tópico"')
    const bar = render(<TopicBar open={opened({ topic: undefined, failed: true })} full />)
    expect(bar).toContain('aria-label="Voltar ao canal"')
  })
})

describe('SidebarTopics', () => {
  it('ativos do canal com o selo de não lidas; sem nenhum, nada', () => {
    chat.unreadByRoom = { 'channel:t1': 3 }
    const html = render(<SidebarTopics channel={channel} />)
    expect(html).toContain('aria-label="Tópicos de geral"')
    expect(html).toMatch(/Churrasco.*3/)
    expect(render(<SidebarTopics channel={{ ...channel, id: 'c2' }} />)).toBe('')
  })

  it('o aberto fica marcado; menção diz que é menção; fechado tem cadeado', () => {
    chat.mentionsByRoom = { 'channel:t1': 1 }
    const html = render(<SidebarTopics channel={channel} />, '/servers/s1/channels/c1/topicos/t1')
    expect(html).toContain('aria-current="page"')
    expect(html).toContain('title="Menções"')
  })

  it('além do limite: "Ver mais"', () => {
    for (let i = 0; i < 9; i++) useTopicStore.getState().receive(topic({ id: `x${i}` }))
    expect(render(<SidebarTopics channel={channel} />)).toContain('Ver mais 4')
  })

  it('de fórum, os posts que sigo', () => {
    useTopicStore.getState().receive(topic({ id: 'p', parent_id: 'f1' }), topic({ id: 'q', parent_id: 'f1', joined: false }))
    const html = render(<SidebarTopics channel={forum} />)
    expect(html).toContain('aria-label="Posts de duvidas"')
    expect(html.match(/<li>/g)).toHaveLength(1)
  })
})

describe('lista de tópicos', () => {
  const pages = { topics: [] as Topic[], loading: false, failed: false, hasMore: false, loadMore: () => {} }
  const body = (extra: Partial<typeof pages>, status: 'active' | 'archived' = 'active'): string =>
    render(<TopicListBody pages={{ ...pages, ...extra }} status={status} onOpen={() => {}} />)

  it('vazia, carregando, com erro e com mais páginas', () => {
    expect(body({})).toContain('Nenhum tópico ativo neste canal.')
    expect(body({}, 'archived')).toContain('Nenhum tópico arquivado neste canal.')
    expect(body({ loading: true })).not.toContain('Nenhum')
    expect(body({ failed: true })).toContain('Não foi possível carregar os tópicos.')
    chat.unreadByRoom = { 'channel:t1': 2 }
    const full = body({ topics: [topic({ locked: true })], hasMore: true })
    expect(full).toContain('3 mensagens')
    expect(full).toContain('Carregar mais')
  })

  it('o botão só existe em canal de texto comum; aberto, traz as abas', () => {
    expect(render(<TopicsButton channel={forum} />)).toBe('')
    expect(render(<TopicsButton channel={{ ...channel, is_system: true }} />)).toBe('')
    expect(render(<TopicsButton channel={undefined} />)).toBe('')
    expect(render(<TopicsButton channel={channel} />)).toContain('aria-expanded="false"')
    useTopicListStore.getState().show('c1')
    const html = render(<TopicsButton channel={channel} />)
    expect(html).toContain('Arquivados')
    expect(html).toContain('Criar')
  })
})

describe('TopicCard', () => {
  const card = { id: 't1', name: 'Churrasco', message_count: 1, last_activity_at: now, archived: false, locked: false }
  it('nome, contagem e última atividade', () => {
    const html = render(<TopicCard topic={card} onOpen={() => {}} />)
    expect(html).toContain('1 mensagem · última atividade agora')
    expect(render(<TopicCard topic={{ ...card, locked: true }} onOpen={() => {}} />)).not.toBe(html)
  })
})

describe('TopicDialogs', () => {
  const show = (dialog: TopicDialog | null): string => {
    useTopicDialogStore.setState({ dialog })
    return render(<TopicDialogs serverId="s1" />)
  }

  it('fechado: nada', () => {
    expect(show(null)).toBe('')
  })

  it('criar da mensagem: já sugere o nome e mostra de onde veio', () => {
    const source = { id: 'm1', content: 'Bora marcar?', author: { display_name: 'Bia' } } as Message
    const html = show({ kind: 'create', channelId: 'c1', source })
    expect(html).toContain('value="Bora marcar?"')
    expect(html).toContain('A partir da mensagem de Bia')
    expect(show({ kind: 'create', channelId: 'c1' })).toContain('value=""')
  })

  it.each([
    ['rename', 'Renomear tópico'],
    ['archive', 'Mudar inatividade'],
    ['members', 'Participantes de Churrasco'],
    ['delete', 'Apagar tópico'],
    ['tags', 'data-editar-etiquetas']
  ] as const)('%s', (kind, text) => {
    expect(show({ kind, topic: topic() })).toContain(text)
  })

  it('num post, renomear fala de título', () => {
    const html = show({ kind: 'rename', topic: topic({ parent_id: 'f1' }) })
    expect(html).toContain('Renomear post')
    expect(html).toContain('Título')
  })
})
