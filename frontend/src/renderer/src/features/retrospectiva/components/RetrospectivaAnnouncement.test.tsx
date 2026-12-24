import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { nextAnnouncement } from '../../announcements/lib/nextAnnouncement'
import { ANNOUNCEMENTS } from '../../announcements/lib/registry'
import { NATAL_ANNOUNCEMENT_ID } from '../../seasonal/lib/natalAnnouncement'
import { RetrospectivaAnnouncementContent } from './RetrospectivaAnnouncement'

const ctx = { apoioOpen: false, natalOn: true }

describe('anúncio da retrospectiva', () => {
  it('diz o que é, até quando fica e dá para deixar para depois', () => {
    const html = renderToStaticMarkup(
      <RetrospectivaAnnouncementContent titleId="t" year={2026} onClose={vi.fn()} onWatch={vi.fn()} />
    )
    for (const text of ['2026', 'até 15 de janeiro', 'Ver a minha', 'Depois']) expect(html).toContain(text)
  })

  it('vem logo depois do Natal, e só com a janela aberta', () => {
    const next = (seen: string[], open: boolean): string | undefined =>
      nextAnnouncement(ANNOUNCEMENTS, seen, { ...ctx, retrospectivaOpen: open })?.id
    expect(next([], true)).toBe(NATAL_ANNOUNCEMENT_ID)
    expect(next([NATAL_ANNOUNCEMENT_ID], true)).toBe('retrospectiva-2026')
    expect(next([NATAL_ANNOUNCEMENT_ID], false)).not.toBe('retrospectiva-2026')
  })
})
