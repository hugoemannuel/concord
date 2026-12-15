import { lightBulbs, SWAG, wirePath, type Bulb } from '../lib/lightString'

/** Barrigas suficientes para a janela mais larga (4K); o que sobra fica cortado. */
const SWAGS = 36
const WIRE = wirePath()
const BULBS = lightBulbs(SWAGS)

function BulbShape({ bulb }: { bulb: Bulb }): React.JSX.Element {
  return (
    <g transform={`translate(${bulb.x} ${bulb.y})`}>
      <rect className="natal-bulb-cap" x="-1.4" y="-0.4" width="2.8" height="2.6" rx="0.7" />
      <ellipse
        className={`natal-bulb natal-bulb-${bulb.color}`}
        style={{ animationDelay: `${bulb.delay}s` }}
        cx="0"
        cy="5.4"
        rx="2.5"
        ry="3.5"
      />
    </g>
  )
}

/**
 * Pisca-pisca pendurado no topo da janela. Só decoração: não recebe clique,
 * fica aceso sem piscar com "reduzir movimento" e para com a janela em segundo
 * plano.
 */
export function LightString({ paused }: { paused: boolean }): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      data-paused={paused || undefined}
      className="natal-lights pointer-events-none fixed inset-x-0 top-0 z-30 flex overflow-hidden"
    >
      {Array.from({ length: SWAGS }, (_, swag) => (
        // design-allow: enfeite do tema de Natal (desenho próprio, não é ícone de UI)
        <svg
          key={swag}
          className="shrink-0"
          width={SWAG.width}
          height={SWAG.height}
          viewBox={`0 0 ${SWAG.width} ${SWAG.height}`}
        >
          <path className="natal-wire" d={WIRE} />
          {BULBS.filter((bulb) => bulb.swag === swag).map((bulb) => (
            <BulbShape key={bulb.x} bulb={bulb} />
          ))}
        </svg>
      ))}
    </div>
  )
}
