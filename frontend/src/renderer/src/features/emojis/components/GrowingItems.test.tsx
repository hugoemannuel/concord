import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import GrowingItems, { GROW_PAGE } from './GrowingItems'

const items = (n: number): { id: string }[] => Array.from({ length: n }, (_, i) => ({ id: `e${i}` }))

const render = (n: number): string =>
  renderToStaticMarkup(
    <GrowingItems items={items(n)} heightOf={(count) => count * 10}>
      {(item) => <b>{item.id}</b>}
    </GrowingItems>
  )

describe('GrowingItems', () => {
  it('servidor com 250 emojis: monta só a primeira página e reserva o lugar do resto', () => {
    const html = render(250)
    expect(html.match(/<b>/g)).toHaveLength(GROW_PAGE)
    expect(html).toContain(`height:${(250 - GROW_PAGE) * 10}px`)
  })

  it('o que cabe na página monta inteiro, sem marcador', () => {
    const html = render(GROW_PAGE)
    expect(html.match(/<b>/g)).toHaveLength(GROW_PAGE)
    expect(html).not.toContain('height:')
  })
})
