import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ view: null as unknown }))
vi.mock('../store/nameVoteStore', () => {
  const store = (select: (s: unknown) => unknown) => select({ view: h.view, show: vi.fn() })
  return { useNameVoteStore: store }
})

import { renderToStaticMarkup } from 'react-dom/server'
import { SALINHA_BOT_USER_ID } from '../../music/lib/bots'
import NameVoteInviteEmbed from './NameVoteInviteEmbed'

const view = {
  ends_at: '2026-12-16T02:59:00Z',
  closed: false,
  options: [],
  total: 0,
  my_vote: null,
  my_suggestions: 0,
  can_moderate: false
}
const content = 'Vote até 15 de dezembro.\n\nhttps://s.exemplo/votacao-nome'
const html = (authorId: string, text = content): string =>
  renderToStaticMarkup(<NameVoteInviteEmbed content={text} authorId={authorId} />)

beforeEach(() => {
  h.view = view
})

describe('NameVoteInviteEmbed', () => {
  it('mensagem do Salinha Bot com o link ganha o cartão com o botão', () => {
    const out = html(SALINHA_BOT_USER_ID)
    expect(out).toContain('Votação do novo nome da Salinha')
    expect(out).toContain('Votar ou sugerir')
  })

  it('de outra pessoa, sem o link ou sem votação, nada', () => {
    expect(html('alguem')).toBe('')
    expect(html(SALINHA_BOT_USER_ID, 'outro aviso')).toBe('')
    h.view = null
    expect(html(SALINHA_BOT_USER_ID)).toBe('')
  })
})
