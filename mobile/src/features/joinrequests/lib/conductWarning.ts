/**
 * O aviso de que quem pediu tem registro de má conduta (ADR 0100). O app mostra
 * só o aviso; o detalhe com as provas fica no app do computador e no navegador.
 * null = sem registro (ou servidor antigo, que não manda a contagem).
 */
export function conductWarning(count: number | undefined): string | null {
  if (!count || count <= 0) return null
  const records = count === 1 ? 'Tem 1 registro de má conduta.' : `Tem ${count} registros de má conduta.`
  return `${records} Veja os detalhes e as provas no app do computador antes de decidir.`
}
