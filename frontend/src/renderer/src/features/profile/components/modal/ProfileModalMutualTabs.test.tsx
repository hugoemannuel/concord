import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { MutualFriendsTab, MutualServersTab } from './ProfileModalMutualTabs'

describe('ProfileModalMutualTabs', () => {
  it('MutualServersTab lista servidores em comum como botões', () => {
    const html = renderToStaticMarkup(
      <MutualServersTab
        servers={[
          { id: 's1', name: 'BH RX', icon_url: null },
          { id: 's2', name: 'Devs Salinha', icon_url: null }
        ]}
        loading={false}
        onSelect={vi.fn()}
      />
    )
    expect(html).toContain('BH RX')
    expect(html).toContain('Devs Salinha')
  })

  it('MutualServersTab mostra estado vazio quando não há servidores em comum', () => {
    const html = renderToStaticMarkup(
      <MutualServersTab servers={[]} loading={false} onSelect={vi.fn()} />
    )
    expect(html).toContain('Nenhum servidor em comum.')
  })

  it('MutualFriendsTab lista amigos em comum com nome e @username', () => {
    const html = renderToStaticMarkup(
      <MutualFriendsTab
        friends={[
          {
            id: 'u3',
            username: 'bia',
            display_name: 'Bia',
            avatar_url: null,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z'
          }
        ]}
        loading={false}
        onSelect={vi.fn()}
      />
    )
    expect(html).toContain('Bia')
    expect(html).toContain('@bia')
  })

  it('MutualFriendsTab mostra estado vazio quando não há amigos em comum', () => {
    const html = renderToStaticMarkup(
      <MutualFriendsTab friends={[]} loading={false} onSelect={vi.fn()} />
    )
    expect(html).toContain('Nenhum amigo em comum.')
  })
})
