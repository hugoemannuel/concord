import { useEffect, useReducer, useRef, type CSSProperties } from 'react'
import goldenGiftUrl from '../../../assets/natal/dourado-presente.webp'
import rareGiftUrl from '../../../assets/natal/raro-presente.webp'
import goldenSleighUrl from '../../../assets/natal/treno-dourado.webp'
import sleighUrl from '../../../assets/natal/treno.webp'
import tossUrl from '../../../assets/natal/treno-jogando.webp'
import { useInBackground } from '../../../shared/store/windowActivityStore'
import { EMPTY_SHOW, showReducer, type Burst, type ShowState } from '../lib/festiveShow'
import { burstLife, burstParticles, GAIN_GRACE_MS, type Spark } from '../lib/fireworks'
import { flybyPass, goldenPass, type FlybyPass } from '../lib/flyby'
import { goldenDrop, type Gift } from '../lib/giftDrop'
import { popAt, type PopEvent } from '../lib/giftPop'
import { isOwnAnimationEnd } from '../lib/ownAnimationEnd'
import { popGift } from '../lib/popGift'
import { sleighWave, type TossFrom } from '../lib/sleighDrop'
import { nextWave, serverWave, startShow } from '../lib/showDriver'
import { playGiftPop } from '../store/giftSound'
import { catchServerGift, requestWavePlan } from '../store/natalGiftsStore'

const giftArt = import.meta.glob<string>('../../../assets/natal/presente-*.webp', {
  eager: true,
  import: 'default'
})
const GIFT_URLS = Object.keys(giftArt)
  .sort()
  .map((path) => giftArt[path])

/** A arte de cada presente: o comum tem vários desenhos; o raro e o dourado, um só. */
function giftUrl(gift: Gift): string {
  if (gift.kind === 'raro') return rareGiftUrl
  if (gift.kind === 'dourado') return goldenGiftUrl
  return GIFT_URLS[gift.art % GIFT_URLS.length]
}

const vars = (values: Record<string, string>): CSSProperties => values as CSSProperties
const indexes = (count: number): number[] => Array.from({ length: count }, (_, i) => i)

/** Estrelinhas do rastro do trenó e brilhos em volta do presente raro. */
const DUST = indexes(12)
const TWINKLES = indexes(4)
/** As estrelinhas que saem da mão quando o Papai Noel joga um presente. */
const TOSS_SPARKS = indexes(6)
/** O braço começa a girar um pouco antes de o presente sair da mão, em s. */
const WINDUP = 0.15

/** Para o CSS achar a mão do Papai Noel na hora em que ele joga o presente. */
function tossFrom(t: TossFrom, tossX: number): Record<string, string> {
  return {
    '--f': String(t.f),
    '--pass-top': `${t.top}vh`,
    '--rise': `${t.rise}vh`,
    '--scale': String(t.scale),
    '--swoop': `${t.swoop}vh`,
    '--toss-x': `${tossX}px`
  }
}

/** A hora (em s) de cada arremesso do trenó comum; sem arremesso, nunca. */
function tossVars(pass: FlybyPass): Record<string, string> {
  const at = (i: number): string => {
    const t = pass.tosses?.[i]
    return t === undefined ? '9999s' : `${Math.max(0, t - WINDUP).toFixed(2)}s`
  }
  return { '--toss0': at(0), '--toss1': at(1) }
}

