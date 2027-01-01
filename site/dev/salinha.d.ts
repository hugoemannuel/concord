// Tipos do salinha.js. Deixe este arquivo ao lado dele: o editor completa sozinho.
// Os nomes dos campos são conferidos por teste contra a referência da API (openapi.json).

export interface User {
  id: string
  username: string
  display_name: string
  avatar_url?: string | null
  is_bot?: boolean
}

export interface Embed {
  title?: string
  description?: string
  url?: string
  /** Inteiro ou "#rrggbb". */
  color?: number | string
  /** Data em ISO 8601. */
  timestamp?: string
  author?: { name: string; url?: string; icon_url?: string }
  footer?: { text: string; icon_url?: string }
  image?: { url: string }
  thumbnail?: { url: string }
  fields?: { name: string; value: string; inline?: boolean }[]
}

export interface Button {
  type: 2
  style?: number
  label?: string
  emoji?: string
  custom_id?: string
  url?: string
  disabled?: boolean
}

export interface SelectOption {
  label: string
  value: string
  description?: string
  emoji?: string
  default?: boolean
}

export interface Select {
  type: 3
  custom_id: string
  placeholder?: string
  min_values?: number
  max_values?: number
  options: SelectOption[]
  disabled?: boolean
}

export interface Row {
  type: 1
  components: (Button | Select)[]
}

export interface NewMessage {
  content?: string
  embeds?: Embed[]
  components?: Row[]
  /** Quem o texto pode avisar. Sem o campo, só pessoas; { parse: [] } não avisa ninguém. */
  allowed_mentions?: { parse?: ('users' | 'roles' | 'everyone')[] }
  reply_to_id?: string
  attachment_ids?: string[]
}

export type Answer = string | (Omit<NewMessage, 'reply_to_id' | 'attachment_ids'> & { ephemeral?: boolean })

export interface Message {
  id: string
  author_id: string
  author?: User
  channel_id?: string | null
  conversation_id?: string | null
  content: string
  embeds?: Embed[]
  components?: Row[]
  attachments?: Attachment[]
  reply_to_id?: string | null
  reply_to?: { id: string; author_id: string; author?: User; content: string } | null
  webhook_id?: string | null
  created_at: string
  edited_at?: string | null
}

export interface Attachment {
  id: string
  kind: string
  content_type: string
  filename: string
  size_bytes: number
}

export interface Member {
  server_id: string
  user_id: string
  username: string
  display_name: string
  nickname: string | null
  avatar_url?: string | null
  is_bot: boolean
  role_ids: string[]
  joined_at: string
}

export interface Channel {
  id: string
  server_id: string
  name: string
  type: string
  position: number
  is_system: boolean
  parent_id?: string | null
  category_id?: string | null
}

export interface Role {
  id: string
  server_id: string
  name: string
  color: number | null
  position: number
  permissions: number
  is_default: boolean
  is_system: boolean
  bot_id?: string | null
}

export interface Server {
  id: string
  name: string
  icon_url: string
  owner_id: string
}

/** Um servidor onde o bot está. */
export interface BotServer {
  id: string
  name: string
  icon_url: string
  owner_id: string
  permissions: number
  reads_messages: boolean
}

export interface BotProfile {
  id: string
  username: string
  name: string
  avatar_url: string | null
  description: string
  reads_messages: boolean
}

/** Onde mandar: o id de um canal, um evento ou uma mensagem. */
export type Place = string | { channel_id?: string | null; conversation_id?: string | null }

/** Uma mensagem inteira, ou um evento que fala de uma. */
export type MessageRef = { id?: string; message_id?: string; message?: { id: string }; channel_id?: string | null; conversation_id?: string | null }

interface Somewhere {
  server_id?: string
  channel_id?: string
  conversation_id?: string
}

export interface MessageEvent extends Somewhere {
  /** Num tópico, o canal dele. */
  parent_id?: string
  message: Message
  user: User
  /** Responde a esta mensagem, no mesmo lugar. */
  reply(message: string | NewMessage): Promise<Message>
}

export interface ReactionEvent extends Somewhere {
  message_id: string
  user_id: string
  emoji: string
  user: { id: string }
}

export interface MemberEvent {
  server_id: string
  member: Member
  user: Member & { id: string }
}

export interface Events {
  ready: { bot: BotProfile; servers: BotServer[] }
  'message.create': MessageEvent
  'message.update': MessageEvent
  'message.delete': Somewhere & { message_id: string }
  'reaction.add': ReactionEvent
  'reaction.remove': ReactionEvent
  'member.join': MemberEvent
  'member.update': MemberEvent
  'member.leave': { server_id: string; user_id: string; user: { id: string } }
  'channel.create': { server_id: string; channel: Channel }
  'channel.update': { server_id: string; channel: Channel }
  'channel.delete': { server_id: string; channel_id: string }
  'role.create': { server_id: string; role: Role }
  'role.update': { server_id: string; role: Role }
  'role.delete': { server_id: string; role_id: string }
  'server.join': { server_id: string; server: Server }
  'server.update': { server_id: string; server: Server }
  'server.leave': { server_id: string }
  'interaction.create': Interaction
}

