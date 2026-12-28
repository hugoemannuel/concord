// Porte do desktop (frontend/src/renderer/src/features/observability/lib/panelRoute.ts).

/** Os períodos do seletor, em dias. */
export const PERIODS: readonly number[] = [1, 3, 7, 14]
export const DEFAULT_DAYS = 7

/** O período escolhido, se a aba o tem; senão, o padrão. */
export function daysIn(periods: readonly number[], days: number): number {
  return periods.includes(days) ? days : DEFAULT_DAYS
}
