// Fechou o detalhe: o foco volta para a linha dele (ver ItemButton). Quem abriu o
// detalhe direto (um aviso, um link) ainda não tem a lista: espera ela chegar.

export interface ReturnFocusStep {
  /** O detalhe que ainda deve o foco; '' = nenhum. */
  last: string
  /** A linha a focar agora; '' = nenhuma. */
  focus: string
}

export function returnFocusStep(item: string, listReady: boolean, last: string): ReturnFocusStep {
  if (item) return { last: item, focus: '' }
  return listReady ? { last: '', focus: last } : { last, focus: '' }
}

/** Quem já foi para outro lugar enquanto a lista chegava fica onde está. */
export function focusItemRow(item: string, doc: Document): void {
  if (!item || doc.activeElement !== doc.body) return
  const rows = [...doc.querySelectorAll<HTMLElement>('[data-apm-item]')]
  rows.find((row) => row.dataset.apmItem === item)?.focus()
}
