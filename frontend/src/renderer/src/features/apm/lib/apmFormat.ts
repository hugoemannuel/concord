import type { ApmRange } from '../api/apm'

export const APM_RANGES: { key: ApmRange; label: string; title: string }[] = [
  { key: '5m', label: '5m', title: 'Últimos 5 minutos' },
  { key: '30m', label: '30m', title: 'Últimos 30 minutos' },
  { key: '6h', label: '6h', title: 'Últimas 6 horas' },
  { key: '24h', label: '24h', title: 'Últimas 24 horas' },
  { key: '3d', label: '3d', title: 'Últimos 3 dias' },
  { key: '7d', label: '7d', title: 'Últimos 7 dias' },
  { key: '14d', label: '14d', title: 'Últimos 14 dias' }
]

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '0 ms'
  if (ms >= 1000) return `${(ms / 1000).toFixed(ms >= 10000 ? 0 : 1)} s`
  if (ms >= 100) return `${Math.round(ms)} ms`
  return `${Math.round(ms * 10) / 10} ms`
}

export function formatRate(perMin: number): string {
  if (!Number.isFinite(perMin) || perMin <= 0) return '0 /min'
  if (perMin >= 100) return `${Math.round(perMin).toLocaleString('pt-BR')} /min`
  return `${(Math.round(perMin * 10) / 10).toLocaleString('pt-BR')} /min`
}

export function formatTimeTick(iso: string, range: ApmRange): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  if (range === '3d' || range === '7d' || range === '14d') {
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })
  }
  return date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

export function formatTooltipTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  })
}

export function formatSegmentRange(minMs: number, maxMs: number): string {
  if (maxMs <= 0) return `${formatDuration(minMs)}+`
  return `${formatDuration(minMs)} – ${formatDuration(maxMs)}`
}