function Sleigh({ pass, onEnd }: { pass: FlybyPass; onEnd: () => void }): React.JSX.Element {
  return (
    <div
      className="natal-sleigh-track"
      data-dir={pass.fromLeft ? 'ltr' : 'rtl'}
      data-golden={pass.golden ? 'true' : undefined}
      style={vars({
        '--top': `${pass.top}%`,
        '--rise': `${pass.rise}vh`,
        '--dur': `${pass.duration}s`,
        '--scale': String(pass.scale),
        ...tossVars(pass)
      })}
      onAnimationEnd={(e) => {
        if (isOwnAnimationEnd(e)) onEnd()
      }}
    >
      {/* Sobe e desce em ondas largas; dentro, o galope curto das renas. */}
      <div className="natal-sleigh-swoop">
        <div className="natal-sleigh-body">
          {pass.golden && <span className="natal-sleigh-halo" />}
          <span className="natal-sleigh-streak" />
          <img
            className="natal-sleigh"
            src={pass.golden ? goldenSleighUrl : sleighUrl}
            alt=""
            width={720}
            height={pass.golden ? 257 : 254}
            draggable={false}
          />
          {/* O Papai Noel jogando o presente por cima do ombro: entra no lugar do trenó na hora de cada arremesso. */}
          {pass.tosses && pass.tosses.length > 0 && (
            <img
              className="natal-sleigh natal-sleigh-toss"
              src={tossUrl}
              alt=""
              width={720}
              height={254}
              draggable={false}
            />
          )}
          {!pass.golden && <span className="natal-sleigh-nose" />}
          {/* Rastro de estrelas atrás do trenó. */}
          {DUST.map((i) => (
            <span key={i} className={`natal-dust natal-dust-${i}`} />
          ))}
        </div>
      </div>
    </div>
  )
}

