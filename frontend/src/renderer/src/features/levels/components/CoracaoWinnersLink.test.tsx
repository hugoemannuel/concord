import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { CoracaoWinnersLinkView } from './CoracaoWinnersLink'

const noop = (): void => {}

describe('CoracaoWinnersLink', () => {
  it('na Coração da Salinha mostra "Ver os 10"', () => {
    expect(renderToStaticMarkup(<CoracaoWinnersLinkView category="coracao" onOpen={noop} />)).toContain('Ver os 10')
  })

  it('nas outras badges não mostra nada', () => {
    expect(renderToStaticMarkup(<CoracaoWinnersLinkView category="top10" onOpen={noop} />)).toBe('')
  })
})
