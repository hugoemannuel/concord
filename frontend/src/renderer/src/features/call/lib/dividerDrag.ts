/** A posição do ponteiro no sentido em que a divisória anda. */
export const axisPos = (
  point: { clientX: number; clientY: number },
  direction: 'row' | 'column'
): number => (direction === 'row' ? point.clientX : point.clientY)

/** Entrega quanto o ponteiro andou desde o último movimento; sem arrasto (`null`), nada. */
export function trackDrag(
  last: { current: number | null },
  pos: number,
  onDrag: (deltaPx: number) => void
): void {
  if (last.current === null || pos === last.current) return
  const delta = pos - last.current
  last.current = pos
  onDrag(delta)
}
