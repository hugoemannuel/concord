import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'

const store = { target: null as string | null, close: () => {} }
vi.mock('../store/publishMatchStore', () => ({ usePublishMatchStore: (pick: (s: typeof store) => unknown) => pick(store) }))
const servers = [
  { id: 'toca', name: 'Toca' },
  { id: 'cla', name: 'Clã' }
]
vi.mock('../../servers/store/serverStore', () => ({ useServerStore: (pick: (s: { servers: typeof servers }) => unknown) => pick({ servers }) }))
vi.mock('./PublishModal', () => ({
  default: ({ servers: list }: { servers: { name: string }[] }) => <p>{list.map((s) => s.name).join(',')}</p>
}))

import PublishMatchHost from './PublishMatchHost'

describe('PublishMatchHost', () => {
  it('fechado não mostra nada; pelo menu, só o servidor clicado; pela Home, todos', () => {
    store.target = null
    expect(renderToStaticMarkup(<PublishMatchHost />)).toBe('')
    store.target = 'cla'
    expect(renderToStaticMarkup(<PublishMatchHost />)).toBe('<p>Clã</p>')
    store.target = 'all'
    expect(renderToStaticMarkup(<PublishMatchHost />)).toBe('<p>Toca,Clã</p>')
    store.target = 'sumiu'
    expect(renderToStaticMarkup(<PublishMatchHost />)).toBe('')
  })
})
