import type { Message } from '../../chat/api/messages'
import { everyonePingsMe, rolePingsMe, textMentionsUser } from '../../chat/lib/mentions'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'

export type NotificationLevel = 'all' | 'mentions' | 'nothing'

/** Preferência de mute de um servidor ou canal (espelha o backend). */
export interface NotifySettings {
  muted: boolean
  /** ISO. Nulo com muted = até reativar. */
  muted_until: string | null
  level: NotificationLevel
  suppress_everyone: boolean
  /** Ignorar menções de cargo (só por servidor). */
  suppress_roles?: boolean
}

export const DEFAULT_NOTIFY_SETTINGS: NotifySettings = {
  muted: false,
  muted_until: null,
  level: 'all',
  suppress_everyone: false,
  suppress_roles: false
}

/** Durações do menu "Silenciar" (null = até eu reativar). */
export const MUTE_DURATIONS: { label: string; ms: number | null }[] = [
  { label: 'Por 15 minutos', ms: 15 * 60_000 },
  { label: 'Por 1 hora', ms: 60 * 60_000 },
  { label: 'Por 8 horas', ms: 8 * 60 * 60_000 },
  { label: 'Por 24 horas', ms: 24 * 60 * 60_000 },
  { label: 'Até eu reativar', ms: null }
]

export type NotifyTarget = 'server' | 'channel' | 'topic'

/** Os textos do modal de notificações que mudam com o alvo. */
export const NOTIFY_COPY: Record<NotifyTarget, { mute: string; inherits: string | null }> = {
  server: { mute: 'Silenciar servidor', inherits: null },
  channel: { mute: 'Silenciar canal', inherits: '"Todas as mensagens" usa a opção do servidor.' },
  topic: { mute: 'Silenciar tópico', inherits: '"Todas as mensagens" usa a opção do canal e, depois, a do servidor.' }
}

/** ISO do fim de um mute de `ms` a partir de agora (null = até reativar). */
export function muteUntil(ms: number | null, now: number = Date.now()): string | null {
  return ms === null ? null : new Date(now + ms).toISOString()
}

/** Silenciado agora? Prazo vencido conta como reativado, sem precisar de job. */
export function isMutedNow(s: NotifySettings | undefined, now: number): boolean {
  if (!s?.muted) return false
  if (!s.muted_until) return true
  return Date.parse(s.muted_until) > now
}

/** Tem nível próprio ou ignora algum tipo de menção (fora o silenciar). */
export function isCustom(s: NotifySettings): boolean {
  return s.level !== 'all' || s.suppress_everyone || Boolean(s.suppress_roles)
}

/** O mute (ou o nível) está valendo? Usado para esmaecer e listar. */
export function isActive(s: NotifySettings | undefined, now: number): boolean {
  if (!s) return false
  return isMutedNow(s, now) || isCustom(s)
}

const LEVEL_SUMMARY: Partial<Record<NotificationLevel, string>> = {
  mentions: 'Só @menções',
  nothing: 'Nada'
}

/** Resumo de uma preferência em Configurações → Notificações ("Silenciado · Só @menções"). */
export function settingsSummary(s: NotifySettings, now: number): string {
  const parts = [
    isMutedNow(s, now) && 'Silenciado',
    LEVEL_SUMMARY[s.level],
    s.suppress_everyone && 'Ignora @all e @here',
    s.suppress_roles && 'Ignora menções de cargo'
  ]
  return parts.filter(Boolean).join(' · ')
}

export interface ResolvedScope {
  muted: boolean
  level: NotificationLevel
  suppressEveryone: boolean
  suppressRoles: boolean
}

/**
 * Junta servidor e canal. Silenciar vale se um deles está silenciado. O nível
 * do canal manda quando não é "all"; "all" no canal herda o do servidor. Num
 * tópico, `channel` é o dele e `parent` o do canal pai: tópico, canal, servidor.
 */
export function resolveScope(
  server: NotifySettings | undefined,
  channel: NotifySettings | undefined,
  now: number,
  parent?: NotifySettings
): ResolvedScope {
  const scopes = [channel, parent, server]
  return {
    muted: scopes.some((s) => isMutedNow(s, now)),
    level: scopes.find((s) => s && s.level !== 'all')?.level ?? 'all',
    suppressEveryone: server?.suppress_everyone ?? false,
    suppressRoles: server?.suppress_roles ?? false
  }
}

export interface MentionKind {
  /** @nick ou resposta a uma mensagem sua. */
  direct: boolean
  /** Um cargo que eu tenho foi pingado (mention_roles). */
  role: boolean
  /** @all/@here que vale para mim. */
  everyone: boolean
}

/**
 * Como a mensagem de canal me alcança (a lógica de mentionNotification, sem o
 * texto). `myRoleIds`: os meus cargos no servidor da mensagem.
 */
export function mentionKindOf(
  message: Message,
  me: { id: string; username: string; status?: ChosenStatus },
  myRoleIds: readonly string[] = []
): MentionKind {
  if (message.author_id === me.id) return { direct: false, role: false, everyone: false }
  return {
    direct:
      message.reply_to?.author_id === me.id || textMentionsUser(message, me.username),
    role: rolePingsMe(message.mention_roles, myRoleIds),
    everyone: everyonePingsMe(message.mention_everyone, me.status)
  }
}

export interface MuteDecision {
  /** Aviso do Windows, som e selo da barra de tarefas. */
  notify: boolean
  /** Soma na contagem de não lidas do canal/servidor. */
  unread: boolean
  /** Soma na contagem de menções (selo vermelho). */
  mention: boolean
}

/**
 * O que uma mensagem de canal gera, dada a preferência. Silenciar apaga o
 * aviso e a bolinha de não lida, mas a menção ainda aparece como selo. "Nada"
 * não deixa nem isso. `follows`: participa do tópico da mensagem, então ela
 * avisa mesmo sem menção (como numa conversa), se o nível é "todas".
 */
export function muteDecision(
  scope: ResolvedScope,
  kind: MentionKind,
  follows = false
): MuteDecision {
  const mention =
    kind.direct ||
    (kind.role && !scope.suppressRoles) ||
    (kind.everyone && !scope.suppressEveryone)
  if (scope.level === 'nothing') return { notify: false, unread: false, mention: false }
  if (scope.muted) return { notify: false, unread: false, mention }
  if (scope.level === 'mentions') return { notify: mention, unread: false, mention }
  return { notify: mention || follows, unread: true, mention }
}
