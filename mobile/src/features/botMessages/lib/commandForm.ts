// Cópia do desktop (frontend/src/renderer/src/features/botMessages/lib/commandForm.ts): mantenha os dois iguais.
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

const THOUSANDS = /^-?\d{1,3}(\.\d{3})+$/
const DECIMAL = /^-?(\d+\.?\d*|\.\d+)$/

/** Inteiro, com ou sem ponto de milhar ("1.000"); o resto vira NaN. */
function parseInteger(text: string): number {
  const t = text.trim()
  return /^-?\d+$/.test(t) || THOUSANDS.test(t) ? Number(t.replaceAll('.', '')) : NaN
}

/** "1,5", "1.5" e "1.500,50"; o que não é número decimal comum vira NaN. */
function parseDecimal(text: string): number {
  const [whole, ...cents] = text.trim().split(',')
  const t = [cents.length && THOUSANDS.test(whole) ? whole.replaceAll('.', '') : whole, ...cents].join('.')
  return DECIMAL.test(t) ? Number(t) : NaN
}

const parseNumber = (o: CommandOption, text: string): number =>
  o.type === 'integer' ? parseInteger(text) : parseDecimal(text)

const isEmpty = (d: FieldDraft): boolean => d.value === undefined && d.text.trim() === ''

function numberError(o: CommandOption, text: string): string | null {
  // "1.500" num número com casas: mil e quinhentos ou um e meio?
  if (o.type === 'number' && THOUSANDS.test(text.trim())) return 'Escreva o número sem ponto de milhar.'
  const n = parseNumber(o, text)
  if (!Number.isFinite(n)) return o.type === 'integer' ? 'Digite um número inteiro.' : 'Digite um número.'
  return rangeError(o, n)
}

function rangeError(o: CommandOption, n: number): string | null {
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
  d.value ?? (isNumeric(o) ? parseNumber(o, d.text) : d.text.trim())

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
  const next = (after ?? options.find((o) => o.required && blank(o)))?.name
  return next === undefined || next === current ? null : next
}

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** 0: é o nome inteiro; 1: começa com o texto; 2: tem o texto no meio; -1: não tem. */
function matchRank(names: string[], q: string): number {
  if (names.includes(q)) return 0
  if (names.some((n) => n.startsWith(q))) return 1
  return names.some((n) => n.includes(q)) ? 2 : -1
}

/** Itens da lista do campo, por qualquer parte do nome ou do @ (o "@" ou "#" digitado não conta). */
export function pickerItems(items: PickItem[], query: string): PickItem[] {
  const q = plain(query.trim().replace(/^[@#]/, ''))
  return items
    .map((item) => ({ item, rank: matchRank([item.label, item.detail ?? ''].map(plain), q) }))
    .filter((m) => m.rank >= 0)
    .sort((a, b) => (q ? a.rank - b.rank : 0))
    .slice(0, MAX_ITEMS)
    .map((m) => m.item)
}
