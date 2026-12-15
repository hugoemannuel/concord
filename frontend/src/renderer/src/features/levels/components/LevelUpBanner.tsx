import { useEffect, useMemo } from 'react'
import { useCallStore } from '../../call/store/callStore'
import { levelUpEffects, type LevelTier } from '../lib/levels'
import { oncePerKey, playSound } from '../../call/lib/sounds'
import { bannerConfetti, bannerShadow } from '../lib/levelUpBanner'
import LevelUpBannerContent from './LevelUpBannerContent'
import { useScreenCelebration } from '../hooks/useScreenCelebration'

/** Emblema da faixa (80+): escudo com estrela, nas cores da faixa. */
function TierEmblem({ tier, size }: { tier: LevelTier; size: number }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <linearGradient id="level-emblem-fill" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={tier.color} stopOpacity="0.55" />
          <stop offset="1" stopColor={tier.accent} stopOpacity="0.35" />
        </linearGradient>
      </defs>
      <polygon
        points="50,3 91,26 91,74 50,97 9,74 9,26"
        fill="url(#level-emblem-fill)"
        stroke={tier.color}
        strokeWidth="2.5"
        strokeOpacity="0.8"
      />
      <polygon
        points="50,22 57,41 77,41 61,53 67,72 50,61 33,72 39,53 23,41 43,41"
        fill={tier.color}
        fillOpacity="0.75"
      />
    </svg>
  )
}

// Em dev o StrictMode roda o efeito duas vezes: o som toca uma vez por subida.
const firstPlay = oncePerKey()

/**
 * Faixa no topo da janela quando VOCÊ sobe de nível: aparece mesmo que você
 * esteja num canal de texto e não esteja vendo o seu tile na chamada. Cresce
 * a cada nível (levelUpEffects): mais confete, que vai mais longe e com mais
 * cores, brilho mais forte e uma tremida (só da faixa) que aumenta. Do 40 em
 * diante a borda gira na cor da faixa e toca um chime, do 80 um emblema
 * grande aparece atrás. Nos marcos toca o jingle do marco. Entrando numa
 * faixa nova, mostra "Nova faixa: <nome>!".
 */
function LevelUpBanner(): React.JSX.Element | null {
  const celebration = useScreenCelebration()

  const fx = useMemo(
    () => (celebration ? levelUpEffects(celebration.level, celebration.previous) : null),
    [celebration]
  )

  // O som toca mesmo com prefers-reduced-motion (só a animação some).
  // Um som de nível novo corta o anterior (playSound), então não se sobrepõem.
  const sound = fx?.sound
  const key = celebration?.key
  useEffect(() => {
    if (key === undefined || !sound || !firstPlay(key)) return
    // Ensurdecido (deafen): nada de som, como no soundboard.
    if (!useCallStore.getState().deafened) playSound(sound)
  }, [key, sound])

  const confetti = useMemo(() => (fx ? bannerConfetti(fx) : []), [fx])

  if (!celebration || !fx) return null

  const { tier } = fx
  const vars = {
    '--level-color': tier.color,
    '--level-accent': tier.accent,
    '--level-fade-ms': `${fx.durationMs}ms`,
    '--shake': `${fx.shake}px`
  } as React.CSSProperties
  const shadow = bannerShadow(fx)
  const content = <LevelUpBannerContent celebration={celebration} fx={fx} />

  return (
    <div
      key={celebration.key}
      role="status"
      className="level-anim level-fade pointer-events-none fixed inset-x-0 top-[calc(var(--titlebar-height,0px)+1rem)] z-50 flex flex-col items-center gap-2"
      style={vars}
    >
      <div
        className="relative"
        style={{ animation: `level-banner ${fx.durationMs}ms ease-in-out both` }}
      >
        {/* Tremida só da faixa (transform), nunca do layout do app. */}
        <div
          className="relative"
          style={{
            animation:
              fx.shake > 0
                ? `level-shake ${420 + Math.round(fx.power * 300)}ms linear 180ms both`
                : undefined
          }}
        >
          {fx.emblem && (
            <span
              className="level-motion absolute left-1/2 top-1/2"
              style={{
                animation: `level-emblem ${Math.min(2600, fx.durationMs)}ms ease-out 150ms both`
              }}
            >
              <TierEmblem tier={tier} size={200} />
            </span>
          )}

          {fx.bannerBorder ? (
            // Borda girando: um quadrado de gradiente maior que a faixa gira
            // atrás do conteúdo e só os 2px da borda aparecem.
            <div
              className="relative overflow-hidden rounded-xl p-[2px]"
              style={{ boxShadow: shadow }}
            >
              <span
                aria-hidden="true"
                className="level-motion absolute left-1/2 top-1/2 aspect-square w-[160%]"
                style={{
                  background: `conic-gradient(from 0deg, ${tier.color}, transparent 25%, ${tier.accent} 50%, transparent 75%, ${tier.color})`,
                  animation: 'level-border-spin 1.8s linear infinite'
                }}
              />
              <div className="relative flex items-center gap-3 overflow-hidden rounded-[14px] bg-floating px-4 py-2.5 backdrop-blur-xl">
                {content}
              </div>
            </div>
          ) : (
            <div
              className="relative flex items-center gap-3 overflow-hidden rounded-xl border bg-floating px-4 py-2.5 shadow-2xl backdrop-blur-xl"
              style={{ borderColor: `${tier.color}66`, boxShadow: shadow }}
            >
              {content}
            </div>
          )}
        </div>

        {confetti.map((piece, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="level-motion absolute left-1/2 top-1/2 rounded-[1px]"
            style={
              {
                '--dx': `${piece.dx}px`,
                '--dy': `${piece.dy}px`,
                '--rot': `${piece.rot}deg`,
                width: piece.wide ? 9 : 5,
                height: piece.wide ? 4 : 9,
                background: piece.color,
                animation: `level-confetti 1.9s cubic-bezier(.2,.7,.4,1) ${piece.delay}ms both`
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {fx.tierReveal && (
        <p
          className="rounded-full border px-3 py-1 text-ds-xs font-bold uppercase tracking-[0.18em] text-white shadow-lg"
          style={{
            borderColor: `${tier.color}88`,
            background: `linear-gradient(90deg, ${tier.accent}cc, ${tier.color}cc)`,
            textShadow: '0 1px 2px rgba(0,0,0,.5)',
            animation: `level-reveal ${fx.durationMs}ms ease-out both`
          }}
        >
          Nova faixa: {fx.tierReveal}!
        </p>
      )}
    </div>
  )
}

export default LevelUpBanner
