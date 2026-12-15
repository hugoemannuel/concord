import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLevelStore } from '../store/levelStore'
import { levelUpEffects } from '../lib/levels'
import { BASE_AVATAR } from '../lib/levelUpBurst'
import { anchorFrame, clipRect, frameEquals, type BurstFrame } from '../../call/lib/burstFrame'
import LevelUpBurstView from './LevelUpBurstView'

/**
 * Animação de "subiu de nível" em volta do avatar (lista de membros e tile
 * da chamada): um halo na cor da faixa gira em volta do avatar e faíscas
 * saem dele. Faíscas, tamanho, brilho e cores crescem a cada nível
 * (levelUpEffects); do 20 em diante entram raios de luz atrás do avatar, do
 * 40 partículas em órbita. Nos marcos (10, 20…) as faíscas viram a versão
 * pequena da animação do marco (moedas, folhas, cristais…) com anéis de
 * choque. É o que os outros veem de você, sempre menor que a sua
 * celebração na janela.
 * O pai precisa ser `relative` com o tamanho do avatar (`size`, em px).
 *
 * O efeito em si vai num portal no <body>, `fixed` em cima do avatar: os
 * raios e o burst dos níveis altos são maiores que o tile da chamada e que
 * o painel de membros (ambos com overflow escondido) e seriam cortados.
 * Enquanto toca, segue o avatar quadro a quadro (o grid da chamada recentra,
 * a lista de membros muda) e fica invisível quando o avatar sai da área
 * visível dos containers que cortam. Continua click-through.
 */
function LevelUpBurst({
  userId,
  size = BASE_AVATAR
}: {
  userId: string
  size?: number
}): React.JSX.Element | null {
  const celebration = useLevelStore((s) => s.celebrations[userId])
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const [frame, setFrame] = useState<BurstFrame | null>(null)

  // Segue o avatar a cada quadro enquanto a animação está viva (o loop para
  // quando ela acaba ou o avatar desmonta); só re-renderiza se mudou.
  const active = celebration?.key
  useLayoutEffect(() => {
    const anchor = anchorRef.current
    if (active === undefined || !anchor) return
    // Containers que cortam o conteúdo (lista rolável, tile…): fora deles
    // o avatar não aparece, então o burst também não.
    const clips: Element[] = []
    for (let el = anchor.parentElement; el && el !== document.body; el = el.parentElement) {
      const style = getComputedStyle(el)
      if (style.overflowX !== 'visible' || style.overflowY !== 'visible') clips.push(el)
    }
    let last: BurstFrame | null = null
    let raf = 0
    const tick = (): void => {
      const viewport = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight }
      const next = anchorFrame(
        anchor.getBoundingClientRect(),
        clipRect(
          viewport,
          clips.map((c) => c.getBoundingClientRect())
        )
      )
      if (!frameEquals(last, next)) {
        last = next
        setFrame(next)
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [active])

  const fx = useMemo(
    () => (celebration ? levelUpEffects(celebration.level, celebration.previous) : null),
    [celebration]
  )
  if (!celebration || !fx) return null

  const burst = (
    <LevelUpBurstView
      key={celebration.key}
      fx={fx}
      level={celebration.level}
      size={size}
      style={
        frame
          ? {
              left: frame.left,
              top: frame.top,
              width: frame.width,
              height: frame.height,
              // Esconde sem desmontar: a animação segue no tempo certo.
              visibility: frame.visible ? undefined : 'hidden'
            }
          : undefined
      }
    />
  )

  return (
    <span ref={anchorRef} aria-hidden="true" className="pointer-events-none absolute inset-0">
      {frame && createPortal(burst, document.body)}
    </span>
  )
}

export default LevelUpBurst
