import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const state = vi.hoisted(() => ({
  activity: null as Record<string, unknown> | null,
  listening: null as Record<string, unknown> | null,
  now: 0
}))
vi.mock('../../call/store/callStore', () => ({ useCallStore: () => null }))
vi.mock('../store/presenceActivityStore', () => ({ useActivity: () => state.activity }))
vi.mock('../store/listeningStore', () => ({ useListening: () => state.listening }))
vi.mock('../../../shared/hooks/useNow', () => ({ useNow: () => state.now }))

import { ProfileActivities } from './ProfileActivities'

const render = (): string => renderToStaticMarkup(<ProfileActivities userId="u1" />)

beforeEach(() => {
  state.activity = null
  state.listening = null
  state.now = 0
})

describe('ProfileActivities', () => {
  it('sem jogo nem música, nada', () => {
    expect(render()).toBe('')
  })

  it('"Ouvindo Spotify" com música, artista, álbum e "1:23 ━━━── 3:45"', () => {
    state.listening = {
      app: 'Spotify',
      title: 'Águas de Março',
      artist: 'Elis Regina',
      album: 'Elis & Tom',
      started_at: 1000,
      duration_ms: 225_000
    }
    state.now = 1000 + 83_000
    const html = render()
    expect(html).toContain('Ouvindo Spotify')
    expect(html).toContain('Águas de Março')
    expect(html).toContain('Elis Regina')
    expect(html).toContain('Elis &amp; Tom')
    expect(html).toContain('<span>1:23</span>')
    expect(html).toContain('<span>3:45</span>')
    expect(html).toContain('role="progressbar"')
    expect(html).toContain('aria-valuenow="37"')
    expect(html).toContain('aria-valuetext="1:23 de 3:45"')
  })

  it('o menu "Ouvir também" começa fechado; clicar na música é que abre', () => {
    state.listening = { app: 'Spotify', title: 'Águas de Março', started_at: 1000 }
    const html = render()
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Ouvir no')
  })

  it('sem duração, só o tempo decorrido; jogo e música juntos', () => {
    state.activity = { name: 'VALORANT', kind: 'game', started_at: 0 }
    state.listening = { app: 'Rádio', title: 'Ao vivo', started_at: 0 }
    state.now = 61_000
    const html = render()
    expect(html).toContain('Jogando agora')
    expect(html).toContain('Ouvindo Rádio')
    expect(html).toContain('>1:01</p>')
    expect(html).not.toContain('progressbar')
    expect(html.indexOf('Jogando agora')).toBeLessThan(html.indexOf('Ouvindo Rádio'))
  })

  it('mostra "Usando agora" para aplicativo desktop', () => {
    state.activity = { name: 'Visual Studio Code', kind: 'app', started_at: 0 }
    const html = render()
    expect(html).toContain('Usando agora')
    expect(html).toContain('Visual Studio Code')
    expect(html).not.toContain('Jogando agora')
  })
})

describe('ProfileActivities: o que a pessoa escolheu esconder', () => {
  it('modo discreto: só "Ouvindo Spotify", sem faixa nem "Ouvir também"', () => {
    state.listening = { app: 'Spotify', title: '', details_hidden: true, started_at: 0 }
    const html = render()
    expect(html).toContain('Ouvindo Spotify')
    expect(html).not.toContain('aria-expanded')
  })

  it('sem o tempo: nem barra da música nem "há X min" do jogo', () => {
    state.listening = {
      app: 'Spotify',
      title: 'x',
      started_at: 0,
      duration_ms: 1000,
      hide_time: true
    }
    state.activity = { name: 'VALORANT', kind: 'game', started_at: 0, hide_time: true }
    const html = render()
    expect(html).not.toContain('role="progressbar"')
    expect(html).not.toContain('há ')
  })
})
