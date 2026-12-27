// O que os amigos estão jogando e ouvindo agora (paridade com frontend/.../activity/lib: presenceActivity e listeningActivity).

export interface GameActivity {
  name: string
  /** Ausente = 'game' (compatível com versões anteriores). */
  kind?: 'game' | 'app'
  /** Unix em ms. */
  started_at: number
  /** A pessoa escolheu não mostrar há quanto tempo joga ou usa. */
  hide_time?: true
}

export interface ListeningActivity {
  app: string
  title: string
  artist?: string
  album?: string
  started_at: number
  /** Ausente = duração desconhecida. */
  duration_ms?: number
  /** Modo discreto: só o app ("Ouvindo Spotify"); `title` vem vazio. */
  details_hidden?: true
  /** A pessoa escolheu não mostrar a barra de tempo. */
  hide_time?: true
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
  if (!isRecord(raw) || (raw.kind !== 'game' && raw.kind !== 'app') || !finite(raw.started_at)) return null
  const name = text(raw.name)
  if (!name) return null
  return {
    name,
    ...(raw.kind === 'app' ? { kind: 'app' as const } : {}),
    started_at: raw.started_at,
    ...(raw.hide_time === true ? { hide_time: true as const } : {})
  }
}

const hideTime = (raw: Raw): Partial<ListeningActivity> => (raw.hide_time === true ? { hide_time: true } : {})

/** Artista, álbum e duração: só os que vieram preenchidos. */
function trackDetails(raw: Raw): Partial<ListeningActivity> {
  const artist = text(raw.artist)
  const album = text(raw.album)
  const duration = finite(raw.duration_ms) && raw.duration_ms > 0 ? raw.duration_ms : 0
  return { ...(artist ? { artist } : {}), ...(album ? { album } : {}), ...(duration ? { duration_ms: duration } : {}) }
}

export function sanitizeListening(raw: unknown): ListeningActivity | null {
  if (!isRecord(raw) || !finite(raw.started_at)) return null
  const app = text(raw.app)
  if (app && raw.details_hidden === true) return { app, title: '', details_hidden: true, ...hideTime(raw), started_at: raw.started_at }
  const title = text(raw.title)
  if (!app || !title) return null
  return { app, title, ...trackDetails(raw), ...hideTime(raw), started_at: raw.started_at }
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

/** O que vai no cartão da Atividade: o destaque (jogo, app ou música), a linha de baixo e a leitura do leitor de tela. */
export function activityCardText<F>(row: ActiveRow<F>, now: number): { title: string; detail: string; spoken: string } {
  if (row.kind === 'game') {
    const { name, kind, started_at, hide_time } = row.game
    const verb = kind === 'app' ? 'usando' : 'jogando'
    if (hide_time) return { title: name, detail: kind === 'app' ? 'Usando' : 'Jogando', spoken: `${verb} ${name}` }
    const elapsed = activityElapsed(started_at, now)
    return { title: name, detail: elapsed, spoken: `${verb} ${name}, ${elapsed}` }
  }
  const { title, artist, app, details_hidden } = row.listening
  if (details_hidden) return { title: `Ouvindo ${app}`, detail: app, spoken: `ouvindo ${app}` }
  const song = artist ? `${title} — ${artist}` : title
  return { title: song, detail: `Ouvindo no ${app}`, spoken: `ouvindo ${song} no ${app}` }
}
