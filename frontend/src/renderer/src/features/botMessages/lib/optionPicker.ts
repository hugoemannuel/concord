// A lista aberta por um campo do formulário de comando (uma por vez).
import { stepHighlight, suggestionKeyAction, type SuggestionKey } from '../../../shared/lib/suggestionNav'
import { pickerItems, pickerKind, type PickerKind, type PickItem } from './commandForm'
import { choiceItems } from './optionSources'
import type { CommandOption } from './types'

export interface OpenPicker {
  /** Nome da opção que abriu a lista. */
  name: string
  query: string
  /** Destaque escolhido; null = o padrão. */
  highlight: number | null
}

export interface PickerView {
  option: CommandOption
  kind: PickerKind
  items: PickItem[]
  highlight: number
}

export type PickSources = Record<Exclude<PickerKind, 'choice'>, PickItem[]>

export const openPicker = (name: string, query: string): OpenPicker => ({ name, query, highlight: null })

/** Todos os itens de um campo de lista. */
export function itemsOf(option: CommandOption, sources: PickSources): PickItem[] {
  const kind = pickerKind(option)
  if (!kind) return []
  return kind === 'choice' ? choiceItems(option.choices ?? []) : sources[kind]
}

/**
 * O que a lista mostra. Sem texto, nenhum item vem destacado: Tab e Enter passam
 * pelo campo sem escolher nada sem querer.
 */
export function pickerView(
  open: OpenPicker | null,
  options: CommandOption[],
  sources: PickSources
): PickerView | null {
  const option = options.find((o) => o.name === open?.name)
  const kind = option && pickerKind(option)
  if (!open || !kind) return null
  const items = pickerItems(itemsOf(option, sources), open.query)
  const first = open.query.trim() && items.length > 0 ? 0 : -1
  return { option, kind, items, highlight: open.highlight ?? first }
}

/** Tecla no campo de lista: escolher o destaque, andar por ela, ou null (a tecla é do campo; o Esc, do formulário). */
export function pickerKeyAction(e: SuggestionKey, view: PickerView | null): 'pick' | 1 | -1 | null {
  const action = suggestionKeyAction(e, view !== null && view.highlight >= 0)
  if (action === 'step') return e.key === 'ArrowDown' ? 1 : -1
  return action === 'pick' ? 'pick' : null
}

/** A lista com o destaque um item adiante; fechada, abre já no primeiro (ou no último). */
export function movePicker(
  open: OpenPicker | null,
  option: CommandOption,
  sources: PickSources,
  by: 1 | -1
): OpenPicker | null {
  const from = open ?? openPicker(option.name, '')
  const view = pickerView(from, [option], sources)
  return view && { ...from, highlight: stepHighlight(view.highlight, by, view.items.length) }
}
