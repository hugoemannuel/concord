/** Uma seção do seletor: o servidor, o pacote ou a categoria. */
export interface PickerSection<T> {
  id: string
  title: string
  items: T[]
  /** O que dizer sem nenhum item. */
  empty?: string
}

/**
 * Uma linha da lista do seletor. Em linhas, a FlatList só monta (e só baixa) o que está perto da tela: um servidor
 * pode ter 250 emojis, e a pessoa, dezenas de servidores.
 */
export type PickerRow<T> =
  | { key: string; section: string; kind: 'header'; text: string }
  | { key: string; section: string; kind: 'empty'; text: string }
  | { key: string; section: string; kind: 'items'; items: T[] }

function inRows<T>(items: T[], perRow: number): T[][] {
  const rows: T[][] = []
  for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow))
  return rows
}

export function pickerRows<T>(sections: PickerSection<T>[], perRow: number): PickerRow<T>[] {
  return sections.flatMap(({ id, title, items, empty }): PickerRow<T>[] => [
    { key: id, section: id, kind: 'header', text: title },
    ...(items.length === 0 && empty ? [{ key: `${id}:empty`, section: id, kind: 'empty' as const, text: empty }] : []),
    ...inRows(items, perRow).map((row, i) => ({ key: `${id}:${i}`, section: id, kind: 'items' as const, items: row }))
  ])
}

/** Altura de cada tipo de linha: com ela a lista sabe onde está cada seção sem montar o que vem antes. */
export type RowHeights = Record<PickerRow<unknown>['kind'], number>

export interface RowLayout {
  length: number
  offset: number
  index: number
}

export function rowLayouts(rows: PickerRow<unknown>[], heights: RowHeights): RowLayout[] {
  let offset = 0
  return rows.map((row, index) => {
    const layout = { length: heights[row.kind], offset, index }
    offset += layout.length
    return layout
  })
}

/** Onde começa a seção (o trilho leva até ela). */
export function sectionOffset(rows: PickerRow<unknown>[], layouts: RowLayout[], section: string): number {
  return layouts[rows.findIndex((r) => r.section === section)]?.offset ?? 0
}

/** A seção no alto da tela (a que o trilho destaca). */
export function sectionAt(rows: PickerRow<unknown>[], layouts: RowLayout[], y: number): string | undefined {
  const next = layouts.findIndex((l) => l.offset > y)
  return rows[next === -1 ? rows.length - 1 : Math.max(0, next - 1)]?.section
}

/** Quantos cabem por linha: no mínimo `min`, mais em telas largas. */
export const columnsFor = (width: number, itemWidth: number, min: number): number => Math.max(min, Math.floor(width / itemWidth))
