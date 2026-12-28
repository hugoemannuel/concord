import type { CSSProperties } from 'react'
import { snowStrips, type Flake, type SnowStrip } from '../lib/snowflakes'

/** Em telas pequenas o CSS mostra só a metade das faixas (assets/themeNatal.css). */
const STRIPS = snowStrips(6, 6)

const stripStyle = (strip: SnowStrip): CSSProperties =>
  ({
    animationDuration: `${strip.duration}s`,
    animationDelay: `-${strip.delay}s`,
    '--natal-drift': `${strip.drift}px`
  }) as CSSProperties

/** copy 1 é a mesma neve uma janela acima: entra por cima enquanto a outra sai por baixo. */
const flakeStyle = (flake: Flake, copy: number): CSSProperties => ({
  left: `${flake.left}%`,
  top: `${(flake.top + copy * 100) / 2}%`,
  width: flake.size,
  height: flake.size,
  opacity: flake.opacity
})

/**
 * Neve caindo por cima do app, abaixo de modais e menus. Só decoração: não
 * recebe clique, some com "reduzir movimento" e para com a janela em segundo
 * plano (o CSS anima só transform, e só de cada faixa).
 */
export function Snowfall({ paused }: { paused: boolean }): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      data-paused={paused || undefined}
      className="natal-snow pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      {STRIPS.map((strip, i) => (
        <div key={i} className="natal-snow-strip" style={stripStyle(strip)}>
          {[0, 1].map((copy) =>
            strip.flakes.map((flake, j) => (
              <span key={`${copy}-${j}`} className="natal-flake" style={flakeStyle(flake, copy)} />
            ))
          )}
        </div>
      ))}
    </div>
  )
}
