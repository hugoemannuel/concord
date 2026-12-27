import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PREFS,
  gamePayloadFor,
  isSharing,
  itemKey,
  legacyPrefs,
  listeningPayloadFor,
  noteSeen,
  seenLabel,
  shownItem,
  type ActivityPrefs
} from './activityPrefs'

const DAY = 86_400_000
const game = { name: 'VALORANT', startedAt: 1000 }
const steamGame = { name: 'Hades', startedAt: 1000, appId: 1145360, iconHash: 'a'.repeat(40) }
const track = {
  app: 'Spotify',
  title: 'Águas de Março',
  artist: 'Elis Regina',
  album: 'Elis & Tom',
  durationMs: 225_000,
  startedAt: 1000
}

function prefsWith(patch: Partial<ActivityPrefs>): ActivityPrefs {
  return { ...DEFAULT_PREFS, ...patch }
}

describe('noteSeen', () => {
  it('registra o item novo ligado, com o tempo e os detalhes à mostra', () => {
    const prefs = noteSeen(DEFAULT_PREFS, 'jogo', 'VALORANT', 5000)
    expect(prefs.items[itemKey('jogo', 'VALORANT')]).toEqual({
      kind: 'jogo',
      name: 'VALORANT',
      lastSeen: 5000,
      on: true,
      showTime: true,
      showDetails: true
    })
  })

  it('com "deixar escondido até eu ligar", o novo começa desligado', () => {
    const prefs = noteSeen(prefsWith({ newItemsShown: false }), 'musica', 'Spotify', 5000)
    expect(prefs.items[itemKey('musica', 'Spotify')].on).toBe(false)
  })

  it('quem desligou o tipo nas opções antigas continua sem mostrar', () => {
    const prefs = noteSeen(prefsWith({ legacyHidden: { jogo: true } }), 'jogo', 'VALORANT', 5000)
    expect(prefs.items[itemKey('jogo', 'VALORANT')].on).toBe(false)
  })

  it('item já visto só atualiza a última vez, sem mudar as escolhas', () => {
    const first = noteSeen(DEFAULT_PREFS, 'jogo', 'VALORANT', 5000)
    const key = itemKey('jogo', 'VALORANT')
    const hidden = {
      ...first,
      items: { ...first.items, [key]: { ...first.items[key], on: false } }
    }
    const again = noteSeen(hidden, 'jogo', 'VALORANT', 9000)
    expect(again.items[key]).toMatchObject({ on: false, lastSeen: 9000 })
  })
})

describe('isSharing', () => {
  it('desligado ou pausado não compartilha; a pausa vencida volta sozinha', () => {
    expect(isSharing(DEFAULT_PREFS, 1000)).toBe(true)
    expect(isSharing(prefsWith({ sharing: false }), 1000)).toBe(false)
    expect(isSharing(prefsWith({ pausedUntil: 2000 }), 1000)).toBe(false)
    expect(isSharing(prefsWith({ pausedUntil: 2000 }), 2000)).toBe(true)
  })
})

describe('shownItem', () => {
  it('item ainda não visto segue a regra de item novo', () => {
    expect(shownItem(DEFAULT_PREFS, 'jogo', 'VALORANT')?.on).toBe(true)
    expect(shownItem(prefsWith({ newItemsShown: false }), 'jogo', 'VALORANT')).toBeNull()
  })
})

