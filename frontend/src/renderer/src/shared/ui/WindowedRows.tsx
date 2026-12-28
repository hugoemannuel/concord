import { useLayoutEffect, useRef, useState } from 'react'
import { canWatch, chunkRows, placeholderHeight, rowStep, watchNear } from '../lib/nearView'

/** Linhas por pedaço: monta e desmonta de 20 em 20. */
const CHUNK = 20
/** Folga acima e abaixo da tela: rolando no ritmo normal as linhas já estão prontas. */
const MARGIN = 600
/** O vão entre as linhas (gap-1). */
const GAP = 4

interface ChunkProps<T> {
  rows: T[]
  rowHeight: number
  renderRow: (row: T) => React.ReactNode
}

function RowChunk<T>({ rows, rowHeight, renderRow }: ChunkProps<T>): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  const [view, setView] = useState(() => ({ near: !canWatch(), step: rowHeight + GAP }))

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || !canWatch()) return
    return watchNear(
      el,
      (near) => {
        const measured = rowStep(el, GAP)
        setView((v) => (v.near === near ? v : { near, step: measured ?? v.step }))
      },
      MARGIN
    )
  }, [])

  const style = view.near ? undefined : { height: placeholderHeight(rows.length, view.step, GAP) }
  return (
    <div ref={ref} style={style} className="flex shrink-0 flex-col gap-1">
      {view.near && rows.map(renderRow)}
    </div>
  )
}

interface WindowedRowsProps<T> {
  rows: T[]
  /** Altura de uma linha (px) enquanto nenhuma foi medida. */
  rowHeight: number
  renderRow: (row: T) => React.ReactNode
}

/**
 * Lista longa dentro de uma área que rola: só as linhas perto da tela existem na
 * página; as outras guardam o lugar. renderRow devolve a linha com a sua key.
 */
function WindowedRows<T>({ rows, rowHeight, renderRow }: WindowedRowsProps<T>): React.JSX.Element {
  return (
    <>
      {chunkRows(rows, CHUNK).map((chunk, i) => (
        <RowChunk key={i} rows={chunk} rowHeight={rowHeight} renderRow={renderRow} />
      ))}
    </>
  )
}

export default WindowedRows
