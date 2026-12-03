import { describe, expect, it, vi } from 'vitest'

// O hook de verdade lê a call e o login: aqui, o painel aberto sem palpite.
vi.mock('../hooks/usePalpitePanel', () => ({
  usePalpitePanel: () => ({
    open: true,
    palpite: null,
    points: null,
    myId: 'eu',
    busy: false,
    error: null,
    lolAvailable: false,
    canModerate: false,
    hide: () => {},
    submit: async () => true,
    actions: { onStake: () => {}, onLock: () => {}, onResolve: () => {}, onCancel: () => {} }
  })
}))

import { renderToStaticMarkup } from 'react-dom/server'
import PalpitePanel from './PalpitePanel'

const sharer = { id: 'mugis', username: 'mugis', display_name: 'Mugis' }

/** As classes do painel (a região com o título "Palpite"). */
function panelClasses(): string[] {
  const html = renderToStaticMarkup(<PalpitePanel sharer={sharer} />)
  const region = html.match(/<div[^>]*role="region"[^>]*>/)?.[0] ?? ''
  return region.match(/class="([^"]*)"/)?.[1].split(' ') ?? []
}

describe('PalpitePanel: lugar ao lado da live', () => {
  it('do md em diante começa abaixo do selo do tempo da call (top-3, até ~40 px) e não fica sob ele', () => {
    // O palco tem 24 px de respiro (p-6); o selo vai até ~40 px do topo: 24 + 24 = 48.
    expect(panelClasses()).toContain('md:mt-6')
  })

  it('no celular (folha de baixo) a margem não entra', () => {
    expect(panelClasses().filter((c) => /^mt-/.test(c))).toEqual([])
  })
})