describe('gamePayloadFor', () => {
  it('manda o jogo ligado, com o ícone da Steam', () => {
    expect(gamePayloadFor(steamGame, DEFAULT_PREFS, 5000)).toEqual({
      name: 'Hades',
      kind: 'game',
      started_at: 1000,
      app_id: 1145360,
      icon_hash: 'a'.repeat(40)
    })
  })

  it('nada com o jogo escondido, sem compartilhar ou pausado', () => {
    const hidden = noteSeen(prefsWith({ newItemsShown: false }), 'jogo', 'VALORANT', 1)
    expect(gamePayloadFor(game, hidden, 5000)).toBeNull()
    expect(gamePayloadFor(game, prefsWith({ sharing: false }), 5000)).toBeNull()
    expect(gamePayloadFor(game, prefsWith({ pausedUntil: 9000 }), 5000)).toBeNull()
    expect(gamePayloadFor(null, DEFAULT_PREFS, 5000)).toBeNull()
  })

  it('jogo da Steam fora da lista some com "Outros jogos da Steam" desligado', () => {
    expect(gamePayloadFor(steamGame, prefsWith({ steamOthers: false }), 5000)).toBeNull()
    expect(gamePayloadFor(game, prefsWith({ steamOthers: false }), 5000)).not.toBeNull()
  })

  it('sem o tempo, marca hide_time', () => {
    const seen = noteSeen(DEFAULT_PREFS, 'jogo', 'VALORANT', 1)
    const key = itemKey('jogo', 'VALORANT')
    const prefs = {
      ...seen,
      items: { ...seen.items, [key]: { ...seen.items[key], showTime: false } }
    }
    expect(gamePayloadFor(game, prefs, 5000)).toMatchObject({ hide_time: true })
  })

  it('manda aplicativo desktop com kind app e respeita a preferência por app', () => {
    const app = { name: 'Visual Studio Code', kind: 'app' as const, startedAt: 1000 }
    expect(gamePayloadFor(app, DEFAULT_PREFS, 5000)).toEqual({
      name: 'Visual Studio Code',
      kind: 'app',
      started_at: 1000
    })
    const hidden = noteSeen(prefsWith({ newItemsShown: false }), 'app', 'Visual Studio Code', 1)
    expect(gamePayloadFor(app, hidden, 5000)).toBeNull()
  })
})

describe('listeningPayloadFor', () => {
  it('manda a faixa inteira com tudo ligado', () => {
    expect(listeningPayloadFor(track, DEFAULT_PREFS, 61_000)).toEqual({
      kind: 'listening',
      app: 'Spotify',
      title: 'Águas de Março',
      artist: 'Elis Regina',
      album: 'Elis & Tom',
      position_ms: 60_000,
      duration_ms: 225_000
    })
  })

  it('modo discreto: só o app, sem a faixa', () => {
    const seen = noteSeen(DEFAULT_PREFS, 'musica', 'Spotify', 1)
    const key = itemKey('musica', 'Spotify')
    const prefs = {
      ...seen,
      items: { ...seen.items, [key]: { ...seen.items[key], showDetails: false, showTime: false } }
    }
    expect(listeningPayloadFor(track, prefs, 61_000)).toEqual({
      kind: 'listening',
      app: 'Spotify',
      details_hidden: true,
      hide_time: true,
      position_ms: 60_000,
      duration_ms: 225_000
    })
  })

  it('nada com o app escondido ou sem compartilhar', () => {
    expect(listeningPayloadFor(track, prefsWith({ sharing: false }), 5000)).toBeNull()
    expect(listeningPayloadFor(null, DEFAULT_PREFS, 5000)).toBeNull()
  })
})

describe('seenLabel', () => {
  it('diz quando o item foi visto', () => {
    const now = 100 * DAY
    expect(seenLabel(now - 1000, now)).toBe('Visto hoje')
    expect(seenLabel(now - DAY, now)).toBe('Visto ontem')
    expect(seenLabel(now - 3 * DAY, now)).toBe('Visto há 3 dias')
  })
})

describe('legacyPrefs', () => {
  it('leva as opções antigas para as novas', () => {
    expect(legacyPrefs(true, true)).toEqual({})
    expect(legacyPrefs(false, true)).toEqual({ legacyHidden: { jogo: true } })
    expect(legacyPrefs(true, false)).toEqual({ legacyHidden: { musica: true } })
    expect(legacyPrefs(false, false)).toEqual({ sharing: false })
  })
})
