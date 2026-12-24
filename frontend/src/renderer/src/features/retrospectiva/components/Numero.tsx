import { useCountUp } from '../hooks/useCountUp'
import { count } from '../lib/format'

/** Largura aproximada do número na Chango, em em: o CSS usa para ele caber sempre. */
const ems = (text: string): number => [...text].reduce((w, c) => w + (c === '.' ? 0.36 : 0.84), 0)

/** O número grande da tela, contando até o valor. O leitor de tela ouve só o valor final. */
function Numero({ value, className = '' }: { value: number; className?: string }): React.JSX.Element {
  const shown = useCountUp(value)
  const style = { '--ems': ems(count(value)) } as React.CSSProperties
  return (
    <span className={`rt-numero ${className}`} style={style}>
      <span aria-hidden="true">{count(shown)}</span>
      <span className="sr-only">{count(value)}</span>
    </span>
  )
}

export default Numero
