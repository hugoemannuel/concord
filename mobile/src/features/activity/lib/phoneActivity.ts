import { createActivityPublisher } from './activityPublisher'
import { gamePayload, type PhoneActivityPrefs } from './phoneActivityPrefs'
import { currentGame, foldGames, GAME_LOOKBACK_MS, PHONE_GAMES, type GameEvent, type GameSessions, type PhoneGame } from './phoneGames'

// A atividade deste celular (ADR 0164): lê o jogo só com o convite respondido, o interruptor ligado, o acesso do Android dado e
// o app vivo (aberto ou em chamada), e manda ao servidor. O Android entra por uma porta, para testar sem ele.

/** O módulo nativo (mobile/modules/phone-activity). */
export interface PhoneActivityPort {
  /** O "Acesso ao uso" está liberado nas configurações do Android. */
  allowed: () => boolean
  gameEvents: (since: number, known: string[]) => Promise<GameEvent[]>
}

export interface PhoneActivityDeps {
  port: PhoneActivityPort
  prefs: () => PhoneActivityPrefs
  noteItem: (name: string) => void
  send: (type: string, payload: Record<string, unknown>) => void
}

/** De quanto em quanto tempo olhar o jogo, como no desktop. */
export const GAME_POLL_MS = 15_000
/** O Android pode registrar um evento com um pouco de atraso: cada leitura volta este tanto. */
const GAME_OVERLAP_MS = 5_000

const known = Object.keys(PHONE_GAMES)

export interface PhoneActivity {
  /** Confere tudo de novo: as escolhas, o acesso do Android e se o app está vivo (aberto ou em chamada). */
  sync: (alive: boolean) => void
  /** A conexão abriu: o servidor pode ter esquecido o que este celular mostrava. */
  reopened: () => void
  stop: () => void
}

export function createPhoneActivity({ port, prefs, noteItem, send }: PhoneActivityDeps): PhoneActivity {
  let game: PhoneGame | null = null
  /** Desliga a leitura; null = não está lendo. */
  let end: (() => void) | null = null
  const publisher = createActivityPublisher({ build: () => gamePayload(game, prefs()), send })

  function show(next: PhoneGame | null): void {
    if (next?.name === game?.name && next?.startedAt === game?.startedAt) return
    if (next && next.name !== game?.name) noteItem(next.name)
    game = next
    publisher.publish()
  }

  function start(): () => void {
    /** Uma leitura que ficou no meio do caminho não vale depois de desligada. */
    let reading = true
    let sessions: GameSessions = {}
    let since = Date.now() - GAME_LOOKBACK_MS
    const read = async (): Promise<void> => {
      const now = Date.now()
      const events = await port.gameEvents(since, known).catch(() => null)
      if (!events || !reading) return
      since = now - GAME_OVERLAP_MS
      sessions = foldGames(sessions, events)
      show(currentGame(sessions, now))
    }
    void read()
    const timer = setInterval(() => void read(), GAME_POLL_MS)
    return () => {
      reading = false
      clearInterval(timer)
      game = null
    }
  }

  function stop(): void {
    if (!end) return
    end()
    end = null
    publisher.clear()
  }

  /** Manda de novo o que vale agora (mudou uma escolha ou a conexão reabriu). */
  function publish(): void {
    if (end) publisher.publish()
  }

  return {
    sync: (alive) => {
      const { told, games } = prefs()
      if (!(alive && told && games && port.allowed())) return stop()
      end ??= start()
      publish()
    },
    reopened: publish,
    stop
  }
}
