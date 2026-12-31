// O jogo na tela deste celular (ADR 0164), a partir das entradas e saídas que o Android conta. O módulo nativo só
// entrega jogos; aqui se decide qual deles vale agora e desde quando. Puro.

/** Uma tela de jogo que abriu ou saiu (mobile/modules/phone-activity). */
export interface GameEvent {
  /** O pacote do app ("com.dts.freefireth"). */
  app: string
  /** O nome dele no Android. */
  label: string
  /** Um jogo pode trocar de tela sem sair: conta uma a uma. */
  screen: string
  /** Unix em ms. */
  at: number
  open: boolean
}

export interface PhoneGame {
  name: string
  /** Unix em ms. */
  startedAt: number
}

/** Sair do jogo por até este tempo (responder uma mensagem, voltar) não encerra a partida para quem vê. */
export const GAME_GRACE_MS = 60_000
/** Até onde olhar para trás quando a leitura começa, para achar o começo de um jogo já aberto. */
export const GAME_LOOKBACK_MS = 6 * 3_600_000
/** O mesmo limite do servidor (activity.go). */
const MAX_NAME = 64

/**
 * Jogos conhecidos pelo pacote, com o nome do catálogo do desktop (frontend/src/shared/gameCatalog.ts) quando é o
 * mesmo jogo. Os outros entram pela categoria "jogo" do Android, com o nome que o app tem no celular.
 */
export const PHONE_GAMES: Readonly<Record<string, string>> = {
  'com.dts.freefireth': 'Free Fire',
  'com.dts.freefiremax': 'Free Fire MAX',
  'com.mojang.minecraftpe': 'Minecraft',
  'com.roblox.client': 'Roblox',
  'com.epicgames.fortnite': 'Fortnite',
  'com.miHoYo.GenshinImpact': 'Genshin Impact',
  'com.tencent.ig': 'PUBG MOBILE',
  'com.riotgames.league.wildrift': 'League of Legends: Wild Rift',
  'com.riotgames.league.teamfighttactics': 'Teamfight Tactics',
  'com.activision.callofduty.shooter': 'Call of Duty: Mobile',
  'com.mobile.legends': 'Mobile Legends: Bang Bang',
  'com.supercell.brawlstars': 'Brawl Stars',
  'com.supercell.clashroyale': 'Clash Royale',
  'com.supercell.clashofclans': 'Clash of Clans',
  'com.innersloth.spacemafia': 'Among Us',
  'com.Psyonix.RL2D': 'Rocket League Sideswipe'
}

interface GameSession {
  name: string
  startedAt: number
  /** Quando saiu da tela; null = está nela. */
  leftAt: number | null
  screens: ReadonlySet<string>
}

export type GameSessions = Readonly<Record<string, GameSession>>

/** Uma linha só, cortada no limite do servidor sem partir emoji. */
export function oneLine(value: string, max: number): string {
  return Array.from(value.replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim()
}

function opened(session: GameSession | undefined, event: GameEvent, name: string): GameSession {
  const again = session && (session.leftAt === null || event.at - session.leftAt <= GAME_GRACE_MS)
  return { name, startedAt: again ? session.startedAt : event.at, leftAt: null, screens: new Set(again ? [...session.screens, event.screen] : [event.screen]) }
}

function closed(session: GameSession, event: GameEvent): GameSession {
  if (!session.screens.has(event.screen)) return session
  const screens = new Set([...session.screens].filter((s) => s !== event.screen))
  return { ...session, screens, leftAt: screens.size === 0 ? event.at : null }
}

/** Junta os eventos novos ao que já se sabia. Repetir um evento já visto não muda nada. */
export function foldGames(sessions: GameSessions, events: readonly GameEvent[]): GameSessions {
  const next: Record<string, GameSession> = { ...sessions }
  for (const event of events) {
    const name = PHONE_GAMES[event.app] ?? oneLine(event.label, MAX_NAME)
    if (!name) continue
    const session = next[event.app]
    if (event.open) next[event.app] = opened(session, event, name)
    else if (session) next[event.app] = closed(session, event)
  }
  return next
}

/** O jogo que vale agora: o que está na tela; sem nenhum, o que saiu há pouco. O mais recente ganha. */
export function currentGame(sessions: GameSessions, now: number): PhoneGame | null {
  const alive = Object.values(sessions).filter((s) => s.leftAt === null || now - s.leftAt <= GAME_GRACE_MS)
  const lastSeen = (s: GameSession): number => s.leftAt ?? Infinity
  alive.sort((a, b) => (lastSeen(a) === lastSeen(b) ? b.startedAt - a.startedAt : lastSeen(b) - lastSeen(a)))
  return alive[0] ? { name: alive[0].name, startedAt: alive[0].startedAt } : null
}
