import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { RankingVisibilityView } from './RankingVisibilitySection'

const render = (show: boolean | null): string =>
  renderToStaticMarkup(
    <RankingVisibilityView show={show} saving={false} serverName="Salinha" iconUrl={null} level={12} xp={18430} onChange={() => {}} />
  )

describe('RankingVisibilityView', () => {
  it('ligado: switch marcado e a prévia com o nome do servidor', () => {
    const html = render(true)
    expect(html).toContain('Mostrar nome e ícone no rank global')
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/)
    expect(html).toContain('Salinha')
    expect(html).not.toContain('Servidor oculto</span>')
    expect(html).toContain('Os membros continuam vendo normal.')
  })

  it('desligado: a prévia vira "Servidor oculto", com nível e XP', () => {
    const html = render(false)
    expect(html).toMatch(/aria-checked="false"/)
    expect(html).toContain('Servidor oculto')
    expect(html).toContain('Nv 12')
    expect(html).toContain('18.430 XP')
  })

  it('carregando: switch desabilitado', () => {
    expect(render(null)).toMatch(/role="switch"[^>]*disabled=""/)
  })
})
