import { describe, expect, it } from 'vitest'
import { clearDeletedReplyTarget } from './emotes'
import type { Message } from '../api/messages'

describe('clearDeletedReplyTarget', () => {
  it('limpa reply_to quando a mensagem original é excluída', () => {
    const msgs: Message[] = [
      {
        id: 'm1',
        author_id: 'u1',
        content: 'original',
        created_at: '2026-01-01T00:00:00Z'
      },
      {
        id: 'm2',
        author_id: 'u2',
        content: 'resposta',
        reply_to_id: 'm1',
        reply_to: { id: 'm1', author_id: 'u1', content: 'original' },
        created_at: '2026-01-01T00:01:00Z'
      }
    ]

    const updated = clearDeletedReplyTarget(msgs, 'm1')
    expect(updated[1].reply_to_id).toBeNull()
    expect(updated[1].reply_to).toBeNull()
  })
})
