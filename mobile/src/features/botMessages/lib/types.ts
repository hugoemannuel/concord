// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/types.ts): mantenha os dois iguais.
// Formatos das mensagens ricas e das interações de bots (o corpo é o do
// Discord; os ids são da Salinha). O que vem do servidor passa por embedView e
// componentView antes de ir para a tela.

export interface EmbedImage {
  /** Cópia guardada no nosso servidor: a única que o app carrega. */
  proxy_url?: string
  width?: number
  height?: number
}

export interface EmbedField {
  name: string
  value: string
  inline?: boolean
}

export interface Embed {
  title?: string
  description?: string
  url?: string
  /** Inteiro (0xRRGGBB) ou "#rrggbb". */
  color?: number | string | null
  timestamp?: string | null
  author?: { name: string; url?: string; proxy_icon_url?: string } | null
  footer?: { text: string; proxy_icon_url?: string } | null
  image?: EmbedImage | null
  thumbnail?: EmbedImage | null
  fields?: EmbedField[]
}

/** O emoji em texto ou no formato do Discord ({id, name}). */
export type ComponentEmoji = string | { id?: string | null; name?: string | null }

export interface ButtonComponent {
  type: 2
  /** 1 principal, 2 neutro, 3 sucesso, 4 perigo, 5 link. */
  style: 1 | 2 | 3 | 4 | 5
  label?: string
  emoji?: ComponentEmoji | null
  custom_id?: string
  url?: string
  disabled?: boolean
}

export interface SelectOption {
  label: string
  value: string
  description?: string
  emoji?: ComponentEmoji | null
  default?: boolean
}

export interface SelectComponent {
  type: 3
  custom_id: string
  placeholder?: string
  min_values?: number
  max_values?: number
  options: SelectOption[]
  disabled?: boolean
}

export interface ActionRow {
  type: 1
  components: (ButtonComponent | SelectComponent)[]
}

/** De qual comando a mensagem é a resposta. */
export interface MessageInteraction {
  id?: string
  user: { id: string; username: string; display_name: string }
  command: string
}

/** O que uma mensagem de bot ou webhook tem a mais. */
export interface RichMessageFields {
  embeds?: Embed[] | null
  components?: ActionRow[] | null
  /** Mandada por webhook: nome e foto já vêm em `author`. */
  webhook_id?: string | null
  interaction?: MessageInteraction | null
  /** O autor não mandou texto: `content` é só a reserva para app antigo. */
  content_is_fallback?: boolean
  /** O "@nick" do texto não avisa ninguém (allowed_mentions). */
  suppress_mentions?: boolean
}

export type OptionType = 'string' | 'integer' | 'number' | 'boolean' | 'user' | 'channel' | 'role'

export interface OptionChoice {
  name: string
  value: string | number
}

export interface CommandOption {
  name: string
  description: string
  type: OptionType
  required?: boolean
  choices?: OptionChoice[]
  /** Menor e maior valor; em texto, o tamanho. */
  min?: number
  max?: number
}

export interface BotCommand {
  name: string
  description: string
  options?: CommandOption[]
}

export interface BotIdentity {
  id: string
  display_name: string
  avatar_url?: string | null
}

export interface CommandBot extends BotIdentity {
  username: string
  commands: BotCommand[]
}

export type OptionValue = string | number | boolean

export interface ModalField {
  id: string
  label: string
  style?: 'short' | 'long'
  required?: boolean
  placeholder?: string
  max_length?: number
}
