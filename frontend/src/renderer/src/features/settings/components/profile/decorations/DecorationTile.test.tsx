import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { User } from '../../../../auth/store/authStore'

vi.mock('../../../../../shared/ui/Avatar', () => ({
  default: (p: { decorationUrl?: string | null; animate?: string }) => (
    <u data-avatar data-decoration={p.decorationUrl ?? ''} data-animate={p.animate} />
  )
}))

import DecorationTile from './DecorationTile'

const base = { id: 'u1', username: 'ana', display_name: 'Ana', email: 'a@x' } as User

describe('DecorationTile', () => {
  it('mostra "Nenhum" quando não há moldura no perfil global', () => {
    const html = renderToStaticMarkup(<DecorationTile user={base} onOpen={vi.fn()} />)
    expect(html).toContain('Moldura de avatar')
    expect(html).toContain('Nenhum')
    expect(html).toContain('data-animate="never"')
  })

  it('mostra o nome do preset selecionado', () => {
    const html = renderToStaticMarkup(
      <DecorationTile
        user={{
          ...base,
          avatar_decoration_id: 'fumaca_neon',
          avatar_decoration_url: '/api/decorations/a_fumaca_neon?v=1'
        }}
        onOpen={vi.fn()}
      />
    )
    expect(html).toContain('Fumaça Neon')
    expect(html).toContain('data-decoration="/api/decorations/a_fumaca_neon?v=1"')
  })

  it('no modo servidor diferencia herdado, "none" e sobrescrito', () => {
    const inherited = renderToStaticMarkup(
      <DecorationTile user={base} serverMode selectedId={null} onOpen={vi.fn()} />
    )
    expect(inherited).toContain('Usar padrão do perfil')

    const disabled = renderToStaticMarkup(
      <DecorationTile user={base} serverMode selectedId="none" onOpen={vi.fn()} />
    )
    expect(disabled).toContain('Nenhum')

    const custom = renderToStaticMarkup(
      <DecorationTile user={base} serverMode selectedId="luffy_chapeu_palha" onOpen={vi.fn()} />
    )
    expect(custom).toContain('Chapéu de Palha')
  })
})
