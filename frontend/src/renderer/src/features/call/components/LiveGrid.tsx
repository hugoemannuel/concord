import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { bestGrid } from '../lib/stageGrid'

/** Espaço entre os quadros, em px (o mesmo do `gap-3`). */
const GAP = 12

/**
 * Grade do palco: todos os quadros 16:9 do mesmo tamanho, o maior que cabe
 * no espaço, centralizados. O tamanho é refeito quando o palco muda.
 */
function LiveGrid({ tiles }: { tiles: { key: string; node: ReactNode }[] }): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = (): void => setSize({ width: el.clientWidth, height: el.clientHeight })
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const grid = bestGrid(tiles.length, size.width, size.height, GAP)

  return (
    <div
      ref={ref}
      className="flex min-h-0 w-full flex-1 flex-wrap content-center items-center justify-center gap-3 overflow-hidden"
    >
      {tiles.map(({ key, node }) => (
        <div
          key={key}
          data-cell
          className="flex shrink-0"
          style={{ width: grid.width, height: grid.height }}
        >
          {node}
        </div>
      ))}
    </div>
  )
}

export default LiveGrid
