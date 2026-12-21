import { beforeEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'

const chat = vi.hoisted(() => ({ unreadByRoom: {} as Record<string, number>, mentionsByRoom: {} as Record<string, number> }))
vi.mock('../../chat/store/chatStore', () => ({
  useChatStore: Object.assign((select: (s: unknown) => unknown) => select(chat), { getState: () => chat })
}))
vi.mock('../../chat/components/EmotePickerPopover', () => ({ default: () => null }))
vi.mock('../../call/store/callStore', () => ({ useCallStore: () => undefined }))
vi.mock('../../chat/hooks/useMediaSrc', () => ({
  useMediaSrc: (id: string) => ({ src: `/media/${id}`, onError: () => {}, failed: id === 'quebrada' })
}))
// A espera pela leitura nova tem teste próprio (ForumSettingsGate.test): aqui os ajustes já chegaram.
vi.mock('./ForumSettingsGate', () => ({
  default: ({ channelId, children }: { channelId: string; children: (s: ForumSettings) => React.ReactNode }) => {
    const found = useForumSettingsStore.getState().byForum[channelId]
    return found ? children(found) : null
  }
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
import type { Attachment } from '../../chat/api/messages'
import type { Channel } from '../../servers/api/channels'
import { DEFAULT_EVERYONE, Perm } from '../../servers/lib/permissions'
import { useServerStore } from '../../servers/store/serverStore'
import type { ForumSettings } from '../api/forum'
import { postFixture as post } from '../lib/postFixture'
import { useForumLayoutStore } from '../store/forumLayoutStore'
import { useForumPostsStore } from '../store/forumPostsStore'
import { useForumSettingsStore } from '../store/forumSettingsStore'
import ForumSettingsModal from './ForumSettingsModal'
import ForumView from './ForumView'
import NewPostModal from './NewPostModal'
import { EditPostTagsModal, PostTagsBar } from './PostTags'

const forum = { id: 'f1', server_id: 's1', name: 'duvidas', type: 'forum' } as Channel
const now = new Date().toISOString()
const settings = (extra: Partial<ForumSettings> = {}): ForumSettings => ({
  channel_id: 'f1',
  guidelines: 'Seja claro.',
  default_sort: 'activity',
  require_tag: false,
  tags: [{ id: 'a', name: 'Dúvida', emoji: '👀' }, { id: 'b', name: 'Aviso', emoji: '' }],
  ...extra
})
const image = { id: 'img', kind: 'image' } as Attachment

const render = (node: React.ReactNode): string => renderToStaticMarkup(<MemoryRouter>{node}</MemoryRouter>)
const screen = (): string => render(<ForumView channel={forum} />)

function permissions(everyone: number): void {
  useServerStore.setState({
    currentServer: { id: 's1', name: 'Turma', owner_id: 'dono' } as never,
    currentMembers: [{ user_id: 'eu', role_ids: [] }] as never,
    roles: [{ id: 'e', name: '@everyone', position: 0, permissions: everyone, is_default: true }] as never,
    channels: [forum]
  })
}

beforeEach(() => {
  chat.unreadByRoom = {}
  chat.mentionsByRoom = {}
  useAuthStore.setState({ user: { id: 'eu', username: 'eu' } as never })
  permissions(DEFAULT_EVERYONE)
  useForumSettingsStore.setState({ byForum: { f1: settings() }, editing: null })
  useForumPostsStore.setState({ channelId: 'f1', loading: false, failed: false, list: { pinned: [], posts: [] } })
  useForumLayoutStore.setState({ layout: 'list' })
})

describe('ForumView', () => {
  it('diretrizes, etiquetas e a lista com fixados primeiro', () => {
    useForumPostsStore.setState({
      list: {
        pinned: [post({ id: 'f', name: 'Regras', pinned: true, locked: true })],
        posts: [post({ tag_ids: ['a'], image, last_activity_at: now })],
        cursor: 'c'
      }
    })
    const html = screen()
    expect(html).toContain('Seja claro.')
    expect(html).toContain('aria-label="Filtrar por etiqueta"')
    expect(html.indexOf('Regras')).toBeLessThan(html.indexOf('Como instalo?'))
    expect(html).toContain('Fixado: ')
    expect(html).toContain('2 respostas · ativo agora')
    expect(html).toContain('src="/media/img"')
    expect(html).toContain('Novo post')
    expect(html).not.toContain('Ajustes do fórum')
    // Agendar é do campo de mensagem, e no fórum não há um: só dentro do post.
    expect(html).not.toContain('Enviar depois')
  })

  it('galeria: imagem em cima; imagem que não abre some', () => {
    useForumLayoutStore.setState({ layout: 'gallery' })
    useForumPostsStore.setState({
      list: { pinned: [], posts: [post({ image }), post({ id: 'p2', image: { ...image, id: 'quebrada' } })] }
    })
    const html = screen()
    expect(html).toContain('aspect-video')
    expect(html).not.toContain('quebrada')
    expect(html).toContain('aria-label="Ver em lista"')
  })

  it('atividade num post fora do que está carregado oferece atualizar', () => {
    useForumPostsStore.setState({ missed: [], list: { pinned: [], posts: [post()], cursor: 'c' } })
    expect(screen()).not.toContain('Atividade nova')
    useForumPostsStore.setState({ missed: ['velho'] })
    expect(screen()).toContain('aria-label="Atividade nova: atualizar a lista"')
    useForumPostsStore.setState({ missed: [] })
  })

  it('não lidas e menções do post que sigo', () => {
    chat.unreadByRoom = { 'channel:p1': 2 }
    useForumPostsStore.setState({ list: { pinned: [], posts: [post()] } })
    expect(screen()).toContain('2 novas')
    chat.mentionsByRoom = { 'channel:p1': 1 }
    expect(screen()).toContain('1 para você')
  })

  it('vazio, com filtro, carregando e com erro', () => {
    expect(screen()).toContain('Crie o primeiro e puxe o assunto.')
    useForumPostsStore.setState({ loading: true })
    expect(screen()).not.toContain('Nenhum post')
    useForumPostsStore.setState({ loading: false, failed: true })
    expect(screen()).toContain('Não foi possível carregar os posts.')
  })

  it('falhou a página seguinte: a lista fica e oferece tentar de novo', () => {
    useForumPostsStore.setState({ failed: true, list: { pinned: [], posts: [post()], cursor: 'c' } })
    const html = screen()
    expect(html).toContain('Como instalo?')
    expect(html).toContain('Tentar de novo')
  })

  it('quem só lê não cria; quem gerencia o canal abre os ajustes', () => {
    permissions(Perm.VIEW_CHANNEL)
    expect(screen()).not.toContain('Novo post')
    expect(screen()).toContain('Quando alguém publicar, aparece aqui.')
    permissions(DEFAULT_EVERYONE | Perm.MANAGE_CHANNELS)
    expect(screen()).toContain('aria-label="Ajustes do fórum"')
  })

  it('diretrizes longas abrem no "Ler tudo"; sem diretrizes, nada', () => {
    useForumSettingsStore.setState({ byForum: { f1: settings({ guidelines: 'a\nb\nc\nd' }) } })
    expect(screen()).toContain('Ler tudo')
    useForumSettingsStore.setState({ byForum: { f1: settings({ guidelines: '', tags: [] }) } })
    expect(screen()).not.toContain('Diretrizes')
  })
})

describe('criar post', () => {
  const modal = (s: ForumSettings | undefined, perms: number): string =>
    render(<NewPostModal channel={forum} settings={s} perms={perms} onClose={() => {}} />)

  it('título, mensagem e etiquetas; publicar travado sem texto', () => {
    const html = modal(settings(), DEFAULT_EVERYONE)
    expect(html).toContain('Novo post em duvidas')
    expect(html).toContain('aria-label="Anexar arquivo"')
    expect(html).toContain('Etiquetas (até 5)')
    expect(html).not.toContain('Enviar depois')
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*disabled/)
  })

  it('etiqueta obrigatória avisa; sem ATTACH_FILES não há anexar', () => {
    const html = modal(settings({ require_tag: true }), Perm.SEND_MESSAGES)
    expect(html).toContain('(escolha pelo menos uma)')
    expect(html).not.toContain('Anexar arquivo')
  })

  it('fórum sem etiquetas não mostra o campo', () => {
    expect(modal(settings({ tags: [] }), DEFAULT_EVERYONE)).not.toContain('Etiquetas')
  })
})

describe('etiquetas do post', () => {
  it('no cabeçalho, só as que ele tem', () => {
    expect(render(<PostTagsBar topic={post({ tag_ids: ['b'] })} />)).toContain('Aviso')
    expect(render(<PostTagsBar topic={post()} />)).toBe('')
  })

  it('editar: as do fórum, com as do post marcadas', () => {
    const html = render(<EditPostTagsModal topic={post({ tag_ids: ['a'] })} onClose={() => {}} />)
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    useForumSettingsStore.setState({ byForum: { f1: settings({ tags: [] }) } })
    expect(render(<EditPostTagsModal topic={post()} onClose={() => {}} />)).toContain('ainda não tem etiquetas')
  })
})

describe('ForumSettingsModal', () => {
  it('fechado: nada; aberto: diretrizes, ordem e etiquetas', () => {
    expect(render(<ForumSettingsModal serverId="s1" />)).toBe('')
    useForumSettingsStore.setState({ editing: 'f1' })
    const html = render(<ForumSettingsModal serverId="s1" />)
    expect(html).toContain('Ajustes de duvidas')
    expect(html).toContain('Etiquetas (2/20)')
    expect(html).toContain('Trocar emoji de Dúvida')
    expect(html).toContain('Escolher emoji de Aviso')
    expect(html).toContain('Sem emoji')
  })

  it('ainda carregando os ajustes', () => {
    useForumSettingsStore.setState({ editing: 'f1', byForum: {} })
    expect(render(<ForumSettingsModal serverId="s1" />)).not.toContain('Diretrizes')
  })
})
