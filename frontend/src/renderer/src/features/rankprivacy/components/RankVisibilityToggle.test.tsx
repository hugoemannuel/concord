import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { RankVisibilityView } from './RankVisibilityToggle'

const render = (show: boolean | null, saving = false): string =>
  renderToStaticMarkup(<RankVisibilityView show={show} saving={saving} onChange={() => {}} />)

describe('RankVisibilityView', () => {
  it('ligado: "Aparecer nos ranks" marcado e a explicação da Pessoa oculta', () => {
    const html = render(true)
    expect(html).toContain('Aparecer nos ranks')
    expect(html).toMatch(/role="switch"[^>]*aria-checked="true"/)
    expect(html).toContain('Desligado, você continua na sua posição, mas aparece como Pessoa oculta, sem nome nem foto.')
    expect(html).toContain('Vale para todos os ranks, inclusive o da campanha de apoio.')
  })

  it('desligado: switch desmarcado', () => {
    expect(render(false)).toMatch(/aria-checked="false"/)
  })

  it('carregando ou salvando: switch desabilitado', () => {
    expect(render(null)).toMatch(/role="switch"[^>]*disabled=""/)
    expect(render(true, true)).toMatch(/role="switch"[^>]*disabled=""/)
  })
})
