import { useEffect, useState, type CSSProperties } from 'react'
import ReactionEmoji from '../../emojis/components/ReactionEmoji'
import { burstOrigin, burstPieces, SUPER_BURST_MS, type Point } from '../lib/superBurst'
import { useSuperBurstStore, type SuperBurst } from '../store/superBurstStore'
import './superReaction.css'

const PIECES = burstPieces()

/** Uma super reação estourando do chip dela; sem o chip à vista, sai sem desenhar. */
function Burst({ burst }: { burst: SuperBurst }): React.JSX.Element | null {
  const { id, messageId, emoji } = burst
  const [origin, setOrigin] = useState<Point | null>(null)

  useEffect(() => {
    const finish = (): void => useSuperBurstStore.getState().finish(id)
    // No próximo quadro o chip novo já está na linha.
    const frame = requestAnimationFrame(() => {
      const at = burstOrigin(messageId, emoji)
      if (at) setOrigin(at)
      else finish()
    })
    const timer = setTimeout(finish, SUPER_BURST_MS)
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
    }
  }, [id, messageId, emoji])

  if (!origin) return null
  return (
    <div className="super-burst" style={{ left: origin.x, top: origin.y }}>
      <span className="super-burst-ring" />
      {PIECES.map((p, i) => (
        <span
          key={i}
          className="super-burst-piece"
          style={
            {
              '--x': `${p.x}px`,
              '--y': `${p.y}px`,
              '--turn': `${p.turn}deg`,
              fontSize: p.size,
              animationDelay: `${p.delayMs}ms`
            } as CSSProperties
          }
        >
          <ReactionEmoji emoji={emoji} />
        </span>
      ))}
      <span className="super-burst-main">
        <ReactionEmoji emoji={emoji} />
      </span>
    </div>
  )
}

/** As super reações em cena, por cima do chat e sem receber clique. */
function SuperReactionBursts(): React.JSX.Element | null {
  const bursts = useSuperBurstStore((s) => s.bursts)
  if (bursts.length === 0) return null
  return (
    <div aria-hidden="true">
      {bursts.map((burst) => (
        <Burst key={burst.id} burst={burst} />
      ))}
    </div>
  )
}

export default SuperReactionBursts
