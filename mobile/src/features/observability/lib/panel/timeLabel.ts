// Cópia do desktop (frontend/src/renderer/src/features/observability/lib/timeLabel.ts): mantenha os dois iguais.
/** Dia, mês e horário local nos relatórios de lives. */
export const timeLabel = (iso: string): string =>
  new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
