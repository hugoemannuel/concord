import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import StatusIcon from './StatusIcon'
import { STATUS_SHAPE } from './statusShape'
import type { PresenceStatus } from '../../features/friends/lib/presenceStatus'

const ALL = Object.keys(STATUS_SHAPE) as PresenceStatus[]

describe('StatusIcon', () => {
  it('nenhum status usa <mask>: seriam duas camadas de tela por pessoa visível', () => {
    for (const status of ALL) {
      const html = renderToStaticMarkup(<StatusIcon status={status} />)
      expect(html).not.toContain('mask')
      expect(html.match(/<path/g)).toHaveLength(1)
    }
  })

  it('cada status tem a sua forma; invisível aparece como offline', () => {
    expect(new Set(ALL.map((s) => STATUS_SHAPE[s])).size).toBe(4)
    expect(STATUS_SHAPE.invisible).toBe(STATUS_SHAPE.offline)
  })

  it('as pontas da lua ficam onde a bolinha e o recorte se cruzam', () => {
    for (const [x, y] of [
      [5.303, 0.009],
      [0.009, 5.303]
    ]) {
      expect(Math.hypot(x - 5, y - 5)).toBeCloseTo(5, 2)
      expect(Math.hypot(x - 2.5, y - 2.5)).toBeCloseTo(3.75, 2)
      expect(STATUS_SHAPE.idle).toContain(String(x).replace(/^0/, ''))
    }
  })
})
