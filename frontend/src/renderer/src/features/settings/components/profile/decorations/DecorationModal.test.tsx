import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('../../../../../shared/ui/Modal', () => ({
  default: ({ title, xl, children }: { title: string; xl?: boolean; children: React.ReactNode }) => (
    <div role="dialog" data-title={title} data-xl={String(Boolean(xl))}>
      {children}
    </div>
  )
}))
vi.mock('../../../../../shared/ui/Avatar', () => ({
  default: (p: { decorationUrl?: string | null; animate?: string; size?: number }) => (
    <u
      data-avatar
      data-decoration={p.decorationUrl ?? ''}
      data-animate={p.animate ?? ''}
      data-size={String(p.size ?? '')}
    />
  )
}))
vi.mock('../../../../../shared/lib/config', () => ({ API_BASE_URL: 'http://host/api' }))

import DecorationModal from './DecorationModal'

const noop = (): void => {}

describe('DecorationModal', () => {
  it('renderiza título, busca, prévia, Surpreenda-me, Cancelar e Aplicar', () => {
    const html = renderToStaticMarkup(
      <DecorationModal
        name="Ana"
        initialId="fumaca_neon"
        onApply={noop}
        onClose={noop}
      />
    )
    expect(html).toContain('data-title="Mudar moldura de avatar"')
    expect(html).toContain('data-xl="true"')
    expect(html).toContain('data-decoration="/api/decorations/a_fumaca_neon?v=4"')
    expect(html).toContain('data-animate="always" data-size="96"')
    expect(html).toContain('data-animate="hover" data-size="40"')
    expect(html).toContain('data-animate="hover" data-size="28"')
    expect(html).not.toContain('data-animate="always" data-size="40"')
    expect(html).not.toContain('data-animate="always" data-size="28"')
    expect(html).toContain('Surpreenda-me')
    expect(html).toContain('Cancelar')
    expect(html).toContain('>Aplicar<')
  })

  it('no modo servidor com "Usar padrão do perfil" selecionado mostra a moldura global na prévia', () => {
    const html = renderToStaticMarkup(
      <DecorationModal
        name="Ana"
        initialId={null}
        allowInherit
        globalId="luffy_chapeu_palha"
        onApply={noop}
        onClose={noop}
      />
    )
    expect(html).toContain('Usar padrão do perfil')
    expect(html).toContain('data-decoration="/api/decorations/a_luffy_chapeu_palha?v=4"')
  })

  it('em estado busy exibe "Salvando…" e trava os botões', () => {
    const html = renderToStaticMarkup(
      <DecorationModal name="Ana" initialId={null} busy onApply={noop} onClose={noop} />
    )
    expect(html).toContain('Salvando…')
    expect((html.match(/disabled=""/g) ?? []).length).toBe(3)
  })
})
