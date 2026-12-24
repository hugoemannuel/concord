// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/componentView.ts): mantenha os dois iguais.
// Botões e listas de uma mensagem, conferidos antes de desenhar: tipo que o app
// não conhece fica de fora em vez de derrubar a conversa.
import { splitCustomEmojis, type EmojiPart } from '../../chat/lib/emojiToken'
import { safeHref } from '../../chat/lib/linkify'
import { isRecord } from '../../../shared/lib/listGuards'
import { textOf } from './text'
import type {
  ActionRow,
  ButtonComponent,
  ComponentEmoji,
  SelectComponent,
  SelectOption
} from './types'

type CustomEmojiRef = NonNullable<EmojiPart['emoji']>

const MAX_ROWS = 5
const MAX_PER_ROW = 5
const MAX_OPTIONS = 25
const LINK_STYLE = 5

export type EmojiView = { text: string; custom?: undefined } | { custom: CustomEmojiRef; text?: undefined }

export interface ButtonView {
  kind: 'button'
  style: 1 | 2 | 3 | 4
  label: string
  emoji: EmojiView | null
  customId: string
  disabled: boolean
}

export interface LinkView {
  kind: 'link'
  label: string
  emoji: EmojiView | null
  /** null: endereço que não pode abrir (o botão fica desligado). */
  href: string | null
  disabled: boolean
}

export interface SelectView {
  kind: 'select'
  customId: string
  placeholder: string
  min: number
  max: number
  options: SelectOption[]
  initial: string[]
  disabled: boolean
}

export type ComponentView = ButtonView | LinkView | SelectView

/** Emoji comum (texto) ou personalizado; null quando não há. */
export function emojiText(emoji: ComponentEmoji | null | undefined): EmojiView | null {
  if (typeof emoji === 'string') {
    const custom = splitCustomEmojis(emoji).find((p) => p.emoji)?.emoji
    return custom ? { custom } : emoji ? { text: emoji } : null
  }
  const name = textOf(emoji?.name)
  if (!name) return null
  const id = textOf(emoji?.id)
  return id ? { custom: { id, name } } : { text: name }
}

/** Nome para o leitor de tela de um botão que só tem emoji; undefined quando há rótulo. */
export const emojiName = (view: { label: string; emoji: EmojiView | null }): string | undefined =>
  view.label ? undefined : (view.emoji?.custom?.name ?? view.emoji?.text)

function linkView(b: ButtonComponent): LinkView {
  const href = safeHref(textOf(b.url))
  return {
    kind: 'link',
    label: textOf(b.label),
    emoji: emojiText(b.emoji),
    href,
    disabled: Boolean(b.disabled) || !href
  }
}

const buttonStyle = (style: number): ButtonView['style'] =>
  style === 1 || style === 3 || style === 4 ? style : 2

function buttonView(b: ButtonComponent): ButtonView | LinkView | null {
  if (b.style === LINK_STYLE) return linkView(b)
  if (!textOf(b.custom_id)) return null
  return {
    kind: 'button',
    style: buttonStyle(b.style),
    label: textOf(b.label),
    emoji: emojiText(b.emoji),
    customId: textOf(b.custom_id),
    disabled: Boolean(b.disabled)
  }
}

const clamp = (n: number, min: number, max: number): number => Math.min(Math.max(n, min), max)

function selectView(s: SelectComponent): SelectView | null {
  const options = (Array.isArray(s.options) ? s.options : [])
    .filter((o) => isRecord(o) && Boolean(textOf(o.label) && textOf(o.value)))
    .slice(0, MAX_OPTIONS)
    .map((o) => ({ ...o, description: textOf(o.description) }))
  if (!textOf(s.custom_id) || options.length === 0) return null
  const max = clamp(s.max_values ?? 1, 1, options.length)
  return {
    kind: 'select',
    customId: s.custom_id,
    placeholder: textOf(s.placeholder) || (max > 1 ? 'Escolha as opções' : 'Escolha uma opção'),
    min: clamp(s.min_values ?? 1, 0, max),
    max,
    options,
    initial: options.filter((o) => o.default).map((o) => o.value).slice(0, max),
    disabled: Boolean(s.disabled)
  }
}

function componentView(c: unknown): ComponentView | null {
  if (!isRecord(c)) return null
  if (c.type === 2) return buttonView(c as unknown as ButtonComponent)
  return c.type === 3 ? selectView(c as unknown as SelectComponent) : null
}

const isView = (v: ComponentView | null): v is ComponentView => v !== null

export function componentRows(rows: ActionRow[] | null | undefined): ComponentView[][] {
  if (!Array.isArray(rows)) return []
  return rows
    .filter((r) => isRecord(r) && Array.isArray(r.components))
    .slice(0, MAX_ROWS)
    .map((r) => r.components.slice(0, MAX_PER_ROW).map(componentView).filter(isView))
    .filter((r) => r.length > 0)
}

/** Seleção depois de tocar em `value`: uma só troca; várias ligam e desligam até o máximo. */
export function nextSelection(
  options: SelectOption[],
  selected: string[],
  value: string,
  max: number
): string[] {
  if (max === 1) return [value]
  if (selected.includes(value)) return selected.filter((v) => v !== value)
  if (selected.length >= max) return selected
  const next = new Set([...selected, value])
  return options.map((o) => o.value).filter((v) => next.has(v))
}

export const selectReady = (selected: string[], min: number): boolean => selected.length >= min
