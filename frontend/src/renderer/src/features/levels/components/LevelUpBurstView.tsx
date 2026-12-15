import { useMemo } from 'react'
import type { LevelUpEffects } from '../lib/levels'
import { BASE_AVATAR, burstRings, burstSparks, miniFor, sparkPiece } from '../lib/levelUpBurst'
import { natalOrbitColor, natalSparkPiece, type LevelUpSeason } from '../lib/natalLevelUp'
import './levelNatal.css'

/** Partículas girando em volta do avatar (40+): só o anel gira. */
function BurstOrbit({
  fx,
  halo,
  dot
}: {
  fx: LevelUpEffects & { seasonal?: LevelUpSeason }
  halo: number
  dot: number
}): React.JSX.Element {
  const { tier } = fx
  // No Natal, as bolinhas viram um pisca-pisca girando.
  const natal = fx.seasonal === 'natal'
  const color = (i: number): string =>
    natal ? natalOrbitColor(i) : i % 2 === 0 ? tier.color : '#ffffff'
  return (
    <span
      className="absolute left-1/2 top-1/2"
      style={{
        width: halo * 1.4,
        height: halo * 1.4,
        animation: 'level-orbit 2.2s cubic-bezier(.3,.6,.4,1) 250ms both'
      }}
    >
      {Array.from({ length: fx.orbit }, (_, i) => (
        <span
          key={i}
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: (i % 2 === 0 ? 4 : 3) * dot,
            height: (i % 2 === 0 ? 4 : 3) * dot,
            background: color(i),
            boxShadow: `0 0 8px ${natal ? natalOrbitColor(i) : tier.color}`,
            transform: `translate(-50%, -50%) rotate(${(360 / fx.orbit) * i}deg) translateY(${-halo * 0.7}px)`
          }}
        />
      ))}
    </span>
  )
}

/**
 * O desenho do estouro em volta do avatar (puro): halo, raios, anéis do
 * marco, órbita e faíscas. Quem posiciona e segue o avatar é o LevelUpBurst.
 */
export default function LevelUpBurstView({
  fx,
  level,
  size = BASE_AVATAR,
  style
}: {
  fx: LevelUpEffects & { seasonal?: LevelUpSeason }
  level: number
  size?: number
  style?: React.CSSProperties
}): React.JSX.Element {
  const { tier } = fx
  const k = (size / BASE_AVATAR) * fx.burstScale
  const sparks = useMemo(() => burstSparks(fx, k), [fx, k])
  const halo = 46 * k
  const dot = Math.max(1, Math.sqrt(k))
  const mini = miniFor(fx)
  const vars = {
    '--level-color': tier.color,
    '--level-accent': tier.accent
  } as React.CSSProperties

  return (
    <span
      aria-live="polite"
      className="level-anim pointer-events-none fixed z-30"
      style={{ ...vars, ...style }}
    >
      <span className="sr-only">Subiu para o nível {level}</span>

      <span className="absolute left-1/2 top-1/2" style={{ opacity: fx.glow, width: 0, height: 0 }}>
        <span
          className="absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: halo * 1.9,
            height: halo * 1.9,
            background: `radial-gradient(circle, ${tier.color}aa, ${tier.color}33 45%, transparent 70%)`,
            animation: 'level-glow 1.8s ease-out both'
          }}
        />
      </span>

      {fx.rays && (
        <span
          className="level-rays absolute left-1/2 top-1/2 rounded-full"
          style={{
            width: halo * 2.2,
            height: halo * 2.2,
            animation: 'level-rays 2.2s ease-out both'
          }}
        />
      )}

      {burstRings(fx).map((ring, i) => (
        <span
          key={`ring-${i}`}
          className="absolute left-1/2 top-1/2 rounded-full border-2"
          style={{
            width: halo,
            height: halo,
            borderColor: ring.color,
            animation: `level-shockwave 1.1s ease-out ${ring.delayMs}ms both`
          }}
        />
      ))}

      <span
        className="level-halo absolute left-1/2 top-1/2 rounded-full"
        style={{ width: halo, height: halo, animation: 'level-halo 1.8s ease-out both' }}
      />

      {fx.orbit > 0 && <BurstOrbit fx={fx} halo={halo} dot={dot} />}

      {sparks.map((spark, i) => {
        const piece =
          fx.seasonal === 'natal'
            ? natalSparkPiece(spark, i, dot)
            : sparkPiece(spark, i, mini, dot, tier.color)
        return (
          <span
            key={i}
            className={`absolute left-1/2 top-1/2 ${piece.className}`}
            style={piece.style}
          />
        )
      })}
    </span>
  )
}
