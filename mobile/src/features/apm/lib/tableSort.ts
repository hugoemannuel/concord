// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/tableSort.ts): mantenha os dois iguais.
// Ordenação das tabelas da aba, guardada na URL como "coluna.asc". Puro.

export type SortDir = 'asc' | 'desc'

export interface TableSort<K extends string = string> {
  key: K
  dir: SortDir
}

/** Lê "coluna.desc"; coluna desconhecida cai na ordem padrão da tabela. */
export function parseSort<K extends string>(
  raw: string,
  keys: readonly K[],
  fallback: TableSort<K>
): TableSort<K> {
  const [name, dir] = raw.split('.')
  const key = keys.find((k) => k === name)
  return key ? { key, dir: dir === 'asc' ? 'asc' : 'desc' } : fallback
}

export const sortParam = ({ key, dir }: TableSort): string => `${key}.${dir}`

/** Clicar na coluna atual inverte; em outra, começa pelo que interessa (maior, ou A a Z). */
export function nextSort<K extends string>(
  current: TableSort<K>,
  key: K,
  isText: boolean
): TableSort<K> {
  if (current.key === key) return { key, dir: current.dir === 'desc' ? 'asc' : 'desc' }
  return { key, dir: isText ? 'asc' : 'desc' }
}

/** Sem valor (null) fica sempre no fim. */
export function sortRows<T>(
  rows: readonly T[],
  valueOf: (row: T) => number | string | null,
  dir: SortDir
): T[] {
  const factor = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const [x, y] = [valueOf(a), valueOf(b)]
    if (x === null || y === null) return Number(x === null) - Number(y === null)
    if (typeof x === 'string' || typeof y === 'string')
      return String(x).localeCompare(String(y)) * factor
    return (x - y) * factor
  })
}

/** Busca sem ligar para maiúscula nem acento. */
export const plain = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export const matches = (search: string, ...texts: string[]): boolean =>
  texts.some((text) => plain(text).includes(plain(search.trim())))
