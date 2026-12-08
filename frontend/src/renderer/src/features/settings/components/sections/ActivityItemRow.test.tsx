import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ActivityItemRow } from './ActivityItemRow'
import type { ActivityRow } from '../../../activity/lib/activitySettingsView'

const spotify: ActivityRow = {
  key: 'musica:Spotify',
  kind: 'musica',
  name: 'Spotify',
  live: true,
  status: 'Tocando agora',
  item: {
    kind: 'musica',
    name: 'Spotify',
    lastSeen: 0,
    on: true,
    showTime: true,
    showDetails: false
  }
}

describe('ActivityItemRow', () => {
  it('fechado: nome, tipo, status e o interruptor', () => {
    const html = renderToStaticMarkup(
      <ActivityItemRow row={spotify} open={false} onToggleOpen={() => {}} />
    )
    expect(html).toContain('Spotify')
    expect(html).toContain('Música')
    expect(html).toContain('Tocando agora')
    expect(html).toContain('aria-checked="true"')
    expect(html).not.toContain('O que mostrar')
  })

  it('aberto (música): modo discreto marcado e a barra de tempo', () => {
    const html = renderToStaticMarkup(
      <ActivityItemRow row={spotify} open onToggleOpen={() => {}} />
    )
    expect(html).toContain('O que mostrar')
    expect(html).toContain('Só “Ouvindo Spotify”')
    expect(html).toContain('Mostrar a barra de tempo da música')
  })

  it('aberto (jogo): só o tempo', () => {
    const game: ActivityRow = {
      ...spotify,
      key: 'jogo:VALORANT',
      kind: 'jogo',
      name: 'VALORANT',
      item: { ...spotify.item, kind: 'jogo', name: 'VALORANT' }
    }
    const html = renderToStaticMarkup(<ActivityItemRow row={game} open onToggleOpen={() => {}} />)
    expect(html).not.toContain('O que mostrar')
    expect(html).toContain('Mostrar há quanto tempo estou jogando')
  })
})
