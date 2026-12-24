// Cópia adaptada do desktop (frontend/src/renderer/src/features/botMessages/lib/optionPicker.ts): no celular a
// lista é só de toque, sem destaque nem setas.
import { pickerItems, pickerKind, type PickerKind, type PickItem } from './commandForm'
import { choiceItems } from './optionSources'
import type { CommandOption } from './types'

export interface OpenPicker {
  /** Nome da opção que abriu a lista. */
  name: string
  query: string
}

export interface PickerView {
  option: CommandOption
  items: PickItem[]
}

export type PickSources = Record<Exclude<PickerKind, 'choice'>, PickItem[]>

/** Todos os itens de um campo de lista. */
export function itemsOf(option: CommandOption, sources: PickSources): PickItem[] {
  const kind = pickerKind(option)
  if (!kind) return []
  return kind === 'choice' ? choiceItems(option.choices ?? []) : sources[kind]
}

/** O que a lista mostra; null = nenhum campo de lista está aberto. */
export function pickerView(open: OpenPicker | null, options: CommandOption[], sources: PickSources): PickerView | null {
  const option = options.find((o) => o.name === open?.name)
  if (!open || !option || !pickerKind(option)) return null
  return { option, items: pickerItems(itemsOf(option, sources), open.query) }
}
