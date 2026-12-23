import type { ReactNode } from 'react'
import Luminaria from './Luminaria'

/**
 * O gesto da Retrospectiva: a luminária acende e o que está dentro do facho
 * troca de cor. O conteúdo é desenhado duas vezes, na parede e na luz, e o
 * facho recorta a segunda.
 */
function Facho({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <>
      <div className="rt-camada">{children}</div>
      <div className="rt-camada rt-facho" aria-hidden="true">
        {children}
      </div>
      <Luminaria className="rt-luminaria-facho" />
    </>
  )
}

export default Facho