function GiftBox({
  gift,
  onLand,
  onPop
}: {
  gift: Gift
  onLand: () => void
  onPop: (e: PopEvent) => void
}): React.JSX.Element {
  const special = gift.kind !== 'comum'
  return (
    <div
      className="natal-gift pointer-events-auto"
      data-kind={gift.kind}
      data-sleigh={gift.toss ? (gift.toss.fromLeft ? 'ltr' : 'rtl') : undefined}
      style={vars({
        '--left': `${gift.left}%`,
        '--size': `${gift.size}px`,
        '--dur': `${gift.duration}s`,
        '--delay': `${gift.delay}s`,
        '--sway': `${gift.sway}px`,
        '--spin': `${gift.spin}deg`,
        ...(gift.fromTop === undefined ? {} : { '--from': `${gift.fromTop}vh` }),
        ...(gift.toss ? tossFrom(gift.toss, gift.tossX ?? 0) : {})
      })}
      onAnimationEnd={(e) => {
        if (isOwnAnimationEnd(e)) onLand()
      }}
      onPointerDown={onPop}
      onMouseDown={(e) => e.preventDefault()}
    >
      {special && <span className="natal-gift-aura" />}
      {gift.sleigh &&
        TOSS_SPARKS.map((i) => (
          <span key={i} className={`natal-toss-spark natal-toss-spark-${i}`} />
        ))}
      <img src={giftUrl(gift)} alt="" draggable={false} />
      {special &&
        TWINKLES.map((i) => <span key={i} className={`natal-twinkle natal-twinkle-${i}`} />)}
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
  const special = burst.kind !== 'comum'
  return (
    <div
      className="natal-burst"
      data-kind={burst.kind}
      style={{
        left: `${burst.x}px`,
        top: `${burst.y}px`,
        // Fica um pouco além das faíscas: o número do servidor chega depois do clique.
        ...vars({
          '--burst': `${burstLife(burst.kind) + GAIN_GRACE_MS}ms`,
          '--x': `${burst.x}px`,
          '--y': `${burst.y}px`
        })
      }}
      onAnimationEnd={(e) => {
        // A vida do estouro é a animação mais longa: quando acaba, sai tudo.
        if (isOwnAnimationEnd(e)) onEnd()
      }}
    >
      {burst.kind === 'dourado' && <span className="natal-gold-flash" />}
      {special && <span className="natal-ring" />}
      {burstParticles(burst.id, burst.kind).map((spark, i) => (
        <span
          key={i}
          className={`natal-spark natal-spark-${spark.color}`}
          style={sparkStyle(spark)}
        />
      ))}
      {burst.gained !== undefined && (
        <span className="natal-gain text-ds-lg font-bold tabular-nums">+{burst.gained}</span>
      )}
    </div>
  )
}

interface ViewProps {
  show: ShowState
  onFlyEnd: () => void
  onLand: (id: number) => void
  onPop: (id: number, x: number, y: number) => void
  onBurstEnd: (id: number) => void
}

/** O que está em cena (puro, para testar sem relógio nem stores). */
export function FestiveShowView({
  show,
  onFlyEnd,
  onLand,
  onPop,
  onBurstEnd
}: ViewProps): React.JSX.Element | null {
  if (!show.pass && show.gifts.length === 0 && show.bursts.length === 0) return null
  return (
    <div
      aria-hidden="true"
      className="natal-show pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {show.pass && <Sleigh key={show.passKey} pass={show.pass} onEnd={onFlyEnd} />}
      {show.gifts.map((gift) => (
        <GiftBox
          key={gift.id}
          gift={gift}
          onLand={() => onLand(gift.id)}
          onPop={popAt(gift.id, onPop)}
        />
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

/** Só em dev: dispara na hora pelo console, sem esperar o sorteio (os ids são falsos: o servidor não conta). */
function devHooks(
  dispatch: (action: Parameters<typeof showReducer>[1]) => void
): Record<string, unknown> {
  return {
    treno: (fromLeft = true) => {
      const pass = { ...flybyPass(), fromLeft }
      dispatch({
        type: 'fly',
        pass,
        gifts: sleighWave(pass, Math.random, 900_000 + Math.floor(Math.random() * 1000))
      })
    },
    presentes: () => dispatch({ type: 'wave', gifts: nextWave() }),
    raro: () =>
      dispatch({
        type: 'wave',
        gifts: serverWave([
          { id: 'dev-raro', kind: 'raro' },
          { id: 'dev-comum', kind: 'comum' }
        ])
      }),
    dourado: (fromLeft = true) => {
      const pass = { ...goldenPass(), fromLeft }
      dispatch({ type: 'fly', pass })
      setTimeout(
        () =>
          dispatch({
            type: 'wave',
            gifts: [
              goldenDrop({ id: 'dev-dourado', kind: 'dourado' }, pass, Math.random, Date.now())
            ]
          }),
        pass.duration * 500
      )
    }
  }
}

/**
 * O "show" do tema de Natal: de vez em quando o trenó do Papai Noel cruza a
 * janela (o Papai Noel joga uns presentes pelo caminho) e caem alguns
 * presentes; clicar num presente estoura fogos. Quem
 * sorteia a leva e conta os presentes pegos é o servidor (o raro e o dourado
 * valem mais e estouram maior); sem ele caem presentes só de enfeite. O trenó
 * e os fogos não recebem clique; os presentes são poucos e pequenos. Nada novo
 * entra com a janela em segundo plano nem com "reduzir movimento"; o que já
 * está em cena termina sozinho.
 */
export function FestiveShow(): React.JSX.Element | null {
  const [show, dispatch] = useReducer(showReducer, EMPTY_SHOW)
  const paused = useInBackground()
  const pausedRef = useRef(paused)

  useEffect(() => {
    pausedRef.current = paused
  }, [paused])

  useEffect(
    () =>
      startShow({
        dispatch,
        canPlay: () => !pausedRef.current && !reducedMotion(),
        requestWave: requestWavePlan
      }),
    []
  )

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const hooks = window as unknown as Record<string, unknown>
    hooks.__salinhaNatal = devHooks(dispatch)
    return () => {
      delete hooks.__salinhaNatal
    }
  }, [])

  return (
    <FestiveShowView
      show={show}
      onFlyEnd={() => dispatch({ type: 'flyEnd' })}
      onLand={(id) => dispatch({ type: 'land', id })}
      onPop={(id, x, y) =>
        popGift(show, id, x, y, { dispatch, playSound: playGiftPop, catchGift: catchServerGift })
      }
      onBurstEnd={(id) => dispatch({ type: 'burstEnd', id })}
    />
  )
}
