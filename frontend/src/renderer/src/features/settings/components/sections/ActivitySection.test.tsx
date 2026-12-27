import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const live = vi.hoisted(() => ({
  game: null as { name: string; startedAt: number } | null,
  track: null as Record<string, unknown> | null,
  now: 0
}))
vi.mock('../../../activity/store/presenceActivityStore', () => ({
  usePresenceActivityStore: (pick: (s: { detected: unknown }) => unknown) =>
    pick({ detected: live.game })
}))
vi.mock('../../../activity/store/listeningStore', () => ({
  useListeningStore: (pick: (s: { detected: unknown }) => unknown) => pick({ detected: live.track })
}))
vi.mock('../../../auth/store/authStore', () => ({
  useAuthStore: (pick: (s: unknown) => unknown) =>
    pick({ user: { id: 'u1', username: 'ana', display_name: 'ana' } })
}))
vi.mock('../../../../shared/hooks/useNow', () => ({ useNow: () => live.now }))
vi.mock('../../../call/store/callStore', () => ({ useCallStore: () => null }))

import { ActivitySection } from './ActivitySection'
import { useActivityPrefsStore } from '../../../activity/store/activityPrefsStore'
import { DEFAULT_PREFS, itemKey, noteSeen } from '../../../activity/lib/activityPrefs'

const DAY = 86_400_000

beforeEach(() => {
  live.now = 10 * DAY
  live.game = { name: 'VALORANT', startedAt: live.now - 60_000 }
  live.track = null
  let prefs = noteSeen(DEFAULT_PREFS, 'jogo', 'VALORANT', live.now)
  prefs = noteSeen(prefs, 'jogo', 'Counter-Strike 2', live.now - 3 * DAY)
  useActivityPrefsStore.setState({ ...prefs, sharing: true, pausedUntil: null })
})

// No render do servidor o zustand lê o estado inicial: espelha o atual nele.
const render = (): string => {
  Object.assign(useActivityPrefsStore.getInitialState(), useActivityPrefsStore.getState())
  return renderToStaticMarkup(<ActivitySection />)
}

describe('ActivitySection', () => {
  it('lista o que já foi visto, com o interruptor de cada um e a prévia', () => {
    const html = render()
    expect(html).toContain('Compartilhar minha atividade')
    expect(html).toContain('Detectados neste computador')
    expect(html).toContain('aria-label="Mostrar VALORANT"')
    expect(html).toContain('Jogando agora')
    expect(html).toContain('Visto há 3 dias')
    expect(html).toContain('Como os outros te veem')
    expect(html).toContain('Pausar por 1 hora')
  })

  it('jogo escondido: aviso na linha e nada na prévia', () => {
    useActivityPrefsStore.getState().setItem(itemKey('jogo', 'VALORANT'), { on: false })
    const html = render()
    expect(html).toContain('Escondido · jogando agora')
    expect(html).toContain('Nada aparece agora: para os outros você está só online.')
  })

  it('pausado: diz até quando e oferece retomar', () => {
    useActivityPrefsStore.setState({ pausedUntil: live.now + 60_000 })
    const html = render()
    expect(html).toContain('Pausado até')
    expect(html).toContain('Retomar agora')
    expect(html).not.toContain('Pausar por 1 hora')
  })

  it('desligado: avisa que ninguém vê', () => {
    useActivityPrefsStore.setState({ sharing: false })
    expect(render()).toContain('Desligado: ninguém vê o que você está jogando, usando ou ouvindo.')
  })

  it('mostra filtro Apps e rótulo de aplicativo desktop em execução', () => {
    live.game = { name: 'Visual Studio Code', kind: 'app', startedAt: live.now - 60_000 } as {
      name: string
      kind: 'app'
      startedAt: number
    }
    const prefs = noteSeen(DEFAULT_PREFS, 'app', 'Visual Studio Code', live.now)
    useActivityPrefsStore.setState({ ...prefs, sharing: true, pausedUntil: null })
    const html = render()
    expect(html).toContain('>Apps<')
    expect(html).toContain('Visual Studio Code')
    expect(html).toContain('Usando agora')
  })
})
