import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { ChatXpPulseView } from './ChatXpPulse'

describe('ChatXpPulse', () => {
  it('não renderiza nada quando não há ganho na sala', () => {
    expect(renderToStaticMarkup(<ChatXpPulseView />)).toBe('')
  })

  it('mostra o valor ganho sem bloquear cliques nem roubar foco', () => {
    const html = renderToStaticMarkup(<ChatXpPulseView entry={{ id: 1, xp: 10 }} />)
    expect(html).toContain('+10 XP')
    expect(html).toContain('pointer-events-none')
    expect(html).toContain('aria-hidden="true"')
  })
})
