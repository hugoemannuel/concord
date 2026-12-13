// Cópia do desktop (frontend/src/renderer/src/features/errorReports/lib/errorPanelFormat.ts, agoLabel).
const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR

/** Há quanto tempo o pedido foi feito: "agora", "há 5 min", "há 3 h", "há 2 dias". */
export function requestedAgo(iso: string, now: number): string {
  const at = Date.parse(iso)
  if (Number.isNaN(at)) return '—'
  const diff = now - at
  if (diff < MINUTE) return 'agora'
  if (diff < HOUR) return `há ${Math.floor(diff / MINUTE)} min`
  if (diff < DAY) return `há ${Math.floor(diff / HOUR)} h`
  const days = Math.floor(diff / DAY)
  return `há ${days} ${days === 1 ? 'dia' : 'dias'}`
}
