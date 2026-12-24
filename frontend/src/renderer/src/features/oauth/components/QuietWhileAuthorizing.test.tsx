import { beforeEach, describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const { place } = vi.hoisted(() => ({ place: { path: '/' } }))
vi.mock('../../../app/router', () => ({
  router: {
    get state() {
      return { location: { pathname: place.path } }
    },
    subscribe: () => () => undefined
  }
}))

import QuietWhileAuthorizing from './QuietWhileAuthorizing'

const html = (): string =>
  renderToStaticMarkup(<QuietWhileAuthorizing>anúncio</QuietWhileAuthorizing>)

describe('QuietWhileAuthorizing', () => {
  beforeEach(() => {
    place.path = '/'
  })

  it('segura os anúncios na página de autorizar', () => {
    place.path = '/autorizar'
    expect(html()).toBe('')
  })

  it('mostra os anúncios no resto do app', () => {
    place.path = '/friends'
    expect(html()).toBe('anúncio')
  })
})
