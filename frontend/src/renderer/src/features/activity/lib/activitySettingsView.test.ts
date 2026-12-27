import { describe, expect, it } from 'vitest'
import { DEFAULT_PREFS, itemKey, noteSeen, type ActivityPrefs } from './activityPrefs'
import { activityRows, filterCounts, previewOf, quickItems } from './activitySettingsView'

const DAY = 86_400_000
const now = 100 * DAY
const game = { name: 'VALORANT', startedAt: now - 60_000 }
const track = {
  app: 'Spotify',
  title: 'Águas de Março',
  artist: 'Elis Regina',
  album: 'Elis & Tom',
  durationMs: 225_000,
  startedAt: now - 83_000
}

function seen(): ActivityPrefs {
  let p = noteSeen(DEFAULT_PREFS, 'jogo', 'Counter-Strike 2', now - 3 * DAY)
  p = noteSeen(p, 'jogo', 'VALORANT', now - DAY)
  p = noteSeen(p, 'musica', 'Spotify', now)
  return p
}

describe('activityRows', () => {
  it('o que está rodando primeiro, depois o visto mais recente', () => {
    const rows = activityRows(seen(), { game, track: null }, 'todos', '', now)
    expect(rows.map((r) => [r.name, r.status])).toEqual([
      ['VALORANT', 'Jogando agora'],
      ['Spotify', 'Visto hoje'],
      ['Counter-Strike 2', 'Visto há 3 dias']
    ])
    expect(rows[0].live).toBe(true)
  })

  it('escondido aparece com o aviso', () => {
    const p = seen()
    const key = itemKey('jogo', 'Counter-Strike 2')
    p.items[key] = { ...p.items[key], on: false }
    const row = activityRows(p, { game: null, track: null }, 'todos', '', now).find(
      (r) => r.key === key
    )
    expect(row?.status).toBe('Escondido · visto há 3 dias')
  })

  it('filtra por tipo e pelo nome (sem diferenciar maiúsculas)', () => {
    expect(
      activityRows(seen(), { game: null, track }, 'musica', '', now).map((r) => r.name)
    ).toEqual(['Spotify'])
    expect(activityRows(seen(), { game: null, track: null }, 'todos', 'coun', now)).toHaveLength(1)
  })

  it('conta por tipo', () => {
    const withApp = noteSeen(seen(), 'app', 'Visual Studio Code', now)
    expect(filterCounts(seen())).toEqual({ todos: 3, jogo: 2, app: 0, musica: 1 })
    expect(filterCounts(withApp)).toEqual({ todos: 4, jogo: 2, app: 1, musica: 1 })
  })

  it('mostra "Usando agora" para app desktop em execução', () => {
    const p = noteSeen(seen(), 'app', 'Antigravity', now)
    const app = { name: 'Antigravity', kind: 'app' as const, startedAt: now - 60_000 }
    const rows = activityRows(p, { game: app, track: null }, 'app', '', now)
    expect(rows.map((r) => [r.name, r.status, r.live])).toEqual([
      ['Antigravity', 'Usando agora', true]
    ])
  })
})

describe('previewOf', () => {
  it('mostra o que seria enviado', () => {
    const preview = previewOf(seen(), { game, track }, now)
    expect(preview.game).toMatchObject({ name: 'VALORANT', started_at: now - 60_000 })
    expect(preview.listening).toMatchObject({
      app: 'Spotify',
      title: 'Águas de Março',
      started_at: now - 83_000
    })
  })

  it('modo discreto, escondido e pausa', () => {
    const p = seen()
    const music = itemKey('musica', 'Spotify')
    const valorant = itemKey('jogo', 'VALORANT')
    p.items[music] = { ...p.items[music], showDetails: false }
    p.items[valorant] = { ...p.items[valorant], on: false }
    const preview = previewOf(p, { game, track }, now)
    expect(preview.game).toBeNull()
    expect(preview.listening).toMatchObject({ app: 'Spotify', details_hidden: true })
    expect(previewOf({ ...p, pausedUntil: now + 1 }, { game, track }, now)).toEqual({
      game: null,
      listening: null
    })
  })
})

describe('quickItems', () => {
  it('o que roda agora, com o detalhe ou o aviso de escondido', () => {
    const p = seen()
    const key = itemKey('musica', 'Spotify')
    p.items[key] = { ...p.items[key], on: false }
    expect(quickItems(p, { game, track }, now)).toEqual([
      {
        key: itemKey('jogo', 'VALORANT'),
        kind: 'jogo',
        name: 'VALORANT',
        detail: 'há 1 min',
        hidden: false
      },
      { key, kind: 'musica', name: 'Spotify', detail: 'Escondido', hidden: true }
    ])
    expect(quickItems(p, { game: null, track: null }, now)).toEqual([])
    const app = { name: 'Claude', kind: 'app' as const, startedAt: now - 120_000 }
    expect(quickItems(p, { game: app, track: null }, now)).toEqual([
      {
        key: itemKey('app', 'Claude'),
        kind: 'app',
        name: 'Claude',
        detail: 'há 2 min',
        hidden: false
      }
    ])
  })
})
