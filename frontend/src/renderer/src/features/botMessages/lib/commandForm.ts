// Preenchimento das opções de um comando de bot: o que cada campo aceita, os
// erros e o que vai para a API. O servidor confere tudo de novo.
import type { CommandOption, OptionType, OptionValue } from './types'

export interface FieldDraft {
  text: string
  /** Escolhido na lista (ou sim/não); mexer no texto desfaz. */
  value?: OptionValue
}
export type FormDraft = Record<string, FieldDraft | undefined>

/** Item da lista de um campo: escolha, pessoa, canal ou cargo. */
export interface PickItem {
  value: string | number
  label: string
  /** @ da pessoa. */
  detail?: string
  avatarUrl?: string | null
  /** Cor do cargo. */
  color?: string
}

export type PickerKind = 'choice' | 'user' | 'channel' | 'role'

const MAX_ITEMS = 25
const EMPTY: FieldDraft = { text: '' }

/** De qual lista o campo escolhe; null = campo de digitar (ou sim/não). */
export function pickerKind(o: CommandOption): PickerKind | null {
  if (o.choices?.length) return 'choice'
  return o.type === 'user' || o.type === 'channel' || o.type === 'role' ? o.type : null
}

const isNumeric = (o: CommandOption): boolean => o.type === 'integer' || o.type === 'number'

/** "1,5" e "1.5"; o que não é número decimal comum vira NaN. */
function parseNumber(text: string): number {
  const t = text.trim().replace(',', '.')
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN
}

const isEmpty = (d: FieldDraft): boolean => d.value === undefined && d.text.trim() === ''

function numberError(o: CommandOption, text: string): string | null {
  const n = parseNumber(text)
  if (o.type === 'integer' && !Number.isInteger(n)) return 'Digite um número inteiro.'
  if (!Number.isFinite(n)) return 'Digite um número.'
  if (o.min != null && n < o.min) return `O menor valor é ${o.min}.`
  return o.max != null && n > o.max ? `O maior valor é ${o.max}.` : null
}

function textError(o: CommandOption, text: string): string | null {
  const { length } = text.trim()
  if (o.min != null && length < o.min) return `Escreva pelo menos ${o.min} letras.`
  return o.max != null && length > o.max ? `Escreva no máximo ${o.max} letras.` : null
}

function optionError(o: CommandOption, d: FieldDraft): string | null {
  if (isEmpty(d)) return o.required ? 'Preencha este campo.' : null
  if (o.type === 'boolean') return null
  if (pickerKind(o)) return d.value === undefined ? 'Escolha um item da lista.' : null
  return isNumeric(o) ? numberError(o, d.text) : textError(o, d.text)
}

/** Erro de cada campo (só os que têm). */
export function formErrors(options: CommandOption[], draft: FormDraft): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const o of options) {
    const error = optionError(o, draft[o.name] ?? EMPTY)
    if (error) errors[o.name] = error
  }
  return errors
}

const valueOf = (o: CommandOption, d: FieldDraft): OptionValue =>
  d.value ?? (isNumeric(o) ? parseNumber(d.text) : d.text.trim())

/** O corpo da API; opção em branco não vai. */
export function formValues(options: CommandOption[], draft: FormDraft): Record<string, OptionValue> {
  const values: Record<string, OptionValue> = {}
  for (const o of options) {
    const d = draft[o.name] ?? EMPTY
    if (!isEmpty(d)) values[o.name] = valueOf(o, d)
  }
  return values
}

const TYPE_LABEL: Record<OptionType, string> = {
  string: 'Texto',
  integer: 'Número inteiro',
  number: 'Número',
  boolean: 'Sim ou não',
  user: 'Pessoa',
  channel: 'Canal',
  role: 'Cargo'
}

function rangeText({ min, max }: CommandOption): string {
  if (min != null && max != null) return `, de ${min} a ${max}`
  if (min != null) return `, a partir de ${min}`
  return max != null ? `, até ${max}` : ''
}

/** O que o campo aceita, em palavras ("Número inteiro, de 1 a 20"). */
export function optionHint(o: CommandOption): string {
  if (pickerKind(o) === 'choice') return 'Escolha da lista'
  const range = rangeText(o)
  const unit = range && !isNumeric(o) ? ' letras' : ''
  return `${TYPE_LABEL[o.type] ?? TYPE_LABEL.string}${range}${unit}`
}

/** Teclado do celular; o de números não tem o "-", então negativo fica no comum. */
export function inputMode(o: CommandOption): 'text' | 'numeric' | 'decimal' {
  if (!isNumeric(o) || (o.min ?? 0) < 0) return 'text'
  return o.type === 'integer' ? 'numeric' : 'decimal'
}

/** Enter no campo: o próximo em branco depois dele, senão um obrigatório que falta; null = mandar. */
export function nextField(options: CommandOption[], draft: FormDraft, current: string): string | null {
  const blank = (o: CommandOption): boolean => isEmpty(draft[o.name] ?? EMPTY)
  const after = options.slice(options.findIndex((o) => o.name === current) + 1).find(blank)
  return (after ?? options.find((o) => o.required && blank(o)))?.name ?? null
}

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Itens da lista do campo, por qualquer parte do nome ou do @; quem começa com o texto vem antes. */
export function pickerItems(items: PickItem[], query: string): PickItem[] {
  const q = plain(query.trim())
  const names = (i: PickItem): string[] => [i.label, i.detail ?? ''].map(plain)
  const starts = (i: PickItem): boolean => names(i).some((n) => n.startsWith(q))
  const found = items.filter((i) => names(i).some((n) => n.includes(q)))
  return [...found.filter(starts), ...found.filter((i) => !starts(i))].slice(0, MAX_ITEMS)
}
