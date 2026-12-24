import { describe, expect, it } from 'vitest'
import type { Message } from '../../chat/api/messages'
import { authorTag, hasRichContent, sameAuthorLook, shownContent, withShownContent } from './richMessage'

const msg = (over: Partial<Message> = {}): Message => ({
  id: 'm',
  author_id: 'b',
  content: 'oi',
  created_at: '2026-12-23T10:00:00Z',
  ...over
})
const author = (over = {}): Message['author'] => ({ id: 'b', username: 'b', display_name: 'B', ...over })

describe('authorTag', () => {
  it('bot, webhook (mesmo vindo como bot) e pessoa', () => {
    expect(authorTag(msg({ author: author({ is_bot: true }) }))).toBe('BOT')
    expect(authorTag(msg({ author: author({ is_bot: true }), webhook_id: 'w' }))).toBe('Webhook')
    expect(authorTag(msg({ author: author() }))).toBeNull()
    expect(authorTag(msg())).toBeNull()
  })
})

describe('sameAuthorLook', () => {
  it('mesmo webhook com nome ou foto diferente é outro autor', () => {
    const a = msg({ webhook_id: 'w', author: author({ display_name: 'Deploy' }) })
    expect(sameAuthorLook(a, msg({ webhook_id: 'w', author: author({ display_name: 'Deploy' }) }))).toBe(true)
    expect(sameAuthorLook(a, msg({ webhook_id: 'w', author: author({ display_name: 'Alerta' }) }))).toBe(false)
    expect(
      sameAuthorLook(a, msg({ webhook_id: 'w', author: author({ display_name: 'Deploy', avatar_url: '/x' }) }))
    ).toBe(false)
    expect(sameAuthorLook(a, msg({ webhook_id: 'outro', author: author({ display_name: 'Deploy' }) }))).toBe(false)
  })
  it('pessoa que trocou de nome continua a mesma', () => {
    expect(sameAuthorLook(msg({ author: author() }), msg({ author: author({ display_name: 'Novo' }) }))).toBe(true)
  })
})

describe('conteúdo', () => {
  it('o texto de reserva não aparece', () => {
    expect(shownContent(msg({ content: 'Título', content_is_fallback: true }))).toBe('')
    expect(shownContent(msg())).toBe('oi')
    const m = msg({ content: 'Título', content_is_fallback: true })
    expect(withShownContent(m).content).toBe('')
    expect(withShownContent(m)).toBe(withShownContent(m))
    const plain = msg()
    expect(withShownContent(plain)).toBe(plain)
  })
  it('sabe quando há embed ou botão', () => {
    expect(hasRichContent(msg())).toBe(false)
    expect(hasRichContent(msg({ embeds: [] }))).toBe(false)
    expect(hasRichContent(msg({ embeds: [{ title: 'x' }] }))).toBe(true)
    expect(hasRichContent(msg({ components: [{ type: 1, components: [] }] }))).toBe(true)
  })
})
