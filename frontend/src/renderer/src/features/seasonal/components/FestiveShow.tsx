import { useEffect, useReducer, type CSSProperties, type PointerEvent } from 'react'
import sleighUrl from '../../../assets/natal/treno.webp'
import { useInBackground } from '../../../shared/store/windowActivityStore'
import { createTicker } from '../lib/festiveTicker'
import { EMPTY_SHOW, showReducer, type Burst, type ShowState } from '../lib/festiveShow'
import { burstParticles, type Spark } from '../lib/fireworks'
import { flybyDelay, flybyPass, type FlybyPass } from '../lib/flyby'
import { giftDelay, giftWave, type Gift } from '../lib/giftDrop'
import { isOwnAnimationEnd } from '../lib/ownAnimationEnd'
import { playGiftPop } from '../store/giftSound'

const giftArt = import.meta.glob<string>('../../../assets/natal/presente-*.webp', { eager: true, import: 'default' })
const GIFT_URLS = Object.keys(giftArt)
  .sort()
  .map((path) => giftArt[path])

const vars = (values: Record<string, string>): CSSProperties => values as CSSProperties

function Sleigh({ pass, onEnd }: { pass: FlybyPass; onEnd: () => void }): React.JSX.Element {
  return (
    <div
      className="natal-sleigh-track"
      data-dir={pass.fromLeft ? 'ltr' : 'rtl'}
      style={vars({ '--top': `${pass.top}%`, '--rise': `${pass.rise}vh`, '--dur': `${pass.duration}s`, '--scale': String(pass.scale) })}
      onAnimationEnd={(e) => {
        if (isOwnAnimationEnd(e)) onEnd()
      }}
    >
      <div className="natal-sleigh-body">
        <img className="natal-sleigh" src={sleighUrl} alt="" width={720} height={254} draggable={false} />
        {/* Poeirinha de estrelas atrás do trenó. */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <span key={i} className={`natal-dust natal-dust-${i}`} />
        ))}
      </div>
    </div>
  )
}

function GiftBox({ gift, onLand, onPop }: { gift: Gift; onLand: () => void; onPop: (e: PointerEvent) => void }): React.JSX.Element {
  return (
    <div
      className="natal-gift pointer-events-auto"
      style={vars({
        '--left': `${gift.left}%`,
        '--size': `${gift.size}px`,
        '--dur': `${gift.duration}s`,
        '--delay': `${gift.delay}s`,
        '--sway': `${gift.sway}px`,
        '--spin': `${gift.spin}deg`
      })}
      onAnimationEnd={(e) => {
        if (isOwnAnimationEnd(e)) onLand()
      }}
      onPointerDown={onPop}
    >
      <img src={GIFT_URLS[gift.art % GIFT_URLS.length]} alt="" draggable={false} />
    </div>
  )
}

const sparkStyle = (spark: Spark): CSSProperties => {
  const rad = (spark.angle * Math.PI) / 180
  return vars({
    '--dx': `${Math.round(Math.cos(rad) * spark.distance)}px`,
    '--dy': `${Math.round(Math.sin(rad) * spark.distance)}px`,
    '--s': `${spark.size}px`,
    '--delay': `${spark.delay}ms`,
    '--life': `${spark.life}ms`
  })
}

function FireworkBurst({ burst, onEnd }: { burst: Burst; onEnd: () => void }): React.JSX.Element {
  return (
    <div
      className="natal-burst"
      style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
      onAnimationEnd={(e) => {
        // A vida do estouro é a animação mais longa: quando acaba, sai tudo.
        if (isOwnAnimationEnd(e)) onEnd()
      }}
    >
      {burstParticles(burst.id).map((spark, i) => (
        <span key={i} className={`natal-spark natal-spark-${spark.color}`} style={sparkStyle(spark)} />
      ))}
    </div>
  )
}

interface ViewProps {
  show: ShowState
  paused: boolean
  onFlyEnd: () => void
  onLand: (id: number) => void
  onPop: (id: number, x: number, y: number) => void
  onBurstEnd: (id: number) => void
}

/** O que está em cena (puro, para testar sem relógio nem stores). */
export function FestiveShowView({ show, paused, onFlyEnd, onLand, onPop, onBurstEnd }: ViewProps): React.JSX.Element | null {
  if (!show.pass && show.gifts.length === 0 && show.bursts.length === 0) return null
  const popAt = (id: number) => (e: PointerEvent) => {
    const box = e.currentTarget.getBoundingClientRect()
    onPop(id, Math.round(box.left + box.width / 2), Math.round(box.top + box.height / 2))
  }
  return (
    <div
      aria-hidden="true"
      data-paused={paused || undefined}
      className="natal-show pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {show.pass && <Sleigh key={show.passKey} pass={show.pass} onEnd={onFlyEnd} />}
      {show.gifts.map((gift) => (
        <GiftBox key={gift.id} gift={gift} onLand={() => onLand(gift.id)} onPop={popAt(gift.id)} />
      ))}
      {show.bursts.map((burst) => (
        <FireworkBurst key={burst.id} burst={burst} onEnd={() => onBurstEnd(burst.id)} />
      ))}
    </div>
  )
}

/** Quem pediu menos movimento ao sistema não recebe trenó nem presentes. */
function reducedMotion(): boolean {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
  } catch {
    return false
  }
}

let nextGiftId = 1

/**
 * O "show" do tema de Natal: de vez em quando o trenó do Papai Noel cruza a
 * janela e caem alguns presentes; clicar num presente estoura fogos. O trenó e
 * os fogos não recebem clique; os presentes são poucos e pequenos. Nada sai
 * com a janela em segundo plano nem com "reduzir movimento".
 */
export function FestiveShow(): React.JSX.Element | null {
  const [show, dispatch] = useReducer(showReducer, EMPTY_SHOW)
  const paused = useInBackground()

  useEffect(() => {
    if (paused || reducedMotion()) return
    const sleigh = createTicker({
      nextDelay: (first) => flybyDelay(first),
      onTick: () => dispatch({ type: 'fly', pass: flybyPass() })
    })
    const gifts = createTicker({
      nextDelay: (first) => giftDelay(first),
      onTick: () => {
        const wave = giftWave(Math.random, nextGiftId)
        nextGiftId += wave.length
        dispatch({ type: 'wave', gifts: wave })
      }
    })
    sleigh.start()
    gifts.start()
    return () => {
      sleigh.stop()
      gifts.stop()
    }
  }, [paused])

  useEffect(() => {
    // Só em dev: dispara na hora pelo console, sem esperar o sorteio.
    if (!import.meta.env.DEV) return
    const hooks = window as unknown as Record<string, unknown>
    hooks.__salinhaNatal = {
      treno: (fromLeft = true) => dispatch({ type: 'fly', pass: { ...flybyPass(), fromLeft } }),
      presentes: () => {
        const wave = giftWave(Math.random, nextGiftId)
        nextGiftId += wave.length
        dispatch({ type: 'wave', gifts: wave })
      }
    }
    return () => {
      delete hooks.__salinhaNatal
    }
  }, [])

  return (
    <FestiveShowView
      show={show}
      paused={paused}
      onFlyEnd={() => dispatch({ type: 'flyEnd' })}
      onLand={(id) => dispatch({ type: 'land', id })}
      onPop={(id, x, y) => {
        playGiftPop()
        dispatch({ type: 'pop', id, x, y })
      }}
      onBurstEnd={(id) => dispatch({ type: 'burstEnd', id })}
    />
  )
}
