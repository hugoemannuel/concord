import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { AdminMatchDetail } from '../../api/adminSalinhas'
import { AdminMatchDetailView } from './AdminMatchDetail'
import {
  ModerationForm,
  moderationModalDescription,
  moderationModalTitle
} from './AdminMatchModals'

const DETAIL: AdminMatchDetail = {
  id: 'm1',
  kind: 'duelo',
  status: 'open',
  game: 'Valorant',
  note: 'Recado de teste',
  team_size: 5,
  starts_at: '2026-12-28T21:00:00Z',
  created_at: '2026-12-28T18:00:00Z',
  server: { id: 's1', name: 'Toca', icon_url: null },
  challenger: { id: 's2', name: 'Clã', icon_url: null },
  channel_name: 'Geral',
  creator: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  seats_taken: 1,
  seats_placeholder: 0,
  post_count: 3,
  seats: [{ side: 'a', position: 0, user_id: 'u1', display_name: 'Ana', avatar_url: null, placeholder: false }]
}

describe('AdminMatchDetailView', () => {
  it('renderiza detalhes, participantes e botões de moderação', () => {
    const html = renderToStaticMarkup(
      <AdminMatchDetailView detail={DETAIL} busy={false} error="falha" onOpenModal={vi.fn()} />
    )
    expect(html).toContain('Valorant')
    expect(html).toContain('Recado de teste')
    expect(html).toContain('Ana (A)')
    expect(html).toContain('Cancelar partida')
    expect(html).toContain('Apagar partida e avisos')
    expect(html).toContain('falha')
  })
})

describe('AdminMatchModals', () => {
  it('monta títulos e descrições para cancelar e apagar', () => {
    expect(moderationModalTitle(null)).toBeUndefined()
    expect(moderationModalTitle('cancelar')).toBe('Cancelar partida?')
    expect(moderationModalTitle('apagar')).toBe('Apagar partida e avisos?')
    expect(moderationModalDescription(true, 'Valorant', 3)).toContain('Valorant')
    expect(moderationModalDescription(false, 'Valorant', 3)).toContain('DM')
  })

  it('renderiza formulário de cancelamento com checkbox e de remoção sem checkbox', () => {
    const cancelHtml = renderToStaticMarkup(
      <ModerationForm isDelete={false} game="Valorant" postCount={3} pending={false} onSubmit={vi.fn()} onClose={vi.fn()} />
    )
    expect(cancelHtml).toContain('Apagar também os avisos do Salinha Bot nos canais (3)')

    const deleteHtml = renderToStaticMarkup(
      <ModerationForm isDelete game="Valorant" postCount={3} pending={false} onSubmit={vi.fn()} onClose={vi.fn()} />
    )
    expect(deleteHtml).not.toContain('Apagar também os avisos')
    expect(deleteHtml).toContain('Apagar partida e avisos')
  })
})
