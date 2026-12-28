// Cópia do desktop (frontend/src/renderer/src/features/reports/lib/reportsStat.ts): mantenha os dois iguais.
/** Contagem de denúncias abertas para o card do time; nulo enquanto não carregou. */
export function salinhaReportsStat(loaded: boolean, openCount: number): string | null {
  if (!loaded) return null
  if (openCount <= 0) return 'Nenhuma em aberto'
  return openCount === 1 ? '1 em aberto' : `${openCount} em aberto`
}
