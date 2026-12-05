// O que os amigos estão jogando e ouvindo agora (paridade com frontend/.../activity/lib: presenceActivity e listeningActivity).

export interface GameActivity {
  name: string
  /** Unix em ms. */
  started_at: number
}

export interface ListeningActivity {
  app: string
  title: string
  artist?: string
  started_at: number
}

export interface UserActivity {
  game?: GameActivity
  listening?: ListeningActivity
}

type Raw = Record<string, unknown>
const isRecord = (v: unknown): v is Raw => typeof v === 'object' && v !== null
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : '')
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function sanitizeGame(raw: unknown): GameActivity | null {
  if (!isRecord(raw) || raw.kind !== 'game' || !finite(raw.started_at)) return null
  const name = text(raw.name)
  return name ? { name, started_at: raw.started_at } : null
}

export function sanitizeListening(raw: unknown): ListeningActivity | null {
  if (!isRecord(raw) || !finite(raw.started_at)) return null
  const app = text(raw.app)
  const title = text(raw.title)
  if (!app || !title) return null
  const artist = text(raw.artist)
  return artist ? { app, title, artist, started_at: raw.started_at } : { app, title, started_at: raw.started_at }
}

/** "há 5 min", "há 2 h", "há 1 d". */
export function activityElapsed(startedAt: number, now: number): string {
  const minutes = Math.max(0, Math.floor((now - startedAt) / 60_000))
  if (minutes < 1) return 'agora'
  if (minutes < 60) return `há ${minutes} min`
  const hours = Math.floor(minutes / 60)
  return hours < 24 ? `há ${hours} h` : `há ${Math.floor(hours / 24)} d`
}

export type ActiveRow<F> = { friend: F; kind: 'game'; game: GameActivity } | { friend: F; kind: 'listening'; listening: ListeningActivity }

/** "Atividade": quem joga (o mais recente primeiro) e depois quem só ouve música. */
export function activeFriends<F extends { id: string }>(friends: readonly F[], byUser: Readonly<Record<string, UserActivity>>): ActiveRow<F>[] {
  const playing: ActiveRow<F>[] = friends
    .filter((f) => byUser[f.id]?.game)
    .map((f) => ({ friend: f, kind: 'game' as const, game: byUser[f.id].game! }))
    .sort((a, b) => (b.kind === 'game' && a.kind === 'game' ? b.game.started_at - a.game.started_at : 0))
  const listening: ActiveRow<F>[] = friends
    .filter((f) => !byUser[f.id]?.game && byUser[f.id]?.listening)
    .map((f) => ({ friend: f, kind: 'listening' as const, listening: byUser[f.id].listening! }))
  return [...playing, ...listening]
}
