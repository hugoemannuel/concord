import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { AdminMatchRow } from '../../api/adminSalinhas'
import { AdminMatchList } from './AdminMatchList'

const SAMPLE: AdminMatchRow = {
  id: 'm1',
  kind: 'duelo',
  status: 'open',
  game: 'Valorant',
  note: '5x5 tranquilo',
  team_size: 5,
  starts_at: '2026-12-28T21:00:00Z',
  created_at: '2026-12-28T18:00:00Z',
  server: { id: 's1', name: 'Toca', icon_url: null },
  challenger: { id: 's2', name: 'Clã', icon_url: null },
  channel_name: 'Geral',
  creator: { id: 'u1', username: 'ana', display_name: 'Ana', avatar_url: '' },
  seats_taken: 4,
  seats_placeholder: 0
}

describe('AdminMatchList', () => {
  it('renderiza jogo, servidores, criador, vagas e marcadores', () => {
    const html = renderToStaticMarkup(
      <AdminMatchList matches={[SAMPLE]} selected="m1" onOpen={vi.fn()} />
    )
    expect(html).toContain('Valorant')
    expect(html).toContain('Toca vs Clã')
    expect(html).toContain('@ana')
    expect(html).toContain('4/10')
    expect(html).toContain('Duelo')
    expect(html).toContain('Aberta')
    expect(html).toContain('aria-current="true"')
  })
})
