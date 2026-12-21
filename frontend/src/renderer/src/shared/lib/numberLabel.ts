/** Número em pt-BR com até `digits` casas; travessão sem valor. */
export function numberLabel(value: number | null | undefined, digits = 1): string {
  if (value == null) return '—'
  return value.toLocaleString('pt-BR', { maximumFractionDigits: digits, minimumFractionDigits: 0 })
}
