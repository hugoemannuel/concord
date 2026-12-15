import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { levelUpEffects } from '../lib/levels'
import LevelUpBurstView from './LevelUpBurstView'
import { seasonalLevelUpEffects } from '../lib/natalLevelUp'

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

describe('LevelUpBurstView no Natal', () => {
  it('a subida comum troca as faíscas por estrelas e flocos', () => {
    const out = renderToStaticMarkup(
      <LevelUpBurstView fx={seasonalLevelUpEffects(15, 14, true)} level={15} />
    )
    expect(out).toContain('natal-shape-star')
    expect(out).toContain('natal-shape-flake')
    expect(out).not.toContain('rotate-45 rounded-[1px]')
    expect(out).toContain('level-spark 1000ms')
  })

  it('fora do Natal, as faíscas de sempre', () => {
    const out = renderToStaticMarkup(
      <LevelUpBurstView fx={seasonalLevelUpEffects(15, 14, false)} level={15} />
    )
    expect(out).toContain('rotate-45 rounded-[1px]')
    expect(out).not.toContain('natal-shape')
  })
})

describe('LevelUpBurstView no Natal, nível alto', () => {
  it('a órbita vira pisca-pisca', () => {
    const out = renderToStaticMarkup(
      <LevelUpBurstView fx={seasonalLevelUpEffects(45, 44, true)} level={45} />
    )
    expect(out).toContain('level-orbit')
    expect(out).toContain('background:#e0393e')
    expect(out).toContain('background:#2f9e5b')
  })
})
