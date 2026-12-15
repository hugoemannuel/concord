import type { CSSProperties } from 'react'
import { snowflakes, type Flake } from '../lib/snowflakes'

/** Em telas pequenas o CSS mostra só a metade (assets/themeNatal.css). */
const FLAKES = snowflakes(36)

const flakeStyle = (flake: Flake): CSSProperties =>
  ({
    left: `${flake.left}%`,
    width: flake.size,
    height: flake.size,
    opacity: flake.opacity,
    animationDuration: `${flake.duration}s`,
    animationDelay: `-${flake.delay}s`,
    '--natal-drift': `${flake.drift}px`
  }) as CSSProperties

/**
 * Neve caindo por cima do app, abaixo de modais e menus. Só decoração: não
 * recebe clique, some com "reduzir movimento" e para com a janela em segundo
 * plano (o CSS anima só transform).
 */
export function Snowfall({ paused }: { paused: boolean }): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      data-paused={paused || undefined}
      className="natal-snow pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {FLAKES.map((flake, i) => (
        <span key={i} className="natal-flake" style={flakeStyle(flake)} />
      ))}
    </div>
  )
}
