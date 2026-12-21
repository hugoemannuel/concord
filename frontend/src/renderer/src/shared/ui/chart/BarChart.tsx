import { useState } from 'react'
import { nearestIndex, niceMax } from '../../lib/chart/geometry'
import { numberLabel } from '../../lib/numberLabel'
import './chart.css'

export interface Bar {
  label: string
  /** null: sem valor para mostrar (o texto é `emptyLabel`). */
  value: number | null
}

interface BarChartProps {
  title: string
  /** Vem depois do valor da barra apontada. */
  unit: string
  bars: Bar[]
  /** O que dizer de uma barra sem valor. */
  emptyLabel: string
  /** Mostra o rótulo a cada tantas barras (no celular não cabem todos). */
  labelEvery: number
}

function captionOf(bar: Bar | undefined, props: BarChartProps, max: number): string {
  if (!bar) return `até ${numberLabel(max)}`
  return `${bar.label}: ${bar.value === null ? props.emptyLabel : `${numberLabel(bar.value)} ${props.unit}`}`
}

/**
 * Barras de uma medida só. Passar o dedo/mouse mostra o valor no título; quem usa
 * leitor de tela lê a tabela que acompanha o gráfico.
 */
export function BarChart(props: BarChartProps): React.JSX.Element {
  const { title, bars, labelEvery } = props
  const [hover, setHover] = useState(-1)
  const max = niceMax(bars.map((b) => b.value))
  const onMove = (e: React.PointerEvent<HTMLDivElement>): void => {
    const box = e.currentTarget.getBoundingClientRect()
    const half = box.width / bars.length / 2
    setHover(nearestIndex(e.clientX - box.left - half, box.width - 2 * half, bars.length))
  }
  return (
    <figure className="data-chart flex min-w-0 flex-col gap-2 rounded-lg bg-surface p-3">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-ds-md font-medium text-strong">{title}</span>
        <span className="text-ds-sm text-muted">{captionOf(bars[hover], props, max)}</span>
      </figcaption>
      <div
        role="img"
        aria-label={title}
        className="flex h-32 touch-pan-y items-end border-b border-normal"
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(-1)}
      >
        {bars.map((bar, i) => (
          <div key={bar.label} className={`flex h-full flex-1 items-end px-px ${i === hover ? 'bg-fg/10' : ''}`}>
            <div
              className="w-full rounded-t"
              style={{ height: `${((bar.value ?? 0) / max) * 100}%`, background: 'var(--viz-1)' }}
            />
          </div>
        ))}
      </div>
      <div className="flex text-ds-xs text-muted" aria-hidden="true">
        {bars.map((bar, i) => (
          <span key={bar.label} className="w-0 flex-1 whitespace-nowrap">
            {i % labelEvery === 0 ? bar.label : ''}
          </span>
        ))}
      </div>
    </figure>
  )
}
