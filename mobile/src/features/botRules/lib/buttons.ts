// Cópia do desktop (frontend/src/renderer/src/features/botRules/lib/buttons.ts): mantenha os dois iguais.
import type { RuleButton, RuleRow } from '../api/rules'
import { newButtonId } from './draft'

// Os botões de uma mensagem como uma lista só. O formato os guarda em linhas de até
// cinco; a pessoa não precisa saber disso.

const PER_ROW = 5
export const MAX_BUTTONS = 25

export interface PlacedButton {
  button: RuleButton
  /** Onde está, a partir de components: "[0].components[1]". */
  path: string
}

export const buttonsOf = (rows: RuleRow[]): PlacedButton[] =>
  rows.flatMap((row, r) => row.components.map((button, c) => ({ button, path: `[${r}].components[${c}]` })))

/**
 * As linhas de volta, mantendo quantos havia em cada uma (as que uma IA montou não
 * se desfazem quando a pessoa muda um texto).
 */
export function rowsOf(buttons: RuleButton[], before: RuleRow[]): RuleRow[] {
  if (buttons.length !== buttonsOf(before).length) return packed(buttons)
  let at = 0
  return before.map((row) => ({ type: 1, components: buttons.slice(at, (at += row.components.length)) }))
}

function packed(buttons: RuleButton[]): RuleRow[] {
  const rows: RuleRow[] = []
  for (let i = 0; i < buttons.length; i += PER_ROW) rows.push({ type: 1, components: buttons.slice(i, i + PER_ROW) })
  return rows
}

/** Mais um botão, na última linha com lugar. */
export function addButton(rows: RuleRow[]): RuleRow[] {
  const button: RuleButton = { type: 2, style: 1, label: '', custom_id: newButtonId() }
  const last = rows[rows.length - 1]
  if (!last || last.components.length >= PER_ROW) return [...rows, { type: 1, components: [button] }]
  return [...rows.slice(0, -1), { ...last, components: [...last.components, button] }]
}

export const LINK = 5

/** Trocar entre "abre um site" e "o bot faz algo" guarda o outro lado: dá para voltar atrás. */
export const withTarget = (button: RuleButton, target: string): RuleButton =>
  target === 'link'
    ? { ...button, style: LINK, url: button.url ?? 'https://' }
    : { ...button, style: 1, custom_id: button.custom_id ?? newButtonId() }
