import type { ReactNode } from 'react'
import { SWAG, swagBulbs, wirePath } from '../lib/lightString'

const WIRE = wirePath()
const BULBS = swagBulbs()

/**
 * Uma camada do pisca-pisca: o desenho de uma barriga repetido pela largura
 * toda (um <pattern>), para servir a qualquer janela com um elemento só.
 */
function Layer({ id, className = '', children }: { id: string; className?: string; children: ReactNode }): React.JSX.Element {
  return (
    // design-allow: enfeite do tema de Natal (desenho próprio, não é ícone de UI)
    <svg className={`absolute inset-0 ${className}`} width="100%" height={SWAG.height}>
      <defs>
        <pattern id={id} width={SWAG.width} height={SWAG.height} patternUnits="userSpaceOnUse">
          {children}
        </pattern>
      </defs>
      <rect width="100%" height={SWAG.height} fill={`url(#${id})`} />
    </svg>
  )
}

/**
 * Pisca-pisca pendurado no topo da janela: o fio e uma camada por cor, que
 * pisca inteira (só a opacidade de quatro camadas anima, não cada lâmpada). Só
 * decoração: não recebe clique, fica aceso sem piscar com "reduzir movimento" e
 * para com a janela em segundo plano.
 */
export function LightString({ paused }: { paused: boolean }): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      data-paused={paused || undefined}
      className="natal-lights pointer-events-none fixed inset-x-0 top-0 z-30 h-6 overflow-hidden"
    >
      <Layer id="natal-wire">
        <path className="natal-wire" d={WIRE} />
        {BULBS.map((bulb) => (
          <rect
            key={bulb.color}
            className="natal-bulb-cap"
            x={bulb.x - 1.4}
            y={bulb.y - 0.4}
            width="2.8"
            height="2.6"
            rx="0.7"
          />
        ))}
      </Layer>
      {BULBS.map((bulb) => (
        <Layer key={bulb.color} id={`natal-bulbs-${bulb.color}`} className={`natal-bulbs natal-bulbs-${bulb.color}`}>
          <ellipse className="natal-bulb" cx={bulb.x} cy={bulb.y + 5.4} rx="2.5" ry="3.5" />
        </Layer>
      ))}
    </div>
  )
}
