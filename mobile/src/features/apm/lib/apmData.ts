// Cópia do desktop (frontend/src/renderer/src/features/apm/lib/apmData.ts): mantenha os dois iguais.
// O que a tela mostra enquanto busca: o dado que já estava lá, nunca um pisca de
// volta ao carregando. Puro (o hook é hooks/useApmData).

export interface DataEntry<T> {
  query: string | null
  version: number
  data: T | null
  failed: boolean
  /** Quando o dado chegou (ms). */
  at: number
}

export interface ApmData<T> {
  data: T | null
  /** A última busca falhou (com `data`, é a atualização que falhou). */
  failed: boolean
  /** Buscando agora. */
  busy: boolean
  /** O dado na tela é do período ou filtro de antes. */
  stale: boolean
  at: number
}

export const emptyEntry = <T>(): DataEntry<T> => ({
  query: null,
  version: -1,
  data: null,
  failed: false,
  at: 0
})

export const loadedEntry = <T>(
  query: string,
  version: number,
  data: T,
  at: number
): DataEntry<T> => ({
  query,
  version,
  data,
  failed: false,
  at
})

/** Falhou ao atualizar: fica o que tinha. Falhou em outro período: o velho confundiria. */
export function failedEntry<T>(old: DataEntry<T>, query: string, version: number): DataEntry<T> {
  const same = old.query === query
  return { query, version, data: same ? old.data : null, failed: true, at: same ? old.at : 0 }
}

export function viewEntry<T>(
  entry: DataEntry<T>,
  query: string | null,
  version: number
): ApmData<T> {
  const same = entry.query === query
  return {
    data: entry.data,
    failed: entry.failed && same,
    busy: query !== null && !(same && entry.version === version),
    stale: query !== null && entry.data !== null && !same,
    at: entry.at
  }
}
