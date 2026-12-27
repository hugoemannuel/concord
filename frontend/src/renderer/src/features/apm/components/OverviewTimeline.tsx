import { useState } from 'react'
import type { ApmRange, TimelinePoint } from '../api/apm'
import { formatDuration, formatRate, formatTimeTick, formatTooltipTime } from '../lib/apmFormat'
import './apmChart.css'

const W = 640
const H_LAT = 156
const H_VOL = 38

function stepAreaPath(values: number[], width: number, height: number, maxVal: number): string {
  if (values.length === 0 || maxVal <= 0) return ''
  const step = width / Math.max(1, values.length)
  const parts: string[] = [`M 0 ${height}`]
  values.forEach((v, i) => {
    const x0 = i * step
    const x1 = x0 + step
    const y = height - Math.min(1, Math.max(0, v / maxVal)) * (height - 8)
    parts.push(`L ${x0.toFixed(1)} ${y.toFixed(1)} L ${x1.toFixed(1)} ${y.toFixed(1)}`)
  })
  parts.push(`L ${width} ${height} Z`)
  return parts.join(' ')
}

function stepLinePath(values: number[], width: number, height: number, maxVal: number): string {
  if (values.length === 0 || maxVal <= 0) return ''
  const step = width / Math.max(1, values.length)
  const parts: string[] = []
  values.forEach((v, i) => {
    const x0 = i * step
    const x1 = x0 + step
    const y = height - Math.min(1, Math.max(0, v / maxVal)) * (height - 8)
    parts.push(`${i === 0 ? 'M' : 'L'} ${x0.toFixed(1)} ${y.toFixed(1)} L ${x1.toFixed(1)} ${y.toFixed(1)}`)
  })
  return parts.join(' ')
}

function KpiItem({
  label,
  value,
  barColor
}: {
  label: string
  value: string
  barColor: string
}): React.JSX.Element {
  return (
    <div className="flex items-stretch gap-3">
      <span aria-hidden className="w-1.5 shrink-0 rounded-full" style={{ backgroundColor: barColor }} />
      <div className="min-w-0">
        <p className="text-ds-xs font-medium text-secondary">{label}</p>
        <p className="text-ds-lg font-semibold text-strong tabular-nums">{value}</p>
      </div>
    </div>
  )
}

