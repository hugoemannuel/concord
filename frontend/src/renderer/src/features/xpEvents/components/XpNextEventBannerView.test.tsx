import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import XpNextEventBannerView from './XpNextEventBannerView'

describe('XpNextEventBannerView', () => {
  it('tipo, multiplicador e quando, com rótulo para leitor de tela', () => {
    const html = renderToStaticMarkup(
      <XpNextEventBannerView
        timeZone="America/Sao_Paulo"
        event={{
          id: 0,
          kind: 'feriado',
          percent: 300,
          holiday: 'Natal',
          starts_at: '2026-12-25T03:00:00Z',
          ends_at: '2026-12-26T03:00:00Z'
        }}
      />
    )
    expect(html).toContain('Feriado Especial: Natal')
    expect(html).toContain('3x')
    expect(html).toContain('sex 25/12, o dia todo')
    expect(html).toContain(
      'aria-label="Próximo evento de XP: Feriado Especial: Natal, 3x XP, sex 25/12, o dia todo"'
    )
  })
})
