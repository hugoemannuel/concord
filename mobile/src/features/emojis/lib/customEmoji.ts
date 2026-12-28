import type { ExpressionItem } from './pickerSections'

/** Um emoji personalizado de servidor no seletor. */
export type PickerEmoji = ExpressionItem

/** No texto o emoji vai como <:nome:id>; na reação, como <:id> (docs/adr/0028). */
export const messageToken = (emoji: { id: string; name: string }): string => `<:${emoji.name}:${emoji.id}>`
export const reactionToken = (id: string): string => `<:${id}>`
