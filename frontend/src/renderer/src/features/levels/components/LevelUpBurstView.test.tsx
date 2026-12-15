import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { levelUpEffects } from '../lib/levels'
import LevelUpBurstView from './LevelUpBurstView'

const html = (level: number, previous = level - 1): string =>
  renderToStaticMarkup(<LevelUpBurstView fx={levelUpEffects(level, previous)} level={level} />)

describe('LevelUpBurstView', () => {
  it('subida comum: halo e faíscas, sem raios nem órbita no começo', () => {
    const out = html(7)
    expect(out).toContain('Subiu para o nível 7')
    expect(out).toContain('level-halo')
    expect(out).toContain('level-spark 1000ms')
    expect(out).not.toContain('level-rays')
    expect(out).not.toContain('level-orbit')
  })

  it('nível alto: raios e órbita', () => {
    const out = html(45)
    expect(out).toContain('level-rays')
    expect(out).toContain('level-orbit')
  })

  it('marco: anéis e as partículas do marco', () => {
    const out = html(10)
    expect(out).toContain('level-shockwave')
    expect(out).toContain('level-shape-coin')
  })

  it('aplica o estilo de posição de quem segue o avatar', () => {
    const out = renderToStaticMarkup(
      <LevelUpBurstView fx={levelUpEffects(7)} level={7} style={{ left: 12, top: 34 }} />
    )
    expect(out).toContain('left:12px')
    expect(out).toContain('top:34px')
  })
})
