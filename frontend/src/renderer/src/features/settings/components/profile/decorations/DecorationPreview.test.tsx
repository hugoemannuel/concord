import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { decorationById } from '../../../../profile/lib/decorationCatalog'

vi.mock('../../../../../shared/ui/Avatar', () => ({
  default: (p: { size: number; status?: string; decorationUrl?: string | null; animate?: string }) => (
    <u
      data-avatar
      data-size={p.size}
      data-status={p.status ?? ''}
      data-decoration={p.decorationUrl ?? ''}
      data-animate={p.animate}
    />
  )
}))

import DecorationPreview from './DecorationPreview'

describe('DecorationPreview', () => {
  it('renderiza a prévia principal (96px) + 4 miniaturas (2 com status) e cartão de info', () => {
    const preset = decorationById('fumaca_neon')
    const html = renderToStaticMarkup(
      <DecorationPreview
        name="Ana"
        avatarUrl="/a.png"
        decorationUrl="/api/decorations/a_fumaca_neon?v=3"
        preset={preset}
        mode="preset"
      />
    )
    expect(html).toContain('data-size="96"')
    expect(html).toContain('data-size="40"')
    expect(html).toContain('data-size="28"')
    expect(html).toContain('data-status="online"')
    expect(html).toContain('Fumaça Neon')
    expect(html).toContain('Energia &amp; Aura')
    expect(html).toContain('Animada')
    expect(html).toContain('data-animate="always"')
  })

  it('mostra selo "Estática" para moldura estática e texto próprio para Nenhum / Herdado', () => {
    const stat = renderToStaticMarkup(
      <DecorationPreview
        name="Ana"
        decorationUrl="/api/decorations/anel_dourado?v=3"
        preset={decorationById('anel_dourado')}
        mode="preset"
      />
    )
    expect(stat).toContain('Estática')

    const none = renderToStaticMarkup(
      <DecorationPreview name="Ana" decorationUrl={null} mode="none" />
    )
    expect(none).toContain('Nenhum')

    const inherit = renderToStaticMarkup(
      <DecorationPreview name="Ana" decorationUrl={null} mode="inherit" />
    )
    expect(inherit).toContain('Usar padrão do perfil')
  })
})
