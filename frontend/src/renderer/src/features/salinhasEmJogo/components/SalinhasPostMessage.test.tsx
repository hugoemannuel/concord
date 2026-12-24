import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Message } from '../../chat/api/messages'
import { noActions, vagas } from '../lib/fixtures.test-utils'

const ID = '6f1c1b7e-8a5e-4a51-9f2a-111111111111'
const state = { byId: { [ID]: vagas({ id: ID }) }, loadOne: vi.fn(async () => {}) }
vi.mock('../store/salinhasStore', () => ({ useSalinhasStore: (pick: (s: typeof state) => unknown) => pick(state) }))
vi.mock('../hooks/useMatchActions', () => ({ useMatchActions: () => noActions() }))
// Quem vê o post: Caio é só membro da Toca; o teste do admin troca o manages.
const viewer = { userId: 'caio', serverIds: ['toca'], manages: [] as string[] }
vi.mock('../hooks/usePostViewer', () => ({
  usePostViewer: () => ({ viewer, serverName: () => 'Toca' })
}))
vi.mock('../../friends/components/ConfirmModal', () => ({ default: () => null }))
vi.mock('../../chat/components/MessageText', () => ({
  default: ({ content, everyone }: { content: string; everyone: string | null }) => (
    <p data-everyone={everyone ?? ''}>{content}</p>
  )
}))

import SalinhasPostMessage from './SalinhasPostMessage'

const msg = (over: Partial<Message> = {}): Message =>
  ({
    id: 'p1',
    content: `@all Ana abriu vagas de **Valorant** para hoje.\nhttps://salinha.app/salinhas/${ID}`,
    created_at: '2026-12-18T18:00:00Z',
    system_kind: 'salinhas',
    mention_everyone: 'all',
    ...over
  }) as Message

describe('SalinhasPostMessage', () => {
  it('o Salinha Bot chama o time com @all, sem o link, e o cartão com "Tô dentro"', () => {
    const html = renderToStaticMarkup(<SalinhasPostMessage message={msg()} />)
    expect(html).toContain('Salinha Bot')
    expect(html).toContain('data-everyone="all"')
    expect(html).toContain('Ana abriu vagas')
    expect(html).not.toContain('https://salinha.app')
    expect(html).toContain('border-warning')
    expect(html).toContain('Tô dentro')
    expect(html).not.toContain('Remover partida')
  })

  it('quem gerencia o servidor que publicou remove a partida pelo post', () => {
    viewer.manages = ['toca']
    try {
      expect(renderToStaticMarkup(<SalinhasPostMessage message={msg()} />)).toContain('Remover partida')
    } finally {
      viewer.manages = []
    }
  })

  it('convite a outro servidor: sem @all e sem destaque', () => {
    const html = renderToStaticMarkup(<SalinhasPostMessage message={msg({ mention_everyone: null })} />)
    expect(html).not.toContain('border-warning')
  })
})
