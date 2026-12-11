import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const live = vi.hoisted(() => ({
  game: null as { name: string; startedAt: number } | null,
  track: null as Record<string, unknown> | null
}))
vi.mock('../store/presenceActivityStore', () => ({
  usePresenceActivityStore: (pick: (s: { detected: unknown }) => unknown) =>
    pick({ detected: live.game })
}))
vi.mock('../store/listeningStore', () => ({
  useListeningStore: (pick: (s: { detected: unknown }) => unknown) => pick({ detected: live.track })
}))
vi.mock('../../settings/store/settingsStore', () => ({ useSettingsStore: () => vi.fn() }))

import { ActivityQuickButton, QuickRow } from './ActivityQuickMenu'
import { useActivityPrefsStore } from '../store/activityPrefsStore'
import { DEFAULT_PREFS } from '../lib/activityPrefs'

const render = (): string => {
  Object.assign(useActivityPrefsStore.getInitialState(), useActivityPrefsStore.getState())
  return renderToStaticMarkup(<ActivityQuickButton />)
}

beforeEach(() => {
  live.game = null
  live.track = null
  useActivityPrefsStore.setState({ ...DEFAULT_PREFS })
})

describe('ActivityQuickButton', () => {
  it('sem nada detectado, nada na barra', () => {
    expect(render()).toBe('')
  })

  it('com um jogo rodando, o botão do atalho (fechado)', () => {
    live.game = { name: 'VALORANT', startedAt: Date.now() }
    const html = render()
    expect(html).toContain('aria-label="Sua atividade"')
    expect(html).toContain('aria-expanded="false"')
  })

  it('sem compartilhar, o botão fica apagado', () => {
    live.game = { name: 'VALORANT', startedAt: Date.now() }
    useActivityPrefsStore.setState({ sharing: false })
    expect(render()).toContain('opacity-50')
  })
})

describe('QuickRow', () => {
  it('à mostra: o detalhe e "Esconder"', () => {
    const html = renderToStaticMarkup(
      <QuickRow
        item={{
          key: 'jogo:VALORANT',
          kind: 'jogo',
          name: 'VALORANT',
          detail: 'há 23 min',
          hidden: false
        }}
      />
    )
    expect(html).toContain('há 23 min')
    expect(html).toContain('aria-label="Esconder VALORANT"')
    expect(html).not.toContain('opacity-60')
  })

  it('escondido: apagado e "Mostrar"', () => {
    const html = renderToStaticMarkup(
      <QuickRow
        item={{
          key: 'musica:Spotify',
          kind: 'musica',
          name: 'Spotify',
          detail: 'Escondido',
          hidden: true
        }}
      />
    )
    expect(html).toContain('aria-label="Mostrar Spotify"')
    expect(html).toContain('opacity-60')
  })
})
