import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { XpEvent } from '../lib/xpEvents'
import XpEventBannerView from './XpEventBannerView'

const ev = (over: Partial<XpEvent> = {}): XpEvent => ({
  id: 1,
  kind: 'happy_hour',
  percent: 200,
  starts_at: '2026-10-08T22:00:00Z',
  ends_at: '2026-10-09T01:00:00Z',
  ...over
})
const at = Date.parse('2026-10-09T00:58:55Z')

describe('XpEventBannerView', () => {
  it('nome, multiplicador e contagem regressiva', () => {
    const html = renderToStaticMarkup(<XpEventBannerView event={ev()} now={at} />)
    expect(html).toContain('aria-label="Evento de XP ativo"')
    expect(html).toContain('Happy Hour')
    expect(html).toContain('2x XP')
    expect(html).toContain('termina em ')
    expect(html).toContain('01:05')
    expect(html).toContain('<svg')
  })

  it('feriado com o nome do dia e 3x', () => {
    const html = renderToStaticMarkup(
      <XpEventBannerView event={ev({ kind: 'feriado', percent: 300, holiday: 'Natal' })} now={at} />
    )
    expect(html).toContain('Feriado Especial: Natal')
    expect(html).toContain('3x XP')
  })

  it.each(['weekend', 'madrugada', 'surpresa', 'maratona'] as const)('%s tem ícone', (kind) => {
    expect(renderToStaticMarkup(<XpEventBannerView event={ev({ kind })} now={at} />)).toContain(
      '<svg'
    )
  })
})