/** Gráfico principal estilo Skylight: p95 (Problema) + p50 (Típico) + faixa de volume. */
export function OverviewTimeline({
  range,
  problemMs,
  typicalMs,
  ratePerMin,
  rateLabel,
  points
}: {
  range: ApmRange
  problemMs: number
  typicalMs: number
  ratePerMin: number
  rateLabel: string
  points: TimelinePoint[]
}): React.JSX.Element {
  const [hoverIdx, setHoverIdx] = useState(-1)
  const p95Values = points.map((p) => p.p95_ms)
  const p50Values = points.map((p) => p.p50_ms)
  const rates = points.map((p) => p.rate)
  const maxLat = Math.max(10, ...p95Values, problemMs) * 1.1
  const maxRate = Math.max(1, ...rates) * 1.15

  const hovered = hoverIdx >= 0 && hoverIdx < points.length ? points[hoverIdx] : null
  const hoverX =
    hovered && points.length > 0 ? ((hoverIdx + 0.5) / points.length) * W : null

  const onPointerMove = (e: React.PointerEvent<SVGSVGElement>): void => {
    if (points.length === 0) return
    const rect = e.currentTarget.getBoundingClientRect()
    const frac = Math.max(0, Math.min(0.9999, (e.clientX - rect.left) / rect.width))
    setHoverIdx(Math.floor(frac * points.length))
  }

  const ticks =
    points.length > 1
      ? [0, Math.floor((points.length - 1) / 2), points.length - 1].map((i) => ({
          key: `${i}-${points[i].at}`,
          label: formatTimeTick(points[i].at, range)
        }))
      : []

  return (
    <section className="apm-chart grid gap-4 rounded-lg border border-subtle bg-surface p-4 lg:grid-cols-[200px_1fr]">
      <div className="flex flex-wrap gap-5 lg:flex-col lg:justify-center">
        <KpiItem
          label="Resposta problema (p95)"
          value={formatDuration(hovered ? hovered.p95_ms : problemMs)}
          barColor="var(--apm-problem)"
        />
        <KpiItem
          label="Resposta típica (p50)"
          value={formatDuration(hovered ? hovered.p50_ms : typicalMs)}
          barColor="var(--apm-typical)"
        />
        <KpiItem
          label={rateLabel}
          value={formatRate(hovered ? hovered.rate : ratePerMin)}
          barColor="var(--apm-requests)"
        />
      </div>

      <div className="relative min-w-0">
        {hovered && (
          <div className="pointer-events-none absolute top-2 right-2 z-10 rounded-lg border border-normal bg-floating px-3 py-2 text-ds-xs shadow-lg">
            <p className="mb-1 font-medium text-muted">{formatTooltipTime(hovered.at)}</p>
            <div className="flex items-center justify-between gap-4">
              <span className="text-secondary">Problema</span>
              <span className="font-semibold text-strong tabular-nums">
                {formatDuration(hovered.p95_ms)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-secondary">Típica</span>
              <span className="font-semibold text-strong tabular-nums">
                {formatDuration(hovered.p50_ms)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-secondary">{rateLabel}</span>
              <span className="font-semibold text-strong tabular-nums">
                {formatRate(hovered.rate)}
              </span>
            </div>
          </div>
        )}

        {points.length === 0 ? (
          <div className="flex h-48 items-center justify-center rounded-md bg-fg/5 text-ds-sm text-muted">
            Sem dados coletados nesta janela ainda.
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {/* design-allow: gráfico de série temporal estilo Skylight */}
            <svg
              viewBox={`0 0 ${W} ${H_LAT + H_VOL + 6}`}
              preserveAspectRatio="none"
              className="h-48 w-full touch-pan-y"
              role="img"
              aria-label="Série temporal de latência e volume"
              onPointerMove={onPointerMove}
              onPointerDown={onPointerMove}
              onPointerLeave={() => setHoverIdx(-1)}
            >
              {[0.25, 0.5, 0.75].map((f) => (
                <line
                  key={f}
                  x1={0}
                  x2={W}
                  y1={H_LAT * f}
                  y2={H_LAT * f}
                  stroke="currentColor"
                  className="text-fg/10"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              ))}
              <path
                d={stepAreaPath(p95Values, W, H_LAT, maxLat)}
                fill="var(--apm-problem-fill)"
              />
              <path
                d={stepLinePath(p95Values, W, H_LAT, maxLat)}
                fill="none"
                stroke="var(--apm-problem)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
              <path
                d={stepAreaPath(p50Values, W, H_LAT, maxLat)}
                fill="var(--apm-typical-fill)"
              />
              <path
                d={stepLinePath(p50Values, W, H_LAT, maxLat)}
                fill="none"
                stroke="var(--apm-typical)"
                strokeWidth={1.5}
                vectorEffect="non-scaling-stroke"
              />
              <g transform={`translate(0, ${H_LAT + 6})`}>
                <path
                  d={stepAreaPath(rates, W, H_VOL, maxRate)}
                  fill="var(--apm-requests-fill)"
                />
                <path
                  d={stepLinePath(rates, W, H_VOL, maxRate)}
                  fill="none"
                  stroke="var(--apm-requests)"
                  strokeWidth={1.25}
                  vectorEffect="non-scaling-stroke"
                />
              </g>
              {hoverX !== null && (
                <line
                  x1={hoverX}
                  x2={hoverX}
                  y1={0}
                  y2={H_LAT + H_VOL + 6}
                  stroke="currentColor"
                  className="text-fg/40"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
              )}
            </svg>
            <div className="flex justify-between text-ds-xxs text-muted tabular-nums">
              {ticks.map((t) => (
                <span key={t.key}>{t.label}</span>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
