import { createActivityPublisher } from './activityPublisher'
import { gamePayload, musicPayload, type PhoneActivityPrefs, type PhoneItemKind } from './phoneActivityPrefs'
import { currentGame, foldGames, GAME_LOOKBACK_MS, PHONE_GAMES, type GameEvent, type GameSessions, type PhoneGame } from './phoneGames'
import { PHONE_PLAYERS, playingTrack, trackChanged, type PhoneTrack, type PlayerState } from './phoneMusic'

// A atividade deste celular (ADR 0164): lê o jogo e a música só com o convite respondido, o interruptor ligado, o acesso do Android dado e
// o app vivo (aberto ou em chamada), e manda ao servidor. O Android entra por uma porta, para testar sem ele.

export interface PhoneAccess {
  games: boolean
  music: boolean
}

/** O módulo nativo (mobile/modules/phone-activity). */
export interface PhoneActivityPort {
  access: () => PhoneAccess
  gameEvents: (since: number, known: string[]) => Promise<GameEvent[]>
  nowPlaying: (players: string[]) => Promise<PlayerState[]>
  /** Avisa quando a música muda. Devolve o "desligar". */
  watchMusic: (players: string[], onChange: () => void) => () => void
}

export interface PhoneActivityDeps {
  port: PhoneActivityPort
  prefs: () => PhoneActivityPrefs
  noteItem: (kind: PhoneItemKind, name: string) => void
  send: (type: string, payload: Record<string, unknown>) => void
}

/** De quanto em quanto tempo olhar o jogo, como no desktop. */
export const GAME_POLL_MS = 15_000
/** O Android pode registrar um evento com um pouco de atraso: cada leitura volta este tanto. */
const GAME_OVERLAP_MS = 5_000
/** Pausada por este tempo, a música some. */
export const MUSIC_IDLE_MS = 10_000

const games = Object.keys(PHONE_GAMES)
const players = Object.keys(PHONE_PLAYERS)

interface Watch {
  /** Liga ou desliga a leitura; já no estado pedido, não faz nada. */
  run: (on: boolean) => void
  /** Manda de novo o que vale agora (mudou uma escolha ou a conexão reabriu). */
  publish: () => void
}

/** Liga e desliga, sem deixar uma leitura que ficou no meio do caminho valer depois de desligada. */
function createWatch(start: (alive: () => boolean) => () => void, publisher: { publish: () => void; clear: () => void }): Watch {
  let stop: (() => void) | null = null
  return {
    run: (on) => {
      if (on === (stop !== null)) return
      if (!on) {
        stop?.()
        stop = null
        publisher.clear()
        return
      }
      let alive = true
      const end = start(() => alive)
      stop = () => {
        alive = false
        end()
      }
    },
    publish: () => {
      if (stop) publisher.publish()
    }
  }
}

function createGameWatch({ port, prefs, noteItem, send }: PhoneActivityDeps): Watch {
  let game: PhoneGame | null = null
  const publisher = createActivityPublisher({ kind: 'game', build: () => gamePayload(game, prefs()), send })

  function show(next: PhoneGame | null): void {
    if (next?.name === game?.name && next?.startedAt === game?.startedAt) return
    if (next && next.name !== game?.name) noteItem('jogo', next.name)
    game = next
    publisher.publish()
  }

  return createWatch((alive) => {
    let sessions: GameSessions = {}
    let since = Date.now() - GAME_LOOKBACK_MS
    const read = async (): Promise<void> => {
      const now = Date.now()
      const events = await port.gameEvents(since, games).catch(() => null)
      if (!events || !alive()) return
      since = now - GAME_OVERLAP_MS
      sessions = foldGames(sessions, events)
      show(currentGame(sessions, now))
    }
    void read()
    const timer = setInterval(() => void read(), GAME_POLL_MS)
    return () => {
      clearInterval(timer)
      game = null
    }
  }, publisher)
}

function createMusicWatch({ port, prefs, noteItem, send }: PhoneActivityDeps): Watch {
  let track: PhoneTrack | null = null
  const publisher = createActivityPublisher({ kind: 'listening', build: () => musicPayload(track, prefs(), Date.now()), send })

  function show(next: PhoneTrack): void {
    if (!trackChanged(track, next)) return
    if (next.app !== track?.app) noteItem('musica', next.app)
    track = next
    publisher.publish()
  }

  return createWatch((alive) => {
    let idle: ReturnType<typeof setTimeout> | null = null
    const keep = (): void => {
      if (idle) clearTimeout(idle)
      idle = null
    }
    const drop = (): void => {
      idle = null
      track = null
      publisher.publish()
    }
    const read = async (): Promise<void> => {
      const states = await port.nowPlaying(players).catch(() => null)
      if (!states || !alive()) return
      const playing = playingTrack(states, Date.now())
      if (playing) {
        keep()
        show(playing)
      } else if (track && !idle) idle = setTimeout(drop, MUSIC_IDLE_MS)
    }
    const off = port.watchMusic(players, () => void read())
    void read()
    return () => {
      off()
      keep()
      track = null
    }
  }, publisher)
}

export interface PhoneActivity {
  /** Confere tudo de novo: as escolhas, o acesso do Android e se o app está vivo (aberto ou em chamada). */
  sync: (alive: boolean) => void
  /** A conexão abriu: o servidor pode ter esquecido o que este celular mostrava. */
  reopened: () => void
  stop: () => void
}

export function createPhoneActivity(deps: PhoneActivityDeps): PhoneActivity {
  const game = createGameWatch(deps)
  const music = createMusicWatch(deps)
  const publish = (): void => {
    game.publish()
    music.publish()
  }
  const run = (on: PhoneAccess): void => {
    game.run(on.games)
    music.run(on.music)
  }
  return {
    sync: (alive) => {
      const prefs = deps.prefs()
      const access = alive && prefs.told && (prefs.games || prefs.music) ? deps.port.access() : { games: false, music: false }
      run({ games: prefs.games && access.games, music: prefs.music && access.music })
      publish()
    },
    reopened: publish,
    stop: () => run({ games: false, music: false })
  }
}