export interface CommandOption {
  name: string
  description: string
  type: 'string' | 'integer' | 'number' | 'boolean' | 'user' | 'channel' | 'role' | (string & {})
  required?: boolean
  choices?: { name: string; value: string | number }[]
  /** O menor valor; em string, o menor tamanho. */
  min?: number
  /** O maior valor; em string, o maior tamanho. */
  max?: number
}

export interface Modal {
  custom_id: string
  title: string
  fields: { id: string; label: string; style?: 'short' | 'long'; required?: boolean; placeholder?: string; max_length?: number }[]
}

export interface Interaction {
  id: string
  type: 'command' | 'component' | 'modal'
  bot_id: string
  server_id?: string
  channel_id?: string
  conversation_id?: string
  user: User
  /** null numa conversa direta. */
  member: { nickname: string | null; role_ids: string[]; permissions: number } | null
  /** A mensagem do botão ou da lista. */
  message: (Message & { ephemeral?: boolean }) | null
  /** Comando: as opções preenchidas. Pessoa, canal e cargo vêm pelo id. */
  options: any
  /** Lista: os valores escolhidos. Modal: { campo: texto }. */
  values: any
  customId?: string
  /** O que veio no lugar do * de 'voto:*'. */
  param: string
  readonly answered: boolean
  readonly waiting: boolean
  can(permission: keyof typeof PERMISSIONS): boolean
  reply(message: Answer): Promise<Message>
  defer(options?: { ephemeral?: boolean }): Promise<void>
  update(message: Answer): Promise<Message>
  deferUpdate(): Promise<void>
  modal(form: Modal): Promise<void>
  edit(message: Answer): Promise<Message>
  deleteReply(): Promise<void>
}

type Handler<T> = (event: T) => unknown

export class Bot {
  constructor(options: { token?: string; url?: string; log?: (...parts: unknown[]) => void })
  me: BotProfile | null
  servers: BotServer[]
  waits: { first: number; max: number; restart: number; full: number; silence: number; settled: number; retry: number; request: number }
  command(name: string, description: string, handler: Handler<Interaction>): this
  command(name: string, description: string, options: CommandOption[], handler: Handler<Interaction>): this
  button(customId: string, handler: Handler<Interaction>): this
  select(customId: string, handler: Handler<Interaction>): this
  modal(customId: string, handler: Handler<Interaction>): this
  on<E extends keyof Events>(event: E, handler: Handler<Events[E]>): this
  start(): Promise<void>
  stop(): void
  send(place: Place, message: string | NewMessage): Promise<Message>
  dm(userId: string, message: string | NewMessage): Promise<Message>
  edit(message: MessageRef, change: string | NewMessage): Promise<Message>
  delete(message: MessageRef): Promise<void>
  react(message: MessageRef, emoji: string): Promise<void>
  unreact(message: MessageRef, emoji: string): Promise<void>
  upload(place: Place, filename: string, data: Blob | Uint8Array | string): Promise<Attachment>
  addRole(serverId: string, userId: string, roleId: string): Promise<void>
  removeRole(serverId: string, userId: string, roleId: string): Promise<void>
  member(serverId: string, userId: string): Promise<Member | null>
  api(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<any>
}

export class SalinhaError extends Error {
  status: number
  code?: string
  errors: { path: string; message: string }[]
  retryAfter?: number
}

export const PERMISSIONS: Readonly<Record<
  | 'VIEW_CHANNEL' | 'MANAGE_CHANNELS' | 'MANAGE_ROLES' | 'MANAGE_SERVER' | 'CREATE_INVITE' | 'KICK_MEMBERS' | 'BAN_MEMBERS' | 'ADMINISTRATOR'
  | 'SEND_MESSAGES' | 'ATTACH_FILES' | 'ADD_REACTIONS' | 'MENTION_EVERYONE' | 'MANAGE_MESSAGES' | 'READ_MESSAGE_HISTORY' | 'VIEW_AUDIT_LOG' | 'ADD_EMOJIS'
  | 'CONNECT' | 'SPEAK' | 'STREAM' | 'MUTE_MEMBERS' | 'DEAFEN_MEMBERS' | 'MOVE_MEMBERS' | 'USE_SOUNDBOARD' | 'MANAGE_EXPRESSIONS'
  | 'DISCONNECT_MEMBERS' | 'INVITE_GUESTS' | 'CHANGE_NICKNAME' | 'MANAGE_NICKNAMES' | 'ADD_SOUNDS' | 'ADD_STICKERS' | 'SEND_TTS_MESSAGES' | 'USE_EXTERNAL_EMOJIS'
  | 'LOCK_VOICE_CHANNEL' | 'START_CASTIGO',
  number
>>

export function hasPermission(permissions: number, name: keyof typeof PERMISSIONS): boolean
export function button(label: string, customId: string, options?: { style?: 'blue' | 'gray' | 'green' | 'red'; emoji?: string; disabled?: boolean }): Button
export function link(label: string, url: string, options?: { emoji?: string }): Button
export function row(...buttons: (Button | Select)[]): Row
export function select(customId: string, options: (string | SelectOption)[], config?: { placeholder?: string; min?: number; max?: number }): Row
