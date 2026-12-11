import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import BadgeIcon from './BadgeIcon'

describe('BadgeIcon (medalha do Coração da Salinha)', () => {
  it('com a posição, mostra a medalha com o número', () => {
    const html = renderToStaticMarkup(<BadgeIcon category="coracao" tier={1} size={64} rarity="mitico" value={3} />)
    expect(html).toContain('data-medal="3"')
    expect(html).toContain('>3</span>')
  })
  it('sem a posição, só a arte', () => {
    const html = renderToStaticMarkup(<BadgeIcon category="coracao" tier={1} size={64} rarity="mitico" />)
    expect(html).not.toContain('data-medal')
  })
})
