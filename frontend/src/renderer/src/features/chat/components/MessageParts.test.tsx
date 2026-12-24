import { describe, expect, it, vi } from 'vitest'

vi.mock('../../../app/router', () => ({
  default: { navigate: vi.fn(), state: { location: { pathname: '/' } } },
  router: { navigate: vi.fn(), state: { location: { pathname: '/' } } }
}))
vi.mock('../../call/lib/noiseSuppression', () => ({ openMicrophone: vi.fn() }))
vi.mock('../../call/lib/rtc', () => ({}))

vi.mock('../../../shared/ui/Avatar', () => ({
  default: (p: { decorationUrl?: string | null }) => <u data-decoration={p.decorationUrl ?? ''} />
}))

import { renderToStaticMarkup } from 'react-dom/server'
import MessageHeader from './MessageHeader'
import { MessageGutter, replyPreview } from './MessageParts'
import { rolePaint } from '../../servers/lib/rolePaint'
import type { Role } from '../../servers/lib/permissions'
import type { Message, ReplyPreview } from '../api/messages'

describe('replyPreview', () => {
  it('retorna a prévia da mensagem original quando ela existe', () => {
    const originalComImagem: Message = {
      id: 'm1',
      author_id: 'u1',
      content: '',
      created_at: '2026-01-01T00:00:00Z',
      attachments: [
        { id: 'a1', kind: 'image', filename: 'foto.png', content_type: 'image/png', size_bytes: 10 }
      ]
    }
    expect(replyPreview(originalComImagem, null)).toEqual({ icon: 'image', text: 'Imagem' })

    const originalComTexto: Message = {
      id: 'm2',
      author_id: 'u1',
      content: 'Mensagem de texto',
      created_at: '2026-01-01T00:00:00Z'
    }
    expect(replyPreview(originalComTexto, null)).toEqual({ icon: null, text: 'Mensagem de texto' })
  })

  it('texto formatado aparece sem os símbolos, na original e no replyTo', () => {
    const original: Message = { id: 'm3', author_id: 'u1', content: '# **oi**', created_at: '' }
    expect(replyPreview(original, null)).toEqual({ icon: null, text: 'oi' })
    expect(replyPreview(undefined, { id: 'm3', author_id: 'u1', content: '~~x~~ `y`' } as never)).toEqual({
      icon: null,
      text: 'x y'
    })
  })

  it('retorna o conteúdo de replyTo quando original não está disponível', () => {
    const replyTo: ReplyPreview = {
      id: 'm3',
      author_id: 'u2',
      content: 'Texto salvo na resposta'
    }
    expect(replyPreview(undefined, replyTo)).toEqual({ icon: null, text: 'Texto salvo na resposta' })
  })

  it('retorna vazio quando replyTo não tem conteúdo e original é indefinida', () => {
    const replyTo: ReplyPreview = {
      id: 'm4',
      author_id: 'u2',
      content: ''
    }
    expect(replyPreview(undefined, replyTo)).toEqual({ icon: null, text: '' })
    expect(replyPreview(undefined, null)).toEqual({ icon: null, text: '' })
    expect(replyPreview(undefined, undefined)).toEqual({ icon: null, text: '' })
  })
})

describe('MessageGutter', () => {
  it('o avatar do autor leva a moldura', () => {
    const message: Message = {
      id: 'm5',
      author_id: 'u1',
      author: {
        id: 'u1',
        username: 'ana',
        display_name: 'Ana',
        avatar_decoration_url: '/api/profile-media/d'
      },
      content: 'oi',
      created_at: '2026-01-01T00:00:00Z'
    }
    const html = renderToStaticMarkup(
      <MessageGutter compact={false} message={message} name="Ana" onOpenProfile={() => {}} />
    )
    expect(html).toContain('data-decoration="/api/profile-media/d"')
  })
})

describe('MessageHeader: cor e ícone do cargo', () => {
  const message: Message = { id: 'm1', author_id: 'u1', content: 'oi', created_at: '2026-01-01T00:00:00Z' }
  const gradient = { color: 0x5865f2, color_style: 'gradient', color_secondary: 0xeb459e }
  const icon = { id: 'r1', name: 'Artistas', icon_emoji: '\u{1F3A8}' } as Role
  const render = (props: Partial<Parameters<typeof MessageHeader>[0]>): string =>
    renderToStaticMarkup(
      <MessageHeader compact={false} message={message} name="Ana" onOpenProfile={() => {}} {...props} />
    )

  it('degradê no nome, com a primeira cor de reserva', () => {
    const html = render({ paint: rolePaint(gradient) })
    expect(html).toContain('color:#5865f2')
    expect(html).toMatch(/class="role-paint"[^>]*>Ana/)
  })

  it('o ícone vem ao lado do nome e o leitor de tela lê o nome do cargo', () => {
    const html = render({ iconRole: icon })
    expect(html).toContain('aria-label="Cargo: Artistas"')
    expect(html).toContain('\u{1F3A8}')
  })

  it('sem cargo com cor nem ícone, o nome é o de sempre', () => {
    const html = render({})
    expect(html).toContain('text-strong')
    expect(html).not.toContain('role-paint')
    expect(html).not.toContain('Cargo:')
  })

  it('na linha agrupada não há nome nem ícone', () => {
    expect(render({ compact: true, iconRole: icon })).toBe('')
  })
})
